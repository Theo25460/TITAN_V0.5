// La mesure : le vrai décor, un personnage qui marche, quatre niveaux. Rien n'est jugé sur un ordinateur : c'est le téléphone qui répond.
import * as T from "../lib/three.mjs";
import { Moteur, NIVEAUX, options } from "./moteur.mjs";
import { Lieu } from "./lieu.mjs";
import { preparer, modele, poids } from "./charge.mjs";
import { Feu } from "./feu.mjs";
import { Heure } from "./heure.mjs";
import { Objets } from "./objets.mjs";
import { lireIci } from "./ici.mjs";
import { Corps, POSES, poseMarche, attente, habiller } from "./gens.mjs";
import { U } from "./lumiere.mjs";
const $ = (n) => document.getElementById(n), V = (x, y, z) => new T.Vector3(x, y, z);
const NOMS = { léger: "Léger", simple: "Simple", moyen: "Moyen", beau: "Beau" };
// la promenade : du feu au puits, puis au ponton
const CHEMIN = [[1.6, 0.9], [1.9, 2.4], [2.0, 4.2], [5.0, 4.6], [7.4, 4.4], [4.6, 7.2], [0.5, 10.5], [-2.8, 14.6], [-3.0, 18.5], [-3.0, 22.2]];
try {
  const m = new Moteur($("toile")); preparer(m.rendu, () => ($("d").textContent = `${(poids.octets / 1048576).toFixed(1)} Mo reçus`), 5.4e6); options.qualite = 1;
  const l = await new Lieu().charger(m), f = new Feu(m, l.feuImage), h = new Heure(m, l), ici = lireIci(l.d), o = new Objets(m, l, ici); await l.relief(Object.assign(m, { niveau: 3 })); m.niveau = 1; m.appliquer(); f.vise = f.force = 1; U.uVie.value[0].set(0, 0, 9, 1); U.uVie.value[1].set(9, 4, 8, 1); o.lanterne.visible = true;
  const lum = new T.Vector4(1, 1, 1, 1), faire = async (n, femme, x, z, cap) => { let c; try { const g = await modele(`donnees/${n}.glb`); habiller(g.scene, lum); c = new Corps(g.scene, g.animations, { hauteur: femme ? 1.62 : 1.74 }); } catch (e) { console.warn("personnage", n, e.message); c = new Corps(attente(lum, { femme, hauteur: femme ? 1.62 : 1.74 })); } m.scene.add(c.racine); c.racine.position.set(x, l.pied(x, z), z); c.racine.rotation.y = cap; return c; };
  const isaure = await faire("isaure", true, -1.1, -0.83, 0.93), joueur = await faire("joueur", false, 1.6, 0.9, 0); isaure.prendre(POSES.assise, 0); isaure.jouer("assise_raconte"); isaure.poidsClip = isaure.mixer ? 1 : 0; isaure.vise = V(0.4, 0.8, 1.5);
  const courbe = new T.CatmullRomCurve3(CHEMIN.map(([x, z]) => V(x, 0, z))), L = courbe.getLength(); let s = 0, ph = 0, cap = 0, lacet = 0, halte = 3.5; const P = V(0, 0, 0), R = V(0, 0, 0);
  m.boucles.push((dt) => {
    // d'abord la vue la plus lourde du chapitre : le feu, Isaure et le joueur ensemble ; puis la marche
    if (halte > 0) halte -= dt; else { const n = s + dt * 2.1; if (n > L * 0.99) { s = 0; halte = 3.5; } else s = n; } const pose = halte > 0; const k = s / L, a = courbe.getPointAt(k), t = courbe.getTangentAt(k); const y = l.pied(a.x, a.z), c = Math.atan2(t.x, t.z); cap += Math.atan2(Math.sin(c - cap), Math.cos(c - cap)) * Math.min(1, dt * 6); if (s < 0.1) lacet = cap; lacet += Math.atan2(Math.sin(cap - lacet), Math.cos(cap - lacet)) * Math.min(1, dt * 1.3); joueur.racine.position.set(a.x, y, a.z); joueur.racine.rotation.y = pose ? -2.2 : cap; ph += dt * 6.4; if (!joueur.jouer(pose ? "debout_repos" : "marche")) joueur.prendre(pose ? POSES.debout : poseMarche(ph, 1, 0)); joueur.vitesse = 16; ici(a.x, a.z, lum, 1);
    isaure.avance(dt); U.uTeteP.value.copy(isaure.point("head")).y += 0.1; joueur.avance(dt); const q = joueur.point("hand_R"); o.lanterne.position.copy(q).add(V(0, -0.27, 0)); P.set(a.x - Math.sin(lacet) * 3.2, y + 1.9, a.z - Math.cos(lacet) * 3.2); R.set(a.x + Math.sin(lacet) * 1.6, y + 1.15, a.z + Math.cos(lacet) * 1.6); if (pose) { const q = 0.95 + Math.sin(halte) * 0.12; P.set(a.x + Math.sin(q) * 3.2, y + 1.9, a.z + Math.cos(q) * 3.2); R.set(a.x - Math.sin(q) * 1.6, y + 1.15, a.z - Math.cos(q) * 1.6); } m.camera.position.copy(P); m.camera.lookAt(R); if (m.camera.fov !== 57) { m.camera.fov = 57; m.camera.updateProjectionMatrix(); } });
  m.surIps = () => { $("n").textContent = m.ips.toFixed(0); $("quoi").textContent = `images par seconde · ${NOMS[NIVEAUX[m.niveau].nom]}`; };
  m.demarrer(); if (options.pas) m.avance(0.01); $("vif").hidden = false; $("t").textContent = "Ton téléphone suit-il ?"; $("d").textContent = "Le vrai décor défile pendant 40 secondes, à quatre niveaux de beauté. Garde la page ouverte, puis envoie une capture du résultat."; $("b").hidden = false; window.PRET = true; window.M = { m, l, poids };
  const attends = (ms) => new Promise((ok) => setTimeout(ok, ms));
  $("b").onclick = async () => {
    const court = options.vite > 1 ? 0.12 : 1; $("bas").hidden = true; $("r").hidden = $("plus").hidden = true; const res = [];
    for (let i = 0; i < NIVEAUX.length; i++) {
      m.niveau = i; m.appliquer(); s = 0; halte = 5; await attends(1500 * court); const D = []; let av = 0, on = true; const t = (x) => { if (av) D.push(x - av); av = x; if (on) requestAnimationFrame(t); }; requestAnimationFrame(t); await attends(8500 * court); on = false; if (D.length < 2) D.push(1000, 1000);
      const d = [...D].sort((a, b) => a - b), moy = D.reduce((a, b) => a + b, 0) / D.length, pire = d[Math.min(d.length - 1, Math.floor(d.length * 0.95))]; res.push({ nom: NOMS[NIVEAUX[i].nom], ips: 1000 / moy, bas: 1000 / pire, l: m.toile.width, h: m.toile.height, a: m.mesures.appels, t: m.mesures.triangles }); if (moy > 125) break;
    }
    const bon = res.filter((r) => r.bas >= 27).pop(); $("bas").hidden = false; $("t").textContent = bon ? (bon.nom === "Beau" ? "Fluide, même au plus beau." : `Fluide jusqu’à « ${bon.nom} ».`) : "Trop lent. Il faut alléger."; $("d").textContent = "Moyenne d’images par seconde, puis les moments les plus lents."; const g = $("r"); g.replaceChildren(...res.flatMap((r) => { const a = document.createElement("dt"), b = document.createElement("dd"), c = document.createElement("dd"), i = document.createElement("i"); a.textContent = r.nom; b.className = "b"; i.style.width = Math.min(100, (r.ips / 60) * 100) + "%"; b.append(i); c.className = "n"; c.textContent = `${r.ips.toFixed(0)} / ${r.bas.toFixed(0)}`; return [a, b, c]; })); g.hidden = false;
    let puce = ""; try { const gl = m.rendu.getContext(), e = gl.getExtension("WEBGL_debug_renderer_info"); puce = e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); } catch { /* caché */ } const z = res[res.length - 1]; $("plus").hidden = false; $("plus").textContent = `${puce} · écran ${innerWidth} × ${innerHeight} ×${devicePixelRatio} · image ${z.l} × ${z.h} · ${z.a} dessins · ${Math.round(z.t / 1000)} k triangles · ${(poids.octets / 1048576).toFixed(1)} Mo`; $("b").textContent = "Mesurer encore"; m.niveau = 1; m.appliquer(); window.FINI = res;
  };
} catch (e) { console.error(e); window.RATE = true; $("t").textContent = "La page n’a pas pu se charger."; $("d").textContent = String(e.message || e).slice(0, 160); }
