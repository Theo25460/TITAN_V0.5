/* TITAN · Le village : ce que le jeu, dans son cadre isolé, et la page qui le porte ont le droit de se dire. Pur.
   Le cadre n'a ni le compte, ni la session, ni le stockage du site : il reçoit l'état du village et demande des gestes. Ce qu'il envoie est tenu
   pour hostile : une forme inconnue, une clé de trop, un texte trop long, et le message est ignoré. Rien n'est repris tel quel : le message lu est
   reconstruit. Les règles (js/core/village-moteur.js), puis le serveur, jugent ensuite le geste.
   Le jeu dit :   pret · besoin { lots } · recu · debout { dessine } · geste { n, action } · parler { id } · ouvrir { quoi } · vu { change?, surprises?, dite?, nouvelles? } · panne
                  et, depuis l'arbre à souvenirs : arbre { ouvert, echec? } · seance { id } · page { jour } · masquer { id } · remettre { ids }
   La page dit :  donnees { octets } puis { fin }, pour la base ; les mêmes avec { lot }, ou { lot, absent } · etat { … } · refus { n, code, phrase } · parole { id, texte } · souvenirs { entree, calme, liste } · retour
   « recu » : la tranche de données est arrivée, la suivante peut partir (application seulement : là, une tranche est un texte, et toutes à la fois pèsent lourd).
   « besoin » : le jeu demande des lots de ses propres fichiers, par leur nom ; la page n'en connaît pas d'autres (LOT), et ne lit jamais une adresse venue du jeu.
   « pret » : le programme est là, il attend ses données et l'état. « debout » : le village est à l'écran, avec les bâtiments qu'il sait dessiner. Le détail est dans tools/village/CONTRAT-JEU.md. */
(function (root) {
  "use strict";
  const SIGNE = "titan-village", VERSION = 1;
  /** Ce que le jeu peut faire ouvrir à la page : ses feuilles, ou l'écran d'une séance. Jamais une adresse. */
  const QUOI = Object.freeze(["seance", "batir", "vague", "reparer", "gens", "quete", "autres", "liste", "souvenirs", "taniere", "boite"]);
  /** Un habitant, un bâtiment à un niveau, le même abîmé, l'arbre, l'attaque. */
  const LOT = /^(?:attaque|pieges|gens-[a-z]{2,16}|[a-z]{2,16}-[1-9](?:-abime)?)$/, LOTS_MAX = 80;
  const NOM = /^[a-z][a-z0-9-]{0,47}$/, DITE = /^[a-z0-9/-]{1,80}$/, N_MAX = 1e9;
  /** Un souvenir de l'arbre, une séance, un jour : les mêmes formes que titan_village_memory_v1. La page vérifie ensuite que la séance est bien à la personne. */
  const SOUVENIR = /^(?:seance [A-Za-z0-9_:-]{1,64}|village [a-z0-9-]{1,40})$/, SEANCE = /^[A-Za-z0-9_:-]{1,64}$/, JOUR = /^20\d{2}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/, REMIS_MAX = 50;

  const objet = (x) => Boolean(x) && typeof x === "object" && !Array.isArray(x) && [Object.prototype, null].includes(Object.getPrototypeOf(x));
  const cles = (x, permises) => Object.keys(x).every((k) => permises.includes(k));
  const nom = (x) => typeof x === "string" && NOM.test(x);
  const texte = (x, forme) => typeof x === "string" && forme.test(x);
  const noms = (x, max) => Array.isArray(x) && x.length <= max && x.every(nom);

  /** Un geste a un verbe, et au plus un identifiant, un style ou un piège. Le sens, lui, est jugé par les règles. */
  function geste(a) {
    if (!objet(a) || !cles(a, ["v", "id", "style", "piege", "pieges"]) || !nom(a.v)) return null;
    if (("id" in a && !nom(a.id)) || ("style" in a && !nom(a.style)) || ("piege" in a && !nom(a.piege)) || ("pieges" in a && !(Array.isArray(a.pieges) && a.pieges.length > 0 && a.pieges.length <= 3 && a.pieges.every(nom)))) return null;
    return { v: a.v, ...("id" in a && { id: a.id }), ...("style" in a && { style: a.style }), ...("piege" in a && { piege: a.piege }), ...("pieges" in a && { pieges: [...a.pieges] }) };
  }
  const CORPS = {
    pret: () => ({}),
    recu: () => ({}),
    besoin: (m) => (Array.isArray(m.lots) && m.lots.length > 0 && m.lots.length <= LOTS_MAX && m.lots.every((x) => texte(x, LOT)) ? { lots: [...new Set(m.lots)] } : null),
    debout: (m) => (noms(m.dessine, 24) ? { dessine: [...m.dessine] } : null),
    parler: (m) => (nom(m.id) ? { id: m.id } : null),
    panne: () => ({}),
    geste(m) { const action = geste(m.action); return Number.isInteger(m.n) && m.n >= 0 && m.n <= N_MAX && action ? { n: m.n, action } : null; },
    arbre: (m) => (typeof m.ouvert === "boolean" && (!("echec" in m) || (m.echec === true && !m.ouvert)) ? { ouvert: m.ouvert, ...("echec" in m && { echec: true }) } : null),
    seance: (m) => (texte(m.id, SEANCE) ? { id: m.id } : null),
    page: (m) => (texte(m.jour, JOUR) ? { jour: m.jour } : null),
    masquer: (m) => (texte(m.id, SOUVENIR) ? { id: m.id } : null),
    remettre: (m) => (Array.isArray(m.ids) && m.ids.length > 0 && m.ids.length <= REMIS_MAX && m.ids.every((x) => texte(x, SOUVENIR)) ? { ids: [...m.ids] } : null),
    ouvrir: (m) => (QUOI.includes(m.quoi) ? { quoi: m.quoi } : null),
    vu(m) {
      if (("change" in m && !nom(m.change)) || ("surprises" in m && !noms(m.surprises, 8)) || ("dite" in m && !(typeof m.dite === "string" && DITE.test(m.dite))) || ("nouvelles" in m && m.nouvelles !== true)) return null;
      return { ...("change" in m && { change: m.change }), ...("surprises" in m && { surprises: [...m.surprises] }), ...("dite" in m && { dite: m.dite }), ...("nouvelles" in m && { nouvelles: true }) };
    },
  };
  const PORTE = { pret: [], recu: [], besoin: ["lots"], debout: ["dessine"], parler: ["id"], panne: [], geste: ["n", "action"], ouvrir: ["quoi"], arbre: ["ouvert", "echec"], seance: ["id"], page: ["jour"], masquer: ["id"], remettre: ["ids"], vu: ["change", "surprises", "dite", "nouvelles"] };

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

  const api = { SIGNE, VERSION, QUOI, REMIS_MAX, lire, ecrire, debit };
  root.TitanVillageMessages = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
