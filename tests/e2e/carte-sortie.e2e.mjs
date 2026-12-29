// N4 : la carte d'une sortie, de la page d'une séance à « Mes parcours ». Serveur et hébergeur de la carte simulés, tout hôte externe coupé.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import { demarrer, IDENTITE, ouvrir } from "./_carte.mjs";
import M from "../fixtures/fichiers-montre.cjs";
import { feuille, plat } from "./_progres.mjs";
import { RESULTAT } from "./_seance.mjs";
demarrer();
const Coupe = createRequire(import.meta.url)("../../js/core/coupe-trace.js"), Parcours = createRequire(import.meta.url)("../../js/app/parcours.js");

const explorer = async (page) => {
  await page.locator("[data-trace]").first().click();
  await page.locator("dialog[open] [data-carte]").waitFor();
  return page.locator("dialog[open] [data-carte]");
};
/** Une date d'une autre année porte son année : les sorties simulées sont de 2026. */
const AN = new Date().getFullYear() === 2026 ? "" : " 2026";
const titre = (page) => page.locator("dialog[open] h2").first().innerText();
const avecFond = (ou) => ou.locator(".avec-fond").first().waitFor({ timeout: 20000 });
const etatPropre = (o) => { assert.deepEqual(o.dehors, [], "aucun autre hôte n'est appelé"); assert.deepEqual(o.erreurs, []); };
/** Dix minutes de course vers le nord, notées par une montre, hier. */
const sortieDeMontre = () => {
  const debut = Math.floor(Date.now() / 1000) * 1000 - 30 * 3600000;
  return M.fit([["file", { type: 4, manufacturer: 1, created: debut }], ["event", { time: debut, event: 0, kind: 0 }], ...M.releves(601, { debut }).map(([nom, r], i) => [nom, { ...r, lat: 45.86 + i * 3 / 111195, lon: 6.13 }]), M.bilan({ start: debut, sport: 1, sub: 0, timer: 600, elapsed: 600, distance: 1800, hr: 150 })]);
};
const lire = async (telechargement) => readFileSync(await telechargement.path(), "utf8");
const couleurs = (page) => page.evaluate(() => [...new Set([...document.querySelectorAll("dialog[open] .ct-bandes path")].map((n) => n.getAttribute("fill")))].length);

test("drapeau fermé : le dessin d'avant, aucun fichier de la carte, aucun appel de plus", async () => {
  const o = await ouvrir("seance", { drapeaux: { "screens.carte": false } }), { page } = o;
  await page.locator("[data-trace] svg").waitFor();
  assert.equal(await page.locator(".ct-hote, .ct-plan, [data-plan]").count(), 0);
  await page.locator("[data-trace]").first().click();
  await feuille(page).locator("[data-rt-gpx]").waitFor();
  assert.equal(await titre(page), `Trail, 14 septembre${AN}`, "la feuille porte le nom de la sortie");
  assert.equal(await page.locator("[data-carte]").count(), 0);
  assert.equal(await page.evaluate(() => [window.TitanPlan, window.TitanCarteTrace, window.TitanCarteSortie].filter(Boolean).length), 0);
  assert.deepEqual(o.carte, []);
  assert.deepEqual((await page.evaluate(() => window.__carte.appels.map(([n]) => n))).filter((n) => /near|stretch|zone|shared/.test(n)), []);
  etatPropre(o); await o.fermer();
});

test("drapeau ouvert : le fond, le tracé et le crédit, de la séance à l'explorateur ; l'hébergeur ne reçoit rien de la sortie", async () => {
  const o = await ouvrir("seance"), { page } = o;
  const hote = page.locator(".ct-hote"); await avecFond(hote);
  const credit = hote.locator(".maplibregl-ctrl-attrib a");
  assert.match(await credit.innerText(), /OpenStreetMap/);
  // Le crédit reste un lien à lui, au-dessus du grand bouton qui ouvre la carte.
  assert.equal(await credit.evaluate((n) => { const r = n.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === n; }), true);
  assert.equal(await hote.locator("button a, a button").count(), 0);
  const carte = await explorer(page); await avecFond(carte);
  assert.match(await carte.locator(".maplibregl-ctrl-attrib").innerText(), /OpenStreetMap/);
  assert.equal(await titre(page), `Trail, 14 septembre${AN}`);
  assert.equal(await carte.locator("[data-ct-sans-fond]").isVisible(), false, "rien à dire quand le fond est là");
  assert.equal(await carte.locator("canvas").evaluate((c) => c.clientHeight > 200 && c.clientWidth >= 380), true);
  assert.ok(o.carte.length > 2);
  for (const nom of o.carte) assert.match(nom, /^(carte\.json|style-essai-fr\.json|(fond|courbes|relief)\.pmtiles)$/);
  // Fermer rend les cartes : un navigateur n'en garde qu'une poignée ouvertes.
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => document.querySelectorAll("canvas.maplibregl-canvas").length === 1);
  etatPropre(o); await o.fermer();
});

test("la carte ne vient pas : le tracé coloré reste, avec le profil, les portions et le plein écran", async () => {
  const o = await ouvrir("seance", { fond: "absente" }), { page } = o;
  await page.locator(".ct-hote .ct-dessin .ct-trait").first().waitFor({ state: "attached" });
  const carte = await explorer(page);
  await carte.getByText("Le fond de carte n’est pas disponible. Ton tracé reste lisible.").waitFor();
  assert.equal(await carte.locator(".avec-fond").count(), 0);
  assert.ok(await carte.locator(".ct-dessin .ct-trait").count() > 1);
  assert.equal(await carte.locator(".maplibregl-ctrl-attrib").count(), 0, "sans fond, pas de crédit à montrer");
  await page.getByRole("button", { name: "Carte en plein écran" }).click();
  await page.locator("dialog.ct-ecran[open] .ct-dessin").waitFor();
  await page.keyboard.press("Escape");
  await page.locator("dialog.ct-ecran").waitFor({ state: "detached" });
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("aria-label")), "Carte en plein écran");
  await carte.locator(".ct-dessin").waitFor();
  assert.equal(o.carte.filter((n) => n === "carte.json").length, 1, "un hébergeur absent n'est pas redemandé à chaque écran");
  etatPropre(o); await o.fermer();
});

test("le profil et la carte se suivent, au clavier et au doigt ; une mesure change les couleurs et la légende", async () => {
  const o = await ouvrir("seance", { fond: "absente" }), { page } = o, carte = await explorer(page);
  const ici = carte.locator('[data-ct-glisse="ici"]'), point = carte.locator(".ct-repere.ici");
  const place = () => point.evaluate((n) => n.style.translate), valeur = () => ici.getAttribute("aria-valuenow").then(Number);
  // L'écran suit une fois par image : on attend la sienne avant de lire.
  const touche = async (t) => { await page.keyboard.press(t); await page.evaluate(() => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f)))); };
  await ici.focus(); await touche("Home");
  assert.equal(await valeur(), 0);
  const depart = await place();
  await touche("ArrowRight");
  const pas = await valeur(); assert.ok(pas > 0 && pas < 200, `un pas : ${pas} m`);
  await touche("PageUp"); assert.ok(await valeur() > pas);
  await touche("End");
  await page.waitForFunction((d) => document.querySelector("dialog[open] .ct-repere.ici").style.translate !== d, depart);
  assert.match(await ici.getAttribute("aria-valuetext"), /^Distance 13,4 km, Temps 1:21:\d\d, Allure .+ \/km, Pente .+ %, Altitude .+ m, Cardio \d+ bpm$/);
  // Au doigt : toucher le profil au quart y pose le point.
  const r = await carte.locator(".ct-dessin-profil").boundingBox();
  await page.mouse.click(r.x + r.width / 4, r.y + 60);
  await page.waitForFunction(() => Math.abs(Number(document.querySelector('dialog[open] [data-ct-glisse="ici"]').getAttribute("aria-valuenow")) - 3350) < 120);
  // Toucher le tracé y ramène le profil : la carte répond aussi.
  await page.evaluate(() => { const b = document.querySelectorAll("dialog[open] .ct-repere.bout")[1].getBoundingClientRect(), s = document.querySelector("dialog[open] .ct-dessin"); s.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: b.x + 8, clientY: b.y + 8 })); });
  await page.waitForFunction(() => Number(document.querySelector('dialog[open] [data-ct-glisse="ici"]').getAttribute("aria-valuenow")) > 13000);
  const legende = () => carte.locator(".ct-legende").innerText().then(plat);
  assert.match(await legende(), /^Lent \d:\d\d \/km Rapide \d:\d\d \/km$/);
  await page.getByRole("radio", { name: "Pente" }).click();
  assert.match(await legende(), /^Plat 0 % Raide \d+ %$/);
  assert.ok(await couleurs(page) > 2);
  await page.getByRole("radio", { name: "Cardio" }).click();
  assert.match(await legende(), /^Calme \d+ bpm Haut \d+ bpm$/);
  assert.equal(await page.getByRole("radio", { name: "Puissance" }).count(), 0, "une mesure absente de la trace n'est pas proposée");
  etatPropre(o); await o.fermer();
});

test("les portions : trouvées, tirées à la poignée, mesurées ; les kilomètres ; une portion suivie puis oubliée", async () => {
  const o = await ouvrir("seance", { fond: "absente" }), { page } = o, carte = await explorer(page);
  const portion = carte.locator("[data-ct-portion]"), rangs = () => carte.locator("[data-ct-va]").allInnerTexts().then((l) => l.map(plat));
  assert.match(plat(await portion.innerText()), /^Toute la sortie Durée 1:21:59 Distance 13,4 ?km Montée 400 ?m Descente 399 ?m Allure 6:0\d ?\/km Cardio moyen 150 ?bpm$/);
  assert.deepEqual((await rangs()).map((x) => x.split(" ").slice(0, 2).join(" ").replace(/ \d+,.*/, "")), ["Plat 1", "Montée", "Plat 2", "Descente", "Plat 3"]);
  await carte.locator('[data-ct-va="1"]').click();
  assert.equal(await carte.locator('[data-ct-va="1"]').getAttribute("aria-pressed"), "true");
  assert.match(plat(await portion.innerText()), /^Montée Du km 2,\d au km 6,\d Durée 32:\d\d Distance 3,9 ?km Montée 38\d ?m/);
  // La poignée de fin, au clavier : la portion s'allonge, son nom de montée tombe.
  await carte.locator('[data-ct-glisse="a"]').focus(); await page.keyboard.press("PageUp");
  assert.match(plat(await portion.innerText()), /^Portion choisie/);
  await page.getByRole("tab", { name: "Kilomètres" }).click();
  assert.equal(await carte.locator("[data-ct-va]").count(), 14);
  await carte.locator("[data-ct-va]").nth(2).click();
  assert.match(plat(await portion.innerText()), /Du km 2 au km 3 Durée 8:20 Distance 1 ?km/);
  await page.getByRole("button", { name: "Suivre cette portion" }).click();
  await feuille(page).getByLabel("Nom de la portion").fill("Le mur");
  await feuille(page).getByRole("button", { name: "Suivre", exact: true }).click();
  await page.waitForFunction(() => window.__carte.suivies.length === 1);
  const [envoi] = await o.appels("titan_stretch_save_v1");
  assert.equal(envoi.p_name, "Le mur"); assert.equal(envoi.p_sport, "trail"); assert.match(envoi.p_client_id, /^[0-9a-f-]{36}$/); assert.ok(envoi.p_line.length >= 2 && envoi.p_line.length <= 300);
  await page.getByRole("tab", { name: "Portions" }).click();
  await carte.locator("[data-ct-oublier]").first().waitFor();
  assert.match(plat(await carte.innerText()), /Portions suivies Le mur/);
  await carte.locator("[data-ct-oublier]").first().click();
  await feuille(page).getByRole("button", { name: "Ne plus suivre" }).click();
  await page.waitForFunction(() => window.__carte.suivies.length === 0);
  await page.getByRole("button", { name: "Reprendre toute la sortie" }).click();
  assert.match(plat(await portion.innerText()), /^Toute la sortie/);
  etatPropre(o); await o.fermer();
});

for (const abonne of [false, true]) test(`mes passages sur la montée, ${abonne ? "tous avec TITAN+" : "les deux derniers sans abonnement"}`, async () => {
  const o = await ouvrir("seance", { fond: "absente", abonne }), { page } = o, carte = await explorer(page);
  await carte.locator('[data-ct-va="1"]').click();
  const avant = (await o.appels("titan_route_get_v1")).length;
  await page.getByRole("tab", { name: "Passages" }).click();
  await carte.locator("[data-ct-face]").first().waitFor();
  const lignes = (await carte.locator("[data-ct-moi], [data-ct-face]").allInnerTexts()).map(plat);
  assert.equal(lignes[0], `14 septembre${AN} Cette sortie 32:17`);
  assert.match(lignes[1], /^7 septembre( 2026)? −1:3\d 30:4\d$/);
  assert.equal(lignes.length, abonne ? 5 : 2);
  assert.match(plat(await carte.innerText()), abonne ? /Ton meilleur passage va 2:5\d plus vite/ : /Ton meilleur passage va 1:3\d plus vite/);
  assert.match(plat(await carte.innerText()), /Cette sortie finit 1:3\d derrière celle du 7 septembre( 2026)?\. Le terrain et la météo ne sont pas corrigés/);
  assert.equal(await carte.locator('a[href="/profile#titan-plus"]').count(), abonne ? 0 : 1);
  const [pres] = await o.appels("titan_routes_near_v1");
  assert.ok([pres.p_from_lat, pres.p_from_lon, pres.p_to_lat, pres.p_to_lon].every(Number.isInteger));
  const lus = (await o.appels("titan_route_get_v1")).length - avant;
  assert.equal(lus, abonne ? 4 : 1, "sans abonnement, les sorties plus anciennes ne sont même pas lues");
  if (abonne) { await carte.locator("[data-ct-face]").nth(2).click(); assert.match(plat(await carte.innerText()), /Cette sortie finit 2:5\d derrière celle du 24 août/); }
  etatPropre(o); await o.fermer();
});

test("sans la migration : la carte marche, la comparaison et le suivi disent ce qu'il en est", async () => {
  const o = await ouvrir("seance", { fond: "absente", manquent: ["titan_routes_near_v1", "titan_stretches_v1", "titan_stretch_save_v1", "titan_route_shared_v1", "titan_private_zones_v1"] }), { page } = o, carte = await explorer(page);
  await carte.locator('[data-ct-va="1"]').click();
  assert.equal(await carte.locator("[data-ct-suivre]").count(), 0);
  await page.getByRole("tab", { name: "Passages" }).click();
  await carte.getByText("La comparaison des passages n’est pas encore ouverte.").waitFor();
  assert.equal(await carte.locator('a[href="/profile#titan-plus"]').count(), 0, "on ne vend pas ce qui n'existe pas encore");
  etatPropre(o); await o.fermer();
});

test("un partage porte ce que le serveur laisse sortir, rien d'autre ; sans réponse, rien ne part", async () => {
  const partage = { segs: [[[4588000, 613000], [4588500, 613100], [4589000, 613200]]], distanceM: 1120 };
  const o = await ouvrir("seance", { fond: "absente", partage }), { page } = o; await explorer(page);
  const recevoir = async () => { const [t] = await Promise.all([page.waitForEvent("download"), page.locator("dialog[open] [data-rt-share]").click()]); return lire(t); };
  const points = (gpx) => [...gpx.matchAll(/<trkpt lat="([\d.]+)" lon="([\d.]+)"/g)].map((m) => [Number(m[1]), Number(m[2])]);
  const gpx = await recevoir();
  assert.deepEqual(points(gpx), [[45.88, 6.13], [45.885, 6.131], [45.89, 6.132]]);
  assert.doesNotMatch(gpx, /<time>|<ele>/);
  // L'image à partager lit la même réponse : une forme en mètres, sans coordonnée.
  const forme = await page.evaluate(() => window.TitanRoutes.shapeForSession(window.state.history.find((l) => l.sport === "trail")));
  assert.equal(JSON.stringify(forme).includes("45.8"), false);
  assert.equal(forme.segs.flat().length, 3);
  for (const [regle, dit] of [["coupe", /Le partage demande une connexion/], ["erreur", /Le partage n’a pas abouti\. Rien n’est parti\./]]) {
    await page.evaluate((r) => { const c = window.__carte; c.coupe = r === "coupe"; c.erreur = r === "erreur" ? { titan_route_shared_v1: "XX000 autre" } : null; }, regle);
    let parti = 0; const compter = () => { parti++; }; page.on("download", compter);
    await page.locator("dialog[open] [data-rt-share]").click();
    await page.waitForFunction((x) => new RegExp(x).test(document.querySelector("dialog[open]").innerText), dit.source);
    assert.equal(parti, 0, "rien n'est téléchargé"); page.off("download", compter);
    assert.equal(await page.evaluate(() => window.TitanRoutes.shapeForSession(window.state.history.find((l) => l.sport === "trail"))), null);
  }
  etatPropre(o); await o.fermer();
});

/** Ce que l'image écrit et dessine en ce moment : le modèle que la feuille vient de donner au dessin. */
const image = (page) => page.evaluate(() => {
  const m = window.__image, textes = window.TitanShareStory.layout(m, "champ").ops.filter((o) => o.t === "text").map((o) => o.text).join(" | ");
  return { textes, points: m.route ? m.route.segs.flat().length : 0 };
});
async function feuilleImage(page) {
  await page.evaluate(() => {
    const S = window.TitanShareStory, vrai = S.layout;
    S.layout = (m, s) => { window.__image = m; return vrai(m, s); };
    const log = window.state.history.find((l) => l.sport === "trail");
    void window.TitanStory.open({ kind: "session", input: window.TitanStory.sessionInput(log) }, { route: window.TitanStory.routeOf(log) });
  });
  await page.locator("dialog[open] [data-option='start']").waitFor();
}
const peinte = (page, n) => page.waitForFunction((x) => (window.__image?.route ? window.__image.route.segs.flat().length : 0) === x && document.querySelector("dialog[open] [data-story-actions]")?.getAttribute("aria-busy") === "false", n);

test("l'image à partager : « Cacher le point de départ » est coché, et l'image dit les chiffres de ce qu'elle montre", async () => {
  const partage = { segs: [[[4588000, 613000], [4588500, 613100], [4589000, 613200]]], distanceM: 1120, seconds: 601, cut: true };
  const o = await ouvrir("seance", { fond: "absente", partage }), { page } = o, d = page.locator("dialog[open]"), debut = d.locator("[data-option='start']");
  const vrais = await page.evaluate(() => Object.fromEntries(window.TitanMoment.metrics(window.state.history.find((l) => l.sport === "trail"))));
  await feuilleImage(page); await peinte(page, 3);
  assert.deepEqual(await d.locator("[data-option]").evaluateAll((l) => l.slice(0, 2).map((x) => x.dataset.option)), ["route", "start"], "sous « Afficher le tracé »");
  assert.equal(await debut.isChecked(), true);
  assert.match(plat(await d.innerText()), /Cacher le point de départ Au moins 300 m cachés à chaque bout\. L’image donne les chiffres de la partie visible\./);
  const cachee = await image(page);
  assert.match(plat(cachee.textes), /1,1 \| km/); assert.match(cachee.textes, /10:01/);
  for (const k of ["Distance", "Durée", "Allure"]) if (vrais[k]) assert.equal(cachee.textes.includes(vrais[k]), false, `${k} de la séance entière`);
  // Décochée : tout le tracé, les vrais chiffres, et la feuille le dit.
  await debut.press("Space");
  const tout = o.lignes.at(-1).track.segs.flat().length;
  await page.waitForFunction((n) => (window.__image?.route?.segs.flat().length || 0) > Math.min(n, 900) / 2, tout);
  assert.match(plat(await d.innerText()), /Le tracé part entier, départ et arrivée compris\./);
  assert.ok((await image(page)).textes.includes(vrais["Durée"]));
  assert.equal(await debut.evaluate((x) => x === document.activeElement), true, "le focus reste sur la case");
  await debut.press("Space"); await peinte(page, 3);
  // Sans tracé, il n'y a rien à cacher : la case s'en va, les chiffres sont ceux de la séance.
  await d.locator("[data-option='route']").uncheck(); await peinte(page, 0);
  assert.equal(await debut.count(), 0);
  assert.ok((await image(page)).textes.includes(vrais["Durée"]));
  assert.deepEqual((await o.appels("titan_route_shared_v1")).map((a) => a.p_hide_start ?? null).sort(), [false, null]);
  etatPropre(o); await o.fermer();
});

test("l'image à partager, une zone privée au départ : décocher ne la montre pas, et l'image garde les chiffres de ce qu'elle montre", async () => {
  const partage = { segs: [[[4588000, 613000], [4588500, 613100], [4589000, 613200]]], distanceM: 1120, seconds: 601, cut: true };
  const o = await ouvrir("seance", { fond: "absente", partage }), { page } = o, d = page.locator("dialog[open]");
  await page.evaluate(() => { window.__carte.partageEntier = { segs: [[[4588000, 613000], [4588500, 613100], [4589000, 613200], [4589500, 613300]]], distanceM: 1680, seconds: 900, cut: true }; });
  await feuilleImage(page); await peinte(page, 3);
  await d.locator("[data-option='start']").uncheck(); await peinte(page, 4);
  const { textes } = await image(page);
  assert.match(plat(textes), /1,7 \| km/); assert.match(textes, /15 min/);
  etatPropre(o); await o.fermer();
});

test("sans zones sur ce serveur, le navigateur coupe lui-même, avec la règle commune et le secret du compte, drapeau fermé compris", async () => {
  const o = await ouvrir("seance", { drapeaux: { "screens.carte": false }, manquent: ["titan_route_shared_v1"] }), { page } = o;
  await page.locator("[data-trace]").first().click();
  const [t] = await Promise.all([page.waitForEvent("download"), page.locator("dialog[open] [data-rt-share]").click()]);
  const lats = [...(await lire(t)).matchAll(/lat="([\d.]+)"/g)].map((m) => Number(m[1])), tout = o.lignes.at(-1).track.segs.flat().map((p) => p[0] / 1e5);
  const metres = (a, b) => Math.abs(a - b) * 111195;
  assert.ok(metres(lats[0], tout[0]) >= 299 && metres(lats.at(-1), tout.at(-1)) >= 299);
  assert.deepEqual(lats, Coupe.coupe(Parcours.decode(o.lignes.at(-1).track), IDENTITE).flat().map((p) => Number(p.lat.toFixed(6))));
  // L'image à partager suit la même coupe.
  const forme = await page.evaluate(() => window.TitanRoutes.shapeForSession(window.state.history.find((l) => l.sport === "trail")));
  assert.equal(forme.segs.flat().length, lats.length);
  const { m, s } = Coupe.partie(Parcours.decode(o.lignes.at(-1).track), IDENTITE);
  assert.deepEqual([forme.partie, forme.entier.partie, forme.entier.segs.flat().length], [{ m, s }, null, tout.length], "et le tracé entier, au choix : ce serveur n'a aucune zone");
  etatPropre(o); await o.fermer();
});

test("un serveur qui garde le secret du compte le donne : la session n'est plus lue, et sans secret rien ne part", async () => {
  const GARDE = "5d0c7a52-9e1b-4f3a-8c46-2b7e19d0a3f8", reglages = { drapeaux: { "screens.carte": false }, manquent: ["titan_route_shared_v1"] };
  const o = await ouvrir("seance", { ...reglages, cle: GARDE }), { page } = o;
  await page.locator("[data-trace]").first().click();
  const [t] = await Promise.all([page.waitForEvent("download"), page.locator("dialog[open] [data-rt-share]").click()]);
  const lats = [...(await lire(t)).matchAll(/lat="([\d.]+)"/g)].map((m) => Number(m[1])), attendu = (cle) => Coupe.coupe(Parcours.decode(o.lignes.at(-1).track), cle).flat().map((p) => Number(p.lat.toFixed(6)));
  assert.notDeepEqual(attendu(GARDE), attendu(IDENTITE)); assert.deepEqual(lats, attendu(GARDE));
  etatPropre(o); await o.fermer();
  const p = await ouvrir("seance", { ...reglages, cle: null });
  await p.page.locator("[data-trace]").first().click();
  let parti = 0; p.page.on("download", () => { parti++; });
  await p.page.locator("dialog[open] [data-rt-share]").click();
  await p.page.waitForFunction(() => /Le partage n’a pas abouti\. Rien n’est parti\./.test(document.querySelector("dialog[open]").innerText));
  assert.equal(parti, 0, "un compte sans secret à donner ne retombe pas sur son identité");
  etatPropre(p); await p.fermer();
});

test("un compte dont l'identité n'est pas lisible ne partage rien : le numéro du compte ne la remplace pas", async () => {
  const o = await ouvrir("seance", { drapeaux: { "screens.carte": false }, manquent: ["titan_route_shared_v1"], identites: [] }), { page } = o;
  await page.locator("[data-trace]").first().click();
  let parti = 0; page.on("download", () => { parti++; });
  await page.locator("dialog[open] [data-rt-share]").click();
  await page.waitForFunction(() => /Le partage n’a pas abouti\. Rien n’est parti\./.test(document.querySelector("dialog[open]").innerText));
  assert.equal(await page.evaluate(() => window.TitanRoutes.shapeForSession(window.state.history.find((l) => l.sport === "trail"))), null);
  assert.equal(parti, 0);
  etatPropre(o); await o.fermer();
});

test("les zones privées : ajoutées, corrigées, supprimées, cinq au plus ; un refus se dit en clair", async () => {
  const o = await ouvrir("/reglages#zones-privees", { fond: "absente" }), { page } = o, d = () => feuille(page);
  await d().getByText("Aucune zone.").waitFor();
  await d().getByRole("button", { name: "Ajouter une zone" }).click();
  await d().getByRole("button", { name: "Enregistrer" }).click();
  assert.equal(await d().getByRole("alert").innerText(), "Donne un nom à cette zone.");
  // Sans carte, une phrase le dit et rien n'est choisi à la place de la personne. Les coordonnées restent derrière leur bouton.
  await d().getByText("La carte n’est pas disponible. Utilise ta position, le départ de ta dernière sortie ou des coordonnées.").waitFor();
  assert.equal(await d().getByLabel("Latitude et longitude").isVisible(), false);
  await d().getByLabel("Nom").fill("Maison");
  await d().getByRole("button", { name: "Enregistrer" }).click();
  assert.equal(await d().getByRole("alert").innerText(), "Indique où se trouve cette zone.");
  assert.equal(await d().getByLabel("Latitude et longitude").evaluate((n) => n === document.activeElement), true, "sans carte, le refus mène aux coordonnées");
  await d().getByRole("button", { name: "Saisir des coordonnées", expanded: true }).click();
  await d().getByRole("button", { name: "Départ de ma dernière sortie" }).click();
  await d().getByText("Départ de ta sortie du 14 septembre.").waitFor();
  assert.equal(await d().getByLabel("Latitude et longitude").inputValue(), "45.85000, 6.11000");
  await d().getByRole("radio", { name: "600 m" }).click();
  await d().getByRole("button", { name: "Enregistrer" }).click();
  await d().getByText("Zone enregistrée. Tes prochains partages la cachent.").waitFor();
  assert.deepEqual((await o.appels("titan_private_zone_save_v1"))[0], { p_id: null, p_name: "Maison", p_lat: 45.85, p_lon: 6.11, p_radius_m: 600 });
  // Les deux écritures d'une position, la virgule comprise.
  await d().getByRole("button", { name: /Maison/ }).click();
  await d().getByRole("button", { name: "Saisir des coordonnées" }).click();
  await d().getByLabel("Latitude et longitude").fill("45,9 6,12");
  await page.evaluate(() => { window.__carte.erreur = { titan_private_zone_save_v1: "BAD_POSITION" }; });
  await d().getByRole("button", { name: "Enregistrer" }).click();
  await d().getByText("Indique où se trouve cette zone.").waitFor();
  await page.evaluate(() => { window.__carte.erreur = null; });
  await d().getByRole("button", { name: "Enregistrer" }).click();
  await d().getByText("Zone enregistrée. Tes prochains partages la cachent.").waitFor();
  assert.deepEqual(await page.evaluate(() => window.__carte.zones.map((z) => [z.name, z.lat, z.lon, z.radiusM])), [["Maison", 45.9, 6.12, 600]]);
  await d().getByRole("button", { name: /Maison/ }).click();
  await d().getByRole("button", { name: "Supprimer la zone" }).click();
  await d().getByRole("button", { name: "Supprimer la zone" }).click();
  await d().getByText("Zone supprimée.").waitFor();
  assert.deepEqual(await page.evaluate(() => window.__carte.zones), []);
  etatPropre(o); await o.fermer();

  const cinq = Array.from({ length: 5 }, (_, i) => ({ id: `00000000-0000-4000-8000-0000000f000${i}`, name: `Lieu ${i + 1}`, lat: 45.8 + i / 100, lon: 6.1, radiusM: 200 }));
  const p = await ouvrir("/reglages#zones-privees", { fond: "absente", zones: cinq });
  await feuille(p.page).getByText("Cinq zones au plus.").waitFor();
  assert.equal(await feuille(p.page).getByRole("button", { name: "Ajouter une zone" }).count(), 0);
  await p.fermer();
});

test("une zone qui retire un parcours déjà posé le dit, avec le nombre de sorties et de défis", async () => {
  for (const [retire, phrase] of [
    [{ outings: 1, challenges: 0 }, "Zone enregistrée. Ton parcours la traversait. Il est retiré d’une sortie. Le reste ne change pas."],
    [{ outings: 2, challenges: 1 }, "Zone enregistrée. Tes parcours la traversaient. Ils sont retirés de 2 sorties et d’un défi. Le reste ne change pas."],
    [{ outings: 0, challenges: 0 }, "Zone enregistrée. Tes prochains partages la cachent."],
  ]) {
    const o = await ouvrir("/reglages#zones-privees", { fond: "absente", retire }), { page } = o, d = () => feuille(page);
    await d().getByRole("button", { name: "Ajouter une zone" }).click();
    await d().getByLabel("Nom").fill("Maison");
    await d().getByRole("button", { name: "Saisir des coordonnées" }).click();
    await d().getByLabel("Latitude et longitude").fill("45.85, 6.11");
    await d().getByRole("button", { name: "Enregistrer" }).click();
    await d().getByText(phrase).waitFor();
    etatPropre(o); await o.fermer();
  }
});

test("une zone se place en déplaçant la carte sous le point : au doigt ou à la souris, d'une touche, et au clavier", async () => {
  const o = await ouvrir("/reglages#zones-privees"), { page } = o, d = () => feuille(page), champ = d().getByLabel("Latitude et longitude");
  await d().getByRole("button", { name: "Ajouter une zone" }).click();
  // Une zone neuve s'ouvre sur le départ de la dernière sortie, et le dit.
  await d().getByText("Départ de ta sortie du 14 septembre.").waitFor();
  const toile = d().getByRole("application", { name: "Carte pour placer la zone" }), lieu = async () => (await champ.inputValue()).split(", ").map(Number);
  await toile.waitFor();
  assert.deepEqual(await lieu(), [45.85, 6.11]);
  const boite = await toile.boundingBox(), [x, y] = [boite.x + boite.width / 2, boite.y + boite.height / 2], rond = () => d().locator(".ct-visee > i").evaluate((n) => n.getBoundingClientRect().width);
  assert.ok(boite.height >= 200, "la carte est assez haute pour viser");
  // 400 m de rayon : le cercle se mesure, il n'est pas décoratif.
  const large = await rond(); assert.ok(large > 80 && large < boite.height, `cercle de ${large} px`);
  // Glisser la carte vers la gauche amène l'est sous le point.
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x - 40, y, { steps: 6 }); await page.mouse.up();
  await page.waitForFunction(() => Number(document.querySelector("#z-lieu").value.split(", ")[1]) > 6.1105);
  const glisse = await lieu(); assert.ok(Math.abs(glisse[0] - 45.85) < 2e-4, "la latitude ne bouge pas");
  const attendu = 40 / large * 800 / (111195 * Math.cos(45.85 * Math.PI / 180));
  assert.ok(Math.abs(glisse[1] - 6.11 - attendu) < attendu * .6, `glissé de ${glisse[1] - 6.11}, attendu autour de ${attendu}`);
  assert.equal(await d().locator("[data-z-lieu]").innerText(), "", "la phrase du départ ne vaut plus");
  // Toucher un endroit l'amène sous le point.
  await page.mouse.click(x, y - 60);
  await page.waitForFunction((l) => Number(document.querySelector("#z-lieu").value.split(", ")[0]) > l + 5e-4, glisse[0]);
  // Deux touches de suite recentrent sans changer l'échelle.
  await page.mouse.dblclick(x, y); await page.waitForFunction(() => !document.querySelector("[data-z-lieu]").textContent);
  assert.ok(Math.abs(await rond() - large) < 2);
  // Au clavier : les flèches déplacent, + et − changent l'échelle sans changer le lieu.
  const avant = await lieu(); await toile.focus(); await page.keyboard.press("ArrowDown"); await page.keyboard.press("ArrowDown");
  await page.waitForFunction((l) => Number(document.querySelector("#z-lieu").value.split(", ")[0]) < l, avant[0]);
  const pose = await lieu(); await page.keyboard.press("+");
  await page.waitForFunction((l) => document.querySelector(".ct-visee > i").getBoundingClientRect().width > l * 1.8, large);
  assert.deepEqual(await lieu(), pose);
  await d().getByRole("button", { name: "Éloigner" }).click();
  await page.waitForFunction((l) => document.querySelector(".ct-visee > i").getBoundingClientRect().width < l * 1.2, large);
  assert.deepEqual(await lieu(), pose);
  // Le rayon change le cercle, pas le lieu.
  await d().getByRole("radio", { name: "200 m" }).click();
  await page.waitForFunction((l) => document.querySelector(".ct-visee > i").getBoundingClientRect().width < l * .7, large);
  assert.deepEqual(await lieu(), pose);
  assert.equal(await champ.isVisible(), false, "les coordonnées ne se montrent qu'à la demande");
  // De trop loin, le cercle ne montrerait rien : le lieu n'est plus choisi, et une phrase dit quoi faire.
  for (let i = 0; i < 6; i++) { await d().getByRole("button", { name: "Éloigner" }).click(); }
  await d().getByText("Rapproche la carte pour voir le cercle.").waitFor();
  assert.equal(await champ.inputValue(), "");
  await d().getByLabel("Nom").fill("Maison"); await d().getByRole("button", { name: "Enregistrer" }).click();
  assert.equal(await d().getByRole("alert").innerText(), "Indique où se trouve cette zone.");
  await d().getByRole("button", { name: "Départ de ma dernière sortie" }).click();
  await page.waitForFunction(() => document.querySelector("#z-lieu").value === "45.85000, 6.11000");
  await d().getByRole("button", { name: "Enregistrer" }).click();
  await d().getByText("Zone enregistrée. Tes prochains partages la cachent.").waitFor();
  assert.deepEqual((await o.appels("titan_private_zone_save_v1"))[0], { p_id: null, p_name: "Maison", p_lat: 45.85, p_lon: 6.11, p_radius_m: 200 });
  etatPropre(o); await o.fermer();
});

test("les zones privées restent invisibles drapeau fermé, et se disent absentes sans la migration", async () => {
  const o = await ouvrir("/reglages#confidentialite", { drapeaux: { "screens.carte": false } });
  await feuille(o.page).locator("[data-sante]").waitFor();
  assert.equal(await o.page.locator("[data-zones-privees]").count(), 0);
  await o.fermer();
  const p = await ouvrir("/reglages#confidentialite", { manquent: ["titan_private_zones_v1"] });
  await feuille(p.page).locator("[data-zones-privees]").click();
  await p.page.getByText("Les zones privées ne sont pas encore ouvertes.").waitFor();
  etatPropre(p); await p.fermer();
});

test("sur ordinateur : deux colonnes, sans défilement de côté ; un itinéraire prévu se compare à la sortie", async () => {
  const { ligne } = await import("./_carte.mjs"), { montee } = await import("../fixtures/carte/traces.cjs");
  const o = await ouvrir("seance", { largeur: 1440, hauteur: 900, fond: "absente", drapeaux: { "screens.gps": true }, sorties: (eventId) => [ligne(9, montee(), { eventId }), ligne(3, montee({ decale: 120 }), { origin: "planned", name: "Boucle du dimanche" })] }), { page } = o, carte = await explorer(page);
  const [g, dr] = await Promise.all([".ct-gauche", ".ct-droite"].map((x) => carte.locator(x).boundingBox()));
  assert.ok(dr.x >= g.x + g.width, "les listes sont à droite de la carte");
  assert.equal(await page.evaluate(() => { const d = document.querySelector("dialog[open]"); return d.scrollWidth <= d.clientWidth; }), true);
  assert.equal(await carte.locator(".ct-prevu").count(), 0);
  await page.getByRole("button", { name: "Afficher sur la carte" }).click();
  await feuille(page).getByRole("radio", { name: /Boucle du dimanche/ }).click();
  await carte.locator(".ct-prevu").first().waitFor({ state: "attached" });
  assert.ok(await carte.locator(".ct-ecart").count() > 0, "à 120 m de l'itinéraire, la sortie est en pointillés");
  etatPropre(o); await o.fermer();
});

test("le résultat d'une sortie importée et le bilan d'une sortie enregistrée montrent la même carte colorée", async () => {
  const o = await ouvrir("/training", { fond: "presente" }), { page } = o;
  await page.locator('input[type="file"]').first().setInputFiles({ name: "sortie.fit", mimeType: "application/octet-stream", buffer: Buffer.from(sortieDeMontre()) });
  await page.locator("[data-gpx-summary]").waitFor();
  await page.locator('[data-act="save"]').click();
  await page.locator("dialog[open]").filter({ hasText: "Noter des données de santé" }).getByRole("button", { name: "J’accepte" }).click();
  const resultat = page.locator(RESULTAT); await resultat.waitFor();
  await avecFond(resultat);
  assert.match(await resultat.locator(".maplibregl-ctrl-attrib").innerText(), /OpenStreetMap/);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await resultat.locator('[data-resultat="terminer"]').click();
  await page.waitForFunction(() => !document.querySelector("canvas.maplibregl-canvas"));
  etatPropre(o); await o.fermer();

  const p = await ouvrir("/sortie", { fond: "presente", drapeaux: { "screens.gps": true }, avant: () => {
    const g = window.__gps = { ok: null };
    Object.defineProperty(navigator, "geolocation", { configurable: true, value: { watchPosition(ok) { g.ok = ok; return 1; }, clearWatch() {}, getCurrentPosition(ok) { g.ok = ok; } } });
  }, heure: Date.parse("2026-12-20T09:00:00+01:00") });
  const q = p.page;
  await q.locator('[data-sport="running"]').click();
  await q.locator('[data-act="start"]').click();
  await q.locator('[data-gps-state="live"]').waitFor();
  await q.clock.pauseAt(Date.parse("2026-12-20T09:02:00+01:00"));
  for (let i = 0; i <= 60; i++) { await q.clock.runFor(5000); await q.evaluate((k) => window.__gps.ok({ timestamp: Date.now(), coords: { latitude: 45.88 + k * 15 / 111195, longitude: 6.13, accuracy: 5, altitude: null, altitudeAccuracy: null, speed: 3, heading: 0 } }), i); }
  await q.clock.resume();
  await q.locator('[data-act="finish"]').click();
  await q.locator("dialog.asc-sheet[open] [data-ok]").click();
  await q.locator('[data-gps-state="bilan"]').waitFor();
  await avecFond(q.locator("[data-map]"));
  assert.match(await q.locator("[data-map] .maplibregl-ctrl-attrib").innerText(), /OpenStreetMap/);
  assert.equal(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  etatPropre(p); await p.fermer();
});

test("aucun défaut d'accessibilité relevé par axe-core : la séance, la carte et ses trois vues, le plein écran, les zones", async () => {
  const axe = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
  const sansDefaut = async (page, ou) => {
    if (!await page.evaluate(() => !!window.axe)) await page.evaluate(axe);
    assert.deepEqual(await page.evaluate(async () => (await window.axe.run(document.querySelector("dialog[open]:last-of-type") || document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } })).violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(", ")}`)), [], ou);
  };
  const o = await ouvrir("seance", { abonne: true }), { page } = o; await avecFond(page.locator(".ct-hote"));
  await sansDefaut(page, "la séance");
  const carte = await explorer(page); await avecFond(carte); await sansDefaut(page, "les portions");
  await carte.locator('[data-ct-va="1"]').click();
  for (const vue of ["Kilomètres", "Passages"]) { await carte.getByRole("tab", { name: vue }).click(); await carte.getByRole("tab", { name: vue, selected: true }).waitFor(); await sansDefaut(page, vue); }
  await carte.getByRole("button", { name: "Carte en plein écran" }).click(); await page.locator("dialog.ct-ecran[open]").waitFor(); await sansDefaut(page, "le plein écran");
  etatPropre(o); await o.fermer();
  const z = await ouvrir("/reglages#zones-privees", { fond: "absente", zones: [{ id: "00000000-0000-4000-8000-0000000f0001", name: "Maison", lat: 45.9, lon: 6.12, radiusM: 400 }] });
  await feuille(z.page).locator("[data-z-ouvrir]").waitFor(); await sansDefaut(z.page, "la liste des zones");
  await feuille(z.page).locator("[data-z-ouvrir]").click(); await feuille(z.page).getByRole("button", { name: "Enregistrer" }).waitFor(); await sansDefaut(z.page, "une zone");
  await z.fermer();
});
