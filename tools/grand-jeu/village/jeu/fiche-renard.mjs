// La tanière du renard. Le modèle, les places et les mesures viennent de la finition visuelle (taniere.mjs) ; ici, ce que le jeu en fait.
import * as M from "./taniere.mjs"; import { Renard } from "./renard.mjs";
export default {
  modele: M, fichier: "taniere", nom: "La tanière du renard", le: "la tanière du renard", de: "de la tanière", e: "e", apporte: ["Le renard fait un tour pour toi.", "Le renard suit une piste.", "Le renard fait un tour avec Nine."], fini: ["Le renard a sa tanière.", "La tanière a sa butte et sa porte ronde.", "La tanière est finie, avec sa tourelle."],
  haut: 1.9, devant: { x: -4.7, z: -14.4, zoom: 0.36 }, degage: { arbres: [[-10.2, -15.6, 1]] },
  reserve: { L: 1.5, etabli: { x: -8.9, z: -14.5, n: 2 }, chevre: { x: -10.3, z: -12.0, quoi: "bois", n: 3 }, toit: { bois: [-5.2, 1.8, -12.6] } },
  chantier: { d: 10, base: 0.1, vue: { x: -5.4, z: -13.4, zoom: 0.46 }, tour: 2.6, haut: [2, 2.2, 3.8], fete: [0.8, -12.6, 4.2] },
  lampes: { 1: [{ x: -7.0, z: -12.6, h: 0.9, f: 1.6 }] },                                     // la petite porte est éclairée
  trou: { L: 1.5, monte: [-2.4, -9.6], sol: [[-7.4, -15.0, 0.10], [-8.7, -14.9, -0.30], [-8.1, -14.2, 0.25]], attend: [-9.6, -14.6], vue: { x: -5.6, z: -13.6, zoom: 0.40 }, haut: 0.4, 2: M.TROU[1] },                       // au niveau 2, la butte est en herbe : c'est le toit de paille qui se troue
  fumees: { 2: [{ x: M.FUMEE[2][0], y: M.FUMEE[2][1], z: M.FUMEE[2][2], force: 0.45 }], 3: [{ x: M.FUMEE[3][0], y: M.FUMEE[3][1], z: M.FUMEE[3][2], force: 0.45 }] },
  vit: Renard,
  gestes: {
    // le renard vient se mettre sous sa main ; elle le caresse du cou vers la queue
    caresser: { qui: ["nine"], f(o) {
      const r = o.vit; if (!r?.disponible) return null; const a = M.LIEUX.caresser, s = Math.sin(a.cap), c = Math.cos(a.cap), cap = a.cap + Math.PI / 2, F = o.geste("caresser", { tours: 4, contacts: [0.5, 1.5, 2.5].map((k) => ({ k, d: 0.3, sansSuite: 1, mesure: (p) => r.b.ecart(o.main(p, "R")) })) });
      F[0].debut = (p) => r.venir(p, a.x + 0.07 * c + 0.42 * s, a.z - 0.07 * s + 0.42 * c, cap); F[1].debut = (p) => { o.qui = p.nom; r.b.donner([{ faire: "caresse", d: 99, fondu: 0.2 }]); }; F[1].fin = () => { r.b.donner([{ faire: "debout", d: 1 }]); r.laisser(); };
      F.splice(1, 0, { faire: "debout", cap: a.cap, dit: "caresser", place: [a.x, a.z], attend: () => r.arrive || r.hote?.nom !== "nine" }); return F;
    } },
    // l'écuelle se remplit ; elle est vide la fois d'après, quand personne ne regarde
    nourrir: { qui: ["lison", "basile"], f(o) {
      if (!o.vide) { o.plusTard(-5.4, -14.4, 1.5, () => { o.vide = 1; o.c.cacher(...o.P.ecuelle_pleine); o.montrer(...o.P.ecuelle); }); return null; }
      return o.geste("pencher", { lieu: "nourrir", dit: "nourrir", outil: "seau", contacts: [{ s: 1.5, d: 0.3, mesure: (p) => Math.max(0, o.ecart(p, "seau", "ecuelle") - 0.35), fait: (p) => { o.vide = 0; o.c.cacher(...o.P.ecuelle); o.montrer(...o.P.ecuelle_pleine); o.son("eau", p, { g: 0.5, vitesse: 1.5 }); } }] });
    } },
    // le renard fait son tour, elle l'imite
    imiter: { qui: ["nine"], des: 2, f(o) { const r = o.vit; if (!r?.disponible) return null; const F = o.geste("imiter", { tours: 3 }); F[1].debut = (p) => { o.qui = p.nom; if (r.disponible) r.tour(); }; return F; } },
  },
};
