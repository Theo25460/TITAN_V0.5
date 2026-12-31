/* Mission R7 — Ce qu'une personne déclare ou accepte : son âge, les conditions, et l'enregistrement de ses données de santé.
   Une seule règle pour le site et l'application (copie exacte par mobile/scripts/sync-web-core.mjs). Module pur : il ne lit et
   n'écrit rien. Les réponses vivent dans les métadonnées du compte (Supabase Auth, `user_metadata`), avec leur date.
   - L'âge est une tranche, jamais une date de naissance : TITAN n'a pas besoin d'en savoir plus.
   - La publicité demande un âge déclaré. À 13 et 14 ans, elle attend le drapeau « ads.teens » et l'accord d'un parent, et n'est jamais
     personnalisée. Cet accord est une déclaration : TITAN ne sait pas qui a répondu. Il en garde la réponse, la date et la version du texte.
   - Le suivi publicitaire demande 15 ans, l'âge auquel une personne y consent seule en France : avant, aucun formulaire ne le propose.
   - Les données de santé (fréquence cardiaque, gêne, point de la semaine) demandent un accord séparé, donné avant le premier
     enregistrement. Un refus ne retire rien d'autre : la séance part sans ces valeurs. */
(function (root) {
  "use strict";
  /** @typedef {{ age_band?: unknown, age_declared_at?: unknown, terms_version?: unknown, terms_accepted_at?: unknown, health_consent?: unknown, parent_ads?: unknown }} Meta */
  /** @typedef {{ extras?: Record<string, unknown>|null, live?: any, completed?: any, [k: string]: unknown }} Details */

  // Les mêmes nombres que tools/content/etat-commercial.json (tests/etat-commercial.test.mjs refuse un écart).
  const AGE_MIN = 13, AGE_PUBLICITE = 13, AGE_SUIVI = 15, CONDITIONS_VERSION = 14, SANTE_VERSION = 1, PARENT_VERSION = 1;
  const TRANCHES = Object.freeze(["15+", "13-14"]);
  // Un compte né à partir de ce jour a déclaré son âge à l'inscription. S'il ne l'a pas fait (retour de Google interrompu), la question
  // passe avant le reste. Un compte plus ancien peut répondre plus tard ; en attendant, il ne voit aucune publicité.
  const AGE_DEPUIS = "2026-12-26T00:00:00Z";
  // En combien d'heures l'équipe lit un signalement. Le seul endroit où changer cette durée : le site, l'application et les pages publiques la
  // lisent ici (puis « node tools/build-public-docs.mjs », et une nouvelle version des pages légales).
  const SIGNALEMENT_HEURES = 48;
  const CHAMPS_SANTE = Object.freeze(["avg_hr", "pain_before", "pain_after"]);
  const iso = (/** @type {number} */ quand) => new Date(quand).toISOString();
  const objet = (/** @type {unknown} */ v) => (v && typeof v === "object" ? /** @type {Record<string, any>} */ (v) : null);
  const rempli = (/** @type {unknown} */ v) => v !== null && v !== undefined && v !== "";

  /** « 15+ », « 13-14 », ou null quand la personne n'a rien déclaré. @param {Meta|null|undefined} meta */
  const ageDe = (meta) => (TRANCHES.includes(String(meta?.age_band)) ? String(meta?.age_band) : null);
  /** @param {string} tranche @param {number} [quand] */
  function declarerAge(tranche, quand = Date.now()) {
    if (!TRANCHES.includes(tranche)) throw new Error("AGE_INVALIDE");
    return { age_band: tranche, age_declared_at: iso(quand) };
  }
  /** Un compte sans déclaration d'âge, hors essai sans compte. @param {{ is_anonymous?: unknown, created_at?: unknown, user_metadata?: Meta|null }|null|undefined} compte */
  const ageManque = (compte) => Boolean(compte) && compte?.is_anonymous !== true && !ageDe(compte?.user_metadata);
  /** @param {{ is_anonymous?: unknown, created_at?: unknown, user_metadata?: Meta|null }|null|undefined} compte */
  const ageObligatoire = (compte) => ageManque(compte) && Date.parse(String(compte?.created_at)) >= Date.parse(AGE_DEPUIS);
  /** Peut-on demander à cette personne si elle accepte d'être suivie par la publicité ? @param {Meta|null|undefined} meta */
  const suiviPermis = (meta) => ageDe(meta) === "15+";
  /** Une réponse gardée avec sa date et la version de son texte, ou null. @param {unknown} v @param {number} version */
  function reponseDe(v, version) {
    const r = objet(v);
    return r && typeof r.granted === "boolean" && Number.isFinite(Date.parse(r.at)) && r.version === version ? { granted: /** @type {boolean} */ (r.granted), at: String(r.at), version } : null;
  }
  /** Ce qu'un parent a répondu sur la publicité à 13 et 14 ans, ou null. @param {Meta|null|undefined} meta */
  const parentDe = (meta) => reponseDe(meta?.parent_ads, PARENT_VERSION);
  /** @param {boolean} accord @param {number} [quand] */
  const repondreParent = (accord, quand = Date.now()) => ({ parent_ads: { granted: accord === true, at: iso(quand), version: PARENT_VERSION } });
  /** Une publicité peut-elle se montrer ? ados : le drapeau « ads.teens » est ouvert. Sans âge déclaré, jamais ; à 13 et 14 ans, avec
      l'accord d'un parent. Le serveur paie la vidéo au choix selon la même règle (private.titan_ad_age_v1).
      @param {Meta|null|undefined} meta @param {boolean} [ados] */
  const publicitePermise = (meta, ados = false) => suiviPermis(meta) || (ados === true && ageDe(meta) === "13-14" && parentDe(meta)?.granted === true);
  /** Une nouvelle donnée de santé ne se propose qu'à qui peut l'accepter seul : 15 ans déclarés. Le serveur le vérifie aussi.
      @param {Meta|null|undefined} meta */
  const santeSeul = (meta) => ageDe(meta) === "15+";
  const accepterConditions = (quand = Date.now()) => ({ terms_version: CONDITIONS_VERSION, terms_accepted_at: iso(quand) });

  /** La dernière réponse sur les données de santé, ou null si la question n'a jamais reçu de réponse. @param {Meta|null|undefined} meta */
  const santeDe = (meta) => reponseDe(meta?.health_consent, SANTE_VERSION);
  /** @param {Meta|null|undefined} meta */
  const santeAccordee = (meta) => santeDe(meta)?.granted === true;
  /** @param {boolean} accord @param {number} [quand] */
  const repondreSante = (accord, quand = Date.now()) => ({ health_consent: { granted: accord === true, at: iso(quand), version: SANTE_VERSION } });
  /** Entre la réponse du compte et celle de l'appareil (donnée hors ligne), la plus récente. @param {Meta|null|undefined} a @param {Meta|null|undefined} b */
  function plusRecente(a, b) {
    const x = santeDe(a), y = santeDe(b);
    if (!x || !y) return { health_consent: x || y };
    return { health_consent: Date.parse(y.at) > Date.parse(x.at) ? y : x };
  }

  const PLACES = /** @type {((d: Details) => Record<string, any>|null)[]} */ ([(d) => objet(d.extras), (d) => objet(objet(d.live)?.fields), (d) => objet(d.completed)]);
  /** Cette séance contient-elle une donnée de santé ? @param {Details|null|undefined} details */
  const porteSante = (details) => Boolean(details) && PLACES.some((lire) => { const o = lire(/** @type {Details} */ (details)); return Boolean(o) && CHAMPS_SANTE.some((k) => rempli(o?.[k])); });
  /** Une copie de la séance sans ses données de santé. @template {Details} T @param {T} details @returns {T} */
  function sansSante(details) {
    const copie = JSON.parse(JSON.stringify(details));
    for (const lire of PLACES) { const o = lire(copie); if (o) for (const k of CHAMPS_SANTE) delete o[k]; }
    return copie;
  }
  /** Ce qui part au serveur pour une séance. @template {Details} T @param {T} details @param {Meta|null|undefined} meta @returns {T} */
  const pourEnvoi = (details, meta) => (porteSante(details) && !santeAccordee(meta) ? sansSante(details) : details);
  /** Ce qui part au serveur pour une correction : sans accord, une valeur de santé peut s'effacer, jamais se poser.
      @param {Record<string, any>} patch @param {Meta|null|undefined} meta */
  function patchPourEnvoi(patch, meta) {
    if (!porteSante({ extras: patch.extras }) || santeAccordee(meta)) return patch;
    const { extras, ...reste } = patch, garde = Object.fromEntries(Object.entries(extras).filter(([k, v]) => !CHAMPS_SANTE.includes(k) || !rempli(v)));
    return Object.keys(garde).length ? { ...reste, extras: garde } : reste;
  }
  /** Ce qui part au serveur pour « Compléter la séance » ({ distance, elevation, avg_hr }) : sans accord, rien de la santé. L'objet peut être vide.
      @param {Record<string, any>} valeurs @param {Meta|null|undefined} meta @returns {Record<string, any>} */
  const ajoutPourEnvoi = (valeurs, meta) => (santeAccordee(meta) ? valeurs : Object.fromEntries(Object.entries(valeurs).filter(([k]) => !CHAMPS_SANTE.includes(k))));
  /** La correction qui efface les données de santé d'une séance déjà enregistrée, ou null s'il n'y en a pas. @param {Details|null|undefined} details */
  function effacerSante(details) {
    const x = objet(details?.extras), la = x ? CHAMPS_SANTE.filter((k) => rempli(x[k])) : [];
    return la.length ? { extras: Object.fromEntries(la.map((k) => [k, null])) } : null;
  }

  const api = { AGE_MIN, AGE_PUBLICITE, AGE_SUIVI, CONDITIONS_VERSION, SANTE_VERSION, PARENT_VERSION, TRANCHES, AGE_DEPUIS, SIGNALEMENT_HEURES, CHAMPS_SANTE, ageDe, declarerAge, ageManque, ageObligatoire, suiviPermis, parentDe, repondreParent, publicitePermise, santeSeul, accepterConditions, santeDe, santeAccordee, repondreSante, plusRecente, porteSante, sansSante, pourEnvoi, patchPourEnvoi, ajoutPourEnvoi, effacerSante };
  /** @type {any} */ (root).TitanAccords = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
