// L10 — les règles de dessin et d'écriture, mesurées sur chaque écran connecté : DES-01, 03, 04, 07, 08, 10, 14, NAV-20, NAV-22, TXT-02, TXT-03.
// La mesure est dans docs/human-design-iii/outils/regles.mjs (elle se joue aussi à la main). Ici : les écrans, les exceptions écrites, et une
// faute posée exprès pour chaque règle, qui doit être vue puis disparaître avec elle.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { ouvrir, PAGES } from "../../docs/human-design-iii/outils/ecrans.mjs";
import { gabarits, mesurer, REGLE, relever } from "../../docs/human-design-iii/outils/regles.mjs";

const INSTANT = "2026-12-24T12:00";
/** Le coach suit d'autres personnes que le compte régulier. */
const SUIVI = "00000000-0000-4000-8000-000000006100";
const COACH = { ...PAGES, coachsportif: `/coaching?vue=coach&sportif=${SUIVI}`, coachconversation: `/coaching?vue=coach&onglet=messages&sportif=${SUIVI}` };

/** Une exception : l'écran, la règle, l'élément (ce que dit la mesure) et sa raison. Rien d'autre ne passe sur cet écran, et une
    exception qui ne sert plus fait échouer l'essai. */
const EXCEPTIONS = [
  ["aventure", "DES-03", /^paysage archipelago/, "la carte de l'Aventure est le tableau du monde"],
  ["quetes", "DES-03", /^paysage archipelago/, "la même carte, la feuille des quêtes ouverte"],
  ["personnaliser", "DES-03", /^paysage archipelago, en haut, dans div\[data\-zone=scene\]/, "l'aperçu montre le décor que la personne choisit"],
  ["titanplus", "DES-03", /dans section#concret$/, "les vignettes des quatre campagnes de l'Aventure, qui mènent à leur page"],
  ["programme", "DES-14", /^dans « Sport »/, "le rond d'un sport a déjà la couleur de sa famille : un contour d'encre et le nom en gras le disent choisi"],
  ["personnaliser", "DES-14", /^dans « Portrait »/, "l'objet est une image : un cadre et le mot « Choisi »"],
  ["fil", "DES-14", /^button\[data\-geste=bravo\]/, "« Bravo » est un geste envoyé, pas un choix"],
  ["athlete", "NAV-20", /./, "la carte publique s'ouvre sans compte, sans la navigation : elle a sa propre colonne"],
  ["titanplus", "NAV-20", /./, "page publique : l'en-tête et la largeur du site public"],
  ["aide", "NAV-20", /./, "page publique : l'en-tête et la largeur du site public"],
  ["aventure", "NAV-20", /^le texte va à/, "la carte va d'un bord à l'autre de l'écran, ses lieux portent leur nom"],
  ["quetes", "NAV-20", /^le texte va à/, "la même carte, la feuille des quêtes ouverte"],
  ["fil", "DES-01", /^accent hors .* texte : span « Bravo, \d+ »/, "un bravo donné prend l'accent : c'est le seul mot qui le porte, et son signe change aussi"],
  ["profil", "NAV-20", /^aucun titre visible/, "le nom de la personne est le titre, sur la couverture faite de ses sorties (F39)"],
  ["detail", "NAV-20", /^aucun titre visible/, "au téléphone, le nom du sport est le titre de la séance"],
  ["detailmuscu", "NAV-20", /^aucun titre visible/, "au téléphone, le nom du sport est le titre de la séance"],
  ["detailbloc", "NAV-20", /^aucun titre visible/, "au téléphone, le nom du sport est le titre de la séance"],
];
const REGLES = {
  "DES-01": "les seules couleurs de la charte ; le cyan pour un geste ou un avancement, l'ambre pour un record",
  "DES-03": "aucun paysage derrière un formulaire, une mesure, une statistique ou un record",
  "DES-04": "les tailles de l'échelle, sept au plus par écran",
  "DES-07": "aucune carte dans une carte",
  "DES-08": "un seul bouton plein dans le contenu",
  "DES-10": "deux informations au plus par ligne secondaire, aucun point médian",
  "DES-14": "une forme de sélection par place, cinq en tout",
  "NAV-20": "deux gabarits, 720 et 1 240 px ; le titre au même pixel",
  "NAV-22": "aucun chiffre coupé, aucune page qui déborde, dès 320 px",
  "TXT-02": "aucun sous-titre qui répète son titre",
  "TXT-03": "aucun slogan",
};

let regulier, coach;
const fautes = [], servies = new Set();
before(async () => {
  regulier = await ouvrir(".", "regulier", { instant: INSTANT });
  coach = await ouvrir(".", "coach", { instant: INSTANT });
  for (const [nom, o, adresses, largeurs] of [["régulier", regulier, PAGES, [320, 390, 1440, 1920]], ["coach", coach, COACH, [390, 1440]]]) {
    for (const largeur of largeurs) {
      const m = await relever(o, largeur, adresses);
      for (const [ecran, regle, quoi] of [...Object.entries(m).flatMap(([n, x]) => x.fautes.map((f) => [n, ...f])), ...gabarits(m, largeur)]) {
        const i = EXCEPTIONS.findIndex(([e, r, dit]) => e === ecran && r === regle && dit.test(quoi));
        if (i >= 0) servies.add(i); else fautes.push({ regle, dit: `${ecran}, ${nom}, ${largeur} px : ${quoi}` });
      }
    }
  }
}, { timeout: 900_000 });
after(async () => { await regulier?.fermer(); await coach?.fermer(); });

test("chaque écran s'est ouvert et a été mesuré", () => assert.deepEqual(fautes.filter((f) => !(f.regle in REGLES)).map((f) => f.dit), []));
for (const [regle, dit] of Object.entries(REGLES)) test(`${regle} : ${dit}`, () => assert.deepEqual(fautes.filter((f) => f.regle === regle).map((f) => f.dit), []));
test("aucune exception ne survit à sa raison", () => assert.deepEqual(EXCEPTIONS.filter((_, i) => !servies.has(i)).map((x) => x.slice(0, 3).join(", ")), []));

/** Une faute par règle : ce qu'on pose dans la page, et ce que la mesure doit en dire. */
const POSEES = [
  ["DES-01", () => { const p = document.createElement("p"); p.textContent = "Une phrase dans l'accent"; p.style.color = "var(--cyan)"; return p; }, /^accent hors .*Une phrase dans l'accent/],
  ["DES-01", () => { const p = document.createElement("div"); p.style.cssText = "width:200px;height:80px;background:var(--cyan)"; return p; }, /^accent en aplat de 200 × 80 px/],
  ["DES-01", () => { const p = document.createElement("p"); p.textContent = "Un orange de passage"; p.style.color = "#FF8800"; return p; }, /couleur sans jeton 255,136,0.*Un orange de passage/],
  ["DES-03", () => { const p = document.createElement("div"); p.style.cssText = "width:300px;height:120px;background-image:url(/assets/renaissance/forge-small.webp)"; return p; }, /^paysage forge/],
  ["DES-04", () => { const p = document.createElement("p"); p.textContent = "Quinze pixels"; p.style.fontSize = "15px"; return p; }, /^15 px hors de l'échelle.*Quinze pixels/],
  ["DES-04", () => { const d = document.createElement("div"); d.innerHTML = [12, 14, 16, 20, 28, 44, 72, 104].map((z) => `<p style="font-size:${z}px">${z}</p>`).join(""); return d; }, /^8 tailles/],
  ["DES-07", () => { const d = document.createElement("div"); d.innerHTML = '<div style="padding:20px;border-radius:12px;background:#131920"><div data-dedans style="height:80px;border-radius:12px;background:#232D39">Dedans</div></div>'; return d; }, /contient div\[data-dedans\]/],
  ["DES-08", () => { const d = document.createElement("div"); d.innerHTML = '<button type="button" class="bt j">Un</button><button type="button" class="bt j">Deux</button>'; return d; }, /boutons pleins : .*Un \/ Deux/],
  ["DES-10", () => { const p = document.createElement("p"); p.textContent = "Lundi, 45 min, 8 km"; p.style.fontSize = "14px"; return p; }, /^trois informations : « Lundi, 45 min, 8 km »/],
  ["DES-10", () => { const p = document.createElement("p"); p.textContent = "Lundi · 45 min"; return p; }, /^point médian/],
  ["DES-14", () => { const b = document.createElement("button"); b.type = "button"; b.setAttribute("aria-pressed", "true"); b.textContent = "Choisi autrement"; b.style.cssText = "background:none;border:2px solid #F1F3EF"; return b; }, /Choisi autrement/],
  ["NAV-22", () => { const p = document.createElement("p"); p.textContent = "12 345 678 mètres de dénivelé"; p.style.cssText = "width:60px;overflow:hidden;white-space:nowrap"; return p; }, /^chiffre coupé.*12 345 678/],
  ["TXT-02", () => { const d = document.createElement("div"); d.innerHTML = "<h2>Tes objectifs de la saison</h2><p>Tous tes objectifs de cette saison</p>"; return d; }, /« Tes objectifs de la saison » puis/],
  ["TXT-03", () => { const p = document.createElement("p"); p.textContent = "Chaque effort compte."; return p; }, /Chaque effort compte/],
];
test("une faute posée exprès est vue par sa règle, et part avec elle", async () => {
  const c = await regulier.contexte(390), page = await c.newPage();
  try {
    await page.goto(`${regulier.adresse}/reglages`);
    await page.waitForFunction((x) => window.state?.user?.id === x && window.titanCloudHistoryLoadedAt, regulier.donnees.owner);
    await page.getByRole("heading", { level: 1, name: "Réglages" }).waitFor();
    const lire = async () => (await page.evaluate(mesurer, REGLE)).fautes;
    assert.deepEqual(await lire(), [], "l'écran est juste avant");
    for (const [regle, poser, attendu] of POSEES) {
      await page.evaluate((f) => { const e = new Function(`return (${f})()`)(); e.setAttribute("data-faute", ""); document.querySelector("main").append(e); }, String(poser));
      const vues = (await lire()).filter((f) => f[0] === regle);
      assert.ok(vues.some((f) => attendu.test(f[1])), `${regle} n'a pas vu ${attendu} : ${JSON.stringify(vues)}`);
      await page.evaluate(() => document.querySelector("[data-faute]").remove());
      assert.deepEqual(await lire(), [], `${regle} : la faute partie, l'écran est juste`);
    }
  } finally { await c.close(); }
});
test("NAV-20 voit un titre déplacé, un titre plus bas et un texte trop large", () => {
  const juste = { titre: { x: 280, y: 60, largeur: 1112, retour: false }, gabarit: 1160 }, m = { a: juste, b: juste, c: juste };
  assert.deepEqual(gabarits(m, 1440), []);
  assert.deepEqual(gabarits({ ...m, d: { ...juste, titre: { ...juste.titre, x: 332 } } }, 1440), [["d", "NAV-20", "le bord du titre est à 332 px, les autres à 280"]]);
  assert.deepEqual(gabarits({ ...m, d: { ...juste, titre: { ...juste.titre, y: 72 } } }, 1440), [["d", "NAV-20", "la hauteur du titre est à 72 px, les autres à 60"]]);
  assert.deepEqual(gabarits({ ...m, d: { ...juste, gabarit: 720 } }, 1440), [["d", "NAV-20", "le texte va à 1112 px de son bord, pour 720"]]);
  assert.deepEqual(gabarits({ ...m, d: { gabarit: 720, titre: null } }, 1440), [["d", "NAV-20", "aucun titre visible"]]);
});
