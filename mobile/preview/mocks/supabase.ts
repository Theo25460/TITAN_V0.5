/* Preview only: no network. Any write a screen attempts resolves without effect; the screens of the adventure read ../aventure.ts,
   those of the coaching ../coach.ts, « Laboratoire » ../laboServeur.ts, « Analyse » the simulated server of its tests. */
import { aventure, reponse } from "../aventure";
import { CARNET, reponseCarnet } from "../carnet";
import { CARTE, reponseCarte } from "../carte";
import { atlas, reponseAtlas } from "../atlas";
import { COMMUNE, reponseCommune } from "../commune";
import { coaching, prevuesCoach, reponseCoach } from "../coach";
import { CRETE, reponseCrete } from "../crete";
import { LABO, reponseLabo } from "../laboServeur";
import { ANALYSE, OWNER, previewState, REFUS, SOIN, TRACE_AMIS } from "../state";
import { reponseSoin } from "../soin";
import { repondre, serveur, vue } from "../../test-fixtures/analyses";

if (ANALYSE) Object.assign(serveur, { plus: !REFUS, vide: previewState.empty, vues: [vue(1, "comparison", { weeks: 12, sport: "running" }, "Ma course"), vue(2, "report", { period: "year", offset: 0 })] });

const chain: Record<string, unknown> = {};
const ok = Promise.resolve({ data: null, error: null });
for (const k of ["select", "insert", "update", "upsert", "delete", "eq", "neq", "in", "is", "order", "range", "limit", "gte", "lte", "single", "maybeSingle"]) chain[k] = () => chain;
chain.then = (resolve: (v: unknown) => unknown) => ok.then(resolve);
const prevues: Record<string, unknown> = { in: () => prevues, gte: () => prevues, order: async () => ({ data: prevuesCoach(), error: null }) };

export const supabase = {
  from: (table: string) => (coaching && table === "coach_assignments" ? { ...chain, select: () => prevues } : chain),
  rpc: (name: string, args: Record<string, unknown> = {}) => (SOIN ? { setHeader: async () => reponseSoin(name, args) } : TRACE_AMIS ? { setHeader: async () => ({ data: name === "titan_feature_flags_v1" ? { flags: { "screens.traces_amis": true } } : name === "titan_moment_trace_preview_v1" ? TRACE_AMIS : null, error: null }) } : CARNET ? { setHeader: async () => ({ data: reponseCarnet(name, args), error: null }) } : CRETE ? { setHeader: async () => ({ data: reponseCrete(name, args), error: null }) } : COMMUNE ? { setHeader: () => reponseCommune(name, args) } : atlas && name.startsWith("titan_atlas_") ? { setHeader: async () => reponseAtlas(name, args) } : ANALYSE ? { setHeader: async () => repondre(name, args) } : LABO ? { setHeader: async () => ({ data: reponseLabo(name), error: null }) } : aventure || coaching ? { setHeader: () => Promise.resolve({ data: coaching ? reponseCoach(name, args) : reponse(name, args), error: null }) } : CARTE ? { setHeader: () => Promise.resolve({ data: reponseCarte(name, args), error: null }) } : ok),
  auth: {
    getSession: async () => ({ data: { session: SOIN || TRACE_AMIS || aventure || COMMUNE || atlas || coaching || ANALYSE || LABO || CARTE || CARNET || CRETE ? { user: { id: OWNER }, access_token: "apercu" } : null }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    startAutoRefresh() {},
    stopAutoRefresh() {},
    signOut: async () => ({ error: null }),
  },
};
