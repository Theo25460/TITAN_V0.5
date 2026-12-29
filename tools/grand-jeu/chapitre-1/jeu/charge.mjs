// Tout ce qui se télécharge, avec l'avancement et le poids exact.
import * as T from "../lib/three.mjs";

const base = new URL("../", import.meta.url).href;
export const poids = { octets: 0, fichiers: {} };
let ktx = null, gltf = null; const total = { fait: 0, prevu: 1 }; let dire = () => {};
export function preparer(rendu, surAvance, prevu) {
  dire = surAvance; total.prevu = prevu;
  ktx = new T.KTX2Loader().setTranscoderPath(base + "lib/").setWorkerLimit(2).detectSupport(rendu);
  gltf = new T.GLTFLoader().setKTX2Loader(ktx).setMeshoptDecoder(T.MeshoptDecoder);
}
async function octets(f) {
  const r = await fetch(base + f); if (!r.ok) throw new Error(`${f} : ${r.status}`);
  let b = await r.arrayBuffer(); poids.octets += b.byteLength; poids.fichiers[f] = b.byteLength; total.fait += b.byteLength; dire(Math.min(1, total.fait / total.prevu));
  const t = new Uint8Array(b, 0, 2); if (t[0] === 0x1f && t[1] === 0x8b) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();   // les modèles voyagent serrés
  return b;
}
const repete = (t) => { t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
export async function image(f, { boucle = false, net = 4 } = {}) {
  const b = await octets(`donnees/${f}.ktx2`);
  const t = await new Promise((ok, non) => ktx.parse(b, ok, non)); if (boucle) repete(t); t.anisotropy = net; t.needsUpdate = true; return t;
}
export async function modele(f) { const b = await octets(f); return new Promise((ok, non) => gltf.parse(b, base + f.replace(/[^/]*$/, ""), ok, non)); }
export async function texte(f) { return JSON.parse(new TextDecoder().decode(await octets(f))); }
export { octets };
