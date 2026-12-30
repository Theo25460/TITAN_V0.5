/* L'arbre à souvenirs, vu du dedans : plonger par le creux du tronc, glisser dans le temps, trier, ouvrir une bulle, ressortir dans le village.
   Se pose dans un élément de la page, au-dessus du village. Tout arrive par arbreSouvenirs() de ../bulles.mjs, textes compris ; rien n'est gardé, rien n'est
   envoyé, aucun lien n'est ouvert : l'écran dit ce qui a été touché, l'appelant fait le reste. Le contrat est dans LIVRAISON.md. */
import { trier } from "../tri.mjs";
import { imageDe } from "./images.mjs";
import { preparer, scene } from "./scene.mjs";
import { aCote, cadre, endroits, lisse, LISIBLES, place } from "./place.mjs";
import { DECALE, PLACES, placer } from "./noms.mjs";
import { passage } from "./passage.mjs";

export { preparer };
/** La couleur où finit la plongée de l'arbre du village (village-batiments/arbre.mjs, plonge: 1). L'intérieur commence et finit dessus : aucune couture. */
export const LUMIERE = "rgb(255, 242, 199)";
const TRIS = ["tout", "premieres", "records", "sports", "village"], ENTREE = 1.05, SORTIE = 0.85, SEUIL = 0.8; // en secondes ; SEUIL : quand le village fait lui-même la plongée
const ICONES = { sortir: "M15 5l-7 7 7 7", liste: "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01", fermer: "M6 6l12 12M18 6L6 18" };
const icone = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONES[n]}"/></svg>`;
const PAGE = `<canvas data-r="lumiere" aria-hidden="true"></canvas><div data-r="passage" aria-hidden="true"></div><div data-r="voile" aria-hidden="true" hidden></div>
<div data-r="dedans"><header><button type="button" class="rond" data-r="sortir">${icone("sortir")}</button><h1 data-r="ou" aria-live="polite"></h1><button type="button" class="rond" data-r="bascule">${icone("liste")}</button></header>
<div data-r="bulles" role="group"></div><div data-r="liste" hidden><ol></ol><button type="button" data-r="remettre" hidden></button></div><p data-r="mot"></p><nav data-r="tri"></nav></div>
<section data-r="ouverte" role="dialog" aria-modal="true" hidden><button type="button" class="rond" data-r="fermer">${icone("fermer")}</button>
<div class="texte"><h2 data-r="nom" tabindex="-1"></h2><p class="date" data-r="date"></p><p class="phrase" data-r="phrase"></p><ul data-r="chiffres"></ul><button type="button" class="plein" data-r="seance"></button><div class="suite"><button type="button" data-r="page"></button><button type="button" data-r="masquer"></button></div></div></section>
<p data-r="dit" role="status"></p>`;
const graineDe = (t) => { let h = 7; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
const POUSSIERES = Array.from({ length: 46 }, (_, i) => ({ g: graineDe(`p${i}`), h: graineDe(`${i}q`), z: graineDe(`r${i}r`) }));

/**
 * @param {HTMLElement} hote  Un élément positionné, de la taille de l'image du village.
 * @param {object} entree  Ce que rend arbreSouvenirs().
 * @param {object} [o]
 * @param {() => (null | "lumiere" | {image: CanvasImageSource, creux: {x: number, y: number, r: number}} | Promise<any>)} [o.village]  Demandé en entrant et en sortant. "lumiere" : le village
 *   couvre déjà l'écran de LUMIERE, et l'y couvrira encore à la sortie.
 * @param {boolean} [o.calme]  Mouvement réduit : ni plongée ni bulles qui bougent, la liste d'abord.
 * @param {number} [o.finesse]  Pixels par point, deux au plus.
 * @param {{ seance?: (id: string) => void, page?: (jour: string) => void, masquer?: (id: string) => void, remettre?: (ids: string[]) => void, dedans?: () => void, dehors?: () => void, sorti?: () => void }} [o.quand]
 * @param {boolean} [o.piloter]  Pour film.mjs et les essais : le temps n'avance que par avancer(ms).
 */
export function ouvrirArbre(hote, entree, { village = () => null, calme = false, finesse = globalThis.devicePixelRatio || 1, quand = {}, piloter = false } = {}) {
  const racine = document.createElement("div"), E = {}, avantFocus = document.activeElement, net = Math.min(2, Math.max(1, finesse));
  racine.className = "arbre-souvenirs"; racine.innerHTML = PAGE; racine.tabIndex = -1; racine.setAttribute("role", "dialog"); racine.setAttribute("aria-modal", "true");
  for (const e of racine.querySelectorAll("[data-r]")) E[e.dataset.r] = e;
  let T, tous = [], attend = false, masques = new Set();

  /* ---------- l'état ---------- */
  let toutes = [], liste = [], ou_est = [], tri = "tout", etat = "attente", ouverte = null, enListe = false, fini = false;
  let cam = 0, but = null, vitesse = 0, avance = 0, plonge = 0, sens = 1, porte = null, ouvre = 0, temps = 0, range = 1, doigt = null, clavier = null, voile = false;
  function calculer() {
    const avant = new Map(toutes.map((b) => [b.id, b]));
    toutes = tous.filter((b) => !masques.has(b.id)).map((b) => { const a = avant.get(b.id); return { ...b, g: graineDe(b.id), image: imageDe(b), rang: a?.rang ?? 0, cote: a?.cote ?? 1, vis: a?.vis ?? 0 }; });
    for (const [id, e] of noms) { e.remove(); noms.delete(id); }
    ranger(!avant.size);
  }
  function ranger(tout_de_suite = false) {
    liste = trier(toutes, tri); ou_est = endroits(liste);
    const rang = new Map(liste.map((b, i) => [b.id, i]));
    for (const b of toutes) {
      const i = rang.get(b.id); b.i = i ?? -1; b.de = { rang: b.rang - cam, cote: b.cote, vis: b.vis };
      b.vers = i === undefined ? { rang: b.rang - cam, cote: b.cote, vis: 0 } : { rang: ou_est[i], cote: i % 2 ? 1 : -1, vis: 1 };
      if (b.de.vis < 0.01 && i !== undefined) b.de.rang = ou_est[i] + 6;
      b.retard = i === undefined ? 0 : Math.min(i, 12) * 0.022;
      if (tout_de_suite) Object.assign(b, b.vers);
    }
    cam = 0; but = null; vitesse = 0; range = tout_de_suite ? 1 : 0;
    E.mot.textContent = toutes.length === 1 ? T.seul : liste.length ? "" : !toutes.length && attend ? T.attend : !toutes.length && !masques.size ? T.zero : T.vide[tri] || T.vide.autre;
    E.tri.hidden = toutes.length < 4; // rien à trier tant qu'il n'y a que deux ou trois souvenirs
    for (const b of E.tri.children) b.setAttribute("aria-pressed", String(b.dataset.tri === tri));
    if (enListe) ecrireListe(); dire(true);
  }
  /** La bulle qui est devant, pour un endroit donné. */
  const devant = (v) => { let k = 0; ou_est.forEach((x, i) => { if (Math.abs(x - v) < Math.abs(ou_est[k] - v)) k = i; }); return k; };
  const fond = () => ou_est.at(-1) || 0;
  let ou = null;
  function dire(force) { const b = liste[devant(cam)], t = !b || toutes.length === 1 ? "" : tri === "sports" ? b.rayon : b.mois; if (force || t !== ou) E.ou.textContent = ou = t; }

  /* ---------- la lumière ---------- */
  let S = calme ? null : scene(E.lumiere, { finesse: net, perdue: () => { S = null; if (etat !== "attente" && !fini) { if (etat === "sort") return finir(); dedans(); basculer(true); } } }), C = cadre(1, 1), marges = { haut: 60, bas: 62 };
  function mesurer() { const W = racine.clientWidth || 1, H = racine.clientHeight || 1; if (W === C.W && H === C.H) return; C = cadre(W, H); marges = { haut: E.sortir.parentNode.offsetTop + E.sortir.parentNode.offsetHeight, bas: E.tri.offsetHeight || 16 }; S?.taille(W, H); for (const e of noms.values()) e.tailles = null; if (porte) sauter(); reveiller(); }
  const noms = new Map();
  function nom(b) {
    let e = noms.get(b.id); if (e) return e;
    e = document.createElement("button"); e.type = "button"; e.className = "bulle"; e.dataset.taille = b.taille; e.append(document.createElement("b"), document.createElement("span")); e.firstChild.textContent = b.nom; e.lastChild.textContent = b.date; e.pose = 0; e.large = 190; e.ou = "cote";
    e.onclick = () => ouvrir(b); e.onfocus = () => { if (e.matches(":focus-visible")) { clavier = b.id; but = ou_est[b.i]; reveiller(); } }; e.onblur = () => { if (clavier === b.id) clavier = null; };
    noms.set(b.id, e); e.dataset.i = b.i; E.bulles.insertBefore(e, [...E.bulles.children].find((x) => Number(x.dataset.i) > b.i) || null);
    return e;
  }
  /** La largeur de ce qui est écrit : sur deux lignes, un nom ne remplit pas sa boîte. */
  const regle = document.createRange(), lignes = (n) => { regle.selectNodeContents(n.firstChild); return [...regle.getClientRects()].map((x) => x.width); };
  const ecrit = (e) => { const boite = e.getBoundingClientRect().width; return boite ? Math.ceil((Math.max(...[...e.children].flatMap(lignes)) * e.offsetWidth) / boite) + 1 : Infinity; };
  /** Les mises en page d'un nom, mesurées une fois : à côté de sa bulle, puis plus étroit, puis dessous. avecDate : loin, la date attend. */
  function tailles(e, seule, avecDate, k) {
    const cle = `${seule}${avecDate}`; if (e.sorte !== cle) { e.sorte = cle; e.tailles = null; e.toggleAttribute("data-seule", seule); e.toggleAttribute("data-court", !avecDate); }
    e.tailles ||= (seule ? [280] : [190, 148, 126]).map((large) => { e.style.maxWidth = `${large}px`; return { large, l: Math.min(e.offsetWidth, ecrit(e)), h: e.offsetHeight }; });
    const l = (seule ? ["cote"] : PLACES).flatMap((ou) => e.tailles.map((t) => ({ large: t.large, ou, l: t.l * k, h: t.h * k }))), i = l.findIndex((t) => t.large === e.large && t.ou === e.ou);
    return i > 0 && e.pose > 0 ? [l[i], ...l.filter((_, j) => j !== i)] : l; // déjà écrit : il reste comme il est tant qu'il le peut
  }
  function ecrireNoms(cands, ronds, dt) {
    const la = placer(cands.map((c) => ({ ...c, x: c.x - c.sx, y: c.y - c.sy, id: c.b.id, tient: c.e.pose > 0, tailles: () => tailles(c.e, c.cote === 0, c.date, c.k) })), ronds, { ...C, ...marges }, clavier), restent = new Set();
    for (const { b, e, x, y, r, cote, k, nom: force } of cands) {
      const q = la.get(b.id), pareil = q && q.large === e.large && q.ou === e.ou; restent.add(b.id);
      if (q && !pareil && e.pose === 0) { e.large = q.large; e.ou = q.ou; } // il ne saute jamais d'une place à l'autre : il s'efface, puis revient
      e.pose = Math.max(0, Math.min(1, e.pose + (q && q.large === e.large && q.ou === e.ou ? dt * 5 : -dt * 14))); e.style.maxWidth = `${e.large}px`;
      const sous = !cote || e.ou === "sous", c = sous ? "sous" : cote > 0 ? "droite" : "gauche"; if (e.dataset.cote !== c) e.dataset.cote = c;
      const X = sous ? x : cote > 0 ? x - r - 11 : x + r + 11, Y = sous ? y + r + (cote ? 7 : 18) : y + DECALE[e.ou] * r;
      e.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px) translate(${sous ? "-50%,0" : cote > 0 ? "-100%,-50%" : "0,-50%"}) scale(${k.toFixed(3)})`;
      e.style.opacity = (e.vue = force * lisse(0, 1, e.pose)).toFixed(3); b.p.nom = e.vue;
    }
    for (const [id, e] of noms) if (!restent.has(id)) { if (document.activeElement === e) { e.style.opacity = 0; continue; } e.remove(); noms.delete(id); }
    return cands.some((c) => c.e.pose > 0 && c.e.pose < 1);
  }

  function image(dt) {
    temps += dt;
    if (etat === "entre" || etat === "sort") { plonge = Math.max(0, Math.min(1, plonge + (sens > 0 ? dt / (voile ? SEUIL : ENTREE) : -dt / (voile ? SEUIL : SORTIE)))); if (sens > 0 && plonge === 1) dedans(); if (sens < 0 && plonge === 0) return finir(), false; }
    if (range < 1) range = Math.min(1, range + dt / 1.05);
    ouvre += ((ouverte ? 1 : 0) - ouvre) * (1 - Math.exp(-dt * 7)); if (calme || Math.abs((ouverte ? 1 : 0) - ouvre) < 0.002) ouvre = ouverte ? 1 : 0;
    // glisser : le doigt tient les bulles ; lâchées, elles courent un peu puis se posent
    const fin = fond(), avant = cam;
    if (but !== null) { cam += (but - cam) * (1 - Math.exp(-dt * 6)); if (Math.abs(but - cam) < 0.004) { cam = but; but = null; } }
    else if (!doigt) {
      cam += vitesse * dt; vitesse *= Math.exp(-dt * 2.6);
      if (cam < 0 || cam > fin) { cam += ((cam < 0 ? 0 : fin) - cam) * (1 - Math.exp(-dt * 9)); vitesse *= Math.exp(-dt * 12); }
      else if (Math.abs(vitesse) < 0.9) { cam += (ou_est[devant(cam)] - cam || 0) * (1 - Math.exp(-dt * 4)); vitesse *= Math.exp(-dt * 6); }
    }
    avance += (cam - avant); const recul = 11 * Math.pow(1 - lisse(0.32, 1, plonge), 1.6);
    if (cam !== avant) dire();
    if (!S) return cam !== avant;
    // pendant le passage, tout l'intérieur suit le creux du tronc
    const [px, py] = porte ? porte.montrer(plonge, C.fuite) : [0, 0], fuite = [C.fuite[0] + px, C.fuite[1] + py];
    if (voile) voiler();
    else if (!porte && plonge < 1) racine.style.opacity = lisse(0, 0.4, plonge).toFixed(3); else if (racine.style.opacity) racine.style.opacity = "";
    const o = lisse(0, 1, ouvre), dessin = [], cands = [], ronds = [];
    for (const p of POUSSIERES) { // des grains de lumière, à des profondeurs différentes
      const z = (p.z + temps * 0.006 - (avance + recul * 0.5) * -0.05) % 1, e = Math.pow(((z % 1) + 1) % 1, 2.2) * 1.25 + 0.03, a = p.g * 6.283; dessin.push([-1, fuite[0] + Math.sin(a + temps * 0.02) * e * C.l * 0.75, fuite[1] + (0.42 + 0.58 * Math.abs(Math.cos(a))) * e * C.H * 0.72, 1.1 + 3.4 * e * p.h, lisse(0, 0.12, e) * lisse(1.25, 0.8, e) * (0.35 + 0.4 * Math.sin(temps * (0.4 + p.h) + a * 9)) * (1 - 0.6 * o), -1, 1, p.g]);
    }
    for (const b of toutes) {
      if (range < 1) { const t = lisse(b.retard, b.retard + 0.74, range); b.rang = b.de.rang + (b.vers.rang - b.de.rang) * t; b.cote = b.de.cote + (b.vers.cote - b.de.cote) * t; b.vis = b.de.vis + (b.vers.vis - b.de.vis) * t; } else Object.assign(b, b.vers);
      const d = b.rang - (b.vis > 0.99 || b.vers.vis ? cam : 0) + recul, p = place(C, d, b.cote, b.taille, b.g, toutes.length === 1 ? 1 : liste.length), w = aCote(C, b.g), v = lisse(0, 1, b.vis);
      const sx = Math.sin(temps * 0.5 + b.g * 50) * Math.min(5, p.r * 0.09), sy = Math.sin(temps * 0.62 + b.g * 90) * Math.min(6, p.r * 0.11); // elle respire
      let x = w.x + (p.x - w.x) * v + sx + px, y = w.y + (p.y - w.y) * v + sy + py, r = w.r + (p.r - w.r) * v, vue = w.vue + (p.vue - w.vue) * v, force = p.nom * lisse(0.9, 1, b.vis) * lisse(0.75, 1, Math.abs(b.cote));
      if (ouverte === b || b.sort) { x += (C.W / 2 - x) * o; y += (C.H * (C.H < 720 ? 0.225 : 0.265) - y) * o; r += (Math.min(C.l * 0.3, C.H * (C.H < 720 ? 0.14 : 0.165)) - r) * o; vue += (1 - vue) * o; force *= 1 - lisse(0, 0.35, o); if (!ouverte && o === 0) b.sort = false; }
      else { x += (x - C.W / 2) * 0.35 * o; y += (y - C.H * 0.3) * 0.22 * o; vue *= 1 - 0.86 * o; force *= 1 - lisse(0, 0.5, o); }
      if (recul > 0.02) force *= lisse(0.8, 1, plonge);
      b.p = { x, y, r, nom: 0, vue };
      if (vue > 0.004 && r < C.H) dessin.push([b === ouverte || b.sort ? -5 : d, x, y, r, vue, b.image, 0.92 + 0.1 * b.taille / 3, b.g]);
      if (vue > 0.3 && r > 4 && v > 0.5) ronds.push({ id: b.id, x: x - sx, y: y - sy, r }); // une place se juge sans le souffle : un nom posé ne clignote pas
      if (force > 0.02 && d < LISIBLES + 1 && !enListe) cands.push({ b, e: nom(b), x, y, r, d, sx, sy, taille: b.taille, nom: force, cote: p.dessous ? 0 : Math.sign(b.cote), k: p.dessous ? 1 : Math.max(0.86, 1 - 0.035 * Math.max(0, d)), date: p.dessous || p.date > 0.5 });
    }
    const change = ecrireNoms(cands, ronds, dt);
    dessin.sort((a, b) => b[0] - a[0]);
    S.dessiner({ temps, avance: avance + recul * 1.6, calme: enListe && !ouverte ? 0.5 : 0.55 * o, vif: 1 - lisse(0.4, 1, plonge), fuite, liste: dessin.map((x) => x.slice(1)) });
    return plonge < 1 || range < 1 || doigt || Math.abs(vitesse) > 0.02 || but !== null || (ouvre > 0 && ouvre < 1) || cam !== avant || change;
  }

  /* ---------- entrer, sortir ---------- */
  function mettreEtat(e) { etat = e; racine.dataset.etat = e; }
  /** L'image du village, tout de suite ou dans la demi-seconde. Sans elle, l'arbre apparaît en fondu. */
  const demander = async () => { try { return await Promise.race([village(), new Promise((r) => setTimeout(r, 500, null))]); } catch { return null; } };
  const ouvrirPorte = (v) => { porte?.fermer(); porte = v?.image && v.creux ? passage(E.passage, v, C.W, C.H, net) : null; };
  /** La lumière du seuil se retire vers le point de fuite, ou en revient. Pleine, elle est unie d'un bord à l'autre. */
  function voiler() {
    const [x, y] = C.fuite, D = Math.hypot(Math.max(x, C.W - x), Math.max(y, C.H - y)), a = D * (1 - 1.75 * lisse(-0.25, 1, plonge) + 0.27 * (1 - plonge)), px = (n) => `${(a + D * n).toFixed(1)}px`; E.voile.hidden = plonge === 1;
    E.voile.style.background = plonge === 0 ? LUMIERE : `radial-gradient(circle at ${x}px ${y}px, ${LUMIERE} ${px(0)}, rgba(255, 208, 120, .8) ${px(0.25)}, rgba(232, 146, 52, .34) ${px(0.5)}, rgba(200, 110, 30, 0) ${px(0.8)})`;
  }
  const accueillir = (v) => { voile = v === "lumiere"; E.voile.hidden = !voile; racine.style.opacity = ""; ouvrirPorte(voile ? null : v); };
  async function entrer() {
    const v = S ? await demander() : null; if (fini) return;
    hote.append(racine); mesurer(); veille.observe(racine); racine.focus({ preventScroll: true });
    if (!S) { plonge = 1; dedans(); basculer(true); return reveiller(); }
    accueillir(v); sens = 1; plonge = 0; mettreEtat("entre"); image(0); reveiller();
  }
  function dedans() { porte?.fermer(); porte = null; plonge = 1; E.voile.hidden = true; mettreEtat("dedans"); dire(true); if (racine.contains(document.activeElement) || document.activeElement === document.body) (enListe ? E.bascule.hidden ? E.sortir : E.bascule : racine).focus?.({ preventScroll: true }); quand.dedans?.(); }
  async function sortir() {
    if (fini || etat === "sort" || etat === "attente") return;
    if (ouverte) fermer();
    const seche = !S || enListe; quand.dehors?.();
    if (seche) return finir();
    const de = etat; mettreEtat("sort"); if (de !== "entre") { const v = await demander(); if (fini) return; accueillir(v); } sens = -1; reveiller();
  }
  /** Toucher pendant le passage l'achève. */
  function sauter() { if (etat === "entre") dedans(); else if (etat === "sort") finir(); reveiller(); }
  function finir() {
    if (fini) return; fini = true; cancelAnimationFrame(tour); clearTimeout(minuterie); veille.disconnect(); porte?.fermer(); S?.fermer(); racine.remove();
    if (avantFocus?.isConnected) avantFocus.focus?.({ preventScroll: true }); quand.sorti?.();
  }
  E.sortir.onclick = sortir;

  /* ---------- le doigt ---------- */
  const lumiere = E.lumiere, point = (e) => { const c = racine.getBoundingClientRect(); return [e.clientX - c.left, e.clientY - c.top]; };
  for (const e of [E.passage, E.voile]) e.addEventListener("pointerdown", sauter);
  lumiere.addEventListener("pointerdown", (e) => { if (etat === "entre" || etat === "sort") return sauter(); if (etat !== "dedans" || ouverte || enListe || doigt) return; doigt = { id: e.pointerId, y: e.clientY, y0: e.clientY, t: e.timeStamp, bouge: false }; vitesse = 0; but = null; lumiere.setPointerCapture(e.pointerId); reveiller(); });
  lumiere.addEventListener("pointermove", (e) => {
    if (!doigt || e.pointerId !== doigt.id) return;
    if (Math.abs(e.clientY - doigt.y0) > 7) doigt.bouge = true; if (!doigt.bouge) return;
    const fin = fond(), dy = (e.clientY - doigt.y) / (C.H * 0.118), hors = cam < 0 || cam > fin, dt = Math.max(1, e.timeStamp - doigt.t) / 1000;
    cam += dy * (hors ? 0.3 : 1); vitesse = vitesse * 0.6 + (dy / dt) * 0.4; doigt.y = e.clientY; doigt.t = e.timeStamp;
  });
  const lacher = (e) => {
    if (!doigt || e.pointerId !== doigt.id) return; const f = doigt; doigt = null;
    if (f.bouge) { if (e.timeStamp - f.t > 90) vitesse = 0; vitesse = Math.max(-26, Math.min(26, vitesse)); return; }
    if (e.type === "pointercancel") return; vitesse = 0; const b = sous(...point(e)); if (!b) return;
    const v = ou_est[b.i]; if (v - cam > LISIBLES) { but = v; reveiller(); } else ouvrir(b);
  };
  lumiere.addEventListener("pointerup", lacher); lumiere.addEventListener("pointercancel", lacher);
  lumiere.addEventListener("wheel", (e) => { e.preventDefault(); if (etat !== "dedans" || ouverte || enListe) return; but = null; vitesse = Math.max(-26, Math.min(26, vitesse - e.deltaY * 0.035)); reveiller(); }, { passive: false });
  /** Ce qui est sous le doigt : une bulle, ou son nom. */
  function sous(x, y) {
    let mieux = null, note = 1e9; const c = racine.getBoundingClientRect();
    for (const b of liste) { const p = b.p; if (!p || p.vue < 0.3) continue; const l = Math.hypot(x - p.x, y - p.y) - Math.max(p.r, 24), e = p.nom > 0.4 ? noms.get(b.id)?.getBoundingClientRect() : null, dans = e && x > e.left - c.left - 6 && x < e.right - c.left + 6 && y > e.top - c.top - 4 && y < e.bottom - c.top + 4, n = dans ? -20 : l; if (n < 0 && n < note) { note = n; mieux = b; } }
    return mieux;
  }
  racine.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); retour(); return; }
    if (e.key === "Tab" && ouverte) { const l = [...E.ouverte.querySelectorAll("button")].filter((x) => !x.hidden), i = l.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === l.length - 1) { e.preventDefault(); l.at(e.shiftKey ? -1 : 0).focus(); } return; }
    if (etat !== "dedans" || ouverte || enListe) return; const pas = { ArrowUp: 1, PageUp: 6, ArrowDown: -1, PageDown: -6 }[e.key]; if (!pas) return;
    e.preventDefault(); but = ou_est[Math.max(0, Math.min(liste.length - 1, devant(but ?? cam) + pas))] ?? 0; reveiller();
  });
  /** Le retour du téléphone, ou Échap : ferme la bulle, sinon sort de l'arbre. */
  function retour() { if (ouverte) fermer(); else if (etat === "entre" || etat === "sort") { if (etat === "entre") sortir(); else sauter(); } else sortir(); return true; }

  /* ---------- une bulle ouverte ---------- */
  let revenir = null;
  function ouvrir(b) {
    if (etat !== "dedans") return;
    revenir = document.activeElement; ouverte = b; b.sort = true;
    E.nom.textContent = b.nom; E.date.textContent = b.date; E.phrase.textContent = b.phrase;
    E.chiffres.replaceChildren(...b.chiffres.map((x) => Object.assign(document.createElement("li"), { textContent: x })));
    E.seance.hidden = !b.seance; E.page.hidden = !b.page; E.ouverte.hidden = false; E.dedans.inert = true; E.dedans.classList.add("efface"); E.nom.focus({ preventScroll: true }); reveiller();
  }
  function fermer() { ouverte = null; E.ouverte.hidden = true; E.dedans.inert = false; E.dedans.classList.remove("efface"); reveiller(); (revenir?.isConnected ? revenir : racine).focus?.({ preventScroll: true }); }
  E.fermer.onclick = fermer; E.ouverte.onclick = (e) => { if (e.target === e.currentTarget) fermer(); };
  E.seance.onclick = () => quand.seance?.(ouverte.seance); E.page.onclick = () => quand.page?.(ouverte.jour);
  let minuterie = 0;
  function annoncer(texte, action, faire) { const p = E.dit; p.textContent = texte; if (action) { const b = document.createElement("button"); b.type = "button"; b.textContent = action; b.onclick = () => { p.textContent = ""; racine.focus({ preventScroll: true }); faire(); }; p.append(" ", b); } clearTimeout(minuterie); minuterie = setTimeout(() => { p.textContent = ""; }, 6000); }
  /** Changer ce qui est masqué sans changer d'endroit. */
  function sansBouger(faire) { const c = cam; faire(); calculer(); cam = Math.min(c, fond()); for (const x of toutes) x.de.rang += cam; reveiller(); }
  E.masquer.onclick = () => { const { id } = ouverte; fermer(); sansBouger(() => masques.add(id)); quand.masquer?.(id); annoncer(T.masque, T.annuler, () => { sansBouger(() => masques.delete(id)); quand.remettre?.([id]); }); };

  /* ---------- la version simple ---------- */
  function ecrireListe() {
    E.liste.firstElementChild.replaceChildren(...liste.map((b) => { const li = document.createElement("li"), e = document.createElement("button"); e.type = "button"; e.dataset.taille = b.taille; e.innerHTML = "<i></i><span><b></b><span></span></span>"; e.querySelector("b").textContent = b.nom; e.querySelector("span span").textContent = b.date; e.onclick = () => ouvrir(b); li.append(e); return li; }));
    E.remettre.hidden = !masques.size; E.remettre.textContent = masques.size > 1 ? T.remettreTous.replace("{n}", masques.size) : T.remettre;
  }
  E.remettre.onclick = () => { const l = [...masques]; masques.clear(); calculer(); quand.remettre?.(l); reveiller(); racine.focus({ preventScroll: true }); };
  function basculer(v) { enListe = v; E.liste.hidden = !v; E.bulles.hidden = v; racine.toggleAttribute("data-liste", v); E.bascule.setAttribute("aria-label", v ? T.enBulles : T.enListe); E.bascule.hidden = !S; if (v) ecrireListe(); reveiller(); }
  E.bascule.onclick = () => basculer(!enListe);

  /* ---------- l'horloge : soixante images par seconde quand ça bouge, trente au repos, aucune quand on ne regarde pas ---------- */
  let dernier = 0, saute = false, bouge = true, lents = 0, vues = 0, tour = 0;
  function reveiller() { bouge = true; if (S && !tour && !fini && !piloter) tour = requestAnimationFrame(tourner); }
  function tourner(t) {
    tour = 0; if (fini) return; if (S) tour = requestAnimationFrame(tourner);
    if (document.hidden) { dernier = 0; return; }
    if (!bouge && (saute = !saute)) return;
    const dt = dernier ? Math.min(0.05, (t - dernier) / 1000) : 0.016;
    if (bouge && dernier) { vues++; if (t - dernier > 24) lents++; if (vues > 45) { if (lents > 20 && S && S.finesse() > 1) S.taille(C.W, C.H, Math.max(1, S.finesse() * 0.75)); vues = lents = 0; } } // un téléphone modeste : moins fin, aussi fluide
    dernier = t; bouge = image(dt);
  }
  const veille = new ResizeObserver(mesurer);

  /** Remplacer ce qui est montré : une séance ajoutée, supprimée ou corrigée, une autre langue. L'endroit, le tri et la bulle ouverte restent. */
  function mettre(e) {
    const c = cam, id = ouverte?.id; T = e.textes; attend = Boolean(e.attend); tous = e.souvenirs; masques = new Set(e.masques || []); racine.lang = e.langue; racine.setAttribute("aria-label", T.titre);
    for (const [r, t] of Object.entries({ sortir: T.sortir, bascule: enListe ? T.enBulles : T.enListe, bulles: T.bulles, tri: T.trier, fermer: T.fermer })) E[r].setAttribute("aria-label", t);
    for (const r of ["seance", "page", "masquer"]) E[r].textContent = T[r];
    E.tri.replaceChildren(...TRIS.map((x) => { const b = document.createElement("button"); b.type = "button"; b.dataset.tri = x; b.textContent = T.tris[x]; b.onclick = () => { if (tri === x) { but = 0; return reveiller(); } tri = x; ranger(calme); reveiller(); }; return b; }));
    if (id) fermer(); toutes = []; calculer(); cam = Math.min(c, fond()); dire(true); reveiller();
    const b = id && toutes.find((x) => x.id === id); if (b) ouvrir(b);
  }
  mettre(entree); entrer();
  return {
    mettre, sortir, retour, fermer: finir, liste: (v) => basculer(Boolean(v)),
    ...(piloter && { avancer: (ms) => { image(ms / 1000); for (const a of racine.getAnimations({ subtree: true })) { a.pause(); a.currentTime = (Number(a.currentTime) || 0) + ms; } }, essai: { etat: () => etat, plonge: () => plonge, noms: () => liste.map((b) => b.quoi), ouvrir: (quoi) => ouvrir(toutes.find((b) => b.quoi.startsWith(quoi))), aller: (n) => { but = ou_est[n]; }, pousser: (dy) => { cam += dy / (C.H * 0.118); vitesse = 0; }, lancer: (v) => { vitesse = v; }, ou: (quoi) => toutes.find((b) => b.quoi.startsWith(quoi)).p, vus: () => liste.filter((b) => (b.p?.nom || 0) > 0.02).map((b) => b.quoi) } }),
  };
}
