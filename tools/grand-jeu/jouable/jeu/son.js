/* Le son : coupé au départ, chargé seulement si on l'allume. Les fichiers viennent de tools/grand-jeu/son. Les pas et les petits bruits sont fabriqués ici. */
'use strict';
const Son = (() => {
  const BOUCLES = { vent: [.25, 16.25], feu: [.25, 12.25], aube: [.25, 24.25] };
  let ctx = null, sortie = null, actif = false, bruit = null;
  const lus = {}, jouent = {};
  const voulu = {};                                            // ambiances demandées, même quand le son est coupé
  async function lire(n) {
    if (!lus[n]) lus[n] = Rendu.lire(`sons/${n}.mp3`, 'arrayBuffer').then((b) => ctx.decodeAudioData(b));
    return lus[n];
  }
  function ouvrir() {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    sortie = ctx.createGain(); sortie.gain.value = 0; sortie.connect(ctx.destination);
    bruit = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = bruit.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function basculer(v = !actif) {
    actif = v;
    if (v) { ouvrir(); ctx.resume(); sortie.gain.setTargetAtTime(.8, ctx.currentTime, .25); for (const n in voulu) ambiance(n, voulu[n]); } else if (ctx) sortie.gain.setTargetAtTime(0, ctx.currentTime, .12);
    return actif;
  }
  async function ambiance(n, vol) {
    voulu[n] = vol;
    if (!actif) return;
    try {
      if (!jouent[n]) {
        if (vol <= 0) return;
        const g = ctx.createGain(); g.gain.value = 0; g.connect(sortie); jouent[n] = { g };
        const s = ctx.createBufferSource(); s.buffer = await lire(n); s.loop = true; [s.loopStart, s.loopEnd] = BOUCLES[n]; s.connect(g); s.start(0, BOUCLES[n][0]);
      }
      jouent[n].g.gain.setTargetAtTime(voulu[n], ctx.currentTime, .8);
    } catch (e) { delete jouent[n]; }
  }
  async function jouer(n, vol = 1, debut = 0, duree) {
    if (!actif) return;
    try { const b = await lire(n), s = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = vol; s.buffer = b; s.connect(g); g.connect(sortie); s.start(0, debut, duree); } catch (e) { /* un son manque : le jeu continue */ }
  }
  /* un bruit bref, filtré : pas dans l'herbe, planche, marteau, souffle */
  function court(f, q, duree, vol, type = 'bandpass') {
    if (!actif) return;
    const t = ctx.currentTime, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = bruit; b.type = type; b.frequency.value = f; b.Q.value = q;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0008, t + duree);
    s.connect(b); b.connect(g); g.connect(sortie); s.start(t, Math.random() * .7, duree + .05);
  }
  function note(f, duree, vol, retard = 0) {
    if (!actif) return;
    const t = ctx.currentTime + retard, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0006, t + duree); o.connect(g); g.connect(sortie); o.start(t); o.stop(t + duree + .05);
  }
  return {
    basculer, ambiance, jouer, get actif() { return actif; },
    pas: (dur) => court(dur ? 420 : 900 + Math.random() * 500, dur ? 1.4 : .7, dur ? .09 : .13, dur ? .16 : .07),
    toucher: () => note(620, .10, .05), marteau: () => { court(1900, 5, .10, .30); court(240, 3, .13, .32); }, bois: () => court(300, 3, .16, .35), souffle: (v) => court(500, .5, .5, .10 + .16 * v, 'lowpass'),
    parole: (grave) => { for (let i = 0; i < 2; i++) note((grave ? 150 : 235) * (1 + Math.random() * .25), .09, .035, i * .085); }, joie: () => [523, 659, 784].forEach((f, i) => note(f, .5, .06, i * .09)),
    silence: () => { if (ctx) ctx.suspend(); }, reprise: () => { if (ctx && actif) ctx.resume(); },
  };
})();
