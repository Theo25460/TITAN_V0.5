// Les cinq vues. page : l'état du village ; de et vers : la caméra ; f : l'ouverture en degrés ; ouv : le rayon de l'objectif en mètres (plus il est grand, plus le fond est flou) ; avant : ce qu'on prépare. Rien n'est ajouté au village :
// les habitants sont partis, et on vide la place d'un bâtiment voisin, ou on ôte la boîte aux lettres, quand ils passent devant le sujet.
const TOUT = "etat=puits,auberge:3,tour:3,remparts:3,forge:3,ecurie:3,renard:3,infirmerie:3,marche:3,four,moulin,scene&semaine=44&arbre=4&souvenirs=40", SANS_TOUR = TOUT.replace("tour:3,", ""), SANS_MOULIN = TOUT.replace("moulin,", ""), P = Math.PI;
// le renard en (x, z), tourné vers cap ; la caméra tourne autour de ses yeux : az, haut, dist. q.bas et q.cote décalent le cadre
const ren = (x, z, cap, az, haut, dist, tete = [0, 0, 0], geste = "assis", temps = 0.6) => String(async (J, T, L, q) => { const b = J.p.ouvrages.la.renard.vit.b; b.poser({ x: X_, z: Z_, cap: CAP_ }, GESTE_); b.mx.update(TEMPS_); b.g.position.set(b.x, b.y, b.z); b.g.rotation.y = b.cap; for (const o of b.pres) o.visible = true; for (const o of b.loin) o.layers.disable(0);
  const os = (n) => b.pres[0].skeleton.bones.find((o) => o.name === n), h = os("head"); h.rotation.x += TETE_[0]; h.rotation.y += TETE_[1]; h.rotation.z += TETE_[2]; b.g.updateMatrixWorld(true); const p = new T.Vector3(), e = new T.Vector3(); os("eye_L").getWorldPosition(p); os("eye_R").getWorldPosition(e); p.add(e).multiplyScalar(0.5);
  q.net = [p.x, p.y, p.z]; const s = q.cote || 0, ax = -Math.cos(AZ_) * s, az = Math.sin(AZ_) * s; q.vers = [p.x + ax, p.y - (q.bas ?? 0.1), p.z + az]; q.de = [p.x + ax + Math.sin(AZ_) * DIST_, p.y + HAUT_, p.z + az + Math.cos(AZ_) * DIST_]; }).replace("X_", x).replace("Z_", z).replace("CAP_", cap).replaceAll("AZ_", az).replaceAll("HAUT_", haut).replaceAll("DIST_", dist).replaceAll("TETE_", JSON.stringify(tete)).replace("GESTE_", JSON.stringify(geste)).replace("TEMPS_", temps);
export const VUES = {
  renard: { page: TOUT, f: 18, bas: 0.09, cote: 0.02, ouv: 0.028, avant: ren(-4, 16, P + 0.5, P + 0.12, 0.03, 1.5, [0, 0, 0], "debout") },
  moulin: { page: SANS_TOUR, de: [1.4, 2.3, 18.6], vers: [4.55, 3.8, 30], f: 49, ouv: 0.12 },
  arbre: { page: SANS_TOUR, de: [4.9, 2.4, -1.2], vers: [2.3, 3.35, 6.8], f: 43, ouv: 0.12, avant: String(async (J) => { J.metiers.c.cacher(J.metiers.A.boite); }) },
  feu: { page: TOUT, de: [0.45, 1.0, -2.9], vers: [0, 0.62, 0], f: 29, ouv: 0.045, avant: String(async (J) => { J.soir.regler(0.65); }) },
  // la rive d'en face dépasse d'un seul coin, derrière la tour : on ne la dessine pas
  tour: { page: SANS_MOULIN, de: [-1.5, 4.5, 16.5], vers: [9.2, 8.1, 23.4], f: 50, ouv: 0.12, avant: String(async (J) => { J.m.scene.traverse((o) => { const A = o.geometry?.attributes; if (A?.position?.count === 2650 && !A.uv) o.visible = false; }); }) },
};
