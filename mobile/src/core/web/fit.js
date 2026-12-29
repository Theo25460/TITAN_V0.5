/* TITAN · Lire un fichier FIT de montre, sur l'appareil (mission R9). Écrit d'après la description publique du format : aucun code de
   Garmin n'est repris ni livré. Ce fichier ne fait que décoder les octets en messages nommés ; ce qu'ils veulent dire pour une séance est
   dans js/core/activity-file.js. Même code sur le site et dans l'application (mobile/scripts/sync-web-core.mjs). Pur : rien n'est envoyé. */
(function (root) {
  "use strict";
  /** Les secondes entre 1970 et le 31/12/1989, début du calendrier FIT. En dessous de DATE_MIN, un temps compte depuis l'allumage de la montre. */
  const EPOCH = 631065600, DATE_MIN = 0x10000000;
  const MAX_MESSAGES = 250000;

  /* Type de base : [octets, lecture, valeur « rien »]. Un « z » veut dire que zéro n'est pas une valeur. */
  const BASE = {
    0: [1, "getUint8", 0xff], 1: [1, "getInt8", 0x7f], 2: [1, "getUint8", 0xff], 3: [2, "getInt16", 0x7fff], 4: [2, "getUint16", 0xffff],
    5: [4, "getInt32", 0x7fffffff], 6: [4, "getUint32", 0xffffffff], 7: [1, "getUint8", 0], 8: [4, "getFloat32", null], 9: [8, "getFloat64", null],
    10: [1, "getUint8", 0], 11: [2, "getUint16", 0], 12: [4, "getUint32", 0], 13: [1, "getUint8", 0xff],
  };
  const TEXTE = 7;

  /* Les messages lus, et dans chacun les champs lus : numéro → [nom, diviseur, décalage]. Tout le reste est sauté sans être interprété. */
  const DATE = 253;
  const MESSAGES = {
    0: ["file", { 0: ["type"], 1: ["manufacturer"], 4: ["created"] }],
    18: ["session", {
      2: ["start"], 5: ["sport"], 6: ["sub"], 7: ["elapsed", 1000], 8: ["timer", 1000], 9: ["distance", 100], 10: ["cycles"], 16: ["hr"], 17: ["hrMax"],
      18: ["cadence"], 19: ["cadenceMax"], 20: ["power"], 21: ["powerMax"], 22: ["ascent"], 23: ["descent"], 34: ["powerNormalized"], 43: ["stroke"],
      44: ["pool", 100], 47: ["lengths"],
    }],
    19: ["lap", { 2: ["start"], 24: ["trigger"] }],
    20: ["record", {
      0: ["lat"], 1: ["lon"], 2: ["altitude", 5, 500], 3: ["hr"], 4: ["cadence"], 5: ["distance", 100], 7: ["power"], 78: ["altitudeFine", 5, 500],
    }],
    21: ["event", { 0: ["event"], 1: ["kind"] }],
    34: ["activity", { 5: ["local"] }],
    101: ["length", { 2: ["start"], 4: ["timer", 1000], 5: ["strokes"], 7: ["stroke"], 12: ["kind"] }],
    225: ["set", { 0: ["duration", 1000], 3: ["reps"], 4: ["weight", 16], 5: ["kind"], 6: ["start"], 7: ["category"], 8: ["exercise"], 254: ["time"] }],
  };

  const CRC = [0x0000, 0xcc01, 0xd801, 0x1400, 0xf001, 0x3c00, 0x2800, 0xe401, 0xa001, 0x6c00, 0x7800, 0xb401, 0x5000, 0x9c01, 0x8801, 0x4400];
  /** Le contrôle écrit à la fin du fichier : il dit si un octet a changé. */
  function crc(octets, debut, fin) {
    let c = 0;
    for (let i = debut; i < fin; i++) {
      const o = octets[i];
      c = (c >> 4) ^ CRC[c & 15] ^ CRC[o & 15];
      c = (c >> 4) ^ CRC[c & 15] ^ CRC[(o >> 4) & 15];
    }
    return c;
  }

  const enOctets = (entree) => (entree instanceof Uint8Array ? entree : entree instanceof ArrayBuffer ? new Uint8Array(entree) : null);
  const signature = (o, i) => o[i + 8] === 0x2e && o[i + 9] === 0x46 && o[i + 10] === 0x49 && o[i + 11] === 0x54;
  /** Une valeur, ou rien quand la montre n'a rien écrit. Les listes gardent leur première valeur utile. */
  function valeur(vue, position, taille, type, petit) {
    const base = BASE[type & 31];
    if (!base || (type & 31) === TEXTE || taille < base[0] || taille % base[0]) return undefined;
    for (let i = 0; i < taille; i += base[0]) {
      const v = vue[base[1]](position + i, petit);
      if (Number.isFinite(v) && v !== base[2]) return v;
    }
    return undefined;
  }

  /** Un fichier peut en contenir plusieurs bout à bout : ils se lisent l'un après l'autre.
      Rend { ok, error, damaged, truncated, files: [{ file, session, lap, record, event, activity, length, set }] } ; dates en millisecondes. */
  function decode(entree) {
    const o = enOctets(entree), non = (error) => ({ ok: false, error, damaged: false, truncated: false, files: [] });
    if (!o || o.length < 14 || !signature(o, 0)) return non("format");
    const vue = new DataView(o.buffer, o.byteOffset, o.byteLength), files = [];
    let debut = 0, damaged = false, truncated = false, lus = 0;
    while (debut + 14 <= o.length && signature(o, debut)) {
      const entete = o[debut], annonce = vue.getUint32(debut + 4, true);
      if (entete < 12) break;
      const corps = debut + entete, fin = Math.min(o.length, corps + annonce);
      // Une montre éteinte trop tôt laisse une taille nulle ou un fichier coupé : ce qui est écrit se lit quand même.
      const coupe = !annonce || corps + annonce > o.length, jusque = annonce ? fin : o.length;
      if (!coupe && corps + annonce + 2 <= o.length) {
        const ecrit = vue.getUint16(corps + annonce, true);
        if (ecrit && ecrit !== crc(o, debut, corps + annonce)) damaged = true;
      }
      const sortie = { file: [], session: [], lap: [], record: [], event: [], activity: [], length: [], set: [] }, definitions = [];
      let p = corps, derniere = 0, manque = coupe;
      while (p < jusque) {
        const tete = o[p++];
        const compresse = (tete & 0x80) !== 0, local = compresse ? (tete >> 5) & 3 : tete & 15;
        if (!compresse && tete & 0x40) {
          if (p + 5 > jusque) { manque = true; break; }
          const petit = o[p + 1] === 0, n = o[p + 4], champs = [];
          const message = vue.getUint16(p + 2, petit);
          p += 5;
          if (p + n * 3 > jusque) { manque = true; break; }
          let taille = 0;
          for (let i = 0; i < n; i++, p += 3) {
            const connu = MESSAGES[message]?.[1][o[p]] || (o[p] === DATE && MESSAGES[message] ? ["time"] : null);
            if (connu || o[p] === DATE) champs.push({ nom: connu ? connu[0] : "time", diviseur: connu?.[1] || 1, decalage: connu?.[2] || 0, position: taille, taille: o[p + 1], type: o[p + 2] });
            taille += o[p + 1];
          }
          if (tete & 0x20) {
            const m = o[p++] || 0;
            if (p + m * 3 > jusque) { manque = true; break; }
            for (let i = 0; i < m; i++, p += 3) taille += o[p + 1];
          }
          definitions[local] = { nom: MESSAGES[message]?.[0] || "", petit, champs, taille };
          continue;
        }
        const d = definitions[local];
        if (!d) { damaged = true; break; }
        if (p + d.taille > jusque) { manque = true; break; }
        if (++lus > MAX_MESSAGES) return non("long");
        const lu = {};
        for (const c of d.champs) {
          const v = valeur(vue, p + c.position, c.taille, c.type, d.petit);
          if (v !== undefined) lu[c.nom] = v / c.diviseur - c.decalage;
        }
        p += d.taille;
        if (compresse) {
          const ecart = tete & 31;
          lu.time = derniere + ((ecart - (derniere & 31)) & 31);
        }
        if (lu.time !== undefined) derniere = lu.time;
        if (!d.nom) continue;
        // « local » est l'heure de la montre au même instant que « time » : leur écart est son fuseau (js/core/activity-file.js).
        for (const cle of ["time", "start", "created", "local"]) if (lu[cle] !== undefined) lu[cle] = lu[cle] >= DATE_MIN ? (lu[cle] + EPOCH) * 1000 : undefined;
        sortie[d.nom].push(lu);
      }
      // Une taille nulle n'est pas une fin perdue : le bilan, écrit en dernier, dit que la montre a eu le temps de finir.
      if (annonce ? manque : !sortie.session.length) truncated = true;
      files.push(sortie);
      if (coupe) break;
      debut = corps + annonce + 2;
    }
    return files.length ? { ok: true, error: "", damaged, truncated, files } : non("format");
  }

  const api = { decode, crc };
  root.TitanFit = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
