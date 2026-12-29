import { Moteur, options } from "./moteur.mjs"; import { preparer, poids } from "./charge.mjs"; import { Lieu } from "./lieu.mjs"; import { Vue } from "./camera.mjs"; import { Habitants } from "./gens.mjs"; import { Feu } from "./feu.mjs"; import { oiseaux } from "./oiseaux.mjs"; import { Interface } from "./interface.mjs";
const m = new Moteur(document.getElementById("toile")); preparer(m.rendu); const l = new Lieu(m), h = new Habitants(m, l); await Promise.all([l.charger(), h.charger(), document.fonts.load("700 18px TitanText"), document.fonts.load("500 18px TitanText"), document.fonts.load("700 27px TitanDisplay")]);
const v = new Vue(m.camera), f = new Feu(m, l.im, 0, l.haut(0, 0) + 0.10, 0), i = new Interface(m, l); oiseaux(m); v.appliquer(); m.avantTri = () => { l.trier(m.camera); i.suivre(); };
for (const n of options.etat.split(",").filter(Boolean)) l.etat(n, true); if (l.sites.auberge.bati) f.cheminee(1, l.sites.auberge.x - 2.35, l.sites.auberge.y + 6.5, l.sites.auberge.z + 0.2, 0.8);
// place d'essai pour les images fixes : Isaure raconte, les autres vivent autour
const P = Math.PI, linge = { bleu: [0.62, 0.80, 1.0], ocre: [1.05, 0.72, 0.38], creme: [1, 0.95, 0.86], vert: [0.70, 0.86, 0.52] };
h.poser("Isaure", { genre: "isaure", x: -0.35, z: 1.92, cap: P - 0.1, geste: "assise_raconte", phase: 0.3 });
h.poser("Odile", { nue: true, linge: linge.bleu, taille: 0.97, x: 1.86, z: -0.25, cap: -P / 2 - 0.1, geste: "assis", phase: 0.2 });
h.poser("Joren", { cape: [0.060, 0.082, 0.040], linge: linge.creme, taille: 1.05, x: 4.75, z: 6.0, cap: 1.75, geste: "ramasse", phase: 0.5 });
h.poser("Lison", { cape: [0.22, 0.095, 0.030], linge: linge.creme, taille: 0.92, x: -1.0, z: 4.6, cap: P + 0.1, geste: "marche", phase: 0.1 });
h.poser("Tomaz", { nue: true, linge: linge.ocre, taille: 1.03, x: -4.2, z: -16.6, cap: 2.8, geste: "ramasse", phase: 0.6 });
m.boucles.push((dt) => h.avance(dt)); window.J = { m, l, v, h, f, i, poids }; l.tous(); m.image(0.5); m.demarrer(); window.PRET = true;
