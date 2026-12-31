/* TITAN · Les offres (mission N10). Même code sur le site et dans l'application (mobile/scripts/sync-web-core.mjs).
   Une seule matrice : ce que chaque offre donne. Le site, les pages publiques, les conditions et l'application la lisent, ou lui sont
   comparés par tests/offres.test.mjs, avec le SQL qui fait respecter ces nombres. Aucun prix ici : il vient du magasin.
   « drapeau » : une ligne pas encore ouverte. Elle ne se montre que si ce drapeau l'est, et jamais sur une page publique.
   exemple(journal) : deux périodes de la personne, avec la règle de « Comparer » (public.titan_compare_periods). Exact, ou null. */
(function (root) {
  "use strict";
  const IDS = Object.freeze(["gratuit", "titan_plus", "coach", "coach_pro"]);
  const NOMBRES = Object.freeze({
    // La plus longue période à comparer. 4 semaines pour chaque compte : décision du propriétaire du 28/12/2026 (F38).
    semaines: { gratuit: 4, titan_plus: 26, coach: 26, coach_pro: 26 },
    routines: { gratuit: 5, titan_plus: 20, coach: 20, coach_pro: 20 },
    vues: { gratuit: 0, titan_plus: 10, coach: 10, coach_pro: 10 },
    sportifs: { gratuit: 0, titan_plus: 0, coach: 5, coach_pro: 15 },
    pieces: { gratuit: 0, titan_plus: 4, coach: 4, coach_pro: 4 },
  });
  const SEMAINES = Object.freeze([4, 12, 26]);
  const abonne = { gratuit: false, titan_plus: true, coach: true, coach_pro: true }, tous = { gratuit: true, titan_plus: true, coach: true, coach_pro: true };
  const deCoach = { gratuit: false, titan_plus: false, coach: true, coach_pro: true }, ultra = { gratuit: false, titan_plus: false, coach: false, coach_pro: true };
  /** Dans l'ordre où elles se lisent. acces : oui, non, ou un nombre. */
  const LIGNES = Object.freeze([
    { id: "comparer", groupe: "ajoute", acces: NOMBRES.semaines },
    { id: "bilans", groupe: "ajoute", acces: abonne },
    { id: "vues", groupe: "ajoute", acces: NOMBRES.vues },
    { id: "routines", groupe: "ajoute", acces: NOMBRES.routines },
    { id: "sportifs", groupe: "ajoute", acces: NOMBRES.sportifs },
    { id: "places", groupe: "ajoute", acces: deCoach },
    { id: "pieces", groupe: "ajoute", acces: NOMBRES.pieces },
    { id: "sansPub", groupe: "ajoute", acces: abonne },
    { id: "laboratoire", groupe: "ajoute", acces: abonne, drapeau: "screens.laboratoire" },
    // Les mêmes pièces qu'avec une pub, une fois par jour en tout (migration v2-44, private.titan_gains_v1).
    { id: "piecesDuJour", groupe: "ajoute", acces: abonne, drapeau: "screens.village" },
    { id: "series", groupe: "ajoute", acces: ultra, drapeau: "screens.coach_series" },
    { id: "rapports", groupe: "ajoute", acces: ultra, drapeau: "screens.coach_reports" },
    { id: "journal", groupe: "identique", acces: tous },
    { id: "records", groupe: "identique", acces: tous },
    { id: "analyses", groupe: "identique", acces: tous },
    { id: "bilanSimple", groupe: "identique", acces: tous },
    { id: "progression", groupe: "identique", acces: tous },
    { id: "campagnes", groupe: "identique", acces: tous },
    { id: "communaute", groupe: "identique", acces: tous },
    { id: "etreSuivi", groupe: "identique", acces: tous },
    { id: "profil", groupe: "identique", acces: tous },
    { id: "xp", groupe: "identique", acces: tous },
  ]);
  /** Ce qui se promet aujourd'hui. ouvert(drapeau) : sans réponse, la ligne attend. */
  const lignes = (groupe = null, ouvert = (_d) => false) => LIGNES.filter((l) => (!groupe || l.groupe === groupe) && (!l.drapeau || ouvert(l.drapeau) === true));
  const nombre = (id, offre) => NOMBRES[id]?.[offre] ?? 0;
  const donne = (id, offre, ouvert) => Boolean(lignes(null, ouvert).find((l) => l.id === id)?.acces[offre]);

  /* ---------- Changer d'offre ---------- */
  /** Ce que passer de l'une à l'autre change, avant d'ouvrir le magasin. suivis : les sportifs suivis aujourd'hui, null si inconnu. */
  function changement(de, vers, suivis = null) {
    if (!IDS.includes(de) || !IDS.includes(vers) || de === vers) return null;
    const avant = nombre("sportifs", de), apres = nombre("sportifs", vers), connus = Number.isInteger(suivis) && suivis >= 0;
    return { de, vers, avant, apres, sens: IDS.indexOf(vers) > IDS.indexOf(de) ? "monte" : "descend", suivis: connus ? suivis : null, enPause: connus ? Math.max(0, suivis - apres) : null };
  }

  /* ---------- Un exemple tiré des vraies séances ---------- */
  const F = () => root.TitanFormat, P = () => root.TitanProgress;
  /** Une période se compare quand la personne a bougé au moins une semaine sur quatre dans chacune des deux moitiés, deux fois au moins, et
      avait commencé avant le milieu de la plus ancienne : sinon ses débuts passeraient pour un progrès. */
  const seuil = (n) => Math.max(2, Math.ceil(n / 4));
  /** Ce qu'il faut pour le plus court exemple : sur chaque période de « semaines », au moins « actives » semaines avec une séance. */
  const minimum = Object.freeze({ semaines: SEMAINES[0], actives: seuil(SEMAINES[0]) });
  const arrondi = (m) => Math.round(m * 10) / 10;
  /** Les deux dernières périodes de n semaines finies : celle en cours n'est pas comptée, comme sur le serveur. */
  function comparer(seances, n, lundi) {
    const cote = (rang) => {
      const debut = F().addDays(lundi, -7 * n * (rang + 1)), du = F().dateKey(debut), au = F().dateKey(F().addDays(lundi, -7 * n * rang));
      const bornes = Array.from({ length: n + 1 }, (_, k) => F().dateKey(F().addDays(debut, 7 * k))), semaines = Array.from({ length: n }, () => ({ minutes: 0, seances: 0 }));
      let minutes = 0, total = 0, estimees = 0;
      for (const s of seances) {
        if (s.jour < du || s.jour >= au) continue;
        const k = bornes.findIndex((b, i) => s.jour >= b && s.jour < bornes[i + 1]);
        total++; minutes += s.minutes; estimees += s.estimee ? 1 : 0;
        semaines[k].minutes += s.minutes; semaines[k].seances++;
      }
      return { du, au, seances: total, minutes: arrondi(minutes), estimees, semaines: semaines.map((x) => arrondi(x.minutes)), pleines: semaines.filter((x) => x.seances).length };
    };
    const milieu = F().dateKey(F().addDays(lundi, -7 * (n * 1.5 - 1)));
    if (!seances.some((s) => s.jour < milieu)) return null;
    const recent = cote(0), avant = cote(1);
    return recent.pleines >= seuil(n) && avant.pleines >= seuil(n) && recent.minutes > 0 && avant.minutes > 0 ? { recent, avant } : null;
  }
  /** La plus longue comparaison que ce journal remplit des deux côtés : le sport le plus pratiqué s'il y suffit seul, sinon tous les sports.
      couvre(date) : ce journal est-il entier depuis cette date ? Sinon des semaines pourraient manquer, et la période ne se montre pas.
      @param {any[]} logs @param {Date} [now] @param {{ couvre?: (depuis: Date) => boolean }} [options] */
  function exemple(logs, now = new Date(), { couvre = (_d) => true } = {}) {
    const lundi = F().weekStart(now), debut = F().dateKey(F().addDays(lundi, -14 * SEMAINES[SEMAINES.length - 1])), fin = F().dateKey(lundi);
    const seances = P().activeLogs(logs, now).map((l) => ({ l, jour: F().dateKey(root.TitanTraining.at(l)) })).filter((s) => s.jour >= debut && s.jour < fin)
      .map(({ l, jour }) => { const m = P().minutesOf(l); return { sport: l.sport, jour, minutes: Number(m.minutes) || 0, estimee: m.estimated === true }; });
    for (const n of [...SEMAINES].reverse()) {
      const premierJour = F().addDays(lundi, -14 * n), du = F().dateKey(premierJour);
      if (couvre(premierJour) !== true) continue;
      const dedans = seances.filter((s) => s.jour >= du), fois = new Map();
      for (const s of dedans) fois.set(s.sport, (fois.get(s.sport) || 0) + 1);
      const premier = [...fois].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])))[0]?.[0];
      const sien = premier ? comparer(seances.filter((s) => s.sport === premier), n, lundi) : null, deTous = sien ? null : comparer(seances, n, lundi);
      if (sien || deTous) return { semaines: n, sport: sien ? premier : null, ...(sien || deTous) };
    }
    return null;
  }

  /* ---------- Essayer une analyse ---------- */
  const ESSAI = 24 * 3600000;
  /** L'essai d'une analyse du laboratoire : une seule, un jour, sans moyen de paiement. garde : { id, a }. « a » reste nul tant qu'aucun
      résultat n'est apparu : une analyse sans réponse ne prend pas l'essai. */
  const essai = Object.freeze({
    DUREE: ESSAI,
    lire(v) { return v && typeof v.id === "string" && v.id && (v.a === null || (Number.isFinite(v.a) && v.a > 0)) ? { id: v.id, a: v.a } : null; },
    ouvre(v, id, now = Date.now()) { const e = essai.lire(v); return Boolean(e) && e.id === id && (e.a === null || (now >= e.a && now - e.a < ESSAI)); },
    possible(v) { const e = essai.lire(v); return !e || e.a === null; },
    commencer(v, id) { return essai.possible(v) ? { id, a: null } : essai.lire(v); },
    constater(v, id, now = Date.now()) { const e = essai.lire(v); return e && e.id === id && e.a === null ? { id, a: now } : e; },
    fin(v) { const e = essai.lire(v); return e?.a ? e.a + ESSAI : null; },
  });

  const api = { IDS, NOMBRES, SEMAINES, LIGNES, lignes, nombre, donne, changement, exemple, minimum, essai };
  root.TitanOffres = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window === "undefined" ? globalThis : window);
