/* Preview only: the Atlas (N5) open, on a server that plays the real rules (test-fixtures/atlas.ts). `#Adventure?atlas=milieu`, and the same
   on Carnet, AtlasPersonnage, AtlasSac, AtlasHistoire, AtlasMonde. debut: the first opening; carte: the village; pont: a scene waits;
   epreuve: a trial waits; milieu; fin: the whole region. `elan`: what is in hand. */
import { partie, serveurAtlas } from "../test-fixtures/atlas";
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
const serveur = etape ? serveurAtlas(partie((jeux[etape] ?? jeux.carte!)(), Number(previewState.params.elan ?? 14))) : null;
export const reponseAtlas = (name: string, args: Record<string, unknown>) => (serveur && name.startsWith("titan_atlas_") ? serveur.rpc(name, args) : null);
