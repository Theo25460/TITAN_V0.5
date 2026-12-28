/* TITAN · Le fuseau d'une séance importée (mission F27). Un fichier, une montre ou un export donne un instant ; le jour où la séance compte
   dépend de l'heure qu'il était là où elle a eu lieu (js/training-store.js, dayOf). Ce fichier choisit ce fuseau et garde d'où il vient :
     file    le fichier ou la montre écrit son décalage : su ;
     track   le lieu du départ, lu dans le tracé, sur l'appareil : su, à la précision d'une table de lieux ;
     chosen  la personne l'a choisi, ou la séance l'avait déjà (une correction ne la change pas de jour) ;
     device  rien ne le dit, c'est celui de l'appareil : supposé, et l'écran le dit.
   Même code sur le site et dans l'application (mobile/scripts/sync-web-core.mjs). Pur : aucun envoi, aucun écran. */
(function (root) {
  "use strict";
  const MAISON = "Europe/Paris", QUART = 900000, HEURE = 3600000;
  const SOURCES = ["file", "track", "chosen", "device"];
  /** Les noms que le serveur accepte : la règle de js/training-store.js et de private.titan_session_zone. */
  const NOM = /^(?:UTC|GMT|[A-Za-z_]+(?:\/[A-Za-z_-]+){1,2}|Etc\/GMT(?:\+(?:\d|1[0-2])|-(?:\d|1[0-4])))$/;
  /** Les fuseaux proposés à la main, et leur nom de lieu. L'outre-mer d'abord : c'est là que le jour se trompait. */
  const LIEUX = [
    ["Europe/Paris", "Paris"], ["America/Martinique", "Martinique"], ["America/Guadeloupe", "Guadeloupe"], ["America/Cayenne", "Guyane"], ["Indian/Reunion", "La Réunion"], ["Indian/Mayotte", "Mayotte"],
    ["Pacific/Noumea", "Nouvelle-Calédonie"], ["Pacific/Tahiti", "Tahiti"], ["Pacific/Marquesas", "Îles Marquises"], ["America/Miquelon", "Saint-Pierre-et-Miquelon"], ["Pacific/Wallis", "Wallis-et-Futuna"],
    ["Europe/London", "Londres"], ["Europe/Lisbon", "Lisbonne"], ["Europe/Brussels", "Bruxelles"], ["Europe/Zurich", "Zurich"], ["Europe/Berlin", "Berlin"], ["Europe/Athens", "Athènes"], ["Africa/Casablanca", "Maroc"],
    ["Africa/Tunis", "Tunis"], ["Africa/Dakar", "Dakar"], ["Africa/Abidjan", "Abidjan"], ["America/Montreal", "Montréal"], ["America/New_York", "New York"], ["America/Chicago", "Chicago"], ["America/Denver", "Denver"],
    ["America/Los_Angeles", "Los Angeles"], ["America/Sao_Paulo", "São Paulo (Brésil)"], ["Asia/Dubai", "Dubaï"], ["Asia/Kolkata", "Inde"], ["Asia/Bangkok", "Bangkok"], ["Asia/Shanghai", "Chine"], ["Asia/Tokyo", "Tokyo"],
    ["Australia/Sydney", "Sydney"], ["Pacific/Auckland", "Auckland"], ["UTC", "UTC"],
  ];
  /** Un décalage qui n'est pas d'une heure ronde n'a pas de nom « Etc/GMT » : le premier fuseau qui le porte à cet instant. */
  const DEMI_HEURES = ["Asia/Kolkata", "Asia/Kathmandu", "Asia/Tehran", "Asia/Kabul", "Asia/Yangon", "Australia/Darwin", "Australia/Adelaide", "America/St_Johns", "Pacific/Marquesas", "Australia/Eucla", "Pacific/Chatham", "Australia/Lord_Howe"];

  const horloges = new Map();
  function horlogeDe(zone) {
    if (!horloges.has(zone)) {
      let h = null;
      try { if (typeof zone === "string" && NOM.test(zone)) h = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }); } catch { /* fuseau inconnu de l'appareil */ }
      horloges.set(zone, h);
    }
    return horloges.get(zone);
  }
  /** Un nom que le serveur et cet appareil connaissent tous les deux. */
  const valide = (zone) => Boolean(horlogeDe(zone));
  /** Les minutes d'avance sur UTC dans ce fuseau, à cet instant ; null quand l'appareil ne sait pas. */
  function decalage(zone, ms) {
    const h = horlogeDe(zone);
    if (!h || !Number.isFinite(ms)) return null;
    const quart = Math.floor(ms / QUART) * QUART, p = {};
    for (const x of h.formatToParts(new Date(quart))) p[x.type] = Number(x.value);
    const n = (Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute) - quart) / 60000;
    return Number.isFinite(n) ? n : null;
  }
  /** Le fuseau de cet appareil, sous un nom que le serveur accepte. */
  function appareil() {
    let zone = "";
    try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { /* moteur sans fuseau */ }
    return valide(zone) ? zone : MAISON;
  }

  const DECALAGE_MIN = -720, DECALAGE_MAX = 840;
  /** Un décalage utilisable, en minutes : un quart d'heure rond, entre UTC−12 et UTC+14. */
  const decalageSur = (v) => (typeof v === "number" && Number.isFinite(v) && v % 15 === 0 && v >= DECALAGE_MIN && v <= DECALAGE_MAX ? v : null);
  /** Un fuseau qui porte ce décalage à cet instant : le nom préféré s'il convient, sinon le décalage seul. */
  function nomDuDecalage(minutes, ms, preferes) {
    const connu = preferes.find((z) => valide(z) && decalage(z, ms) === minutes);
    if (connu) return connu;
    if (minutes % 60) return DEMI_HEURES.find((z) => decalage(z, ms) === minutes) || null;
    const zone = minutes ? `Etc/GMT${minutes > 0 ? "-" : "+"}${Math.abs(minutes) / 60}` : "UTC";
    return valide(zone) ? zone : null;
  }

  /** Le premier point du tracé d'une partie de js/core/activity-file.js : [latitude, longitude], ou null. */
  const depart = (partie) => partie?.previewSegments?.find((s) => s.length)?.[0] || null;
  /* La table des lieux se trompe parfois de quelques kilomètres près d'une frontière. Autour du départ, un seul lieu à l'heure de l'appareil
     suffit à garder celle-ci : on ne change de fuseau que lorsque le tracé est franchement ailleurs. */
  const AUTOUR_KM = 25;
  function lieuDe(point, chercher, ms, minutesAppareil) {
    const [lat, lon] = Array.isArray(point) ? point : [];
    if (typeof chercher !== "function" || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180 || (!lat && !lon)) return null;
    const ici = (a, b) => { try { const z = chercher(Math.max(-90, Math.min(90, a)), ((b + 540) % 360) - 180); return valide(z) ? z : null; } catch { return null; } };
    const zone = ici(lat, lon);
    if (!zone || decalage(zone, ms) === minutesAppareil) return zone;
    const d = AUTOUR_KM / 111, e = d / Math.max(0.1, Math.cos((lat * Math.PI) / 180));
    const frontiere = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [0.7, -0.7], [-0.7, 0.7], [-0.7, -0.7]].some(([i, j]) => { const z = ici(lat + i * d, lon + j * e); return z && decalage(z, ms) === minutesAppareil; });
    return frontiere ? null : zone;
  }

  /** Le fuseau d'une séance importée. ms : son instant. decalage : les minutes écrites par le fichier ou la montre ; un zéro ne prouve rien,
      beaucoup écrivent UTC partout : il ne compte que s'il est aussi l'heure de l'appareil. depart : le premier point
      du tracé. chercher(lat, lon) : la table des lieux, si elle est chargée. appareil : le fuseau de cet appareil.
      Rend { zone, source }, toujours un fuseau que le serveur accepte. */
  function choisir({ ms, decalage: ecrit, depart: point, chercher, appareil: ici } = {}) {
    const maison = valide(ici) ? ici : MAISON, minutes = decalage(maison, ms), dit = decalageSur(ecrit);
    if (dit !== null && dit === minutes) return { zone: maison, source: "file" };
    const lieu = lieuDe(point, chercher, ms, minutes);
    if (dit) {
      const zone = nomDuDecalage(dit, ms, [lieu]);
      if (zone) return { zone, source: "file" };
    }
    if (lieu) return { zone: decalage(lieu, ms) === minutes ? maison : lieu, source: "track" };
    return { zone: maison, source: "device" };
  }
  /** La table des lieux sert-elle pour ce fichier ? Non quand le décalage écrit est déjà celui de l'appareil. */
  const lieuUtile = ({ ms, decalage: ecrit, depart: point, appareil: ici }) => Boolean(point) && Number.isFinite(ms) && !(decalageSur(ecrit) !== null && ecrit === decalage(valide(ici) ? ici : MAISON, ms));

  const deux = (n) => String(n).padStart(2, "0");
  /** Ce que disait l'horloge du lieu à cet instant : { date: "2026-10-18", heure: "20:30" }. */
  function horloge(ms, zone) {
    const d = new Date(ms + (decalage(zone, ms) ?? 0) * 60000);
    return Number.isFinite(d.getTime()) ? { date: d.toISOString().slice(0, 10), heure: `${deux(d.getUTCHours())}:${deux(d.getUTCMinutes())}` } : { date: "", heure: "" };
  }
  /** L'instant d'une date et d'une heure lues sur l'horloge de ce lieu ; midi sans heure ; null si la date n'existe pas. Une heure sautée au
      printemps avance, une heure répétée à l'automne prend la première, comme new Date() le fait pour l'appareil. */
  function instant(date, heure, zone) {
    const j = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date || "")), h = /^(\d{1,2}):(\d{2})/.exec(heure || "12:00");
    if (!j || !h) return null;
    const mur = Date.UTC(Number(j[1]), Number(j[2]) - 1, Number(j[3]), Number(h[1]), Number(h[2]));
    if (new Date(mur).toISOString().slice(0, 10) !== `${j[1]}-${j[2]}-${j[3]}` || Number(h[2]) > 59) return null;
    const avant = decalage(zone, mur - 12 * HEURE) ?? 0, apres = decalage(zone, mur + 12 * HEURE) ?? 0;
    const justes = [avant, apres].map((n) => mur - n * 60000).filter((t) => t + (decalage(zone, t) ?? 0) * 60000 === mur);
    return justes.length ? Math.min(...justes) : mur - avant * 60000;
  }

  const noms = new Map(LIEUX);
  /** « UTC−4 », « UTC+5:30 ». */
  function libelleDecalage(zone, ms) {
    const n = decalage(zone, ms);
    if (!n) return "UTC";
    const m = Math.abs(n);
    return `UTC${n < 0 ? "−" : "+"}${Math.floor(m / 60)}${m % 60 ? `:${deux(m % 60)}` : ""}`;
  }
  /** Le lieu d'un fuseau, sans son décalage ; vide quand il n'est qu'un décalage. nommer(zone) : le nom d'une autre langue. */
  const lieu = (zone, nommer) => (/^(?:Etc\/|UTC$|GMT$)/.test(zone) ? "" : nommer?.(zone) || noms.get(zone) || zone.split("/").pop().replace(/_/g, " "));
  /** Le lieu dans une phrase française : « de Paris », « de la Martinique », « d’Athènes » ; vide quand le fuseau n'est qu'un décalage. */
  const ARTICLES = { "America/Martinique": "de la ", "America/Guadeloupe": "de la ", "America/Cayenne": "de la ", "Pacific/Noumea": "de la ", "Pacific/Marquesas": "des ", "Africa/Casablanca": "du ", "Asia/Kolkata": "de l’", "Asia/Shanghai": "de la " };
  function duLieu(zone) {
    const nom = lieu(zone);
    return nom && `${ARTICLES[zone] || (/^[AEIOUÀÂÉÈÊÎÔ]/.test(nom) ? "d’" : "de ")}${nom}`;
  }
  /** « Martinique (UTC−4) », avec le décalage de ce jour-là. */
  function libelle(zone, ms, nommer) {
    const nom = lieu(zone, nommer), n = libelleDecalage(zone, ms);
    return nom ? `${nom} (${n})` : n;
  }

  const api = { SOURCES, LIEUX, valide, decalage, appareil, depart, choisir, lieuUtile, horloge, instant, libelle, lieu, duLieu };
  root.TitanFuseau = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
