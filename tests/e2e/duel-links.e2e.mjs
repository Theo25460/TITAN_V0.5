// Les liens d'un défi (V11-66 : COM-C1, COM-E2, COM-16, COM-17) : la page /defi, qui n'accepte rien toute seule et ne nomme personne, et ce
// que l'auteur du défi voit dans la Communauté : ses liens, à retirer, et le résultat figé. Drapeau screens.duels. Réseau coupé.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { chromium, devices } from "playwright";
import { HORS_LIGNE } from "../../tools/lib/hors-ligne.mjs";
import { demarrer, envoye, etat, fautes, fermerTout, feuille, nombre, plat, servi } from "./_communaute.mjs";
demarrer();
let navigateur;
before(async () => { navigateur = await chromium.launch({ args: HORS_LIGNE }); });
after(async () => { await navigateur?.close(); });
const JETON = "a".repeat(64), COMPTE = "00000000-0000-4000-8000-000000000a66", dans = (n) => new Date(Date.now() + n * 86400000).toISOString();
const APERCU = { valid: true, title: "Course du week-end <b>", metric: "effort_minutes", sport: null, target: 120, endsAt: dans(7), participants: 2 };
const CORDEE = { valid: true, title: "Les crêtes de l’Aube", metric: "pitches", sport: null, target: 10, endsAt: dans(10), kind: "cordee", route: "aube", pace: "reguliere", participants: 3 };
// Le client simulé est posé avant toute page ; config.js ne peut pas le remplacer.
function poser({ apercu, accepte }) {
  const client = {
    auth: { getSession: async () => ({ data: { session: null }, error: null }), getUser: async () => ({ data: { user: null }, error: null }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }), signOut: async () => ({ error: null }) },
    from: () => { throw new Error("aucune table ne se lit en direct"); },
    rpc: (nom, a = {}) => {
      window.noter?.(JSON.stringify([nom, a]));
      const r = nom === "titan_challenge_link_preview_v1" ? (apercu === "panne" && !window.repare ? { data: null, error: { message: "panne" } } : { data: apercu === "panne" ? window.repare : apercu, error: null })
        : nom === "titan_challenge_link_accept_v1" ? (accepte === "ok" ? { data: { challenge: "c1" }, error: null } : { data: null, error: { code: "22023", message: accepte } }) : { data: null, error: { code: "PGRST202", message: "Could not find" } };
      const p = Promise.resolve(r); p.setHeader = () => p; return p;
    },
  };
  Object.defineProperty(window, "waitForTitanSupabase", { configurable: true, get: () => async () => client, set() {} });
  Object.defineProperty(window, "titanClient", { configurable: true, get: () => client, set() {} });
}
async function arrivee({ jeton = JETON, apercu = APERCU, accepte = "ok", appareil = { viewport: { width: 390, height: 844 } } } = {}) {
  const context = await navigateur.newContext({ ...appareil, timezoneId: "Europe/Paris", locale: "fr-FR", serviceWorkers: "block", reducedMotion: "reduce" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort("internetdisconnected"));
  const page = await context.newPage(), erreurs = [], vus = [];
  page.on("pageerror", (e) => erreurs.push(e.message));
  await page.exposeFunction("noter", (l) => { vus.push(JSON.parse(l)); });
  await page.addInitScript(poser, { apercu, accepte });
  await page.goto(`${etat.base}/defi${jeton === null ? "" : `?t=${jeton}`}`);
  return { page, context, erreurs, vus };
}
const connecter = (page) => page.evaluate((id) => { window.state.user.id = id; window.dispatchEvent(new CustomEvent("titan:account-changed")); }, COMPTE);
const appels = (vus) => vus.map(([n]) => n).filter((n) => n.startsWith("titan_challenge"));

test("arrivée par un lien : les règles et aucun nom ; se connecter ou créer un compte ramène ici ; ouvrir n'accepte rien", async () => {
  const { page, context, erreurs, vus } = await arrivee();
  try {
    await page.locator("[data-defi-card]").waitFor();
    const texte = plat(await page.locator("[data-defi-card]").innerText());
    assert.match(texte, /Course du week-end <b>/, "un titre est du texte, pas du code");
    assert.match(texte, /2 h/); assert.match(texte, /Les participants verront ton nom et ta progression/, "ce que les autres verront est dit avant");
    assert.deepEqual(appels(vus), ["titan_challenge_link_preview_v1"], "seul l'aperçu est lu");
    assert.equal(await page.locator("[data-defi-join]").count(), 0, "pas de bouton pour rejoindre sans compte");
    const suite = encodeURIComponent(`/defi?t=${JETON}`);
    assert.equal(await page.locator("[data-defi-login]").getAttribute("href"), `/login?next=${suite}`);
    assert.equal(await page.locator("[data-defi-signup]").getAttribute("href"), `/login?mode=signup&next=${suite}`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.deepEqual(await fautes(page), []); assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("COM-16 : avec un compte on rejoint d'un toucher ; tout lien qui ne sert plus dit la même phrase et mène à TITAN", async () => {
  const { page, context, vus } = await arrivee();
  try {
    await page.locator("[data-defi-card]").waitFor(); await connecter(page);
    await page.locator("[data-defi-join]").waitFor();
    assert.equal(vus.some(([n]) => n === "titan_challenge_link_accept_v1"), false, "rien n'est accepté en ouvrant");
    await page.locator("[data-defi-join]").click();
    await page.waitForURL(/\/social\?vue=defis$/);
    assert.deepEqual(vus.find(([n]) => n === "titan_challenge_link_accept_v1")[1], { p_token: JETON });
  } finally { await context.close(); }
  for (const cas of [{ jeton: "pasunjeton" }, { jeton: null }, { apercu: { valid: false } }, { apercu: null }]) {
    const mort = await arrivee(cas);
    try {
      await mort.page.locator("[data-defi-invalid]").waitFor();
      assert.equal(plat(await mort.page.locator("[data-defi-invalid]").innerText()), "Ce défi est terminé. Ou son lien a déjà servi. Découvrir TITAN", JSON.stringify(cas));
      assert.equal(await mort.page.getByRole("link", { name: "Découvrir TITAN", exact: true }).getAttribute("href"), "/");
    } finally { await mort.context.close(); }
  }
  const servi_ = await arrivee({ accepte: "LINK_INVALID" });
  try {
    await servi_.page.locator("[data-defi-card]").waitFor(); await connecter(servi_.page);
    await servi_.page.locator("[data-defi-join]").click();
    await servi_.page.locator("[data-defi-invalid]").waitFor();
  } finally { await servi_.context.close(); }
});

test("COM-17, statu quo : la page ne nomme personne ; une lecture ratée n'est pas un défi terminé et se réessaie", async () => {
  const { page, context } = await arrivee({ apercu: "panne" });
  try {
    await page.locator("[data-defi-panne]").waitFor();
    assert.equal(await page.locator("[data-defi-invalid]").count(), 0);
    // Même si le serveur envoyait un prénom, la page ne le montrerait pas : la règle est « preview never returns a name ».
    await page.evaluate((a) => { window.repare = a; }, { ...APERCU, inviter: "Prénom Secret", name: "Prénom Secret" });
    await page.locator("[data-bandeau-action]").click();
    await page.locator("[data-defi-card]").waitFor();
    assert.doesNotMatch(await page.locator("body").innerText(), /Secret/);
  } finally { await context.close(); }
});

for (const [ou, appareil] of [["un ordinateur", { viewport: { width: 1280, height: 900 } }], ["Android (Chrome, Pixel 7)", devices["Pixel 7"]]]) {
  test(`l'invitation à une cordée s'ouvre sur ${ou}, ne nomme personne et n'encorde que d'un toucher`, async () => {
    const { page, context, erreurs, vus } = await arrivee({ apercu: CORDEE, appareil });
    try {
      const carte = page.locator("[data-defi-cordee]");
      await carte.waitFor();
      if (appareil.userAgent) assert.match(await page.evaluate(() => navigator.userAgent), /Android/);
      const texte = plat(await carte.innerText());
      assert.match(texte, /Les crêtes de l’Aube/); assert.match(texte, /10 longueurs/); assert.match(texte, /allure régulière/); assert.match(texte, /La première lumière ne franchit les crêtes/); assert.match(texte, /3 personnes/);
      assert.equal(await page.locator("[data-defi-signup]").getAttribute("href"), `/login?mode=signup&next=${encodeURIComponent(`/defi?t=${JETON}`)}`);
      assert.deepEqual(appels(vus), ["titan_challenge_link_preview_v1"]);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  });
}

const LIENS = { mine: [{ id: "c1", title: "Course du week-end", endsAt: dans(7), links: [{ id: "l1", expiresAt: dans(5), used: false }] }], ended: [{ id: "c0", title: "Défi d’octobre", endedAt: dans(-3) }] };
const serveur = ({ liens }) => {
  window.liens = liens;
  window.reponses = {
    titan_challenge_links_v1: () => structuredClone(window.liens),
    titan_challenge_link_create_v1: () => { window.liens.mine[0].links.push({ id: "l2", expiresAt: new Date(Date.now() + 5e8).toISOString(), used: false }); return { id: "l2", token: "b".repeat(64) }; },
    titan_challenge_link_revoke_v1: ({ p_invite }) => { window.liens.mine[0].links = window.liens.mine[0].links.filter((l) => l.id !== p_invite); return true; },
    titan_challenge_result_v1: () => ({ title: "Défi d’octobre", metric: "effort_minutes", target: 60, results: [{ name: "Alba", progress: 75, reached: true, me: true }, { name: "Basile", progress: 20, reached: false, me: false }] }),
  };
};
const mien = (d) => { const o = d.rpc.titan_social_overview, moi = o.me.id; o.challenges = [{ ...o.challenges.find((c) => c.status === "active"), id: "c1", title: "Course du week-end", mine: true, my_status: "joined", ends_at: dans(7), members: [{ id: moi, name: "Camille", status: "joined", progress: 40, me: true }] }, { ...o.challenges[0], id: "c0", title: "Défi d’octobre", status: "ended", mine: true, my_status: "joined", ends_at: dans(-3), members: [{ id: moi, name: "Camille", status: "joined", progress: 75, me: true }] }]; };
const defis = (plus = {}) => servi("/social?vue=defis", { serveur, donnees: { liens: LIENS }, changer: mien, ...plus });

test("dans la Communauté : un lien se montre une fois, se retire ; le résultat figé se lit et se partage sans nom", async () => {
  const { page, context, erreurs } = await defis();
  try {
    assert.equal(await nombre(page, "titan_challenge_link"), 0, "les liens ne se lisent pas avant d'ouvrir un défi");
    await page.locator('[data-geste="defi"][data-id="c1"]').click();
    await page.locator('[data-lien="l1"]').waitFor();
    assert.match(plat(await page.locator('[data-lien="l1"]').innerText()), /jusqu’au|expire/i);
    await page.locator('[data-geste="lien-creer"]').click();
    const url = page.locator("[data-lien-url]");
    await url.waitFor();
    assert.equal(await url.inputValue(), `${etat.base}/defi?t=${"b".repeat(64)}`);
    assert.match(plat(await page.locator("[data-lien-frais]").innerText()), /une seule fois|qu’une fois|plus/i);
    await page.locator('[data-lien="l2"]').waitFor();
    assert.deepEqual(await fautes(page), []);
    await page.locator('[data-lien="l1"] [data-geste="lien-retirer"]').click();
    assert.deepEqual(await envoye(page, "titan_challenge_link_revoke_v1"), { p_invite: "l1" });
    await page.locator('[data-lien="l1"]').waitFor({ state: "detached" });
    await fermerTout(page);
    // Le résultat.
    await page.locator('[data-geste="termines"]').click();
    await feuille(page).locator('[data-geste="defi"][data-id="c0"], [data-geste="defi-resultat"][data-id="c0"]').click();
    const res = page.locator("dialog[open]").last();
    await res.getByText("Basile", { exact: false }).waitFor();
    assert.match(plat(await res.innerText()), /Toi.*1 h 15.*Basile.*20 min/);
    await res.locator('[data-geste="resultat-partager"]').click();
    await page.waitForFunction(() => document.querySelector(".cd-preview img")?.getAttribute("src")?.startsWith("data:image/png"));
    for (const c of ["[data-name]", "[data-qr]"]) { const l = page.locator(`dialog[open] ${c}`); if (await l.count()) assert.equal(await l.isChecked(), false, c); }
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("liens fermés par le drapeau, ou absents du serveur : le défi reste entier, sans lien", async () => {
  for (const plus of [{ drapeaux: { "screens.duels": false } }, { serveur: () => { const manque = () => { throw Object.assign(new Error("Could not find the function"), { code: "PGRST202" }); }; window.reponses = { titan_challenge_links_v1: manque }; } }]) {
    const { page, context } = await defis(plus);
    try {
      const defi = page.locator('[data-geste="defi"][data-id="c1"]');
      await defi.click();
      await feuille(page).waitFor(); await page.waitForTimeout(250);
      assert.equal(await page.locator("[data-liens]").count(), 0);
      assert.equal(await nombre(page, "titan_challenge_link_create"), 0);
      if (plus.drapeaux) assert.equal(await nombre(page, "titan_challenge_links"), 0, "drapeau fermé : aucun appel");
    } finally { await context.close(); }
  }
});
