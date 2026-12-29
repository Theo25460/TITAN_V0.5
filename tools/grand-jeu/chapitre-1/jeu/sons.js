// Les sons : des fonds en boucle qui montent et descendent, des gestes placés dans l'espace. Rien ne sort avant un appui de la personne.
const base = new URL("../sons/", import.meta.url).href;
// dosé en recomposant la bande du chapitre entier : les fonds s'entendent dans un téléphone, rien ne crie
const TOUT = 1.7, FOND = 2.3, PLUS = { motif_nuit: 2.4, efface: 2.2, pas_geant_loin: 2.1, puits: 1.9, bec: 1.6, grillons: 1.7, gris: 1.4, aube: 1.5, apaisement: 1.3, lanterne: 1.3 };
export class Sons {
  constructor() { this.pret = false; this.actif = false; this.fonds = {}; this.tampons = {}; this.ou = null; this.vises = {}; this.compte = 0; }
  // à appeler dans un appui : le navigateur l'exige
  async ouvrir(actif) {
    this.actif = actif; if (!actif || this.x) { this.niveau(); return; }
    try { const A = window.AudioContext || window.webkitAudioContext; this.x = new A(); this.x.resume(); this.tout = this.x.createGain(); this.tout.gain.value = 0; const c = this.x.createDynamicsCompressor(); c.threshold.value = -12; c.ratio.value = 5; c.attack.value = 0.004; c.release.value = 0.22; this.tout.connect(c); c.connect(this.x.destination); document.addEventListener("visibilitychange", () => (document.hidden ? this.x.suspend() : this.x.resume())); this.fond = this.x.createGain(); this.fond.gain.value = FOND; this.fond.connect(this.tout); this.niveau();
      this.fiches = await (await fetch(base + "sons.json")).json(); this.pret = true; const urgents = ["vent", "feu", "souffle", "embrase", "pas_terre_1", "pas_terre_2", "pas_terre_3", "motif_nuit", "pas_geant_loin", "grillons", "lanterne"]; await Promise.all(urgents.map((n) => this.charger(n))); for (const n in this.vises) this.nappe(n, this.vises[n], 0.6); for (const n in this.fiches) await this.charger(n); } catch (e) { console.warn("sons :", e.message); this.actif = false; }
  }
  niveau() { if (this.x) this.tout.gain.setTargetAtTime(this.actif ? TOUT : 0, this.x.currentTime, 0.15); }
  charger(n) { return (this.tampons[n] ||= fetch(base + this.fiches[n].fichier).then((r) => r.arrayBuffer()).then((b) => { this.compte += b.byteLength; return this.x.decodeAudioData(b); }).catch(() => null)); }
  async nappe(n, g, s = 1.5) {
    this.vises[n] = g; if (!this.pret || !this.fiches[n]) return; let f = this.fonds[n];
    if (!f) { if (!g) return; f = this.fonds[n] = { g: this.x.createGain() }; f.g.gain.value = 0; f.g.connect(this.fond); const b = await this.charger(n); if (!b) return; const q = (f.s = this.x.createBufferSource()); q.buffer = b; q.loop = true; const k = this.fiches[n]; if (k.debut !== null) { q.loopStart = k.debut; q.loopEnd = k.fin; } q.connect(f.g); q.start(0, k.debut || 0); g = this.vises[n]; }
    f.g.gain.setTargetAtTime(g * this.fiches[n].gain * (PLUS[n] || 1), this.x.currentTime, s / 3);
  }
  // baisse tous les fonds : le silence est le premier signe de la bête
  silence(k, s = 1) { if (this.x) this.fond.gain.setTargetAtTime(k * FOND, this.x.currentTime, s / 3); }
  async jouer(n, { g = 1, ou = null, portee = 9, retard = 0, vitesse = 1, debut = 0 } = {}) {
    if (!this.pret || !this.actif || !this.fiches[n]) return; const t0 = this.x.currentTime, b = await this.charger(n); if (!b) return; const s = this.x.createBufferSource(), v = this.x.createGain(); s.buffer = b; s.playbackRate.value = vitesse; let f = g * this.fiches[n].gain * (PLUS[n] || 1), fin = v;
    if (ou && this.ou) { const p = this.ou(ou); f *= 1 / (1 + (p.d / portee) ** 2); if (this.x.createStereoPanner) { fin = this.x.createStereoPanner(); fin.pan.value = p.x * 0.8; v.connect(fin); } }
    v.gain.value = f; s.connect(v); fin.connect(this.tout); s.start(Math.max(t0 + retard, this.x.currentTime), debut); return s;
  }
  pas(quoi) { const n = quoi === "eau" ? 2 : 3; this.jouer(`pas_${quoi}_${1 + Math.floor(Math.random() * n)}`, { g: 0.55, vitesse: 0.92 + Math.random() * 0.16 }); }
}
