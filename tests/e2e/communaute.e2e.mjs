// La Communauté, lot L6 : trois vues avec leur adresse (Fil, Défis, Clubs), une page Amis, et les critères COM-01 à COM-15.
// Comptes de démonstration, réseau coupé, serveur simulé.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, etat, fautes, fermee, feuille, ouvrir, plat, releve, servi, tenirServeur } from "./_communaute.mjs";
demarrer();
const VUES = [["Fil", "/social"], ["Défis", "/social?vue=defis"], ["Clubs", "/social?vue=clubs"]];
const adresse = (page) => page.evaluate(() => location.pathname + location.search + location.hash);
const vueActive = (page) => page.locator('nav[aria-label="Vues de la Communauté"] [aria-current="page"]').textContent();
const prete = (page) => page.waitForFunction(() => window.TitanCommunaute?.etat() === "pret");
const titre = (page) => page.locator("#contenu h1").textContent();
const dans = (n) => new Date(Date.now() + n * 86400000).toISOString();
const appels = (page, motif) => page.evaluate((motif) => window.__connected.rpcCalls.map(([nom]) => nom).filter((nom) => new RegExp(motif).test(nom)), motif);

test("COM-01 : chaque vue tient sous 90 mots, 1,2 écran et 16 commandes, avec des cibles de 44 px", async () => {
  const { page, context, aller, erreurs } = await ouvrir("regulier", "/social");
  try {
    for (const [nom, ou] of [...VUES, ["Amis", "/social?vue=amis"]]) {
      await aller(ou); await prete(page); await page.waitForTimeout(400);
      const r = await releve(page);
      assert.ok(r.mots <= 90, `${nom} : ${r.mots} mots`);
      assert.ok(r.ecrans <= 1.205, `${nom} : ${r.ecrans} écran`);
      assert.ok(r.commandes <= 16, `${nom} : ${r.commandes} commandes`);
      assert.deepEqual(r.petites, [], nom);
    }
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("COM-02 et COM-04 : trois mots, trois adresses ; le retour rend la vue et son défilement", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/social");
  try {
    await prete(page);
    const nav = page.getByRole("navigation", { name: "Vues de la Communauté" });
    assert.deepEqual(await nav.getByRole("link").allTextContents(), ["Fil", "Défis", "Clubs"]);
    assert.equal(await vueActive(page), "Fil");
    await page.locator('[data-geste="fil-suite"]').evaluate((b) => b.click());
    const place = await page.evaluate(() => { scrollTo(0, 300); return scrollY; });
    assert.ok(place > 100, String(place));
    await page.waitForTimeout(350);
    // Un toucher de Playwright remonterait d'abord la page : le lien est actionné là où l'on lit, comme au clavier.
    await nav.getByRole("link", { name: "Défis", exact: true }).evaluate((a) => a.click());
    assert.equal(await adresse(page), "/social?vue=defis"); assert.equal(await vueActive(page), "Défis");
    assert.equal(await page.evaluate(() => scrollY), 0);
    await nav.getByRole("link", { name: "Clubs", exact: true }).click();
    assert.equal(await adresse(page), "/social?vue=clubs");
    await page.goBack(); assert.equal(await vueActive(page), "Défis");
    await page.goBack(); assert.equal(await vueActive(page), "Fil");
    await page.waitForFunction((y) => Math.abs(scrollY - y) < 3, place);
    assert.equal(await page.locator("[data-partage]").count(), 7, "ce qui était ouvert l'est encore");
    // Recharger ou partager l'adresse rouvre la même vue.
    await page.goto(`${etat.base}/social?vue=clubs`); await prete(page);
    assert.equal(await vueActive(page), "Clubs"); assert.equal(await page.title(), "Clubs, Communauté — TITAN");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("COM-02 : aucune donnée supprimée : les douze structures d'avant se lisent en entier, et les lire n'efface rien", async () => {
  const cordee = { id: "k1", title: "Les crêtes de l’Aube", route: "aube", pace: "reguliere", startsAt: dans(-4), endsAt: dans(10), days: 14, status: "active", summitedAt: null, mine: true, myStatus: "joined", share: 10, cap: 15, target: 30,
    longueurs: 25, variety: 4, total: 29, percent: 96, camps: 3, families: ["endurance"], joined: 2, title_key: "cordee:aube", earned: false, me: { pitches: 15, counted: 15, days: 9, families: ["endurance"], strand: true },
    members: [{ id: "moi", name: "Moi", status: "joined", me: true, pitches: 15, strand: true, families: ["endurance"] }, { id: "u-lea", name: "Léa", status: "joined", me: false, pitches: 4, strand: false, families: ["mobilite"] }] };
  let d;
  const { page, context, erreurs } = await servi("/social", { drapeaux: { "screens.cordee": true, "screens.consultations": true }, changer: (x) => { d = x.rpc; d.titan_challenge_links_v1.mine[0].id = d.titan_social_overview.challenges[0].id; d.titan_social_overview.challenges[0].mine = true; d.titan_cordees_v1 = { cordees: [cordee], titles: [] }; } });
  const lu = async (l) => plat(await l.innerText());
  const partis = new Set(), noter = async () => { for (const n of await page.evaluate(() => (window.appels || []).map(([n]) => n))) partis.add(n); };
  const va = async (ou, pret_) => { await noter(); await page.goto("about:blank"); await page.goto(etat.base + ou, { waitUntil: "load" }); if (ou.startsWith("/social")) await prete(page); if (pret_) await page.locator(pret_).first().waitFor(); };
  const ouvre = async (quoi) => { await page.locator(quoi).first().click(); await feuille(page).waitFor(); };
  const main = page.locator("#contenu");
  /** Chaque mot attendu est à l'écran ; sinon l'essai dit la structure et ce qui manque. */
  const garde = (structure, texte, mots) => assert.deepEqual(mots.map(plat).filter((m) => !texte.includes(m)), [], `${structure} : ce qui manque dans « ${texte.slice(0, 300)} »`);
  const s = d.titan_social_overview, defi = (id) => s.challenges.find((c) => c.status === id || c.my_status === id);
  try {
    await page.locator('[data-geste="fil-suite"]').evaluate((b) => b.click());
    garde("1. les moments", await lu(main), s.moments.map((m) => m.title));

    await va("/social?vue=amis", '[data-geste="tous-amis"]');
    garde("2. les demandes d'ami", await lu(main), s.requests_in.map((r) => r.name));
    await ouvre('[data-geste="tous-amis"]');
    garde("2. les amis", await lu(feuille(page)), s.friends.map((f) => f.name));
    await page.keyboard.press("Escape"); await fermee(page);
    await ouvre('[data-geste="chercher"]');
    garde("2. les demandes envoyées", await lu(feuille(page)), s.requests_out.map((r) => r.name));

    await va("/social?vue=defis");
    garde("3. les défis", await lu(main), [s.challenges[0].title]);
    garde("4. le face à face reçu", await lu(main), ["Baptiste te défie", "30 km"]);
    await ouvre(`[data-geste="defi"][data-id="${s.challenges[0].id}"]`);
    await page.locator("[data-lien]").first().waitFor();
    garde("3. qui en est", await lu(feuille(page)), s.challenges[0].members.filter((m) => m.name !== "Camille R.").map((m) => m.name));
    assert.deepEqual(await page.locator("[data-lien]").evaluateAll((l) => l.map((e) => e.dataset.lien)), d.titan_challenge_links_v1.mine[0].links.map((l) => l.id), "5. les défis par lien");
    await page.keyboard.press("Escape"); await fermee(page);
    await ouvre('[data-geste="termines"]');
    garde("3 et 5. ce qui est terminé", await lu(feuille(page)), [s.challenges[2].title, ...d.titan_challenge_links_v1.ended.map((x) => x.title)]);
    await page.keyboard.press("Escape"); await fermee(page);
    await ouvre('[data-geste="duo-ouvrir"]');
    garde("6. le duo", await lu(feuille(page)), ["12 jours à deux", "Toi 4 jours, Maximilien 3 jours"]);
    await va("/social?vue=cordee&id=k1", '[data-cordee="k1"]');
    garde("7. la cordée", await lu(main), [cordee.title, "29 longueurs sur 30", "15 longueurs apportées", "Léa"]);

    await va("/social?vue=equipe");
    garde("8. l'équipe, l'ancienne guilde", await lu(main), [d.titan_get_my_guild.name, ...d.titan_get_my_guild.messages.map((m) => m.content)]);
    for (const c of d.titan_club_my_v1) {
      await va(`/social?vue=club&id=${c.id}`);
      garde("9. les clubs", await lu(main), [c.name, ...c.announcements.map((a) => a.body), ...c.trophies.map((t) => t.title)]);
    }

    await va("/adventure", '[data-vers="carnet"]'); await page.locator('[data-vers="carnet"]').click();
    await ouvre('[data-ligne="faction"]');
    garde("10. la faction", await lu(feuille(page)), d.titan_faction_v1.factions.map((f) => f.name));
    await page.keyboard.press("Escape"); await fermee(page);
    await ouvre('[data-ligne="distinctions"]'); await page.locator("[data-pantheon-list]").waitFor();
    garde("11. le panthéon, devenu Distinctions", await lu(feuille(page)), d.titan_pantheon_v1.entries.flatMap((e) => [e.name, e.label]));

    // L'Aide ne charge pas la coquille : elle lit la session et les drapeaux gardés sur l'appareil.
    await page.evaluate((id) => { localStorage.setItem("titan_supabase_auth_v1", JSON.stringify({ user: { id } })); localStorage.setItem(`titan_flags_v1:${id}`, JSON.stringify({ at: Date.now(), flags: { "screens.consultations": true } })); }, s.me.id);
    await va("/service#voter", "[data-poll]");
    garde("12. les votes et les idées", await lu(page.locator("#voter")), [...d.titan_polls_v1, ...d.titan_roadmap_v1].map((x) => x.title));

    // Aucun de ces écrans ne demande au serveur d'effacer, de quitter ou de retirer quoi que ce soit.
    await noter();
    assert.ok(partis.size > 12, [...partis].join(" "));
    assert.deepEqual([...partis].filter((n) => /delete|remove|leave|revoke|unfriend|respond|end_v|_set_|choose|clear|reset/.test(n)), []);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("ce qui a changé de maison garde ses anciens liens : votes et idées, faction, Distinctions", async () => {
  const { page, context } = await ouvrir("regulier", "/social");
  try {
    for (const [ancienne, nouvelle] of [["#consultations", "/service"], ["#factions", "/adventure"], ["#pantheon", "/adventure"]]) {
      await page.goto("about:blank");
      await page.goto(`${etat.base}/social${ancienne}`).catch(() => {}); // la page repart aussitôt
      await page.waitForURL((u) => u.pathname === nouvelle);
    }
  } finally { await context.close(); }
});

test("les anciennes adresses ouvrent la bonne vue, une fois", async () => {
  const { page, context, aller } = await ouvrir("regulier", "/social");
  try {
    for (const [ancienne, nouvelle, dit] of [["#defis", "/social?vue=defis", "Communauté"], ["#duo", "/social?vue=defis", "Communauté"], ["#cordee", "/social?vue=defis", "Communauté"], ["#moments", "/social", "Communauté"], ["#guilde", "/social?vue=clubs", "Communauté"], ["#clubs", "/social?vue=clubs", "Communauté"], ["#amis", "/social?vue=amis", "Amis"]]) {
      await aller(`/social${ancienne}`); await prete(page);
      await page.waitForFunction((u) => location.pathname + location.search + location.hash === u, nouvelle);
      assert.equal(await titre(page), dit, ancienne);
      await page.goto("about:blank");
    }
    await aller("/social#inviter");
    await page.getByRole("dialog", { name: "Inviter quelqu’un" }).waitFor();
    assert.equal(await titre(page), "Amis");
  } finally { await context.close(); }
});

test("COM-03 : inviter en trois touches depuis l'Accueil, sans perdre sa place", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/aujourdhui", { changer: (d) => { d.rpc.titan_friend_link_create_v1 = { token: "ab".repeat(32), expiresAt: new Date(Date.now() + 7 * 864e5).toISOString() }; } });
  try {
    let touches = 0;
    const toucher = async (l) => { await l.click(); touches++; };
    await toucher(page.getByRole("navigation", { name: /principale/i }).getByRole("link", { name: "Communauté", exact: true }));
    await page.waitForURL("**/social"); await prete(page);
    await toucher(page.locator("[data-amis]"));
    await page.waitForFunction(() => location.search === "?vue=amis");
    await toucher(page.locator("header").getByRole("button", { name: "Inviter", exact: true }));
    const d = page.getByRole("dialog", { name: "Inviter quelqu’un" });
    await d.waitFor();
    assert.equal(touches, 3);
    // Un lien, un code, et le partage du téléphone quand il existe.
    assert.equal(await d.getByRole("button", { name: "Envoyer un lien", exact: true }).isVisible(), true);
    assert.equal(await d.locator("[data-mon-code]").textContent(), "TN-CAM7RX");
    assert.equal(await d.getByRole("button", { name: "J’ai son code", exact: false }).isVisible(), true);
    await page.evaluate(() => { navigator.share = async (x) => { window.partage = x; }; });
    await d.getByRole("button", { name: "Envoyer un lien", exact: true }).click();
    await page.waitForFunction(() => window.partage);
    assert.match(await page.evaluate(() => window.partage.url), /\/social\?invitation=(ab){32}$/);
    await page.goBack(); await fermee(page);
    assert.equal(await adresse(page), "/social?vue=amis");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("COM-07 : lancer un défi en cinq touches depuis l'Accueil ; mots de tous les jours et durées 7, 14 ou 30 jours", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/aujourdhui", { changer: (d) => { d.rpc.titan_challenge_create = { id: "c1" }; } });
  try {
    let touches = 0;
    const toucher = async (l) => { await l.click(); touches++; };
    await toucher(page.getByRole("navigation", { name: /principale/i }).getByRole("link", { name: "Communauté", exact: true }));
    await page.waitForURL("**/social"); await prete(page);
    await toucher(page.getByRole("navigation", { name: "Vues de la Communauté" }).getByRole("link", { name: "Défis", exact: true }));
    await toucher(page.locator('[data-geste="nouveau"][data-sorte="face"]'));
    const d = feuille(page);
    assert.deepEqual((await d.locator('[data-groupe="mesure"] button').allTextContents()).map(plat), ["Le plus de temps", "Le plus de jours", "Le plus de séances", "Une distance"]);
    assert.deepEqual((await d.locator('[data-groupe="duree"] button').allTextContents()).map(plat), ["7 jours", "14 jours", "30 jours", "Autre"]);
    await toucher(d.getByRole("button", { name: "Inès Belkacem", exact: true }));
    await toucher(d.getByRole("button", { name: "Lancer", exact: true }));
    await page.waitForFunction(() => window.__connected.rpcCalls.some(([n]) => n === "titan_challenge_create"));
    assert.equal(touches, 5);
    const p = await page.evaluate(() => window.__connected.rpcCalls.find(([n]) => n === "titan_challenge_create")[1]);
    assert.equal(p.p_metric, "effort_minutes"); assert.equal(p.p_days, 7); assert.equal(p.p_target, 300); assert.equal(p.p_sport, null); assert.equal(p.p_invitees.length, 1);
    assert.ok(p.p_title.length > 0 && p.p_title.length <= 60);
    await fermee(page);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("un ami de plus arrive pendant qu'on lance un défi : le refus affiché reste, un choix l'efface, l'objectif proposé ne se vide pas", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/social?vue=defis");
  try {
    await prete(page);
    await page.locator('[data-geste="nouveau"][data-sorte="ensemble"]').click();
    const d = feuille(page), alerte = d.locator("[data-erreur]");
    await d.getByRole("button", { name: "Lancer", exact: true }).click();
    assert.equal(await alerte.textContent(), "Choisis au moins un ami.");
    await page.evaluate(() => {
      const c = window.TitanCommunaute, amis = c.donnees().friends;
      amis.push({ ...amis[0], id: "nouvel-ami", name: "Lou Martin" });
      window.dispatchEvent(new Event("titan:adventure-updated"));
    });
    await d.getByRole("button", { name: "Lou Martin", exact: true }).waitFor();
    assert.equal(await alerte.textContent(), "Choisis au moins un ami.", "la lecture n'efface pas ce qui vient d'être dit");
    await d.getByRole("button", { name: "Lou Martin", exact: true }).click();
    assert.equal(await alerte.textContent(), "", "le choix répond au refus");
    await d.locator('[data-groupe="mesure"]').getByText("Une distance", { exact: true }).click();
    const objectif = await page.locator("#cm-objectif").inputValue();
    assert.notEqual(objectif, "");
    await d.getByRole("group", { name: "Sport" }).locator('[aria-pressed="true"]').click();
    assert.equal(await page.locator("#cm-objectif").inputValue(), objectif, "toucher le sport déjà choisi ne vide rien");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("COM-07 : une distance demande un sport, un défi dure de 1 à 31 jours, un objectif nul ne part pas", async () => {
  const { page, context } = await ouvrir("regulier", "/social?vue=defis", { changer: (d) => { d.rpc.titan_challenge_create = { id: "c1" }; } });
  try {
    await prete(page);
    await page.locator('[data-geste="nouveau"][data-sorte="ensemble"]').click();
    const d = feuille(page), lancer = d.getByRole("button", { name: "Lancer", exact: true }), alerte = d.getByRole("alert");
    await lancer.click();
    assert.equal(await alerte.textContent(), "Choisis au moins un ami.");
    await d.getByRole("button", { name: "Inès Belkacem", exact: true }).click();
    await d.locator('[data-groupe="mesure"]').getByText("Une distance", { exact: true }).click();
    assert.equal(await d.getByRole("group", { name: "Sport" }).locator('[aria-pressed="true"]').count(), 1, "un sport est déjà choisi");
    await page.locator("#cm-objectif").fill("0");
    await lancer.click();
    assert.equal(await alerte.textContent(), "Écris un objectif plus grand que zéro.");
    await page.locator("#cm-objectif").fill("42,5");
    await d.locator('[data-groupe="duree"]').getByText("Autre", { exact: true }).click();
    await page.locator("#cm-jours").fill("32");
    await lancer.click();
    assert.equal(await alerte.textContent(), "Un défi dure de 1 à 31 jours.");
    await page.locator("#cm-jours").fill("10");
    await lancer.click();
    await page.waitForFunction(() => window.__connected.rpcCalls.some(([n]) => n === "titan_challenge_create"));
    const p = await page.evaluate(() => window.__connected.rpcCalls.find(([n]) => n === "titan_challenge_create")[1]);
    assert.equal(p.p_metric, "distance_km"); assert.ok(p.p_sport); assert.equal(p.p_target, 42.5); assert.equal(p.p_days, 10);
  } finally { await context.close(); }
});

test("COM-05 : sans ami, un écran, inviter ou rejoindre un défi ouvert", async () => {
  const { page, context } = await ouvrir("nouveau", "/social", { changer: (d) => { d.rpc.titan_buddy_v1 = { status: "none", friends: [] }; Object.assign(d.rpc.titan_social_overview.expedition, { personal_days: 8, personal_minutes: 480, me: { joined: false, days: 0, minutes: 0 } }); } });
  try {
    await prete(page);
    const r = await releve(page);
    assert.ok(r.ecrans <= 1, String(r.ecrans));
    assert.equal(await page.locator("#communaute .bt.j").count(), 1, "un seul bouton plein");
    assert.equal(await page.locator("#communaute").getByRole("button", { name: "Inviter quelqu’un", exact: true }).isVisible(), true);
    await page.locator('#communaute [data-geste="communs"]').click();
    await feuille(page).getByRole("button", { name: /^Rejoindre : / }).first().waitFor();
    assert.doesNotMatch(await feuille(page).innerText(), /Ta part/, "pas de part avant d'avoir rejoint");
  } finally { await context.close(); }
});

test("COM-06 et COM-15 : le fil commence par une personne ; portrait, sport, titre, détail, et le même « Bravo » partout", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/social", { changer: (d) => {
    const m = d.rpc.titan_social_overview.moments;
    Object.assign(m[1], { sport: "running" });
    m[0].title = "Course à pied · 10 km"; // un titre d'avant la refonte, tel que la base le garde
    m.push(m.shift()); // Le premier partage est celui d'un ami.
    for (const f of d.rpc.titan_social_overview.friends) f.week_days = null; // F11 : sans semaine partagée, rien ne passe avant le premier partage (sinon : semaine-amis.e2e.mjs).
    d.rpc.titan_moment_cheer = { cheered: true, count: 4 };
  } });
  try {
    await prete(page);
    const premier = page.locator("#communaute article").first();
    // Lu en une fois : une lecture tardive peut redessiner le fil entre deux questions, et l'article tenu ne serait plus dans la page.
    assert.equal(await page.evaluate(() => { const zone = document.querySelector("#communaute"); return zone.querySelector("article").contains(zone.querySelector("img, h2, p, button")); }), true, "rien avant le premier partage");
    assert.equal(await premier.locator("img.av").count(), 1); assert.equal(await premier.locator(".sp svg").count(), 1);
    assert.equal(plat(await premier.locator("h2").textContent()), "Sortie longue en forêt de Rambouillet, sous la pluie du début à la fin");
    assert.match(plat(await premier.innerText()), /Anne-Sophie Lefèvre-Dumoulin.*21,3 ?km Distance 2 h 04 Durée/, "deux mesures, chacune avec son nom (F39)");
    assert.deepEqual(await premier.locator("dl > div").evaluateAll((d) => d.map((x) => [x.querySelector("dt").textContent, x.querySelector("dd").textContent.replace(/\s/g, " ").trim()])).then((l) => l.map(([n]) => n)), ["Distance", "Durée"], "un nom par mesure, pour un lecteur d'écran aussi");
    assert.doesNotMatch(await page.locator("#communaute").innerText(), /·/, "aucun point médian dans le fil, même dans un ancien titre");
    for (const b of await page.locator('[data-geste="bravo"]').all()) assert.match(plat(await b.textContent()), /^Bravo(, \d+)?/);
    const autre = page.locator('[data-geste="bravo"][aria-pressed="false"]').first(), id = await autre.getAttribute("data-id");
    await autre.click();
    const touche = page.locator(`[data-geste="bravo"][data-id="${id}"]`);
    await page.waitForFunction((id) => document.querySelector(`[data-geste="bravo"][data-id="${id}"]`).getAttribute("aria-pressed") === "true", id);
    assert.match(plat(await touche.textContent()), /^Bravo, 4/);
    assert.equal(await page.evaluate(() => document.activeElement.dataset.id), id, "le clavier reste sur le bouton");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("COM-06 : au partage, le titre et la ligne de détail sont déjà écrits ; ils se modifient et se coupent à un mot", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/journal", { changer: (d) => { d.rpc.titan_moment_share = { id: "00000000-0000-4000-8000-000000000777", user_id: d.owner }; } });
  try {
    await page.waitForFunction(() => window.TitanShare && window.state?.history?.length && window.TitanMoment);
    const dit = await page.evaluate(() => {
      const course = window.state.history.find((l) => l.sport === "running" && l.val > 0), long = "mot ".repeat(60);
      window.course = course;
      return { seance: window.TitanShare.preparer(course), record: window.TitanShare.preparer(course, { label: long, unit: "km", value: 10, previous: { value: 8 } }), sansAvant: window.TitanShare.preparer(course, { label: "Plus longue sortie", unit: "km", value: 10 }) };
    });
    assert.equal(dit.seance.kind, "session");
    assert.match(plat(dit.seance.title), /^[A-ZÀ-Ý]/); assert.match(plat(dit.seance.detail), /km en \d/, "les chiffres de la séance, dans une phrase");
    assert.equal(dit.record.kind, "record"); assert.ok(dit.record.title.length <= 90); assert.match(dit.record.title, /mot$/, "coupé à un mot entier");
    assert.match(plat(dit.record.detail), /^Ancien record : 8/); assert.equal(dit.sansAvant.detail, dit.seance.detail, "sans ancien record, les chiffres de la séance");
    await page.evaluate((x) => {
      const c = window.titanClient, rpc = c.rpc.bind(c); window.envoyes = [];
      c.rpc = (nom, p) => { if (nom === "titan_moment_share") window.envoyes.push(p); return rpc(nom, p); };
      void window.TitanShare.open({ ...x, sport: window.course.sport });
    }, dit.seance);
    const f = page.getByRole("dialog", { name: "Partager avec mes amis", exact: true });
    assert.equal(await f.locator("[name=title]").inputValue(), dit.seance.title);
    assert.equal(await f.locator("[name=detail]").inputValue(), dit.seance.detail);
    await f.locator("[name=detail]").fill("Avec Léa, sous la pluie");
    await f.getByRole("button", { name: "Partager", exact: true }).click();
    await page.locator(".messages").getByText("Partagé dans le fil.").first().waitFor();
    const [p] = await page.evaluate(() => window.envoyes);
    assert.equal(p.p_title, dit.seance.title); assert.equal(p.p_detail, "Avec Léa, sous la pluie", "ce qui part est ce que la personne a écrit"); assert.equal(p.p_visibility, "friends");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("COM-08 : la liste des amis n'a pas de paragraphe ; un lien mène au réglage de confidentialité", async () => {
  const { page, context } = await ouvrir("regulier", "/social?vue=amis");
  try {
    await prete(page);
    assert.equal(await page.locator("#communaute .cm-liste p").count(), 0);
    assert.equal(await page.locator("#communaute").getByRole("link", { name: "Ce que mes amis voient", exact: true }).getAttribute("href"), "/reglages#confidentialite");
  } finally { await context.close(); }
});

test("COM-12 : un défi commun se dit en deux nombres au plus, et la rangée suffit sans l'ouvrir", async () => {
  const { page, context } = await ouvrir("regulier", "/social?vue=defis");
  try {
    await prete(page);
    const rangee = page.locator('[data-geste="communs"]');
    await rangee.waitFor();
    assert.match(plat(await rangee.innerText()), /^Avec tout TITAN 214 personnes, un tiers du chemin$/);
    await rangee.click();
    for (const s of await page.locator("[data-commun]").all()) assert.ok(((await s.locator("p").first().innerText()).match(/\d[\d\s]*/gu) || []).length <= 2);
  } finally { await context.close(); }
});

test("COM-13 : sur un ordinateur, le fil au large et les amis à droite ; rien ne défile de côté, de 320 à 1440 px", async () => {
  const { page, context, aller } = await ouvrir("regulier", "/social", { width: 1440, height: 900 });
  try {
    await prete(page);
    const [colonne, cote] = await page.evaluate(() => ["#communaute", "#cm-cote"].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x, l: r.width }; }));
    assert.ok(colonne.l >= 640 && colonne.l <= 760, `le fil : ${colonne.l} px`); assert.ok(cote.x >= colonne.x + colonne.l && cote.l < colonne.l);
    assert.ok(cote.x + cote.l >= 1440 - 48, "la page va jusqu'au bord : aucun grand vide à droite (F39)");
    assert.match(await page.locator("#cm-cote").innerText(), /Chercher quelqu’un[\s\S]*Tes défis/);
    for (const width of [320, 360, 390, 412, 834, 1100, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      for (const [, ou] of [...VUES, ["", "/social?vue=amis"], ["", "/social?vue=equipe"]]) {
        await aller(ou); await prete(page);
        const large = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        assert.ok(large <= 0, `${ou} à ${width} px : ${large}`);
        assert.equal(await page.locator("#cm-cote").isVisible(), width >= 1100, `${ou} ${width}`);
      }
    }
  } finally { await context.close(); }
});

test("COM-14 : sans compte, une phrase, un bouton, un écran", async () => {
  const { page, context, erreurs } = await ouvrir(null, "/social");
  try {
    // F39 (changé exprès) : un partage d'exemple montre ce qu'on y trouve. Il est nommé, ne se touche pas, et ses mots se comptent à part.
    const exemple = page.locator("[data-exemple-partage]"), dits = (await exemple.innerText()).split(/\s+/).filter(Boolean).length;
    assert.match(await exemple.innerText(), /^Exemple/); assert.equal(await exemple.evaluate((e) => e.inert), true); assert.ok(dits <= 26, String(dits));
    const r = await releve(page);
    assert.ok(r.ecrans <= 1 && r.mots - dits <= 20, JSON.stringify(r)); assert.equal(r.commandes - await page.locator("main nav a:visible").count(), 1);
    assert.equal(await page.getByRole("navigation", { name: "Vues de la Communauté" }).isVisible(), false);
    assert.equal(await page.locator("#communaute").getByRole("link").getAttribute("href"), "/login?mode=signup&next=%2Fsocial");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("les mots retirés n'apparaissent nulle part : ni guilde, ni duel, ni expédition, ni Moment", async () => {
  const { page, context, aller } = await ouvrir("regulier", "/social", { changer: (d) => {
    // Le nom d'un défi appartient à la personne qui l'a écrit : ici, ces noms ne disent pas ces mots, seule l'interface le pourrait.
    const o = d.rpc.titan_social_overview; for (const c of o.challenges) c.title = c.title.replace(/duel/i, "Défi"); for (const m of o.moments) m.title = m.title.replace(/exp[ée]dition/i, "route");
    for (const l of [...(d.rpc.titan_challenge_links_v1?.mine || []), ...(d.rpc.titan_challenge_links_v1?.ended || [])]) l.title = l.title.replace(/duel/i, "Défi");
  } });
  try {
    const relire = async (ou) => { const t = await page.evaluate(() => `${document.title} ${document.querySelector("#contenu").innerText} ${[...document.querySelectorAll("dialog[open]")].map((d) => d.innerText).join(" ")} ${[...document.querySelectorAll("#contenu [aria-label], dialog [aria-label]")].map((n) => n.getAttribute("aria-label")).join(" ")}`); assert.equal((t.match(/guilde|\bduels?\b|exp[ée]dition|\bmoments? partag|\bun moment\b|cercle/giu) || []).join(), "", ou); };
    for (const ou of ["/social", "/social?vue=defis", "/social?vue=clubs", "/social?vue=amis", "/social?vue=equipe"]) {
      await aller(ou); await prete(page); await relire(ou);
      for (const geste of await page.locator('#contenu [data-geste][aria-haspopup="dialog"]').evaluateAll((l) => [...new Set(l.map((b) => b.dataset.geste))])) {
        await page.locator(`#contenu [data-geste="${geste}"][aria-haspopup="dialog"]`).first().click();
        await page.locator("dialog[open]").waitFor();
        await relire(`${ou} ${geste}`);
        await page.locator("dialog[open] [data-fermer]").last().click(); await fermee(page);
      }
    }
  } finally { await context.close(); }
});

test("une lecture tardive ne prend ni le focus, ni le toucher, ni ce que la personne a ouvert (essai one-communaute, 24/12)", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/social?vue=defis");
  try {
    await prete(page);
    await tenirServeur(page, "titan_buddy_v1|titan_cordee_mine_v1|titan_social_overview|titan_common_quest_v1");
    const tarder = async () => page.evaluate(async () => { window.srv.tenir = true; window.srv.sorties = []; void window.TitanBuddy.demander(true); void window.TitanCordeeView?.demander?.(true); void window.TitanCommunaute.charger(); await new Promise((r) => setTimeout(r, 60)); window.srv.changer = (x, nom) => (nom === "titan_buddy_v1" ? { ...x, myDays: x.myDays + 1, together: (x.together || 0) + 1 } : nom === "titan_social_overview" ? { ...x, challenges: x.challenges.map((c) => ({ ...c, ends_at: new Date(Date.parse(c.ends_at) + 864e5).toISOString() })) } : x); return window.srv.sorties.length; });
    const arriver = () => page.evaluate(async () => { window.srv.tenir = false; for (const s of window.srv.sorties.splice(0)) s(); await new Promise((r) => setTimeout(r, 120)); });
    // Clavier : la réponse arrive entre le focus et la touche.
    for (const [quoi, touche] of [['[data-geste="nouveau"][data-sorte="face"]', "Enter"], ['[data-geste="defi"]', "Enter"], ['[data-geste="communs"]', " "], ['[data-geste="duo-ouvrir"]', "Enter"]]) {
      const b = page.locator(`#communaute ${quoi}`).first();
      await b.focus();
      assert.ok(await tarder() > 0);
      await arriver();
      assert.equal(await page.evaluate((q) => document.activeElement.matches(q), quoi), true, `${quoi} garde le focus`);
      await page.keyboard.press(touche);
      await page.locator("dialog[open]").waitFor();
      await page.keyboard.press("Escape"); await fermee(page);
    }
    // Doigt : la réponse arrive entre l'appui et le relâchement.
    const b = page.locator('#communaute [data-geste="nouveau"][data-sorte="lien"]'); await b.evaluate((e) => e.scrollIntoView({ block: "center" })); // au milieu : loin de la barre du bas
    const boite = await b.boundingBox();
    assert.equal(await b.evaluate((e, [x, y]) => e.contains(document.elementFromPoint(x, y)), [boite.x + 60, boite.y + 30]), true, "le doigt est sur le bouton");
    await tarder();
    await page.mouse.move(boite.x + 60, boite.y + 30); await page.mouse.down();
    await arriver();
    await page.mouse.up();
    await page.getByRole("dialog", { name: "Par lien" }).waitFor();
    // Une feuille ouverte garde ce qui est écrit pendant qu'une lecture arrive.
    await page.locator("#cm-objectif").fill("450");
    await tarder(); await arriver();
    assert.equal(await page.locator("#cm-objectif").inputValue(), "450");
    assert.equal(await page.evaluate(() => document.activeElement.id), "cm-objectif");
    await page.keyboard.press("Escape"); await fermee(page);
    // La page d'un ami : le bouton de retour garde aussi le focus.
    await page.locator("[data-amis]").click();
    await page.locator('[data-geste="revenir"]').focus();
    await tarder(); await arriver();
    assert.equal(await page.evaluate(() => document.activeElement.dataset.geste), "revenir");
    await page.keyboard.press("Enter");
    assert.equal(await vueActive(page), "Défis");
    // Ce que la personne a ouvert dans le fil reste ouvert.
    await page.getByRole("link", { name: "Fil", exact: true }).click();
    await page.locator('[data-geste="fil-suite"]').evaluate((b) => b.click());
    await tarder(); await arriver();
    assert.equal(await page.locator("[data-partage]").count(), 7);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("une lecture qui n'apporte rien de neuf ne réécrit rien : le bouton sous le doigt reste le même, dans chaque vue", async () => {
  for (const width of [390, 1440]) for (const vue of ["", "?vue=defis", "?vue=clubs", "?vue=amis"]) {
    const { page, context } = await ouvrir("regulier", `/social${vue}`, { width });
    try {
      await prete(page);
      // Son propre portrait arrive avec l'aventure, après la page : il prend sa place sans attendre une autre lecture.
      await page.waitForFunction(() => { const src = document.querySelector(".coq-portrait img, .asc-rail-foot img")?.getAttribute("src"); return /keeper/.test(src) && document.querySelector(`#communaute img[src="${src}"]`); });
      const relire = () => page.evaluate(async () => { await window.TitanCommunaute.charger(); await window.TitanBuddy?.demander?.(true); await new Promise((r) => setTimeout(r, 150)); });
      await relire();
      const marques = await page.evaluate(() => { const l = [...document.querySelectorAll("#communaute :is(a, button), #cm-cote :is(a, button), [data-outils] :is(a, button)")]; for (const e of l) e.marque = true; return l.length; });
      assert.ok(marques > 3, `${width} ${vue}`);
      await relire();
      assert.equal(await page.evaluate(() => [...document.querySelectorAll("#communaute :is(a, button), #cm-cote :is(a, button), [data-outils] :is(a, button)")].filter((e) => e.marque).length), marques, `${width} ${vue}`);
    } finally { await context.close(); }
  }
});

test("les listes sont complètes au clavier : tous les amis, les demandes reçues et envoyées", async () => {
  const { page, context } = await ouvrir("regulier", "/social?vue=amis");
  try {
    await prete(page);
    assert.equal(await page.locator("[data-demande]").count(), 2);
    for (const nom of ["Élodie Vasseur-Lemaître", "Karim B."]) for (const geste of ["Accepter", "Refuser"]) assert.equal(await page.getByRole("button", { name: `${geste} ${nom}`, exact: true }).count(), 1);
    await page.getByRole("button", { name: "Voir tes 7 amis", exact: true }).focus(); await page.keyboard.press("Enter");
    assert.equal(await feuille(page).locator('[data-geste="personne"]').count(), 7);
    await page.keyboard.press("Escape"); await fermee(page);
    await page.getByRole("button", { name: "Chercher quelqu’un", exact: true }).focus(); await page.keyboard.press("Enter");
    assert.match(plat(await feuille(page).locator("[data-envoyees]").innerText()), /Jeanne En attente de sa réponse/);
    assert.equal(await feuille(page).getByRole("button", { name: "Annuler la demande à Jeanne", exact: true }).count(), 1);
  } finally { await context.close(); }
});

test("une lecture ratée dit ce qui manque et laisse vivre le reste ; la page entière ratée propose Réessayer", async () => {
  const { page, context } = await ouvrir("regulier", "/social");
  try {
    await prete(page);
    await tenirServeur(page, "titan_buddy_v1|titan_get_my_guild|titan_club_my_v1");
    await page.evaluate(async () => { window.srv.erreur = { message: "panne" }; await window.TitanBuddy.demander(true); });
    await page.getByRole("link", { name: "Défis", exact: true }).click();
    assert.equal(await page.locator('#communaute [data-geste="nouveau"]').count(), 3, "lancer un défi reste possible");
    await page.getByRole("link", { name: "Clubs", exact: true }).click();
    await page.getByText("Impossible de charger", { exact: false }).first().waitFor();
    assert.match(plat(await page.locator("#communaute").innerText()), /30 h 40/, "l'effort de l'équipe est toujours là");
    await page.evaluate(() => { window.srv.erreur = null; });
    const encore = page.locator("#communaute").getByRole("button", { name: "Réessayer", exact: true });
    for (let n = await encore.count(); n > 0; n--) { await encore.first().click(); await page.waitForFunction((n) => [...document.querySelectorAll("#communaute button")].filter((b) => b.textContent === "Réessayer").length < n, n); }
    await page.locator("[data-club-lien]").first().waitFor();
  } finally { await context.close(); }
  const panne = await ouvrir("regulier", "/aujourdhui");
  try {
    await panne.context.addInitScript(() => { const t = setInterval(() => { const c = window.titanClient; if (!c || c.__casse) return; const v = c.rpc.bind(c); c.__casse = true; c.rpc = (n, p) => (n === "titan_social_overview" && !window.repare ? { setHeader: () => Promise.resolve({ data: null, error: { message: "panne" } }) } : v(n, p)); clearInterval(t); }, 1); });
    await panne.page.goto(`${etat.base}/social`);
    await panne.page.getByText("Impossible de charger la communauté.", { exact: true }).waitFor();
    assert.doesNotMatch(await panne.page.locator("#communaute").innerText(), /Le sport à plusieurs|Invite un ami/, "une panne n'est jamais un écran de débutant");
    await panne.page.evaluate(() => { window.repare = true; });
    await panne.page.locator("#communaute").getByRole("button", { name: "Réessayer", exact: true }).click();
    await panne.page.locator("[data-partage]").first().waitFor();
  } finally { await panne.context.close(); }
});

test("le chargement ne lit que ce que la vue montre ; les autres lectures attendent leur vue", async () => {
  const { page, context } = await ouvrir("regulier", "/social");
  try {
    await prete(page); await page.waitForTimeout(500);
    assert.deepEqual(await appels(page, "titan_(common_quest|world_goal|get_my_guild|club_|ranking|challenge_links|challenge_link)"), [], "le Fil ne lit ni défis communs, ni clubs, ni classement");
    await page.getByRole("link", { name: "Défis", exact: true }).click(); await page.waitForTimeout(400);
    assert.ok((await appels(page, "titan_(common_quest|world_goal)_v1")).length >= 1);
    assert.deepEqual(await appels(page, "titan_(get_my_guild|club_|ranking)"), []);
    await page.getByRole("link", { name: "Clubs", exact: true }).click(); await page.locator("[data-club-lien]").first().waitFor();
    assert.equal((await appels(page, "titan_get_my_guild")).length, 1);
    assert.deepEqual(await appels(page, "titan_ranking"), []);
    // Revenir sur une vue déjà lue ne relit pas.
    const avant = (await appels(page, "titan_")).length;
    await page.getByRole("link", { name: "Défis", exact: true }).click(); await page.getByRole("link", { name: "Clubs", exact: true }).click(); await page.waitForTimeout(300);
    assert.equal((await appels(page, "titan_")).length, avant);
  } finally { await context.close(); }
});

test("accessibilité : aucune faute axe dans les vues, les pages et les feuilles ; à 200 %, rien ne déborde", async () => {
  const { page, context, aller } = await ouvrir("regulier", "/social");
  try {
    for (const [ou, gestes] of [["/social", ["mon-partage"]], ["/social?vue=defis", ["nouveau", "communs", "defi", "duo-ouvrir", "termines"]], ["/social?vue=clubs", ["equipe-reglages", "equipe-membres", "club-rejoindre"]], ["/social?vue=amis", ["inviter", "chercher", "personne", "options-amis"]], ["/social?vue=equipe", []]]) {
      await aller(ou); await prete(page); await page.waitForTimeout(300);
      assert.deepEqual(await fautes(page), [], ou);
      for (const g of gestes) {
        await page.locator(`#contenu [data-geste="${g}"]`).first().click();
        await page.locator("dialog[open]").waitFor(); await page.waitForTimeout(250);
        assert.deepEqual(await fautes(page), [], `${ou} ${g}`);
        await page.locator("dialog[open] [data-fermer]").last().click(); await fermee(page);
      }
      await page.addStyleTag({ content: "html{font-size:32px}" });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth) <= 0, `${ou} à 200 %`);
    }
  } finally { await context.close(); }
});
