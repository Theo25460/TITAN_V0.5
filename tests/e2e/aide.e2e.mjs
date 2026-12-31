// L7 (AID-01, ACC-14) : l'Aide (/service) — recherche, dix questions, un seul bouton « Nous écrire », les votes, et le formulaire volontaire
// (fermé en production, essayé ouvert ici). Reprend de smoke.e2e.mjs les parcours « support form », « support metrics » et « assistance ».
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const ROOT = new URL("../..", import.meta.url).pathname;
let server, browser, BASE;
const freePort = () => new Promise((ok) => { const s = createServer(); s.listen(0, () => { const { port } = s.address(); s.close(() => ok(port)); }); });
before(async () => {
  const port = await freePort();
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  let ready = false;
  for (let i = 0; i < 50 && !ready; i++) { try { ready = (await fetch(BASE + "/")).ok; } catch {} if (!ready) await new Promise((r) => setTimeout(r, 100)); }
  assert.ok(ready);
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); });
async function newPage(width = 390) {
  const context = await browser.newContext({ viewport: { width, height: width > 900 ? 900 : 844 }, serviceWorkers: "block" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
  const page = await context.newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return { page, context, errors };
}


const SUPPORT_USER = '00000000-0000-4000-8000-000000000047';
const SUPPORT_OTHER = '00000000-0000-4000-8000-000000000048';
const SUPPORT_REFERENCE = '00000000-0000-4000-8000-000000000049';
const SUPPORT_MESSAGE = 'Une demande volontaire avec <script> sans capture automatique.';
/** Une personne qui a un compte sur cet appareil : la session gardée, et la réponse des drapeaux gardée par la coquille. Le client est simulé. */
const VOTES = [
  { id: "p-open", title: "Quelle quête la semaine prochaine ?", detail: "Une voix par compte.", opensAt: "2026-12-20T08:00:00Z", closesAt: "2026-12-31T08:00:00Z", state: "open", myVote: null,
    options: [{ position: 1, label: "Endurance" }, { position: 2, label: "Force <b>x</b>" }, { position: 3, label: "Multisport" }] },
  { id: "p-closed", title: "Quel thème pour la saison ?", detail: null, opensAt: "2026-10-01T08:00:00Z", closesAt: "2026-10-10T08:00:00Z", state: "closed", myVote: 2,
    options: [{ position: 1, label: "Forêt", votes: 3 }, { position: 2, label: "Montagne", votes: 9 }] },
];
const IDEES = [
  { id: "i1", title: "Duels entre amis", detail: "Défier un ami sur une semaine.", status: "study", votes: 4, mine: false },
  { id: "i2", title: "Cartes de statistiques", detail: null, status: "shipped", votes: 11, mine: true },
  { id: "i3", title: "Mode sombre auto", detail: null, status: "wish", votes: 1, mine: true },
];
async function compte(t, { width = 390, flag = true, chemin = "/service", session = SUPPORT_USER, absent = false, votes = VOTES, idees = IDEES } = {}) {
  const f = await newPage(width); t.after(async () => { await f.context.close(); assert.deepEqual(f.errors, []); });
  await f.page.addInitScript(({ id, flag, session, absent, votes, idees }) => {
    localStorage.setItem("titan_supabase_auth_v1", JSON.stringify({ user: { id } }));
    if (flag !== null) localStorage.setItem(`titan_flags_v1:${id}`, JSON.stringify({ at: Date.now(), flags: { "screens.consultations": flag } }));
    const srv = window.srv = { appels: [], erreur: null, panne: false, votes, idees, suivre: null };
    window.supabase = { createClient: () => ({ auth: { getSession: async () => ({ data: { session: session && { user: { id: session }, access_token: "x" } } }), onAuthStateChange(cb) { srv.suivre = cb; return { data: { subscription: { unsubscribe() {} } } }; } },
      from() { return {}; },
      async rpc(name, args) {
        srv.appels.push([name, args]);
        if (srv.panne) throw new TypeError("Failed to fetch");
        if (absent) return { data: null, error: { code: "PGRST202", message: "Could not find" } };
        if (name === "titan_polls_v1") return { data: srv.votes, error: null };
        if (name === "titan_roadmap_v1") return { data: srv.idees, error: null };
        if (srv.erreur) return { data: null, error: { message: srv.erreur } };
        if (name === "titan_poll_vote_v1") srv.votes = srv.votes.map(v => v.id === args.p_poll ? { ...v, myVote: args.p_option } : v);
        if (name === "titan_roadmap_vote_v1") srv.idees = srv.idees.map(v => v.id === args.p_item ? { ...v, mine: args.p_on, votes: v.votes + (args.p_on ? 1 : -1) } : v);
        return { data: {}, error: null };
      } }) };
  }, { id: SUPPORT_USER, flag, session, absent, votes, idees });
  // La bibliothèque du site est remplacée par la simulation ci-dessus : aucune requête ne part.
  await f.page.route("**/js/vendor/supabase-*.js*", r => r.fulfill({ contentType: "text/javascript", body: "" }));
  f.demandes = []; f.page.on("request", r => { if (/supabase|config\.js|consultations\.js/.test(r.url())) f.demandes.push(new URL(r.url()).pathname); });
  await f.page.goto(BASE + chemin, { waitUntil: "load" });
  return f;
}
const visibles = (page) => page.locator("[data-questions] > details").filter({ visible: true });
const etatAide = (page) => page.locator("[data-aide-etat]").innerText();
const axe = async (page) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addScriptTag({ path: ROOT + "node_modules/axe-core/axe.min.js" });
  return page.evaluate(() => window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] }).then(r => r.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(" ")).join("|")}`)));
};

test("Aide : une recherche, dix questions, un seul bouton « Nous écrire », deux écrans au plus", async t => {
  for (const [ouvrir, nom] of [[() => newPage(390), "sans compte"], [() => compte(t), "avec un compte"]]) {
    const { page, context } = await ouvrir(); if (nom === "sans compte") { t.after(() => context.close()); await page.goto(BASE + "/service", { waitUntil: "load" }); }
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.getByRole("heading", { level: 1 }).innerText(), "Aide");
    assert.equal(await page.getByRole("searchbox", { name: "Rechercher dans l’aide" }).count(), 1);
    assert.equal(await visibles(page).count(), 10);
    assert.equal(await page.getByRole("link", { name: "Nous écrire", exact: true }).count(), 1);
    assert.equal(await page.locator("main button").filter({ visible: true }).count(), 0);
    const h = await page.evaluate(() => ({ aide: document.querySelector("main").getBoundingClientRect().bottom + scrollY, page: document.documentElement.scrollHeight, ecran: innerHeight }));
    console.log(nom, h);
    assert.ok(h.aide <= 2 * h.ecran, `${h.aide}`);
    // Une personne qui a un compte ne voit pas les listes du site public : toute la page tient dans deux écrans.
    if (nom !== "sans compte") assert.ok(h.page <= 2 * h.ecran, `${h.page}`);
    const petites = await page.locator("main :is(summary, .aide-liens a, [data-ecrire], input)").filter({ visible: true }).evaluateAll(els => els.map(e => [e.textContent.trim().slice(0, 30), e.getBoundingClientRect().height]).filter(([, h]) => h < 44));
    assert.deepEqual(petites, []);
  }
});
test("Aide : le calcul de l’XP y est, avec les règles et les nombres que l’Accueil donnait (ACC-14)", async t => {
  const { page, context } = await newPage(); t.after(() => context.close());
  await page.goto(BASE + "/service#calcul-xp", { waitUntil: "load" });
  const reponse = page.locator("#calcul-xp");
  assert.equal(await reponse.getAttribute("open"), "");
  const texte = (await reponse.innerText()).replace(/\s+/g, " ");
  for (const regle of ["Ton niveau monte avec l’effort réel (durée × ressenti), pas avec le nombre de séances.", "1 minute d’effort modéré ≈ 10 XP, quel que soit ton sport.",
    "Les mêmes plafonds par jour et par semaine s’appliquent à tout le monde", "un jour de repos ne te retire rien", "le calcul est fait sur ton appareil et reste indicatif"]) assert.ok(texte.toLowerCase().includes(regle.toLowerCase()), regle);
  assert.equal(await reponse.getByRole("link", { name: "Lire toutes les règles" }).getAttribute("href"), "/niveaux-et-xp");
  // Le détail (formule, plafonds, grades) reste sur la page des règles.
  const regles = await (await fetch(BASE + "/niveaux-et-xp")).text();
  for (const n of ["(0,6 + 0,08 × ressenti) × 10", "1 800", "9 600"]) assert.ok(regles.replace(/&nbsp;|\u202f|\u00a0/g, " ").includes(n), n);
});
test("Aide : la recherche trouve sans accent, dans la réponse aussi, et dit quand elle ne trouve rien", async t => {
  const { page, context, errors } = await newPage(360); t.after(() => context.close());
  await page.goto(BASE + "/service", { waitUntil: "load" });
  const champ = page.getByRole("searchbox"), premieres = async () => (await visibles(page).locator("summary").allInnerTexts()).map(x => x.replace(/\s+/g, " "));
  for (const [demande, attendue] of [["mot de passe", "J’ai oublié mon mot de passe."], ["OUBLIE", "J’ai oublié mon mot de passe."], ["calcul de l'xp", "Comment l’XP est-elle calculée ?"], ["remboursement", "Comment arrêter TITAN+ ?"],
    ["comment installer l’application", "Comment installer TITAN sur mon téléphone ?"], ["harcelement", "Quelqu’un me harcèle."], ["titan+", "Comment arrêter TITAN+ ?"]]) {
    await champ.fill(demande);
    assert.ok((await premieres()).includes(attendue), `${demande} : ${await premieres()}`);
    assert.ok((await premieres()).length < 10, demande);
    assert.match(await etatAide(page), /^\d+ réponses?$/);
  }
  await champ.fill("recours"); assert.equal(await page.getByRole("link", { name: /^Contester une décision/ }).isVisible(), true);
  await champ.fill("zzz"); assert.equal(await visibles(page).count(), 0); assert.equal(await etatAide(page), "Aucune réponse. Essaie un autre mot, ou écris-nous.");
  assert.equal(await page.getByRole("link", { name: "Nous écrire", exact: true }).isVisible(), true, "the contact stays when nothing is found");
  await champ.fill(""); assert.equal(await visibles(page).count(), 10); assert.equal(await etatAide(page), "");
  await champ.fill("comment"); assert.ok((await visibles(page).count()) >= 4, "a word alone is searched as it is");
  assert.deepEqual(errors, []);
});
// L9 : la page écrit des espaces qui ne passent pas à la ligne et des points de coupure invisibles ; les mots et la ponctuation, eux, se comparent un à un.
const lu = texte => texte.replace(/\u00ad/g, '').replace(/[\u00a0\u202f]/g, ' ');
test("Aide : les anciennes adresses mènent à la réponse, ouverte, sous l’en-tête", async t => {
  const { page, context, errors } = await newPage(360); t.after(() => context.close());
  for (const [ancre, question] of [["help-bug", "Ma séance indique"], ["help-compte", "J’ai oublié mon mot de passe."], ["help-titanplus", "Comment arrêter TITAN+ ?"], ["help-donnees", "Comment exporter"], ["help-communaute", "Quelqu’un me harcèle."]]) {
    await page.goto(BASE + "/aujourdhui", { waitUntil: "load" });
    await page.goto(BASE + "/service#" + ancre, { waitUntil: "load" });
    const d = page.locator("#" + ancre);
    assert.equal(await d.getAttribute("open"), "", ancre); assert.ok(lu(await d.innerText()).includes(question));
    const y = await d.boundingBox(), tete = await page.locator(".pub-header").boundingBox();
    assert.ok(y.y >= tete.y + tete.height - 1 && y.y < 844, `${ancre} ${y.y}`);
    await page.keyboard.press("Tab");
    assert.equal(await d.locator("summary").evaluate(el => el === document.activeElement), true, "the keyboard starts from the answer");
  }
  for (const ancre of ["help-contact", "help-autre", "help-categories"]) {
    await page.goto(BASE + "/service#" + ancre, { waitUntil: "load" });
    const y = await page.locator("#" + ancre).boundingBox(); assert.ok(y.y >= 0 && y.y < 844, `${ancre} ${y.y}`);
  }
  assert.deepEqual(errors, []);
});
test("Aide : le recours, la suppression du compte et le calcul des chiffres sont à un toucher", async t => {
  const { page, context } = await newPage(); t.after(() => context.close());
  await page.goto(BASE + "/service", { waitUntil: "load" });
  assert.deepEqual(await page.locator("[data-liens] a").filter({ visible: true }).evaluateAll(els => els.map(e => [e.querySelector("span").firstChild.textContent, e.getAttribute("href")])), [
    ["Comment sont calculés les chiffres", "/comprendre-mes-donnees"], ["Contester une décision", "/recours"], ["Supprimer mon compte", "/supprimer-mon-compte"], ["Bien démarrer", "/debuter-titan"], ["Nouveautés", "/changelog"]]);
  for (const [chemin, attendu] of [["/debuter-titan", /Ton premier jour/], ["/changelog", /<h1[^>]*>Nouveautés/], ["/comprendre-mes-donnees", /Tout part de tes séances/], ["/recours", /<main/], ["/supprimer-mon-compte", /[Ss]upprimer/]]) { const r = await fetch(BASE + chemin); assert.equal(r.status, 200); assert.match(await r.text(), attendu); }
});
test("Aide : avec un compte, « Retour » ramène d’où l’on vient ; ouverte par un lien d’ailleurs, elle mène aux Réglages", async t => {
  const { page } = await compte(t, { chemin: "/comprendre-mes-donnees" });
  await page.evaluate(() => { const a = document.createElement("a"); a.href = "/service"; a.id = "vers"; a.textContent = "x"; document.querySelector("main").prepend(a); });
  await page.locator("#vers").click(); await page.waitForURL(BASE + "/service");
  assert.equal(await page.getByRole("link", { name: "Commencer" }).filter({ visible: true }).count(), 0, "no sign-up for a person who has an account");
  // The site's lists leave the footer: what only they gave has its own row (L10, NAV-08).
  assert.equal(await page.locator(".pub-footer-cols").isVisible(), false);
  for (const porte of ["/debuter-titan", "/changelog"]) assert.equal(await page.locator(`[data-liens] a[href="${porte}"]`).isVisible(), true, porte);
  await page.getByRole("link", { name: "Retour", exact: true }).click(); await page.waitForURL(BASE + "/comprendre-mes-donnees");
  await page.goto(BASE + "/service", { waitUntil: "load" });
  assert.equal(await page.getByRole("link", { name: "Retour", exact: true }).getAttribute("href"), "/reglages");
});
test("Aide, votes : rien n’est demandé avant le toucher ; un vote ouvert cache les voix, se donne et se change ; un vote fini montre son résultat", async t => {
  const f = await compte(t), { page } = f;
  await page.waitForTimeout(300);
  assert.deepEqual(f.demandes, [], "opening the help asks nothing");
  assert.equal(await page.locator("#voter").isVisible(), false);
  await page.getByRole("link", { name: "Voter pour la suite" }).click();
  const ouvert = page.locator("[data-poll=p-open]"); await ouvert.waitFor();
  assert.deepEqual(await page.evaluate(() => window.srv.appels.map(a => a[0])), ["titan_polls_v1", "titan_roadmap_v1"]);
  assert.equal(await page.getByRole("heading", { name: "Voter pour la suite" }).count(), 1);
  assert.equal(await ouvert.getByRole("radio").count(), 3); assert.doesNotMatch(await ouvert.innerText(), /voix au total/);
  assert.ok((await ouvert.innerText()).includes("Force <b>x</b>"), "the text of a vote is shown as text");
  await ouvert.getByRole("button", { name: "Voter" }).click();
  assert.equal(await page.locator("[data-cs-notice]").innerText(), "Choisis une réponse avant de voter.");
  await ouvert.getByRole("radio").nth(1).check();
  await ouvert.getByRole("button", { name: "Voter" }).click();
  await page.getByRole("button", { name: "Changer mon vote" }).waitFor();
  assert.deepEqual(await page.evaluate(() => window.srv.appels.filter(a => a[0] === "titan_poll_vote_v1")), [["titan_poll_vote_v1", { p_poll: "p-open", p_option: 2 }]]);
  assert.equal(await page.getByRole("button", { name: "Changer mon vote" }).evaluate(el => el === document.activeElement), true, "the keyboard keeps its place");
  assert.match((await page.locator("[data-poll=p-closed]").innerText()).replace(/\s+/g, " "), /Forêt 3 Montagne, ton vote 9 Terminé le 10 octobre 2026, 12 voix au total/);
  assert.match(await page.locator("#voter").innerText(), /L’équipe décide ensuite/);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  assert.deepEqual(await axe(page), []);
});
test("Aide, votes : une idée se soutient et se retire, une idée livrée n’a pas de bouton, la limite est expliquée", async t => {
  const { page } = await compte(t, { chemin: "/service#voter" });
  const idees = page.locator("[data-roadmap]"); await idees.waitFor();
  assert.match(await idees.innerText(), /Tu peux en soutenir cinq à la fois/);
  assert.equal(await idees.locator("[data-item=i2] button").count(), 0); assert.match(await idees.locator("[data-item=i2]").innerText(), /Livré/);
  const bouton = idees.getByRole("button", { name: "Soutenir Duels entre amis" });
  await bouton.click(); await page.waitForFunction(() => document.querySelector("[data-item=i1] button")?.getAttribute("aria-pressed") === "true");
  assert.match(await idees.locator("[data-item=i1]").innerText(), /À l’étude, 5 soutiens/);
  await bouton.click(); await page.waitForFunction(() => document.querySelector("[data-item=i1] button")?.getAttribute("aria-pressed") === "false");
  await page.evaluate(() => { window.srv.erreur = "VOTE_LIMIT_5"; });
  await bouton.click(); await page.locator("[data-cs-notice]").waitFor();
  assert.equal(await page.locator("[data-cs-notice]").innerText(), "Tu soutiens déjà cinq idées. Retires-en une pour en choisir une autre.");
});
test("Aide, votes : la rangée manque sans compte, drapeau fermé ou inconnu, et l’adresse directe ne demande rien", async t => {
  const visiteur = await newPage(); t.after(() => visiteur.context.close());
  await visiteur.page.goto(BASE + "/service#voter", { waitUntil: "load" });
  assert.equal(await visiteur.page.getByText("Voter pour la suite").filter({ visible: true }).count(), 0);
  for (const flag of [false, null]) {
    const f = await compte(t, { flag, chemin: "/service#voter" });
    await f.page.waitForTimeout(300);
    assert.equal(await f.page.getByText("Voter pour la suite").filter({ visible: true }).count(), 0, String(flag)); assert.deepEqual(f.demandes, []);
    await f.page.getByRole("searchbox").fill("vote"); assert.equal(await etatAide(f.page), "Aucune réponse. Essaie un autre mot, ou écris-nous.");
  }
});
test("Aide, votes : une panne se dit et se relit, un serveur sans les votes ou sans vote ouvert donne un écran vide clair", async t => {
  const f = await compte(t, { flag: true }), { page } = f;
  await page.evaluate(() => { window.srv.panne = true; });
  await page.getByRole("link", { name: "Voter pour la suite" }).click();
  await page.getByText("Les votes ne répondent pas. Réessaie dans un instant.").waitFor();
  await page.evaluate(() => { window.srv.panne = false; });
  await page.getByRole("button", { name: "Réessayer" }).click(); await page.locator("[data-poll=p-open]").waitFor();
  for (const vide of [{ absent: true }, { votes: [], idees: [] }]) {
    const g = await compte(t, { ...vide, chemin: "/service#voter" });
    await g.page.getByText("Aucun vote en ce moment. Le prochain s’affichera ici.").waitFor();
  }
});
test("Aide, votes : hors ligne, la page le dit et reste entière ; un autre compte ou une session finie ne montre aucun vote", async t => {
  const f = await compte(t); await f.context.setOffline(true);
  await f.page.getByRole("link", { name: "Voter pour la suite" }).click();
  await f.page.getByText("Tu es hors ligne. Les votes demandent le réseau.").waitFor();
  await f.context.setOffline(false);
  await f.page.getByRole("link", { name: "Voter pour la suite" }).click(); await f.page.locator("[data-poll=p-open]").waitFor();
  await f.page.evaluate(() => window.srv.suivre("SIGNED_OUT", null));
  await f.page.getByText("Reconnecte-toi pour voter.").waitFor(); assert.equal(await f.page.locator("[data-poll]").count(), 0);
  const autre = await compte(t, { session: SUPPORT_OTHER, chemin: "/service#voter" });
  await autre.page.getByText("Reconnecte-toi pour voter.").waitFor();
  assert.deepEqual(await autre.page.evaluate(() => window.srv.appels), [], "no vote is read for another account");
  assert.equal(await autre.page.getByRole("link", { name: "Se connecter" }).filter({ visible: true }).getAttribute("href"), "/login?next=%2Fservice%23voter");
});
test("Aide : axe sans faute, texte à 200 % et cinq largeurs sans défilement de côté", async t => {
  for (const width of [320, 360, 834, 1440]) {
    const { page, context } = await newPage(width); t.after(() => context.close());
    await page.goto(BASE + "/service", { waitUntil: "load" });
    for (const s of await page.locator("[data-questions] summary").all()) await s.click();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, String(width));
    assert.deepEqual(await axe(page), [], String(width));
    if (width === 360) { await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; }); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, "200 %"); }
  }
});

// ---------- Le formulaire volontaire (data-support-enabled, fermé en production) ----------
async function supportPreview(page, { reply = false, message = SUPPORT_MESSAGE } = {}) {
  await page.locator('#support-message').fill(message);
  if (reply) await page.locator('#support-reply').check();
  await page.getByRole('button', { name: 'Voir l’aperçu', exact: true }).click();
  await page.getByRole('heading', { name: 'Aperçu de ta demande', exact: true }).waitFor();
}
async function supportWaitCall(fixture, n = 1) {
  for (let i = 0; i < 100; i++) { if (fixture.calls.length >= n) return; await new Promise(r => setTimeout(r, 20)); }
  throw Error('No support HTTP call');
}
async function supportSwitch(page, id = SUPPORT_OTHER, event = 'SIGNED_IN') {
  await page.evaluate(({ id, event }) => {
    const account = { id, email: 'next-support@example.test', email_confirmed_at: '2026-10-12T05:00:00Z', is_anonymous: false };
    window.supportAuthHold = [];
    window.supportSession = id ? { user: account, access_token: 'fake-token-for-next-support-account' } : null;
    window.supportVerified = account;
    window.supportAuthEvent(event, window.supportSession);
  }, { id, event });
}

async function supportPage(t, { width = 360, enabled = true, user = {}, session = true, verified = null, hold = false, analyticsConsent = null, metricHold = false } = {}) {
  const fixture = await newPage(width), { page, context } = fixture;
  fixture.calls = []; fixture.releases = [];
  fixture.response = { status: 200, body: { accepted: true, reference: SUPPORT_REFERENCE, notification: 'sent' } };
  fixture.hold = hold;
  t.after(() => context.close());
  await page.route('**/service*', r => r.fulfill({ contentType: 'text/html', body: readFileSync(ROOT + '/dist/service.html', 'utf8').replace('data-support-enabled="false"', `data-support-enabled="${enabled}"`) }));
  await page.route('**/functions/assistance', async r => {
    fixture.calls.push({ body: r.request().postDataJSON(), headers: r.request().headers() });
    const result = fixture.hold ? await new Promise(resolve => fixture.releases.push(resolve)) : fixture.response;
    try { if (result.abort) await r.abort('failed'); else await r.fulfill({ status: result.status, contentType: 'application/json', body: JSON.stringify(result.body) }); } catch { /* Closed/aborted request has no late UI continuation. */ }
  });
  await page.addInitScript(({ id, user, session, verified, analyticsConsent, metricHold }) => {
    const account = { id, email: 'support-fixture@example.test', email_confirmed_at: '2026-10-12T05:00:00Z', is_anonymous: false, ...user };
    window.supportSession = session ? { user: account, access_token: 'fake-token-only-support-browser-tests' } : null;
    window.supportVerified = verified || account;
    window.supportAuthCalls = []; window.supportAuthHold = [];
    const subscriptions = new Set();
    window.supportMetrics = []; window.supportMetricReleases = []; window.supportMetricHold = metricHold;
    if (analyticsConsent) localStorage.setItem('titan_privacy_v1', JSON.stringify({ analytics: analyticsConsent }));
    window.TITAN_SUPABASE_URL = 'https://fixture.invalid'; window.TITAN_SUPABASE_ANON_KEY = 'fake-anon-key';
    window.supabase = { createClient(_url, _key, options) { return { from() { return { async insert(row) {
      // Reproduce the SDK's asynchronous token preparation and final guarded native boundary.
      if (window.supportMetricHold) await new Promise(resolve => window.supportMetricReleases.push(resolve));
      await options.accessToken();
      return options.global.fetch('/fixture-support-metric', { method: 'POST', body: JSON.stringify(row) });
    } }; } }; } };
    const nativeFetch = window.fetch;
    window.fetch = (url, options) => {
      if (url === '/fixture-support-metric') { window.supportMetrics.push(JSON.parse(options.body)); return Promise.resolve({ error: null }); }
      return nativeFetch(url, options);
    };
    window.supportAuthEvent = (event, session) => [...subscriptions].forEach(callback => callback(event, session));
    window.supportClient = { auth: {
      getSession() { const call = { name: 'getSession' }; window.supportAuthCalls.push(call); const result = { data: { session: window.supportSession }, error: null }; return window.supportAuthHold.includes('getSession') ? new Promise(resolve => { call.release = response => resolve(response || result); }) : Promise.resolve(result); },
      getUser(token) { const call = { name: 'getUser', token }; window.supportAuthCalls.push(call); const result = { data: { user: window.supportVerified }, error: null }; return window.supportAuthHold.includes('getUser') ? new Promise(resolve => { call.release = response => resolve(response || result); }) : Promise.resolve(result); },
      onAuthStateChange(callback) { subscriptions.add(callback); return { data: { subscription: { unsubscribe() { subscriptions.delete(callback); } } } }; }
    } };
    window.initTitanSupabaseClient = () => { window.titanClient = window.supportClient; return window.supportClient; };
  }, { id: SUPPORT_USER, user, session, verified, analyticsConsent, metricHold });
  await page.goto(BASE + '/service?private=PRIVATE_SUPPORT_URL', { waitUntil: 'load' });
  assert.equal(await page.locator('#help-form').count(), 1, 'the prepared support interface exists');
  // L7 : le formulaire ne s'ouvre, et ne lit la session, qu'au toucher de « Nous écrire ».
  if (enabled) {
    assert.equal(await page.evaluate(() => window.supportAuthCalls.length), 0, 'nothing is asked before the person opens the form');
    await page.locator('[data-ecrire]').click();
    await page.waitForFunction(() => ['editing', 'unavailable'].includes(document.querySelector('#help-form').dataset.supportState), { timeout: 2500 });
  }
  return fixture;
}
const SIGNALEE = { compte: SUPPORT_USER, seance: 'Course à pied, 3 octobre 2026', reference: 'seance-7' };
/** Depuis une séance, « Signaler un problème » laisse son nom à l'assistance, pour la page qui suit et elle seule. */
const signaler = async (page, de) => { await page.evaluate((v) => sessionStorage.setItem('titan_signaler_seance', JSON.stringify(v)), de); await page.reload({ waitUntil: 'load' }); };
test('assistance : une séance signalée est déjà nommée dans la demande, une seule fois, et jamais pour un autre compte', async t => {
  const { page } = await supportPage(t), pret = () => page.waitForFunction(() => document.querySelector('#help-form').dataset.supportState === 'editing');
  await signaler(page, SIGNALEE); await pret();
  assert.equal(await page.locator('#support-category input:checked').inputValue(), 'bug');
  assert.equal(await page.locator('#support-message').inputValue(), 'Séance : Course à pied, 3 octobre 2026 (seance-7).\n\n');
  assert.equal(await page.evaluate(() => sessionStorage.getItem('titan_signaler_seance')), null);
  await page.reload({ waitUntil: 'load' }); await page.locator('[data-ecrire]').click(); await pret();
  assert.equal(await page.locator('#support-message').inputValue(), '');
  await signaler(page, { ...SIGNALEE, compte: 'aaaaaaaa-0000-4000-8000-000000000009' }); await pret();
  assert.equal(await page.locator('#support-message').inputValue(), '');
  assert.equal(await page.evaluate(() => sessionStorage.getItem('titan_signaler_seance')), null);
});

test('assistance : le formulaire fermé, l’e-mail nomme la séance signalée', async t => {
  const { page } = await supportPage(t, { enabled: false }), mail = page.locator('[data-ecrire]');
  const avant = await mail.getAttribute('href');
  await signaler(page, SIGNALEE);
  const apres = new URL(await mail.getAttribute('href'));
  assert.equal(apres.searchParams.get('body'), 'Séance : Course à pied, 3 octobre 2026 (seance-7).\n\n');
  assert.equal(apres.pathname, new URL(avant).pathname);
  await page.reload({ waitUntil: 'load' });
  assert.equal(await mail.getAttribute('href'), avant);
});

test('support metrics: granted form openings, explicit category choice and confirmed result are minimal anonymous counters', async t => {
  const f = await supportPage(t, { analyticsConsent: 'granted' });
  await f.page.waitForFunction(() => window.supportMetrics.length === 1);
  await f.page.locator('#support-category input[value=titanplus]').check(); await supportPreview(f.page);
  assert.equal(await f.page.evaluate(() => window.supportMetrics.length), 2);
  await f.page.getByRole('button', { name: 'Confirmer l’envoi', exact: true }).click(); await f.page.locator('#support-reference').waitFor();
  await f.page.waitForFunction(() => window.supportMetrics.length === 3);
  const rows = await f.page.evaluate(() => window.supportMetrics);
  assert.deepEqual(rows.map(r => r.event_name), ['support_opened','support_category_selected','support_submission_result']);
  assert.deepEqual(rows[2].metadata, { category:'titanplus',result:'received',consent:'granted',v:300 });
  for (const row of rows) { assert.equal(row.user_id,null); assert.equal(row.source,null); assert.equal(row.referrer,null); assert.equal(row.page,'/service'); }
  assert.doesNotMatch(JSON.stringify(rows), /PRIVATE|<script>|support-fixture|00000000|diagnostic|request_id|reference/);
  assert.equal(f.calls.length,1); assert.deepEqual(f.errors,[]);
});
test('support metrics: unanswered and denied preferences never track or block the ticket', async t => {
  for (const analyticsConsent of [null,'denied']) { const f = await supportPage(t,{analyticsConsent}); await supportPreview(f.page);
    await f.page.getByRole('button', { name: 'Confirmer l’envoi', exact: true }).click(); await f.page.locator('#support-reference').waitFor();
    assert.equal(await f.page.evaluate(() => window.supportMetrics.length),0); assert.equal(f.calls.length,1);
  }
});
test('support metrics: unresolved collection does not delay reference, navigation or submit controls', async t => {
  const f = await supportPage(t,{analyticsConsent:'granted',metricHold:true}); await supportPreview(f.page);
  await f.page.getByRole('button', { name: 'Confirmer l’envoi', exact: true }).click(); await f.page.locator('#support-reference').waitFor();
  assert.equal(await f.page.getByRole('button',{name:'Nouvelle demande',exact:true}).isEnabled(),true); assert.equal(await f.page.evaluate(() => window.supportMetrics.length),0);
  await f.page.getByRole('link',{name:'TITAN, accueil',exact:true}).click(); await f.page.waitForURL(BASE+'/'); assert.equal(f.calls.length,1);
});
test('support metrics: consent withdrawal during native preparation cancels counters without changing the ticket', async t => {
  const f = await supportPage(t,{analyticsConsent:'granted',metricHold:true}); await supportPreview(f.page);
  await f.page.getByRole('button', { name: 'Confirmer l’envoi', exact: true }).click(); await f.page.locator('#support-reference').waitFor();
  await f.page.evaluate(async () => { window.TitanAnalytics.setConsent(false); window.TitanAnalytics.setConsent(true); window.supportMetricHold=false; window.supportMetricReleases.forEach(r=>r()); await new Promise(requestAnimationFrame); });
  assert.equal(await f.page.evaluate(() => window.supportMetrics.length),0); assert.equal(f.calls.length,1);
});
test('support metrics: double confirm sends one outcome; uncertain explicit retry has separate attempt counters', async t => {
  const f = await supportPage(t,{analyticsConsent:'granted',hold:true}); await supportPreview(f.page);
  await f.page.evaluate(() => { const b=document.querySelector('[data-support-send]'); for(let i=0;i<3;i++)b.click(); }); await supportWaitCall(f);
  f.releases.shift()({abort:true}); await f.page.getByRole('button',{name:'Réessayer cette demande',exact:true}).waitFor();
  f.hold=false; await f.page.getByRole('button',{name:'Réessayer cette demande',exact:true}).click(); await f.page.locator('#support-reference').waitFor();
  await f.page.waitForFunction(() => window.supportMetrics.filter(r=>r.event_name==='support_submission_result').length===2);
  const results=await f.page.evaluate(() => window.supportMetrics.filter(r=>r.event_name==='support_submission_result').map(r=>r.metadata.result));
  assert.deepEqual(results,['uncertain','received']); assert.equal(f.calls.length,2); assert.deepEqual(f.calls[0].body,f.calls[1].body);
});
test('support metrics: disabled form keeps the public fallback without SDK or automatic collection', async t => {
  const f = await supportPage(t,{enabled:false,analyticsConsent:'granted'});
  assert.equal(await f.page.evaluate(() => window.supportMetrics.length),0); assert.equal(await f.page.evaluate(() => window.supportAuthCalls.length),0); assert.equal(f.calls.length,0);
});
test('support metrics: missing or throwing collector leaves receipt functional', async t => {
  for (const missing of [true,false]) {
    const f=await supportPage(t,{analyticsConsent:'granted'});
    await f.page.evaluate(missing=> { window.TitanAnalytics = missing ? null : {track(){throw Error('PRIVATE metric failure');}}; },missing);
    await supportPreview(f.page); await f.page.getByRole('button',{name:'Confirmer l’envoi',exact:true}).click(); await f.page.locator('#support-reference').waitFor();
    assert.equal(f.calls.length,1); assert.deepEqual(f.errors,[]);
  }
});
test('support metrics: account round trip cancels pending counters and never revives the old reference', async t => {
  const f=await supportPage(t,{analyticsConsent:'granted',metricHold:true}); await supportPreview(f.page);
  await f.page.getByRole('button',{name:'Confirmer l’envoi',exact:true}).click(); await f.page.locator('#support-reference').waitFor();
  await supportSwitch(f.page,SUPPORT_OTHER); await supportSwitch(f.page,SUPPORT_USER);
  await f.page.evaluate(async ()=>{window.supportMetricHold=false;window.supportMetricReleases.forEach(r=>r());await new Promise(requestAnimationFrame);});
  assert.equal(await f.page.evaluate(()=>window.supportMetrics.length),0); assert.equal(await f.page.locator('#support-reference').count(),0); assert.equal(f.calls.length,1);
});
test('support form: disabled activation keeps public mailto and makes no Auth or API call', async t => {
  const f = await supportPage(t, { enabled: false });
  assert.equal(await f.page.locator('form').count(), 0);
  assert.equal(await f.page.locator('main a[href^="mailto:"]').count(), 2, 'one button, and the address to copy');
  assert.equal(await f.page.evaluate(() => window.supportAuthCalls.length), 0);
  assert.equal(f.calls.length, 0);
  assert.equal(await f.page.locator('script[src*="supabase"], script[src*="config.js"]').count(), 0);
  assert.deepEqual(f.errors, []);
});
test('support form: « Nous écrire » opens with the subject of the last question read, the six subjects stay, the draft survives', async t => {
  const f = await supportPage(t, { enabled: false }); // le même document, formulaire fermé : les sujets viennent des questions
  const sujets = await f.page.locator('[data-questions] > details').evaluateAll(els => [...new Set(els.map(e => e.dataset.sujet))]);
  assert.deepEqual(sujets.sort(), ['autre', 'bug', 'communaute', 'compte', 'donnees', 'titanplus']);
  const o = await supportPage(t);
  await o.page.reload({ waitUntil: 'load' });
  await o.page.getByText('Comment arrêter TITAN+ ?', { exact: true }).click();
  await o.page.locator('[data-ecrire]').click(); await o.page.locator('#support-message').waitFor();
  assert.equal(await o.page.locator('[data-ecrire]').isVisible(), false, 'the form replaces the button');
  assert.equal(await o.page.locator('#support-category input:checked').inputValue(), 'titanplus');
  assert.equal(await o.page.locator('#support-message').evaluate(el => el === document.activeElement), true);
  assert.deepEqual(await o.page.locator('#support-category label').allInnerTexts(), ['Bug ou problème technique', 'Compte et connexion', 'TITAN+ et remboursement', 'Données et confidentialité', 'Communauté et signalement', 'Autre question']);
  await o.page.locator('#support-message').fill(SUPPORT_MESSAGE); await o.page.locator('#support-reply').check(); await o.page.locator('#support-category input[value=bug]').check();
  await supportPreview(o.page, { reply: true });
  assert.match(await o.page.locator('[data-preview-category]').innerText(), /^Bug ou problème technique$/);
  await o.page.getByRole('button', { name: 'Modifier', exact: true }).click();
  assert.equal(await o.page.locator('#support-category input:checked').inputValue(), 'bug');
  assert.equal(await o.page.locator('#support-message').inputValue(), SUPPORT_MESSAGE); assert.equal(await o.page.locator('#support-reply').isChecked(), true);
  assert.equal(o.calls.length, 0); assert.deepEqual(o.errors, []);
});
test('support form: preview and optional reply are voluntary, readable and never transmit', async t => {
  for (const width of [360, 1280]) {
    const f = await supportPage(t, { width });
    assert.equal(await f.page.locator('#support-reply').isChecked(), false);
    await supportPreview(f.page, { reply: true });
    assert.ok((await f.page.locator('#support-preview').innerText()).includes(SUPPORT_MESSAGE));
    assert.ok((await f.page.locator('#support-preview').innerText()).includes('support-fixture@example.test'));
    assert.equal(await f.page.locator('#support-preview script').count(), 0);
    assert.equal(f.calls.length, 0);
    assert.equal(await f.page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await f.page.getByRole('button', { name: 'Modifier', exact: true }).click();
    assert.equal(await f.page.locator('#support-message').inputValue(), SUPPORT_MESSAGE);
    assert.equal(await f.page.locator('#support-reply').isChecked(), true);
    assert.deepEqual(f.errors, []);
  }
});
test('support form: confirmed receipt shows a reference, sends only the four fields and permits a new request', async t => {
  const f = await supportPage(t); await supportPreview(f.page);
  await f.page.getByRole('button', { name: 'Confirmer l’envoi', exact: true }).click();
  await f.page.getByRole('heading', { name: 'Demande reçue', exact: true }).waitFor();
  assert.equal(await f.page.locator('#support-reference').textContent(), SUPPORT_REFERENCE);
  assert.match(await f.page.locator('#support-result').innerText(), /alerte.*acceptée/i);
  assert.equal(f.calls.length, 1);
  const call = f.calls[0]; assert.deepEqual(Object.keys(call.body).sort(), ['category', 'message', 'reply_allowed', 'request_id']);
  assert.equal(call.body.message, SUPPORT_MESSAGE); assert.equal(call.body.reply_allowed, false);
  assert.match(call.body.request_id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  assert.equal(call.headers.authorization, 'Bearer fake-token-only-support-browser-tests');
  assert.equal(call.headers.referer, undefined);
  assert.doesNotMatch(JSON.stringify(call.body), /PRIVATE_SUPPORT_URL|support-fixture@example|fake-token/);
  await f.page.getByRole('button', { name: 'Nouvelle demande', exact: true }).click();
  assert.equal(await f.page.locator('#support-message').inputValue(), ''); assert.deepEqual(f.errors, []);
});
test('support form: pending notification retries the same received request and reference', async t => {
  const f = await supportPage(t); f.response = { status: 202, body: { accepted: true, reference: SUPPORT_REFERENCE, notification: 'pending' } };
  await supportPreview(f.page, { reply: true }); await f.page.getByRole('button', { name: 'Confirmer l’envoi', exact: true }).click();
  await f.page.getByRole('heading', { name: 'Demande reçue', exact: true }).waitFor();
  assert.match(await f.page.locator('#support-result').innerText(), /attente/);
  f.response = { status: 200, body: { accepted: true, reference: SUPPORT_REFERENCE, notification: 'sent' } };
  await f.page.getByRole('button', { name: 'Vérifier à nouveau cette demande', exact: true }).click();
  await supportWaitCall(f, 2); await f.page.waitForFunction(() => document.querySelector('#help-form').dataset.supportState === 'received');
  assert.deepEqual(f.calls[1].body, f.calls[0].body); assert.equal(await f.page.locator('#support-reference').textContent(), SUPPORT_REFERENCE); assert.deepEqual(f.errors, []);
});
test('support form: repeated confirmations stay locked during Auth, HTTP and same-owner token refresh', async t => {
  const f = await supportPage(t, { hold: true }); await supportPreview(f.page);
  await f.page.evaluate(() => { window.supportAuthCalls = []; window.supportAuthHold = ['getSession']; const b = document.querySelector('[data-support-send]'); for (let i = 0; i < 3; i++) b.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  await f.page.waitForFunction(() => window.supportAuthCalls.length === 1);
  assert.equal(f.calls.length, 0); assert.equal(await f.page.locator('#support-form').getAttribute('aria-busy'), 'true');
  assert.equal(await f.page.locator('#support-message').isDisabled(), true);
  await f.page.getByRole('status').filter({ hasText: 'Envoi en cours' }).waitFor();
  await f.page.evaluate(() => { window.supportAuthHold = []; window.supportAuthCalls[0].release(); window.supportAuthEvent('TOKEN_REFRESHED', window.supportSession); });
  await supportWaitCall(f); await f.page.evaluate(() => document.querySelector('[data-support-send]').dispatchEvent(new MouseEvent('click', { bubbles: true })));
  assert.equal(f.calls.length, 1); assert.equal(await f.page.locator('#support-form').getAttribute('aria-busy'), 'true');
  f.releases[0](f.response); await f.page.getByRole('heading', { name: 'Demande reçue', exact: true }).waitFor(); assert.deepEqual(f.errors, []);
});
test('support form: uncertain HTTP receipt freezes its content and explicit retry uses the same UUID', async t => {
  const f = await supportPage(t); f.response = { abort: true }; await supportPreview(f.page);
  await f.page.getByRole('button', { name: 'Confirmer l’envoi', exact: true }).click();
  await f.page.getByRole('alert').filter({ hasText: 'Impossible de confirmer' }).waitFor();
  assert.equal(await f.page.locator('#support-message').isDisabled(), true);
  assert.equal(await f.page.getByRole('button', { name: 'Modifier', exact: true }).isVisible(), false);
  assert.equal(await f.page.getByRole('button', { name: 'Nouvelle demande', exact: true }).count(), 0);
  f.response = { status: 200, body: { accepted: true, reference: SUPPORT_REFERENCE, notification: 'sent' } };
  await f.page.getByRole('button', { name: 'Réessayer cette demande', exact: true }).click();
  await f.page.getByRole('heading', { name: 'Demande reçue', exact: true }).waitFor();
  assert.equal(f.calls.length, 2); assert.deepEqual(f.calls[1].body, f.calls[0].body); assert.deepEqual(f.errors, []);
});
test('support form: failure after a pending receipt never removes the confirmed reference', async t => {
  const f = await supportPage(t); f.response = { status: 202, body: { accepted: true, reference: SUPPORT_REFERENCE, notification: 'pending' } };
  await supportPreview(f.page); await f.page.getByRole('button', { name: 'Confirmer l’envoi', exact: true }).click();
  await f.page.getByRole('heading', { name: 'Demande reçue', exact: true }).waitFor();
  f.response = { status: 503, body: { error: 'unavailable', uncertain: true } };
  await f.page.getByRole('button', { name: 'Vérifier à nouveau cette demande', exact: true }).click();
  await f.page.getByRole('alert').filter({ hasText: 'déjà été reçue' }).waitFor();
  assert.equal(await f.page.locator('#support-reference').textContent(), SUPPORT_REFERENCE); assert.equal(f.calls.length, 2); assert.deepEqual(f.errors, []);
  f.response = { status: 200, body: { accepted: true, reference: SUPPORT_OTHER, notification: 'sent' } };
  await f.page.getByRole('button', { name: 'Vérifier à nouveau cette demande', exact: true }).click();
  await supportWaitCall(f, 3); await f.page.waitForFunction(() => document.querySelector('#help-form').dataset.supportState === 'received');
  assert.equal(await f.page.locator('#support-reference').textContent(), SUPPORT_REFERENCE); assert.deepEqual(f.calls[2].body, f.calls[0].body);
});
test('support form: bounded rejection errors disclose no upstream details or invented reference', async t => {
  for (const status of [400, 401, 403, 429]) {
    const f = await supportPage(t); f.response = { status, body: { error: 'PRIVATE_UPSTREAM', details: 'PRIVATE_UPSTREAM' } };
    await supportPreview(f.page); await f.page.getByRole('button', { name: 'Confirmer l’envoi', exact: true }).click();
    await f.page.getByRole('alert').waitFor();
    assert.equal(await f.page.locator('#support-reference').count(), 0); assert.doesNotMatch(await f.page.locator('#help-form').innerText(), /PRIVATE_UPSTREAM/); assert.deepEqual(f.errors, []);
  }
});
test('support form: malformed receipts including coerced UUIDs never announce receipt or reflect data', async t => {
  for (const body of [{ accepted: true, reference: [SUPPORT_REFERENCE], notification: 'sent' }, { accepted: true, reference: SUPPORT_REFERENCE, notification: 'unknown' }, { accepted: false, reference: SUPPORT_REFERENCE, notification: 'sent', content: '<img onerror=alert(1)>' }]) {
    const f = await supportPage(t); f.response = { status: 200, body }; await supportPreview(f.page);
    await f.page.getByRole('button', { name: 'Confirmer l’envoi', exact: true }).click(); await f.page.getByRole('alert').filter({ hasText: 'Impossible de confirmer' }).waitFor();
    assert.equal(await f.page.locator('#support-reference').count(), 0); assert.equal(await f.page.getByRole('heading', { name: 'Demande reçue', exact: true }).count(), 0); assert.deepEqual(f.errors, []);
  }
});
test('support form: unauthenticated, anonymous, unconfirmed, malformed or mismatched identities get only fallback', async t => {
  for (const options of [{ session: false }, { user: { is_anonymous: true } }, { user: { email_confirmed_at: null } }, { user: { id: [SUPPORT_USER] } }, { verified: { id: SUPPORT_OTHER, email: 'other@example.test', email_confirmed_at: 'yes', is_anonymous: false } }]) {
    const f = await supportPage(t, options); assert.equal(await f.page.locator('form').count(), 0); assert.equal(f.calls.length, 0);
    assert.equal(await f.page.locator('a[href="mailto:titanteam.app@gmail.com"]').count(), 1); assert.deepEqual(f.errors, []);
  }
});
test('support form: account change while Auth is pending clears the draft and prevents the old POST', async t => {
  const f = await supportPage(t); await supportPreview(f.page, { reply: true });
  await f.page.evaluate(() => { window.supportAuthCalls = []; window.supportAuthHold = ['getSession']; });
  await f.page.getByRole('button', { name: 'Confirmer l’envoi', exact: true }).click(); await f.page.waitForFunction(() => window.supportAuthCalls.length === 1);
  await supportSwitch(f.page); await f.page.locator('#support-message').waitFor();
  await f.page.evaluate(() => window.supportAuthCalls[0].release());
  assert.equal(await f.page.locator('#support-message').inputValue(), ''); assert.equal(await f.page.locator('#support-reply').isChecked(), false);
  assert.equal(f.calls.length, 0); assert.doesNotMatch(await f.page.locator('#help-form').innerText(), /support-fixture@example|Une demande volontaire/); assert.deepEqual(f.errors, []);
});
test('support form: account change during HTTP ignores the previous receipt and unlocks only the new blank form', async t => {
  const f = await supportPage(t, { hold: true }); await supportPreview(f.page); await f.page.getByRole('button', { name: 'Confirmer l’envoi', exact: true }).click(); await supportWaitCall(f);
  await supportSwitch(f.page); await f.page.locator('#support-message').waitFor(); f.releases[0](f.response);
  await f.page.evaluate(() => new Promise(requestAnimationFrame)); assert.equal(await f.page.locator('#support-reference').count(), 0); assert.equal(await f.page.locator('#support-message').inputValue(), '');
  assert.equal(await f.page.locator('#support-message').isDisabled(), false); assert.equal(f.calls.length, 1); assert.deepEqual(f.errors, []);
});
test('support form: offline prevents a POST, retains the draft and going online never sends automatically', async t => {
  const f = await supportPage(t); await supportPreview(f.page); await f.context.setOffline(true);
  await f.page.getByRole('button', { name: 'Confirmer l’envoi', exact: true }).click(); await f.page.getByRole('alert').filter({ hasText: 'Hors ligne' }).waitFor();
  assert.equal(f.calls.length, 0); await f.context.setOffline(false); await f.page.evaluate(() => new Promise(requestAnimationFrame)); assert.equal(f.calls.length, 0);
  await f.page.getByRole('button', { name: 'Modifier', exact: true }).click(); assert.equal(await f.page.locator('#support-message').inputValue(), SUPPORT_MESSAGE); assert.deepEqual(f.errors, []);
});
test('support form: Unicode limits and controls are validated; preview renders markup as text', async t => {
  const f = await supportPage(t);
  for (const message of ['court', ' '.repeat(20), 'a'.repeat(4001), 'private\u0085value']) {
    await f.page.locator('#support-message').fill(message); await f.page.getByRole('button', { name: 'Voir l’aperçu', exact: true }).click(); await f.page.getByRole('alert').waitFor();
    assert.equal(await f.page.locator('#support-preview').count(), 0);
  }
  await supportPreview(f.page, { message: '🏃'.repeat(4000) }); assert.equal(f.calls.length, 0);
  await f.page.getByRole('button', { name: 'Modifier', exact: true }).click(); await supportPreview(f.page, { message: '<img src=x onerror="window.privateLeak=true"> demande volontaire' });
  assert.equal(await f.page.locator('#support-preview img').count(), 0); assert.equal(await f.page.evaluate(() => window.privateLeak), undefined); assert.deepEqual(f.errors, []);
});
test('support form: uncertain receipt warns on leaving and BFCache does not restore private content', async t => {
  const f = await supportPage(t); f.response = { abort: true }; await supportPreview(f.page); await f.page.getByRole('button', { name: 'Confirmer l’envoi', exact: true }).click();
  await f.page.getByRole('alert').filter({ hasText: 'Impossible de confirmer' }).waitFor();
  assert.equal(await f.page.evaluate(() => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; }), true);
  await f.page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })));
  assert.doesNotMatch(await f.page.locator('#help-form').innerText(), /Une demande volontaire|support-fixture@example/);
  await f.page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))); await f.page.locator('#support-message').waitFor();
  assert.equal(await f.page.locator('#support-message').inputValue(), ''); assert.equal(f.calls.length, 1); assert.deepEqual(f.errors, []);
});
test('support form: controls work by keyboard with focus returned from preview and stable layout', async t => {
  const f = await supportPage(t); await f.page.locator('#support-message').fill(SUPPORT_MESSAGE);
  await f.page.getByRole('button', { name: 'Voir l’aperçu', exact: true }).focus(); await f.page.keyboard.press('Enter');
  await f.page.getByRole('heading', { name: 'Aperçu de ta demande', exact: true }).waitFor();
  assert.equal(await f.page.locator('#support-preview h3').evaluate(el => el === document.activeElement), true);
  await f.page.getByRole('button', { name: 'Modifier', exact: true }).focus(); await f.page.keyboard.press('Enter');
  assert.equal(await f.page.locator('#support-message').evaluate(el => el === document.activeElement), true); assert.deepEqual(f.errors, []);
});
test('support form: HTTP deadline is uncertain and keeps the key for a later explicit retry', async t => {
  const f = await supportPage(t, { hold: true }); await supportPreview(f.page);
  await f.page.evaluate(() => { const timer = window.setTimeout; window.setTimeout = (fn, ms, ...args) => timer(fn, ms === 45000 ? 50 : ms, ...args); });
  await f.page.getByRole('button', { name: 'Confirmer l’envoi', exact: true }).click(); await supportWaitCall(f);
  await f.page.getByRole('alert').filter({ hasText: 'Impossible de confirmer' }).waitFor();
  assert.equal(await f.page.locator('#support-message').isDisabled(), true); assert.equal(f.calls.length, 1); f.releases[0](f.response); assert.deepEqual(f.errors, []);
});
test('support form: a silent session switch is detected before POST and before receipt rendering', async t => {
  const f = await supportPage(t, { hold: true }); await supportPreview(f.page); await f.page.getByRole('button', { name: 'Confirmer l’envoi', exact: true }).click(); await supportWaitCall(f);
  await f.page.evaluate(id => { window.supportSession.user = { ...window.supportSession.user, id }; window.supportVerified = window.supportSession.user; }, SUPPORT_OTHER);
  f.releases[0](f.response); await f.page.locator('#support-message').waitFor();
  assert.equal(await f.page.locator('#support-reference').count(), 0); assert.equal(await f.page.locator('#support-message').inputValue(), ''); assert.deepEqual(f.errors, []);
});
test('support form: the real local Supabase SDK reads shared session storage and verifies Auth over HTTP', async t => {
  const f = await newPage(), { page, context } = f; t.after(() => context.close());
  const now = Math.floor(Date.now() / 1000), account = { id: SUPPORT_USER, email: 'sdk-support@example.test', email_confirmed_at: '2026-10-12T05:00:00Z', is_anonymous: false, app_metadata: {}, user_metadata: {}, aud: 'authenticated' };
  const token = [Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url'), Buffer.from(JSON.stringify({ sub: SUPPORT_USER, aud: 'authenticated', role: 'authenticated', iat: now, exp: now + 3600 })).toString('base64url'), 'synthetic-signature'].join('.');
  const authCalls = [], apiCalls = [];
  await page.route('**/service*', r => r.fulfill({ contentType: 'text/html', body: readFileSync(ROOT + '/dist/service.html', 'utf8').replace('data-support-enabled="false"', 'data-support-enabled="true"') }));
  await page.route('https://oubmftfufwwzwpgvrcag.supabase.co/auth/v1/user', r => { authCalls.push(r.request().headers().authorization); return r.fulfill({ contentType: 'application/json', body: JSON.stringify(account) }); });
  await page.route('**/functions/assistance', r => { apiCalls.push({ body: r.request().postDataJSON(), token: r.request().headers().authorization }); return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ accepted: true, reference: SUPPORT_REFERENCE, notification: 'sent' }) }); });
  await page.addInitScript(({ account, token, expires }) => localStorage.setItem('titan_supabase_auth_v1', JSON.stringify({ access_token: token, refresh_token: 'synthetic-refresh-token', token_type: 'bearer', expires_in: 3600, expires_at: expires, user: account })), { account, token, expires: now + 3600 });
  await page.goto(BASE + '/service', { waitUntil: 'load' }); assert.equal(await page.locator('#help-form').count(), 1);
  assert.deepEqual(authCalls, [], 'nothing leaves before the person opens the form'); await page.locator('[data-ecrire]').click();
  await page.locator('#support-message').waitFor({ timeout: 5000 }); await supportPreview(page); await page.getByRole('button', { name: 'Confirmer l’envoi', exact: true }).click();
  await page.getByRole('heading', { name: 'Demande reçue', exact: true }).waitFor();
  assert.ok(authCalls.length >= 2); assert.ok(authCalls.every(value => value === `Bearer ${token}`)); assert.equal(apiCalls.length, 1); assert.equal(apiCalls[0].token, `Bearer ${token}`);
  assert.equal(await page.locator('script[src*="supabase-2.111.0"]').count(), 1); assert.equal(await page.locator('script[src*="config.js"]').count(), 1); assert.deepEqual(f.errors, []);
});
test('support form: an old HTTP timeout cannot abort a new account request during late Auth completion', async t => {
  const f = await supportPage(t, { hold: true }); await supportPreview(f.page);
  await f.page.evaluate(() => { window.supportTimers = []; const timer = window.setTimeout; window.setTimeout = (fn, ms, ...args) => { if (ms === 45000) { window.supportTimers.push(fn); return timer(() => {}, 90000); } return timer(fn, ms, ...args); }; });
  await f.page.getByRole('button', { name: 'Confirmer l’envoi', exact: true }).click(); await supportWaitCall(f);
  await f.page.evaluate(() => { window.supportAuthHold = ['getSession']; }); f.releases[0](f.response);
  await f.page.waitForFunction(() => typeof window.supportAuthCalls.at(-1)?.release === 'function');
  await f.page.evaluate(() => { window.supportOldAuthRelease = window.supportAuthCalls.at(-1).release; });
  await supportSwitch(f.page); await f.page.locator('#support-message').waitFor(); await supportPreview(f.page);
  await f.page.getByRole('button', { name: 'Confirmer l’envoi', exact: true }).click(); await supportWaitCall(f, 2);
  await f.page.evaluate(() => { window.supportTimers[0](); }); await f.page.evaluate(() => new Promise(requestAnimationFrame));
  assert.equal(await f.page.locator('#help-form').getAttribute('data-support-state'), 'sending');
  await f.page.evaluate(() => window.supportOldAuthRelease()); assert.equal(await f.page.locator('#support-form').getAttribute('aria-busy'), 'true');
  f.releases[1](f.response); await f.page.getByRole('heading', { name: 'Demande reçue', exact: true }).waitFor(); assert.deepEqual(f.errors, []);
});
test('support form: Auth deadline before HTTP keeps a modifiable draft and never posts', async t => {
  const f = await supportPage(t); await supportPreview(f.page);
  await f.page.evaluate(() => { window.supportAuthHold = ['getUser']; const timer = window.setTimeout; window.setTimeout = (fn, ms, ...args) => timer(fn, ms === 8000 ? 30 : ms, ...args); });
  await f.page.getByRole('button', { name: 'Confirmer l’envoi', exact: true }).click(); await f.page.getByRole('alert').filter({ hasText: 'Impossible de vérifier' }).waitFor();
  assert.equal(f.calls.length, 0); await f.page.getByRole('button', { name: 'Modifier', exact: true }).click(); assert.equal(await f.page.locator('#support-message').inputValue(), SUPPORT_MESSAGE);
  assert.deepEqual(f.errors, []);
});
for (const status of [400, 401, 403, 429]) test(`support form: historical uncertainty keeps its UUID after retry rejection ${status}`, async t => {
  const f = await supportPage(t); f.response = { abort: true }; await supportPreview(f.page);
  await f.page.getByRole('button', { name: 'Confirmer l’envoi', exact: true }).click();
  await f.page.getByRole('alert').filter({ hasText: 'Impossible de confirmer' }).waitFor();
  f.response = { status, body: { error: 'rejected' } };
  await f.page.getByRole('button', { name: 'Réessayer cette demande', exact: true }).click(); await supportWaitCall(f, 2);
  await f.page.waitForFunction(() => document.querySelector('#help-form').dataset.supportState !== 'sending');
  assert.equal(await f.page.locator('#help-form').getAttribute('data-support-state'), 'uncertain');
  assert.equal(await f.page.getByRole('button', { name: 'Modifier', exact: true }).isVisible(), false);
  assert.equal(await f.page.locator('#support-message').isDisabled(), true);
  f.response = { status: 200, body: { accepted: true, reference: SUPPORT_REFERENCE, notification: 'sent' } };
  await f.page.getByRole('button', { name: 'Réessayer cette demande', exact: true }).click();
  await f.page.getByRole('heading', { name: 'Demande reçue', exact: true }).waitFor();
  assert.equal(f.calls.length, 3); assert.deepEqual(f.calls[1].body, f.calls[0].body); assert.deepEqual(f.calls[2].body, f.calls[0].body); assert.deepEqual(f.errors, []);
});

// Assistance navigation labels: keep the shared route and contextual hints.
test("assistance labels: sidebar and Plus expose Assistance and keep navigation context", async t => {
  for (const width of [360, 1280]) {
    const { page, context, errors } = await newPage(width); t.after(() => context.close());
    await page.goto(BASE + "/aujourdhui", { waitUntil: "load" });
    const rail = page.locator('.asc-rail');
    // F39: the wide column and the narrow one each hold their links; one of the two is drawn. The settings close the last group of the wide one.
    assert.deepEqual(await rail.locator('a[aria-current="page"]').evaluateAll(links => [...new Set(links.map(link => link.getAttribute('href')))]), ['/aujourdhui']);
    if (width === 1280) assert.equal(await rail.locator('a[aria-current="page"]').filter({ visible: true }).count(), 1);
    assert.deepEqual(await rail.locator('.coq-groupes a[href="/reglages"], .asc-rail-foot').evaluateAll(links => links.map(link => [link.textContent.trim(), link.getAttribute('href')])), [
      ['Réglages', '/reglages'], ['Découverte', '/profile'],
    ]);
    if (width === 1280) {
      await rail.locator('a[href="/reglages"]').filter({ visible: true }).focus(); await page.keyboard.press('Enter');
    } else {
      // L1: Réglages is behind the portrait, in the Profil's own bar.
      assert.equal(await page.locator('.asc-tabbar a[href="/social"]').isVisible(), true);
      await page.locator('.asc-topbar .coq-portrait').focus(); await page.keyboard.press('Enter');
      await page.waitForURL(BASE + '/profile');
      await page.locator('.asc-topbar .coq-roue').focus(); await page.keyboard.press('Enter');
    }
    await page.waitForURL(BASE + '/reglages');
    const aide = page.getByRole('link', { name: 'Aide', exact: true });
    await aide.focus(); await page.keyboard.press('Enter');
    await page.waitForURL(BASE + '/service');
    assert.equal(new URL(page.url()).pathname, '/service');
    assert.equal(await page.getByRole('heading', { name: 'Aide', exact: true, level: 1 }).count(), 1);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.deepEqual(errors, []);
  }
});

test("assistance labels: public footers and authentication links share the destination name", async t => {
  const paths = readdirSync(ROOT).filter(name => {
    if (!name.endsWith('.html') || name === 'dynamic-page.html') return false;
    const source = readFileSync(ROOT + '/' + name, 'utf8');
    return /<a\b[^>]*href="\/service"/.test(source.match(/<footer\b[^>]*>[\s\S]*?<\/footer>/)?.[0] ?? '');
  });
  assert.ok(paths.includes('index.html'));
  const { page, context, errors } = await newPage(360); t.after(() => context.close());
  for (const filename of paths) {
    await page.goto(BASE + '/' + filename.replace(/\.html$/, ''), { waitUntil: 'load' });
    const links = page.locator('footer a[href="/service"]');
    assert.ok(await links.count() > 0, filename);
    for (const link of await links.all()) assert.equal((await link.textContent()).trim(), 'Aide', filename);
  }
  for (const width of [360, 1280]) {
    await page.setViewportSize({ width, height: width === 360 ? 844 : 900 });
    for (const path of ['/login', '/update-password', '/']) {
      await page.goto(BASE + path, { waitUntil: 'load' });
      const navigation = page.locator(path === '/' ? '.pub-footer' : '.auth-legal');
      const link = navigation.getByRole('link', { name: 'Aide', exact: true });
      assert.equal(await link.getAttribute('href'), '/service');
      await link.focus(); await page.keyboard.press('Enter');
      await page.waitForURL(BASE + '/service');
      assert.equal(new URL(page.url()).pathname, '/service');
      assert.equal(await page.getByRole('heading', { name: 'Aide', exact: true }).count(), 1);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    }
  }
  assert.deepEqual(errors, []);
});

test("assistance labels: every shell consumer bypasses the previous cached label on first visit", async t => {
  const context = await browser.newContext({ viewport: { width: 360, height: 844 }, serviceWorkers: 'allow' });
  t.after(() => context.close());
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort('internetdisconnected'));
  const page = await context.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(BASE + '/aujourdhui', { waitUntil: 'load' });
  await page.evaluate(() => localStorage.setItem('titan_sw_dev', '1'));
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  const shell = await (await fetch(BASE + '/js/app/shell.js')).text();
  await page.evaluate(async shell => {
    const cache = await caches.open('titan-os-v300-ascension');
    const stale = shell.replaceAll('Assistance', 'Aide') + '\nwindow.titanPreviousAssistanceShell = true;';
    for (const version of ['300.0', '300.2', '300.3', '300.10']) await cache.put('/js/app/shell.js?v=' + version, new Response(stale, { headers: { 'content-type': 'text/javascript' } }));
  }, shell);
  const consumers = readdirSync(ROOT).filter(name => name.endsWith('.html') && /src="\/js\/app\/shell\.js\?/.test(readFileSync(ROOT + '/' + name, 'utf8')));
  assert.equal(consumers.length, 20, 'all current shell consumers are exercised (V1.7.7: sortie; HD3 L1: reglages, notifications; HD3 L3: carriere removed; HD3 L10: fonctions removed)');
  for (const filename of consumers) {
    const path = '/' + filename.replace(/\.html$/, '') + (filename === 'onboarding.html' ? '?again=1' : '');
    await page.goto(BASE + path, { waitUntil: 'load' });
    assert.equal(await page.evaluate(() => Boolean(window.titanPreviousAssistanceShell)), false, filename + ': first visit loads the current Assistance shell');
    if (await page.locator('.asc-rail').count()) assert.equal(await page.locator('.asc-rail').getByRole('link', { name: 'Réglages', exact: true, includeHidden: true }).count(), 1, filename);
  }
  assert.deepEqual(errors, []);
});

test("assistance: from the Profil, the help is two visible presses away on mobile and desktop", async t => {
  for (const width of [360, 1440]) {
    const { page, context, errors } = await newPage(width); t.after(() => context.close());
    await page.goto(BASE + "/profile", { waitUntil: "load" });
    // L1: the wheel of the Profil on a phone, « Réglages » in the column on a computer.
    await page.locator('a[href="/reglages"]').filter({ visible: true }).first().click();
    await page.waitForURL(BASE + "/reglages");
    const link = page.getByRole("link", { name: "Aide", exact: true });
    assert.equal(await link.count(), 1);
    assert.equal(await link.isVisible(), true);
    if (width === 1440) { const box = await link.boundingBox(); assert.ok(box.y >= 0 && box.y + box.height <= page.viewportSize().height, "in the first view"); }
    // V2.0 (A2): the URL changes before the next page is parsed; read its heading once it has loaded (flaky on main as well).
    await Promise.all([page.waitForURL(u => new URL(u).pathname === "/service", { waitUntil: "load" }), link.click()]);
    assert.equal(await page.getByRole("heading", { name: "Aide", exact: true }).count(), 1);
    assert.deepEqual(errors, []);
  }
});

test("assistance: the actions of the old categories are still offered, inside the answers", async t => {
  const { page, context, errors } = await newPage(360); t.after(() => context.close());
  await page.goto(BASE + "/service", { waitUntil: "load" });
  for (const [ancre, actions] of [["help-bug", ["/journal"]], ["help-compte", ["/login"]], ["help-titanplus", ["/legal_cgu", "/titan-plus", "/reglages#compte"]], ["help-donnees", ["/reglages#donnees", "/legal_privacy"]], ["help-communaute", ["/social"]]]) {
    await page.locator(`#${ancre} summary`).click();
    for (const action of actions) { const a = page.locator(`#${ancre} a[href="${action}"]`); assert.equal(await a.isVisible(), true, action); if (action !== "/legal_cgu") assert.ok((await a.boundingBox()).height >= 44, action); }
  }
  assert.equal(await page.locator('[data-questions] a[href="/debuter-titan"]').count(), 1);
  assert.deepEqual(errors, []);
});

test("assistance: all nine existing FAQ answers remain accessible and match structured data", async t => {
  const { page, context, errors } = await newPage(); t.after(() => context.close());
  await page.goto(BASE + "/service", { waitUntil: "load" });
  const faq = await page.evaluate(() => JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent)["@graph"].find(x => x["@type"] === "FAQPage").mainEntity);
  assert.equal(faq.length, 9);
  for (const { name, acceptedAnswer } of faq) {
    const summary = page.locator('.pub-faq summary').filter({ hasText: name });
    assert.equal(await summary.count(), 1);
    await summary.click();
    const detail = summary.locator('..');
    assert.equal(await detail.getAttribute('open'), "");
    assert.equal(lu(await detail.locator('p').first().textContent()), lu(acceptedAnswer.text));
  }
  assert.deepEqual(errors, []);
});

test("assistance: email preparation includes only the category and never private app or URL data", async t => {
  const { page, context, errors } = await newPage(); t.after(() => context.close());
  await page.goto(BASE + "/profile", { waitUntil: "load" });
  await page.evaluate(() => {
    localStorage.setItem('assistance-private-fixture', 'PRIVATE_ASSISTANCE_MARKER');
    sessionStorage.setItem('assistance-token-fixture', 'PRIVATE_ASSISTANCE_MARKER');
    window.state.user.name = 'PRIVATE_ASSISTANCE_MARKER';
  });
  await page.goto(BASE + "/service?token=PRIVATE_ASSISTANCE_MARKER&email=PRIVATE_ASSISTANCE_MARKER", { waitUntil: "load" });
  const links = [];
  for (const id of [null, 'help-bug', 'help-compte', 'help-titanplus', 'help-donnees', 'help-communaute', 'calcul-xp']) {
    const avant = await page.locator('[data-ecrire]').getAttribute('href');
    if (id) { await page.locator(`#${id} summary`).click(); await page.waitForFunction(a => document.querySelector('[data-ecrire]').getAttribute('href') !== a, avant); }
    links.push(await page.locator('[data-ecrire]').getAttribute('href'));
  }
  assert.equal(new Set(links).size, 7, 'the subject follows the last question read');
  for (const href of links) {
    const url = new URL(href);
    assert.equal(url.pathname, 'titanteam.app@gmail.com');
    assert.deepEqual([...url.searchParams.keys()], ['subject']);
    assert.match(url.searchParams.get('subject'), /^TITAN — Assistance(?: — .+)?$/);
    assert.equal(href.includes('PRIVATE_ASSISTANCE_MARKER'), false);
  }
  assert.equal(await page.locator('main').innerText().then(text => text.includes('PRIVATE_ASSISTANCE_MARKER')), false);
  assert.equal(await page.locator('form').count(), 0, "email fallback does not pretend to submit a ticket");
  assert.deepEqual(errors, []);
});

test("assistance: a refund request is explicit and email delivery is never claimed", async t => {
  const { page, context, errors } = await newPage(); t.after(() => context.close());
  await page.goto(BASE + "/service", { waitUntil: "load" });
  const topic = page.locator('#help-titanplus');
  await topic.locator('summary').click();
  // A refund is never promised: Google Play's procedure first, then each request is examined.
  assert.match(lu(await topic.innerText()), /Un remboursement n’est pas automatique/);
  assert.match(lu(await topic.innerText()), /procédure de Google Play/);
  assert.match(await page.locator('.aide-contact').innerText(), /Ta messagerie s’ouvre/);
  assert.match(await page.locator('.aide-contact').innerText(), /Rien n’est envoyé/);
  assert.equal(await page.getByText('titanteam.app@gmail.com', { exact: true }).count(), 1, "address can be copied when no mail app opens");
  assert.deepEqual(errors, []);
});

test("assistance: the page reads without JavaScript, questions included, and shows no search that cannot work", async t => {
  const context = await browser.newContext({ viewport: { width: 360, height: 844 }, javaScriptEnabled: false });
  t.after(() => context.close());
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort("internetdisconnected"));
  const page = await context.newPage();
  await page.goto(BASE + "/service", { waitUntil: "load" });
  const summary = page.locator('#help-compte summary');
  await summary.focus(); await page.keyboard.press('Space');
  assert.equal(await page.locator('#help-compte').getAttribute('open'), "");
  assert.equal(await page.getByText('t’envoie un lien de réinitialisation').isVisible(), true);
  await page.keyboard.press('Space');
  assert.equal(await page.locator('#help-compte').getAttribute('open'), null);
  assert.equal(await page.locator('.aide-recherche').isVisible(), false);
  assert.equal(await page.getByRole('link', { name: 'Nous écrire', exact: true }).getAttribute('href'), 'mailto:titanteam.app@gmail.com?subject=TITAN%20%E2%80%94%20Assistance');
});

test("assistance: installed PWA can reach help offline before its first visit", async t => {
  const origin = `http://127.0.0.1:${await freePort()}`;
  const own = spawn(process.execPath, ['tools/serve-public.mjs', new URL(origin).port], { cwd: ROOT, stdio: 'ignore' });
  t.after(() => own.kill());
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(origin + '/')).ok) break; } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  const context = await browser.newContext({ viewport: { width: 360, height: 844 }, serviceWorkers: 'allow' });
  t.after(() => context.close());
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort('internetdisconnected'));
  const page = await context.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(origin + '/aujourdhui', { waitUntil: 'load' });
  await page.evaluate(() => localStorage.setItem('titan_sw_dev', '1'));
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  assert.equal(await page.evaluate(async () => Boolean(await caches.match('/service'))), true, 'help is precached before any visit');
  // Offline emulation alone can leave the service worker's requests connected.
  // Stop only this test's server to exercise the real worker fallback and caches.
  const stopped = new Promise(resolve => own.once('exit', resolve));
  own.kill(); await stopped;
  await context.setOffline(true);
  await page.goto(origin + '/uncached-assistance-fixture', { waitUntil: 'load' });
  assert.equal(await page.getByRole('heading', { name: 'Pas de réseau', exact: true }).count(), 1);
  await page.getByRole('main').getByRole('link', { name: 'Aide', exact: true }).click();
  // La page est lue depuis la copie gardée : on compte ses questions quand elle est arrivée en entier.
  await page.waitForLoadState('load');
  assert.equal(new URL(page.url()).pathname, '/service');
  assert.equal(await page.locator('[data-questions] > details').count(), 10);
  // Offline help uses an open list. Check the actual theme and typography, not an old card fill.
  assert.equal(await page.locator('body').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(9, 12, 16)');
  assert.match(await page.locator('[data-questions] summary').first().evaluate(el => getComputedStyle(el).fontFamily), /Archivo/);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  await page.getByRole('searchbox').fill('attente');
  await page.locator('#help-bug summary').click();
  assert.equal(await page.getByText('partira toute seule quand le réseau reviendra').isVisible(), true);
  assert.deepEqual(errors, []);
});

