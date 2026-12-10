// Renders one film frame by frame in headless Chromium and encodes it with ffmpeg.
//   node engine/render.mjs --film 01_DANS_MA_VILLE --stills 0.4,3.1   → films/<id>/out/stills/t-<s>.png (1080×1920)
//   node engine/render.mjs --film <id> --sheet 0.5,2,4,…               → films/<id>/out/sheet.jpg (contact sheet, 540×960 tiles)
//   node engine/render.mjs --film <id> --preview                       → films/<id>/out/preview.mp4 (540×960, every 2nd frame)
//   node engine/render.mjs --film <id> --thumb                         → films/<id>/out/thumbnail.png
//   node engine/render.mjs --film <id>                                 → films/<id>/out/video-only.mp4 (1080×1920, motion blur)
// Options: --from/--to (s), --sub (motion-blur samples, final default 2), --workers (default 2), --dpr.
// Nothing leaves 127.0.0.1: the page only reads this folder, every other host is aborted.
import http from "node:http";
import { spawn, execFileSync } from "node:child_process";
import { createReadStream, existsSync, mkdirSync, statSync, writeFileSync, rmSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "./pw.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = {};
for (let i = 2; i < process.argv.length; i++) { const k = process.argv[i]; if (!k.startsWith("--")) continue; const n = process.argv[i + 1]; args[k.slice(2)] = n && !n.startsWith("--") ? (i++, n) : "1"; }
const FILM = args.film; if (!FILM || !existsSync(join(ROOT, "films", FILM, "film.mjs"))) { console.error("--film <folder in films/> required"); process.exit(2); }
const PREVIEW = !!args.preview, SHEET = !!args.sheet;
const DPR = Number(args.dpr || (PREVIEW || SHEET ? 1 : 2));
const SUB = Number(args.sub || (PREVIEW || SHEET ? 1 : 2));
const WORKERS = Number(args.workers || 2);
const OUT = join(ROOT, "films", FILM, "out"); mkdirSync(OUT, { recursive: true });

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".css": "text/css", ".mp3": "audio/mpeg" };
const server = http.createServer((req, res) => {
  const p = join(ROOT, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!p.startsWith(ROOT) || !existsSync(p) || statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": TYPES[extname(p)] || "application/octet-stream", "cache-control": "no-store" }); createReadStream(p).pipe(res);
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const BASE = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--disable-gpu-vsync"] });
let errors = 0;
async function openPage() {
  const ctx = await browser.newContext({ viewport: { width: 540, height: 960 }, deviceScaleFactor: DPR });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort("internetdisconnected"));
  const page = await ctx.newPage();
  page.on("pageerror", e => { errors++; console.error("pageerror:", e.message); });
  page.on("console", m => { if (m.type() === "error") { errors++; console.error("console:", m.text()); } else if (m.type() === "log") console.log("page:", m.text()); });
  await page.goto(`${BASE}/engine/player.html?film=${encodeURIComponent(FILM)}&dpr=${DPR}`);
  await page.waitForFunction(() => window.ready === true, null, { timeout: 180000 });
  return page;
}
async function frame(page, t, type = "png") {
  await page.evaluate(([t, sub]) => window.renderAt(t, sub), [t, SUB]);
  return page.screenshot({ type, ...(type === "jpeg" ? { quality: 95 } : {}), animations: "disabled", caret: "hide" });
}
const times = s => String(s).split(",").filter(Boolean).map(Number);

try {
  if (args.thumb) {
    const page = await openPage();
    await page.evaluate(() => window.thumb());
    const file = join(OUT, "thumbnail.png"); writeFileSync(file, await page.screenshot({ type: "png" })); console.log("wrote", file);
  } else if (args.stills) {
    const dir = join(OUT, "stills"); mkdirSync(dir, { recursive: true });
    const page = await openPage();
    for (const t of times(args.stills)) { const t0 = Date.now(); writeFileSync(join(dir, `t-${t.toFixed(2)}.png`), await frame(page, t)); console.log(`still ${t.toFixed(2)} s  ${Date.now() - t0} ms`); }
  } else if (SHEET) {
    // Contact sheet: tiles of 270×480 with the time printed, 4 per row.
    const dir = join(OUT, "sheet"); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
    const page = await openPage();
    const ts = times(args.sheet);
    for (const [i, t] of ts.entries()) writeFileSync(join(dir, `${String(i).padStart(3, "0")}.jpg`), await frame(page, t, "jpeg"));
    const cols = Number(args.cols || 4), rows = Math.ceil(ts.length / cols);
    const labels = ts.map((t, i) => `[${i}:v]scale=270:480,drawtext=text='${t.toFixed(2)}':x=8:y=8:fontsize=22:fontcolor=white:box=1:boxcolor=black@0.6[v${i}]`).join(";");
    const inputs = ts.flatMap((_, i) => ["-i", join(dir, `${String(i).padStart(3, "0")}.jpg`)]);
    const layout = ts.map((_, i) => `${(i % cols) * 270}_${Math.floor(i / cols) * 480}`).join("|");
    const file = join(OUT, args.name ? `${args.name}.jpg` : "sheet.jpg");
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...inputs, "-filter_complex", `${labels};${ts.map((_, i) => `[v${i}]`).join("")}xstack=inputs=${ts.length}:layout=${layout}:fill=black[o]`, "-map", "[o]", "-frames:v", "1", "-q:v", "3", file]);
    console.log("wrote", file, `(${cols}×${rows})`);
  } else {
    const page0 = await openPage();
    const { duration, fps } = await page0.evaluate(() => window.FILM);
    const FROM = Number(args.from || 0), TO = Math.min(Number(args.to || duration), duration);
    const n0 = Math.round(FROM * fps), n1 = Math.round(TO * fps);
    const file = join(OUT, PREVIEW ? "preview.mp4" : args.out || "video-only.mp4");
    const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(fps), "-i", "-",
      "-c:v", "libx264", "-preset", PREVIEW ? "veryfast" : "slow", "-crf", PREVIEW ? "22" : "14", "-pix_fmt", "yuv420p", "-profile:v", "high", "-tune", "film",
      "-x264-params", "aq-mode=3", "-movflags", "+faststart", file], { stdio: ["pipe", "inherit", "inherit"] });
    const pages = [page0, ...(await Promise.all(Array.from({ length: WORKERS - 1 }, openPage)))];
    const total = n1 - n0, started = Date.now();
    const ready = new Map(); let next = n0, write = n0;
    const step = PREVIEW ? 2 : 1;
    async function worker(page) {
      while (next < n1) {
        const n = next; next += step;
        ready.set(n, await frame(page, n / fps, PREVIEW ? "jpeg" : "png"));
        while (ready.has(write)) {
          const b = ready.get(write); ready.delete(write);
          for (let k = 0; k < step && write + k < n1; k++) if (!ff.stdin.write(b)) await new Promise(r => ff.stdin.once("drain", r));
          write += step;
          const done = Math.min(write, n1) - n0;
          if (done % 60 === 0 || done >= total) { const el = (Date.now() - started) / 1000; console.log(`${FILM} ${done}/${total} frames  ${el.toFixed(0)} s  ~${((el / done) * (total - done)).toFixed(0)} s left`); }
        }
      }
    }
    await Promise.all(pages.map(worker));
    ff.stdin.end(); await new Promise(r => ff.on("close", r));
    console.log("wrote", file);
  }
} finally { await browser.close(); server.close(); }
if (errors) { console.error(`${errors} page error(s)`); process.exitCode = 1; }
