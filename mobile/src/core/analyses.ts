/* Comparer deux périodes, le bilan d'un mois ou d'une année, et les vues gardées : ce que le serveur répond, et la même vérification que le
   site (js/core/reports.js, js/core/analysis-views.js). Aucun calcul ici : une réponse qui ne se tient pas n'est jamais montrée. */
import "./index";

/* eslint-disable @typescript-eslint/no-require-imports */
require("./web/reports.js");
require("./web/analysis-views.js");
/* eslint-enable @typescript-eslint/no-require-imports */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const g = globalThis as any;

export const SEMAINES = [4, 12, 26] as const;
export type Comparer = { weeks: (typeof SEMAINES)[number]; sport: string | null };
export type Bilan = { period: "month" | "year"; offset: 0 | 1 };
/** Une analyse et ses réglages : ce qu'un écran demande, et ce qu'une vue garde sous un nom. */
export type Demande = { kind: "comparison"; options: Comparer } | { kind: "report"; options: Bilan };
export type Genre = Demande["kind"];

export type Somme = { sessions: number; active_days: number; minutes: number; estimated_sessions: number };
export type Tranche = { from: string; to: string; sessions: number; active_days: number; minutes: number };
export type PeriodeLue = Somme & { from: string; to: string; series: Tranche[] };
export type ComparaisonLue = { weeks: number; sport: string | null; recent: PeriodeLue; previous: PeriodeLue };
export type BilanLu = Somme & { period: "month" | "year"; offset: 0 | 1; current: boolean; from: string; to: string; sports: (Somme & { sport: string })[]; series: (Tranche & Somme)[] };
export type Vue = Demande & { id: string; name: string; revision: number; created_at: string; updated_at: string };
export type Vues = { available: boolean; limit: number; count: number; views: Vue[] };
export type EcritureVue = { p_action: "save" | "delete"; p_id: string; p_expected_revision: number; p_name?: string; p_kind?: Genre; p_options?: Demande["options"] };

export const Analyses = g.TitanReports as {
  valid(j: unknown, demande: Record<string, unknown>, owner: string): boolean;
  validComparison(j: unknown, demande: Record<string, unknown>, owner: string): boolean;
};
export const VuesGardees = g.TitanAnalysisViews as {
  /** Le nom nettoyé, ou null : 1 à 40 caractères. */ name(v: unknown): string | null;
  validList(j: unknown, owner: string, id?: string | null): boolean;
  validReceipt(j: unknown, owner: string, p: EcritureVue): boolean;
};

/** Le même réglage, quel que soit l'ordre dans lequel il a été gardé. */
export const cleDe = (d: Demande) => (d.kind === "report" ? `report:${d.options.period}:${d.options.offset}` : `comparison:${d.options.weeks}:${d.options.sport ?? ""}`);
