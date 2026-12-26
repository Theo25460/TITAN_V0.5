// Dates of the sitemap. A page takes today's date when the text of its <main> changed since the date on file; markup, styles and the
// shared header or footer do not count, nor the shared side of the legal texts (neighbouring documents, picture). Run after the generators, then regenerate the sitemap:
//   node tools/update-page-dates.mjs && node tools/build-public-site.mjs
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const FILE = new URL("./data/page-dates.json", import.meta.url);
export const fileOf = (route) => (route.endsWith("/") ? `${route}index.html` : `${route}.html`).slice(1);
export const textHash = (html) => createHash("sha256")
  .update((html.match(/<main[^>]*>([\s\S]*)<\/main>/)?.[1] || "").replace(/<aside class="pub-doc-cote">[\s\S]*?<\/aside>/g, " ").replace(/<(script|style|svg)[\s\S]*?<\/\1>/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim())
  .digest("hex").slice(0, 16);
export const routesOf = (sitemap) => [...sitemap.matchAll(/<loc>https:\/\/titan-app\.fr([^<]+)<\/loc>/g)].map((m) => m[1]);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const known = existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : {};
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(new Date());
  const dates = {};
  const changed = [];
  for (const route of routesOf(readFileSync("sitemap.xml", "utf8"))) {
    const hash = textHash(readFileSync(fileOf(route), "utf8"));
    const same = known[route]?.hash === hash;
    dates[route] = { date: same ? known[route].date : today, hash };
    if (!same) changed.push(route);
  }
  writeFileSync(FILE, `${JSON.stringify(dates, null, 1)}\n`);
  console.log(`${changed.length} page(s) datée(s) du ${today}${changed.length ? ` : ${changed.join(", ")}` : ""}`);
}
