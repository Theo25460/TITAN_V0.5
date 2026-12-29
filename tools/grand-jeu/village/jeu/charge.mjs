// Tout ce qui se télécharge, avec l'avancement. Les matières et les personnages du chapitre 1 sont lus à leur place, sans copie.
import * as T from "../../chapitre-1/lib/three.mjs";
const ICI = new URL("../donnees/", import.meta.url).href, CH1 = new URL("../../chapitre-1/", import.meta.url).href;
export const poids = { octets: 0, fichiers: {} }; let ktx, gltf, dire = () => {};
export function preparer(rendu, avance) { dire = avance || dire; ktx = new T.KTX2Loader().setTranscoderPath(CH1 + "lib/").setWorkerLimit(2).detectSupport(rendu); gltf = new T.GLTFLoader().setKTX2Loader(ktx).setMeshoptDecoder(T.MeshoptDecoder); }
const ou = (f) => (f.startsWith("1:") ? CH1 + "donnees/" + f.slice(2) : ICI + f);
async function octets(f) {
  const r = await fetch(ou(f)); if (!r.ok) throw new Error(f + " : " + r.status); let b = await r.arrayBuffer(); poids.octets += b.byteLength; poids.fichiers[f] = b.byteLength; dire(poids.octets);
  const t = new Uint8Array(b, 0, 2); if (t[0] === 0x1f && t[1] === 0x8b) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(); return b;
}
export async function image(f, { boucle = true, net = 4 } = {}) { const b = await octets(f + ".ktx2"), t = await new Promise((ok, non) => ktx.parse(b, ok, non)); if (boucle) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = net; t.needsUpdate = true; return t; }
// une image ordinaire, sans les carrés de la compression : la carte du sol (couches en haut, creux en bas)
export async function dessin(f) { const b = await octets(f), t = new T.Texture(await createImageBitmap(new Blob([b], { type: "image/webp" }))); t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = T.LinearFilter; t.colorSpace = T.NoColorSpace; t.needsUpdate = true; return t; }
export const brut = (f) => octets(f);
export async function modele(f) { const b = await octets(f + ".glb"); return new Promise((ok, non) => gltf.parse(b, ou(f), ok, non)); }
export async function texte(f) { return JSON.parse(new TextDecoder().decode(await octets(f))); }
