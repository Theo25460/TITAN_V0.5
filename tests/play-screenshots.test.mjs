// GP03, HD3-PUB-10: the visuals of the two stores exist, show the application of today and respect the limits of the consoles (no browser needed).
// The screenshots are those of the native application, in three languages (tools/store-screenshots.mjs → mobile/docs/play-store/ and
// mobile/docs/app-store/); the feature graphic of Google Play is shared (tools/play-screenshots.mjs → docs/play-store/).
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { test } from "node:test";
import { ECRANS, LANGUES, MAGASINS, images } from "../tools/store-screenshots.mjs";

const DIR = new URL("../docs/play-store/", import.meta.url).pathname;
const DOCS = new URL("../mobile/docs/", import.meta.url).pathname;
const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const MAX_BYTES = 8 * 1024 * 1024;

function ihdr(file, dir = DIR) {
  const buf = readFileSync(dir + file);
  assert.ok(buf.subarray(0, 8).equals(SIGNATURE), `${file} is not a PNG`);
  assert.equal(buf.toString("ascii", 12, 16), "IHDR", `${file}: IHDR must be the first chunk`);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), depth: buf[24], colorType: buf[25] };
}
/** The frame of a JPEG: its size, bits per colour and number of colours. A JPEG never has transparency. */
function sof(path) {
  const buf = readFileSync(path);
  assert.equal(buf.readUInt16BE(0), 0xffd8, `${path} is not a JPEG`);
  for (let o = 2; o < buf.length; o += 2 + buf.readUInt16BE(o + 2)) if (buf[o + 1] >= 0xc0 && buf[o + 1] <= 0xc2) return { depth: buf[o + 4], height: buf.readUInt16BE(o + 5), width: buf.readUInt16BE(o + 7), colours: buf[o + 9] };
  assert.fail(`${path}: no frame`);
}

test("six screenshots per store and per language are those of the tool, and there is no other set", () => {
  assert.equal(ECRANS.length, 6);
  for (const { dossier } of MAGASINS) {
    for (const langue of LANGUES) assert.deepEqual(readdirSync(`${DOCS}${dossier}/${langue}`).sort(), ECRANS.map((e) => `${e.nom}.jpg`), `${dossier}/${langue}`);
    assert.deepEqual(readdirSync(DOCS + dossier).filter((f) => /^(phone|iphone)-/.test(f)), [], "the screenshots of the interface of before are gone");
  }
  assert.deepEqual(readdirSync(DIR).filter((f) => f.startsWith("phone-")), [], "the screenshots of the old website are gone");
});

test("every screenshot has the size its store asks: 1080x2160 for Google (at most 2:1), 1320x2868 for Apple, without transparency", () => {
  for (const x of images()) {
    const h = sof(DOCS + x.fichier);
    assert.deepEqual([h.width, h.height], [x.largeur, x.hauteur], x.fichier);
    assert.deepEqual([h.depth, h.colours], [8, 3], `${x.fichier}: 8-bit, three colours`);
    if (x.dossier === "play-store") assert.ok(h.height <= 2 * h.width, x.fichier);
  }
});

test("the feature graphic is a 1024x500, 8-bit RGB PNG without alpha", () => {
  const file = "feature-graphic-1024x500.png";
  assert.ok(existsSync(DIR + file), `${file} is missing`);
  const h = ihdr(file);
  assert.deepEqual([h.width, h.height], [1024, 500]);
  assert.equal(h.depth, 8);
  assert.equal(h.colorType, 2, "colour type 2 = RGB, no alpha");
});

test("the READMEs exist, every screenshot is described, and every file stays under 8 MB", () => {
  for (const dir of [DIR, ...MAGASINS.map((m) => `${DOCS}${m.dossier}/`)]) {
    assert.ok(existsSync(dir + "README.md"), `${dir}README.md is missing`);
    for (const file of readdirSync(dir, { recursive: true })) assert.ok(statSync(dir + file).size <= MAX_BYTES, `${file} exceeds 8 MB`);
  }
  const lisez = readFileSync(DOCS + "play-store/README.md", "utf8");
  for (const e of ECRANS) assert.ok(lisez.includes(`| \`${e.nom}.jpg\` | ${e.montre} |`), e.nom);
});
