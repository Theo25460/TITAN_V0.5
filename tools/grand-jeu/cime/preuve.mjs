// La preuve qu'aucun joueur ne peut rester coincé à la Cime, et que chacun a une fin entière.
//   node tools/grand-jeu/cime/preuve.mjs     → tout vérifier et afficher les nombres (quelques secondes)
//   1. toutes les situations, pour chaque façon d'arriver : avec ou sans les noms, la corde, les lettres, la lampe ;
//   2. des parties au hasard avec le vrai moteur, où les autres régions continuent de changer pendant la montée ;
//   3. une fois le feu du sommet allumé, la fin se joue jusqu'à la dernière page sans un seul Élan ;
//   4. les huit profils sportifs, jusqu'au bout ;
//   5. tous les états du mur ;
//   6. toutes les nuits de la fin : chaque choix, chaque Effacé, chaque habitant.
import { fileURLToPath } from "node:url";
import { PROFILS, STYLES, hasard } from "../../atlas/robot.mjs";
import { visites as toutesLesVisites } from "../commun/visites.mjs";
import { CALMES, CHOIX, CIME as P, Atlas, arriver, noter } from "./avant.mjs";
import { INTERIEURS } from "./interieurs.mjs";
import { AUTRES, MONTENT, PAR_IMAGE, nuit } from "./fin.mjs";
const vrai = (s, j) => Atlas.vrai(P, s, j), FIN = "scene.dernierepage";
/** Les faits d'ailleurs qui ouvrent ou ferment une scène d'ici : tous leurs mélanges. */
export const QUI_COMPTENT = ["aube:scene.lettres", "aube:scene.firmin", "marees:scene.armande", "marees:scene.veille", "obsidienne:scene.basile", "aurores:scene.sentinelle"];
const melanges = (cles) => cles.reduce((l, c) => l.flatMap((x) => CHOIX[c].map((v) => ({ ...x, [c]: v }))), [{}]);

/* ------------------------------------------------------------------ 1. toutes les situations */
/** Visite tous les ensembles de faits, avec les conditions du vrai moteur. « eviter » retire des chemins, pour montrer que la preuve sait échouer. */
export function situations({ faits = {}, objets = [], eviter = [] } = {}) {
  const L = Object.keys(P.lieux), C = Object.entries(P.chemins).filter(([id]) => !eviter.includes(id)).map(([, c]) => c);
  // Les scènes que rien ne relit ne changent aucune situation : on vérifie seulement qu'elles s'ouvrent toutes, à la fin.
  const lus = JSON.stringify([P.lieux, P.chemins, P.ouvrages, P.scenes, P.chapitres]).replace(/"!/g, '"'), compte = Object.keys(P.scenes).filter((id) => lus.includes(`"scene.${id}"`) || (P.scenes[id].donne || []).some((o) => lus.includes(`"objet.${o}"`)));
  const actes = [...compte.map((id) => ({ fait: `scene.${id}`, lieu: P.scenes[id].lieu, si: P.scenes[id].si || [], donne: P.scenes[id].donne || [] })),
    ...L.filter((l) => P.lieux[l].balise).map((l) => ({ fait: `balise.${l}`, lieu: l, si: P.lieux[l].balise, donne: [] })), ...Object.entries(P.ouvrages).map(([id, o]) => ({ fait: `ouvrage.${id}`, lieu: o.lieu, si: o.si || [], donne: [] }))];
  const base = arriver(faits, { objets }), etat = (m) => { const f = actes.filter((_, i) => m & (1 << i)); return { ...base, objets: [...base.objets, ...f.flatMap((a) => a.donne)], regions: { ...base.regions, cime: { ...base.regions.cime, faits: Object.fromEntries(f.map((a) => [a.fait, 1])) } } }; };
  const vus = new Set([0]), file = [0], bilan = { situations: 0, impasses: 0, lieux: 0, scenes: new Set() };
  while (file.length) {
    const m = file.pop(), s = etat(m), ici = new Set([P.depart]);
    for (let n = 0; n !== ici.size;) { n = ici.size; for (const c of C) if (ici.has(c.a) !== ici.has(c.b) && (c.si || []).every((j) => vrai(s, j))) { ici.add(c.a); ici.add(c.b); } }
    bilan.situations++; bilan.lieux = Math.max(bilan.lieux, ici.size);
    let suite = 0;
    actes.forEach((a, i) => { if (m & (1 << i) || !ici.has(a.lieu) || !a.si.every((j) => vrai(s, j))) return; suite++; const n = m | (1 << i); if (!vus.has(n)) { vus.add(n); file.push(n); } });
    if (!suite && !vrai(s, FIN)) bilan.impasses++;
    for (const [id, sc] of Object.entries(P.scenes)) if (ici.has(sc.lieu) && (sc.si || []).every((j) => vrai(s, j))) bilan.scenes.add(id);
  }
  return bilan;
}
export function toutesLesArrivees() {
  const t = { arrivees: 0, situations: 0, impasses: 0, lieux: Infinity, scenes: new Set(), fins: 0 };
  for (const faits of melanges(QUI_COMPTENT)) for (const objets of [[], ["corde"]]) {
    const x = situations({ faits, objets });
    t.arrivees++; t.situations += x.situations; t.impasses += x.impasses; t.lieux = Math.min(t.lieux, x.lieux);
    x.scenes.forEach((id) => t.scenes.add(id));
    if (["chaiserentre", "piedsessuyes", "quelleslettres"].filter((id) => x.scenes.has(id)).length === 1 && x.scenes.has("dernierepage")) t.fins++;
  }
  return t;
}

/* ------------------------------------------------------------------ 2 et 3. des parties au hasard */
function permises(s) {
  const g = Atlas.gestes(P, s), out = [];
  for (const o of Atlas.sorties(P, s)) if (o.ok && o.cout <= s.elan) out.push({ v: "voyager", chemin: o.id });
  for (const id of g.scenes) for (const r of Atlas.reponses(P, s, id)) if (r.cout <= s.elan) out.push({ v: "parler", scene: id, choix: r.id });
  for (const o of g.ouvrages) if (o.ok && o.cout <= s.elan) for (const choix of o.choix || [undefined]) out.push({ v: "construire", ouvrage: o.id, ...(choix ? { choix } : {}) });
  if (g.balise?.ok && g.balise.cout <= s.elan) out.push({ v: "allumer" });
  if (Atlas.rangsLibres(s)) for (const savoir of Atlas.SAVOIRS) if (s.savoirs[savoir] < Atlas.RANG_MAX) out.push({ v: "equiper", savoir });
  return out;
}
/** Les chemins gratuits d'ici vers un lieu. */
function rentrer(s, but) {
  const de = new Map([[Atlas.ici(P, s).lieu, null]]), file = [...de.keys()];
  while (file.length && !de.has(but)) { const u = file.shift(); for (const o of Atlas.sorties(P, s, u)) if (o.ok && o.ouvert && !de.has(o.vers)) { de.set(o.vers, [u, o.id]); file.push(o.vers); } }
  if (!de.has(but)) return null;
  const pas = []; for (let l = but; de.get(l); l = de.get(l)[0]) pas.unshift(de.get(l)[1]);
  return pas;
}
/** Le feu du sommet brûle : la fin se joue-t-elle jusqu'à la dernière page, à zéro Élan ? Rend le nombre de gestes, ou null. */
export function finGratuite(s0) {
  let s = { ...s0, elan: 0 }, n = 0;
  const faire = (a) => { s = Atlas.agir(P, s, a).etat; n++; }, ORDRE = ["vient", "lumieres", "loin", "six", "troisjours"];
  const chemin = rentrer(s, "sommet");
  if (!chemin) return null;
  chemin.forEach((c) => faire({ v: "voyager", chemin: c }));
  for (const id of ORDRE) if (!vrai(s, `scene.${id}`)) faire({ v: "parler", scene: id, choix: Atlas.reponses(P, s, id)[0].id });
  for (const c of ["sommet~descente", "descente~seuil"]) faire({ v: "voyager", chemin: c });
  for (let garde = 0; !vrai(s, FIN) && garde < 9; garde++) { const id = Atlas.gestes(P, s).scenes[0]; if (!id) return null; faire({ v: "parler", scene: id, choix: Atlas.reponses(P, s, id)[0].id }); }
  return vrai(s, FIN) ? n : null;
}
export function parties(nombre = 120, pas = 260) {
  const bilan = { parties: nombre, coups: 0, aSec: 0, finies: 0, change: 0, gratuites: 0 };
  for (let g = 1; g <= nombre; g++) {
    const h = hasard(g * 7919), un = (l) => l[Math.floor(h() * l.length)];
    let s = arriver(Object.fromEntries([...Object.entries(CHOIX).map(([k, v]) => [k, un(v)]), ...CALMES.map((k) => [k, h() < 0.5 ? 1 : null])]), { elan: 4, objets: ["corde", "gauche", "moufle", "sel"].filter(() => h() < 0.5) }), allume = false;
    for (let i = 0; i < pas; i++) {
      if (h() < 0.15) s = { ...s, elan: s.elan + Atlas.elanDuJour(1 + Math.floor(h() * 5)) };
      // La personne retourne finir quelque chose dans une autre région, au milieu de la montée. Les lettres se figent une fois la fin jouée.
      if (h() < 0.03) { const [k, v] = un(Object.entries(CHOIX)), [r, f] = k.split(":"); if (!s.regions[r].faits[f] && !(k === "aube:scene.lettres" && vrai(s, "scene.loin"))) { s = noter(JSON.parse(JSON.stringify(s)), k, un(v.filter(Boolean))); bilan.change++; } }
      const a = permises(s);
      if (a.length) { s = Atlas.agir(P, s, un(a)).etat; bilan.coups++; }
      if (s.elan < 0 || new Set(s.objets).size !== s.objets.length) throw new Error("Solde négatif ou objet en double");
      if (s.elan === 0) { bilan.aSec++; for (const l of Object.keys(P.lieux)) if ((l === P.depart || vrai(s, `vu.${l}`)) && !rentrer(s, l)) throw new Error(`Coincé : ${Atlas.ici(P, s).lieu} vers ${l}, partie ${g}`); }
      if (vrai(s, "balise.sommet") && !vrai(s, FIN) && (!allume || h() < 0.2)) { allume = true; if (finGratuite(s) === null) throw new Error(`Fin bloquée, partie ${g}`); bilan.gratuites++; }
    }
    if (vrai(s, FIN)) bilan.finies++;
  }
  return bilan;
}

/* ------------------------------------------------------------------ 4. les huit profils */
function aFaire(s, style) {
  const g = Atlas.gestes(P, s), out = [];
  for (const id of g.scenes) { const r = Atlas.reponses(P, s, id), c = r[style.choix % r.length]; if (style.complet || !c.cout) out.push({ cout: c.cout, action: { v: "parler", scene: id, choix: c.id } }); }
  if (g.balise?.ok) out.push({ cout: g.balise.cout, action: { v: "allumer" } });
  if (style.complet) for (const o of g.ouvrages) if (!o.fait && o.ok) out.push({ cout: o.cout, action: { v: "construire", ouvrage: o.id, ...(o.choix ? { choix: o.choix[style.choix % o.choix.length] } : {}) } });
  return out;
}
export function robot(profil, style, depart) {
  let s = depart, fin = null, depense = 0;
  for (let w = 1; w <= 60; w++) for (let j = 1; j <= profil.jours(w - 1); j++) {
    s = { ...s, elan: s.elan + Atlas.elanDuJour(j) };
    for (let garde = 0; ; garde++) {
      if (garde > 500) throw new Error("Le robot tourne en rond");
      let x = aFaire(s, style)[0];
      if (!x) {
        // Le lieu le moins cher où il y a quelque chose à faire, ou que l'on n'a jamais vu.
        const ici = Atlas.ici(P, s).lieu, d = { [ici]: { cout: 0, n: 0, o: null } }, file = [ici];
        while (file.length) { file.sort((a, b) => d[a].cout - d[b].cout || d[a].n - d[b].n); const u = file.shift(); for (const o of Atlas.sorties(P, s, u)) if (o.ok) { const c = d[u].cout + o.cout; if (!d[o.vers] || c < d[o.vers].cout) { d[o.vers] = { cout: c, n: d[u].n + 1, o: d[u].o || o }; file.push(o.vers); } } }
        const chez = (l) => { const n = JSON.parse(JSON.stringify(s)); Atlas.ici(P, n).lieu = l; Atlas.ici(P, n).faits[`vu.${l}`] = 1; return n; };
        const buts = Object.keys(d).filter((l) => l !== ici && (aFaire(chez(l), style).length || (style.complet && !vrai(s, `vu.${l}`)))).sort((a, b) => d[a].cout - d[b].cout || d[a].n - d[b].n);
        let o = buts[0] && d[buts[0]].o;
        if (!o && style.complet) for (const l of Object.keys(d)) o ||= Atlas.sorties(P, s, l).filter((y) => y.ok && !y.ouvert).map((y) => (l === ici ? y : d[l].o))[0];
        if (!o) return { etat: s, fin, tout: w, depense };
        x = { cout: o.cout, action: { v: "voyager", chemin: o.id } };
      }
      if (x.cout > s.elan) break;
      const r = Atlas.agir(P, s, x.action);
      s = r.etat; depense += r.cout;
      if (fin === null && vrai(s, FIN)) { fin = w; if (!style.complet) return { etat: s, fin, tout: null, depense }; }
    }
  }
  return { etat: s, fin, tout: null, depense };
}
export const profils = () => PROFILS.map((p) => ({ profil: p.nom, fin: robot(p, { ...STYLES.DIRECT, choix: 0 }, arriver()).fin, complets: [0, 1, 2].map((choix) => robot(p, { ...STYLES.COMPLET, choix }, arriver())) }));

/* ------------------------------------------------------------------ 5 et 6 */
export const visites = () => toutesLesVisites(INTERIEURS);
/** Toutes les nuits. Les images ne dépendent pas les unes des autres : on épuise donc chaque image, avec tout ce qui la change. */
export function nuits() {
  const t = { nuits: 0, vides: 0, trop: 0, images: new Set(), textes: new Set() }, G = Object.keys(MONTENT);
  const voir = (faits, gens = []) => {
    const n = nuit(arriver(faits), gens);
    t.nuits++;
    for (const i of n) { if (!i.textes.length || i.textes.some((x) => typeof x !== "string" || !x)) t.vides++; if (i.textes.length > PAR_IMAGE) t.trop++; t.images.add(`${i.id}|${i.textes.join("|")}`); i.textes.forEach((x) => t.textes.add(x)); }
    return n;
  };
  for (const faits of melanges(["aube:epreuve.porte", "marees:epreuve.passe", "obsidienne:epreuve.gueule", "aurores:epreuve.pente"])) voir(faits);
  for (const faits of melanges(["marees:scene.foyer", "obsidienne:scene.seul", "aurores:scene.cercleneige", "aube:scene.lettres"])) voir(faits);
  for (let m = 0; m < 2 ** CALMES.length; m++) voir(Object.fromEntries(CALMES.filter((_, i) => m & (1 << i)).map((j) => [j, 1])));
  for (let m = 0; m < 2 ** G.length; m++) voir({}, G.filter((_, i) => m & (1 << i)));
  return t;
}
export const phrasesDeLaNuit = () => [...Object.values(AUTRES).flat()];

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dire = (ok, x) => { console.log(`${ok ? "OK   " : "NON  "}${x}`); if (!ok) process.exitCode = 1; }, n = (x) => x.toLocaleString("fr-FR"), t = Atlas.totaux(P);
  console.log(`La Cime : ${t.lieux} lieux, ${t.chemins} chemins, ${t.balises} balises, ${t.total} Élan, aucune épreuve.\n`);
  const a = toutesLesArrivees();
  dire(!a.impasses && a.lieux === t.lieux && a.fins === a.arrivees, `${a.arrivees} façons d'arriver, ${n(a.situations)} situations : ${a.impasses} impasse. Chacune mène à la dernière page, avec un seul retour au village.`);
  dire(a.scenes.size === Object.keys(P.scenes).length, `Les ${a.scenes.size} scènes se jouent toutes, selon ce qu'on a fait avant.`);
  dire(situations({ eviter: ["sommet~descente"] }).impasses > 0, "La preuve sait échouer : sans la descente, elle trouve l'impasse.");
  const h = parties();
  dire(h.finies > 0 && h.gratuites > h.finies / 2, `${h.parties} parties au hasard, ${n(h.coups)} coups, ${h.change} changements venus d'ailleurs en pleine montée : toujours un retour gratuit. ${h.gratuites} fois, la fin entière jouée à zéro Élan.`);
  const p = profils();
  dire(p.every((x) => x.fin && x.complets.every((c) => c.tout && c.depense === t.total)), "Les huit profils arrivent à la dernière page, et finissent tout avec chacun des choix.");
  console.table(p.map((x) => ({ profil: x.profil, "semaine de la dernière page": x.fin, "semaine où tout est fait": x.complets[0].tout })));
  const v = visites();
  dire(v.every((x) => !x.impasses), `Le mur : ${v[0].etats} états, aucun ne bloque.`);
  const f = nuits();
  dire(!f.vides && !f.trop, `${n(f.nuits)} nuits de la fin : ${n(f.images.size)} images différentes, aucune vide.`);
}
