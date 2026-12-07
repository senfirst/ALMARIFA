import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import { M } from "./mapping.ts";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const SECRET = Deno.env.get("SESSION_SECRET")!;
const cors = {
  "Access-Control-Allow-Origin": Deno.env.get("ALLOWED_ORIGIN") ?? "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-parent-token",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const out = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const enc = new TextEncoder();
const b64 = (b: Uint8Array | ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function hmac(d: string) {
  const k = await crypto.subtle.importKey("raw", enc.encode(SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64(await crypto.subtle.sign("HMAC", k, enc.encode(d)));
}
const sign = async (p: object) => { const d = b64(enc.encode(JSON.stringify(p))); return d + "." + await hmac(d); };
async function verify(t: string) {
  const [d, s] = t.split(".");
  if (!d || !s || await hmac(d) !== s) return null;
  const p = JSON.parse(atob(d.replace(/-/g, "+").replace(/_/g, "/")));
  return p.exp > Date.now() ? p : null;
}
// Ordre des mots ignoré : « Awa Diallo » = « Diallo Awa »
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/\s+/).filter(Boolean).sort().join(" ");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const b = await req.json();
    const ip = (req.headers.get("x-forwarded-for") ?? "?").split(",")[0].trim().slice(0, 64);
    const { data: cfg } = await sb.from("parent_settings").select("enabled").eq("id", 1).single();
    if (!cfg?.enabled) return out({ error: "La consultation des bulletins est fermée pour le moment." }, 403);

    if (b.action === "login") {
      const mat = String(b.matricule ?? "").trim().toUpperCase().slice(0, 40);
      const since = new Date(Date.now() - 15 * 60e3).toISOString();
      const fails = (col: string, v: string) => sb.from("consult_log").select("id", { count: "exact", head: true })
        .eq("action", "login").eq("success", false).gte("at", since).eq(col, v);
      const [a, c] = await Promise.all([fails("ip", ip), fails("matricule", mat)]);
      if ((a.count ?? 0) >= 5 || (c.count ?? 0) >= 5) return out({ error: "Trop de tentatives. Réessayez dans 15 minutes." }, 429);

      const log = (sid: string | null, ok: boolean) => sb.from("consult_log").insert({ ip, matricule: mat, student_id: sid, action: "login", success: ok });
      const st = await M.findStudent(sb, mat);
      const ok = !!st && norm(st.name) === norm(String(b.name ?? "")) &&
        (await sb.rpc("verify_parent_code", { p_student: st.id, p_code: String(b.code ?? "").trim().toUpperCase() })).data === true;
      if (!ok) {
        await log(st?.id ?? null, false);
        return out({ error: "Les informations saisies ne correspondent pas. Vérifiez le nom, le matricule et le code confidentiel remis par l’école." }, 401);
      }
      await log(st!.id, true);
      const { data: pubs } = await sb.from("bulletin_publication").select("period")
        .eq("class_id", st!.classId).eq("school_year", M.year).eq("validated", true).eq("published", true).eq("hidden", false);
      const token = await sign({ sid: st!.id, cid: st!.classId, exp: Date.now() + 30 * 60e3 });
      return out({ token, student: { name: st!.name, matricule: st!.matricule, classe: st!.classe }, year: M.year, bulletins: pubs ?? [] });
    }

    if (b.action === "bulletin") {
      const p = await verify(req.headers.get("x-parent-token") ?? "");
      if (!p) return out({ error: "Session expirée. Reconnectez-vous." }, 401);
      if (!/^T[123]$/.test(b.period)) return out({ error: "Période invalide." }, 400);
      const { data: pub } = await sb.from("bulletin_publication").select("period").eq("class_id", p.cid).eq("school_year", M.year)
        .eq("period", b.period).eq("validated", true).eq("published", true).eq("hidden", false).maybeSingle();
      if (!pub) return out({ error: "Ce bulletin n’est pas disponible." }, 403);
      const data = await M.loadBulletin(sb, p.sid, b.period, M.year); // toujours filtré sur p.sid, jamais sur une valeur du client
      await sb.from("consult_log").insert({ student_id: p.sid, action: "bulletin " + b.period, success: true });
      return out(data);
    }
    return out({ error: "Action inconnue." }, 400);
  } catch (e) {
    if (String(e).includes("NOT_CONFIGURED")) return out({ error: "Service en cours de configuration." }, 501);
    console.error(e);
    return out({ error: "Erreur du serveur." }, 500);
  }
});
