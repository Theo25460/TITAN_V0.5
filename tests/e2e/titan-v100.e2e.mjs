// E4.1 (E1-R-13) — js/titan-v100.js, the landmark and control helper of admin, dynamic and override pages: it keeps a language the
// page states, names a logo « TITAN » and leaves other images without a text decorative, and only looks again at what is added.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const SOURCE = readFileSync(new URL("../../js/titan-v100.js", import.meta.url), "utf8");
let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

async function pageWith(html) {
  const context = await browser.newContext();
  await context.route(/^https?:\/\//, (route) => route.abort("internetdisconnected"));
  const page = await context.newPage();
  const errors = []; page.on("pageerror", (e) => errors.push(e.message));
  await page.setContent(html);
  await page.addScriptTag({ content: SOURCE });
  await page.evaluate(() => new Promise((r) => setTimeout(r, 50)));
  return { page, context, errors };
}

test("a stated language is kept, French is only the default", async () => {
  const en = await pageWith(`<!doctype html><html lang="en"><body><main><p>Hello</p></main></body></html>`);
  assert.equal(await en.page.evaluate(() => document.documentElement.lang), "en");
  await en.context.close();
  const none = await pageWith(`<!doctype html><html><body><main><p>Bonjour</p></main></body></html>`);
  assert.equal(await none.page.evaluate(() => document.documentElement.lang), "fr");
  await none.context.close();
});

test("a logo is named, any other image without a text is decorative, and an added link is improved too", async () => {
  const { page, context, errors } = await pageWith(`<!doctype html><html lang="fr"><body><main><img src="/assets/logo.svg"><img src="/assets/photo.webp"><nav id="n"></nav></main></body></html>`);
  assert.deepEqual(await page.evaluate(() => [...document.images].map((i) => i.getAttribute("alt"))), ["TITAN", ""]);
  await page.evaluate(() => { const a = document.createElement("a"); a.href = "https://example.org/"; a.target = "_blank"; a.textContent = "x"; document.getElementById("n").append(a); });
  await page.waitForFunction(() => document.querySelector("#n a")?.getAttribute("rel")?.includes("noopener"));
  assert.deepEqual(errors, []);
  await context.close();
});
