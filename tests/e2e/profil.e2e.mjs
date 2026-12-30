// L7 : le Profil et ses feuilles (PRF-01, 02, 03, 05, 10, 11, AVE-16), la carte publique et TITAN+ (ABO-01, 02, 03) sur le site.
// Reprend, sur le nouvel écran, les essais de profile-title, profile-passport, profile-showcase (vitrine) et pioneer-badge (Profil).
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, feuille, ouvrir, plat, releve } from "./_progres.mjs";
demarrer();
const profil = (page) => page.locator("#profil[aria-busy=false]");
const serveurLu = (page) => page.waitForFunction(() => window.TitanProfilServeur?.etat().lu);
const ferme = (page) => page.waitForFunction(() => !document.querySelector("dialog[open], dialog.feuille") && !history.state?.titanCouche);
const message = (page, texte) => page.getByText(texte, { exact: true }).waitFor();
/** Un compte de démonstration, lectures du Profil faites. */
async function compte(t, nom = "regulier", chemin = "/profile", options = {}) {
  const f = await ouvrir(nom, chemin, options);
  t.after(async () => { await f.context.close(); assert.deepEqual(f.erreurs, []); });
  if (nom) await serveurLu(f.page);
  await profil(f.page).waitFor();
  return f;
}
/** Le serveur simulé pour les trois écritures du Profil : il garde ce qu'on lui envoie, comme le vrai, ou refuse (srv.erreur). */
const tenir = (page) => page.evaluate(() => {
  const vrai = window.titanClient.rpc.bind(window.titanClient), srv = window.srv = { appels: [], erreur: null };
  const nom = (key) => ({ key, label: key?.startsWith("exp:") ? "Passe-brume" : null });
  const faire = { titan_set_displayed_title: (p) => nom(p.p_key), titan_set_showcase_v1: (p) => p.p_keys.map(nom),
    titan_public_card_save: (p) => { const c = window.TitanProfilServeur.etat().carte; return { ...c, enabled: p.p_enabled ?? c.enabled, show: { ...c.show, ...p.p_show }, slug: p.p_new_link ? "nouveau123" : c.slug }; } };
  window.titanClient.rpc = (n, p) => {
    if (!faire[n]) return vrai(n, p);
    srv.appels.push([n, structuredClone(p)]);
    const r = Promise.resolve(srv.erreur ? { data: null, error: srv.erreur } : { data: faire[n](p), error: null });
    r.setHeader = () => r;
    return r;
  };
});
const large = (page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

// F39 : la grille des dernières séances est un contenu, comme les images d'un fil. Elle se compte à part ; tout le reste garde ses plafonds, et
// ce qui fait le Profil (qui, combien, quoi) se voit sans défiler.
test("Profil : ses séances en images, puis 55 mots et 11 commandes au plus, tout ce que la mission demande et rien en double", async (t) => {
  // Ce compte n'accompagne personne : depuis F3, un appareil neuf le demande et montre l'espace coach à qui en a un (coach-juste.e2e.mjs).
  const { page } = await compte(t, "regulier", "/profile", { changer: (d) => { const s = d.rpc.titan_coach_portal.cases.snapshot; s.links = s.links.filter((l) => l.coach_id !== d.owner); s.plan = null; } });
  await page.waitForFunction(() => window.TitanCoachMemoire.lire(window.state.user.id));
  const r = await releve(page), cases = page.locator(".pf-tuiles a:visible"), n = await cases.count();
  const motsDesCases = (await cases.evaluateAll(els => els.map(e => e.innerText).join(" "))).match(/[\p{L}\p{N}]+/gu).length;
  assert.equal(n, 9);
  assert.ok(r.mots - motsDesCases <= 55, `${r.mots} mots, dont ${motsDesCases} dans les cases`);
  assert.ok(r.ecrans <= 2, `${r.ecrans} écrans`);
  assert.ok(r.commandes - n <= 11, `${r.commandes} commandes, dont ${n} cases`);
  assert.deepEqual(r.petites, []);
  // Portrait de 88 px au moins, les trois chiffres et la première rangée de séances visibles à l'ouverture ; le niveau, l'année, vitrine, quatre rangées ; les réglages derrière la roue.
  const portrait = await page.locator("#profil .pf-moi img").boundingBox();
  assert.ok(portrait.width >= 88 && portrait.height >= 88, JSON.stringify(portrait));
  assert.match(plat(await page.locator("[data-niveau]").innerText()), /^Niveau 14, Gardien$/);
  const bas = async (s) => { const b = await page.locator(s).boundingBox(); return b.y + b.height; };
  assert.ok(await bas('[data-chiffre="semaines"]') < 844 - 64 && await bas(".pf-tuiles li:nth-child(3)") < 844 - 64, "les chiffres et trois séances se voient sans défiler");
  assert.equal(await page.locator("[data-annee] svg").first().isVisible(), true);
  // Chaque case nomme sa séance et l'ouvre.
  for (const [nom, href] of await cases.evaluateAll(els => els.map(e => [(e.getAttribute("aria-label") || e.textContent).trim(), e.getAttribute("href")]))) { assert.ok(nom.length > 5, nom); assert.match(href, /^\/journal\?session=/); }
  assert.ok(await page.locator("[data-insigne]").count() <= 3);
  assert.deepEqual(await page.locator("[data-rangee]").evaluateAll(els => els.map(e => [e.dataset.rangee, e.getAttribute("href")])), [["coach", "/coaching"], ["personnaliser", "/boutique"], ["public", "#public"], ["titan-plus", "#titan-plus"]]);
  assert.equal(await page.locator('.asc-topbar a[href="/reglages"]').isVisible(), true);
  assert.equal(await page.locator("#profil details, #profil select, #profil [data-reglage]").count(), 0, "aucun volet, aucun réglage");
  // PRF-02 : ni commande ni titre en double.
  for (const s of ["#contenu :is(a, button)", "#contenu :is(h1, h2, h3)"]) {
    const noms = await page.locator(s).evaluateAll(els => els.map(e => (e.getAttribute("aria-label") || e.textContent).replace(/\s+/g, " ").trim()));
    assert.equal(new Set(noms).size, noms.length, noms.join(" | "));
  }
});

test("Mon année : 52 semaines et trois chiffres, les mêmes que le journal", async (t) => {
  const { page } = await compte(t);
  const attendu = await page.evaluate(() => {
    const P = window.TitanProgress, F = window.TitanFormat, lundi = F.weekStart(new Date()), debut = F.addDays(lundi, -7 * 51);
    const an = P.activeLogs(window.state.history).filter(l => F.weekStart(l.date) >= debut && F.weekStart(l.date) <= lundi);
    return { seances: an.length, temps: F.duration(an.reduce((n, l) => n + (P.minutesOf(l).minutes || 0), 0)), semaines: new Set(an.map(l => F.dateKey(F.weekStart(l.date)))).size };
  });
  const lu = async (id) => plat(await page.locator(`[data-chiffre="${id}"]`).innerText());
  assert.equal(await lu("seances"), `${attendu.seances} séances`);
  // F39 (changé exprès, avis du 29/12) : le temps s'écrit comme dans Séances et Statistiques, à la minute, et non plus en heures rondes.
  assert.equal(await lu("temps"), `${plat(attendu.temps)} de sport`);
  assert.equal(await lu("semaines"), `${attendu.semaines} semaines actives`);
  // La lecture au doigt ou au clavier nomme la semaine et son temps.
  const curseur = page.locator("[data-annee] .gr-lecture");
  assert.equal(await curseur.getAttribute("max"), "51");
  await curseur.focus(); await page.keyboard.press("ArrowLeft");
  assert.match(await curseur.getAttribute("aria-valuetext"), /^Semaine du \d/);
});

test("Niveau : la feuille donne l'avancée, le prochain grade et un niveau par sport ; #maitrise l'ouvre encore", async (t) => {
  const { page, aller } = await compte(t);
  await page.locator("[data-niveau]").click();
  const f = feuille(page);
  assert.match(plat(await f.innerText()), /Encore [\d ]+ XP avant le niveau 15.*Prochain grade : Champion, au niveau 15.*Niveau par sport/);
  const attendu = await page.evaluate(() => window.TitanProgress.mastery(window.state.history).map(m => [m.sport, `Niveau ${m.level}`]));
  assert.deepEqual(await f.locator("[data-sport]").evaluateAll(els => els.map(e => [e.dataset.sport, e.querySelector(".d").textContent.trim()])), attendu);
  assert.equal(await f.locator("tbody tr").count(), 9, "ce que demande chaque niveau");
  await page.goBack(); await ferme(page);
  assert.equal(await page.evaluate(() => "niveau" in document.activeElement.dataset), true, "le curseur revient");
  await aller("/profile#maitrise");
  await feuille(page).getByText("Niveau par sport").waitFor();
});

test("Niveau par sport : deux cents sports pratiqués restent tous atteignables", async (t) => {
  const { page } = await compte(t);
  const dernier = await page.evaluate(() => {
    const sports = window.TitanSports.all().slice(0, 200), t0 = Date.now() - 864e5;
    window.state.history = sports.map((s, i) => ({ id: `s${i}`, client_event_id: `s${i}`, sport: s.id, unit: "min", val: 400 - i, date: new Date(t0 - i * 6e4).toISOString(), details: { duration: 400 - i } }));
    dispatchEvent(new CustomEvent("titan:history-updated"));
    return sports.length;
  });
  assert.equal(dernier, 200);
  await page.locator("[data-niveau]").click();
  const lignes = feuille(page).locator("[data-sport]");
  assert.equal(await lignes.count(), 200);
  await lignes.last().scrollIntoViewIfNeeded();
  assert.equal(await lignes.last().isVisible(), true);
  assert.equal(await large(page), true);
});

test("Titre porté : un titre gagné se porte, se retire, et un refus du serveur ne change rien", async (t) => {
  const { page } = await compte(t);
  await tenir(page);
  const titre = page.locator("[data-titre]");
  assert.match(await titre.getAttribute("aria-label"), /^Titre porté : Passe-brume/);
  await titre.click();
  const choix = feuille(page).locator("[data-choix]");
  const cles = await choix.evaluateAll(els => els.map(e => e.dataset.choix));
  assert.equal(cles[0], "", "« Aucun titre » d'abord");
  assert.ok(cles.includes("chapter:aube:1") && cles.some(k => k.startsWith("exp:")));
  await feuille(page).locator('[data-choix="chapter:aube:1"]').click(); await ferme(page);
  await page.waitForFunction(() => window.TitanProfilServeur.etat().porte?.key === "chapter:aube:1");
  assert.deepEqual(await page.evaluate(() => window.srv.appels), [["titan_set_displayed_title", { p_key: "chapter:aube:1" }]]);
  await page.evaluate(() => { window.srv.erreur = { code: "42501", message: "NOT_EARNED" }; });
  await titre.click(); await feuille(page).locator('[data-choix="chapter:aube:2"]').click(); await ferme(page);
  await message(page, "Cet insigne n’est pas encore gagné.");
  assert.equal(await page.evaluate(() => window.TitanProfilServeur.etat().porte.key), "chapter:aube:1");
  await page.evaluate(() => { window.srv.erreur = null; });
  await titre.click(); await feuille(page).locator('[data-choix=""]').click(); await ferme(page);
  await message(page, "Titre retiré.");
  assert.equal(plat(await titre.innerText()), "Porter un titre");
});

test("Titre porté : hors ligne, rien ne part et l'écran le dit", async (t) => {
  const { page, context } = await compte(t);
  await tenir(page);
  await page.locator("[data-titre]").click();
  await context.setOffline(true);
  await feuille(page).locator('[data-choix="chapter:aube:1"]').click(); await ferme(page);
  await message(page, "Il faut le réseau pour changer cela.");
  assert.deepEqual(await page.evaluate(() => window.srv.appels), []);
});

test("Vitrine : trois insignes au plus, dans l'ordre choisi ; en retirer un libère la place ; un refus se dit", async (t) => {
  const { page } = await compte(t);
  await tenir(page);
  await page.locator("[data-vitrine-choisir]").click();
  const inter = (k) => feuille(page).locator(`[data-vitrine-cle="${k}"]`), cles = () => page.evaluate(() => window.TitanProfilServeur.etat().vitrine.map(x => x.key));
  const debut = await cles();
  assert.equal(debut.length, 2);
  await inter("chapter:aube:1").click();
  await page.waitForFunction(() => window.TitanProfilServeur.etat().vitrine.length === 3);
  assert.deepEqual(await cles(), [...debut, "chapter:aube:1"], "l'ordre choisi est gardé");
  assert.equal(await inter("chapter:aube:2").isDisabled(), true, "pas de quatrième");
  await inter("chapter:aube:1").click();
  await page.waitForFunction(() => window.TitanProfilServeur.etat().vitrine.length === 2);
  assert.equal(await inter("chapter:aube:2").isDisabled(), false);
  await page.evaluate(() => { window.srv.erreur = { code: "42501", message: "NOT_EARNED" }; });
  await inter("chapter:aube:2").click();
  await message(page, "Cet insigne n’est pas encore gagné.");
  assert.equal(await inter("chapter:aube:2").isChecked(), false);
  assert.deepEqual(await cles(), debut);
  assert.equal(await page.evaluate(() => window.srv.appels.length), 3);
  await page.keyboard.press("Escape"); await ferme(page);
  assert.equal(await page.locator("[data-vitrine] [data-insigne]").count(), 2);
});

test("Vitrine : quand elle n'arrive pas, le Profil le dit et « Réessayer » la relit, une seule fois ; un serveur qui ne l'a pas n'affiche rien", async (t) => {
  const { page } = await compte(t);
  await page.evaluate(() => {
    const vrai = window.titanClient.rpc.bind(window.titanClient), srv = window.srv = { lues: 0, erreur: { code: "XX000", message: "panne d'essai" } };
    window.titanClient.rpc = (n, p) => {
      if (n !== "titan_showcase_v1") return vrai(n, p);
      srv.lues++;
      if (!srv.erreur) return vrai(n, p);
      const non = Promise.resolve({ data: null, error: srv.erreur }); non.setHeader = () => non; return non;
    };
  });
  const relire = () => page.evaluate(() => { dispatchEvent(new CustomEvent("titan:account-changing")); dispatchEvent(new CustomEvent("titan:history-updated")); });
  await relire();
  const zone = page.locator("[data-vitrine]");
  await zone.getByText("Ta vitrine n’est pas arrivée.").waitFor();
  // L'écran se redessine souvent : la panne ne redemande rien d'elle-même.
  await page.evaluate(async () => { for (let k = 0; k < 4; k++) { dispatchEvent(new CustomEvent("titan:history-updated")); await new Promise((ok) => setTimeout(ok, 60)); } });
  assert.equal(await page.evaluate(() => window.srv.lues), 1);
  await page.evaluate(() => { window.srv.erreur = null; });
  await zone.getByRole("button", { name: "Réessayer" }).click();
  await zone.locator("[data-insigne]").first().waitFor();
  assert.equal(await page.evaluate(() => window.srv.lues), 2);
  await page.evaluate(() => { window.srv.erreur = { code: "PGRST202", message: "Could not find the function" }; });
  await relire();
  await page.waitForFunction(() => window.srv.lues === 3 && window.TitanProfilServeur.etat().lu);
  await zone.waitFor({ state: "detached" });
});

test("Vitrine : les longues sorties y gardent leurs souvenirs et leur image, sans rien donner", async (t) => {
  const { page } = await compte(t);
  await page.evaluate(() => {
    window.state.history = [{ id: "long", client_event_id: "long", sport: "cycling", unit: "km", val: 320, xp: 1800, date: new Date(Date.now() - 864e5).toISOString(), syncStatus: "confirmed", details: { duration: 1200, elevation: 4200, serverReward: true } }];
    dispatchEvent(new CustomEvent("titan:history-updated"));
  });
  await page.locator("[data-vitrine-choisir]").click();
  const bloc = feuille(page).locator("[data-endurance]");
  assert.match(plat(await bloc.innerText()), /Ultra : 300 km.*3 000 m de dénivelé/);
  assert.equal(await bloc.locator('[data-exploit="endurance:distance:300"]').count(), 1);
  assert.doesNotMatch(await bloc.innerText(), /\bXP\b|crédit/);
  await bloc.locator("[data-exploit-image]").click();
  await page.waitForFunction(() => [...document.querySelectorAll("dialog[open] img")].some(i => /^(data:image\/png|blob:)/.test(i.src)));
});

test("Partager mon année : une image avec la crête et les trois chiffres", async (t) => {
  const { page } = await compte(t);
  await page.evaluate(() => { window.demandes = []; const ouvrir = window.TitanCard.open; window.TitanCard.open = (o) => { window.demandes.push(o); return ouvrir(o); }; });
  await page.getByRole("button", { name: "Partager mon année" }).click();
  await page.waitForFunction(() => [...document.querySelectorAll("dialog[open] img")].some(i => /^(data:image\/png|blob:)/.test(i.src)));
  const o = await page.evaluate(() => window.demandes[0]);
  assert.equal(o.kind, "year"); assert.equal(o.minutes.length, 52); assert.equal(o.stats.length, 3);
});

test("Carte publique : l'aperçu suit chaque interrupteur, sur le même écran, et c'est la carte que les autres voient", async (t) => {
  const { page } = await compte(t);
  await tenir(page);
  await page.locator('[data-rangee="public"]').click();
  await page.getByRole("heading", { level: 1, name: "Carte publique" }).waitFor();
  const apercu = page.locator("[data-carte-apercu]"), inter = (k) => page.locator(`[data-carte-montre="${k}"]`);
  const box = await apercu.boundingBox(), premier = await inter("name").boundingBox();
  assert.ok(box.y >= 0 && box.y + box.height <= premier.y && premier.y < 844, "l'aperçu est au-dessus, visible avec les interrupteurs");
  // Chaque interrupteur retire de l'aperçu ce qu'il nomme.
  for (const [k, partie] of [["level", "[data-carte-niveau]"], ["totals", "[data-carte-totaux]"], ["sports", "[data-carte-sports]"], ["titles", "[data-carte-vitrine]"]]) {
    assert.equal(await apercu.locator(partie).count(), 1, k);
    await inter(k).click();
    await apercu.locator(partie).waitFor({ state: "detached" });
  }
  await inter("name").click();
  await apercu.getByText("Athlète TITAN").waitFor();
  assert.equal(await page.evaluate(() => window.srv.appels.length), 5);
  // Éteinte, la carte le montre et ne se partage plus.
  await page.locator("[data-carte-active]").click();
  await message(page, "Carte désactivée. Le lien ne s’ouvre plus.");
  assert.equal(await page.locator("[data-carte-partager]").count(), 0);
  assert.equal(await page.locator("[data-carte-montre]").count(), 0);
  // PRF-10 : ce qui reste privé tient en une phrase, sans liste de refus.
  assert.doesNotMatch(await page.locator("#profil").innerText(), /jamais|ne (?:montre|contient)/i);
  await page.goBack();
  await page.getByRole("heading", { level: 1, name: "Profil" }).waitFor();
  assert.match(plat(await page.locator('[data-rangee="public"]').innerText()), /Désactivée/);
});

test("Carte publique : partager donne le lien, un code QR et l'adresse à copier", async (t) => {
  const { page, context } = await compte(t, "regulier", "/profile#public");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.locator("[data-carte-partager]").click();
  const lien = await feuille(page).locator("input[readonly]").inputValue();
  assert.match(lien, /^https:\/\/titan-app\.fr\/u\/[a-z0-9]{10}$/);
  await feuille(page).locator(".pf-code svg").waitFor();
  assert.equal(await feuille(page).getByRole("link", { name: "Voir ma carte" }).getAttribute("href"), new URL(lien).pathname);
  await feuille(page).locator("[data-carte-copier]").click();
  await message(page, "Lien copié.");
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), lien);
});

test("Pionnier : l'insigne se lit dans le Profil de qui l'a, et nulle part ailleurs", async (t) => {
  const { page } = await compte(t);
  assert.equal(plat(await page.locator("[data-pionnier]").innerText()), "Pionnier, Fondateurs 2026");
  const sans = await compte(t, "regulier", "/profile", { changer: (d) => { d.rpc.titan_pioneer_v1 = { granted: false }; } });
  assert.equal(await sans.page.locator("[data-pionnier]").count(), 0);
});

test("Profil : débuter, sans compte, séances en route, séances perdues, hors ligne", async (t) => {
  const neuf = await compte(t, "nouveau");
  await neuf.page.getByText("Ton année se dessine séance après séance.").waitFor();
  assert.equal(await neuf.page.locator("[data-annee]").getByRole("link", { name: "Nouvelle séance" }).getAttribute("href"), "/training");
  assert.ok((await releve(neuf.page)).petites.length === 0);
  assert.equal(await neuf.page.getByRole("heading", { name: "Ma collection" }).count(), 0, "aucun titre sans rien dessous");
  const sans = await compte(t, null);
  await sans.page.getByRole("heading", { name: "Sans compte" }).waitFor();
  assert.equal(await sans.page.getByRole("link", { name: "Créer un compte" }).getAttribute("href"), "/login?mode=signup&next=%2Fprofile");
  assert.deepEqual(await sans.page.locator("nav.pf-rangees [data-rangee]").evaluateAll(e => e.map(x => x.dataset.rangee)), ["personnaliser"]);
  const { page } = await compte(t);
  // Des séances qui ne sont pas arrivées ne sont pas une année vide.
  await page.evaluate(() => { window.garde = window.state.history; window.state.history = []; window.titanCloudHistoryLoadedAt = 0; dispatchEvent(new CustomEvent("titan:pending-changed")); });
  await page.locator('[data-annee][aria-busy="true"]').waitFor();
  assert.doesNotMatch(await page.locator("#profil").innerText(), /se dessine/);
  await page.evaluate(() => dispatchEvent(new CustomEvent("titan:history-error")));
  await page.getByText("Tes séances ne sont pas arrivées.").waitFor();
  assert.equal(await page.locator("[data-recharger]").count(), 1);
  await page.evaluate(() => { window.state.history = window.garde; window.titanCloudHistoryLoadedAt = Date.now(); dispatchEvent(new CustomEvent("titan:history-updated")); });
  await page.locator('[data-chiffre="seances"]').waitFor();
});

test("Profil : changer de compte ferme les feuilles et vide l'écran", async (t) => {
  const { page } = await compte(t);
  await page.locator("[data-niveau]").click();
  await feuille(page).waitFor();
  await page.evaluate(() => { window.titanAccountTransition = { ...(window.titanAccountTransition || {}), active: true }; dispatchEvent(new CustomEvent("titan:account-changing")); });
  await ferme(page);
  assert.equal(plat(await page.locator("#profil").innerText()), "Chargement", "rien de l'ancien compte");
  assert.equal(await page.locator("#profil").getAttribute("aria-busy"), "true");
});

for (const width of [320, 360, 834, 1440]) test(`Profil à ${width} px, texte à 200 % : rien ne dépasse, tout se touche`, async (t) => {
  const { page } = await compte(t, "regulier", "/profile", { width });
  for (const taille of ["", "200%"]) {
    await page.evaluate((taille) => { document.documentElement.style.fontSize = taille; if (taille) window.state.user.name = "UnNomDeCompteTrèsLongSansEspace"; window.TitanProfil.rendre(); }, taille);
    assert.equal(await large(page), true, `${width} px ${taille}`);
    assert.deepEqual((await releve(page)).petites, []);
  }
  for (const ancre of ["#public", "#titan-plus"]) {
    await page.evaluate((a) => { location.hash = a; }, ancre);
    await page.waitForFunction((a) => document.querySelector("main").dataset.vue === a.slice(1), ancre);
    assert.equal(await large(page), true, `${ancre} à ${width} px`);
  }
});

/* ---------- TITAN+ ---------- */
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
test("TITAN+ : un écran, 80 mots, quatre avantages, un bouton vers Google Play et le prix en France", async (t) => {
  const { page } = await compte(t);
  await page.locator('[data-rangee="titan-plus"]').click();
  await page.locator('[data-plus="offre"]').waitFor();
  const r = await releve(page);
  assert.ok(r.mots <= 80, `${r.mots} mots`); assert.ok(r.ecrans <= 1, `${r.ecrans} écran`); assert.ok(r.commandes <= 5, `${r.commandes} commandes`);
  assert.equal(await page.locator("[data-avantage]").count(), 4);
  const play = page.getByRole("link", { name: "Continuer sur Google Play" });
  const url = new URL(await play.getAttribute("href"));
  assert.equal(url.origin + url.pathname + "?id=" + url.searchParams.get("id"), "https://play.google.com/store/apps/details?id=fr.titanapp.app");
  assert.equal(url.searchParams.get("referrer"), "utm_source=titan-site&utm_medium=web&utm_campaign=profil", "aucune donnée personnelle");
  const texte = plat(await page.locator("#profil").innerText());
  assert.match(texte, /4,99 € par mois, sans engagement Prix français\. Ailleurs, vois Google Play\. Continuer sur Google Play/);
  assert.deepEqual(texte.match(/\d+(?:,\d+)?\s?€/g), ["4,99 €"], "un seul montant");
  assert.match(texte, /20 routines, 10 analyses enregistrées 5 routines en gratuit/); assert.doesNotMatch(texte, /emprunter/);
  assert.equal(texte.match(/Aucun avantage/g).length, 1); assert.match(texte, /Aucun avantage dans l’aventure ni dans les défis\.$/);
  // ABO-02 : les deux moitiés de l'année, côte à côte, au-dessus de la même crête.
  // Ce compte a six mois d'historique : depuis F3, les périodes sont celles qu'il remplit. Avec un an, 26 et 26 (essai suivant).
  assert.deepEqual((await page.locator(".pf-cotes .t-legende").allInnerTexts()).map(plat), ["12 semaines d’avant", "12 dernières semaines"]);
  await page.locator("[data-retour]").click();
  await page.getByRole("heading", { level: 1, name: "Profil" }).waitFor();
});
test("TITAN+ : déjà abonné, l'écran dit la date, sans prix ni achat", async (t) => {
  const { page } = await compte(t, "abonne", "/profile#titan-plus");
  await page.getByText(/^Prochain renouvellement le \d/).waitFor();
  assert.equal(await page.locator('[data-plus="actif"]').count(), 1);
  assert.equal(await page.locator("[data-play], [data-checkout], [data-play-checkout]").count(), 0);
  // N10 : le bouton ouvre la comparaison montrée ici, déjà réglée.
  assert.equal(await page.getByRole("link", { name: "Comparer mes périodes" }).getAttribute("href"), "/stats?comparer=12&avec=running#analyses");
  assert.ok((await releve(page)).ecrans <= 1);
});
test("TITAN+ : l'exemple vient des vraies séances, au compte près (N10)", async (t) => {
  let journal; const { page } = await compte(t, "regulier", "/profile#titan-plus", { changer: (d) => { journal = d.history; } });
  await page.locator('[data-exemple="12"]').waitFor();
  // Refait ici sans le module : semaines finies, le jour de chaque séance à Paris, la course seule.
  const jour = (v) => new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(new Date(v)), lundi = new Date(`${jour(Date.now())}T12:00:00Z`);
  lundi.setUTCDate(lundi.getUTCDate() - ((lundi.getUTCDay() + 6) % 7));
  const avant = (n) => new Date(lundi.getTime() - n * 7 * 864e5).toISOString().slice(0, 10);
  const compte_ = (du, au) => journal.filter((l) => l.sport === "running" && !l.archived_at && !l.is_suspicious && !["rejected", "flagged", "pending_review"].includes(l.status) && jour(l.date) >= du && jour(l.date) < au).length;
  assert.deepEqual((await page.locator(".pf-cotes .t-secondaire").allInnerTexts()).map(plat), [`${compte_(avant(24), avant(12))} séances`, `${compte_(avant(12), avant(0))} séances`]);
  assert.match(plat(await page.locator(".pf-deux").innerText()), /^Tes séances : course à pied/);
});
test("TITAN+ : trop peu de séances, rien n'est dessiné ni inventé (N10)", async (t) => {
  const { page } = await compte(t, "regulier", "/profile#titan-plus", { changer: (d) => { d.history = d.history.filter((l) => Date.now() - Date.parse(l.date) < 20 * 864e5); } });
  await page.getByText("Ta comparaison apparaîtra ici : 4 semaines complètes face aux 4 d’avant. Il faut au moins 2 semaines avec une séance de chaque côté.").waitFor();
  assert.equal(await page.locator("#profil svg .m, .pf-deux").count(), 0);
  // La personne nouvelle lit le même prix, sous le même plafond.
  assert.match(plat(await page.locator("[data-prix]").innerText()), /^4,99 € par mois, sans engagement Prix français\. Ailleurs, vois Google Play\.$/);
  const { mots } = await releve(page); assert.ok(mots <= 80, `${mots} mots`);
  assert.doesNotMatch(await page.locator("#profil").innerText(), /Exemple/);
});
for (const [nom, plus] of [["regulier", "offre"], ["abonne", "actif"]]) test(`TITAN+ à 320 px, ${plus} : la dernière ligne se lit en entier au-dessus de la barre du bas`, async (t) => {
  const { page } = await compte(t, nom, "/profile#titan-plus", { width: 320, height: 568 });
  await page.locator(`[data-plus="${plus}"]`).waitFor();
  for (const taille of ["", "200%"]) {
    const [bas, barre] = await page.evaluate((taille) => { document.documentElement.style.fontSize = taille; window.scrollTo(0, document.documentElement.scrollHeight); return ["[data-plus] > :last-child", ".asc-tabbar"].map((s) => document.querySelector(s).getBoundingClientRect()).map((r, i) => (i ? r.top : r.bottom)); }, taille);
    assert.ok(bas <= barre, `${taille || "100%"} : la ligne finit à ${bas}, la barre commence à ${barre}`);
    assert.equal(await large(page), true, `${taille || "100%"} : rien ne dépasse`);
  }
});
test("TITAN+ : le laboratoire n'est promis que si son drapeau est ouvert, même en retard (N10)", async (t) => {
  const { page } = await compte(t, "regulier", "/profile#titan-plus");
  await page.locator('[data-plus="offre"]').waitFor();
  assert.doesNotMatch(await page.locator("#profil").innerText(), /laboratoire/i);
  await page.evaluate(() => { const vrai = window.titanFlags.enabled; window.titanFlags.enabled = (cle, sinon) => (cle === "screens.laboratoire" ? true : vrai.call(window.titanFlags, cle, sinon)); window.dispatchEvent(new CustomEvent("titan:flags-updated")); });
  await page.locator('[data-avantage="laboratoire"]').waitFor();
  assert.equal(await page.locator("[data-avantage]").count(), 5);
});
test("TITAN+ : les pièces du jour ne sont promises que si le village est ouvert ; la phrase d'équité suit", async (t) => {
  const { page } = await compte(t, "regulier", "/profile#titan-plus");
  const offre = page.locator('[data-plus="offre"]');
  await offre.waitFor();
  assert.doesNotMatch(await offre.innerText(), /pièces du jour/i);
  assert.match(await offre.innerText(), /Aucun avantage dans l’aventure ni dans les défis\./);
  await page.evaluate(() => { const vrai = window.titanFlags.enabled; window.titanFlags.enabled = (cle, sinon) => (cle === "screens.village" ? true : vrai.call(window.titanFlags, cle, sinon)); window.dispatchEvent(new CustomEvent("titan:flags-updated")); });
  await page.locator('[data-avantage="piecesDuJour"]').waitFor();
  assert.match(await offre.innerText(), /Les pièces du jour, sans pub[\s\S]*Aucun avantage dans les défis ni dans les classements\./);
  assert.doesNotMatch(await offre.innerText(), /dans l’aventure/);
});
test("TITAN+ : résilier ouvre le magasin d'un geste, sans écran entre les deux, à la taille de s'abonner (N10)", async (t) => {
  const { page } = await compte(t, "abonne", "/profile#titan-plus");
  await page.getByText(/^Prochain renouvellement le \d/).waitFor();
  const lien = page.getByRole("link", { name: "Résilier sur Google Play" });
  assert.equal(await lien.getAttribute("href"), "https://play.google.com/store/account/subscriptions");
  assert.equal(await lien.innerText(), "Résilier");
  const taille = (l) => l.evaluate((x) => { const r = x.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }), sienne = await taille(lien);
  assert.deepEqual(sienne, await taille(page.getByRole("link", { name: "Comparer mes périodes" })));
  assert.equal(await page.locator("dialog[open]").count(), 0);
  const visiteur = await compte(t, "regulier", "/profile#titan-plus");
  assert.deepEqual(sienne, await taille(visiteur.page.getByRole("link", { name: "Continuer sur Google Play" })));
  assert.doesNotMatch(await page.locator("#profil").innerText(), /dommage|perdr|vraiment|sûr|rest(e|er) avec|offre spéciale|réduction/i);
});
test("TITAN+ : sur l'iPhone, ni prix ni Google Play ; le bouton ouvre la page des offres", async (t) => {
  const { page } = await compte(t);
  await page.evaluate((ua) => { Object.defineProperty(navigator, "userAgent", { get: () => ua }); location.hash = "#titan-plus"; }, IPHONE);
  await page.locator('[data-plus="offre"]').waitFor();
  assert.equal(await page.locator("[data-play], a[href*='play.google.com']").count(), 0);
  assert.doesNotMatch(await page.locator("#profil").innerText(), /Google|Prix/);
  assert.equal(await page.locator("[data-offres]").getAttribute("href"), "/titan-plus#concret");
});
test("TITAN+ : sans compte, l'offre se lit et le bouton crée le compte ; sans séance, rien n'est inventé", async (t) => {
  const { page } = await compte(t, null, "/profile#titan-plus");
  assert.equal(await page.locator("[data-avantage]").count(), 4);
  assert.equal(await page.getByRole("link", { name: "Créer un compte" }).getAttribute("href"), "/login?mode=signup&next=%2Fprofile%23titan-plus");
  // N10 : le dessin d'exemple a disparu. L'écran dit ce qui manque, et ne montre aucune séance fictive.
  await page.locator('[data-exemple="rien"]').waitFor();
  assert.equal(await page.locator(".pf-deux").count(), 0);
});
test("TITAN+ : un an d'historique, 26 semaines contre 26", async (t) => {
  const recule = (v) => (v ? new Date(Date.parse(v) - 182 * 864e5).toISOString() : v);
  const { page } = await compte(t, "abonne", "/profile#titan-plus", { changer: (d) => { d.history = [...d.history, ...d.history.map((l) => ({ ...l, id: l.id.replace(/^.{4}/, "f3f3"), client_event_id: l.client_event_id && `an-${l.client_event_id}`, date: recule(l.date), performed_at: recule(l.performed_at), created_at: recule(l.created_at) }))]; } });
  assert.deepEqual((await page.locator(".pf-cotes .t-legende").allInnerTexts()).map(plat), ["26 semaines d’avant", "26 dernières semaines"]);
});
test("TITAN+ : six mois d'historique, deux périodes pleines (F3)", async (t) => {
  const { page } = await compte(t, "abonne", "/profile#titan-plus");
  assert.deepEqual((await page.locator(".pf-cotes .t-legende").allInnerTexts()).map(plat), ["12 semaines d’avant", "12 dernières semaines"]);
  const montagnes = await page.locator(".pf-deux path.m").evaluateAll((l) => l.map((x) => x.getBoundingClientRect().x)), milieu = await page.locator(".pf-deux").evaluate((x) => { const r = x.getBoundingClientRect(); return r.x + r.width / 2; });
  assert.ok(montagnes.filter((x) => x < milieu).length >= 6, "la moitié « d'avant » est remplie");
});
for (const [width, height] of [[390, 844], [1440, 900]]) test(`TITAN+ à ${width} px : partir s'explique sur une feuille : la date, ce qui s'arrête, ce qui reste, le magasin (F3)`, async (t) => {
  const { page } = await compte(t, "abonne", "/profile#titan-plus", { width, height });
  await page.getByText(/^Prochain renouvellement le \d/).waitFor();
  const date = /le (.*)\.$/.exec(plat(await page.getByText(/^Prochain renouvellement le \d/).innerText()))[1];
  await page.getByRole("button", { name: "Remboursement et fin d’abonnement" }).click();
  const f = page.locator("dialog[open]"); await f.getByRole("heading", { name: "Remboursement et fin d’abonnement" }).waitFor();
  const dit = plat(await f.innerText());
  assert.ok(dit.includes(`Il reste actif jusqu’au ${date}, même si tu l’arrêtes aujourd’hui.`), dit);
  assert.doesNotMatch(dit, /sportifs/, "TITAN+ ne donne aucun sportif à suivre");
  assert.match(dit, /Ce qui s’arrête.*Comparaisons.*Pièces empruntées.*publicité.*Ce qui reste.*Ton journal, tes records.*insignes.*Tes pièces acquises.*là où tu t’es abonné/);
  assert.equal(await f.locator('[data-magasin="play"]').getAttribute("href"), "https://play.google.com/store/account/subscriptions");
  assert.deepEqual(await f.locator("a").evaluateAll((l) => l.map((a) => [a.textContent.trim().replace(/\s/g, " "), new URL(a.href).host.replace(location.host, "titan")])), [["Mes abonnements Google Play", "play.google.com"], ["Demander un remboursement", "support.google.com"], ["Mes abonnements App Store", "apps.apple.com"], ["Conditions", "titan"]]);
  assert.equal(await f.locator(".feuille-corps").evaluate((x) => x.scrollHeight <= x.clientHeight + 1), true, "un seul écran, sans défiler");
  assert.equal(await large(page), true); assert.deepEqual(await axe(page), []);
  await f.getByRole("button", { name: "Fermer" }).click(); await ferme(page);
  assert.equal(await page.evaluate(() => "partir" in document.activeElement.dataset), true, "le clavier revient au bouton");
});
test("offre Coach : la feuille « Arrêter » dit que les suivis passeront en pause", async (t) => {
  const { page } = await compte(t, "abonne", "/profile#titan-plus", { changer: (d) => { d.rpc.titan_my_plan_v1 = { titanPlus: true, own: true, viaCoach: false, coachName: null, coachPlan: { plan: "coach", seats: 5, endsAt: null, used: 2 } }; } });
  await page.getByRole("button", { name: "Remboursement et fin d’abonnement" }).click();
  const f = page.locator("dialog[open]"); await f.locator("[data-arret]").waitFor();
  assert.match(plat(await f.innerText()), /Ce qui s’arrête.*Suivre des sportifs : tes suivis passent en pause.*Ce qui reste/);
  assert.equal(await page.locator("#profil h2").first().innerText(), "Coach est actif", "l'écran nomme son offre");
});
test("TITAN+ : offert par un coach, il n'y a rien à résilier ni à rembourser ; déjà arrêté, la date de fin ; sur iPhone, l'App Store d'abord (F3, N10)", async (t) => {
  const ouvrirFeuille = async (page) => { await page.getByRole("button", { name: "Remboursement et fin d’abonnement" }).click(); const f = page.locator("dialog[open]"); await f.locator("[data-arret]").waitFor(); return f; };
  const a = await compte(t, "abonne", "/profile#titan-plus", { changer: (d) => { d.rpc.titan_my_plan_v1 = { titanPlus: true, own: false, viaCoach: true, coachName: "Hélène" }; } });
  await a.page.getByText(/^Hélène te l’offre\. Tu ne paies rien\. Il s’arrête avec son offre ou votre suivi\.$/).waitFor();
  assert.equal(await a.page.locator("#profil").locator("[data-resilier], [data-partir], a[href^='http']").count(), 0, "rien à résilier ni à rembourser"); assert.equal(await a.page.getByRole("link", { name: "Voir mon coach" }).getAttribute("href"), "/coaching");
  const fin = new Date(Date.now() + 20 * 864e5), b = await compte(t, "abonne", "/profile#titan-plus", { changer: (d) => { Object.assign(d.rpc.titan_atelier.plus, { renews_at: null, ends_at: fin.toISOString() }); } });
  await b.page.getByText(/^Accès jusqu’au \d/).waitFor(); assert.equal(await b.page.locator("[data-resilier]").count(), 0, "déjà résilié");
  let f = await ouvrirFeuille(b.page), dit = ""; assert.match(plat(await f.innerText()), /Il s’arrête le \d.* Tu n’as rien à faire\./);
  const c = await compte(t, "abonne", "/profile#titan-plus");
  await c.page.evaluate((ua) => { Object.defineProperty(navigator, "userAgent", { get: () => ua }); }, IPHONE);
  f = await ouvrirFeuille(c.page); dit = plat(await f.innerText());
  // N10 : F3 ne montrait ici que l'App Store. Aucun abonnement n'y est vendu : une personne abonnée sur Android ne pouvait pas résilier de son iPhone.
  assert.equal(await f.locator("a").first().getAttribute("href"), "https://apps.apple.com/account/subscriptions"); assert.equal(await f.locator('[data-magasin="play"]').getAttribute("href"), "https://play.google.com/store/account/subscriptions");
  assert.doesNotMatch(dit, /Prix|S’abonner/);
});

test("À 320 px, le nom d'un insigne se lit en entier, dans le Profil comme sur la Carte publique", async (t) => {
  for (const [chemin, repere] of [["/profile", "[data-annee]"], ["/profile#public", "[data-carte-active]"]]) {
    const { page, context } = await ouvrir("regulier", chemin, { width: 320, height: 700 });
    t.after(() => context.close());
    await page.locator(repere).first().waitFor();
    await page.locator(".pf-trio .t-etiquette").first().waitFor();
    assert.deepEqual(await page.locator(".pf-trio .t-etiquette").evaluateAll((els) => els.filter((e) => e.scrollHeight > e.clientHeight + 1).map((e) => e.textContent.trim())), [], chemin);
    assert.equal(await large(page), true);
  }
});

/* ---------- Accessibilité ---------- */
async function axe(page) {
  await page.addScriptTag({ path: new URL("../../node_modules/axe-core/axe.min.js", import.meta.url).pathname });
  return page.evaluate(() => window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] }).then((r) => r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)));
}
for (const [nom, chemin, repere] of [["regulier", "/profile", "[data-annee]"], ["regulier", "/profile#public", "[data-carte-active]"], ["regulier", "/profile#titan-plus", "[data-plus]"], ["abonne", "/profile#titan-plus", '[data-plus="actif"]'], [null, "/profile", "[data-annee]"], [null, "/profile#titan-plus", "[data-plus]"], ["regulier", "/boutique", "[data-objets]"]])
  test(`Accessibilité, ${nom || "sans compte"} sur ${chemin} : axe sans faute`, async (t) => {
    const f = await ouvrir(nom, chemin);
    t.after(async () => { await f.context.close(); assert.deepEqual(f.erreurs, []); });
    await f.page.locator(repere).first().waitFor();
    await f.page.emulateMedia({ reducedMotion: "reduce" });
    if (nom && chemin !== "/boutique") await serveurLu(f.page);
    assert.deepEqual(await axe(f.page), []);
    for (const ouvre of chemin === "/profile" && nom ? ["[data-niveau]", "[data-titre]", "[data-vitrine-choisir]"] : []) {
      await f.page.locator(ouvre).click();
      await feuille(f.page).waitFor();
      assert.deepEqual(await axe(f.page), [], ouvre);
      await f.page.keyboard.press("Escape");
      await ferme(f.page);
    }
  });
