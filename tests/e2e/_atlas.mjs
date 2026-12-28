// Outils communs aux parcours de l'Atlas (N5) : le drapeau ouvert, et un serveur simulé qui applique les vraies règles (js/core/atlas-moteur.js).
import { ouvrir as ouvrirAventure } from "./_aventure.mjs";
import { completer } from "./_completer.mjs";
import { createRequire } from "node:module";
import { Atlas, AUBE } from "../../tools/atlas/robot.mjs";
const Passage = createRequire(import.meta.url)("../../js/core/atlas-passage.js");
export { demarrer, etat, plat, feuille, refermee, axe, changerDeCompte } from "./_aventure.mjs";
export { Atlas, AUBE };

/* Dans la page : le serveur garde l'Atlas du compte pour tous les onglets (localStorage). window.atlasSrv.mode : "" | "echec" | "absente" | un code de refus.
   hameau (F24) : ce serveur garde le village arrangé.
   passage (N6) : ce que le compte a repris de l'ancienne Aventure, null si rien, « inconnu » pour un serveur qui n'a pas encore la reprise. */
function serveurAtlas({ depart, mode, passage, hameau }) {
  const CLE = "__serveur_atlas", lire = () => JSON.parse(localStorage.getItem(CLE));
  const ecrire = (s) => localStorage.setItem(CLE, JSON.stringify(s));
  if (!lire()) ecrire({ etat: depart || null, journal: [], recus: {}, appels: [], mode, passage });
  const jour = new Date().toLocaleDateString("sv-SE");
  window.atlasSrv = {
    get tout() { return lire(); },
    set mode(m) { ecrire({ ...lire(), mode: m }); },
    poser(f) { const s = lire(); f(s); ecrire(s); },
  };
  const client = window.titanClient || window.initTitanSupabaseClient(), direct = client.rpc.bind(client);
  client.rpc = (nom, p) => {
    if (!nom.startsWith("titan_atlas_")) return direct(nom, p);
    const faire = async () => {
      const s = lire(), A = window.TitanAtlas, pack = window.TitanAtlasAube;
      s.appels.push(nom === "titan_atlas_v1" ? "lire" : nom === "titan_atlas_passage_v1" ? "passage" : p.p_action.v);
      s.etat ||= { ...A.nouveau(pack), elan: 12 };
      ecrire(s);
      if (s.mode === "tard") await new Promise((ok) => { atlasSrv.repondre = ok; }); // la réponse part quand l'essai le dit
      if (s.mode === "echec") throw new TypeError("Failed to fetch");
      if (s.mode === "absente") return { data: null, error: { code: "PGRST202", message: "Could not find the function" } };
      if (nom === "titan_atlas_act_v1" && s.mode) return { data: null, error: { code: "22023", message: s.mode } };
      if (nom === "titan_atlas_act_v1" && !s.recus[p.p_action_id]) {
        try {
          const r = A.agir(pack, s.etat, p.p_action);
          s.etat = r.etat; s.recus[p.p_action_id] = true;
          if (r.note) s.journal.unshift({ ...r.note, le: jour, n: -r.cout });
          ecrire(s);
        } catch (e) { return { data: null, error: { code: "22023", message: e.code } }; }
      }
      if (nom === "titan_atlas_passage_v1" && !s.passage && !Object.keys(s.recus).length) {
        const r = window.TitanAtlasPassage.relu({ mondes: p.p_mondes });
        s.etat = window.TitanAtlasPassage.poser(pack, s.etat, r); s.passage = { le: jour, ...r };
        ecrire(s);
      }
      const dit = s.passage === "inconnu" ? {} : { passage: s.passage && { ...s.passage, vu: Object.keys(s.recus).length > 0 } };
      return { data: structuredClone({ version: 1, state: s.etat, opened: A.lundi(jour), today: jour, weeks: { [A.lundi(jour)]: 14 }, journal: s.journal, ...dit, ...(hameau ? { hameau: true } : {}) }), error: null };
    };
    const r = faire(), q = { setHeader: () => q, then: (oui, non) => r.then(oui, non), catch: (non) => r.catch(non) };
    return q;
  };
}

/** Joue une liste d'actions sur un état neuf : { etat, journal }. elan : ce qu'il reste à la fin. */
export function partie(actions, { elan = 12, le = new Date().toLocaleDateString("sv-SE") } = {}) {
  let etat = { ...Atlas.nouveau(AUBE), elan: 9999 };
  const journal = [];
  for (const a of actions) { const r = Atlas.agir(AUBE, etat, a); etat = r.etat; if (r.note) journal.unshift({ ...r.note, le, n: -r.cout }); }
  return { etat: { ...etat, elan }, journal };
}
/** Un compte qui vient de l'ancienne Aventure (N6) : ce que le serveur rend à sa première visite. mondes : { aube: { n, dates } }. */
export function ancien(mondes, { elan = 0, jours = 12, ...plus } = {}) {
  const passage = { le: new Date().toLocaleDateString("sv-SE"), elan, mondes, ...plus };
  return { depart: { etat: Passage.poser(AUBE, { ...Atlas.nouveau(AUBE), elan: jours }, passage), journal: [] }, passage };
}
/** nom : un profil, ou null sans compte. depart : { etat, journal } de l'Atlas sur le serveur. drapeau : false laisse l'ancienne carte. */
export async function ouvrir(nom, chemin, { depart = null, mode = "", passage = null, hameau = false, drapeau = true, changer = null, ...options } = {}) {
  const f = await ouvrirAventure(nom, null, { ...options, changer: (data) => { if (drapeau) data.flags["screens.atlas"] = data.rpc.titan_feature_flags_v1.flags["screens.atlas"] = true; changer?.(data); } });
  if (!nom && drapeau) await f.context.addInitScript(() => localStorage.setItem("titan_flags_v1:anon", JSON.stringify({ at: Date.now(), flags: { "screens.atlas": true } })));
  if (nom) await f.context.route((url) => url.pathname === "/js/app/atlas-etat.js", (route) => completer(route, `;(${serveurAtlas.toString()})(${JSON.stringify({ depart: depart?.etat || null, mode, passage, hameau })});${depart ? `if (!atlasSrv.tout.journal.length) atlasSrv.poser((s) => { s.journal = ${JSON.stringify(depart.journal)}; });` : ""}`));
  if (chemin) await f.aller(chemin);
  return f;
}
export const carte = (page) => page.waitForFunction(() => document.querySelector("[data-atlas-ouvert] .at-lieux [data-etat='ici']"));
export const lieu = (page, id) => page.locator(`.at-lieux [data-lieu="${id}"]`);
export const plein = (page, nom) => page.locator(`dialog.at-plein[open][data-test="atlas-${nom}"]`);
