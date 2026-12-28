/* TITAN · Le Carnet scellé (mission F21) : un fichier qui se lit sans TITAN, avec les séances d'une personne, leurs corrections et son
   aventure. Le serveur le signe quand il a une clé (functions/carnet-sceau.mjs). Même code sur le site, dans l'application, dans la page de
   lecture et sur le serveur (mobile/scripts/sync-web-core.mjs). Pur : aucun envoi, aucun écran.

   Ce que le sceau prouve : le fichier vient de TITAN et rien n'y a changé. Il ne prouve pas qu'une séance a eu lieu.

   Le fichier : { titan: "carnet", version, sceau, contenu }
   - contenu : composé par liste blanche depuis l'export du compte (public.export_own_data). Une donnée qui n'est pas nommée ici n'y entre pas :
     ni ami, ni message, ni membre de cordée, ni mot de coach, ni coordonnée GPS, ni e-mail, ni numéro de compte ;
   - sceau : null, ou { algorithme, cle, le, compte, empreinte, signature }. L'empreinte est le SHA-512 du contenu écrit sous sa forme
     canonique (RFC 8785 : clés triées, aucun espace), donc un fichier réindenté reste intact. La signature Ed25519 porte sur l'empreinte, la
     date, la clé et la marque du compte : un numéro tiré au hasard par le serveur (public.titan_carnet_mark_v1), que seule la personne
     peut lire et qui disparaît avec son compte. Aucun calcul ne mène de ce numéro à un compte, ni d'un compte à ce numéro.

   Un fichier lu est une donnée d'inconnu : taille, profondeur et nombre de séances sont bornés, et rien de ce qu'il contient n'est du code. */
(function (root) {
  "use strict";
  const FORMAT = "carnet", VERSION = 1, ALGORITHME = "Ed25519";
  const LIMITES = Object.freeze({ octets: 30 * 1024 * 1024, profondeur: 16, seances: 20000, note: 2000, texte: 200 });
  const AIDE = "Ce fichier est un carnet TITAN. Pour le lire sans compte et sans réseau : https://titan-app.fr/lire-mon-carnet";
  /** Les données de santé d'une séance : les mêmes que js/core/accords.js (un test refuse un écart). */
  const SANTE = Object.freeze(["avg_hr", "pain_before", "pain_after"]);
  /** Ce qu'une séance garde de ses détails. Le reste (calculs du serveur, direct, rapprochements, tracé) reste dans l'export complet. */
  const DETAILS = Object.freeze(["val1", "val2", "bio", "extras", "exercises", "structure", "unitOverride", "tags", "elevation", "load", "summary",
    "performedAt", "timezone", "zoneSource", "deviceZone", "hasGpx", "gpxStats", "gpxFingerprint", "gps", "trim", "schemaVersion"]);
  const COORDONNEES = /^(?:lat|lon|lng|latitude|longitude|coords?|coordinates|points?|path|track|bbox|bounds|center|start|end|position)$/i;

  const erreur = (/** @type {string} */ code) => Object.assign(new Error(code), { code });
  const objet = (/** @type {unknown} */ v) => (v && typeof v === "object" && !Array.isArray(v) ? /** @type {Record<string, any>} */ (v) : null);
  const liste = (/** @type {unknown} */ v) => (Array.isArray(v) ? v : []);
  const rempli = (/** @type {unknown} */ v) => v !== undefined && v !== null && v !== "";
  const nombre = (/** @type {unknown} */ v) => (rempli(v) && typeof v !== "boolean" && Number.isFinite(Number(v)) ? Number(v) : null);
  const court = (/** @type {unknown} */ v, max = LIMITES.texte) => String(v ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, max);
  /** Une date lisible par tous, en UTC et sans millième inutile ; null quand elle ne se lit pas. */
  function instant(/** @type {unknown} */ v) {
    const ms = typeof v === "number" ? v : Date.parse(String(v ?? "").replace(/^(\d{4}-\d\d-\d\d) (\d\d:)/, "$1T$2").replace(/([+-]\d\d)$/, "$1:00"));
    return Number.isFinite(ms) ? new Date(ms).toISOString().replace(".000Z", "Z") : null;
  }
  /** L'objet sans ses valeurs vides. */
  const plein = (/** @type {Record<string, any>} */ o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && !v.length) && !(objet(v) && !Object.keys(v).length)));

  /* ---------- Composer le contenu ---------- */
  /** Une copie sans aucune coordonnée, à profondeur bornée. */
  function sansLieu(/** @type {any} */ v, reste = 9) {
    if (Array.isArray(v)) return reste ? v.slice(0, 1200).map((x) => sansLieu(x, reste - 1)) : [];
    if (objet(v)) return reste ? Object.fromEntries(Object.entries(v).filter(([k]) => !COORDONNEES.test(k)).map(([k, x]) => [k, sansLieu(x, reste - 1)])) : {};
    return typeof v === "string" ? court(v) : v;
  }
  /** Les mesures d'un sport : des valeurs simples, jamais un objet. */
  const mesures = (/** @type {unknown} */ x, sante = true) => plein(Object.fromEntries(Object.entries(objet(x) || {})
    .filter(([k, v]) => (sante || !SANTE.includes(k)) && (!objet(v)) && (!Array.isArray(v) || v.every((e) => !objet(e) && !Array.isArray(e))))
    .map(([k, v]) => [k, typeof v === "string" ? court(v) : v])));
  function details(/** @type {Record<string, any>} */ d, sante = true) {
    /** @type {Record<string, any>} */ const o = {};
    for (const k of DETAILS) {
      if (d[k] === undefined || d[k] === null) continue;
      o[k] = k === "extras" ? mesures(d.extras, sante) : k === "bio" ? plein({ rpe: nombre(objet(d.bio)?.rpe) }) : sansLieu(d[k]);
    }
    return plein(o);
  }
  const minutesDe = (/** @type {any} */ l) => nombre(l?.details?.duration) ?? nombre(l?.details?.val2) ?? (l?.unit === "min" ? nombre(l.val) : null);
  const noteDe = (/** @type {any} */ l) => court(l?.details?.note ?? l?.details?.notes, LIMITES.note);
  const pareil = (/** @type {unknown} */ a, /** @type {unknown} */ b) => canonique(a ?? null) === canonique(b ?? null);

  /** Ce qu'une correction a changé : la valeur d'avant, et elle seule. Une donnée de santé corrigée ou effacée n'y revient jamais. */
  function correction(/** @type {any} */ avant, /** @type {any} */ apres, /** @type {unknown} */ le) {
    const lire = (/** @type {any} */ l) => ({ sport: court(l.sport, 80), debut: instant(l.date), valeur: nombre(l.val), unite: court(l.unit, 24), minutes: minutesDe(l), note: noteDe(l), archivee: Boolean(l.archived_at),
      exercices: sansLieu(liste(l.details?.exercises)), mesures: mesures(l.details?.extras, false), ressenti: nombre(l.details?.bio?.rpe) });
    /** @type {Record<string, any>} */ const a = lire(avant), b = lire(apres), change = Object.keys(a).filter((k) => !pareil(a[k], b[/** @type {keyof typeof b} */ (k)]));
    if (!change.length) return null;
    /** @type {Record<string, any>} */ const o = {};
    for (const k of change) o[k] = k === "mesures" ? Object.fromEntries([...new Set([...Object.keys(a.mesures), ...Object.keys(b.mesures)])].filter((m) => !pareil(a.mesures[m], b.mesures[m])).map((m) => [m, a.mesures[m] ?? null])) : a[k];
    return { le: instant(le), avant: o };
  }
  const ECARTEES = ["rejected", "flagged"];

  /** Le contenu d'un carnet.
      brut : ce que rend export_own_data, ou { trainingLogs } pour les séances gardées sur un appareil.
      noms : { sport(id), mesure(sport, cle) → { nom, unite }, aventure(brut) } : le fichier porte les noms, pour se lire sans TITAN.
      @param {any} brut @param {{ noms?: any, le?: number, source?: string, sante?: boolean }} [options] */
  function composer(brut, { noms = {}, le = Date.now(), source = "compte", sante = true } = {}) {
    // Une séance refusée par le serveur n'est pas dans l'histoire : elle reste sur l'appareil, avec sa raison.
    const logs = liste(brut?.trainingLogs).filter((l) => objet(l) && instant(l.date) && l.syncStatus !== "error"), revisions = new Map();
    for (const r of liste(brut?.trainingRevisions)) if (objet(r?.snapshot)) (revisions.get(r.log_id) || revisions.set(r.log_id, []).get(r.log_id)).push(r);
    /** @type {Record<string, { nom: string, mesures?: Record<string, any> }>} */ const sports = {};
    let sansSante = 0;
    const seances = logs.map((l) => {
      const d = objet(l.details) || {}, sport = court(l.sport, 80) || "sport", garde = details(d, sante);
      if (!sante && SANTE.some((k) => rempli(objet(d.extras)?.[k]))) sansSante++;
      const s = (sports[sport] ??= { nom: court(noms.sport?.(sport), 80) || sport });
      for (const k of Object.keys(garde.extras || {})) {
        const m = noms.mesure?.(sport, k);
        if (m?.nom) (s.mesures ??= {})[k] = plein({ nom: court(m.nom, 80), unite: court(m.unite, 24) });
      }
      const suite = (revisions.get(l.id) || []).slice().sort((/** @type {any} */ a, /** @type {any} */ b) => Date.parse(a.created_at) - Date.parse(b.created_at) || Number(a.id) - Number(b.id));
      return plein({
        ref: court(l.client_event_id || d.client_event_id || l.id, 80), sport, debut: instant(l.date), valeur: nombre(l.val), unite: court(l.unit, 24), minutes: minutesDe(l), note: noteDe(l),
        xp: nombre(l.xp), enregistree: instant(l.created_at), archivee: l.archived_at ? instant(l.archived_at) : null,
        historique: d.historical === true || d.historical === "true" || null, ecartee: l.is_suspicious === true || ECARTEES.includes(l.status) || null,
        details: garde, corrections: suite.map((/** @type {any} */ r, /** @type {number} */ i) => correction(r.snapshot, suite[i + 1]?.snapshot || l, r.created_at)).filter(Boolean),
      });
    }).sort((a, b) => (a.debut < b.debut ? -1 : a.debut > b.debut ? 1 : String(a.ref) < String(b.ref) ? -1 : 1));
    const profil = objet(brut?.profile) || {};
    return plein({
      lire: AIDE, etabli: instant(le), source, sante: sante ? undefined : "sans", sansSante: sansSante || undefined,
      personne: plein({ nom: court(profil.username, 60), depuis: instant(profil.created_at), niveau: nombre(profil.level), xp: nombre(profil.xp) }),
      sports, seances, aventure: objet(noms.aventure?.(brut)) || undefined,
      // « plein » retire les listes vides : une personne sans séance a un carnet vide, pas un carnet abîmé.
      ...(seances.length ? {} : { vide: true }),
    });
  }

  /* ---------- La forme canonique (RFC 8785) et l'empreinte ---------- */
  /** @param {any} v @returns {string} */
  function canonique(v, reste = LIMITES.profondeur) {
    if (v === null || typeof v === "boolean" || typeof v === "string") return JSON.stringify(v);
    if (typeof v === "number") { if (!Number.isFinite(v)) throw erreur("ABIME"); return JSON.stringify(v); }
    if (!reste) throw erreur("TROP_PROFOND");
    if (Array.isArray(v)) return `[${v.map((x) => canonique(x === undefined ? null : x, reste - 1)).join(",")}]`;
    if (typeof v !== "object") throw erreur("ABIME");
    return `{${Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canonique(v[k], reste - 1)}`).join(",")}}`;
  }
  /** UTF-8 écrit à la main : le moteur de l'application n'a pas toujours TextEncoder. */
  function octets(/** @type {string} */ s) {
    if (typeof TextEncoder === "function") return new TextEncoder().encode(s);
    const o = new Uint8Array(s.length * 3);
    let n = 0;
    for (let i = 0; i < s.length; i++) {
      let c = s.charCodeAt(i);
      if (c >= 0xd800 && c < 0xe000) {
        const d = s.charCodeAt(i + 1);
        if (c < 0xdc00 && d >= 0xdc00 && d < 0xe000) { c = 0x10000 + ((c - 0xd800) << 10) + (d - 0xdc00); i++; } else c = 0xfffd;
      }
      if (c < 0x80) o[n++] = c;
      else if (c < 0x800) { o[n++] = 0xc0 | (c >> 6); o[n++] = 0x80 | (c & 63); }
      else if (c < 0x10000) { o[n++] = 0xe0 | (c >> 12); o[n++] = 0x80 | ((c >> 6) & 63); o[n++] = 0x80 | (c & 63); }
      else { o[n++] = 0xf0 | (c >> 18); o[n++] = 0x80 | ((c >> 12) & 63); o[n++] = 0x80 | ((c >> 6) & 63); o[n++] = 0x80 | (c & 63); }
    }
    return o.slice(0, n);
  }
  const hexa = (/** @type {Uint8Array} */ u) => Array.from(u, (x) => x.toString(16).padStart(2, "0")).join("");
  const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  /** base64url, sans dépendre d'atob : null si ce n'en est pas, ou si ses derniers bits, que rien ne lit, ne sont pas nuls. */
  function deBase64(/** @type {unknown} */ s, /** @type {number} */ taille) {
    if (typeof s !== "string" || !/^[A-Za-z0-9_-]+$/.test(s) || Math.floor((s.length * 6) / 8) !== taille) return null;
    const o = new Uint8Array(taille);
    let sac = 0, bits = 0, n = 0;
    for (const c of s) { sac = ((sac << 6) | B64.indexOf(c)) & 0xffff; bits += 6; if (bits >= 8) { bits -= 8; o[n++] = (sac >> bits) & 255; } }
    return sac & ((1 << bits) - 1) ? null : o;
  }
  /** L'empreinte du contenu. hacher : le SHA-512 de l'appareil quand il en a un, qui reçoit un texte et rend de l'hexadécimal.
      @param {any} contenu @param {{ nacl?: any, hacher?: ((texte: string) => Promise<string>)|null }} [outils] */
  async function empreinte(contenu, { nacl = root.nacl, hacher = null } = {}) {
    const texte = canonique(contenu);
    return hacher ? String(await hacher(texte)).toLowerCase() : hexa(nacl.hash(octets(texte)));
  }
  /** La marque d'un compte, telle que le serveur la donne. Tout zéro : signé sans marque (serveur sans la migration), donc le carnet d'aucun compte. */
  const SANS_MARQUE = "0".repeat(32);
  const marque = (/** @type {unknown} */ v) => (typeof v === "string" && /^[0-9a-f]{32}$/.test(v) && v !== SANS_MARQUE ? v : null);
  /** Ce qui est signé. L'en-tête empêche qu'une signature faite pour autre chose serve ici.
      @param {{ cle: string, le: string, compte: string, empreinte: string }} s */
  const message = (s) => octets(`TITAN carnet ${VERSION}\n${canonique({ algorithme: ALGORITHME, cle: s.cle, compte: s.compte, empreinte: s.empreinte, le: s.le })}`);

  /* ---------- Écrire et lire le fichier ---------- */
  const fichier = (/** @type {any} */ contenu, /** @type {any} */ sceau = null) => ({ titan: FORMAT, version: VERSION, sceau, contenu });
  /** Une séance par ligne : le fichier se parcourt aussi dans un éditeur de texte. */
  function ecrire(/** @type {any} */ f) {
    const { seances, ...reste } = f.contenu, lignes = Object.entries(reste).map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)}`);
    if (seances) lignes.push(`    "seances": [\n${seances.map((/** @type {any} */ s) => `      ${JSON.stringify(s)}`).join(",\n")}\n    ]`);
    return `{\n  "titan": ${JSON.stringify(f.titan)},\n  "version": ${f.version},\n  "sceau": ${JSON.stringify(f.sceau)},\n  "contenu": {\n${lignes.join(",\n")}\n  }\n}\n`;
  }
  const debutDe = (/** @type {string} */ t) => t.slice(0, 400);
  /** Ce texte est-il un carnet ? Une réponse rapide, sans le lire en entier. */
  const estCarnet = (/** @type {unknown} */ t) => /^\uFEFF?\s*\{[^{}[\]]*"titan"\s*:\s*"carnet"/.test(debutDe(String(t ?? "")))
    // Rangé par ordre alphabétique par un autre outil, le contenu passe devant.
    || /\}\s*,\s*"titan"\s*:\s*"carnet"\s*,\s*"version"\s*:\s*\d+\s*\}\s*$/.test(String(t ?? "").slice(-400));
  /** Combien de clés le texte écrit, et combien la lecture en garde : JSON.parse oublie sans le dire une clé écrite deux fois. */
  function clesEcrites(/** @type {string} */ t) {
    let n = 0;
    for (let i = t.indexOf('"'); i >= 0; i = t.indexOf('"', i)) {
      for (let barres = 1; barres % 2; ) { i = t.indexOf('"', i + 1); barres = 0; while (t[i - 1 - barres] === "\\") barres++; }
      do i++; while (t[i] === " " || t[i] === "\n" || t[i] === "\r" || t[i] === "\t");
      if (t[i] === ":") n++;
    }
    return n;
  }
  const clesLues = (/** @type {any} */ v) => { let n = 0; if (v && typeof v === "object") { const l = Object.values(v); if (!Array.isArray(v)) n = l.length; for (const x of l) n += clesLues(x); } return n; };

  /** Lit un fichier. Lève une erreur à code : TROP_GROS, ABIME, AUTRE_FICHIER, VERSION, TROP_PROFOND, TROP_DE_SEANCES.
      @param {unknown} brut */
  function lire(brut) {
    const texte = String(brut ?? "");
    if (texte.length > LIMITES.octets) throw erreur("TROP_GROS");
    let f;
    try { f = JSON.parse(texte.replace(/^\uFEFF/, "")); } catch { throw erreur(/"titan"\s*:\s*"carnet"/.test(debutDe(texte)) ? "ABIME" : "AUTRE_FICHIER"); }
    if (!objet(f) || f.titan !== FORMAT) throw erreur("AUTRE_FICHIER");
    if (!Number.isInteger(f.version) || f.version < 1) throw erreur("ABIME");
    if (f.version > VERSION) throw erreur("VERSION");
    const c = objet(f.contenu), seances = c?.seances ?? [];
    if (!c || !Array.isArray(seances)) throw erreur("ABIME");
    if (seances.length > LIMITES.seances) throw erreur("TROP_DE_SEANCES");
    if (seances.some((s) => !objet(s) || typeof s.sport !== "string" || typeof s.debut !== "string" || !instant(s.debut) || (s.details !== undefined && !objet(s.details)) || (s.corrections !== undefined && !Array.isArray(s.corrections)))) throw erreur("ABIME");
    for (const v of Object.values(f)) canonique(v); // trop profond, ou un nombre qui n'en est pas un : refusé avant tout affichage
    // Une clé écrite deux fois : qui ouvre le fichier lirait la première, TITAN la dernière. Aucun carnet n'est écrit ainsi.
    if (clesEcrites(texte) !== clesLues(f)) throw erreur("ABIME");
    return f;
  }

  /* ---------- Vérifier le sceau ---------- */
  const SCEAU = ["algorithme", "cle", "compte", "empreinte", "le", "signature"], ORDRE = "1000000000000000000000000000000014def9dea2f79cd65812631a5cf5d3ed";
  /** Une seule écriture par signature (RFC 8032, 5.1.7) : le nombre S est plus petit que l'ordre de la courbe. */
  const courte = (/** @type {Uint8Array} */ signature) => hexa(signature.slice(32).reverse()) < ORDRE;
  /** États : scelle ; modifie ; libre (jamais scellé) ; cle_inconnue (le contenu correspond, mais cette version de TITAN ne connaît pas la clé :
      on ne peut rien affirmer) ; cle_retiree (TITAN ne fait plus confiance à cette clé pour cette date).
      cles : les clés publiques de TITAN (js/core/carnet-cles.js) : [{ id, publique, jusque?, perdue? }].
      @param {any} f @param {{ nacl?: any, cles?: any[], hacher?: ((texte: string) => Promise<string>)|null }} [outils]
      @returns {Promise<{ etat: string, le?: string|null, empreinte?: string, cle?: string, compte?: string }>} */
  async function verifier(f, { nacl = root.nacl, cles = root.TitanCarnetCles || [], hacher = null } = {}) {
    // Le sceau couvre « contenu » et rien d'autre : un ajout à côté, ou dans le sceau, est une modification.
    const enPlus = Object.keys(f).some((k) => !["titan", "version", "sceau", "contenu"].includes(k)) || Object.keys(objet(f.sceau) || {}).some((k) => !SCEAU.includes(k));
    if (f.sceau === null || f.sceau === undefined) return { etat: "libre" };
    const s = objet(f.sceau), signature = deBase64(s?.signature, 64), le = instant(s?.le);
    if (!s || enPlus || !signature || !courte(signature) || !le || le !== s.le || s.algorithme !== ALGORITHME || !/^[0-9a-f]{16}$/.test(s.cle) || !/^[0-9a-f]{32}$/.test(s.compte) || !/^[0-9a-f]{128}$/.test(s.empreinte)) return { etat: "modifie" };
    if ((await empreinte(f.contenu, { nacl, hacher })) !== s.empreinte) return { etat: "modifie" };
    const dit = { le, empreinte: s.empreinte, cle: s.cle, compte: s.compte }, cle = cles.find((k) => k.id === s.cle), publique = cle && deBase64(cle.publique, 32);
    if (!cle || !publique) return { etat: "cle_inconnue", ...dit };
    if (!nacl.sign.detached.verify(message(s), signature, publique)) return { etat: "modifie" };
    return { etat: cle.perdue || (cle.jusque && le > cle.jusque) ? "cle_retiree" : "scelle", ...dit };
  }
  /** Pose le sceau. signer reçoit les octets à signer et rend la signature en base64url : lui seul touche la clé secrète.
      compte : la marque du compte, ou rien quand le serveur n'en donne pas.
      @param {any} contenu @param {{ cle: string, compte?: string|null, le?: number, signer: (m: Uint8Array) => string, nacl?: any, hacher?: any }} outils */
  async function sceller(contenu, { cle, compte, le = Date.now(), signer, nacl = root.nacl, hacher = null }) {
    const s = { algorithme: ALGORITHME, cle, le: String(instant(le)), compte: marque(compte) || SANS_MARQUE, empreinte: await empreinte(contenu, { nacl, hacher }) };
    return fichier(contenu, { ...s, signature: signer(message(s)) });
  }

  /* ---------- Réimporter ---------- */
  /** Ce qu'un carnet lu peut rendre. refus : « modifie », rien ne rentre. recentes : les trente derniers jours reviennent aussi, seulement pour
      un carnet intact du même compte. ailleurs : il vient d'un autre compte, et la personne confirme que ces séances sont les siennes. sansMarque :
      scellé quand le serveur ne donnait pas encore de marque ; rien ne dit de quel compte il vient, un carnet enregistré aujourd'hui le dira. Jamais d'XP, dans aucun cas : c'est le
      serveur qui le garantit, pas le sceau (public.titan_carnet_rows_v1).
      @param {{ etat: string, compte?: string }} verdict @param {unknown} mienne la marque de ce compte, donnée par le serveur */
  function reprise(verdict, mienne) {
    if (verdict.etat === "modifie") return { refus: "modifie", recentes: false, ailleurs: false, sansMarque: false };
    if (verdict.etat !== "scelle") return { refus: null, recentes: false, ailleurs: false, sansMarque: false };
    const sansMarque = marque(verdict.compte) === null, memes = !sansMarque && verdict.compte === mienne;
    return { refus: null, recentes: memes, ailleurs: !memes && !sansMarque, sansMarque };
  }
  /** Les séances du carnet telles que l'import les lit (js/core/history-migration.js), et ce que le serveur rendra en plus. */
  const seancesDe = (/** @type {any} */ f) => liste(f?.contenu?.seances);
  /** Les détails d'une séance du carnet, prêts à repartir. Sans accord sur les données de santé, elles restent dans le fichier.
      @param {any} s @param {{ sante?: boolean }} [options] */
  const pourImport = (s, { sante = true } = {}) => plein({ ...details(objet(s.details) || {}, sante), note: court(s.note, LIMITES.note), duration: nombre(s.minutes) });

  /** Les noms de TITAN, lus dans les modules déjà chargés (sports, mondes, Atlas). t : les phrases de l'Atlas ; sans elles, l'Atlas dit ses comptes.
      @param {{ t?: ((cle: string, valeurs?: any) => string)|null }} [options] */
  function nomsDe({ t = null } = {}) {
    const S = root.TitanSports, C = root.TitanCodex, P = root.TitanAtlasPartie, A = root.TitanAtlas;
    S?.ensure?.();
    const dire = (/** @type {() => string} */ f) => { try { const m = f(); return typeof m === "string" ? m : ""; } catch { return ""; } };
    const monde = (/** @type {unknown} */ id) => liste(C?.worlds).find((w) => w.id === id);
    return {
      sport: (/** @type {string} */ id) => S?.label?.(id) || id,
      mesure(/** @type {string} */ sport, /** @type {string} */ cle) {
        const champ = liste(S?.conf?.(sport)?.extraFields).find((f) => f.id === cle), nom = champ && root.TitanSportContracts?.named ? root.TitanSportContracts.named(sport, champ) : champ;
        return nom ? { nom: nom.label, unite: nom.unit } : null;
      },
      aventure(/** @type {any} */ brut) {
        const grade = liste(C?.ranks).filter((r) => r.level <= (nombre(brut?.profile?.level) || 1)).at(-1)?.name;
        const chapitres = liste(brut?.adventureRewards).map((r) => ({ le: instant(r.earned_at), monde: court(monde(r.world_id)?.name || r.world_id), chapitre: nombre(r.chapter), nom: court(liste(monde(r.world_id)?.chapters).find((x) => x.index === r.chapter)?.name) }))
          .sort((a, b) => String(a.le) < String(b.le) ? -1 : 1).map(plein);
        const atlas = objet(brut?.atlas), chronique = liste(atlas?.events).filter((e) => objet(e?.note)).map((e) => plein({ le: instant(e.at), texte: t && P && A?.paquets?.[e.region] ? court(dire(() => P.dire(A.paquets[e.region], e.note, t))) : "" })).filter((e) => e.texte);
        const balises = liste(atlas?.events).filter((e) => e?.note?.t === "balise").length;
        return plein({ grade: court(grade), chapitres, atlas: plein({ ouvert: court(objet(atlas?.state)?.opened, 10), balises: balises || undefined, chronique }) });
      },
    };
  }

  const api = { FORMAT, VERSION, ALGORITHME, LIMITES, SANTE, DETAILS, AIDE, composer, canonique, empreinte, marque, message, SANS_MARQUE, fichier, ecrire, estCarnet, lire, verifier, sceller, reprise, seancesDe, pourImport, nomsDe, instant, octets };
  root.TitanCarnetScelle = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(/** @type {any} */ (typeof window !== "undefined" ? window : globalThis));
