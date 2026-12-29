// Trois gestes, rien d'autre : un doigt déplace, deux doigts rapprochent ou éloignent, un appui choisit. À la souris : glisser, molette, clic.
export class Doigts {
  constructor(toile, vue, { appui, debut }) {
    this.D = new Map(); this.vue = vue; const D = this.D, milieu = () => { const [a, b] = [...D.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, l: Math.hypot(a.x - b.x, a.y - b.y) || 1 }; };
    toile.addEventListener("pointerdown", (e) => { if (D.size > 1 || (e.button || 0) > 0) return; try { toile.setPointerCapture(e.pointerId); } catch {} D.set(e.pointerId, { x: e.clientX, y: e.clientY }); vue.tenu = true; if (D.size === 1) { this.dep = { x: e.clientX, y: e.clientY, t: e.timeStamp }; this.bouge = false; this.passe = !!debut?.(); this.av = e.timeStamp; vue.vx = vue.vz = 0; } else { this.bouge = true; vue.prendre(); this.m = milieu(); } });
    toile.addEventListener("pointermove", (e) => {
      const d = D.get(e.pointerId); if (!d || this.passe) return; if (D.size === 1 && !this.bouge) { if (Math.hypot(e.clientX - this.dep.x, e.clientY - this.dep.y) < 9) return; this.bouge = true; vue.prendre(); this.glisse?.(); }
      if (D.size === 1) { const dt = (e.timeStamp - this.av) / 1000; this.av = e.timeStamp; vue.glisser(d.x, d.y, e.clientX, e.clientY, dt); d.x = e.clientX; d.y = e.clientY; } else { const a = this.m; d.x = e.clientX; d.y = e.clientY; const b = milieu(); vue.glisser(a.x, a.y, b.x, b.y, 0); vue.pincer(b.l / a.l, b.x, b.y); this.m = b; this.pince?.(); }
    });
    const fin = (e) => { if (!D.delete(e.pointerId)) return; vue.tenu = D.size > 0; if (D.size === 1) { vue.vx = vue.vz = 0; return; } if (e.timeStamp - this.av > 90) vue.vx = vue.vz = 0; if (e.type === "pointerup" && !this.bouge && !this.passe) appui(e.clientX, e.clientY); };
    toile.addEventListener("pointerup", fin); toile.addEventListener("pointercancel", fin); toile.addEventListener("wheel", (e) => { e.preventDefault(); vue.trajet = null; vue.pincer(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY); }, { passive: false });
    for (const n of ["gesturestart", "dblclick", "contextmenu"]) document.addEventListener(n, (e) => e.preventDefault());
  }
}
