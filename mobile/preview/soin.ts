/* Preview only: the simulated village of the tests (test-fixtures/village.ts), and the date of « Une blessure ? » it keeps. */
import { avant, partieVillage, serveurVillage } from "../test-fixtures/village";
import { COURRIER, MAGASIN, SOIN } from "./state";

/** The pictures of the stores: the village the tool played with the real rules (tools/store-screenshots.mjs). */
const joue = MAGASIN ? (globalThis as { titanVillage?: ReturnType<typeof partieVillage> }).titanVillage : undefined;
const village = serveurVillage(joue ?? (COURRIER ? partieVillage({ il_y_a: 60, actifs: Array.from({ length: 61 }, (_, i) => i), pieces: 1000, gestes: [[2, { v: "batir", id: "tour" }], [4, { v: "batir", id: "auberge" }]], fin: (e) => ({ ...e, paye: e.ouvert, pieces: 130, progres: { ...e.progres, etapes: 122 } }) }) : partieVillage({ il_y_a: 12, actifs: [0, 2, 4] })));
if (COURRIER) {
  village.plus = COURRIER === "plus";
  village.memoire.lettres = [{ id: "joren/matin-ou-soir", jour: avant(5) }];
}
/** The village's coins are the account's: every screen of the preview shows that same number. */
export const pieces = SOIN ? village.etat.pieces : null;
let depuis = SOIN && SOIN !== "non" ? avant(Number(SOIN)) : null;
village.soin = depuis;
export function reponseSoin(name: string, args: Record<string, unknown>) {
  if (name === "titan_feature_flags_v1") return { data: { flags: { "screens.village": true } }, error: null };
  if (name === "titan_convalescence_v1") {
    if ("p_on" in args) village.soin = depuis = args.p_on ? avant(0) : null;
    return { data: { convalescence: depuis, told: [] }, error: null };
  }
  return name.startsWith("titan_village_") ? village.rpc(name, args) : { data: null, error: null };
}
