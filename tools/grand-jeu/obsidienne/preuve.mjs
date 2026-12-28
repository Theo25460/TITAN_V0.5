// La preuve qu'aucun joueur ne peut rester coincé dans les forges d'Obsidienne.
//   node tools/grand-jeu/obsidienne/preuve.mjs     → tout vérifier et afficher les nombres (quelques secondes)
// Coincé veut dire : plus rien d'utile à portée, même en combinant tout ce que l'on a et en gagnant de l'Élan. Les cinq vérifications des Marées, plus une :
//   1. toutes les situations de la région, une par une : trouvailles, alliages, ouvrages, épreuves, balises, dans tous les ordres ;
//   2. des parties au hasard avec le vrai moteur, où l'on combine n'importe quoi : à zéro Élan, on peut toujours rentrer au village ;
//   3. les huit profils sportifs, jusqu'au bout ;
//   4. toutes les suites de gestes des épreuves, avec chaque outil ;
//   5. tous les états des trois visites ;
//   6. les recettes : chacune se trouve en suivant ce qui est écrit, et aucune n'est la seule façon d'atteindre la porte.
import { fileURLToPath } from "node:url";
import { PROFILS, STYLES, gagner, hasard } from "../../atlas/robot.mjs";
import { OBSIDIENNE, Atlas, agir, alliage, avecSac, neuf, possibles } from "./alliage.mjs";
import { INTERIEURS } from "./interieurs.mjs";
import { visites as toutesLesVisites } from "../commun/visites.mjs";
import { bonnes, epreuves as toutesLesEpreuves, tableau } from "../commun/epreuves.mjs";
import { ETAPES_OBSIDIENNE } from "./passage.mjs";
const P = OBSIDIENNE, clone = (x) => JSON.parse(JSON.stringify(x));

/* ------------------------------------------------------------------ 1. toutes les situations */
/** Ce que l'on peut faire et qui ouvre quelque chose : { fait, lieu, si }. Un alliage n'a pas de lieu : on combine partout. */
export function essentiels(pack = P) {
  const out = new Map(), file = [];
  const ajouter = (jeton) => {
    if (Array.isArray(jeton)) return jeton.forEach(ajouter);
    if (/[!=]/.test(jeton)) throw new Error(`Condition non prouvée : ${jeton}`);
    if (jeton.startsWith("balises.") || out.has(jeton)) return;
    const [famille, nom] = jeton.split("."), donneur = famille === "objet" && Object.values(pack.scenes).find((sc) => sc.donne?.includes(nom));
    const x = famille === "balise" ? { lieu: nom, si: pack.lieux[nom].balise } : famille === "epreuve" ? { lieu: nom, si: [] } : famille === "ouvrage" ? { lieu: pack.ouvrages[nom].lieu, si: pack.ouvrages[nom].si || [] }
      : famille === "scene" ? { lieu: pack.scenes[nom].lieu, si: pack.scenes[nom].si || [] } : donneur ? { lieu: donneur.lieu, si: donneur.si || [] } : pack.alliages?.[nom] ? { lieu: null, si: pack.alliages[nom].de.map((o) => `objet.${o}`) } : null;
    if (!x) throw new Error(`Condition non prouvée : ${jeton}`);
    out.set(jeton, x); file.push(...x.si);
  };
  for (const [id, l] of Object.entries(pack.lieux)) if (l.balise) ajouter(`balise.${id}`);
  for (const c of [...Object.values(pack.chemins), ...Object.values(pack.ouvrages)]) (c.si || []).forEach(ajouter);
  while (file.length) ajouter(file.shift());
  return [...out].map(([fait, x]) => ({ fait, ...x }));
}

/** Visite tous les ensembles de faits que l'on peut atteindre. Dans chacun, il faut que quelque chose reste faisable tant que tout n'est pas fait.
    « eviter » retire des chemins et « sans » des faits, pour montrer que la preuve sait échouer et ce qui est vraiment nécessaire. */
export function situations({ pack = P, depart = [], eviter = [], sans = [] } = {}) {
  const E = essentiels(pack).filter((x) => !sans.includes(x.fait)), bit = new Map(E.map((x, i) => [x.fait, 1 << i])), L = Object.keys(pack.lieux), num = new Map(L.map((l, i) => [l, i]));
  if (E.length > 30) throw new Error("Trop de faits pour les visiter un par un");
  const un = (j) => (Array.isArray(j) ? j.reduce((m, x) => m | un(x), 0) : bit.get(j) || 0), compte = (n) => { let c = 0; for (; n; n &= n - 1) c++; return c; };
  // Une condition : chaque masque doit avoir au moins un de ses faits. « ou » donne un masque à plusieurs bits, un fait retiré donne 0 et ferme.
  const lire = (si) => { const l = (si || []).filter((j) => Array.isArray(j) || !j.startsWith("balises.")); return { m: l.map(un), n: Math.max(0, ...(si || []).filter((j) => !Array.isArray(j) && j.startsWith("balises.")).map((j) => Number(j.slice(8)))) }; };
  const ok = (c, f, n) => { for (const m of c.m) if (!(f & m)) return false; return n >= c.n; };
  const B = E.reduce((m, x, i) => (x.fait.startsWith("balise.") ? m | (1 << i) : m), 0), but = bit.get(`balise.${pack.porte}`), tout = (1 << E.length) - 1;
  const C = Object.entries(pack.chemins).filter(([id]) => !eviter.includes(id)).map(([, c]) => ({ a: num.get(c.a), b: num.get(c.b), ...lire(c.si) }));
  const A = E.map((x) => ({ lieu: x.lieu === null ? -1 : num.get(x.lieu), ...lire(x.si) })), cles = C.reduce((m, c) => c.m.reduce((t, x) => t | x, m), 0), seuils = [...new Set(C.map((c) => c.n))];
  // Les lieux joignables ne dépendent que de quelques faits : on les garde en mémoire.
  const connus = new Map();
  const joignables = (f, n) => {
    const cle = `${f & cles}|${seuils.filter((x) => n >= x).length}`;
    if (!connus.has(cle)) { let la = 1 << num.get(pack.depart), avant = 0; while (avant !== la) { avant = la; for (const c of C) if (ok(c, f, n) && ((la >> c.a) & 1) !== ((la >> c.b) & 1)) la |= (1 << c.a) | (1 << c.b); } connus.set(cle, la); }
    return connus.get(cle);
  };
  const d0 = depart.reduce((m, f) => m | (bit.get(f) || 0), 0), vus = new Uint8Array(2 ** Math.max(0, E.length - 3)), file = [d0], impasses = [];
  const marquer = (f) => { const i = f >>> 3, b = 1 << (f & 7); if (vus[i] & b) return false; vus[i] |= b; return true; };
  marquer(d0);
  let nombre = 0, lieuxMax = 0, sansPorte = 0, bloques = 0;
  while (file.length) {
    const f = file.pop(), n = compte(f & B), la = joignables(f, n);
    nombre++; lieuxMax = Math.max(lieuxMax, compte(la));
    let suite = 0;
    for (let i = 0; i < A.length; i++) if (!(f & (1 << i)) && (A[i].lieu < 0 || (la >> A[i].lieu) & 1) && ok(A[i], f, n)) { suite++; const g = f | (1 << i); if (marquer(g)) file.push(g); }
    if (!suite && f !== tout) { bloques++; if (impasses.length < 20) impasses.push(E.filter((_, i) => f & (1 << i)).map((x) => x.fait)); }
    if (!suite && !(f & but)) sansPorte++;
  }
  return { faits: E.length, situations: nombre, impasses, bloques, sansPorte, lieux: lieuxMax, tousLesLieux: lieuxMax === L.length };
}
/** Une personne qui revient de l'ancienne Aventure avec n chapitres finis. */
export const reprise = (n) => { const s = neuf(); for (const e of ETAPES_OBSIDIENNE.slice(0, n)) for (const f of [...e.chemins.flatMap((id) => [`chemin.${id}`, ...id.split("~").map((l) => `vu.${l}`)]), ...e.faits, `vu.${e.balise}`, `balise.${e.balise}`]) Atlas.ici(P, s).faits[f] = "ancien"; Atlas.ici(P, s).chapitres = Atlas.chapitresFinis(P, s); return s; };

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
const trouvailles = (s) => s.objets.filter((o) => P.objets[o].genre === "trouvaille");
function permises(s, h) {
  const g = Atlas.gestes(avecSac(P, s), s), out = [], t = trouvailles(s);
  for (const o of Atlas.sorties(P, s)) if (o.ok && o.cout <= s.elan) out.push({ v: "voyager", chemin: o.id });
  for (const id of g.scenes) for (const r of Atlas.reponses(P, s, id)) if (!r.attendre && r.cout <= s.elan) out.push(r.construire ? { v: "construire", ouvrage: r.construire[0], choix: r.construire[1] } : { v: "parler", scene: id, choix: r.id });
  for (const o of g.ouvrages) if (o.ok && o.cout <= s.elan) for (const choix of o.choix || [undefined]) out.push({ v: "construire", ouvrage: o.id, ...(choix ? { choix } : {}) });
  if (g.balise?.ok && g.balise.cout <= s.elan) out.push({ v: "allumer" });
  if (g.epreuve && !g.epreuve.issue && g.epreuve.cout <= s.elan) out.push({ v: "tenter", gestes: gagner(P.epreuves[g.epreuve.id], s.outil) });
  if (Atlas.rangsLibres(s)) for (const savoir of Atlas.SAVOIRS) if (s.savoirs[savoir] < Atlas.RANG_MAX) out.push({ v: "equiper", savoir });
  for (const o of s.objets) if (P.objets[o].genre === "talisman" && s.talisman !== o) out.push({ v: "equiper", talisman: o });
  // Deux trouvailles au hasard, sans chercher si elles vont ensemble.
  if (t.length > 1) for (let i = 0; i < 2; i++) { const a = t[Math.floor(h() * t.length)], b = t[Math.floor(h() * t.length)], id = alliage(P, a, b); if (a !== b && !(id && s.objets.includes(id))) out.push({ v: "combiner", avec: [a, b] }); }
  return out;
}
export function parties(nombre = 60, pas = 500) {
  const bilan = { parties: nombre, coups: 0, aSec: 0, essais: 0, trouves: 0, finies: 0 };
  for (let g = 1; g <= nombre; g++) {
    const h = hasard(g * 7919);
    let s = g % 10 ? neuf(6) : reprise((g / 10) % 9);
    for (let i = 0; i < pas; i++) {
      if (h() < 0.12) s = { ...s, elan: s.elan + Atlas.elanDuJour(1 + Math.floor(h() * 5)) };
      const a = permises(s, h), choix = a[Math.floor(h() * a.length)], avant = s.objets.length;
      if (!choix) throw new Error(`Rien à faire : ${Atlas.ici(P, s).lieu}, partie ${g}`);
      s = agir(P, s, choix).etat; bilan.coups++;
      if (choix.v === "combiner") { bilan.essais++; if (s.objets.length > avant) bilan.trouves++; }
      if (s.elan < 0 || s.objets.length < avant || new Set(s.objets).size !== s.objets.length) throw new Error("Solde négatif, objet perdu ou objet en double");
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
  const pack = avecSac(P, s), g = Atlas.gestes(pack, s), out = [];
  for (const id of g.scenes) {
    const r = Atlas.reponses(P, s, id).filter((x) => !x.attendre), c = r[style.choix % r.length];
    if (c && (style.complet || !c.cout || c.construire)) out.push({ cout: c.cout, action: c.construire ? { v: "construire", ouvrage: c.construire[0], choix: c.construire[1] } : { v: "parler", scene: id, choix: c.id } });
  }
  if (g.epreuve && !g.epreuve.issue) out.push({ cout: g.epreuve.cout, action: { v: "tenter", gestes: gagner(P.epreuves[g.epreuve.id], s.outil, style.choix % 2 ? "reconnu" : "franchi") || gagner(P.epreuves[g.epreuve.id], s.outil) } });
  for (const o of g.ouvrages) if (!o.fait && o.ok && (style.complet || o.id === "soufflerie")) out.push({ cout: o.cout, action: { v: "construire", ouvrage: o.id, ...(o.choix ? { choix: o.choix[style.choix % o.choix.length] } : {}) } });
  if (g.balise?.ok) out.push({ cout: g.balise.cout, action: { v: "allumer" } });
  return out;
}
const chez = (s, lieu) => { const n = clone(s); Atlas.ici(P, n).lieu = lieu; Atlas.ici(P, n).faits[`vu.${lieu}`] = 1; return n; };
export function robot(profil, style, { semaines = 120, depart = neuf() } = {}) {
  let s = depart, porte = null, depense = 0, voyages = 0, combines = 0;
  for (let w = 1; w <= semaines; w++) for (let j = 1; j <= profil.jours(w - 1); j++) {
    s = { ...s, elan: s.elan + Atlas.elanDuJour(j) };
    for (let garde = 0; ; garde++) {
      if (garde > 3000) throw new Error("Le robot tourne en rond");
      const p = possibles(P, s)[0];
      if (p && style.combine !== false) { s = agir(P, s, { v: "combiner", avec: P.alliages[p].de }).etat; combines++; continue; }
      if (Atlas.rangsLibres(s)) { s = agir(P, s, { v: "equiper", savoir: style.savoirs.find((k) => s.savoirs[k] < Atlas.RANG_MAX) }).etat; continue; }
      let x = aFaire(s, style)[0];
      if (!x) {
        const d = itineraires(s), ici = Atlas.ici(P, s).lieu, buts = Object.keys(d).filter((l) => l !== ici && ((style.complet && !Atlas.vrai(P, s, `vu.${l}`)) || aFaire(chez(s, l), style).length));
        let but = buts.sort((a, b) => d[a].cout - d[b].cout || d[a].n - d[b].n || (a < b ? -1 : 1)).map((l) => d[l].premier)[0];
        // Les derniers chemins, pour avoir tout vu.
        if (!but && style.complet) for (const l of Object.keys(d)) but ||= Atlas.sorties(P, s, l).filter((o) => o.ok && !o.ouvert).map((o) => (l === ici ? o : d[l].premier))[0];
        if (!but) return { etat: s, porte, fin: w, depense, voyages, combines };
        x = { action: { v: "voyager", chemin: but.id }, cout: but.cout };
      }
      if (x.cout > s.elan) break;
      const r = agir(P, s, x.action);
      s = r.etat; depense += r.cout;
      if (x.action.v === "voyager") voyages++;
      if (porte === null && Atlas.vrai(P, s, `epreuve.${P.porte}`)) porte = w;
      if (!style.complet && Atlas.vrai(P, s, `balise.${P.porte}`)) return { etat: s, porte, fin: w, depense, voyages, combines };
    }
  }
  return { etat: s, porte, fin: null, depense, voyages, combines };
}
export const profils = () => PROFILS.map((p) => { const direct = robot(p, { ...STYLES.DIRECT, choix: 0 }), complets = [0, 1, 2].map((choix) => robot(p, { ...STYLES.COMPLET, choix })); return { profil: p.nom, porte: direct.fin, tout: complets[0].fin, complets, voyages: complets[0].voyages }; });

/* ------------------------------------------------------------------ 4, 5 et 6 */
export const epreuves = () => toutesLesEpreuves(P);
export const visites = () => toutesLesVisites(INTERIEURS);
/** Sans cette recette, atteint-on encore la porte ? Et sans aucune ? « bloques » compte les balises et passages laissés de côté, jamais la porte. */
export const sansRecette = (...ids) => situations({ sans: ids.map((id) => `objet.${id}`) }).sansPorte === 0;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dire = (ok, t) => { console.log(`${ok ? "OK   " : "NON  "}${t}`); if (!ok) process.exitCode = 1; };
  const s = situations(), t = Atlas.totaux(P), n = (x) => x.toLocaleString("fr-FR");
  console.log(`Obsidienne : ${t.lieux} lieux, ${t.chemins} chemins, ${t.balises} balises, ${t.total} Élan, ${Object.keys(P.alliages).length} alliages.\n`);
  dire(!s.impasses.length && !s.sansPorte && s.tousLesLieux, `${n(s.situations)} situations possibles avec ${s.faits} faits qui ouvrent quelque chose : ${s.bloques} impasse, les ${s.lieux} lieux sont joignables.`);
  for (let k = 1; k <= 9; k++) { const x = situations({ depart: Object.keys(Atlas.ici(P, reprise(k)).faits) }); if (x.bloques || !x.tousLesLieux) dire(false, `Reprise de l'ancienne Aventure, ${k} chapitres : ${x.bloques} impasse`); }
  dire(situations({ eviter: ["palier~gueule"] }).bloques > 0, "La preuve sait échouer : sans le dernier chemin, elle trouve l'impasse.");
  dire(["semelles", "masque", "lunettes"].every((id) => sansRecette(id)) && sansRecette("semelles", "masque", "lunettes"), "La porte s'atteint sans aucune recette : par les dalles ou par la benne.");
  dire(!situations({ sans: ["objet.semelles", "objet.masque", "ouvrage.dalles", "ouvrage.benne"] }).tousLesLieux, "Sans recette, sans dalles et sans benne, on ne passe pas : la règle sert à quelque chose.");
  const h = parties();
  dire(true, `${h.parties} parties au hasard, ${n(h.coups)} coups : ${h.aSec} fois sans un seul Élan, toujours un retour gratuit au village. ${n(h.essais)} essais de combinaison, ${h.trouves} alliages, aucun objet perdu.`);
  const p = profils();
  dire(p.every((x) => x.porte && x.complets.every((c) => c.fin && c.depense === t.total)), "Les huit profils ouvrent la porte et finissent tout, avec chacun des choix.");
  console.table(p.map((x) => ({ profil: x.profil, "semaine de la porte": x.porte, "semaine où tout est fait": x.tout, voyages: x.voyages })));
  const e = epreuves(), v = visites();
  dire(bonnes(e), "Chaque épreuve se gagne de deux façons, avec ou sans outil. Courir échoue, ne pas bouger aussi.");
  console.table(tableau(e));
  dire(v.every((x) => !x.impasses), `Trois visites, ${v.reduce((a, x) => a + x.etats, 0)} états : aucun ne bloque.`);
  console.table(v);
}
