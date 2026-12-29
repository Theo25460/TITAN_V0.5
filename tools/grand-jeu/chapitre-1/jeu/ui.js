// Ce qui est posé sur l'image : une ligne de sous-titre, un anneau, un voile. Rien d'autre.
import { noter } from "./memoire.js";
const $ = (n) => document.getElementById(n);
export class Ui {
  constructor() { this.t = $("toile"); this.doigts = new Map(); this.touches = new Set(); this.moins = matchMedia("(prefers-reduced-motion: reduce)").matches; }
  sousTitre(l) { const s = $("sous"); clearTimeout(this.ts); if (l) { s.textContent = l; s.classList.add("la"); } else this.ts = setTimeout(() => s.classList.remove("la"), 60); }
  voile(k, s) { const v = $("voile"); v.style.transition = `opacity ${s}s`; v.style.opacity = k; }
  passer(oui) { $("passer").hidden = !oui; }
  gris(k) { if (k !== this.g0) { this.g0 = k; $("gris").style.opacity = k; } }
  vibre(m) { try { navigator.vibrate?.(m); } catch { /* rien */ } }
  aide(oui) { $("aide").classList.toggle("la", oui); if (oui) this.aider = true; }
  anneau(a) {
    const e = $("anneau"); if (!a) { if (!e.hidden) { e.hidden = true; e.classList.remove("tenu"); } return; }
    const l = this.t.clientWidth, h = this.t.clientHeight, x = Math.max(56, Math.min(l - 56, (a.x * 0.5 + 0.5) * l)), y = Math.max(90, Math.min(h - 150, (-a.y * 0.5 + 0.5) * h)); e.hidden = false; e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; e.classList.toggle("pres", a.pres); e.classList.toggle("bord", a.bord !== null); if (a.bord !== null) e.style.setProperty("--a", `${(-a.bord * 57.3).toFixed(0)}deg`); e.style.setProperty("--k", a.k.toFixed(3)); if (this.mot !== a.mot) { this.mot = a.mot; $("mot").textContent = a.mot; e.setAttribute("aria-label", a.mot); }
  }
  // le pouce guide la marche, un second doigt (ou le haut de l'écran) tourne la tête ; clavier et souris aussi
  brancher(jeu) {
    const t = this.t, d = this.doigts, st = $("stick"), an = $("anneau"); const bas = (e) => { e.preventDefault(); t.setPointerCapture?.(e.pointerId); const souris = e.pointerType === "mouse", deja = [...d.values()].some((q) => q.role === "marche"); const role = souris || deja || e.clientY < t.clientHeight * 0.38 ? "regard" : "marche"; d.set(e.pointerId, { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: performance.now(), role }); };
    t.addEventListener("pointerdown", bas); t.addEventListener("pointermove", (e) => { const q = d.get(e.pointerId); if (!q) return; const dx = e.clientX - q.x, dy = e.clientY - q.y; q.x = e.clientX; q.y = e.clientY; if (!jeu.libre) return; if (q.role === "regard") jeu.cam.tourner(dx, dy); else { let x = q.x - q.x0, y = q.y - q.y0; const l = Math.hypot(x, y), R = 58; if (l > R) { q.x0 += (x / l) * (l - R); q.y0 += (y / l) * (l - R); x *= R / l; y *= R / l; } jeu.manette.x = x / R; jeu.manette.y = y / R; st.hidden = l < 6; st.style.transform = `translate(${q.x0}px, ${q.y0}px)`; st.firstElementChild.style.transform = `translate(${x}px, ${y}px)`; if (l > 20 && this.aider) { this.aider = false; setTimeout(() => this.aide(false), 700); } } });
    const haut = (e) => { const q = d.get(e.pointerId); if (!q) return; d.delete(e.pointerId); if (q.role === "marche") { jeu.manette.x = jeu.manette.y = 0; st.hidden = true; } if (performance.now() - q.t < 320 && Math.hypot(e.clientX - q.x0, e.clientY - q.y0) < 12) jeu.toucher(); }; t.addEventListener("pointerup", haut); t.addEventListener("pointercancel", haut);
    const presse = (oui) => (e) => { e.preventDefault(); e.stopPropagation(); an.classList.toggle("tenu", oui); jeu.presse(oui); }; an.addEventListener("pointerdown", (e) => { an.setPointerCapture?.(e.pointerId); presse(true)(e); }); for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) an.addEventListener(n, presse(false)); an.addEventListener("contextmenu", (e) => e.preventDefault());
    const K = this.touches, dir = () => { const a = (x) => x.some((q) => K.has(q)); jeu.manette.x = (a(["ArrowRight", "KeyD"]) ? 1 : 0) - (a(["ArrowLeft", "KeyA"]) ? 1 : 0); jeu.manette.y = (a(["ArrowDown", "KeyS"]) ? 1 : 0) - (a(["ArrowUp", "KeyW"]) ? 1 : 0); if (jeu.manette.x || jeu.manette.y) this.aide(false); };
    addEventListener("keydown", (e) => { if (e.repeat) return; K.add(e.code); dir(); if (["Space", "Enter", "KeyE"].includes(e.code) && !e.target.closest?.("button")) { e.preventDefault(); jeu.toucher(); jeu.presse(true); } if (e.code === "Escape") jeu.sauter(); }); addEventListener("keyup", (e) => { K.delete(e.code); dir(); if (["Space", "Enter", "KeyE"].includes(e.code)) jeu.presse(false); }); addEventListener("blur", () => { K.clear(); dir(); jeu.presse(false); });
    $("passer").addEventListener("click", () => jeu.sauter()); const son = $("son"); son.addEventListener("click", () => { jeu.s.ouvrir(!jeu.s.actif); this.son(jeu.s.actif); noter({ son: jeu.s.actif }); }); this.jeu = jeu;
  }
  son(oui) { const s = $("son"); s.setAttribute("aria-pressed", oui); s.setAttribute("aria-label", oui ? "Couper le son" : "Mettre le son"); }
  final() { $("final").hidden = false; requestAnimationFrame(() => $("final").classList.add("la")); $("rejouer").onclick = () => location.reload(); $("rester").onclick = () => { $("final").hidden = true; this.jeu.rester(); }; }
}
