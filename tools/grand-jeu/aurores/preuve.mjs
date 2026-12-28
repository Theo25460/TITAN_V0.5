// La preuve qu'aucun joueur ne peut rester coincé dans les Aurores.
//   node tools/grand-jeu/aurores/preuve.mjs     → tout vérifier et afficher les nombres (moins d'une minute)
// Coincé veut dire : plus rien d'utile à portée, même en regardant la neige de partout et en gagnant de l'Élan. Les vérifications des Marées, plus deux :
//   1. toutes les situations de la région, une par une : balises, épreuves, scènes et sentiers lus, dans tous les ordres ;
//   2. des parties au hasard avec le vrai moteur : à zéro Élan, on peut toujours rentrer au village ;
//   3. les huit profils sportifs, jusqu'au bout ;
//   4. les quatre régions côte à côte, de une à cinq séances par semaine ;
//   5. toutes les suites de gestes des épreuves, avec chaque outil ;
//   6. tous les états des trois visites ;
//   7. les hauteurs : ce qui arrive si l'on en retire une.
import { fileURLToPath } from "node:url";
import { AUBE, PROFILS, STYLES, gagner, hasard, region as robotAube } from "../../atlas/robot.mjs";
import { AURORES, Atlas, agir, hauteurs, lisibles, neuf, sousLaNeige } from "./neige.mjs";
import { INTERIEURS } from "./interieurs.mjs";
import { visites as toutesLesVisites } from "../commun/visites.mjs";
import { bonnes, epreuves as toutesLesEpreuves, tableau } from "../commun/epreuves.mjs";
import { robot as robotMarees } from "../marees/preuve.mjs";
import { robot as robotObsidienne } from "../obsidienne/preuve.mjs";
import { ETAPES_AURORES } from "./passage.mjs";
const P = AURORES, clone = (x) => JSON.parse(JSON.stringify(x));

/* ------------------------------------------------------------------ 1. toutes les situations */
/** Ce que l'on peut faire et qui ouvre quelque chose : { fait, lieu, si }. Les sentiers à lire sont à part : on en lit plusieurs d'un coup. */
export function essentiels(pack = P) {
  const out = new Map(), file = [];
  const ajouter = (jeton) => {
    if (Array.isArray(jeton)) return jeton.forEach(ajouter);
    if (/[!=]/.test(jeton)) throw new Error(`Condition non prouvée : ${jeton}`);
    if (/^(balises|lu)\./.test(jeton) || out.has(jeton)) return;
    const [famille, nom] = jeton.split("."), donneur = famille === "objet" && Object.values(pack.scenes).find((sc) => sc.donne?.includes(nom));
    const x = famille === "balise" ? { lieu: nom, si: pack.lieux[nom].balise } : famille === "epreuve" ? { lieu: nom, si: [] } : famille === "ouvrage" ? { lieu: pack.ouvrages[nom].lieu, si: pack.ouvrages[nom].si || [] }
      : famille === "scene" ? { lieu: pack.scenes[nom].lieu, si: pack.scenes[nom].si || [] } : donneur ? { lieu: donneur.lieu, si: donneur.si || [] } : null;
    if (!x) throw new Error(`Condition non prouvée : ${jeton}`);
    out.set(jeton, x); file.push(...x.si);
  };
  for (const [id, l] of Object.entries(pack.lieux)) if (l.balise) ajouter(`balise.${id}`);
  for (const c of Object.values(pack.chemins)) for (const j of [...(c.si || []), ...Object.values(c.neige || {}).flat()]) ajouter(j);
  while (file.length) ajouter(file.shift());
  return [...out].map(([fait, x]) => ({ fait, ...x }));
}

/** Un ensemble de grands nombres entiers, rangé dans un seul tableau : des millions de situations tiennent sans peine. */
function ensemble() {
  let t = new Float64Array(1 << 20).fill(-1), n = 0;
  const place = (x, dans) => { const m = dans.length - 1; let i = (Math.imul(x % 4294967296 | 0, 0x9e3779b1) ^ Math.imul((x / 4294967296) | 0, 0x85ebca6b)); i = (i ^ (i >>> 15)) & m; while (dans[i] !== -1 && dans[i] !== x) i = (i + 1) & m; return i; };
  return (x) => {
    const i = place(x, t);
    if (t[i] === x) return false;
    t[i] = x;
    if (++n * 2 > t.length) { const u = new Float64Array(t.length * 2).fill(-1); for (const y of t) if (y !== -1) u[place(y, u)] = y; t = u; }
    return true;
  };
}

/** Visite tous les ensembles de faits que l'on peut atteindre. Dans chacun, il faut que quelque chose reste faisable tant que tout n'est pas fait.
    « eviter » retire des chemins et « aveugles » des hauteurs, pour montrer que la preuve sait échouer et ce qui est vraiment nécessaire. */
export function situations({ pack = P, depart = [], eviter = [], aveugles = [] } = {}) {
  const E = essentiels(pack), N = sousLaNeige(pack), L = Object.keys(pack.lieux), num = new Map(L.map((l, i) => [l, i]));
  if (E.length > 26 || N.length > 26) throw new Error("Trop de faits pour les visiter un par un");
  // Deux entiers par situation : f, ce qui est fait ; v, ce qui est lu.
  const bitF = new Map(E.map((x, i) => [x.fait, 1 << i])), bitV = new Map(N.map((id, i) => [`lu.${id}`, 1 << i])), base = 2 ** N.length;
  const compte = (n) => { let c = 0; for (; n; n &= n - 1) c++; return c; };
  const lire = (si) => { const c = { f: 0, v: 0, n: 0 }; for (const j of si || []) { if (Array.isArray(j)) throw new Error("« ou » non prouvé"); if (j.startsWith("balises.")) c.n = Number(j.slice(8)); else if (bitV.has(j)) c.v |= bitV.get(j); else c.f |= bitF.get(j); } return c; };
  const ok = (c, f, v, n) => (f & c.f) === c.f && (v & c.v) === c.v && n >= c.n;
  const B = E.reduce((m, x, i) => (x.fait.startsWith("balise.") ? m | (1 << i) : m), 0), but = bitF.get(`balise.${pack.porte}`), toutF = (1 << E.length) - 1, toutV = (1 << N.length) - 1;
  const C = Object.entries(pack.chemins).filter(([id]) => !eviter.includes(id)).map(([, c]) => ({ a: num.get(c.a), b: num.get(c.b), ...lire(c.si) }));
  const A = E.map((x) => ({ lieu: num.get(x.lieu), ...lire(x.si) }));
  const H = N.flatMap((id) => Object.entries(pack.chemins[id].neige).filter(([h]) => !aveugles.includes(h)).map(([h, si]) => ({ lieu: num.get(h), bit: bitV.get(`lu.${id}`), ...lire(si) })));
  const clesF = C.reduce((m, c) => m | c.f, 0), seuil = Math.max(...C.map((c) => c.n)), connus = new Map();
  const joignables = (f, v, n) => {
    const cle = ((f & clesF) * base + v) * 2 + (n >= seuil ? 1 : 0);
    let la = connus.get(cle);
    if (la === undefined) { la = 1 << num.get(pack.depart); for (let avant = 0; avant !== la;) { avant = la; for (const c of C) if (ok(c, f, v, n) && ((la >> c.a) & 1) !== ((la >> c.b) & 1)) la |= (1 << c.a) | (1 << c.b); } connus.set(cle, la); }
    return la;
  };
  const f0 = depart.reduce((m, x) => m | (bitF.get(x) || 0), 0), v0 = depart.reduce((m, x) => m | (bitV.get(x) || 0), 0), neufs = ensemble(), file = [f0 * base + v0], impasses = [];
  neufs(file[0]);
  let nombre = 0, lieuxMax = 0, sansPorte = 0, bloques = 0;
  while (file.length) {
    const x = file.pop(), v = x % base, f = (x - v) / base, n = compte(f & B), la = joignables(f, v, n);
    nombre++; lieuxMax = Math.max(lieuxMax, compte(la));
    let suite = 0;
    const aller = (g, w) => { suite++; const y = g * base + w; if (neufs(y)) file.push(y); };
    for (let i = 0; i < A.length; i++) if (!(f & (1 << i)) && (la >> A[i].lieu) & 1 && ok(A[i], f, v, n)) aller(f | (1 << i), v);
    // Regarder d'une hauteur montre tout ce qui s'y voit à cet instant.
    for (const h of new Set(H.map((y) => y.lieu))) if ((la >> h) & 1) { const w = H.reduce((m, y) => (y.lieu === h && ok(y, f, v, n) ? m | y.bit : m), v); if (w !== v) aller(f, w); }
    if (!suite && !(f === toutF && v === toutV)) { bloques++; if (impasses.length < 20) impasses.push([...E.filter((_, i) => f & (1 << i)).map((y) => y.fait), ...N.filter((_, i) => v & (1 << i)).map((id) => `lu.${id}`)]); }
    if (!suite && !(f & but)) sansPorte++;
  }
  return { faits: E.length + N.length, situations: nombre, impasses, bloques, sansPorte, lieux: lieuxMax, tousLesLieux: lieuxMax === L.length };
}
/** Une personne qui revient de l'ancienne Aventure avec n chapitres finis. */
export const reprise = (n) => { const s = neuf(); for (const e of ETAPES_AURORES.slice(0, n)) for (const f of [...e.chemins.flatMap((id) => [`chemin.${id}`, ...id.split("~").map((l) => `vu.${l}`)]), ...e.faits, `vu.${e.balise}`, `balise.${e.balise}`]) Atlas.ici(P, s).faits[f] = "ancien"; Atlas.ici(P, s).chapitres = Atlas.chapitresFinis(P, s); return s; };

/* ------------------------------------------------------------------ se déplacer */
/** Tous les endroits joignables depuis ici : prix en Élan, puis nombre de voyages. « gratuit » : seulement les chemins déjà ouverts. */
export function itineraires(s, { gratuit = false } = {}) {
  const depart = Atlas.ici(P, s).lieu, d = { [depart]: { cout: 0, n: 0, premier: null } }, file = [depart], moins = (a, b) => a.cout - b.cout || a.n - b.n;
  while (file.length) {
    file.sort((x, y) => moins(d[x], d[y]));
    const u = file.shift();
    for (const o of Atlas.sorties(P, s, u)) {
      if (!o.ok || (gratuit && !o.ouvert)) continue;
      const x = { cout: d[u].cout + o.cout, n: d[u].n + 1, premier: d[u].premier || o };
      if (!d[o.vers] || moins(x, d[o.vers]) < 0) { d[o.vers] = x; if (!file.includes(o.vers)) file.push(o.vers); }
    }
  }
  return d;
}

/* ------------------------------------------------------------------ 2. des parties au hasard */
function permises(s) {
  const g = Atlas.gestes(P, s), out = [];
  for (const o of Atlas.sorties(P, s)) if (o.ok && o.cout <= s.elan) out.push({ v: "voyager", chemin: o.id });
  if (hauteurs(P).includes(Atlas.ici(P, s).lieu)) out.push({ v: "voyager", lire: true });
  for (const id of g.scenes) for (const r of Atlas.reponses(P, s, id)) if (!r.attendre && r.cout <= s.elan) out.push(r.construire ? { v: "construire", ouvrage: r.construire[0], choix: r.construire[1] } : { v: "parler", scene: id, choix: r.id });
  for (const o of g.ouvrages) if (o.ok && o.cout <= s.elan) for (const choix of o.choix || [undefined]) out.push({ v: "construire", ouvrage: o.id, ...(choix ? { choix } : {}) });
  if (g.balise?.ok && g.balise.cout <= s.elan) out.push({ v: "allumer" });
  if (g.epreuve && !g.epreuve.issue && g.epreuve.cout <= s.elan) out.push({ v: "tenter", gestes: gagner(P.epreuves[g.epreuve.id], s.outil) });
  if (Atlas.rangsLibres(s)) for (const savoir of Atlas.SAVOIRS) if (s.savoirs[savoir] < Atlas.RANG_MAX) out.push({ v: "equiper", savoir });
  for (const o of s.objets) if (P.objets[o].genre === "talisman" && s.talisman !== o) out.push({ v: "equiper", talisman: o });
  return out;
}
const nombreDeFaits = (s) => Object.keys(Atlas.faits(P, s)).length;
export function parties(nombre = 60, pas = 500) {
  const bilan = { parties: nombre, coups: 0, aSec: 0, regards: 0, lus: 0, finies: 0 };
  for (let g = 1; g <= nombre; g++) {
    const h = hasard(g * 7919);
    let s = g % 10 ? neuf(6) : reprise((g / 10) % 9);
    for (let i = 0; i < pas; i++) {
      if (h() < 0.12) s = { ...s, elan: s.elan + Atlas.elanDuJour(1 + Math.floor(h() * 5)) };
      const a = permises(s), choix = a[Math.floor(h() * a.length)], avant = nombreDeFaits(s);
      if (!choix) throw new Error(`Rien à faire : ${Atlas.ici(P, s).lieu}, partie ${g}`);
      const r = agir(P, s, choix); s = r.etat; bilan.coups++;
      if (choix.lire) { bilan.regards++; bilan.lus += r.evenements[0].chemins.length; if (r.cout) throw new Error("Regarder a coûté quelque chose"); }
      if (s.elan < 0 || nombreDeFaits(s) < avant) throw new Error("Solde négatif ou fait perdu");
      if (s.elan === 0) {
        // À sec : le retour au village, et la visite de tout lieu déjà vu, ne coûtent rien.
        bilan.aSec++;
        const d = itineraires(s, { gratuit: true });
        for (const l of Object.keys(P.lieux)) if (l === P.depart || Atlas.vrai(P, s, `vu.${l}`)) if (!d[l]) throw new Error(`Coincé : ${Atlas.ici(P, s).lieu} vers ${l}, partie ${g}`);
      }
    }
    if (Atlas.vrai(P, s, `balise.${P.porte}`)) bilan.finies++;
  }
  return bilan;
}

/* ------------------------------------------------------------------ 3. les huit profils */
/** Ce qu'il reste à faire ici, dans l'ordre. « complet » : tout voir et tout bâtir ; sinon, seulement ce qui mène à la porte. */
function aFaire(s, style) {
  const g = Atlas.gestes(P, s), out = [];
  if (lisibles(P, s).length) out.push({ cout: 0, action: { v: "voyager", lire: true } });
  for (const id of g.scenes) {
    const r = Atlas.reponses(P, s, id).filter((x) => !x.attendre), c = r[style.choix % r.length];
    if (c && (style.complet || !c.cout || c.construire)) out.push({ cout: c.cout, action: c.construire ? { v: "construire", ouvrage: c.construire[0], choix: c.construire[1] } : { v: "parler", scene: id, choix: c.id } });
  }
  if (g.epreuve && !g.epreuve.issue && (style.complet || P.lieux[Atlas.ici(P, s).lieu].balise)) out.push({ cout: g.epreuve.cout, action: { v: "tenter", gestes: gagner(P.epreuves[g.epreuve.id], s.outil, style.choix % 2 ? "reconnu" : "franchi") || gagner(P.epreuves[g.epreuve.id], s.outil) } });
  for (const o of g.ouvrages) if (!o.fait && o.ok && style.complet) out.push({ cout: o.cout, action: { v: "construire", ouvrage: o.id, ...(o.choix ? { choix: o.choix[style.choix % o.choix.length] } : {}) } });
  if (g.balise?.ok) out.push({ cout: g.balise.cout, action: { v: "allumer" } });
  return out;
}
const chez = (s, lieu) => { const n = clone(s); Atlas.ici(P, n).lieu = lieu; Atlas.ici(P, n).faits[`vu.${lieu}`] = 1; return n; };
export function robot(profil, style, { semaines = 120, depart = neuf() } = {}) {
  let s = depart, porte = null, depense = 0, voyages = 0, regards = 0;
  for (let w = 1; w <= semaines; w++) for (let j = 1; j <= profil.jours(w - 1); j++) {
    s = { ...s, elan: s.elan + Atlas.elanDuJour(j) };
    for (let garde = 0; ; garde++) {
      if (garde > 3000) throw new Error("Le robot tourne en rond");
      if (Atlas.rangsLibres(s)) { s = agir(P, s, { v: "equiper", savoir: style.savoirs.find((k) => s.savoirs[k] < Atlas.RANG_MAX) }).etat; continue; }
      let x = aFaire(s, style)[0];
      if (!x) {
        const d = itineraires(s), ici = Atlas.ici(P, s).lieu, buts = Object.keys(d).filter((l) => l !== ici && ((style.complet && !Atlas.vrai(P, s, `vu.${l}`)) || aFaire(chez(s, l), style).length));
        let but = buts.sort((a, b) => d[a].cout - d[b].cout || d[a].n - d[b].n || (a < b ? -1 : 1)).map((l) => d[l].premier)[0];
        // Les derniers chemins, pour avoir tout vu.
        if (!but && style.complet) for (const l of Object.keys(d)) but ||= Atlas.sorties(P, s, l).filter((o) => o.ok && !o.ouvert).map((o) => (l === ici ? o : d[l].premier))[0];
        if (!but) return { etat: s, porte, fin: w, depense, voyages, regards };
        x = { action: { v: "voyager", chemin: but.id }, cout: but.cout };
      }
      if (x.cout > s.elan) break;
      const r = agir(P, s, x.action);
      s = r.etat; depense += r.cout;
      if (x.action.lire) regards++; else if (x.action.v === "voyager") voyages++;
      if (porte === null && Atlas.vrai(P, s, `epreuve.${P.porte}`)) porte = w;
      if (!style.complet && Atlas.vrai(P, s, `balise.${P.porte}`)) return { etat: s, porte, fin: w, depense, voyages, regards };
    }
  }
  return { etat: s, porte, fin: null, depense, voyages, regards };
}
export const profils = () => PROFILS.map((p) => { const direct = robot(p, { ...STYLES.DIRECT, choix: 0 }), complets = [0, 1, 2].map((choix) => robot(p, { ...STYLES.COMPLET, choix })); return { profil: p.nom, porte: direct.fin, tout: complets[0].fin, complets, voyages: complets[0].voyages, regards: complets[0].regards }; });

/* ------------------------------------------------------------------ 4. les quatre régions côte à côte */
/** De une à cinq séances par semaine, tenues sans jamais changer : semaine de la porte, puis semaine où tout est fait. Chaque région est jouée seule. */
export const comparer = () => [1, 2, 3, 4, 5].map((n) => {
  const p = { jours: () => n }, D = { ...STYLES.DIRECT, choix: 0 }, C = { ...STYLES.COMPLET, choix: 0 };
  return { seances: n, aube: [robotAube(AUBE, p, D).porte, robotAube(AUBE, p, C).fin], marees: [robotMarees(p, D).fin, robotMarees(p, C).fin], obsidienne: [robotObsidienne(p, D).fin, robotObsidienne(p, C).fin], aurores: [robot(p, D).fin, robot(p, C).fin] };
});

/* ------------------------------------------------------------------ 5 et 6 */
export const epreuves = () => toutesLesEpreuves(P);
export const visites = () => toutesLesVisites(INTERIEURS);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dire = (ok, t) => { console.log(`${ok ? "OK   " : "NON  "}${t}`); if (!ok) process.exitCode = 1; };
  const s = situations(), t = Atlas.totaux(P), n = (x) => x.toLocaleString("fr-FR");
  console.log(`Les Aurores : ${t.lieux} lieux, ${t.chemins} chemins dont ${sousLaNeige().length} sous la neige, ${t.balises} balises, ${t.total} Élan.\n`);
  dire(!s.bloques && !s.sansPorte && s.tousLesLieux, `${n(s.situations)} situations possibles avec ${s.faits} faits qui ouvrent quelque chose : ${s.bloques} impasse, les ${s.lieux} lieux sont joignables.`);
  for (let k = 1; k <= 9; k++) { const x = situations({ depart: Object.keys(Atlas.ici(P, reprise(k)).faits) }); if (x.bloques || !x.tousLesLieux) dire(false, `Reprise de l'ancienne Aventure, ${k} chapitres : ${x.bloques} impasse`); }
  dire(situations({ eviter: ["terrasse~pente"] }).bloques > 0, "La preuve sait échouer : sans le dernier chemin, elle trouve l'impasse.");
  console.table(hauteurs().map((h) => { const x = situations({ aveugles: [h] }); return { "si l'on ne pouvait pas lire depuis": h, lieux: x.lieux, "la porte": x.sansPorte ? "perdue" : "atteinte" }; }));
  const h = parties();
  dire(true, `${h.parties} parties au hasard, ${n(h.coups)} coups : ${h.aSec} fois sans un seul Élan, toujours un retour gratuit au village. ${n(h.regards)} regards, ${h.lus} sentiers lus, rien de payé, rien de perdu.`);
  const p = profils();
  dire(p.every((x) => x.porte && x.complets.every((c) => c.fin && c.depense === t.total)), "Les huit profils ouvrent la porte et finissent tout, avec chacun des choix.");
  console.table(p.map((x) => ({ profil: x.profil, "semaine de la porte": x.porte, "semaine où tout est fait": x.tout, voyages: x.voyages, regards: x.regards })));
  console.log("Les quatre régions, chacune jouée seule : semaine de la porte / semaine où tout est fait.");
  console.table(comparer().map((x) => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, Array.isArray(v) ? v.join(" / ") : v]))));
  const e = epreuves(), v = visites();
  dire(bonnes(e), "Chaque épreuve se gagne de deux façons, avec ou sans outil. Courir échoue, ne pas bouger aussi.");
  console.table(tableau(e));
  dire(v.every((x) => !x.impasses), `Trois visites, ${v.reduce((a, x) => a + x.etats, 0)} états : aucun ne bloque.`);
  console.table(v);
}
