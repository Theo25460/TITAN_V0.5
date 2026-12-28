/* Preview only: « Le même pont, deux histoires » (F19) open, on the server its tests use (test-fixtures/versions.ts). `#Adventure?atlas=choix&choix=ouvrage.pont
   &cordee=quatre&versions=trois`, and the same on AtlasHistoire. `choix`: the story stops where this choice has just been made. un: one other version; trois: three
   people, one with a long name; pareil: the same choice; aucun: nobody shows theirs; recus: mine are shown, and two words were left. */
import { DeuxHistoires as D } from "../src/core/deuxHistoires";
import { AUBE } from "../test-fixtures/atlas";
import { LINA, MALIK, SAM, serveurVersions, type Membre } from "../test-fixtures/versions";
import { etatAtlas } from "./atlas";
import { previewState } from "./state";

const cas = previewState.params.versions, tous = D.bifurcations(AUBE);
/** Everyone has made every choice, each their own way: `n` picks it. */
const avec = (m: Membre, n: number): Membre => ({ ...m, montre: true, choix: Object.fromEntries(tous.map((f) => { const o = D.options(AUBE, f); return [f, o[n % o.length]!]; })) });
const mien = () => Object.fromEntries(tous.map((f) => [f, D.choix(AUBE, etatAtlas(), f) || D.options(AUBE, f)[0]!]));
const mot = (m: Membre, x: string) => tous.map((f) => ({ id: m.id, nom: m.nom, f, mot: x }));
const jeux: Record<string, () => Parameters<typeof serveurVersions>[1]> = {
  un: () => ({ membres: [avec(LINA, 1)] }), trois: () => ({ membres: [avec(SAM, 0), avec(LINA, 1), avec({ ...MALIK, nom: "Maximilienne-Alexandra" }, 2)] }),
  pareil: () => ({ membres: [{ ...SAM, choix: mien() }] }), aucun: () => ({}), recus: () => ({ montre: true, membres: [avec(LINA, 1)], recus: [...mot(LINA, "bien_ici"), ...mot(SAM, "pas_pense")] }),
};
export const VERSIONS = !!cas;
const serveur = cas ? serveurVersions(etatAtlas, (jeux[cas] ?? jeux.un!)()) : null;
export const reponseVersions = (nom: string, p: Record<string, unknown>) => serveur!.rpc(nom, p);
