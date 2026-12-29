// La petite scène, près du feu. Le modèle, les places et les mesures viennent de la finition visuelle (scene.mjs) ; ici, ce que le jeu en fait.
import * as M from "./scene.mjs"; import { meubler } from "./meubles.mjs"; import { repere } from "./places.mjs"; const { ici } = repere(M.SITE), { LIEUX: L, BANCS } = M, Y = L.flute.y, Q = { ...L.luth_assis, x: L.luth_assis.x + Math.sin(L.luth_assis.cap) * 0.07, z: L.luth_assis.z + Math.cos(L.luth_assis.cap) * 0.07 }, a = ici(2.75, -2.35), b = ici(1.2, -1.25);
// ce qui se joue en ce moment : tant que cela dure, on peut s'asseoir et écouter
const ouverte = (o) => { const s = o.jeu.l.sites.scene; return !s.abime && !s.bord; }, joue = (o) => o.toujours || ouverte(o) && o.jeu.h.tous.some((p) => p.etage && p.etage === o.f.etages.planches && p.e?.concert);
// une seule personne à la fois sur les planches, et personne tant que le rideau est troué
const libre = (o, p, F) => (!ouverte(o) || o.jeu.h.tous.some((q) => q !== p && (q.etage === o.f.etages.planches || q.file?.some((e) => e.concert))) ? null : F());
// un morceau dure une quarantaine de secondes : le temps que le public arrive
const long = (o, p, nom, s = 42) => Math.round(s / o.jeu.h.duree(p, nom));
const concert = (nom, plus = {}) => ({ qui: ["maia"], etage: "planches", f: (o, p) => libre(o, p, () => o.geste(nom, { tours: long(o, p, nom), dit: "concert", etape: { concert: 1 }, ...plus })) });
const place = (i) => ({ place: () => BANCS[i], qui: [["nine", "lison"], ["odile", "marthe"], ["sacha", "gil"], ["thais", "solene"]][i], presse: 1, f(o) { if (!joue(o)) return null; const q = BANCS[i], s = [q.x + Math.sin(q.cap) * 0.44, q.z + Math.cos(q.cap) * 0.44]; return [{ aller: s, dit: "marche" }, { faire: "debout", cap: q.cap, d: 0.45, dit: "marche" }, { faire: "assis", cap: q.cap, assis: 1, vers: [q.x, q.z], d: 60, dit: "ecoute", attend: (p) => (!joue(o) && p.t > 2) || p.t > 60 }, { faire: "joie", cap: q.cap, d: 3.2, dit: "ecoute" }]; } });
export default {
  modele: M, max: 1, nom: "La petite scène", le: "la petite scène", de: "de la scène", e: "e", toit_: "le rideau", apporte: ["Maïa y donne des concerts, et le village vient écouter."], fini: ["La scène est prête. Maïa va jouer."],
  haut: 3.8, devant: { x: -8.0, z: -0.6, zoom: 0.42 }, abords: (f) => meubler(f, [["tambour", "tambour", L.tambour, { y: Y, niveaux: [1], cache: 1 }]]), clos: (n) => (n ? [[-6.26, 3.2, -6.24, 3.3]] : []),       // au large d'un poteau du rideau
  reserve: { L: 1.7, etabli: { x: -10.7, z: -3.0, n: 3 }, chevre: { x: -5.15, z: 3.5, quoi: "bois", n: 3 }, toit: { bois: [-8.6, 2.6, 2.2] } },
  chantier: { d: 10, base: 0.05, vue: { x: -8.6, z: 1.0, zoom: 0.52 }, tour: 2.3, haut: [3.6], fete: [-12.9, -2.2, 3.9] },
  trou: { L: 1.7, chevre: { x: -10.95, z: -0.6, quoi: "bois", n: 3 }, sol: [[-12.3, -1.5, 0.10], [-12.5, -2.6, -0.30], [-9.8, -3.9, 0.25]], attend: [-13.0, -3.8], vue: { x: -9.2, z: 0.2, zoom: 0.50 }, haut: 0.4 },
  lampes: { 1: M.LAMPE.map((q) => [q.x, q.y + 0.6, q.z, 3.0]) },
  etages: { planches: { bas: [a.x, a.z], haut: [b.x, b.z, Y], d: 1.7 } },
  gestes: {
    luthScene: { ...concert("luth_assis", { lieu: "luth_assis", contacts: [] }), place: () => Q }, fluteScene: { ...concert("flute", { lieu: "flute" }), place: () => L.flute },
    // le tambour ne sort que pour ce morceau
    tambourScene: { ...concert("tambour", { lieu: "tambour" }), place: () => L.tambour, f: (o, p) => libre(o, p, () => o.geste("tambour", { tours: long(o, p, "tambour"), dit: "concert", etape: { concert: 1, fin: () => o.plusTard(-8.2, 1.2, 2.4, () => o.c.cacher(...o.P.tambour)) }, debut: () => o.montrer(...o.P.tambour), contacts: Array.from({ length: long(o, p, "tambour") }, (_, k) => ({ s: 0.75, tour: k, d: 0.05, sansSuite: 1, mesure: (p) => Math.min(o.ecartMain(p, "R", "tambour"), o.ecartMain(p, "L", "tambour")), fait: (p) => o.son("planche", p, { g: 0.5, vitesse: 0.55 }) })) })) },
    conteScene: { qui: ["anselme"], etage: "planches", place: () => L.raconter, f: (o, p) => libre(o, p, () => o.geste("parler", { lieu: "raconter", outil: null, tours: long(o, p, "parler"), dit: "conte", etape: { concert: 1 } })) },
    ecoute1: place(0), ecoute2: place(1), ecoute3: place(2), ecoute4: place(3),
  },
};
