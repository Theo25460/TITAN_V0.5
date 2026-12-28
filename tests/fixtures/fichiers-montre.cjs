/* Des fichiers de montre fabriqués pour les essais : aucun vrai parcours, aucune vraie personne. Sert au site et à mobile/. */
"use strict";
const { crc } = require("../../js/core/fit.js");
const EPOCH = 631065600;
const TYPES = { u8: [0x02, 1, "setUint8", 0xff], enum: [0x00, 1, "setUint8", 0xff], s8: [0x01, 1, "setInt8", 0x7f], u16: [0x84, 2, "setUint16", 0xffff], s32: [0x85, 4, "setInt32", 0x7fffffff], u32: [0x86, 4, "setUint32", 0xffffffff] };
/* message : numéro, puis { nom: [champ, type, multiplicateur, décalage] } */
const MESSAGES = {
  file: [0, { type: [0, "enum"], manufacturer: [1, "u16"], created: [4, "date"] }],
  session: [18, { time: [253, "date"], start: [2, "date"], sport: [5, "enum"], sub: [6, "enum"], elapsed: [7, "u32", 1000], timer: [8, "u32", 1000], distance: [9, "u32", 100], hr: [16, "u8"], hrMax: [17, "u8"], cadence: [18, "u8"], power: [20, "u16"], powerMax: [21, "u16"], ascent: [22, "u16"], descent: [23, "u16"], powerNormalized: [34, "u16"], stroke: [43, "enum"], pool: [44, "u16", 100], lengths: [47, "u16"] }],
  record: [20, { time: [253, "date"], lat: [0, "s32", 2 ** 31 / 180], lon: [1, "s32", 2 ** 31 / 180], altitude: [2, "u16", 5, 500], hr: [3, "u8"], cadence: [4, "u8"], distance: [5, "u32", 100], power: [7, "u16"] }],
  lap: [19, { time: [253, "date"], start: [2, "date"], elapsed: [7, "u32", 1000], timer: [8, "u32", 1000], distance: [9, "u32", 100], trigger: [24, "enum"] }],
  event: [21, { time: [253, "date"], event: [0, "enum"], kind: [1, "enum"] }],
  activity: [34, { time: [253, "date"], local: [5, "date"] }],
  length: [101, { time: [253, "date"], start: [2, "date"], elapsed: [3, "u32", 1000], timer: [4, "u32", 1000], strokes: [5, "u16"], stroke: [7, "enum"], kind: [12, "enum"] }],
  set: [225, { time: [254, "date"], duration: [0, "u32", 1000], reps: [3, "u16"], weight: [4, "u16", 16], kind: [5, "u8"], start: [6, "date"], category: [7, "u16"], exercise: [8, "u16"] }],
};

/** messages : [["session", { … }], …], dates en millisecondes. gros : octets de poids fort d'abord, comme certaines montres. */
function fit(messages, { gros = false, crcFaux = false } = {}) {
  const octets = [], n16 = (v) => (gros ? [v >> 8, v & 255] : [v & 255, v >> 8]);
  let precedent = "";
  for (const [nom, valeurs] of messages) {
    const [numero, champs] = MESSAGES[nom], cles = Object.keys(champs), forme = nom;
    if (forme !== precedent) {
      octets.push(0x40, 0, gros ? 1 : 0, ...n16(numero), cles.length);
      for (const c of cles) { const t = TYPES[champs[c][1] === "date" ? "u32" : champs[c][1]]; octets.push(champs[c][0], t[1], t[0]); }
      precedent = forme;
    }
    octets.push(0);
    for (const c of cles) {
      const [, type, facteur = 1, decalage = 0] = champs[c], t = TYPES[type === "date" ? "u32" : type], v = valeurs[c];
      const brut = v === undefined || v === null ? t[3] : type === "date" ? Math.round(v / 1000) - EPOCH : Math.round((v + decalage) * facteur);
      const vue = new DataView(new ArrayBuffer(t[1]));
      vue[t[2]](0, brut, !gros);
      octets.push(...new Uint8Array(vue.buffer));
    }
  }
  const tout = new Uint8Array(14 + octets.length + 2), vue = new DataView(tout.buffer);
  tout.set([14, 0x20, 0, 0, 0, 0, 0, 0, 0x2e, 0x46, 0x49, 0x54]);
  vue.setUint16(2, 2140, true); vue.setUint32(4, octets.length, true); vue.setUint16(12, crc(tout, 0, 12), true);
  tout.set(octets, 14);
  vue.setUint16(tout.length - 2, crc(tout, 0, tout.length - 2) ^ (crcFaux ? 0x55 : 0), true);
  return tout;
}

const T0 = Date.UTC(2026, 9, 29, 7);
const PAS = 3 / 111195;
/** Des relevés d'un par seconde vers le nord, à 3 m par seconde. */
const releves = (n, { debut = T0, base = 0, gps = true, hr = 150, cadence = 84, power, vitesse = 3, lat = 45, lon = 6 } = {}) =>
  Array.from({ length: n }, (_, i) => ["record", { time: debut + i * 1000, ...(gps ? { lat: lat + (i * vitesse) / 111195, lon } : {}), altitude: 100 + i * 0.02, hr, cadence, power, distance: base + i * vitesse }]);
const entete = ["file", { type: 4, manufacturer: 1, created: T0 }];
const bilan = (o) => ["session", { time: (o.start ?? T0) + (o.elapsed ?? o.timer) * 1000, start: T0, elapsed: o.timer, ...o }];

const course = (n = 1201, options) => fit([entete, ...releves(n), bilan({ sport: 1, sub: 0, timer: n - 1, distance: (n - 1) * 3, hr: 151, hrMax: 172, cadence: 85, ascent: 24, descent: 0 })], options);
const tapis = () => fit([entete, ...releves(1801, { gps: false }), bilan({ sport: 1, sub: 1, timer: 1800, distance: 5400, hr: 145, cadence: 83 })]);
/** 40 longueurs de 25 m : 30 s et 12 mouvements chacune, avec un repos toutes les dix. */
const piscine = () => {
  const longueurs = [];
  let t = T0;
  for (let i = 0; i < 40; i++) {
    longueurs.push(["length", { start: t, time: t + 30000, elapsed: 30, timer: 30, strokes: 12, stroke: i < 30 ? 0 : 2, kind: 1 }]);
    t += 30000;
    if (i % 10 === 9) { longueurs.push(["length", { start: t, time: t + 20000, elapsed: 20, timer: 20, kind: 0 }]); t += 20000; }
  }
  return fit([entete, ...longueurs, bilan({ sport: 5, sub: 17, timer: 1280, distance: 1000, hr: 132, cadence: 24, stroke: 5, pool: 25, lengths: 40 })]);
};
const serie = (o) => ["set", { kind: 1, ...o }];
const muscu = () => fit([entete,
  serie({ start: T0, duration: 40, reps: 10, weight: 60, category: 0, exercise: 1 }), serie({ kind: 0, start: T0 + 40000, duration: 90 }),
  serie({ start: T0 + 130000, duration: 38, reps: 8, weight: 62.5, category: 0, exercise: 1 }), serie({ start: T0 + 300000, duration: 45, reps: 12, category: 21, exercise: 38 }),
  serie({ start: T0 + 420000, duration: 60, category: 19, exercise: 43 }), serie({ start: T0 + 600000, duration: 30, reps: 15, weight: 20 }), serie({ start: T0 + 700000, duration: 300, category: 2 }),
  bilan({ sport: 10, sub: 20, timer: 2700, elapsed: 3000, hr: 118 })]);
/** Natation, transition, vélo, transition, course : l'ordre des bilans peut être celui de l'épreuve ou l'inverse. */
const triathlon = (inverse = false) => {
  const etapes = [{ sport: 5, sub: 18, s: 600, m: 750, hr: 140 }, { sport: 3, sub: 34, s: 90, m: 60 }, { sport: 2, sub: 7, s: 2400, m: 20000, hr: 150, cadence: 88, power: 210, powerMax: 480 }, { sport: 3, sub: 32, s: 60, m: 40 }, { sport: 1, sub: 0, s: 1500, m: 5000, hr: 165, cadence: 88 }];
  const messages = [], bilans = [];
  let t = T0, base = 0;
  for (const e of etapes) {
    messages.push(...releves(e.s, { debut: t, base, vitesse: e.m / e.s, hr: e.hr || 145, cadence: e.cadence, power: e.power }));
    bilans.push(bilan({ start: t, sport: e.sport, sub: e.sub, timer: e.s, distance: e.m, hr: e.hr, cadence: e.cadence, power: e.power, powerMax: e.powerMax }));
    t += e.s * 1000; base += e.m;
  }
  return fit([entete, ...messages, ...(inverse ? bilans.reverse() : bilans)]);
};
const parcours = () => fit([["file", { type: 6, created: T0 }], ...releves(50)]);

const iso = (ms) => new Date(ms).toISOString();
/** TCX : des tours de n secondes. gps faux : une séance de tapis ou de bassin. */
function tcx({ sport = "Running", tours = [600, 600], gps = true, vitesse = 3, hr = 148, ext = true, pause = 0 } = {}) {
  let t = T0, i = 0;
  const laps = tours.map((n) => {
    const points = Array.from({ length: n }, (_, k) => { const x = `<Trackpoint><Time>${iso(t + k * 1000)}</Time>${gps ? `<Position><LatitudeDegrees>${45 + (i + k) * PAS}</LatitudeDegrees><LongitudeDegrees>6</LongitudeDegrees></Position><AltitudeMeters>${100 + (i + k) * 0.02}</AltitudeMeters>` : ""}<DistanceMeters>${(i + k) * vitesse}</DistanceMeters><HeartRateBpm><Value>${hr}</Value></HeartRateBpm>${ext ? "<Extensions><ns3:TPX><ns3:Speed>3</ns3:Speed><ns3:RunCadence>86</ns3:RunCadence><ns3:Watts>250</ns3:Watts></ns3:TPX></Extensions>" : ""}</Trackpoint>`; return x; }).join("");
    const lap = `<Lap StartTime="${iso(t)}"><TotalTimeSeconds>${n}</TotalTimeSeconds><DistanceMeters>${n * vitesse}</DistanceMeters><AverageHeartRateBpm><Value>${hr}</Value></AverageHeartRateBpm><MaximumHeartRateBpm><Value>${hr + 20}</Value></MaximumHeartRateBpm><Intensity>Active</Intensity><TriggerMethod>Distance</TriggerMethod><Track>${points}</Track></Lap>`;
    t += (n + pause) * 1000; i += n;
    return lap;
  }).join("");
  return `<?xml version="1.0" encoding="UTF-8"?><TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2" xmlns:ns3="http://www.garmin.com/xmlschemas/ActivityExtension/v2"><Activities><Activity Sport="${sport}"><Id>${iso(T0)}</Id>${laps}<Creator><Name>Montre d’essai</Name></Creator></Activity></Activities></TrainingCenterDatabase>`;
}
/** GPX : le même effort que course(). */
const gpx = (n = 1201, { type = "running", ext = "" } = {}) => `<?xml version="1.0"?><gpx version="1.1"><trk><type>${type}</type><trkseg>${Array.from({ length: n }, (_, i) => `<trkpt lat="${45 + i * PAS}" lon="6"><ele>${100 + i * 0.02}</ele><time>${iso(T0 + i * 1000)}</time>${ext}</trkpt>`).join("")}</trkseg></trk></gpx>`;

/* Mission F27 : la même course de dix minutes, à une heure et en un lieu choisis, dans les trois formats. decalage : les minutes d'avance sur
   UTC que le fichier écrit lui-même ; sans lui, le fichier ne donne que l'heure UTC. ici : [latitude, longitude], ou rien pour un tapis. */
const local = (ms, decalage) => (decalage === undefined ? iso(ms) : `${iso(ms + decalage * 60000).slice(0, 19)}${decalage < 0 ? "-" : "+"}${String(Math.floor(Math.abs(decalage) / 60)).padStart(2, "0")}:${String(Math.abs(decalage) % 60).padStart(2, "0")}`);
const ailleurs = {
  gpx: ({ debut, ici, decalage }) => `<?xml version="1.0"?><gpx version="1.1"><metadata><time>${iso(debut - 60000)}</time></metadata><trk><type>running</type><trkseg>${Array.from({ length: 601 }, (_, i) => `<trkpt lat="${ici[0] + i * PAS}" lon="${ici[1]}"><ele>10</ele><time>${local(debut + i * 1000, decalage)}</time></trkpt>`).join("")}</trkseg></trk></gpx>`,
  tcx: ({ debut, ici, decalage }) => `<?xml version="1.0"?><TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2"><Activities><Activity Sport="Running"><Id>${local(debut, decalage)}</Id><Lap StartTime="${local(debut, decalage)}"><TotalTimeSeconds>600</TotalTimeSeconds><DistanceMeters>1800</DistanceMeters><TriggerMethod>Manual</TriggerMethod><Track>${Array.from({ length: 601 }, (_, i) => `<Trackpoint><Time>${local(debut + i * 1000, decalage)}</Time>${ici ? `<Position><LatitudeDegrees>${ici[0] + i * PAS}</LatitudeDegrees><LongitudeDegrees>${ici[1]}</LongitudeDegrees></Position>` : ""}<DistanceMeters>${i * 3}</DistanceMeters></Trackpoint>`).join("")}</Track></Lap></Activity></Activities></TrainingCenterDatabase>`,
  fit: ({ debut, ici, decalage }) => fit([["file", { type: 4, manufacturer: 1, created: debut }], ...releves(601, { debut, gps: Boolean(ici), lat: ici?.[0], lon: ici?.[1] }), ["session", { time: debut + 600000, start: debut, elapsed: 600, timer: 600, sport: 1, sub: ici ? 0 : 1, distance: 1800 }],
    ...(decalage === undefined ? [] : [["activity", { time: debut + 600000, local: debut + 600000 + decalage * 60000 }]])]),
};

module.exports = { ailleurs, T0, fit, releves, entete, bilan, serie, course, tapis, piscine, muscu, triathlon, parcours, tcx, gpx };
