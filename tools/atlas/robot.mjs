// Le robot de l'Atlas : il joue une région entière avec le vrai moteur, sans humain (mission N5).
//   node tools/atlas/robot.mjs            → les huit profils de l'étude, région 1, puis une année
// Il sert aux essais (tests/atlas-moteur.test.mjs), à la comparaison avec le serveur (tests/atlas-parite.test.mjs) et au réglage des coûts.
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
export const Atlas = require("../../js/core/atlas-moteur.js");
export const AUBE = require("../../js/core/atlas-aube.js");

/** Un hasard rejouable : la même graine donne la même partie. */
export function hasard(graine) {
  let s = graine | 0;
  return () => ((s = (Math.imul(s ^ (s >>> 15), 1 | s) + 0x6d2b79f5) | 0), ((s ^ (s >>> 14)) >>> 0) / 4294967296);
}

/** Les huit profils sportifs de l'étude (tableau 5). « jours(semaine) » : jours actifs de la semaine. */
const irregulier = hasard(24425);
const TIRAGES = Array.from({ length: 60 }, () => Math.floor(irregulier() * 5));
export const PROFILS = [
  { nom: "Débutant, 2 × 25 min", minutes: 25, jours: () => 2 },
  { nom: "Yoga, 3 × 45 min", minutes: 45, jours: () => 3 },
  { nom: "Handisport, 3 × 20 min", minutes: 20, jours: () => 3 },
  { nom: "Musculation, 4 × 60 min", minutes: 60, jours: () => 4 },
  { nom: "Cyclisme, 5 × 100 min", minutes: 100, jours: () => 5 },
  { nom: "Ultra-trail, 7 × 120 min", minutes: 120, jours: () => 7 },
  { nom: "Irrégulier, 0 à 4 séances", minutes: 40, jours: (s) => TIRAGES[s] },
  { nom: "3 séances, arrêt de 8 semaines", minutes: 45, jours: (s) => (s >= 12 && s < 20 ? 0 : 3) },
];

/** Toutes les suites de gestes d'une épreuve : combien franchissent, combien sont reconnues, la chance d'un joueur au hasard. */
export function explorer(ep, outil = null) {
  const vus = new Map();
  const f = (e) => {
    const fin = Atlas.issue(ep, e);
    if (fin) return { franchi: +(fin === "franchi"), reconnu: +(fin === "reconnu"), chance: +(fin !== "rate"), court: fin === "rate" ? null : [] };
    const cle = JSON.stringify(e);
    if (vus.has(cle)) return vus.get(cle);
    const permis = Atlas.GESTES.filter((g) => Atlas.permis(ep, e, g)), r = { franchi: 0, reconnu: 0, chance: 0, court: null };
    for (const g of permis) {
      const x = f(Atlas.epreuveTour(ep, e, g));
      r.franchi += x.franchi; r.reconnu += x.reconnu; r.chance += x.chance / permis.length;
      if (x.court && (!r.court || x.court.length + 1 < r.court.length)) r.court = [g, ...x.court];
    }
    vus.set(cle, r);
    return r;
  };
  return f(Atlas.epreuveDebut(ep, outil));
}
/** Une suite gagnante qui finit de la façon voulue, si elle existe. */
export function gagner(ep, outil = null, voulu = null) {
  const morts = new Set();
  const f = (e) => {
    const fin = Atlas.issue(ep, e);
    if (fin) return fin !== "rate" && (!voulu || fin === voulu) ? [] : null;
    const cle = JSON.stringify(e);
    if (morts.has(cle)) return null;
    for (const g of Atlas.GESTES) if (Atlas.permis(ep, e, g)) {
      const x = f(Atlas.epreuveTour(ep, e, g));
      if (x) return [g, ...x];
    }
    morts.add(cle);
    return null;
  };
  return f(Atlas.epreuveDebut(ep, outil));
}

/** Les 81 réactions fixes : toujours le même geste devant la même annonce (rafale, calme, regard, ronces), souffler quand le souffle manque. */
export function reactions() {
  const G = ["avancer", "tenir", "souffler"], out = [];
  for (const rafale of G) for (const calme of G) for (const regard of G) for (const ronces of G) {
    const choix = { rafale, calme, regard, ronces };
    out.push({ nom: `${rafale} ${calme} ${regard} ${ronces}`, jouer(ep) {
      let e = Atlas.epreuveDebut(ep), fin = null;
      while (!(fin = Atlas.issue(ep, e))) { const g = choix[Atlas.annonce(ep, e.tour)]; e = Atlas.epreuveTour(ep, e, Atlas.permis(ep, e, g) ? g : "souffler"); }
      return fin;
    } });
  }
  return out;
}

/** Le chemin le moins cher vers chaque lieu joignable, premier pas compris. */
export function routes(pack, s) {
  const depart = Atlas.sorties(pack, s).length ? Atlas.ici(pack, s).lieu : null, d = { [depart]: { cout: 0, pas: [] } }, file = [depart];
  while (file.length) {
    file.sort((x, y) => d[x].cout - d[y].cout || d[x].pas.length - d[y].pas.length);
    const u = file.shift();
    for (const o of Atlas.sorties(pack, s, u)) {
      if (!o.ok) continue;
      const c = d[u].cout + o.cout;
      if (!d[o.vers] || c < d[o.vers].cout) { d[o.vers] = { cout: c, pas: [...d[u].pas, o.id] }; file.push(o.vers); }
    }
  }
  return d;
}

/** Ce qu'il reste à faire à un lieu, dans l'ordre où le robot le ferait. Rend des actions prêtes à jouer. */
function aFaire(pack, s, style) {
  const g = Atlas.gestes(pack, s), out = [], lieu = Atlas.ici(pack, s).lieu;
  for (const id of g.scenes) {
    const r = Atlas.reponses(pack, s, id).filter((x) => !x.attendre), choix = r[style.choix % r.length] || r[0];
    if (!choix || (choix.cout && !style.complet && !choix.construire)) continue;
    out.push({ cout: choix.cout, action: choix.construire ? { v: "construire", ouvrage: choix.construire[0], choix: choix.construire[1] } : { v: "parler", scene: id, choix: choix.id } });
  }
  if (g.epreuve && !g.epreuve.issue && (style.complet || pack.lieux[lieu].balise)) {
    const ep = pack.epreuves[g.epreuve.id];
    out.push({ cout: g.epreuve.cout, action: { v: "tenter", gestes: gagner(ep, s.outil, style.choix % 2 ? "reconnu" : "franchi") || gagner(ep, s.outil) } });
  }
  for (const o of g.ouvrages) if (!o.fait && o.ok && (style.complet || ["puits", "pont", "barque"].includes(o.id)))
    out.push({ cout: o.cout, action: { v: "construire", ouvrage: o.id, ...(o.choix ? { choix: o.choix[style.choix % o.choix.length] } : {}) } });
  if (g.balise?.ok) out.push({ cout: g.balise.cout, action: { v: "allumer" } });
  return out;
}

/** Une partie : le robot joue tout ce que son Élan permet et s'arrête quand il lui en manque. Rend les actions jouées et leur coût. */
export function jouer(pack, etat, style) {
  let s = etat;
  const joue = [], faire = (action) => { const r = Atlas.agir(pack, s, action); s = r.etat; joue.push({ action, cout: r.cout, evenements: r.evenements }); };
  for (let garde = 0; garde < 2000; garde++) {
    if (Atlas.rangsLibres(s)) {
      const savoir = style.savoirs.find((k) => s.savoirs[k] < Atlas.RANG_MAX);
      faire({ v: "equiper", savoir });
      continue;
    }
    if (style.lanterne && !s.talisman && s.objets.includes("lanterne")) { faire({ v: "equiper", talisman: "lanterne" }); continue; }
    const ici = aFaire(pack, s, style);
    if (ici.length) {
      if (ici[0].cout > s.elan) return { etat: s, joue, manque: true };
      faire(ici[0].action);
      continue;
    }
    // Rien ici : aller au plus proche lieu où il reste quelque chose, chemins compris quand on veut tout voir.
    const d = routes(pack, s), but = Object.keys(d).filter((l) => l && l !== Atlas.ici(pack, s).lieu && reste(pack, s, l, style)).sort((x, y) => d[x].cout - d[y].cout || (x < y ? -1 : 1))[0];
    if (!but) {
      if (!style.complet) return { etat: s, joue, manque: false };
      const ferme = Object.keys(d).flatMap((l) => Atlas.sorties(pack, s, l).filter((o) => o.ok && !o.ouvert).map((o) => ({ l, id: o.id, cout: o.cout })))[0];
      if (!ferme) return { etat: s, joue, manque: false };
      const pas = d[ferme.l].pas[0] || ferme.id, prix = Atlas.sorties(pack, s).find((o) => o.id === pas).cout;
      if (prix > s.elan) return { etat: s, joue, manque: true };
      faire({ v: "voyager", chemin: pas });
      continue;
    }
    const pas = d[but].pas[0], prix = Atlas.sorties(pack, s).find((o) => o.id === pas).cout;
    if (prix > s.elan) return { etat: s, joue, manque: true };
    faire({ v: "voyager", chemin: pas });
  }
  throw new Error("Le robot tourne en rond");
}
function reste(pack, s, lieu, style) {
  const la = JSON.parse(JSON.stringify(s));
  Atlas.ici(pack, la).lieu = lieu;
  Atlas.ici(pack, la).faits[`vu.${lieu}`] = 1;
  return (style.complet && !Atlas.vrai(pack, s, `vu.${lieu}`)) || aFaire(pack, la, style).length > 0;
}

/** Une région, semaine après semaine. Rend la semaine de l'ouverture de la porte, celle de la fin, et ce qui a été dépensé. */
export function region(pack, profil, style, { semaines = 80, debut = Atlas.nouveau(pack) } = {}) {
  let s = debut, porte = null, fin = null, depense = 0, gagne = 0;
  const actions = [];
  for (let w = 0; w < semaines && fin === null; w++) {
    for (let j = 1; j <= profil.jours(w); j++) {
      s = { ...s, elan: s.elan + Atlas.elanDuJour(j) };
      gagne += Atlas.elanDuJour(j);
      const p = jouer(pack, s, style);
      s = p.etat;
      for (const x of p.joue) { depense += x.cout; actions.push(x.action); }
      if (porte === null && Atlas.vrai(pack, s, "epreuve.porte")) porte = w + 1;
      if (!p.manque) { fin = w + 1; break; }
    }
  }
  return { etat: s, porte, fin, depense, gagne, actions };
}

const DIRECT = { complet: false, choix: 0, savoirs: ["traversee", "reperage", "ouvrage", "parole"] };
const COMPLET = { complet: true, choix: 0, lanterne: true, savoirs: ["reperage", "ouvrage", "parole", "traversee"] };
/** Une année, avec les coûts réels de la région 1 et les trois suivantes 15, 30 et 45 % plus chères. */
export function annee(pack, profil) {
  const cout = Atlas.totaux(pack).total, porte = region(pack, profil, DIRECT).porte, finies = [];
  let elan = 0, gagne = 0, jours = 0;
  for (let w = 0; w < 52; w++) {
    const n = profil.jours(w);
    jours += n; elan += Atlas.elanDe(n); gagne += Atlas.elanDe(n);
    while (finies.length < 4 && elan >= cout * (1 + 0.15 * finies.length)) { elan -= cout * (1 + 0.15 * finies.length); finies.push(w + 1); }
  }
  return { profil: profil.nom, jours, parSemaine: Math.round((gagne / 52) * 10) / 10, porte, finies };
}
export const STYLES = { DIRECT, COMPLET };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log("Coût de la région", Atlas.totaux(AUBE));
  console.table(PROFILS.map((p) => { const r = annee(AUBE, p), c = region(AUBE, p, COMPLET); return { ...r, finies: r.finies.join(", "), "tout fini (robot)": c.fin, "dépensé": c.depense }; }));
  console.table(Object.entries(AUBE.epreuves).flatMap(([id, ep]) => [null, "corde", "gourde", "cloche"].map((o) => { const x = explorer(ep, o); return { epreuve: id, outil: o || "aucun", franchi: x.franchi, reconnu: x.reconnu, "au hasard": `${(x.chance * 100).toFixed(1)} %`, "tours au plus court": x.court.length }; })));
}
