// Range tout ce que le jeu télécharge : images en KTX2 (compressées jusque dans la mémoire du téléphone), modèles réduits.
// usage : node emballer.mjs [matieres] [lumieres] [plantes] [lieu] [ciel] [gens]      modules : three, sharp, ktx2-encoder, @gltf-transform (dossier JEU_OUTILS)
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const ICI = path.dirname(fileURLToPath(import.meta.url)), OUTILS = process.env.JEU_OUTILS || "/opt/jeu", T = process.env.JEU_TRAVAIL || "/tmp/jeu", D = path.join(ICI, "..", "donnees"), M = path.join(ICI, "matieres");
const req = createRequire(path.join(OUTILS, "package.json"));
fs.writeFileSync(path.join(OUTILS, "charge.mjs"), "export default (n) => import(n);");                       // les modules se cherchent depuis le dossier des outils
const charger = (await import(pathToFileURL(path.join(OUTILS, "charge.mjs")))).default;
const sharp = req("sharp");
const { encodeToKTX2 } = await charger("ktx2-encoder");
const quoi = process.argv.slice(2), veut = (q) => !quoi.length || quoi.some((x) => x.split(":")[0] === q), seul = (q, n) => !quoi.length || quoi.includes(q) || quoi.includes(`${q}:${n}`);
const bavard = console.log; const muet = (f) => async (...a) => { console.log = () => {}; try { return await f(...a); } finally { console.log = bavard; } };
fs.mkdirSync(D, { recursive: true });

const brut = async (f, cote) => { let s = sharp(f).ensureAlpha(); if (cote) s = s.resize(cote, cote, { kernel: "lanczos3" }); const { data, info } = await s.raw().toBuffer({ resolveWithObject: true }); return { d: data, l: info.width, h: info.height }; };
async function ktx(nom, im, { srgb = false, q = 160, normale = false, uastc = false } = {}) {
  const t = Date.now();
  const r = await muet(encodeToKTX2)(new Uint8Array([0]), { imageDecoder: async () => ({ data: new Uint8Array(im.d), width: im.l, height: im.h }), isUASTC: uastc, isKTX2File: true, generateMipmap: true, qualityLevel: q, compressionLevel: 2, isPerceptual: srgb, isSetKTX2SRGBTransferFunc: srgb, isNormalMap: false, needSupercompression: uastc, enableRDO: uastc, rdoQualityLevel: 1.5 });
  fs.writeFileSync(path.join(D, nom + ".ktx2"), r);
  console.log(nom, im.l + "x" + im.h, Math.round(r.length / 1024) + " Ko", ((Date.now() - t) / 1000).toFixed(1) + " s");
}
const canaux = (im, f) => { const s = im.d, r = Buffer.alloc(s.length); for (let i = 0; i < s.length; i += 4) f(s, i, r); return { ...im, d: r }; };

if (veut("matieres")) for (const [n, c] of Object.entries({ mur: 1024, boue: 1024, herbe: 1024, chemin: 1024, bois: 1024, roche: 512, ecorce: 512 })) {
  if (!seul("matieres", n)) continue;
  if (!fs.existsSync(path.join(M, n + "-couleur.png"))) { console.log("manque", n); continue; }
  const a = await brut(path.join(M, n + "-couleur.png"), c), b = await brut(path.join(M, n + "-relief.png"), c);
  for (let i = 0; i < a.d.length; i += 4) a.d[i + 3] = b.d[i + 2];                                   // la hauteur voyage avec la couleur
  await ktx(n + "-c", a, { srgb: true, q: 150 });
  await ktx(n + "-r", canaux(b, (s, i, r) => { r[i] = r[i + 1] = r[i + 2] = s[i]; r[i + 3] = s[i + 1]; }), { q: 140 });
}
if (veut("lumieres")) for (const n of ["sol", "decor"]) {
  if (!seul("lumieres", n)) continue;
  const a = await brut(path.join(T, `lumiere-${n}-a.png`)), b = await brut(path.join(T, `lumiere-${n}-b.png`));
  await ktx(`lum-${n}-1`, canaux(a, (s, i, r) => { r[i] = r[i + 1] = r[i + 2] = s[i]; r[i + 3] = s[i + 2]; }), { q: 190 });      // lune | feu
  const c = canaux(a, (s, i, r) => { r[i] = r[i + 1] = r[i + 2] = s[i + 1]; r[i + 3] = b.d[i]; });                               // ciel | aube
  await ktx(`lum-${n}-2`, c, { q: 170 });
}
if (veut("plantes") && fs.existsSync(path.join(M, "plantes-couleur.png"))) {
  await ktx("plantes-c", await brut(path.join(M, "plantes-couleur.png"), 1024), { srgb: true, q: 170 });
  fs.copyFileSync(path.join(M, "plantes.json"), path.join(D, "plantes.json"));
}
if (veut("ciel")) for (const n of ["montagnes-1", "montagnes-2"]) if (fs.existsSync(path.join(T, n + ".png"))) {
  const a = await brut(path.join(T, n + ".png")); await ktx(n, a, { q: 170 });
}

if (veut("feu")) await ktx("feu", await brut(path.join(ICI, "feu.png")), { srgb: true, q: 150 });

// ------------------------------------------------------------------ modèles
const { NodeIO, PropertyType } = await charger("@gltf-transform/core");
const { ALL_EXTENSIONS, EXTMeshoptCompression } = await charger("@gltf-transform/extensions");
const F = await charger("@gltf-transform/functions");
const { MeshoptEncoder, MeshoptDecoder } = await charger("meshoptimizer");
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });
async function modele(src, dst, { couleurs = false, garde = false } = {}) {
  const doc = await io.read(src), racine = doc.getRoot();
  if (couleurs) for (const m of racine.listMeshes()) for (const p of m.listPrimitives()) for (const s of p.listSemantics()) if (s.startsWith("_")) {     // la lumière cuite tient sur un octet par canal
    const a = p.getAttribute(s), n = a.getCount(), k = a.getElementSize(), q = new Uint8Array(n * 4), v = [];
    for (let i = 0; i < n; i++) { a.getElement(i, v); for (let j = 0; j < 4; j++) q[i * 4 + j] = j < k ? Math.round(Math.max(0, Math.min(1, v[j])) * 255) : 255; }
    p.setAttribute(s, doc.createAccessor().setType("VEC4").setArray(q).setNormalized(true).setBuffer(racine.listBuffers()[0]));
  }
  await doc.transform(F.prune({ keepAttributes: true, keepLeaves: true, propertyTypes: garde ? [PropertyType.ACCESSOR] : undefined }), F.dedup({ propertyTypes: [PropertyType.ACCESSOR] }), F.weld(), F.reorder({ encoder: MeshoptEncoder }), F.quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 13, quantizeColor: 8, quantizationVolume: "scene" }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  await io.write(dst, doc);
  let tri = 0; for (const m of racine.listMeshes()) for (const p of m.listPrimitives()) tri += (p.getIndices()?.getCount() || p.getAttribute("POSITION").getCount()) / 3;
  console.log(path.basename(dst), Math.round(fs.statSync(dst).size / 1024) + " Ko", tri + " triangles", racine.listMeshes().map((m) => m.getName() + ":" + m.listPrimitives().length + "[" + m.listPrimitives()[0].listSemantics().join(" ") + "]").join(" "));
}
if (veut("lieu") && fs.existsSync(path.join(T, "lieu-brut.glb"))) await modele(path.join(T, "lieu-brut.glb"), path.join(D, "lieu.glb"), { couleurs: true });
