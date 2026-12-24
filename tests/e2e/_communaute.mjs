// Outils communs aux parcours de la Communauté (L6). Les profils de démonstration viennent de _progres.mjs ; ici, un compte tenu en main
// (« alice », puis « bob ») dont chaque réponse du serveur peut attendre, échouer ou arriver trop tard. Réseau coupé, aucun vrai compte.
import { readFileSync } from "node:fs";
import { etat, ouvrir } from "./_progres.mjs";
import { tenirServeur as tenir } from "./_progres.mjs";
export { demarrer, etat, ouvrir, pret, plat, feuille, releve } from "./_progres.mjs";
const ROOT = new URL("../..", import.meta.url).pathname;

/** Les scripts de la page, dans son ordre : ceux qui lisent ou montrent la Communauté. */
const page_ = readFileSync(`${ROOT}social.html`, "utf8");
const MODULES = [...page_.matchAll(/src="(\/js\/app\/(?:communaute[a-z-]*|classement|binome|cordee|duels|quete-commune|objectif-mondial|clubs[a-z-]*)\.js)/g)].map((m) => m[1]);

/** La Communauté d'Alice. hold : les fonctions du serveur dont la réponse attend communityCalls[i].release(). */
export async function compteTenu({ hold = [], equipe = false, wrongOwner = false, width = 360, overview = {}, query = "", hash = "" } = {}) {
  const f = await ouvrir(null, "/journal", { width }), { page, context, erreurs } = f;
  await context.route((url) => MODULES.includes(url.pathname), (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
  await page.goto(`${etat.base}/social${query}${hash}`, { waitUntil: "load" });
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
  return { page, context, errors: erreurs };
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
export const fermee = (page) => page.waitForFunction(() => !document.querySelector("dialog[open]") && !history.state?.titanCouche);
