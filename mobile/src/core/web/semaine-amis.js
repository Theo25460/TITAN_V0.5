/* TITAN · La semaine des amis (mission F11) : les règles que le site et l'application partagent. On dit qui a bougé, jamais qui a bougé le
   plus : aucun nombre, aucun rang, et rien sur une personne qui ne partage pas sa semaine ou n'a pas de jour actif. Recopié tel quel dans
   l'application (mobile/scripts/sync-web-core.mjs). Aucune lecture, aucune horloge. */
(function (root) {
  "use strict";
  /** En dessous, la communauté est petite : plusieurs objectifs communs avanceraient à peine. */
  const PETIT_GROUPE = 50;
  const nomDe = (p) => String(p?.name || "").trim();
  const alphabet = (liste) => [...(Array.isArray(liste) ? liste : [])].sort((a, b) => nomDe(a).localeCompare(nomDe(b), "fr") || String(a.id).localeCompare(String(b.id)));
  /** Les amis à montrer. week_days est null pour qui ne partage pas ses jours actifs, ou se repose au refuge. */
  const bouge = (amis) => alphabet(amis).filter((a) => Number(a.week_days) >= 1);
  const prenom = (nom) => String(nom || "").trim().split(/\s+/)[0];
  /** identifiant → prénom, avec l'initiale du nom quand deux amis portent le même. */
  function courts(amis) {
    const fois = new Map();
    for (const a of amis) fois.set(prenom(a.name), (fois.get(prenom(a.name)) || 0) + 1);
    return new Map(amis.map((a) => { const [p, ...suite] = nomDe(a).split(/\s+/); return [a.id, fois.get(p) > 1 && suite.length ? `${p} ${suite.at(-1).charAt(0).toUpperCase()}.` : p]; }));
  }
  /** Qui m'encourage : deux prénoms, puis combien d'autres. */
  function recus(gens) {
    const l = alphabet(gens), n = courts(l);
    return { noms: l.slice(0, 2).map((p) => n.get(p.id)), autres: Math.max(0, l.length - 2) };
  }
  /** Les objectifs communs à montrer : { membres, dedans, ouvert }. Dans un petit groupe, un seul ; ce que j'ai rejoint reste toujours là. */
  function communs(liste) {
    if (liste.length < 2 || liste.some((k) => k.ouvert && k.membres >= PETIT_GROUPE)) return liste;
    const miens = liste.filter((k) => k.dedans);
    if (miens.length) return miens;
    const ouverts = liste.filter((k) => k.ouvert);
    return [ouverts.length ? ouverts.reduce((a, b) => (b.membres > a.membres ? b : a)) : liste[0]];
  }
  const api = Object.freeze({ PETIT_GROUPE, bouge, courts, recus, communs });
  root.TitanSemaineAmis = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
