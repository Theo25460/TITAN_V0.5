// GP03, HD3-PUB-10: the Google Play visuals exist, show the application of today and respect the Play Console limits (no browser needed).
// The six phone screenshots are those of the native application (mobile/docs/play-store/); the feature graphic is shared (docs/play-store/).
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { test } from "node:test";
import { ECRANS } from "../tools/play-screenshots.mjs";

const DIR = new URL("../docs/play-store/", import.meta.url).pathname;
const PHONES = new URL("../mobile/docs/play-store/", import.meta.url).pathname;
const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const MAX_BYTES = 8 * 1024 * 1024;

function ihdr(file, dir = DIR) {
  const buf = readFileSync(dir + file);
  assert.ok(buf.subarray(0, 8).equals(SIGNATURE), `${file} is not a PNG`);
  assert.equal(buf.toString("ascii", 12, 16), "IHDR", `${file}: IHDR must be the first chunk`);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), depth: buf[24], colorType: buf[25] };
}

const phones = existsSync(PHONES) ? readdirSync(PHONES).filter((f) => /^phone-\d{2}-.+\.png$/.test(f)).sort() : [];

test("the six phone screenshots are those of the tool, and there is no other set", () => {
  assert.equal(ECRANS.length, 6);
  assert.deepEqual(phones, ECRANS.map((e) => e.fichier).sort());
  assert.deepEqual(readdirSync(DIR).filter((f) => f.startsWith("phone-")), [], "the screenshots of the old website are gone");
});

test("every phone screenshot is a 1080x2160, 8-bit RGB PNG without alpha: at most 2:1, as the Play Console asks", () => {
  for (const file of phones) {
    const h = ihdr(file, PHONES);
    assert.deepEqual([h.width, h.height], [1080, 2160], file);
    assert.ok(h.height <= 2 * h.width, file);
    assert.deepEqual([h.depth, h.colorType], [8, 2], `${file}: colour type 2 = RGB, no alpha`);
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

test("the README exists and every file stays under 8 MB", () => {
  for (const dir of [DIR, PHONES]) {
    assert.ok(existsSync(dir + "README.md"), `${dir}README.md is missing`);
    for (const file of readdirSync(dir)) assert.ok(statSync(dir + file).size <= MAX_BYTES, `${file} exceeds 8 MB`);
  }
  // Every screenshot is described, by its name and what it shows.
  const lisez = readFileSync(PHONES + "README.md", "utf8");
  for (const e of ECRANS) assert.ok(lisez.includes(`\`${e.fichier}\``) && lisez.includes(e.montre), e.fichier);
});
