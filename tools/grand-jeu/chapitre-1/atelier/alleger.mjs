// Allège un personnage livré par l'atelier des personnages : images en KTX2 (elles restent compressées dans la mémoire du téléphone), maillage et gestes réduits.
// usage : node alleger.mjs isaure [joueur] [heron]      source : $JEU_TRAVAIL/../recu/<nom>.glb      sortie : donnees/<nom>.glb
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path"; import { gzipSync } from "node:zlib";
import { fileURLToPath, pathToFileURL } from "node:url";
const MOI = fileURLToPath(import.meta.url), ICI = path.dirname(MOI), OUTILS = process.env.JEU_OUTILS || "/opt/jeu", T = process.env.JEU_TRAVAIL || "/tmp/jeu", RECU = path.join(T, "..", "recu"), CACHE = path.join(T, "..", "cache-ktx"), SORTIE = path.join(ICI, "..", "donnees");
const req = createRequire(path.join(OUTILS, "package.json")), charger = (await import(pathToFileURL(path.join(OUTILS, "charge.mjs")))).default, sharp = req("sharp");
// côté des images et qualité : le visage et les mains sont vus de très près, le reste de plus loin
const REGLES = [[/tete-couleur/, { cote: 1536, q: 170, srgb: true }], [/relief|normal/, { cote: 1024, q: 130, deux: true }], [/cheveu/, { cote: 512, q: 170, srgb: true }], [/orm|rough/, null], [/./, { cote: 1536, q: 125, srgb: true }]];

if (process.argv[2] === "--image") {                                                                    // un processus par image : elles se préparent ensemble
  const [, , , src, dst, o] = process.argv, r = JSON.parse(o), { encodeToKTX2 } = await charger("ktx2-encoder");
  let s = sharp(src).ensureAlpha(); const m = await sharp(src).metadata(); if (Math.max(m.width, m.height) > r.cote) s = s.resize(r.cote, r.cote, { fit: "fill", kernel: "lanczos3" });
  const { data: d, info } = await s.raw().toBuffer({ resolveWithObject: true }); if (r.deux) for (let i = 0; i < d.length; i += 4) { const x = d[i], y = d[i + 1]; d[i] = d[i + 1] = d[i + 2] = x; d[i + 3] = y; }
  const dire = console.log; console.log = () => {}; const k = await encodeToKTX2(new Uint8Array([0]), { imageDecoder: async () => ({ data: new Uint8Array(d), width: info.width, height: info.height }), isUASTC: false, isKTX2File: true, generateMipmap: true, qualityLevel: r.q, compressionLevel: 2, isPerceptual: !!r.srgb, isSetKTX2SRGBTransferFunc: false }); console.log = dire; fs.writeFileSync(dst, k); process.exit(0);
}
const { NodeIO } = await charger("@gltf-transform/core"), { ALL_EXTENSIONS, EXTMeshoptCompression, KHRTextureBasisu } = await charger("@gltf-transform/extensions"), F = await charger("@gltf-transform/functions"), { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } = await charger("meshoptimizer");
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]); fs.mkdirSync(CACHE, { recursive: true }); fs.mkdirSync(SORTIE, { recursive: true });
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });
for (const n of process.argv.slice(2)) {
  const doc = await io.read(path.join(RECU, n + ".glb")), R = doc.getRoot();
  for (const o of R.listNodes()) if (o.getName() === "laine") { o.getMesh()?.dispose(); o.dispose(); }                       // le brin de laine n'est pas dans l'histoire écrite
  for (const m of R.listMaterials()) { m.setMetallicRoughnessTexture(null); m.setOcclusionTexture(null); }                       // ce que notre lumière ne lit pas
  for (const m of R.listMeshes()) for (const p of m.listPrimitives()) for (const c of p.listTargets()) { if (m.getName() !== "corps") c.setAttribute("NORMAL", null); c.setAttribute("TANGENT", null); }   // debout, la cape et le pantalon ont besoin des leurs
  await doc.transform(F.prune({ keepLeaves: true, keepAttributes: true }));
  await Promise.all(R.listTextures().map(async (t) => {
    const nom = t.getName() || t.getURI(), r = REGLES.find(([e]) => e.test(nom))[1]; if (!r) return; const im = Buffer.from(t.getImage()), cle = createHash("sha1").update(im).update(JSON.stringify(r)).digest("hex").slice(0, 16), f = path.join(CACHE, cle + ".ktx2");
    if (!fs.existsSync(f)) { const s = path.join(CACHE, cle + ".src"); fs.writeFileSync(s, im); await new Promise((ok, non) => spawn(process.execPath, [MOI, "--image", s, f, JSON.stringify(r)], { stdio: ["ignore", "ignore", "inherit"] }).on("exit", (c) => (c ? non(new Error(nom)) : ok()))); }
    const b = fs.readFileSync(f); t.setImage(new Uint8Array(b)).setMimeType("image/ktx2").setURI(nom + ".ktx2"); console.log("  ", nom, r.cote, Math.round(b.length / 1024) + " Ko");
  }));
  doc.createExtension(KHRTextureBasisu).setRequired(true); for (const e of R.listExtensionsUsed()) if (e.extensionName === "EXT_texture_webp") e.dispose();
  await doc.transform(F.resample({ tolerance: 2e-4 }), F.dedup(), F.weld(), F.reorder({ encoder: MeshoptEncoder }), F.quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 14, quantizeWeight: 8, quantizationVolume: "scene" }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  const d = path.join(SORTIE, n + ".glb"); fs.writeFileSync(d, gzipSync(await io.writeBinary(doc), { level: 9 })); let tri = 0; for (const m of R.listMeshes()) for (const p of m.listPrimitives()) tri += (p.getIndices()?.getCount() || 0) / 3; console.log(n, Math.round(fs.statSync(d).size / 1024) + " Ko", tri + " triangles");
}
