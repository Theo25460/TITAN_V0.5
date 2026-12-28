// La preuve qu'aucun joueur ne peut rester coincé dans l'archipel des Marées.
//   node tools/grand-jeu/marees/preuve.mjs     → tout vérifier et afficher les nombres (quelques secondes)
// Coincé veut dire : plus rien d'utile à portée, même en attendant la marée et en gagnant de l'Élan. Cinq vérifications :
//   1. toutes les situations possibles de la région, une par une (tout ce qui ouvre un passage, dans tous les ordres) ;
//   2. des parties au hasard avec le vrai moteur : à zéro Élan, on peut toujours rentrer au port ;
//   3. les huit profils sportifs de l'étude, joués par un robot jusqu'au bout ;
//   4. toutes les suites de gestes des épreuves, aux deux marées, avec chaque outil ;
//   5. tous les états des trois visites.
import { fileURLToPath } from "node:url";
import { PROFILS, STYLES, explorer, gagner, hasard, reactions } from "../../atlas/robot.mjs";
import { MAREES, Atlas, aCetteMaree, agir, maree, neuf, sorties } from "./maree.mjs";
import { INTERIEURS, debut, jouer as visiter, possibles } from "./interieurs.mjs";
import { ETAPES_MAREES } from "./passage.mjs";

const clone = (x) => JSON.parse(JSON.stringify(x)), P = MAREES;

/* ------------------------------------------------------------------ 1. toutes les situations */
/** Les conditions qui ouvrent un passage, un ouvrage ou une balise. */
const verrous = (pack) => [...Object.values(pack.chemins), ...Object.values(pack.ouvrages), ...Object.values(pack.lieux).map((l) => ({ si: l.balise }))].flatMap((c) => c.si || []);

/** Ce que l'on peut faire et qui ouvre quelque chose : { fait, lieu, si }. On remonte des balises jusqu'à la première cause. */
export function essentiels(pack = P) {
  const out = new Map(), file = [];
  const ajouter = (jeton) => {
    if (typeof jeton !== "string" || /[!=]/.test(jeton)) throw new Error(`Condition non prouvée : ${JSON.stringify(jeton)}`);
    if (jeton.startsWith("balises.") || out.has(jeton)) return;
    const [famille, nom] = jeton.split(".");
    if (famille === "vu" || famille === "objet") throw new Error(`Condition non prouvée : ${jeton}`);
    const x = famille === "balise" ? { lieu: nom, si: pack.lieux[nom].balise } : famille === "epreuve" ? { lieu: nom, si: [] } : famille === "ouvrage" ? { lieu: pack.ouvrages[nom].lieu, si: pack.ouvrages[nom].si || [] } : { lieu: pack.scenes[nom].lieu, si: pack.scenes[nom].si || [] };
    out.set(jeton, x); file.push(...x.si);
  };
  for (const [id, l] of Object.entries(pack.lieux)) if (l.balise) ajouter(`balise.${id}`);
  verrous(pack).forEach(ajouter);
  while (file.length) ajouter(file.shift());
  return [...out].map(([fait, x]) => ({ fait, ...x }));
}

/** Visite tous les ensembles de faits que l'on peut atteindre, en partant de « depart ». Dans chacun, il faut que quelque chose reste faisable, tant que
    tout n'est pas fait. « eviter » retire un chemin, pour montrer que la preuve sait échouer. */
export function situations({ pack = P, depart = [], lieu = pack.depart, eviter = null } = {}) {
  const E = essentiels(pack), bit = new Map(E.map((x, i) => [x.fait, 1 << i])), L = Object.keys(pack.lieux), num = new Map(L.map((l, i) => [l, i]));
  const masque = (si) => (si || []).filter((j) => !j.startsWith("balises.")).reduce((m, j) => m | bit.get(j), 0), seuil = (si) => Math.max(0, ...(si || []).filter((j) => j.startsWith("balises.")).map((j) => Number(j.slice(8))));
  const B = E.reduce((m, x, i) => (x.fait.startsWith("balise.") ? m | (1 << i) : m), 0), compte = (n) => { let c = 0; for (; n; n &= n - 1) c++; return c; };
  const C = Object.entries(pack.chemins).filter(([id]) => id !== eviter).map(([, c]) => ({ a: num.get(c.a), b: num.get(c.b), m: masque(c.si), n: seuil(c.si) }));
  const A = E.map((x) => ({ lieu: num.get(x.lieu), m: masque(x.si), n: seuil(x.si) })), tout = 2 ** E.length - 1, but = bit.get(`balise.${pack.porte}`);
  const d0 = depart.reduce((m, f) => m | (bit.get(f) || 0), 0), vus = new Set([d0]), file = [d0], impasses = [];
  let lieuxMax = 0, sansPorte = 0;
  // La marée se choisit en attendant, sans rien payer : les chemins de sable et de canot comptent donc tous les deux.
  while (file.length) {
    const f = file.pop(), n = compte(f & B);
    let la = 1 << num.get(lieu), avant = 0;
    while (avant !== la) { avant = la; for (const c of C) if ((f & c.m) === c.m && n >= c.n && ((la >> c.a) & 1) !== ((la >> c.b) & 1)) la |= (1 << c.a) | (1 << c.b); }
    lieuxMax = Math.max(lieuxMax, compte(la));
    let suite = 0;
    A.forEach((x, i) => { if (!(f & (1 << i)) && (la >> x.lieu) & 1 && (f & x.m) === x.m && n >= x.n) { suite++; const g = f | (1 << i); if (!vus.has(g)) { vus.add(g); file.push(g); } } });
    if (!suite && f !== tout) impasses.push(E.filter((_, i) => f & (1 << i)).map((x) => x.fait));
    if (!suite && !(f & but)) sansPorte++;
  }
  return { faits: E.length, situations: vus.size, impasses, sansPorte, lieux: lieuxMax, tousLesLieux: lieuxMax === L.length };
}
/** Une personne qui revient de l'ancienne Aventure avec n chapitres finis. */
export const reprise = (n) => { const s = neuf(); for (const e of ETAPES_MAREES.slice(0, n)) for (const f of [...e.chemins.flatMap((id) => [`chemin.${id}`, ...id.split("~").map((l) => `vu.${l}`)]), ...e.faits, `vu.${e.balise}`, `balise.${e.balise}`]) Atlas.ici(P, s).faits[f] = "ancien"; Atlas.ici(P, s).chapitres = Atlas.chapitresFinis(P, s); return s; };

/* ------------------------------------------------------------------ se déplacer, marée comprise */
/** Tous les endroits joignables depuis ici, par marée : prix en Élan, puis nombre de gestes. « gratuit » : seulement les chemins déjà ouverts. */
export function itineraires(s, { gratuit = false } = {}) {
  const cle = (l, m) => `${l}|${m}`, depart = cle(Atlas.ici(P, s).lieu, maree(P, s)), d = new Map([[depart, { cout: 0, n: 0, attentes: 0, premier: null }]]), file = [depart];
  const moins = (a, b) => a.cout - b.cout || a.n - b.n;
  while (file.length) {
    file.sort((x, y) => moins(d.get(x), d.get(y)));
    const u = file.shift(), e = d.get(u), [lieu, m] = u.split("|"), autre = m === "basse" ? "haute" : "basse";
    const aller = (v, x) => { if (!d.has(v) || moins(x, d.get(v)) < 0) { d.set(v, x); if (!file.includes(v)) file.push(v); } };
    aller(cle(lieu, autre), { cout: e.cout, n: e.n + 1, attentes: e.attentes + 1, premier: e.premier || { v: "voyager", attendre: true } });
    for (const o of Atlas.sorties(P, s, lieu)) {
      if (!o.ok || (gratuit && !o.ouvert) || (P.chemins[o.id]?.maree && P.chemins[o.id].maree !== m)) continue;
      aller(cle(o.vers, autre), { cout: e.cout + o.cout, n: e.n + 1, attentes: e.attentes, premier: e.premier || { v: "voyager", chemin: o.id } });
    }
  }
  const out = {};
  for (const [k, e] of d) { const l = k.split("|")[0]; if (!out[l] || moins(e, out[l]) < 0) out[l] = e; }
  return out;
}

/* ------------------------------------------------------------------ 2. des parties au hasard */
/** Toutes les actions permises maintenant, sauf les deux qui n'ouvrent rien (serment, tenue). */
function permises(s) {
  const m = maree(P, s), pack = aCetteMaree(P, m), g = Atlas.gestes(pack, s), out = [{ v: "voyager", attendre: true }];
  for (const o of sorties(P, s)) if (o.maintenant && o.cout <= s.elan) out.push({ v: "voyager", chemin: o.id });
  for (const id of g.scenes) for (const r of Atlas.reponses(P, s, id)) if (!r.attendre && r.cout <= s.elan) out.push(r.construire ? { v: "construire", ouvrage: r.construire[0], choix: r.construire[1] } : { v: "parler", scene: id, choix: r.id });
  for (const o of g.ouvrages) if (o.ok && o.cout <= s.elan) for (const choix of o.choix || [undefined]) out.push({ v: "construire", ouvrage: o.id, ...(choix ? { choix } : {}) });
  if (g.balise?.ok && g.balise.cout <= s.elan) out.push({ v: "allumer" });
  if (g.epreuve && !g.epreuve.issue && g.epreuve.cout <= s.elan) { const t = gagner(pack.epreuves[g.epreuve.id], s.outil); out.push({ v: "tenter", gestes: t }); }
  if (Atlas.rangsLibres(s)) for (const savoir of Atlas.SAVOIRS) if (s.savoirs[savoir] < Atlas.RANG_MAX) out.push({ v: "equiper", savoir });
  return out;
}
export function parties(nombre = 60, pas = 500) {
  const bilan = { parties: nombre, coups: 0, aSec: 0, attentesMax: 0, finies: 0 };
  for (let g = 1; g <= nombre; g++) {
    const h = hasard(g * 7919);
    let s = g % 10 ? neuf(6) : reprise(g / 10 % 9);
    for (let i = 0; i < pas; i++) {
      if (h() < 0.12) s = { ...s, elan: s.elan + Atlas.elanDuJour(1 + Math.floor(h() * 5)) };
      const a = permises(s), choix = a[Math.floor(h() * a.length)];
      s = agir(P, s, choix).etat; bilan.coups++;
      if (s.elan < 0) throw new Error("Solde négatif");
      if (s.elan === 0) {
        // À sec : le retour au port, et la visite de tout lieu déjà vu, ne coûtent rien.
        bilan.aSec++;
        const d = itineraires(s, { gratuit: true });
        for (const l of ["port", ...Object.keys(P.lieux).filter((x) => Atlas.vrai(P, s, `vu.${x}`))]) { if (!d[l]) throw new Error(`Coincé : ${Atlas.ici(P, s).lieu} vers ${l}, partie ${g}`); bilan.attentesMax = Math.max(bilan.attentesMax, d[l].attentes); }
      }
    }
    if (Atlas.vrai(P, s, "balise.passe")) bilan.finies++;
  }
  return bilan;
}

/* ------------------------------------------------------------------ 3. les huit profils */
const ENCHAINE = ["canot", "feu", "chenal"];
/** Ce qu'il reste à faire ici, dans l'ordre. « complet » : tout voir et tout bâtir ; sinon, seulement ce qui mène à la passe. */
function aFaire(s, style) {
  const pack = aCetteMaree(P, maree(P, s)), g = Atlas.gestes(pack, s), out = [], lieu = Atlas.ici(P, s).lieu;
  for (const id of g.scenes) {
    const r = Atlas.reponses(P, s, id).filter((x) => !x.attendre), c = r[style.choix % r.length];
    if (c && (style.complet || !c.cout || c.construire)) out.push({ cout: c.cout, action: c.construire ? { v: "construire", ouvrage: c.construire[0], choix: c.construire[1] } : { v: "parler", scene: id, choix: c.id } });
  }
  if (g.epreuve && !g.epreuve.issue) out.push({ cout: g.epreuve.cout, action: { v: "tenter", gestes: gagner(pack.epreuves[g.epreuve.id], s.outil, style.choix % 2 ? "reconnu" : "franchi") || gagner(pack.epreuves[g.epreuve.id], s.outil) } });
  for (const o of g.ouvrages) if (!o.fait && o.ok && (style.complet || ENCHAINE.includes(o.id))) out.push({ cout: o.cout, action: { v: "construire", ouvrage: o.id, ...(o.choix ? { choix: o.choix[style.choix % o.choix.length] } : {}) } });
  if (g.balise?.ok) out.push({ cout: g.balise.cout, action: { v: "allumer" } });
  if (!style.complet && lieu === P.porte && Atlas.vrai(P, s, `balise.${P.porte}`)) return [];
  return out;
}
const chez = (s, lieu) => { const n = clone(s); Atlas.ici(P, n).lieu = lieu; Atlas.ici(P, n).faits[`vu.${lieu}`] = 1; return n; };
export function robot(profil, style, { semaines = 120, depart = neuf() } = {}) {
  let s = depart, porte = null, depense = 0, attentes = 0, voyages = 0;
  for (let w = 1; w <= semaines; w++) for (let j = 1; j <= profil.jours(w - 1); j++) {
    s = { ...s, elan: s.elan + Atlas.elanDuJour(j) };
    for (let garde = 0; ; garde++) {
      if (garde > 3000) throw new Error("Le robot tourne en rond");
      if (Atlas.rangsLibres(s)) { s = agir(P, s, { v: "equiper", savoir: style.savoirs.find((k) => s.savoirs[k] < Atlas.RANG_MAX) }).etat; continue; }
      let x = aFaire(s, style)[0];
      if (!x) {
        const d = itineraires(s), buts = Object.keys(d).filter((l) => l !== Atlas.ici(P, s).lieu && ((style.complet && !Atlas.vrai(P, s, `vu.${l}`)) || aFaire(chez(s, l), style).length));
        let but = buts.sort((a, b) => d[a].cout - d[b].cout || d[a].n - d[b].n || (a < b ? -1 : 1)).map((l) => d[l])[0];
        if (!but && style.complet) for (const l of Object.keys(d)) for (const o of Atlas.sorties(P, s, l)) if (o.ok && !o.ouvert && !but) {
          if (l !== Atlas.ici(P, s).lieu) but = d[l];
          else but = { premier: P.chemins[o.id].maree && P.chemins[o.id].maree !== maree(P, s) ? { v: "voyager", attendre: true } : { v: "voyager", chemin: o.id } };
        }
        if (!but) return { etat: s, porte, fin: w, depense, attentes, voyages };
        x = { action: but.premier, cout: but.premier.attendre ? 0 : Atlas.sorties(P, s).find((o) => o.id === but.premier.chemin).cout };
      }
      if (x.cout > s.elan) break;
      const r = agir(P, s, x.action);
      s = r.etat; depense += r.cout;
      if (x.action.attendre) attentes++; else if (x.action.v === "voyager") voyages++;
      if (porte === null && Atlas.vrai(P, s, `epreuve.${P.porte}`)) porte = w;
      if (!style.complet && Atlas.vrai(P, s, `balise.${P.porte}`)) return { etat: s, porte, fin: w, depense, attentes, voyages };
    }
  }
  return { etat: s, porte, fin: null, depense, attentes, voyages };
}
export const profils = () => PROFILS.map((p) => { const direct = robot(p, { ...STYLES.DIRECT, choix: 0 }), complets = [0, 1, 2].map((choix) => robot(p, { ...STYLES.COMPLET, choix })); return { profil: p.nom, porte: direct.fin, tout: complets[0].fin, complets, attentes: complets[0].attentes, voyages: complets[0].voyages }; });

/* ------------------------------------------------------------------ 4. les épreuves */
export function epreuves(pack = P) {
  return Object.entries(pack.epreuves).map(([id, ep]) => {
    const lit = (g) => { let e = Atlas.epreuveDebut(ep), fin = null; while (!(fin = Atlas.issue(ep, e))) { const geste = g[Atlas.annonce(ep, e.tour)]; e = Atlas.epreuveTour(ep, e, Atlas.permis(ep, e, geste) ? geste : "souffler"); } return fin; };
    const x = explorer(ep);
    return { id, franchi: x.franchi, reconnu: x.reconnu, court: x.court.length, hasard: x.chance, reactions: reactions().filter((r) => r.jouer(ep) !== "rate").map((r) => r.nom),
      presse: lit({ rafale: "avancer", calme: "avancer", regard: "avancer", ronces: "avancer" }), immobile: lit({ rafale: "tenir", calme: "tenir", regard: "tenir", ronces: "tenir" }),
      outils: ["corde", "gourde", "cloche"].map((o) => { const y = explorer(ep, o); return { outil: o, franchi: y.franchi, reconnu: y.reconnu }; }) };
  });
}

/* ------------------------------------------------------------------ 5. les visites */
/** Tous les états d'une visite. « impasses » : ceux d'où l'on ne peut plus finir. */
export function visites() {
  return Object.entries(INTERIEURS).map(([id, i]) => {
    const cle = JSON.stringify, d = new Map([[cle(debut(i)), 0]]), file = [debut(i)], vers = new Map(), salles = new Set();
    let court = null; const fins = [];
    while (file.length) {
      const e = file.shift(), k = cle(e); salles.add(e.salle);
      if (e.finie) { fins.push(k); court ??= d.get(k); continue; }
      for (const a of possibles(i, e)) { const n = visiter(i, e, a), kn = cle(n); vers.set(kn, [...(vers.get(kn) || []), k]); if (!d.has(kn)) { d.set(kn, d.get(k) + 1); file.push(n); } }
    }
    const bons = new Set(fins), pile = [...fins];
    while (pile.length) for (const k of vers.get(pile.pop()) || []) if (!bons.has(k)) { bons.add(k); pile.push(k); }
    return { id, etats: d.size, salles: salles.size, court, impasses: [...d.keys()].filter((k) => !bons.has(k)).length };
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dire = (ok, t) => { console.log(`${ok ? "OK   " : "NON  "}${t}`); if (!ok) process.exitCode = 1; };
  const s = situations(), t = Atlas.totaux(P);
  console.log(`Les Marées : ${t.lieux} lieux, ${t.chemins} chemins, ${t.balises} balises, ${t.total} Élan.\n`);
  dire(!s.impasses.length && !s.sansPorte && s.tousLesLieux, `${s.situations} situations possibles avec ${s.faits} faits qui ouvrent un passage : ${s.impasses.length} impasse, les ${s.lieux} lieux sont joignables.`);
  for (let n = 1; n <= 9; n++) { const r = reprise(n), x = situations({ depart: Object.keys(Atlas.ici(P, r).faits) }); if (x.impasses.length || !x.tousLesLieux) dire(false, `Reprise de l'ancienne Aventure, ${n} chapitres : ${x.impasses.length} impasse`); }
  const sans = situations({ eviter: "epave~feu" }), casse = situations({ eviter: "seche~passe" });
  dire(!sans.impasses.length && casse.impasses.length > 0, "La preuve sait échouer : sans le dernier chemin, elle trouve l'impasse. Sans le sable du feu, le canot suffit.");
  const h = parties();
  dire(true, `${h.parties} parties au hasard, ${h.coups} coups : ${h.aSec} fois sans un seul Élan, et toujours un retour gratuit au port, avec ${h.attentesMax} attentes au plus.`);
  const p = profils(), total = t.total;
  dire(p.every((x) => x.porte && x.complets.every((c) => c.fin && c.depense === total)), "Les huit profils ouvrent la passe et finissent tout, avec chacun des choix.");
  console.table(p.map(({ complets, ...x }) => ({ profil: x.profil, "semaine de la passe": x.porte, "semaine où tout est fait": x.tout, voyages: x.voyages, attentes: x.attentes })));
  const e = epreuves();
  dire(e.every((x) => x.franchi && x.reconnu && x.presse === "rate" && x.immobile === "rate" && x.outils.every((o) => o.franchi && o.reconnu)), "Chaque épreuve se gagne de deux façons, avec ou sans outil. Courir échoue, ne pas bouger aussi.");
  console.table(e.map((x) => ({ epreuve: x.id, franchi: x.franchi, reconnu: x.reconnu, "tours au plus court": x.court, "au hasard": `${(x.hasard * 100).toFixed(1)} %` })));
  const v = visites();
  dire(v.every((x) => !x.impasses), `Trois visites, ${v.reduce((n, x) => n + x.etats, 0)} états : aucun ne bloque.`);
  console.table(v);
}
