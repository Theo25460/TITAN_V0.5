// L'auberge du village, dépliée pour Blender (qui ne lit pas sa compression) : node photo_dehors_auberge.mjs <sortie.json>
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { MeshoptDecoder } from "../../grand-jeu/chapitre-1/lib/three.mjs";

const b = gunzipSync(readFileSync(new URL("../../grand-jeu/village-batiments/auberge-3.glb", import.meta.url)));
const n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(28 + n);
await MeshoptDecoder.ready;
const vues = j.bufferViews.map((v) => {
  const e = v.extensions.EXT_meshopt_compression, s = new Uint8Array(e.count * e.byteStride);
  MeshoptDecoder.decodeGltfBuffer(s, e.count, e.byteStride, bin.subarray(e.byteOffset, e.byteOffset + e.byteLength), e.mode, e.filter);
  return { s, pas: e.byteStride };
});
const lire = (i) => {
  const a = j.accessors[i], { s, pas } = vues[a.bufferView], k = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
  const [f, o, m] = { 5120: ["getInt8", 1, 127], 5121: ["getUint8", 1, 255], 5122: ["getInt16", 2, 32767], 5123: ["getUint16", 2, 65535] }[a.componentType];
  const d = new DataView(s.buffer), r = [];
  for (let q = 0; q < a.count; q++) for (let c = 0; c < k; c++) r.push(d[f](a.byteOffset + q * pas + c * o, true) / (a.normalized ? m : 1));
  return r;
};
const no = j.nodes.find((x) => x.mesh !== undefined), p = j.meshes[no.mesh].primitives[0], A = p.attributes;
writeFileSync(process.argv[2], JSON.stringify({ V: lire(A.POSITION), T: lire(A._T), M: lire(A._M), F: lire(p.indices), echelle: no.scale ?? [1, 1, 1], place: no.translation ?? [0, 0, 0] }));
console.log(Object.keys(A), no.name, no.scale, no.translation);
