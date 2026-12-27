// Outils communs aux parcours de la Communauté (L6). Les profils de démonstration viennent de _progres.mjs ; ici, un compte tenu en main
// (« alice », puis « bob ») dont chaque réponse du serveur peut attendre, échouer ou arriver trop tard. Réseau coupé, aucun vrai compte.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { connectedScript } from "../../tools/visual/fixture-connected.mjs";
import { TARDIFS, etat, ouvrir } from "./_progres.mjs";
import { tenirServeur as tenir } from "./_progres.mjs";
import { completer } from "./_completer.mjs";
export { demarrer, etat, ouvrir, pret, plat, feuille, releve } from "./_progres.mjs";
const ROOT = new URL("../..", import.meta.url).pathname;

/** Les scripts de la page, dans son ordre : ceux qui lisent ou montrent la Communauté. */
const page_ = readFileSync(`${ROOT}social.html`, "utf8");
const MODULES = [...page_.matchAll(/src="(\/js\/app\/(?:communaute[a-z-]*|classement|binome|cordee|duels|quete-commune|objectif-mondial|clubs[a-z-]*)\.js)/g)].map((m) => m[1]);

/** La Communauté d'Alice. hold : les fonctions du serveur dont la réponse attend communityCalls[i].release(). */
export async function compteTenu({ hold = [], equipe = false, wrongOwner = false, width = 360, overview = {}, query = "", hash = "" } = {}) {
  const { page, context, erreurs } = await ouvrir(null, "/journal", { width });
  await tenirCommunaute(page, { base: etat.base, hold, equipe, wrongOwner, overview, query, hash });
  return { page, context, errors: erreurs };
}
/** Pose ce compte tenu sur une page déjà ouverte, réseau déjà coupé : la page se charge sans ses scripts, le serveur simulé est posé, puis
    ses scripts arrivent d'un bloc. Sert aussi aux essais du rapport d'aide (smoke.e2e.mjs). */
export async function tenirCommunaute(page, { base, hold = [], equipe = false, wrongOwner = false, overview = {}, query = "", hash = "" }) {
  await page.context().route((url) => MODULES.includes(url.pathname), (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
  await page.goto(`${base}/social${query}${hash}`, { waitUntil: "load" });
  await page.waitForFunction(() => window.TitanAdventure?.status === "ready" && window.TitanAdventure.snapshot?.owner === window.state.user.id);
  await page.evaluate(({ hold, equipe, wrongOwner, overview }) => {
    Object.assign(window, { communityCalls: [], communityHold: hold, communityGuild: equipe, communityWrongOwner: wrongOwner });
    window.state.user.id = "alice";
    window.communityOverview = (owner, label = owner) => ({
      me: { id: window.communityWrongOwner ? "other" : owner, friend_code: `TN-${label}`, findable: true },
      friends: [{ id: `friend-${owner}`, name: `Ami privé ${label}`, avatar: "scout" }],
      requests_in: [], requests_out: [], challenges: [], expedition: null,
      moments: [{ id: `moment-${owner}`, kind: "session", title: `Moment privé ${label}`, created_at: new Date().toISOString(), mine: true },
        { id: `friend-moment-${owner}`, kind: "session", title: `Moment ami ${label}`, created_at: new Date().toISOString(), author: { name: `Ami privé ${label}`, avatar: "scout" }, mine: false }],
      guild: window.communityGuild ? { minutes: 30, target: 300, members: [] } : null,
      ...overview,
    });
    window.titanClient = { auth: { getSession: async () => ({ data: { session: { user: { id: window.state.user.id }, access_token: "fixture-token" } } }) }, rpc: (name, params) => {
      // D'autres modules relisent au retour du réseau : ce serveur ne répond qu'à la Communauté.
      if (!/^titan_(social_|get_my_guild$|moment_|challenge_|expedition_|create_guild$|join_guild$|leave_guild$|send_guild_message$|guild_)/.test(name)) return Promise.resolve({ error: { code: "PGRST202" } });
      const owner = window.state.user.id;
      const data = name === "titan_social_overview" ? window.communityOverview(owner)
        : name === "titan_get_my_guild" ? (window.communityGuild ? { id: `g-${owner}`, name: `Équipe privée ${owner}`, code: "G-AB12", owner_id: owner, messages: [{ id: 1, sender_id: `friend-${owner}`, sender_name: "Ami", content: `Discussion privée ${owner}`, created_at: new Date().toISOString() }] } : null)
        : { status: "sent" };
      const call = { name, params, owner, response: { data } };
      window.communityCalls.push(call);
      const result = window.communityHold.includes(name) ? new Promise((resolve) => { call.release = (response) => resolve(response || call.response); }) : Promise.resolve(call.response);
      const query = { setHeader: () => query, abortSignal: () => query, then: (yes, no) => result.then((response) => {
        yes(response);
        if (window.communityMicrotaskAfter === name) {
          window.communityMicrotaskAfter = null;
          queueMicrotask(() => window.communitySwitch("bob"));
        }
      }, no) };
      return query;
    } };
    window.communitySwitch = (owner, finish = true) => {
      window.titanAccountTransition = { active: true, owner, epoch: window.titanAccountTransition.epoch + 1 };
      window.dispatchEvent(new CustomEvent("titan:account-changing"));
      window.state.user.id = owner;
      if (finish) {
        window.titanAccountTransition.active = false;
        window.dispatchEvent(new CustomEvent("titan:account-changed"));
      }
    };
  }, { hold, equipe, wrongOwner, overview });
  // D'un bloc : comme sur la page, tous les modules sont là avant la première lecture.
  await page.addScriptTag({ content: MODULES.map((m) => readFileSync(ROOT + m.slice(1), "utf8")).join("\n;\n") });
  await page.waitForFunction(() => window.communityCalls.length > 0);
  if (!hold.includes("titan_social_overview")) await page.waitForFunction(() => document.querySelector("#communaute").getAttribute("aria-busy") === "false" && window.TitanCommunaute.etat() === "pret" || window.communityWrongOwner);
}
/** Le serveur simulé tenu en main (window.srv), avec l'en-tête du compte que la Communauté pose sur chaque appel. */
export async function tenirServeur(page, motif) {
  await tenir(page, motif);
  await page.evaluate(() => {
    const rpc = window.titanClient.rpc;
    window.titanClient.rpc = (nom, p) => {
      const r = rpc(nom, p);
      if (r?.setHeader) return r;
      const q = { setHeader: () => q, abortSignal: () => q, then: (oui, non) => Promise.resolve(r).then(oui, non) };
      return q;
    };
  });
}
export const appels = (page, nom) => page.evaluate((nom) => window.communityCalls.filter((c) => c.name === nom).length, nom);
export const appele = (page, nom, n = 1) => page.waitForFunction(({ nom, n }) => window.communityCalls.filter((c) => c.name === nom).length >= n, { nom, n });
/** Rend la réponse retenue du dernier appel de cette fonction, ou du premier non rendu d'un compte. */
export const rendre = (page, nom, { reponse = null, compte = "", premier = false } = {}) => page.evaluate(async ({ nom, reponse, compte, premier }) => {
  const liste = window.communityCalls.filter((c) => c.name === nom && c.release && (!compte || c.owner === compte));
  (premier ? liste[0] : liste.at(-1)).release(reponse);
  await new Promise(requestAnimationFrame);
}, { nom, reponse, compte, premier });
export const messages = (page) => page.evaluate(() => [...document.querySelectorAll(".messages")].map((m) => m.textContent).join(""));
export const texte = (page) => page.locator("#communaute").textContent();
/** Une feuille est fermée quand son étape de retour l'est aussi. */
export const fermee = (page) => page.waitForFunction(() => !document.querySelector("dialog[open], dialog.feuille") && !history.state?.titanCouche);

const POSER = `
;(()=>{ const c = window.titanClient || window.initTitanSupabaseClient(), v = c.rpc.bind(c); window.appels = []; window.entetes = [];
  c.rpc = (n, a = {}) => { window.appels.push([n, structuredClone(a)]); const f = (window.reponses || {})[n]; if (!f) return v(n, a);
    const p = (async () => { try { return { data: (await f(a)) ?? null, error: null }; } catch (e) { return { data: null, error: { message: e.message, code: e.code } }; } })();
    const q = { setHeader: (k, x) => { window.entetes.push([n, k, x]); return q; }, abortSignal: () => q, then: (oui, non) => p.then(oui, non) }; return q; }; })();`;
/** Un compte de démonstration dont le serveur a de la mémoire. serveur : une fonction jouée dans la page avant tout, qui pose
    window.reponses = { nom_de_la_fonction: (paramètres) => réponse } ; une erreur lancée est l'erreur du serveur. window.appels les note. */
export async function servi(chemin, { nom = "regulier", changer = null, serveur = null, donnees = null, drapeaux = {}, drapeauxTardifs = false, width = 390, height = 844 } = {}) {
  let data = null;
  const f = await ouvrir(nom, "/journal", { width, height, changer: (d) => { changer?.(d); Object.assign(d.flags, drapeaux); Object.assign(d.rpc.titan_feature_flags_v1.flags, drapeaux); data = d; } });
  if (serveur) await f.context.addInitScript(serveur, donnees);
  const script = connectedScript(data) + (drapeauxTardifs ? TARDIFS : "") + POSER;
  await f.context.route((url) => url.pathname === "/js/config.js", route => completer(route, script));
  await f.page.goto(etat.base + chemin, { waitUntil: "load" });
  if (/^\/social/.test(chemin)) await f.page.waitForFunction(() => window.TitanCommunaute?.etat() === "pret");
  return f;
}
/** Les paramètres du premier appel à cette fonction du serveur, dès qu'il est parti. */
export async function envoye(page, nom, n = 1) {
  await page.waitForFunction(({ nom, n }) => window.appels.filter(([x]) => x === nom).length >= n, { nom, n });
  return page.evaluate(({ nom, n }) => window.appels.filter(([x]) => x === nom)[n - 1][1], { nom, n });
}
export const nombre = (page, motif) => page.evaluate((motif) => window.appels.filter(([x]) => new RegExp(motif).test(x)).length, motif);
const axe = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
/** Les fautes d'accessibilité WCAG 2.1 A et AA de ce qui est à l'écran. */
export async function fautes(page) {
  if (!await page.evaluate(() => Boolean(window.axe))) await page.evaluate(axe);
  return page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } })).violations.map((v) => `${v.id} : ${v.nodes.slice(0, 3).map((n) => n.html.slice(0, 120)).join(" | ")}`));
}
/** Fermer toutes les feuilles ouvertes, l'une après l'autre, comme au clavier. Chaque Échap attend la fin de l'envoi, puis sa feuille partie. */
export async function fermerTout(page) {
  for (let n; (n = await page.locator("dialog[open]").count()) > 0;) {
    await page.waitForFunction(() => !document.querySelector('dialog[open][aria-busy="true"]'));
    if (await page.locator("dialog[open]").count() !== n) continue;
    await page.keyboard.press("Escape");
    await page.waitForFunction((n) => document.querySelectorAll("dialog[open]").length < n, n);
  }
  await fermee(page);
}
const DEUX_CLUBS = [
  { id: "c1", name: "Les Rouleurs du jeudi", description: null, discoverable: false, role: "admin", members: 9, code: "ABCD2345", roster: [], announcements: [] },
  { id: "c2", name: "Trail du dimanche", description: null, discoverable: false, role: "member", members: 12, code: null, roster: null, announcements: [] },
];
/** La page d'un club dont le serveur joue un seul des trois ensembles (agenda, season, match). window.modele[club] : ce qu'il répond ;
    window.agir(paramètres) : ce que fait une action, qui rend la réponse ou lance l'erreur du serveur. */
export const clubServi = ({ quoi, modele, id = "c2", chemin = `/social?vue=club&id=${id}`, ouvert = true, clubs = DEUX_CLUBS, invitation = null }) => servi(chemin, {
  drapeaux: Object.fromEntries(["agenda", "season", "match"].map((x) => [`screens.club_${x}`, x === quoi && ouvert])),
  donnees: { quoi, modele, clubs, invitation },
  serveur: ({ quoi, modele, clubs, invitation }) => {
    window.modele = modele; window.invitation = invitation; window.agir = () => { throw new Error("AGENDA_INVALID"); }; window.apercu = () => null;
    window.reponses = {
      titan_club_my_v1: () => clubs, titan_club_discover_v1: () => [], titan_club_trophy_sync_v1: () => 0,
      titan_club_week_v1: ({ p_club }) => ({ club: p_club, goal: null, minutes: 300, members: 6, active: 3, canSet: false }),
      [`titan_club_${quoi}_v1`]: ({ p_club }) => structuredClone(window.modele[p_club]),
      [`titan_club_${quoi}_act_v1`]: async (a) => { if (window.lent) await new Promise((r) => setTimeout(r, window.lent)); return structuredClone(window.agir(a)); },
      titan_club_agenda_invite_v1: () => window.invitation, titan_club_match_preview_v1: (a) => window.apercu(a),
    };
  },
});
export const paramsDe = (page, nom) => page.evaluate((nom) => window.appels.filter(([x]) => x === nom).map(([, a]) => a), nom);
/** Le texte d'un endroit, dès qu'il ressemble à ce qui est attendu. */
export async function lit(page, selecteur, motif) {
  await page.waitForFunction(({ s, m, f }) => [...document.querySelectorAll(s)].some((n) => new RegExp(m, f).test(n.innerText.replace(/\s+/g, " ").trim())), { s: selecteur, m: motif.source, f: motif.flags }, { timeout: 8000 })
    .catch(async () => { throw new Error(`${selecteur} ne dit pas ${motif} : ${JSON.stringify(await page.locator(selecteur).allInnerTexts())}`); });
}
export const MECHANT = '<img src=x onerror="window.pwned=1">';
/** Une cordée et son serveur : window.cordees est ce qu'il garde ; window.relais, window.tour et window.suite répondent aux actions, ou
    lancent l'erreur du serveur. window.lent retarde ces réponses. */
export const cordeeServie = ({ cordees = [], chemin, ouverts = ["screens.cordee", "screens.cordee_relay", "screens.cordee_suite"], digest = null }) => servi(chemin || `/social?vue=cordee&id=${cordees[0]?.id}`, {
  drapeaux: Object.fromEntries(["screens.cordee", "screens.cordee_relay", "screens.cordee_suite", "screens.duels", ...(digest ? ["screens.digest"] : [])].map((x) => [x, ouverts.includes(x) || x === "screens.digest"])),
  donnees: { cordees, digest },
  changer: (d) => { const o = d.rpc.titan_social_overview; o.friends = [{ ...o.friends[0], id: "u-lea", name: "Léa" }, { ...o.friends[0], id: "u-sam", name: "Sam" }]; o.requests_in = []; o.challenges = []; d.rpc.titan_buddy_v1 = { status: "none", friends: [] }; if (digest) d.rpc.titan_social_digest_v1 = digest; },
  serveur: ({ cordees }) => {
    window.cordees = cordees;
    const attendre = () => new Promise((r) => setTimeout(r, window.lent || 0));
    const relayer = async (a, f) => { await attendre(); const r = f(a); window.cordees = window.cordees.map((c) => (c.id === a.p_id ? { ...c, relay: r } : c)); return r; };
    window.refus = (message) => { throw Object.assign(new Error(message), { code: "22023" }); };
    window.reponses = {
      titan_cordees_v1: () => ({ cordees: structuredClone(window.cordees), titles: [] }),
      titan_challenge_respond: ({ p_id, p_action }) => { window.cordees = p_action === "leave" ? window.cordees.filter((c) => c.id !== p_id) : window.cordees.map((c) => (c.id === p_id ? { ...c, myStatus: p_action === "join" ? "joined" : "declined" } : c)); return { status: p_action }; },
      titan_challenge_link_create_v1: () => ({ id: "i1", token: "e".repeat(64), expiresAt: new Date(Date.now() + 9e8).toISOString() }),
      titan_set_displayed_title: ({ p_key }) => ({ key: p_key, label: "Brin de l’Aube" }),
      titan_moment_share: () => ({ id: "m1" }),
      titan_cordee_create_v1: (a) => { window.cordees = [{ id: "k9", route: a.p_route, pace: a.p_pace, title: "x", startsAt: new Date().toISOString(), endsAt: new Date(Date.now() + a.p_days * 864e5).toISOString(), days: a.p_days, status: "active", myStatus: "joined", mine: true, target: 9, share: 9, cap: 14, total: 0, percent: 0, camps: 0, longueurs: 0, variety: 0, families: [], joined: 1, me: { pitches: 0, counted: 0, days: 0, families: [], strand: false }, members: [{ id: "moi", name: "Moi", status: "joined", me: true, pitches: 0, strand: false, families: [] }] }, ...window.cordees]; return { data: { id: "k9" } }; },
      titan_cordee_relay_v1: (a) => relayer(a, window.relais),
      titan_cordee_relay_turn_v1: (a) => relayer(a, window.tour),
      titan_cordee_suite_v1: async (a) => { await attendre(); const r = window.suite(a); if (r.cordees) window.cordees = r.cordees; return r; },
    };
  },
});
