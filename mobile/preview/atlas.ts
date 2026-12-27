/* Preview only: the Atlas (N5) open, on a server that plays the real rules (test-fixtures/atlas.ts). `#Adventure?atlas=milieu`, and the same
   on Carnet, AtlasPersonnage, AtlasSac, AtlasHistoire, AtlasMonde. debut: the first opening; carte: the village; pont: a scene waits;
   epreuve: a trial waits; milieu; fin: the whole region. `elan`: what is in hand. N6, a player of the old Adventure: ancien-premiere,
   ancien-chapitre, ancien-milieu, ancien-mondes. */
import { ancien, partie, serveurAtlas } from "../test-fixtures/atlas";
import region from "../test-fixtures/atlas-region.json";
import type { AtlasAction } from "../src/core/atlas";
import { previewState } from "./state";

const etape = previewState.params.atlas, actions = region as AtlasAction[];
export const atlas = !!etape;
const premiere = (v: string) => actions.findIndex((a) => a.v === v);
const jeux: Record<string, () => AtlasAction[]> = {
  debut: () => [], carte: () => [{ v: "parler", scene: "debut", choix: "commencer" }], pont: () => [{ v: "parler", scene: "debut", choix: "commencer" }, { v: "allumer" }, { v: "voyager", chemin: "hameau~pont" }],
  epreuve: () => actions.slice(0, premiere("tenter")), milieu: () => actions.slice(0, 90), fin: () => actions,
};
const DATES = ["03-03", "03-09", "03-20", "04-02", "04-15", "04-28", "05-11", "05-27", "06-12"].map((d) => `${new Date().getFullYear()}-${d}`), balises = (n: number) => ({ n, dates: DATES.slice(0, n) });
const anciens: Record<string, () => ReturnType<typeof ancien>> = {
  "ancien-premiere": () => ancien({ aube: balises(1) }, { jours: 2 }), "ancien-chapitre": () => ancien({ aube: { n: 0, commence: true } }, { elan: 6, jours: 0 }),
  "ancien-milieu": () => ancien({ aube: { ...balises(5), commence: true } }, { elan: 6, jours: 8 }),
  "ancien-mondes": () => ancien({ aube: balises(9), marees: balises(4), forge: balises(2) }, { gardiens: [{ monde: "aube", issue: "serment_restitue", le: DATES[8]! }] }),
};
const serveur = etape && anciens[etape] ? serveurAtlas(anciens[etape]!()) : etape ? serveurAtlas(partie((jeux[etape] ?? jeux.carte!)(), Number(previewState.params.elan ?? 14))) : null;
export const reponseAtlas = (name: string, args: Record<string, unknown>) => (serveur && name.startsWith("titan_atlas_") ? serveur.rpc(name, args) : null);
