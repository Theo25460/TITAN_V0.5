// Renders the film frame by frame in headless Chromium and encodes it with ffmpeg.
//   node src/render.mjs --stills 0.4,3.1,6.2     → out/stills/t-<s>.png (full resolution)
//   node src/render.mjs --preview                → out/preview.mp4 (540×960, no motion blur, every 2nd frame doubled)
//   node src/render.mjs                          → out/video-only.mp4 (1080×1920, 30 fps, 3-sample motion blur)
// Options: --from 0 --to 20 (seconds), --sub 3 (motion-blur samples), --workers 2, --dpr 2.
// Nothing leaves 127.0.0.1: the page only reads this folder.
import http from "node:http";
import { spawn } from "node:child_process";
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "./pw.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const TL = JSON.parse(readFileSync(join(ROOT, "timeline.json"), "utf8"));
const args = {};
for (let i = 2; i < process.argv.length; i++) { const k = process.argv[i]; if (!k.startsWith("--")) continue; const n = process.argv[i + 1]; args[k.slice(2)] = n && !n.startsWith("--") ? (i++, n) : "1"; }
const PREVIEW = !!args.preview;
const DPR = Number(args.dpr || (PREVIEW ? 1 : 2));
const SUB = Number(args.sub || (PREVIEW ? 1 : 3));
const FPS = TL.fps;
const FROM = Number(args.from || 0), TO = Number(args.to || TL.duration);
const WORKERS = Number(args.workers || 2);
const OUT = join(ROOT, "out"); mkdirSync(OUT, { recursive: true });

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2", ".svg": "image/svg+xml" };
const server = http.createServer((req, res) => {
  const p = join(ROOT, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!p.startsWith(ROOT) || !existsSync(p) || statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": TYPES[extname(p)] || "application/octet-stream" }); createReadStream(p).pipe(res);
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const BASE = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--disable-gpu-vsync"] });
async function openPage() {
  const ctx = await browser.newContext({ viewport: { width: 540, height: 960 }, deviceScaleFactor: DPR });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort("internetdisconnected"));
  const page = await ctx.newPage();
  page.on("pageerror", e => console.error("pageerror:", e.message));
  page.on("console", m => { if (m.type() === "error") console.error("console:", m.text()); });
  await page.goto(`${BASE}/web/index.html?dpr=${DPR}`);
  await page.waitForFunction(() => window.ready === true, null, { timeout: 120000 });
  return page;
}
async function frame(page, t, type = "png") {
  await page.evaluate(([t, sub]) => window.renderAt(t, sub), [t, SUB]);
  return page.screenshot({ type, ...(type === "jpeg" ? { quality: 96 } : {}), animations: "disabled", caret: "hide" });
}

try {
  if (args.thumb) {
    const page = await openPage();
    await page.evaluate(() => window.thumb());
    const file = join(ROOT, args.thumb === "1" ? "out/thumbnail.png" : args.thumb);
    (await import("node:fs")).writeFileSync(file, await page.screenshot({ type: "png" }));
    console.log("wrote", file);
  } else if (args.stills) {
    const dir = join(OUT, "stills"); mkdirSync(dir, { recursive: true });
    const page = await openPage();
    for (const t of String(args.stills).split(",").map(Number)) {
      const t0 = Date.now();
      const buf = await frame(page, t);
      const { writeFileSync } = await import("node:fs");
      writeFileSync(join(dir, `t-${t.toFixed(2)}.png`), buf);
      console.log(`still ${t.toFixed(2)}s  ${Date.now() - t0} ms`);
    }
  } else {
    const n0 = Math.round(FROM * FPS), n1 = Math.round(TO * FPS);
    const file = join(OUT, PREVIEW ? "preview.mp4" : args.out || "video-only.mp4");
    const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-i", "-",
      "-c:v", "libx264", "-preset", PREVIEW ? "veryfast" : "slow", "-crf", PREVIEW ? "22" : "14", "-pix_fmt", "yuv420p", "-profile:v", "high", "-tune", "film",
      "-x264-params", "aq-mode=3", "-movflags", "+faststart", file], { stdio: ["pipe", "inherit", "inherit"] });
    const pages = await Promise.all(Array.from({ length: WORKERS }, openPage));
    const total = n1 - n0, started = Date.now();
    const ready = new Map(); let next = n0, write = n0;
    const step = PREVIEW ? 2 : 1;
    async function worker(page) {
      while (next < n1) {
        const n = next; next += step;
        const buf = await frame(page, n / FPS, PREVIEW ? "jpeg" : "png");
        ready.set(n, buf);
        while (ready.has(write)) {
          const b = ready.get(write); ready.delete(write);
          for (let k = 0; k < step && write + k < n1; k++) if (!ff.stdin.write(b)) await new Promise(r => ff.stdin.once("drain", r));
          write += step;
          const done = write - n0;
          if (done % 30 === 0 || done >= total) { const el = (Date.now() - started) / 1000; console.log(`${done}/${total} frames  ${el.toFixed(0)} s elapsed  ~${((el / done) * (total - done)).toFixed(0)} s left`); }
        }
      }
    }
    await Promise.all(pages.map(worker));
    ff.stdin.end();
    await new Promise(r => ff.on("close", r));
    console.log("wrote", file);
  }
} finally { await browser.close(); server.close(); }
