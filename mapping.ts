// À REMPLIR après analyse du schéma réel de la base ALMAARIFA.
// Tant que ces deux fonctions lèvent NOT_CONFIGURED, l'API répond 501 et rien n'est exposé.
export interface Bulletin {
  student: { name: string; matricule: string; classe: string; effectif: number };
  year: string;
  subjects: { name: string; coef: number; devoir: number | null; compo: number | null; avg: number | null; comment: string }[];
  general: number; rank: number;
  absences: { justified: number; unjustified: number; late: number };
  decision: string;
}
export const M = {
  year: "2026-2027",
  // Retourne l'élève dont le matricule correspond, ou null.
  async findStudent(_sb: any, _matricule: string): Promise<{ id: string; name: string; matricule: string; classId: string; classe: string } | null> {
    throw new Error("NOT_CONFIGURED");
  },
  // Lit notes, coefficients, moyennes, rang, absences, décision pour UN élève et UNE période.
  async loadBulletin(_sb: any, _studentId: string, _period: "T1" | "T2" | "T3", _year: string): Promise<Bulletin> {
    throw new Error("NOT_CONFIGURED");
  },
};
