// AND10 / AND11: the launcher icon of the installed site and the splash of the Android application come from the current logo and survive the adaptive-icon mask.
// Pure Node PNG decoding (no image library): dimensions, opacity, size, safe zone of the glyph and colour coherence.
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { test } from "node:test";
import { inflateSync } from "node:zlib";

const root = new URL("..", import.meta.url).pathname;
const manifest = JSON.parse(readFileSync(`${root}manifest.json`, "utf8"));
const icon = (purpose) => manifest.icons.find((i) => i.sizes === "512x512" && i.purpose === purpose).src;
const local = (src) => `${root}${src.replace(/^\//, "")}`;

function decode(path) {
  const buf = readFileSync(path);
  assert.equal(buf.subarray(1, 4).toString(), "PNG", `${path} is a PNG`);
  let pos = 8, width = 0, height = 0, depth = 0, color = 0, interlace = 0;
  const data = [];
  while (pos < buf.length) {
    const length = buf.readUInt32BE(pos), type = buf.subarray(pos + 4, pos + 8).toString();
    const body = buf.subarray(pos + 8, pos + 8 + length);
    if (type === "IHDR") { width = body.readUInt32BE(0); height = body.readUInt32BE(4); depth = body[8]; color = body[9]; interlace = body[12]; }
    if (type === "IDAT") data.push(body);
    pos += 12 + length;
  }
  assert.equal(depth, 8, "8-bit channels");
  assert.equal(interlace, 0, "not interlaced");
  assert.ok(color === 2 || color === 6, "RGB or RGBA");
  const bpp = color === 6 ? 4 : 3, stride = width * bpp, raw = inflateSync(Buffer.concat(data)), out = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)], row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? out[y * stride + x - bpp] : 0, b = y ? out[(y - 1) * stride + x] : 0, c = x >= bpp && y ? out[(y - 1) * stride + x - bpp] : 0;
      const predictor = [0, a, b, (a + b) >> 1, (() => { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); return pa <= pb && pa <= pc ? a : pb <= pc ? b : c; })()][filter];
      out[y * stride + x] = (row[x] + predictor) & 255;
    }
  }
  return { width, height, bpp, pixels: out };
}
const pixel = (img, x, y) => [...img.pixels.subarray((y * img.width + x) * img.bpp, (y * img.width + x) * img.bpp + img.bpp)];

// The launcher icon is judged on the W3C safe circle (80 %); the maskable one becomes the 108 dp adaptive foreground, whose
// guaranteed-visible circle is 66 dp, about 61 % of the icon: it gets its own, smaller glyph.
for (const [label, url, safe] of [["launcher icon", icon("any"), 0.4], ["maskable icon", icon("maskable"), 0.305]]) {
  test(`${label} meets the Play and adaptive-icon rules`, () => {
    const path = local(url);
    assert.ok(statSync(path).size <= 1024 * 1024, "at most 1 MB");
    const img = decode(path);
    assert.deepEqual([img.width, img.height], [512, 512]);
    const corner = pixel(img, 2, 2);
    let farthest = 0;
    for (let y = 0; y < img.height; y++) {
      for (let x = 0; x < img.width; x++) {
        const p = pixel(img, x, y);
        if (img.bpp === 4) assert.equal(p[3], 255, "fully opaque (the mask supplies the shape)");
        if (Math.abs(p[0] - corner[0]) + Math.abs(p[1] - corner[1]) + Math.abs(p[2] - corner[2]) > 40) farthest = Math.max(farthest, Math.hypot(x - 256, y - 256));
      }
    }
    assert.ok(farthest > 50, "the glyph is present");
    assert.ok(farthest <= safe * 512, `the glyph stays inside the safe circle (${Math.round(safe * 200)} % of the icon): ${Math.round(farthest)} px from the centre, limit ${Math.round(safe * 512)}`);
  });
}

test("the manifest maskable icons are the padded variants and share the background", () => {
  const maskable = manifest.icons.filter((i) => /maskable/.test(i.purpose || ""));
  assert.ok(maskable.length >= 2);
  const bg = pixel(decode(local(icon("any"))), 2, 2).join();
  for (const { src, sizes } of maskable) {
    assert.match(src, /logo-maskable-/, `${src} is a dedicated maskable icon`);
    const img = decode(local(src));
    assert.equal(img.width, Number(sizes.split("x")[0]), `${src} has the declared size`);
    assert.equal(pixel(img, 1, 1).join(), bg, `${src} shares the launcher background`);
  }
  assert.equal(icon("maskable"), "/image/logo-maskable-512.png");
});

test("the icon keeps its own background; the splash and system colours of the Android application are the two grounds of the charter", () => {
  const [r, g, b] = pixel(decode(local(icon("any"))), 2, 2);
  const hex = `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`.toLowerCase();
  const config = readFileSync(`${root}mobile/app.config.ts`, "utf8");
  const { clair, sombre } = JSON.parse(readFileSync(`${root}design/jetons.json`, "utf8")).couleurs.fond;
  assert.deepEqual(/^const BG = "([^"]+)", BG_NUIT = "([^"]+)";/m.exec(config)?.slice(1), [clair, sombre], "BG and BG_NUIT are the grounds of design/jetons.json");
  const colours = [...config.matchAll(/^\s+backgroundColor: ([^,\n]+),/gm)].map((m) => m[1]);
  assert.ok(colours.length >= 3, "application, adaptive icon and splash");
  assert.deepEqual(colours.filter((c) => c !== "BG").map((c) => c.toLowerCase()), [`"${hex}"`], `every background uses BG, except the adaptive icon: ${hex}`);
  assert.match(config, /dark: \{ backgroundColor: BG_NUIT,/, "the splash follows the dark mode of the phone");
  for (const { name, icons } of manifest.shortcuts) for (const { src } of icons) assert.ok(statSync(local(src)).size > 500, `${name}: icon exists`);
});
