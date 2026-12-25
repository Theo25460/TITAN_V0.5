// L10 — « Zéro violation axe » (mission, § 12, point 7) sur chaque écran connecté. accessibility-axe.e2e.mjs juge les pages sans compte ;
// ici un compte rempli, un compte nouveau et un coach, au téléphone et sur ordinateur, avec les drapeaux de production.
// axe ne voit qu'une partie des défauts : l'ordre de lecture et la voix d'un lecteur d'écran se vérifient avec une personne.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import { ouvrir, PAGES } from "../../docs/human-design-iii/outils/ecrans.mjs";

const AXE = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const SUIVI = "00000000-0000-4000-8000-000000006100";
const COACH = { accueil: PAGES.accueil, planning: PAGES.planning, coaching: PAGES.coaching, espacecoach: PAGES.espacecoach, coachmessages: PAGES.coachmessages,
  coachsportif: `/coaching?vue=coach&sportif=${SUIVI}`, coachconversation: `/coaching?vue=coach&onglet=messages&sportif=${SUIVI}` };

async function juger(p) {
  await p.evaluate(AXE);
  return p.evaluate(async () => (await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } })).violations
    .map((v) => `${v.id} ×${v.nodes.length} : ${v.nodes[0].target.join(" ").slice(0, 120)} ${(v.nodes[0].any[0]?.message || "").slice(0, 160)}`));
}

for (const [nom, profil, adresses] of [["un compte rempli", "regulier", PAGES], ["un compte nouveau", "nouveau", PAGES], ["un coach", "coach", COACH]]) {
  test(`aucune violation A ou AA : ${nom}`, { timeout: 600_000 }, async () => {
    const o = await ouvrir(".", profil, { instant: "2026-12-24T12:00" }), fautes = [];
    try {
      for (const largeur of [390, 1440]) {
        const c = await o.contexte(largeur, largeur < 600 ? 844 : 900), file = Object.entries(adresses);
        await Promise.all([0, 1, 2].map(async () => {
          while (file.length) {
            const [ecran, adresse] = file.shift(), p = await c.newPage();
            await p.goto(o.adresse + adresse, { waitUntil: "load" });
            await p.waitForFunction((x) => window.state?.user?.id === x && window.titanCloudHistoryLoadedAt && !document.querySelector('main [aria-busy="true"]'), o.donnees.owner, { timeout: 5000 }).catch(() => {});
            // Plus rien ne change depuis 400 ms : la page a fini de se dessiner.
            await p.evaluate(() => new Promise((fini) => { let t = setTimeout(fini, 400); const vu = new MutationObserver(() => { clearTimeout(t); t = setTimeout(fini, 400); }); vu.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true }); setTimeout(fini, 6000); }));
            for (const v of await juger(p)) fautes.push(`${ecran}, ${largeur} px : ${v}`);
            await p.close();
          }
        }));
        await c.close();
      }
    } finally { await o.fermer(); }
    assert.deepEqual(fautes.sort(), []);
  });
}

test("une faute posée exprès est vue : un bouton sans nom, un texte trop pâle, une cible trop petite", async () => {
  const o = await ouvrir(".", "regulier", { instant: "2026-12-24T12:00" });
  try {
    const p = await (await o.contexte(390)).newPage();
    await p.goto(o.adresse + PAGES.reglages, { waitUntil: "load" });
    await p.evaluate(() => { const d = document.createElement("div"); d.innerHTML = `<button type="button"></button><p style="color:#333">Texte trop pâle</p><a href="#a" style="display:inline-block;width:12px;height:12px;overflow:hidden">a</a><a href="#b" style="display:inline-block;width:12px;height:12px;overflow:hidden">b</a>`; document.querySelector("main").prepend(d); });
    const vues = (await juger(p)).map((v) => v.split(" ")[0]);
    for (const regle of ["button-name", "color-contrast", "target-size"]) assert.ok(vues.includes(regle), `${regle} : ${vues.join(", ")}`);
  } finally { await o.fermer(); }
});
