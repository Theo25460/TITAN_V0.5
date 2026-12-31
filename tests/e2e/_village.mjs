// Outils communs aux parcours du village : le drapeau ouvert, un serveur simulé qui applique les vraies règles (js/core/village-moteur.js), et les
// vrais en-têtes de netlify.toml sur la page et sur le cadre. Aucun hôte externe n'est joint.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ouvrir as ouvrirAventure, plat } from "./_aventure.mjs";
import { completer } from "./_completer.mjs";
import { enTetes } from "../../tools/lib/en-tetes.mjs";
export { demarrer, etat, plat, feuille, refermee, axe } from "./_aventure.mjs";

/* Dans la page : le serveur garde le village du compte (localStorage). window.villageSrv.mode : "" | "echec" | "muette" (la mémoire et le journal seuls) | "absente" | un code de refus. */
function serveurVillage({ depart, mode, seances, lignes, masques, plus, recu }) {
  const CLE = "__serveur_village", lire = () => JSON.parse(localStorage.getItem(CLE)), ecrire = (s) => localStorage.setItem(CLE, JSON.stringify(s));
  if (!lire()) ecrire({ etat: depart, recus: {}, appels: [], gestes: [], vu: {}, lignes, masques, memoire: [], recu: { lettres: [], longs: [], pages: [], bilans: [], ...recu }, plus, mode });
  window.villageSrv = { get tout() { return lire(); }, set mode(m) { ecrire({ ...lire(), mode: m }); } };
  const client = window.titanClient || window.initTitanSupabaseClient(), direct = client.rpc.bind(client);
  client.rpc = (nom, p) => {
    if (!nom.startsWith("titan_village_")) return direct(nom, p);
    const faire = async () => {
      const s = lire(), V = window.TitanVillageMoteur, jour = window.TitanFormat.dateKey(new Date());
      s.appels.push(nom);
      ecrire(s);
      if (s.mode === "echec" || (s.mode === "muette" && /_(memory|journal)_v1$/.test(nom))) throw new TypeError("Failed to fetch");
      if (s.mode === "absente") return { data: null, error: { code: "PGRST202", message: "Could not find the function" } };
      if (nom === "titan_village_seen_v1") { s.vu = p.p_seen; ecrire(s); return { data: s.vu, error: null }; }
      if (nom === "titan_village_memory_v1") {
        if (p.p_add) s.memoire.push(p.p_add);
        s.masques = [...s.masques.filter((x) => !p.p_add?.remettre?.includes(x)), ...(p.p_add?.masquer || []).filter((x) => !s.masques.includes(x))];
        // Sans TITAN+, une nouvelle lettre, une page ou un bilan est laissé de côté sans rien dire ; ce qui est déjà reçu reste.
        for (const sorte of ["lettres", "longs", "pages", "bilans"]) for (const x of p.p_add?.[sorte] || []) {
          const la = s.recu[sorte].find((y) => (y.id || y) === (x.id || x));
          if (la) { if (x.choix) la.choix ||= x.choix; } else if (s.plus || sorte === "longs") s.recu[sorte].push(x);
        }
        ecrire(s);
        return { data: { ...s.recu, masques: s.masques, plus: s.plus }, error: null };
      }
      if (nom === "titan_village_journal_v1") return { data: { version: 1, after: p.p_after, total: s.lignes.length, lines: s.lignes.slice(p.p_after, p.p_after + p.p_limit) }, error: null };
      const act = nom === "titan_village_act_v1";
      if (act && s.mode) return { data: null, error: { code: "P0001", message: s.mode } };
      s.etat = V.avancer(s.etat || V.nouvelle({ ouvert: jour, graine: 7, pieces: 200 }), seances, act ? p.p_day : jour).etat;
      if (act && !s.recus[p.p_action_id]) {
        try { s.etat = V.agir(s.etat, p.p_action).etat; } catch (e) { ecrire(s); return { data: null, error: { code: "P0001", message: `VILLAGE_${e.code}` } }; }
        s.recus[p.p_action_id] = true;
        s.gestes.push(p.p_action);
        if (p.p_action.v === "reprendre") localStorage.removeItem("__serveur_soin");
      }
      ecrire(s);
      return { data: structuredClone({ state: s.etat, seen: s.vu, today: jour, convalescence: localStorage.getItem("__serveur_soin") }), error: null };
    };
    const r = faire(), q = { setHeader: () => q, then: (oui, non) => r.then(oui, non), catch: (non) => r.catch(non) };
    return q;
  };
}

/* La convalescence du compte, seule : une date, ou rien. window.soinSrv.appels garde ce que la page a demandé. mode : "echec" coupe le réseau. */
function serveurSoin() {
  const CLE = "__serveur_soin", client = window.titanClient || window.initTitanSupabaseClient(), direct = client.rpc.bind(client);
  window.soinSrv = { appels: [], mode: "" };
  client.rpc = (nom, p) => {
    if (nom !== "titan_convalescence_v1") return direct(nom, p);
    window.soinSrv.appels.push(p);
    const faire = async () => {
      if (window.soinSrv.mode === "echec") throw new TypeError("Failed to fetch");
      const jour = window.TitanFormat.dateKey(new Date()), avant = localStorage.getItem(CLE), told = [];
      if (p.p_on === true && !avant) { localStorage.setItem(CLE, jour); told.push({ type: "pause" }); }
      if (p.p_on === false && avant) {
        const pieces = new Date(Date.parse(`${avant}T00:00:00Z`) + 5 * 86400000).toISOString().slice(0, 10);
        localStorage.removeItem(CLE); told.push({ type: "reprendre", ...(pieces > jour && { pieces }) });
      }
      return { data: { convalescence: localStorage.getItem(CLE), told }, error: null };
    };
    const r = faire(), q = { setHeader: () => q, then: (oui, non) => r.then(oui, non), catch: (non) => r.catch(non) };
    return q;
  };
}

/** L'état d'un village après une liste de jours actifs et de gestes : { ouvert, etat, seances }. fin : change l'état obtenu. */
export async function partie({ il_y_a = 0, actifs = [], pieces = 200, gestes = [], fin = null } = {}) {
  const { createRequire } = await import("node:module"), require = createRequire(import.meta.url);
  globalThis.TitanAtlas ||= require("../../js/core/atlas-moteur.js");
  const V = require("../../js/core/village-moteur.js"), jour = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }), ouvert = V.plus(jour, -il_y_a);
  const seances = actifs.map((n) => ({ jour: V.plus(ouvert, n), minutes: 40, cree: V.plus(ouvert, n) }));
  let etat = V.nouvelle({ ouvert, graine: 7, pieces });
  const lignes = [];
  for (let n = 0; n <= il_y_a; n++) {
    const suivre = (r) => { etat = r.etat; if (r.evenements.length) lignes.push({ day: V.plus(ouvert, n), kind: "visit", told: r.evenements }); };
    suivre(V.avancer(etat, seances, V.plus(ouvert, n)));
    for (const [quand, action] of gestes) if (quand === n) suivre(V.agir(etat, action));
  }
  return { etat: fin ? fin(etat, { V, jour }) : etat, seances, lignes, V, jour };
}
/** cadre : false sert une adresse vide à la place du jeu. reglesDuSite : false enlève celles de la page, qui refusent l'outil d'accessibilité. liste : la personne a choisi la liste. */
export async function ouvrir({ depart = null, soin = null, mode = "", drapeau = true, liste = false, cadre = true, reglesDuSite = true, chemin = "/adventure", changerAussi = null, masques = [], plus = false, recu = {}, ...options } = {}) {
  const p = depart || await partie({ actifs: [0] });
  const f = await ouvrirAventure("regulier", null, { ...options, changer: (data) => {
    if (drapeau) data.flags["screens.village"] = data.rpc.titan_feature_flags_v1.flags["screens.village"] = true;
    // Le compte a une seule bourse : celle du village, partout où elle s'affiche.
    data.profile.credits = data.rpc.titan_adventure_snapshot.credits = data.rpc.titan_atelier.credits = p.etat.pieces;
    changerAussi?.(data);
    // L'historique du compte dit les mêmes jours que le serveur.
    const modele = data.history[0];
    data.history = p.seances.map((s, i) => { const id = `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`, quand = `${s.jour}T06:00:00.000Z`, saisie = id.replace(/^0/, "a"); return { ...structuredClone(modele), id, client_event_id: saisie, sport: "running", unit: "min", val: s.minutes, created_at: quand, date: quand, performed_at: quand, details: { duration: s.minutes, client_event_id: saisie } }; });
  } });
  // Sans carte graphique, un seul appui dans le jeu demande douze secondes sur une machine ordinaire et plus de quarante sur une lente : les trente
  // secondes de Playwright n'y suffisent pas. Un essai qui passe n'attend pas plus longtemps.
  f.page.setDefaultTimeout(120000);
  if (liste) await f.context.addInitScript(() => { if (window === top) localStorage.setItem("titan_village_liste", "1"); });
  await f.context.route((url) => url.pathname === "/js/app/village-etat.js", (route) => completer(route, `;(${serveurVillage.toString()})(${JSON.stringify({ depart: p.etat, mode, seances: p.seances, lignes: p.lignes || [], masques, plus, recu })});`));
  if (soin) await f.context.addInitScript((jour) => { if (window === top && !localStorage.getItem("__soin_pose")) { localStorage.setItem("__soin_pose", "1"); localStorage.setItem("__serveur_soin", jour); } }, soin);
  await f.context.route((url) => url.pathname === "/js/app/convalescence.js", (route) => completer(route, `;(${serveurSoin.toString()})();`));
  // Les en-têtes du site publié, sans la règle qui force https : l'essai est servi en http.
  const poser = (route, chemin) => fetch(route.request().url()).then(async (r) => route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type"), ...enTetes(readFileSync(new URL("../../netlify.toml", import.meta.url), "utf8"), chemin, { local: true }) }, body: Buffer.from(await r.arrayBuffer()) })).catch(() => route.abort());
  await f.context.route((url) => url.pathname === "/adventure" || url.pathname.startsWith("/village/"), (route) => {
    const { pathname } = new URL(route.request().url());
    return !reglesDuSite && pathname === "/adventure" ? route.fallback() : cadre || !pathname.startsWith("/village/") ? poser(route, pathname) : route.fulfill({ status: 404, body: "" });
  });
  if (chemin) await f.aller(chemin);
  return { ...f, serveur: () => f.page.evaluate(() => window.villageSrv.tout), jeu: () => f.page.frameLocator(".vi-cadre") };
}

/* ---------- Le vrai jeu, partagé par village.e2e.mjs, village-attaque.e2e.mjs et village-bilan.e2e.mjs ---------- */
export async function village(t, options) {
  const f = await ouvrir(options);
  t.after(async () => { await f.context.close(); assert.deepEqual(f.erreurs, []); });
  return f;
}
/** Le vrai jeu est à l'écran : sans carte graphique, il lui faut quelques secondes. Rend son cadre. */
export async function debout(page) {
  await page.locator(".vi-cadre[data-pret]").waitFor();
  return page.frames().find((x) => x.url().endsWith("/village/"));
}
/** Sans carte graphique, le jeu dessine quelques images par seconde et son temps ralentit : on avance le sien jusqu'au bout de ce qu'il montre. Les ombres,
    elles, ne se refont qu'en dessinant. */
export const finirChantier = (cadre) => cadre.waitForFunction(() => { const { m, p } = window.J; for (let i = 0; i < 40 && p.occupe; i++) if (m.travail) m.image(0.05); else m.avance(0.05); return !p.occupe; }, null, { timeout: 180000 });
export const lieux = (cadre) => cadre.evaluate(() => Object.fromEntries(Object.entries(window.J.l.sites).map(([n, s]) => [n, `${s.niveau}${s.etape ? `+${s.etape}` : ""}${s.abime ? " abîmé" : ""}${s.bord ? " rafistolé" : ""}`])));
export const bourse = (f) => f.jeu().locator(".bourse b").innerText().then(plat);
export const gestes = async (f, n) => { await f.page.waitForFunction((n) => window.villageSrv.tout.gestes.filter((g) => g.v !== "visite").length >= n, n); return (await f.serveur()).gestes.filter((g) => g.v !== "visite"); };
/** Un village à la forge debout, une attaque ce jour-là, et de quoi acheter. */
export const assiege = (pieces, forge = 1) => partie({ il_y_a: 60, actifs: [0, 2, 4, 58], fin: (s, { jour, V }) => ({ ...s, graine: 1, pieces, degats: null, malus: null, batiments: { tour: 1, auberge: 3, forge, ecurie: 3, renard: 3, infirmerie: 2, marche: 2 }, attaque: { ...s.attaque, faites: 10, finie: V.plus(jour, -6), arrive: jour }, progres: { ...s.progres, dit: jour, pieges: [], poses: {}, abime: true } }) });
/** Un message de la page ne reste que cinq secondes, sauf si on le lit (js/ui/feuille.js). Pendant que le jeu dessine un chantier sans carte graphique, un appui
    peut demander plus longtemps : l'essai lit le prochain message dès qu'il arrive, comme une personne qui pose le doigt dessus. */
export const lireProchainMessage = (page) => page.evaluate(() => {
  const o = new MutationObserver(() => { const m = document.querySelector(".toast"); if (m) { o.disconnect(); m.dispatchEvent(new PointerEvent("pointermove")); } });
  o.observe(document.body, { childList: true, subtree: true });
});
