// Range ce que le village télécharge : images en KTX2, modèles réduits, silhouettes légères des habitants pour la vue de haut.
// usage : JEU_TRAVAIL=… JEU_OUTILS=… node emballer.mjs [images] [modeles] [gens]
import { createRequire } from "node:module"; import fs from "node:fs"; import path from "node:path"; import { gzipSync, gunzipSync } from "node:zlib"; import { fileURLToPath, pathToFileURL } from "node:url";
const ICI = path.dirname(fileURLToPath(import.meta.url)), OUTILS = process.env.JEU_OUTILS || "/opt/jeu", T = path.join(process.env.JEU_TRAVAIL || "/tmp/jeu", "village"), D = path.join(ICI, "..", "donnees"), M = path.join(ICI, "matieres"), CH1 = path.join(ICI, "..", "..", "chapitre-1", "donnees");
const req = createRequire(path.join(OUTILS, "package.json")), charger = (await import(pathToFileURL(path.join(OUTILS, "charge.mjs")))).default, sharp = req("sharp"), veut = (q) => process.argv.length < 3 || process.argv.includes(q);
const { encodeToKTX2 } = await charger("ktx2-encoder"), dire = console.log;
async function ktx(nom, f, { srgb = false, q = 130, cote = 0 } = {}) {
  let s = sharp(f).ensureAlpha(); if (cote) s = s.resize(cote, cote); const { data, info } = await s.raw().toBuffer({ resolveWithObject: true }); console.log = () => {};
  const r = await encodeToKTX2(new Uint8Array([0]), { imageDecoder: async () => ({ data: new Uint8Array(data), width: info.width, height: info.height }), isUASTC: false, isKTX2File: true, generateMipmap: true, qualityLevel: q, compressionLevel: 2, isPerceptual: srgb, isSetKTX2SRGBTransferFunc: srgb }); console.log = dire;
  fs.writeFileSync(path.join(D, nom + ".ktx2"), r); console.log(nom, info.width + "x" + info.height, Math.round(r.length / 1024) + " Ko");
}
if (veut("images")) { for (const [n, o] of Object.entries({ chaume: { srgb: true, q: 110 }, toile: { srgb: true, q: 60 }, feuillage: { srgb: true, q: 140 }, tombees: { srgb: true, q: 90 }, sapin: { srgb: true, q: 130 } })) await ktx(n, path.join(M, n + ".png"), o); { const f = path.join(T, "sol-carte.png"), h = sharp(f), { width: w } = await h.metadata(), c = await sharp(f).removeAlpha().png().toBuffer(), a = await sharp(f).extractChannel(3).toColourspace("b-w").png().toBuffer(); await sharp({ create: { width: w, height: w * 2, channels: 3, background: "#000" } }).composite([{ input: c, top: 0, left: 0 }, { input: a, top: w, left: 0 }]).webp({ quality: 90 }).toFile(path.join(D, "sol-carte.webp")); fs.rmSync(path.join(D, "sol-carte.ktx2"), { force: true }); dire("sol-carte", w, Math.round(fs.statSync(path.join(D, "sol-carte.webp")).size / 1024) + " Ko"); }; }
const { NodeIO } = await charger("@gltf-transform/core"), { ALL_EXTENSIONS, EXTMeshoptCompression } = await charger("@gltf-transform/extensions"), F = await charger("@gltf-transform/functions"), { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } = await charger("meshoptimizer"); await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });
async function finir(doc, dst, methode) {
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod[methode] }); fs.writeFileSync(dst, gzipSync(await io.writeBinary(doc), { level: 9 }));
  let tri = 0; for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) tri += p.getIndices().getCount() / 3; console.log(path.basename(dst), Math.round(fs.statSync(dst).size / 1024) + " Ko", tri + " triangles");
}
if (veut("modeles")) for (const f of fs.readdirSync(T).filter((f) => f.endsWith(".glb"))) {
  const doc = await io.read(path.join(T, f)), R = doc.getRoot();
  for (const m of R.listMeshes()) for (const p of m.listPrimitives()) { const a = p.getAttribute("TEXCOORD_0"), q = new Int16Array(a.getCount() * 2), v = []; let mx = 0; for (let i = 0; i < a.getCount(); i++) { a.getElement(i, v); for (let j = 0; j < 2; j++) { mx = Math.max(mx, Math.abs(v[j])); q[i * 2 + j] = Math.round(Math.max(-1, Math.min(1, v[j] / 24)) * 32767); } } if (mx > 24) console.log("ATTENTION uv", f, mx); p.setAttribute("TEXCOORD_0", doc.createAccessor().setType("VEC2").setArray(q).setNormalized(true).setBuffer(R.listBuffers()[0])); }
  await doc.transform(F.prune({ keepAttributes: true, keepLeaves: true }), F.weld(), F.reorder({ encoder: MeshoptEncoder }), F.quantize({ quantizePosition: 14, quantizeNormal: 8, quantizationVolume: "scene" })); await finir(doc, path.join(D, f), "QUANTIZE");
}
if (veut("gens")) for (const [n, part] of [["isaure", { corps: 0.20, tete: 0.16, cheveux: 0.5 }], ["joueur", { joueur: 0.22 }], ["heron", { heron: 0.45 }]]) {      // vus de haut : un cinquième des triangles, sans leurs images (elles viennent du modèle complet)
  const doc = await io.readBinary(new Uint8Array(gunzipSync(fs.readFileSync(path.join(CH1, n + ".glb"))))), R = doc.getRoot(); await doc.transform(F.dequantize());
  for (const m of R.listMaterials()) { m.setBaseColorTexture(null).setNormalTexture(null); } for (const t of R.listTextures()) t.dispose(); for (const a of R.listAnimations()) a.dispose(); for (const e of R.listExtensionsUsed()) if (e.extensionName !== "EXT_meshopt_compression") e.dispose();
  for (const m of R.listMeshes()) for (const p of m.listPrimitives()) F.simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: part[m.getName()] ?? 0.3, error: 0.02 });
  await doc.transform(F.prune({ keepLeaves: true, keepAttributes: true }), F.reorder({ encoder: MeshoptEncoder }), F.quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 14, quantizeWeight: 8, quantizationVolume: "scene" })); await finir(doc, path.join(D, n + "-loin.glb"), "FILTER");
}
