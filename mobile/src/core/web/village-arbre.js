/* TITAN · L'arbre à souvenirs du village : ce que la page prépare pour lui, et ce que la personne a choisi d'y cacher. Pur : ni page, ni réseau, ni horloge.
   Le site (js/app/village-etat.js, js/app/village.js) et l'application s'en servent. Les souvenirs eux-mêmes sont écrits par js/core/village-souvenirs.js.
   Ce qui est caché suit le compte (titan_village_memory_v1) : { masques, attend, lu }.
     masques  ce qui est caché, tel qu'on le voit ici : « seance <id> » ou « village <type> ». Jamais nettoyé : un inconnu ne gêne pas.
     attend   [{ id, cache }] : ce que le compte n'a pas encore reçu. Sans compte, rien n'attend.
     lu       cet appareil a déjà lu la liste du compte. */
(function (root) {
  "use strict";
  const S = () => root.TitanVillageSouvenirs, PAR_ENVOI = 150;
  const VIDE = () => ({ masques: [], attend: [], lu: false });
  const poser = (masques, { id, cache }) => (cache ? (masques.includes(id) ? masques : [...masques, id]) : masques.filter((x) => x !== id));

  /** La personne cache des souvenirs, ou les remet. */
  function changer(arbre, ids, cache, { compte }) {
    const a = arbre || VIDE(), neufs = ids.map((id) => ({ id, cache }));
    return { ...a, masques: neufs.reduce(poser, a.masques), attend: compte ? [...a.attend.filter((x) => !ids.includes(x.id)), ...neufs] : a.attend };
  }
  /** Ce qui part au compte, un lot à la fois, ou null. */
  function envoi(arbre) {
    const lot = (arbre?.attend || []).slice(0, PAR_ENVOI), ids = (cache) => lot.filter((x) => x.cache === cache).map((x) => x.id);
    return lot.length ? { masquer: ids(true), remettre: ids(false) } : null;
  }
  /** La réponse du compte. Ce qui a changé ici pendant l'envoi reste par-dessus. parti : ce qui vient d'être reçu, ou refusé pour de bon. */
  function recu(arbre, reponse, parti = null) {
    const a = arbre || VIDE(), fini = (x) => (x.cache ? parti?.masquer : parti?.remettre)?.includes(x.id), attend = a.attend.filter((x) => !fini(x)), la = Array.isArray(reponse?.masques) ? reponse.masques.filter((x) => typeof x === "string") : null;
    return { masques: attend.reduce(poser, la || a.masques), attend, lu: a.lu || Boolean(la) };
  }
  /** Le compte vient d'être créé sur cet appareil et prend la suite du village joué sans lui : ce qui était caché le reste. */
  const suivre = (arbre) => (arbre?.masques?.length ? { ...VIDE(), masques: arbre.masques, attend: arbre.masques.map((id) => ({ id, cache: true })) } : undefined);

  /** La séance du carnet derrière un souvenir, ou undefined. Un souvenir garde l'identifiant donné à la saisie : le compte en donne un autre en la recevant. */
  const seance = (seances, id) => seances.find((l) => S().seanceDeSouvenir(l)?.id === id);

  /** Le journal du village grandit et ne change jamais : une page s'ajoute à ce que l'on a déjà. Rend { lignes, fini }. */
  function page(lignes, reponse) {
    if (!Array.isArray(reponse?.lines) || reponse.after !== lignes.length) throw new Error("ANSWER_UNREADABLE");
    const tout = [...lignes, ...reponse.lines.map(({ day, told }) => ({ day, told }))];
    return { lignes: tout, fini: !reponse.lines.length || tout.length >= reponse.total };
  }

  /** Ce que l'arbre reçoit : des phrases déjà écrites. Une séance n'y donne que son jour, son sport et ses chiffres : ni note, ni ressenti, ni cœur, ni lieu.
      lignes : le journal du village ; null, seulement le sport. complet : tout le carnet est là. plus : TITAN+, sans quoi aucun lien vers l'album. */
  function entree({ lignes, etat, changes, seances, complet, jour, masques, plus = false, pages = [], langue = "fr", nomDuSport }) {
    const village = lignes && { ouvert: etat.ouvert, graine: etat.graine, evenements: S().M["memoire/journal.mjs"].lireJournal(lignes), changes };
    return S().arbreSouvenirs({ seances: seances.map(S().seanceDeSouvenir).filter(Boolean), complet, jour, village, masques, pages: plus ? pages : [], ...(langue !== "fr" && { langue: root.TitanVillageSouvenirsLangues[langue] }), nomDuSport });
  }

  const api = { VIDE, changer, envoi, recu, suivre, seance, page, entree };
  root.TitanVillageArbre = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
