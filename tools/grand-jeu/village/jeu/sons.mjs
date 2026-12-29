// Les sons du village : les enregistrements du chapitre 1, à leur place. Rien ne se télécharge ni ne sort avant un premier appui.
const BASE = new URL("../../chapitre-1/sons/", import.meta.url).href, TOUT = 1.5;
const FONDS = { oiseaux: 0.9, feu: 0.5, clapot: 0.3, vent: 0.25 }, GESTES = ["planche", "piece", "ramasse", "seau", "manivelle", "puits", "corde", "motif_laine"], PLUS = { puits: 1.7, bec: 1.5 };
export class Sons {
  constructor(vue) { this.vue = vue; this.actif = true; this.b = {}; this.f = {}; this.dernier = {}; }
  async ouvrir() {
    if (this.x || !this.actif) return; const A = window.AudioContext || window.webkitAudioContext; if (!A) return; this.x = new A(); this.x.resume(); const t = (this.tout = this.x.createGain()), c = this.x.createDynamicsCompressor(); t.gain.value = TOUT; c.threshold.value = -12; c.ratio.value = 5; t.connect(c); c.connect(this.x.destination); this.veille = () => (document.hidden ? this.x.suspend() : this.actif && this.x.resume()); document.addEventListener("visibilitychange", this.veille);
    try { this.fiches = await (await fetch(BASE + "sons.json")).json(); await Promise.all(GESTES.map((n) => this.charger(n))); for (const n in FONDS) this.nappe(n); } catch (e) { console.warn("sons :", e.message); }
  }
  basculer() { this.actif = !this.actif; if (!this.x) { if (this.actif) this.ouvrir(); return; } this.tout.gain.setTargetAtTime(this.actif ? TOUT : 0, this.x.currentTime, 0.08); this.actif ? this.x.resume() : setTimeout(() => !this.actif && this.x.suspend(), 400); }
  charger(n) { return (this.b[n] ||= fetch(BASE + this.fiches[n].fichier).then((r) => r.arrayBuffer()).then((b) => this.x.decodeAudioData(b)).catch(() => null)); }
  async nappe(n) { const b = await this.charger(n); if (!b) return; const s = this.x.createBufferSource(), g = this.x.createGain(), k = this.fiches[n]; s.buffer = b; s.loop = true; if (k.debut !== null) { s.loopStart = k.debut; s.loopEnd = k.fin; } g.gain.value = 0; s.connect(g); g.connect(this.tout); s.start(0, k.debut || 0); this.f[n] = g; }
  // de loin on entend les oiseaux et le vent, de près le feu et l'eau
  avance() { if (!this.x || this.x.state !== "running") return; const v = this.vue, t = this.x.currentTime, pres = (x, z, r) => 1 / (1 + ((v.x - x) ** 2 + (v.z - z) ** 2) / (r * r)), q = { feu: pres(0, 0, 7) * (1.3 - v.zoom), clapot: pres(0, 38, 14), vent: 0.4 + v.zoom, oiseaux: 0.75 }; for (const n in this.f) this.f[n].gain.setTargetAtTime(q[n] * FONDS[n] * this.fiches[n].gain * (this.calme ?? 1), t, 0.4); }
  async jouer(n, { g = 1, x, z, vitesse = 1, retard = 0, ecart = 0 } = {}) {
    if (!this.x || !this.actif || !this.fiches?.[n] || document.hidden) return; const t = this.x.currentTime; if (ecart && t - (this.dernier[n] || -9) < ecart) return; this.dernier[n] = t; const b = await this.charger(n); if (!b) return; const s = this.x.createBufferSource(), v = this.x.createGain(); s.buffer = b; s.playbackRate.value = vitesse; let k = g * this.fiches[n].gain * (PLUS[n] || 1), fin = v; if (x !== undefined) { const d = Math.hypot(x - this.vue.x, z - this.vue.z) + this.vue.d * 0.35; k *= 1 / (1 + (d / 16) ** 2); if (this.x.createStereoPanner) { fin = this.x.createStereoPanner(); fin.pan.value = Math.max(-0.8, Math.min(0.8, (this.vue.x - x) / (this.vue.d * 0.6))); v.connect(fin); } } v.gain.value = k; s.connect(v); fin.connect(this.tout); s.start(t + retard); return s;
  }
  fermer() { document.removeEventListener("visibilitychange", this.veille); this.x?.close(); this.x = null; }
}
