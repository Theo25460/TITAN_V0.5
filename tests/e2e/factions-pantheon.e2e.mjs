// V11-50/64 → L5 : la faction et les Distinctions (l'ancien Panthéon) dans le Carnet. Serveur simulé, aucune requête vers un vrai compte.
import assert from "node:assert/strict";
import { test } from "node:test";
import { axe, demarrer, feuille, ouvrir, plat, posee, refermee } from "./_aventure.mjs";
demarrer();
const evil = '<img src=x onerror="window.pwned=1">';
const FACTIONS = {
  mine: "sentier", joinedAt: "2026-10-01T10:00:00Z", canChangeAt: null,
  factions: [
    { key: "aube", name: "Les Veilleurs de l’Aube", motto: "Tenir la lumière.", emblem: "sunrise", members: null, minutes: null },
    { key: "forge", name: "Les Forgerons", motto: "Bâtir l’effort.", emblem: "anvil", members: 12, minutes: 3400 },
    { key: "sentier", name: "Les Arpenteurs du Sentier", motto: "Aller plus loin.", emblem: "path", members: 1, minutes: 80 },
  ],
};
const PANTHEON = { mine: false, hiddenByTeam: false, profilePublic: true, entries: [
  { name: `Alba ${evil}`, kind: "pioneer", label: "Pionnier de TITAN", at: "2026-10-20T10:00:00Z", me: false, userId: null },
  { name: "Basile", kind: "season", label: "A mené Saison d’automne jusqu’au bout", at: "2026-10-26T00:00:00Z", me: false, userId: null },
] };
/** La carte, puis le Carnet : rien n'est lu avant lui. absente : un serveur sans ces fonctions. */
async function carnet({ nom = "regulier", fermes = [], absente = false, faction = FACTIONS } = {}) {
  const f = await ouvrir(nom, "/adventure", { changer: (d) => { for (const liste of [d.flags, d.rpc.titan_feature_flags_v1.flags]) for (const k of fermes) delete liste[k]; } });
  await posee(f.page);
  await f.page.evaluate(({ factions, pantheon, absente }) => {
    window.calls = []; window.f = factions; window.p = pantheon;
    if (!window.titanClient) return;
    const avant = window.titanClient.rpc.bind(window.titanClient);
    window.titanClient.rpc = (name, args = {}) => {
      if (!/faction|pantheon/.test(name)) return avant(name, args);
      window.calls.push([name, args]);
      let out = { data: null, error: { code: "PGRST202", message: "Could not find" } };
      if (!absente) {
        if (name === "titan_faction_v1") out = { data: structuredClone(window.f), error: null };
        if (name === "titan_faction_choose_v1") {
          if (window.locked) out = { data: null, error: { code: "22023", message: "FACTION_CHANGE_LOCKED" } };
          else { window.f.mine = args.p_key; window.f.canChangeAt = "2999-01-01T00:00:00Z"; out = { data: true, error: null }; }
        }
        if (name === "titan_pantheon_v1") out = { data: structuredClone(window.p), error: null };
        if (name === "titan_pantheon_set_v1") { window.p.mine = args.p_on; out = { data: args.p_on, error: null }; }
      }
      const r = Promise.resolve(out); r.setHeader = () => r; return r;
    };
  }, { factions: structuredClone(faction), pantheon: structuredClone(PANTHEON), absente });
  await f.page.locator('[data-vers="carnet"]').click();
  await f.page.locator("[data-lignes]").waitFor();
  return f;
}
const appel = (page, nom) => page.evaluate((nom) => window.calls.filter(c => c[0] === nom).map(c => c[1]), nom);
const texte = async (l) => plat(await l.innerText());

test("faction: one's own first, then the others; counts only from five members; a change is locked and said so", async () => {
  const { page, context, erreurs } = await carnet();
  try {
    const ligne = page.locator('[data-ligne="faction"]');
    await ligne.waitFor();
    assert.match(await texte(ligne), /Faction Les Arpenteurs du Sentier/);
    await ligne.click();
    const d = feuille(page), forge = d.locator('[data-faction="forge"]');
    assert.equal(await d.locator("[data-faction]").count(), 3);
    assert.match(await texte(forge), /12 membres, 3 400 min d’effort cette semaine/);
    assert.match(await texte(d.locator('[data-faction="aube"]')), /à partir de cinq membres/);
    assert.match(await texte(d), /Personne ne voit ta part/);
    assert.equal(await d.locator("[data-faction-lock]").count(), 0, "no lock while the server gives no date");
    await d.getByRole("button", { name: "Rejoindre Les Forgerons" }).click();
    await page.waitForFunction(() => document.querySelector('dialog[open] [data-faction="forge"]')?.dataset.mine === "true");
    assert.deepEqual(await appel(page, "titan_faction_choose_v1"), [{ p_key: "forge" }]);
    assert.match(await texte(d.locator("[data-faction-lock]")), /changer à partir du/);
    assert.equal(await d.getByRole("button", { name: "Rejoindre Les Veilleurs de l’Aube" }).isDisabled(), true, "another camp cannot be taken while the lock holds");
    assert.equal(await d.getByRole("button", { name: "Quitter ma faction" }).isDisabled(), true, "nor can the faction be left");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await axe(page, "faction");
    await page.keyboard.press("Escape");
    await refermee(page);
    assert.match(await texte(ligne), /Les Forgerons/, "the row follows");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("faction: a refusal by the server is explained; leaving asks first, then the row goes away", async () => {
  const { page, context, erreurs } = await carnet();
  try {
    await page.locator('[data-ligne="faction"]').click();
    const d = page.locator('dialog[open][data-feuille="faction"]');
    await page.evaluate(() => { window.locked = true; });
    await d.getByRole("button", { name: "Rejoindre Les Veilleurs de l’Aube" }).click();
    await d.locator("[data-faction-notice]").waitFor();
    assert.match(await texte(d.locator("[data-faction-notice]")), /Tu as changé récemment/);
    assert.match(await texte(d.locator(".t-titre")), /Les Arpenteurs du Sentier/, "nothing changes on a refusal");
    await page.evaluate(() => { window.locked = false; });
    await d.getByRole("button", { name: "Quitter ma faction" }).click();
    const question = feuille(page);
    assert.match(await texte(question), /Quitter ta faction \?.*trente jours/);
    assert.equal((await appel(page, "titan_faction_choose_v1")).length, 1, "nothing sent before the answer");
    await question.getByRole("button", { name: "Quitter", exact: true }).click();
    await refermee(page);
    assert.deepEqual((await appel(page, "titan_faction_choose_v1")).at(-1), { p_key: null });
    assert.equal(await page.locator('[data-ligne="faction"]').count(), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("distinctions: names are text, most recent first, no ranking; appearing is a choice that can be withdrawn at once", async () => {
  const { page, context, erreurs } = await carnet();
  try {
    await page.locator('[data-ligne="distinctions"]').click();
    const d = feuille(page), list = d.locator("[data-pantheon-list]");
    await list.waitFor();
    assert.equal(await page.evaluate(() => window.pwned), undefined, "no markup is executed");
    assert.equal(await list.locator("img").count(), 0);
    assert.match(await texte(list), /Basile.*Alba <img/, "the most recent comes first, a name stays text");
    assert.doesNotMatch(await texte(list), /classement|rang \d|score|#\d/i, "the gallery shows no rank");
    assert.match(await texte(d), /Ton nom n’y figure pas\. Il faut un profil public/);
    await d.getByRole("button", { name: "Montrer mon nom" }).click();
    await d.getByRole("button", { name: "Retirer mon nom" }).click();
    await d.getByRole("button", { name: "Montrer mon nom" }).waitFor();
    assert.deepEqual(await appel(page, "titan_pantheon_set_v1"), [{ p_on: true }, { p_on: false }]);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await axe(page, "distinctions");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("faction and distinctions: no row when the flag is off, for a guest, without a faction, or on a server without the functions", async () => {
  for (const [options, attendues] of [[{ fermes: ["screens.factions", "screens.pantheon"] }, 0], [{ nom: null }, 0], [{ absente: true }, 0], [{ faction: { ...FACTIONS, mine: null } }, 1]]) {
    const { page, context, erreurs } = await carnet(options);
    try {
      await page.waitForTimeout(500);
      assert.equal(await page.locator('[data-ligne="faction"]').count(), 0, JSON.stringify(options));
      assert.equal(await page.locator('[data-ligne="distinctions"]').count(), attendues, JSON.stringify(options));
      if (options.fermes || options.nom === null) assert.deepEqual(await page.evaluate(() => window.calls), [], "a closed flag or a guest asks nothing");
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});
