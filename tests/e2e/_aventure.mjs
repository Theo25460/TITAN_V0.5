// Outils communs aux parcours de l'Aventure (L5) : un compte de démonstration et un serveur d'aventure simulé qui suit les règles du vrai
// (titan_adventure_snapshot, titan_adventure_action, titan_submit_training_session). Aucun hôte externe n'est joint.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { after, before } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { connectedScript } from "../../tools/visual/fixture-connected.mjs";
import { profil } from "../../tools/visual/profils.mjs";
import { HORS_LIGNE } from "../../tools/lib/hors-ligne.mjs";
import { completer } from "./_completer.mjs";
const ROOT = new URL("../..", import.meta.url).pathname;
const AXE = createRequire(import.meta.url).resolve("axe-core");
export const etat = { base: "", browser: null };
let server;

export function demarrer() {
  before(async () => {
    const port = await new Promise(resolve => { const probe = createServer(); probe.listen(0, () => { const p = probe.address().port; probe.close(() => resolve(p)); }); });
    etat.base = `http://127.0.0.1:${port}`;
    server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
    let ready = false;
    for (let i = 0; i < 50 && !ready; i++) { try { ready = (await fetch(etat.base + "/")).ok; } catch {} if (!ready) await new Promise(r => setTimeout(r, 100)); }
    assert.ok(ready);
    etat.browser = await chromium.launch({ args: HORS_LIGNE });
  });
  after(async () => { await etat.browser?.close(); server?.kill(); });
}

/* Dans la page : le serveur garde son état pour tous les onglets du contexte (localStorage). Il compte comme le vrai : une séance vaut
   si elle est enregistrée après le départ de la balise et datée de ce jour ou d'un jour suivant ; un jour ne vaut qu'une fois.
   window.srv.modes = { start: "echec" | "muet", claim: "QUEST_INCOMPLETE" (le refus du serveur), lieux: "absente" (fonction inconnue de ce serveur), … } ; window.srv.appels : le nom de chaque appel, dans l'ordre ;
   window.srv.heures(nom) : quand chacun est arrivé, à l'horloge de la page. */
function installerServeur({ depart, cibles }) {
  const C = window.__connected, CLE = "__serveur_aventure", fx = C.fx;
  const lire = () => JSON.parse(localStorage.getItem(CLE)), ecrire = (s) => localStorage.setItem(CLE, JSON.stringify(s));
  if (!lire()) ecrire({ snapshot: fx.rpc.titan_adventure_snapshot, quetes: fx.rpc.titan_periodic_quests_v1, lieux: fx.rpc.titan_journey_snapshot_v1, logs: [], modes: depart.modes || {}, recus: {} });
  // Deux onglets écrivent au même endroit : on n'écrit que ce qui change, et chaque onglet note ses appels dans sa propre liste.
  const maj = (f) => { const s = lire(), avant = JSON.stringify(s), r = f(s); if (JSON.stringify(s) !== avant) ecrire(s); return r; };
  const LISTE = "__appels:", onglet = LISTE + Math.random().toString(36).slice(2);
  const listes = () => Object.keys(localStorage).filter(k => k.startsWith(LISTE));
  const notes = () => listes().flatMap(k => JSON.parse(localStorage.getItem(k))).sort((a, b) => a.t - b.t);
  const appels = () => notes().map(a => a.nom);
  const jour = (d) => new Date(d).toLocaleDateString("sv-SE");
  const compter = (s) => {
    for (const c of s.snapshot.campaigns) {
      if (!c.chapter || c.chapter > 9 || c.fige) continue;
      const pris = new Set(s.snapshot.rewards.filter(r => r.world === c.id).flatMap(r => r.source_ids || []));
      const bons = s.logs.filter(l => !pris.has(l.id) && l.created_at >= c.started_at && jour(l.date) >= jour(c.started_at) && (c.route !== "journal" || String(l.details?.note || "").trim().length >= 10));
      const uns = [...new Map(bons.map(l => [jour(l.date), l])).values()];
      if (bons.length || !c.evidence.days) c.evidence = { days: uns.length, effort: 0, source_ids: uns.map(l => l.id) };
    }
    return s.snapshot;
  };
  // Une seule monnaie : quand le village est ouvert (_village.mjs), le solde du compte est le sien, comme sur le vrai serveur.
  const bourse = (x) => { const v = JSON.parse(localStorage.getItem("__serveur_village") || "null"); return v?.etat ? { ...x, credits: v.etat.pieces } : x; };
  // Les séances envoyées restent dans l'historique relu à la page suivante.
  fx.history.unshift(...lire().logs.map(l => ({ category: "training", unit: "km", xp: 50, credits: 5, revision: 1, archived_at: null, ...l })));
  const RPC = {
    titan_periodic_quests_v1: (s) => s.quetes,
    titan_periodic_quest_claim_v1: (s, p) => {
      const q = s.quetes[p.p_scope];
      if (!q.complete) throw { message: "QUEST_INCOMPLETE" };
      if (!q.claimed) { q.claimed = true; s.quetes.souvenirs[p.p_scope === "week" ? "weeks" : "months"] += 1; }
      return s.quetes;
    },
    // Lire ne donne rien ; « sync » date les lieux et les jalons atteints, une fois.
    titan_journey_snapshot_v1: (s) => s.lieux,
    titan_journey_sync_v1: (s) => {
      const le = new Date().toISOString();
      for (const d of s.lieux.discoveries) if (d.steps <= s.lieux.totalSteps) d.earnedAt ||= le;
      for (const j of s.lieux.career.milestones) if (j.level <= s.lieux.career.level) j.earnedAt ||= le;
      return s.lieux;
    },
    titan_adventure_snapshot: (s) => bourse(compter(s)),
    titan_atelier: () => bourse(fx.rpc.titan_atelier),
    titan_adventure_action: (s, p) => {
      const a = compter(s), c = a.campaigns.find(x => x.id === p.p_world);
      if (p.p_revision !== a.revision) throw { message: "ADVENTURE_CONFLICT" };
      if (p.p_action === "start") {
        if (!c.chapter) Object.assign(c, { chapter: 1, route: p.p_route, started_at: new Date().toISOString(), target: cibles[c.id][0], effort_target: 0, evidence: { days: 0, effort: 0, source_ids: [] } });
        a.selected_world = c.id;
      } else if (p.p_action === "claim") {
        if (c.chapter !== p.p_chapter || c.evidence.days < c.target) throw { message: "QUEST_INCOMPLETE" };
        if ((c.effort_target || 0) > (c.evidence.effort || 0)) throw { message: "GUARDIAN_EFFORT_INCOMPLETE" };
        const earned_at = new Date().toISOString();
        a.rewards.push({ world: c.id, chapter: c.chapter, source_ids: c.evidence.source_ids, earned_at });
        a.quest_rewards = [...(a.quest_rewards || []), ...(c.quests?.items || []).filter(q => q.complete).map(q => ({ world: c.id, chapter: c.chapter, quest_id: q.id, earned_at }))];
        c.quests = null;
        Object.assign(c, { fige: false, chapter: c.chapter + 1, started_at: new Date().toISOString(), target: cibles[c.id][c.chapter] || 0, effort_target: c.chapter + 1 === 9 ? 150 : 0, evidence: { days: 0, effort: 0, source_ids: [] } });
        if (c.chapter === 10) c.completed_at = new Date().toISOString();
        a.selected_world = c.id;
      } else if (p.p_action === "select") a.selected_world = c.id;
      a.revision += 1;
      return a;
    },
    titan_submit_training_session: (s, p) => {
      const cle = p.p_details.client_event_id;
      if (!s.recus[cle]) {
        s.logs.push({ id: cle, client_event_id: cle, sport: p.p_sport, val: p.p_val, date: p.p_date, created_at: new Date().toISOString(), details: p.p_details });
        s.recus[cle] = { log_id: cle, xp: 50, credits: 5, requested_xp: 50, level_after: 1, xp_after: 50 * s.logs.length, leveled_up: 0 };
        s.snapshot.xp = Math.max(s.snapshot.xp, 50 * s.logs.length);
      }
      return s.recus[cle];
    },
  };
  window.srv = {
    get appels() { return appels(); },
    heures: (nom) => notes().filter(a => a.nom === nom).map(a => a.t),
    get etat() { return lire(); },
    get modes() { return lire().modes; },
    entetes: [],
    mode: (nom, valeur) => maj(s => { s.modes[nom] = valeur; }),
    oublier: () => listes().forEach(k => localStorage.removeItem(k)),
  };
  async function repondre(nom, p) {
    const court = nom === "titan_adventure_action" ? p.p_action : { titan_adventure_snapshot: "snapshot", titan_submit_training_session: "seance", titan_periodic_quests_v1: "quetes", titan_journey_snapshot_v1: "lieux", titan_journey_sync_v1: "lieux notes", titan_periodic_quest_claim_v1: `prise ${p.p_scope}` }[nom];
    // titan_atelier ne sert ici qu'au solde : aucun essai ne le compte.
    if (court) localStorage.setItem(onglet, JSON.stringify([...JSON.parse(localStorage.getItem(onglet) || "[]"), { t: performance.timeOrigin + performance.now(), nom: court }]));
    const mode = lire().modes[court];
    if (mode === "muet") return new Promise(() => {});
    if (typeof mode === "number") await new Promise(ok => setTimeout(ok, mode));
    if (mode === "echec") throw new TypeError("Failed to fetch");
    if (mode === "absente") return { data: null, error: { code: "PGRST202", message: "Could not find the function" } };
    if (/^[A-Z_]+$/.test(mode || "")) return { data: null, error: { code: "P0001", message: mode } };
    try { return { data: maj(s => structuredClone(RPC[nom](s, p))), error: null }; } catch (e) { if (e instanceof Error) throw e; return { data: null, error: { code: "P0001", ...e } }; }
  }
  // Certains modules passent par le client du compte, d'autres écrivent leur requête : les deux arrivent au même serveur.
  const client = window.titanClient || window.initTitanSupabaseClient(), direct = client.rpc.bind(client);
  client.rpc = (nom, p) => {
    if (!RPC[nom]) return direct(nom, p);
    const r = repondre(nom, p || {}), q = { setHeader: (nomDe, valeur) => { window.srv.entetes.push([nom, nomDe, valeur]); return q; }, abortSignal: () => q, then: (oui, non) => r.then(oui, non), catch: (non) => r.catch(non) };
    return q;
  };
  const avant = window.fetch;
  window.fetch = async (input, init) => {
    const nom = /\/rest\/v1\/rpc\/(\w+)$/.exec(String(input?.url || input))?.[1];
    if (!nom || !RPC[nom]) return avant(input, init);
    const reponse = repondre(nom, JSON.parse(init?.body || "{}"));
    const coupe = new Promise((_, non) => init?.signal?.addEventListener("abort", () => non(init.signal.reason)));
    const r = await Promise.race([reponse, coupe]);
    return new Response(JSON.stringify(r.error || r.data), { status: r.error ? 400 : 200, headers: { "content-type": "application/json" } });
  };
}
const CIBLES = await (async () => { await import("../../js/renaissance-catalog.js"); return Object.fromEntries(globalThis.TitanCodex.worlds.map(w => [w.id, w.chapters.map(c => c.target)])); })();

/** nom : un profil, ou null pour une personne sans compte. chemin null : la page n'est pas encore ouverte. */
export async function ouvrir(nom, chemin, { width = 390, height = 844, changer = null, modes = {}, mouvement = "reduce", serveur = true, touch = width < 700 } = {}) {
  const context = await etat.browser.newContext({ viewport: { width, height }, serviceWorkers: "block", locale: "fr-FR", timezoneId: "Europe/Paris", reducedMotion: mouvement, hasTouch: touch, isMobile: touch, acceptDownloads: true });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort("internetdisconnected"));
  await context.addInitScript(() => { try { localStorage.setItem("titan_ga4_consent_v1", "denied"); } catch {} });
  if (nom) {
    const data = profil(nom, { flags: "production" });
    changer?.(data);
    const script = connectedScript(data) + (serveur ? `;(${installerServeur.toString()})(${JSON.stringify({ depart: { modes }, cibles: CIBLES })});` : "");
    await context.route(url => url.pathname === "/js/config.js", route => completer(route, script));
  }
  const erreurs = [];
  const suivre = (page) => { page.on("pageerror", e => erreurs.push(e.message)); return page; };
  const page = suivre(await context.newPage());
  const aller = async (ou, p = page) => {
    await p.goto(etat.base + ou, { waitUntil: "load" });
    await p.waitForFunction(() => window.state?.user && window.titanShell);
    if (nom) await p.waitForFunction(() => window.titanCloudHistoryLoadedAt, null, { timeout: 8000 });
  };
  if (chemin) await aller(chemin);
  return { page, context, aller, erreurs, onglet: async () => suivre(await context.newPage()) };
}
/** Une personne sans compte, avec les parties données : la page lit ce relevé comme s'il venait de son moteur, qui ne le relit plus.
    parties : { id: "aube", chapter, target, evidence… }. refus : le code rendu à « claim ». */
export async function visiteur(parties, { chemin = "/adventure", refus = "", ...options } = {}) {
  const f = await ouvrir(null, chemin, options);
  // Sur la page Aventure, le départ se fait seul : on attend qu'il soit passé.
  await f.page.waitForFunction(() => window.TitanAdventure?.status === "ready" && (!document.querySelector(".cr-main") || window.TitanAdventure.snapshot?.campaigns?.some(c => c.chapter > 0)));
  await f.page.evaluate(({ parties, refus }) => {
    const a = window.TitanAdventure;
    a.refresh = async () => {};
    if (refus) a.action = async () => { throw Error(refus); };
    a.snapshot = { ...a.snapshot, selected_world: parties[0].id || "aube", campaigns: parties.map(p => ({ id: "aube", route: "rhythm", ...p })) };
    dispatchEvent(new Event("titan:adventure-updated"));
  }, { parties: [parties].flat(), refus });
  await f.page.evaluate(() => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok))));
  return f;
}
export const resultat = (page) => page.locator('[data-test="resultat"][open]');
/** Noter une séance depuis la saisie : maintenant, ou hier ; encore : la deuxième du même jour, que l'écran demande de confirmer. */
export async function noter(page, { distance = "8,2", minutes = "44", hier = false, encore = false } = {}) {
  await page.locator(".saisie").waitFor();
  await page.locator('[data-k="distance"]').fill(distance);
  await page.locator('[data-k="durM"]').fill(minutes);
  if (hier) {
    await page.locator('[data-act="quand"]').click();
    await feuille(page).getByRole("radio", { name: "Hier" }).click();
    await feuille(page).locator("[data-valider]").click();
    await page.waitForFunction(() => !document.querySelector("dialog[open], dialog.feuille") && !history.state?.titanCouche);
  }
  await page.locator('[data-act="save"]').click();
  if (encore) await feuille(page).getByRole("button", { name: "Garder les deux" }).click();
}
export const plat = (t) => t.replace(/\s+/g, " ").trim();
export const feuille = (page) => page.locator("dialog[open]").last();
/** Mots, écrans et commandes visibles du contenu principal, comptés comme l'audit (docs/human-design-iii/outils/relever.mjs). */
export { releve } from "./_progres.mjs";
/** L'aventure est lue et dessinée. */
export const posee = (page) => page.waitForFunction(() => document.querySelector("#aventure")?.getAttribute("aria-busy") === "false" && !["attente"].includes(document.querySelector("[data-mission]")?.dataset.mission));
/** Une feuille est fermée et l'historique est revenu à la page. */
export const refermee = (page) => page.waitForFunction(() => !document.querySelector("dialog[open], dialog.feuille") && !history.state?.titanCouche);
export const changerDeCompte = (page, id) => page.evaluate((id) => {
  window.titanAccountTransition = { active: true, owner: id, epoch: (window.titanAccountTransition?.epoch || 0) + 1 };
  window.dispatchEvent(new CustomEvent("titan:account-changing"));
  window.state.user.id = id;
}, id);
/** Aucun défaut grave d'accessibilité sur ce qui est affiché. */
export async function axe(page, ou) {
  await page.addScriptTag({ path: AXE });
  const r = await page.evaluate(() => window.axe.run(document, { resultTypes: ["violations"] }));
  assert.deepEqual(r.violations.filter((v) => ["serious", "critical"].includes(v.impact)).map((v) => `${v.id} : ${v.nodes.map((n) => n.target).join(" ; ")}`), [], ou);
}
