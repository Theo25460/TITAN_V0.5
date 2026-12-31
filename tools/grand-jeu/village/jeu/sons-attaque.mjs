// Les sons de l'attaque : choisit une variante sans jamais répéter la précédente, varie un peu la hauteur et le volume, limite le nombre de sons à la fois.
// Branché par bruits.mjs. Emploi, après l'écran titre et un premier appui :
//   const attaque = new SonsAttaque(sons.x, sons.tout);  await attaque.charger();
//   attaque.jouer("tour", { pan: -0.3 });  attaque.ambiance(true);  attaque.ambiance(false);
export const DOSSIER = new URL("../sons-attaque/", import.meta.url).href;
export const ENSEMBLE = 12; // sons au plus en même temps, ambiance non comprise

// Tire une variante au hasard : jamais la dernière jouée, et de préférence une que l'on n'a pas entendue depuis longtemps.
export function tireur(hasard = Math.random) {
  const vus = {};
  return (cle, noms) => {
    if (noms.length < 2) return noms[0];
    const v = (vus[cle] ||= []), garde = Math.max(1, Math.floor(noms.length / 2)), libres = noms.filter((n) => !v.slice(-garde).includes(n)), n = libres[Math.min(libres.length - 1, Math.floor(hasard() * libres.length))];
    v.push(n); if (v.length > 8) v.shift(); return n;
  };
}
// Le décodeur de certains navigateurs ajoute un peu de silence devant un MP3 : on part du premier vrai point de son.
export function premierSon(d, sr, seuil = 0.012) { for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) > seuil) return Math.max(0, i / sr - 0.002); return 0; }
// La boucle se recouvre sur elle-même : on fond les deux bords, qui portent la même musique, pour qu'aucun clic ne reste.
export function coudre(d, a, b, n) { for (let i = 0; i < n; i++) { const k = i / n, w = Math.cos((k * Math.PI) / 2) ** 2; d[b - n + i] = d[b - n + i] * w + d[a - n + i] * (1 - w); } }

export class SonsAttaque {
  constructor(contexte, sortie, { dossier = DOSSIER, hasard = Math.random, lire = (u) => fetch(u), seul = false } = {}) {
    Object.assign(this, { seul, x: contexte, sortie: sortie || contexte.destination, dossier, hasard, lire, b: {}, enCours: [], dernier: {}, choix: {} }); this.tire = tireur(hasard);
  }
  async charger() { return (this.pret ||= this.tout_()); }
  // seul : ne lire que la proposition retenue, celle que le jeu joue
  async tout_() {
    this.fiches = await (await this.lire(this.dossier + "sons.json")).json(); const noms = [];
    for (const f of Object.values(this.fiches.familles)) for (const [k, p] of Object.entries(f.propositions)) if (!this.seul || k === f.defaut) noms.push(...p);
    await Promise.all(noms.map((n) => this.lire(this.dossier + n + ".mp3").then((r) => r.arrayBuffer()).then((a) => this.x.decodeAudioData(a)).then((b) => { this.b[n] = { b, t: premierSon(b.getChannelData(0), b.sampleRate) }; }).catch(() => {}))); // un son manquant ne bloque pas le jeu
    return this;
  }
  // l'avis de Théo : choisir("tour", "B")
  choisir(famille, proposition) { this.choix[famille] = proposition; }
  noms(famille, proposition) { const f = this.fiches?.familles[famille]; return f ? (f.propositions[proposition || this.choix[famille] || f.defaut] || []).filter((n) => this.b[n]) : []; }
  // g : volume ; pan : -1 à 1 ; retard en secondes ; loin : 0 à 1 ; haut : 1, plus bas pour le grand ; nom : une variante précise (page d'écoute). Rend le nom de la variante jouée, ou null si le son a été retenu.
  jouer(famille, { g = 1, pan = 0, retard = 0, proposition, loin = 0, nom, haut = 1 } = {}) {
    const x = this.x, f = this.fiches?.familles[famille], t = x.currentTime + retard, noms = this.noms(famille, proposition); if (!noms.length || x.state !== "running") return null;
    this.enCours = this.enCours.filter((s) => s.fin > x.currentTime);
    if (!nom && Math.abs(t - (this.dernier[famille] ?? -9)) < f.ecart) return null;
    const pareils = this.enCours.filter((s) => s.famille === famille); if (pareils.length >= f.ensemble) this.couper(pareils[0]);
    if (this.enCours.length >= ENSEMBLE) { const s = this.enCours.reduce((a, b) => (b.rang < a.rang ? b : a)); if (s.rang > f.rang) return null; this.couper(s); }
    this.dernier[famille] = t; const n = nom && this.b[nom] ? nom : this.tire(famille + (proposition || ""), noms), { b, t: debut } = this.b[n], s = x.createBufferSource(), v = x.createGain(); let bout = v;
    s.buffer = b; s.playbackRate.value = haut * 2 ** (((this.hasard() * 2 - 1) * f.hauteur) / 12); v.gain.value = g * f.gain * 10 ** (((this.hasard() * 2 - 1) * f.volume) / 20); s.connect(v);
    if (loin) { const q = x.createBiquadFilter(); q.type = "lowpass"; q.frequency.value = 9000 * (1 - Math.min(0.9, loin)); v.connect(q); bout = q; v.gain.value *= 1 - 0.6 * Math.min(1, loin); }
    if (pan && x.createStereoPanner) { const p = x.createStereoPanner(); p.pan.value = Math.max(-0.8, Math.min(0.8, pan)); bout.connect(p); bout = p; }
    bout.connect(this.sortie); s.start(t, debut); this.enCours.push({ s, v, famille, rang: f.rang, fin: t + (b.duration - debut) / s.playbackRate.value }); return n;
  }
  couper(q) { const t = this.x.currentTime; q.v.gain.setTargetAtTime(0, t, 0.015); try { q.s.stop(t + 0.08); } catch { /* déjà fini */ } this.enCours = this.enCours.filter((s) => s !== q); }
  ambiance(oui, { g = 1, fondu = 1.2 } = {}) {
    const x = this.x, t = x.currentTime; if (!oui) { if (this.a) { this.a.v.gain.setTargetAtTime(0, t, fondu / 3); this.a.s.stop(t + fondu * 2); this.a = null; } return; }
    const n = this.noms("ambiance")[0]; if (!n || this.a) return; const f = this.fiches.familles.ambiance, b = this.b[n].b, sr = b.sampleRate, s = x.createBufferSource(), v = x.createGain();
    if (!this.b[n].cousu) { this.b[n].cousu = true; for (let c = 0; c < b.numberOfChannels; c++) coudre(b.getChannelData(c), Math.round(f.debut * sr), Math.round(f.fin * sr), Math.round(0.08 * sr)); }
    s.buffer = b; s.loop = true; s.loopStart = f.debut; s.loopEnd = f.fin; v.gain.value = 0; v.gain.setTargetAtTime(g * f.gain, t, fondu / 3); s.connect(v); v.connect(this.sortie); s.start(t, f.debut); this.a = { s, v };
  }
  silence() { for (const q of [...this.enCours]) this.couper(q); this.ambiance(false, { fondu: 0.3 }); }
}
