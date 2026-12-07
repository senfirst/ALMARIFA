// Branché sur les tables créées par 002_donnees_scolaires.sql (import des fichiers Excel).
export interface Bulletin {
  student: { name: string; matricule: string; classe: string; effectif: number };
  year: string;
  subjects: { name: string; coef: number; devoir: number | null; compo: number | null; avg: number | null; comment: string }[];
  general: number; rank: number;
  absences: { justified: number; unjustified: number; late: number };
  decision: string;
}
const avg = (d: number | null, c: number | null) => (d == null && c == null) ? null : ((d ?? c!) + (c ?? d!)) / 2;

export const M = {
  year: "2026-2027",
  async findStudent(sb: any, matricule: string) {
    const { data } = await sb.from("students").select("matricule,nom,prenom,classe").eq("matricule", matricule).maybeSingle();
    if (!data) return null;
    return { id: data.matricule, name: `${data.prenom} ${data.nom}`, matricule: data.matricule, classId: data.classe, classe: data.classe };
  },
  async loadBulletin(sb: any, sid: string, period: "T1" | "T2" | "T3", year: string): Promise<Bulletin> {
    const { data: st } = await sb.from("students").select("matricule,nom,prenom,classe").eq("matricule", sid).single();
    const { data: cs } = await sb.from("class_subjects").select("matiere,coef").eq("classe", st.classe).order("coef", { ascending: false }).order("matiere");
    const { data: gr } = await sb.from("grades").select("matiere,devoir,composition,appreciation").eq("matricule", sid).eq("trimestre", period).eq("annee", year);
    const { data: rk } = await sb.rpc("class_ranking", { p_class: st.classe, p_trim: period, p_annee: year });
    const { data: vs } = await sb.from("vie_scolaire").select("*").eq("matricule", sid).eq("trimestre", period).eq("annee", year).maybeSingle();
    const me = (rk ?? []).find((r: any) => r.matricule === sid);
    const byMat = new Map((gr ?? []).map((g: any) => [g.matiere, g]));
    return {
      student: { name: `${st.prenom} ${st.nom}`, matricule: st.matricule, classe: st.classe, effectif: me?.effectif ?? (rk?.[0]?.effectif ?? 0) },
      year,
      subjects: (cs ?? []).map((c: any) => {
        const g: any = byMat.get(c.matiere);
        return { name: c.matiere, coef: Number(c.coef), devoir: g?.devoir ?? null, compo: g?.composition ?? null, avg: g ? avg(g.devoir, g.composition) : null, comment: g?.appreciation ?? "" };
      }),
      general: me ? Number(me.general) : 0,
      rank: me?.rang ?? 0,
      absences: { justified: vs?.abs_justifiees ?? 0, unjustified: vs?.abs_injustifiees ?? 0, late: vs?.retards ?? 0 },
      decision: vs?.decision ?? "",
    };
  },
};
