/* L'essai jouable : toucher l'arbre, plonger, glisser dans le temps, trier, ouvrir une bulle. Rien n'est gardé, rien n'est envoyé.
     ?debut   un seul souvenir   ·   ?liste   la version simple   ·   ?plus   avec TITAN+   ·   ?film   le temps avance à la main (film.mjs) */
import { trier } from "../tri.mjs";
import { accesPage } from "../acces.mjs";
import ESSAI from "./souvenirs-essai.mjs";
import { imageDe } from "./images.mjs";
import { scene } from "./scene.mjs";
import { dehors } from "./dehors.mjs";
import { aCote, cadre, endroits, lisse, LISIBLES, place } from "./place.mjs";

const q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), calme = matchMedia("(prefers-reduced-motion: reduce)");
const TRIS = { tout: "Tout", premieres: "Premières fois", records: "Records", sports: "Sports", village: "Village" };
const GROUPES = { course: "Course", velo: "Vélo", natation: "Natation", marche: "Marche", muscu: "Musculation", yoga: "Yoga", grimpe: "Grimpe", danse: "Danse", village: "Village" };
const plus = q.has("plus"), SOUVENIRS = q.has("debut") ? ESSAI.debut : ESSAI.tout, pages = ESSAI.pages.map((jour) => ({ jour })), pageDu = new Set(ESSAI.pages);
const grand = (t) => t[0].toUpperCase() + t.slice(1), graineDe = (t) => { let h = 7; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };

/* ---------- l'état ---------- */
const masques = new Set();
let toutes = [], liste = [], ou_est = [], tri = "tout", etat = "dehors", ouverte = null, enListe = false;
let cam = 0, but = null, vitesse = 0, avance = 0, plonge = 1, ouvre = 0, temps = 0, range = 1;
function calculer() {
  const avant = new Map(toutes.map((b) => [b.id, b]));
  toutes = SOUVENIRS.filter((b) => !masques.has(b.id)).map((b) => { const a = avant.get(b.id), g = graineDe(b.id); return { ...b, g, image: imageDe(b), rang: a?.rang ?? 0, cote: a?.cote ?? 1, vis: a?.vis ?? 0 }; });
  ranger(!avant.size);
}
function ranger(tout_de_suite = false) {
  liste = trier(toutes, tri);
  const place = new Map(liste.map((b, i) => [b.id, i])); ou_est = endroits(liste);
  for (const b of toutes) {
    const i = place.get(b.id); b.de = { rang: b.rang - cam, cote: b.cote, vis: b.vis };
    b.vers = i === undefined ? { rang: b.rang - cam, cote: b.cote, vis: 0 } : { rang: ou_est[i], cote: i % 2 ? 1 : -1, vis: 1 };
    if (b.de.vis < 0.01 && i !== undefined) b.de.rang = ou_est[i] + 6;
    b.retard = i === undefined ? 0 : Math.min(i, 12) * 0.022;
    if (tout_de_suite) Object.assign(b, b.vers);
  }
  cam = 0; but = null; vitesse = 0; range = tout_de_suite ? 1 : 0;
  $("mot").textContent = toutes.length === 1 ? "Le prochain souvenir viendra se poser ici." : liste.length ? "" : { village: "Le village se souviendra aussi.", records: "Ton premier record viendra se poser ici." }[tri] || "Rien ici pour l’instant.";
  $("tri").hidden = SOUVENIRS.length < 4; // rien à trier tant qu'il n'y a que deux ou trois souvenirs
  for (const b of $("tri").children) b.setAttribute("aria-pressed", String(b.dataset.tri === tri));
  if (enListe) ecrireListe(); dire(true);
}
/** La bulle qui est devant, pour un endroit donné. */
const devant = (v) => { let k = 0; ou_est.forEach((x, i) => { if (Math.abs(x - v) < Math.abs(ou_est[k] - v)) k = i; }); return k; };
const fond = () => ou_est.at(-1) || 0;
let ou = "";
function dire(force) { const b = liste[devant(cam)], t = !b || toutes.length === 1 ? "" : tri === "sports" ? GROUPES[b.groupe] || grand(b.groupe) : b.mois; if (force || t !== ou) $("ou").textContent = ou = t; }

/* ---------- la lumière ---------- */
const lumiere = $("lumiere"), S = q.has("liste") ? null : scene(lumiere, { finesse: Math.min(2, devicePixelRatio || 1) });
let C = cadre(innerWidth, innerHeight), creux = [0, 0];
function mesurer() {
  C = cadre(innerWidth, innerHeight); S?.taille(C.W, C.H);
  if (etat === "dehors") { creux = dehors($("dehors"), C.W, C.H, Math.min(2, devicePixelRatio || 1), Math.min(14, toutes.length)); $("dehors").style.transformOrigin = `${creux[0]}px ${creux[1]}px`; }
}
const poussieres = Array.from({ length: 46 }, (_, i) => ({ g: graineDe(`p${i}`), h: graineDe(`${i}q`), z: graineDe(`r${i}r`) }));
const noms = new Map(), boite = $("bulles");
function nommer(b, p, d) {
  let e = noms.get(b.id);
  if (!e) {
    e = document.createElement("button"); e.type = "button"; e.className = "bulle"; e.dataset.taille = b.taille; e.innerHTML = "<b></b><span></span>"; e.firstChild.textContent = b.nom; e.lastChild.textContent = b.date;
    e.onclick = () => ouvrir(b); e.onfocus = () => { if (e.matches(":focus-visible")) but = ou_est[liste.indexOf(b)]; };
    noms.set(b.id, e); const suivante = [...boite.children].find((x) => Number(x.dataset.i) > liste.indexOf(b)); boite.insertBefore(e, suivante || null);
  }
  e.dataset.i = liste.indexOf(b); const cote = p.dessous ? "dessous" : b.cote > 0 ? "droite" : "gauche"; if (e.dataset.cote !== cote) e.dataset.cote = cote;
  if (e.toggleAttribute("data-loin", d > 4.3) !== e.loin) e.loin = d > 4.3;
  const k = p.dessous ? 1 : Math.max(0.86, 1 - 0.035 * Math.max(0, d)), x = p.dessous ? p.x : p.x - Math.sign(b.cote) * (p.r + 11), y = p.dessous ? p.y + p.r + 18 : p.y;
  e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(${p.dessous ? "-50%,0" : cote === "droite" ? "-100%,-50%" : "0,-50%"}) scale(${k.toFixed(3)})`;
  e.style.opacity = p.nom.toFixed(3); e.lastChild.style.opacity = (p.date ?? 1).toFixed(2); e.lastChild.style.display = d > 5.2 ? "none" : "";
  if (!p.dessous) e.style.maxWidth = `${Math.max(96, Math.min(190, (b.cote > 0 ? x : C.W - x) - 14))}px`;
  e.vu = true; b.p = p;
}

function image(dt) {
  temps += dt;
  if (plonge < 1) { plonge = Math.min(1, plonge + dt / 1.05); if (plonge === 1) dedans(); }
  if (range < 1) { range = Math.min(1, range + dt / 1.05); }
  ouvre += ((ouverte ? 1 : 0) - ouvre) * (1 - Math.exp(-dt * 7)); if (calme.matches || Math.abs((ouverte ? 1 : 0) - ouvre) < 0.002) ouvre = ouverte ? 1 : 0;
  // glisser : le doigt tient les bulles ; lâchées, elles courent un peu puis se posent
  const fin = fond(), avant = cam;
  if (but !== null) { cam += (but - cam) * (1 - Math.exp(-dt * 6)); if (Math.abs(but - cam) < 0.004) { cam = but; but = null; } }
  else if (!doigt) {
    cam += vitesse * dt; vitesse *= Math.exp(-dt * 2.6);
    if (cam < 0 || cam > fin) { cam += ((cam < 0 ? 0 : fin) - cam) * (1 - Math.exp(-dt * 9)); vitesse *= Math.exp(-dt * 12); }
    else if (Math.abs(vitesse) < 0.9) { cam += (ou_est[devant(cam)] - cam) * (1 - Math.exp(-dt * 4)); vitesse *= Math.exp(-dt * 6); }
  }
  avance += (cam - avant); const recul = 11 * Math.pow(1 - lisse(0.32, 1, plonge), 1.6);
  if (cam !== avant) dire();
  const o = lisse(0, 1, ouvre), dessin = [];
  for (const e of noms.values()) e.vu = false;
  for (const p of poussieres) { // des grains de lumière, à des profondeurs différentes
    const z = (p.z + temps * 0.006 - (avance + recul * 0.5) * -0.05) % 1, e = Math.pow(((z % 1) + 1) % 1, 2.2) * 1.25 + 0.03, a = p.g * 6.283; dessin.push([-1, C.fuite[0] + Math.sin(a + temps * 0.02) * e * C.l * 0.75, C.fuite[1] + (0.42 + 0.58 * Math.abs(Math.cos(a))) * e * C.H * 0.72, 1.1 + 3.4 * e * p.h, lisse(0, 0.12, e) * lisse(1.25, 0.8, e) * (0.35 + 0.4 * Math.sin(temps * (0.4 + p.h) + a * 9)) * (1 - 0.6 * o), -1, 1, p.g]);
  }
  for (const b of toutes) {
    if (range < 1) { const t = lisse(b.retard, b.retard + 0.74, range); b.rang = b.de.rang + (b.vers.rang - b.de.rang) * t; b.cote = b.de.cote + (b.vers.cote - b.de.cote) * t; b.vis = b.de.vis + (b.vers.vis - b.de.vis) * t; } else Object.assign(b, b.vers);
    const d = b.rang - (b.vis > 0.99 || b.vers.vis ? cam : 0) + recul, p = place(C, d, b.cote, b.taille, b.g, toutes.length === 1 ? 1 : liste.length), w = aCote(C, b.g), v = lisse(0, 1, b.vis);
    let x = w.x + (p.x - w.x) * v + Math.sin(temps * 0.5 + b.g * 50) * Math.min(5, p.r * 0.09), y = w.y + (p.y - w.y) * v + Math.sin(temps * 0.62 + b.g * 90) * Math.min(6, p.r * 0.11), r = w.r + (p.r - w.r) * v, vue = w.vue + (p.vue - w.vue) * v, nom = p.nom * lisse(0.9, 1, b.vis) * lisse(0.75, 1, Math.abs(b.cote));
    if (ouverte === b || b.sort) { const k = b === ouverte ? o : o; x += (C.W / 2 - x) * k; y += (C.H * (C.H < 720 ? 0.225 : 0.265) - y) * k; r += (Math.min(C.l * 0.3, C.H * (C.H < 720 ? 0.14 : 0.165)) - r) * k; vue += (1 - vue) * k; nom *= 1 - lisse(0, 0.35, k); if (!ouverte && o === 0) b.sort = false; }
    else { x += (x - C.W / 2) * 0.35 * o; y += (y - C.H * 0.3) * 0.22 * o; vue *= 1 - 0.86 * o; nom *= 1 - lisse(0, 0.5, o); }
    if (recul > 0.02) nom *= lisse(0.8, 1, plonge);
    if (vue > 0.004 && r < C.H) dessin.push([b === ouverte || b.sort ? -5 : d, x, y, r, vue, b.image, 0.92 + 0.1 * b.taille / 3, b.g]);
    if (nom > 0.02 && d < LISIBLES + 1) nommer(b, { ...p, x, y, r, nom }, d); else b.p = { x, y, r, nom: 0, vue };
  }
  for (const [id, e] of noms) if (!e.vu) { if (document.activeElement === e) { e.style.opacity = 0; continue; } e.remove(); noms.delete(id); }
  dessin.sort((a, b) => b[0] - a[0]);
  S?.dessiner({ temps, avance: avance + recul * 1.6, calme: enListe && !ouverte ? 0.5 : 0.55 * o, vif: 1 - lisse(0.4, 1, plonge), fuite: C.fuite, liste: dessin.map((x) => x.slice(1)) });
  if (etat === "plonge") { const t = plonge, e = $("dehors").style, z = Math.exp(Math.log(15) * Math.pow(Math.min(1, t / 0.6), 1.7)); e.transform = `scale(${z})`; e.opacity = 1 - lisse(0.4, 0.62, t); }
  return plonge < 1 || range < 1 || doigt || Math.abs(vitesse) > 0.02 || but !== null || (ouvre > 0 && ouvre < 1) || cam !== avant;
}

/* ---------- entrer, sortir ---------- */
function mettre(e) { etat = e; $("arbre").dataset.etat = e; }
function entrer() {
  if (etat === "plonge") { plonge = 1; dedans(); return; }
  $("dedans").hidden = false;
  if (!S || calme.matches || q.has("liste")) { plonge = 1; dedans(); basculer(true); return; }
  mettre("plonge"); plonge = 0; reveiller();
}
function dedans() { mettre("dedans"); $("dehors").style.transform = ""; $("dehors").style.opacity = 1; dire(true); }
function sortir() { $("dedans").hidden = true; if (enListe) basculer(false); mettre("dehors"); mesurer(); $("entrer").focus({ preventScroll: true }); }
$("entrer").onclick = entrer; $("sortir").onclick = sortir;

/* ---------- le doigt ---------- */
let doigt = null;
lumiere.addEventListener("pointerdown", (e) => { if (etat === "plonge") return entrer(); if (etat !== "dedans" || ouverte || enListe || doigt) return; doigt = { id: e.pointerId, y: e.clientY, x: e.clientX, y0: e.clientY, cam, t: e.timeStamp, bouge: false }; vitesse = 0; but = null; lumiere.setPointerCapture(e.pointerId); reveiller(); });
lumiere.addEventListener("pointermove", (e) => {
  if (!doigt || e.pointerId !== doigt.id) return;
  if (Math.abs(e.clientY - doigt.y0) > 7) doigt.bouge = true; if (!doigt.bouge) return;
  const pas = C.H * 0.118, fin = fond(), dy = (e.clientY - doigt.y) / pas, dehors = cam < 0 || cam > fin, dt = Math.max(1, e.timeStamp - doigt.t) / 1000;
  cam += dy * (dehors ? 0.3 : 1); vitesse = vitesse * 0.6 + (dy / dt) * 0.4; doigt.y = e.clientY; doigt.t = e.timeStamp;
});
const lacher = (e) => {
  if (!doigt || e.pointerId !== doigt.id) return; const f = doigt; doigt = null;
  if (f.bouge) { if (e.timeStamp - f.t > 90) vitesse = 0; vitesse = Math.max(-26, Math.min(26, vitesse)); return; }
  if (e.type === "pointercancel") return; vitesse = 0; const b = sous(e.clientX, e.clientY); if (!b) return;
  const v = ou_est[liste.indexOf(b)]; if (v - cam > LISIBLES) but = v; else ouvrir(b);
};
lumiere.addEventListener("pointerup", lacher); lumiere.addEventListener("pointercancel", lacher);
lumiere.addEventListener("wheel", (e) => { e.preventDefault(); if (etat !== "dedans" || ouverte) return; but = null; vitesse = Math.max(-26, Math.min(26, vitesse - e.deltaY * 0.035)); reveiller(); }, { passive: false });
/** Ce qui est sous le doigt : une bulle, ou son nom. */
function sous(x, y) {
  let mieux = null, note = 1e9;
  for (const b of liste) { const p = b.p; if (!p || (p.vue ?? 1) < 0.3) continue; const l = Math.hypot(x - p.x, y - p.y) - Math.max(p.r, 24), e = p.nom > 0.4 ? noms.get(b.id)?.getBoundingClientRect() : null, dans = e && x > e.left - 6 && x < e.right + 6 && y > e.top - 4 && y < e.bottom + 4; const n = dans ? -20 : l; if (n < 0 && n < note) { note = n; mieux = b; } }
  return mieux;
}
addEventListener("keydown", (e) => {
  if (e.key === "Escape") { if (ouverte) fermer(); else if (etat === "dedans") sortir(); return; }
  if (etat !== "dedans" || ouverte || enListe) return; const pas = { ArrowUp: 1, PageUp: 6, ArrowDown: -1, PageDown: -6 }[e.key]; if (!pas) return;
  e.preventDefault(); but = ou_est[Math.max(0, Math.min(liste.length - 1, devant(but ?? cam) + pas))] ?? 0; reveiller();
});

/* ---------- une bulle ouverte ---------- */
let retour = null;
function ouvrir(b) {
  retour = document.activeElement; ouverte = b; b.sort = true;
  $("o-nom").textContent = b.nom; $("o-date").textContent = b.date; $("o-phrase").textContent = b.phrase;
  $("o-chiffres").replaceChildren(...b.chiffres.map((x) => Object.assign(document.createElement("li"), { textContent: x })));
  $("o-seance").hidden = !b.seance; $("o-page").hidden = !pageDu.has(b.jour); $("ouverte").hidden = false; $("dedans").inert = true; $("dedans").style.opacity = 0; $("o-nom").focus({ preventScroll: true }); reveiller();
}
function fermer() { ouverte = null; $("ouverte").hidden = true; $("dedans").inert = false; $("dedans").style.opacity = ""; reveiller(); if (retour?.isConnected) retour.focus({ preventScroll: true }); }
$("fermer").onclick = fermer; $("ouverte").onclick = (e) => { if (e.target === e.currentTarget) fermer(); };
let minuterie = 0;
function annoncer(texte, action) { const p = $("dit"); p.textContent = texte; if (action) { const b = document.createElement("button"); b.type = "button"; b.textContent = action[0]; b.onclick = () => { p.textContent = ""; action[1](); }; p.append(" ", b); } clearTimeout(minuterie); minuterie = setTimeout(() => { p.textContent = ""; }, 5000); }
$("o-seance").onclick = () => { const d = ouverte.date; fermer(); annoncer(`Dans TITAN : la séance du ${d}.`); };
$("o-page").onclick = () => { const oui = accesPage(pages, ouverte.jour, { plus }).oui; fermer(); annoncer(oui ? "Dans TITAN : la page de l’album." : "Les pages de l’album sont dans TITAN+."); };
$("o-masquer").onclick = () => { const b = ouverte, c = cam; fermer(); masques.add(b.id); calculer(); cam = Math.min(c, fond()); for (const x of toutes) x.de.rang += cam; annoncer("Souvenir masqué.", ["Annuler", () => { masques.delete(b.id); calculer(); reveiller(); }]); };

/* ---------- la version simple ---------- */
function ecrireListe() {
  $("liste").firstElementChild.replaceChildren(...liste.map((b) => { const li = document.createElement("li"), e = document.createElement("button"); e.type = "button"; e.dataset.taille = b.taille; e.innerHTML = "<i></i><span><b></b><span></span></span>"; e.querySelector("b").textContent = b.nom; e.querySelector("span span").textContent = b.date; e.onclick = () => ouvrir(b); li.append(e); return li; }));
  $("remettre").hidden = !masques.size; $("remettre").textContent = masques.size > 1 ? `Remettre les ${masques.size} souvenirs masqués` : "Remettre le souvenir masqué";
}
$("remettre").onclick = () => { masques.clear(); calculer(); };
function basculer(v) { enListe = v; $("liste").hidden = !v; $("bulles").hidden = v; $("liste-ou-bulles").setAttribute("aria-label", v ? "Voir les bulles" : "Voir en liste"); $("liste-ou-bulles").hidden = !S; if (v) ecrireListe(); $("ou").style.visibility = v ? "hidden" : ""; reveiller(); }
$("liste-ou-bulles").onclick = () => basculer(!enListe);

/* ---------- le tri ---------- */
for (const [id, nom] of Object.entries(TRIS)) { const b = document.createElement("button"); b.type = "button"; b.dataset.tri = id; b.textContent = nom; b.onclick = () => { if (tri === id) { but = 0; return reveiller(); } tri = id; ranger(calme.matches); reveiller(); }; $("tri").append(b); }

/* ---------- l'horloge : soixante images par seconde quand ça bouge, trente au repos, aucune quand on ne regarde pas ---------- */
let dernier = 0, saute = false, bouge = true, lents = 0, vues = 0;
function reveiller() { bouge = true; }
function tourner(t) {
  requestAnimationFrame(tourner);
  if (document.hidden || etat === "dehors") { dernier = 0; return; }
  if (!bouge && (saute = !saute)) return;
  const dt = dernier ? Math.min(0.05, (t - dernier) / 1000) : 0.016;
  if (bouge && dernier) { vues++; if (t - dernier > 24) lents++; if (vues > 45) { if (lents > 20 && S && S.finesse() > 1) S.taille(C.W, C.H, Math.max(1, S.finesse() * 0.75)); vues = lents = 0; } } // un téléphone modeste : moins fin, aussi fluide
  dernier = t; bouge = image(enListe && calme.matches ? 0 : dt);
}
calculer(); mesurer(); image(0); addEventListener("resize", () => { mesurer(); reveiller(); });
if (q.has("film")) { window.avancer = (ms) => { image(ms / 1000); for (const a of document.getAnimations()) { a.pause(); a.currentTime = (a.currentTime || 0) + ms; } }; window.essai = { ouvrir: (id) => ouvrir(toutes.find((b) => b.id.startsWith(id))), noms: () => liste.map((b) => b.id), aller: (n) => { but = ou_est[n]; }, pousser: (dy) => { cam += dy / (C.H * 0.118); vitesse = 0; }, lancer: (v) => { vitesse = v; }, ou: (id) => toutes.find((b) => b.id.startsWith(id)).p }; } else requestAnimationFrame(tourner);
window.pret = true;
