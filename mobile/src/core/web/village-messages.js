/* TITAN · Le village : ce que le jeu, dans son cadre isolé, et la page qui le porte ont le droit de se dire. Pur.
   Le cadre n'a ni le compte, ni la session, ni le stockage du site : il reçoit l'état du village et demande des gestes. Ce qu'il envoie est tenu
   pour hostile : une forme inconnue, une clé de trop, un texte trop long, et le message est ignoré. Rien n'est repris tel quel : le message lu est
   reconstruit. Les règles (js/core/village-moteur.js), puis le serveur, jugent ensuite le geste.
   Le jeu dit :   pret · geste { n, action } · ouvrir { quoi } · vu { change?, surprises?, dite?, nouvelles? } · panne
   La page dit :  etat { … } · refus { n, code } */
(function (root) {
  "use strict";
  const SIGNE = "titan-village", VERSION = 1;
  /** Ce que le jeu peut faire ouvrir à la page : ses feuilles, ou l'écran d'une séance. Jamais une adresse. */
  const QUOI = Object.freeze(["seance", "batir", "defendre", "reparer", "gens", "quete", "autres", "liste"]);
  const NOM = /^[a-z][a-z0-9-]{0,47}$/, DITE = /^[a-z0-9/-]{1,80}$/, N_MAX = 1e9;

  const objet = (x) => Boolean(x) && typeof x === "object" && !Array.isArray(x) && [Object.prototype, null].includes(Object.getPrototypeOf(x));
  const cles = (x, permises) => Object.keys(x).every((k) => permises.includes(k));
  const nom = (x) => typeof x === "string" && NOM.test(x);
  const noms = (x, max) => Array.isArray(x) && x.length <= max && x.every(nom);

  /** Un geste a un verbe, et au plus un identifiant, un style ou des défenses. Le sens, lui, est jugé par les règles. */
  function geste(a) {
    if (!objet(a) || !cles(a, ["v", "id", "style", "defenses"]) || !nom(a.v)) return null;
    if (("id" in a && !nom(a.id)) || ("style" in a && !nom(a.style)) || ("defenses" in a && !noms(a.defenses, 2))) return null;
    return { v: a.v, ...("id" in a && { id: a.id }), ...("style" in a && { style: a.style }), ...("defenses" in a && { defenses: [...a.defenses] }) };
  }
  const CORPS = {
    pret: () => ({}),
    panne: () => ({}),
    geste(m) { const action = geste(m.action); return Number.isInteger(m.n) && m.n >= 0 && m.n <= N_MAX && action ? { n: m.n, action } : null; },
    ouvrir: (m) => (QUOI.includes(m.quoi) ? { quoi: m.quoi } : null),
    vu(m) {
      if (("change" in m && !nom(m.change)) || ("surprises" in m && !noms(m.surprises, 8)) || ("dite" in m && !(typeof m.dite === "string" && DITE.test(m.dite))) || ("nouvelles" in m && m.nouvelles !== true)) return null;
      return { ...("change" in m && { change: m.change }), ...("surprises" in m && { surprises: [...m.surprises] }), ...("dite" in m && { dite: m.dite }), ...("nouvelles" in m && { nouvelles: true }) };
    },
  };
  const PORTE = { pret: [], panne: [], geste: ["n", "action"], ouvrir: ["quoi"], vu: ["change", "surprises", "dite", "nouvelles"] };

  /** Un message du jeu, reconstruit, ou null. */
  function lire(data) {
    try {
      if (!objet(data) || data.titan !== SIGNE || data.version !== VERSION || typeof data.type !== "string" || !Object.hasOwn(CORPS, data.type)) return null;
      if (!cles(data, ["titan", "version", "type", ...PORTE[data.type]])) return null;
      const corps = CORPS[data.type](data);
      return corps && { type: data.type, ...corps };
    } catch { return null; }
  }
  const ecrire = (type, corps = {}) => ({ titan: SIGNE, version: VERSION, type, ...corps });

  /** Un jeu qui s'emballe ne remplit ni la file ni le serveur : trente messages d'avance, puis trois par seconde. */
  function debit({ avance = 30, parSeconde = 3 } = {}) {
    let reste = avance, avant = null;
    return (maintenant) => {
      if (avant !== null) reste = Math.min(avance, reste + (Math.max(0, maintenant - avant) / 1000) * parSeconde);
      avant = maintenant;
      if (reste < 1) return false;
      reste -= 1;
      return true;
    };
  }

  const api = { SIGNE, VERSION, QUOI, lire, ecrire, debit };
  root.TitanVillageMessages = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
