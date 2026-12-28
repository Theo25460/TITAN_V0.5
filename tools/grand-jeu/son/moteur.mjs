/* Le grand jeu, le son : le moteur de lecture du site (Web Audio). Modèle à reprendre dans js/ le jour où un écran s'en servira ; aucun écran ne le charge.
   Ses règles : coupé par défaut ; un appui l'allume ; silence pendant une séance et quand la page est cachée ; il se mêle à la musique de la personne sans la
   couper ; un son qui manque ne casse rien. Un geste joué pendant un silence est perdu, jamais rattrapé. */

/** Fond la fin d'une boucle dans ce qui précède son début : la couture devient exacte, quel que soit le retard ajouté par le décodeur MP3. */
export function souder(x, hz, debut, fin, duree = 0.06) {
  const n = Math.round(duree * hz), a = Math.round(debut * hz), b = Math.round(fin * hz);
  for (let i = 1; i <= n; i++) { const g = 0.5 + 0.5 * Math.cos((Math.PI * i) / n); x[b - i] = x[b - i] * (1 - g) + x[a - i] * g; }
  return x;
}

/** sons : la liste de palette.json. dossier : l'adresse des fichiers, avec la barre finale. volume : de 0 à 1. */
export function creerSon({ sons, dossier, volume = 0.9, page = globalThis.document }) {
  const fiches = new Map(sons.map((s) => [s.id, s])), tampons = new Map(), ambiances = new Map(), gestes = new Set();
  let ctx = null, maitre = null, voulu = false, seance = false;
  const permis = () => voulu && !seance && !page?.hidden;

  function ouvrir() {
    if (ctx) return;
    // iPhone et iPad : « ambient » suit le bouton silencieux et laisse jouer la musique. Ailleurs, cette propriété n'existe pas.
    try { if (navigator.audioSession) navigator.audioSession.type = "ambient"; } catch { /* le navigateur garde son réglage */ }
    ctx = new AudioContext();
    maitre = ctx.createGain();
    maitre.gain.value = 0;
    // Dernier garde-fou quand plusieurs sons tombent ensemble.
    const garde = new DynamicsCompressorNode(ctx, { threshold: -9, knee: 6, ratio: 12, attack: 0.003, release: 0.2 });
    maitre.connect(garde).connect(ctx.destination);
  }
  const vers = (param, valeur, duree) => { const t = ctx.currentTime; param.cancelScheduledValues(t); param.setValueAtTime(param.value, t); param.linearRampToValueAtTime(valeur, t + duree); };

  let attente = 0;
  function suivre() {
    if (!ctx) return;
    clearTimeout(attente);
    if (permis()) { ctx.resume().catch(() => {}); vers(maitre.gain, volume, 0.4); return; }
    if (page?.hidden) { maitre.gain.cancelScheduledValues(0); maitre.gain.value = 0; ctx.suspend().catch(() => {}); return; }
    vers(maitre.gain, 0, 0.25);
    attente = setTimeout(() => ctx.suspend().catch(() => {}), 300);
  }
  page?.addEventListener("visibilitychange", suivre);

  function charger(id) {
    const fiche = fiches.get(id);
    if (!fiche) return Promise.resolve(null);
    if (!tampons.has(id)) tampons.set(id, (async () => {
      const r = await fetch(dossier + fiche.fichier);
      if (!r.ok) throw new Error(String(r.status));
      const tampon = await ctx.decodeAudioData(await r.arrayBuffer());
      if (fiche.fin) souder(tampon.getChannelData(0), tampon.sampleRate, fiche.debut, fiche.fin);
      return tampon;
    })().catch(() => { tampons.delete(id); return null; }));
    return tampons.get(id);
  }
  function brancher(tampon, gain) {
    const source = new AudioBufferSourceNode(ctx, { buffer: tampon }), niveau = new GainNode(ctx, { gain });
    source.connect(niveau).connect(maitre);
    source.onended = () => { niveau.disconnect(); gestes.delete(source); };
    return { source, niveau };
  }

  return {
    get actif() { return voulu; },
    /** L'horloge du son, en secondes : elle s'arrête avec lui. */
    get temps() { return ctx ? ctx.currentTime : 0; },
    /** À appeler dans l'appui lui-même : un navigateur refuse le son sans geste. */
    activer() { ouvrir(); voulu = true; suivre(); },
    couper() { voulu = false; suivre(); },
    /** true quand une séance commence, false quand elle se termine. */
    seance(oui) { seance = Boolean(oui); suivre(); },
    preparer: (ids) => (ctx ? Promise.all(ids.map(charger)).then((t) => t.every(Boolean)) : Promise.resolve(false)),
    /** Fait entrer, changer ou sortir (gain 0) un fond qui tourne. */
    async ambiance(id, gain = 1, fondu = 1.5) {
      if (!ctx) return;
      let a = ambiances.get(id);
      if (!a) { if (!gain) return; a = { gain }; ambiances.set(id, a); }
      a.gain = gain;
      const tampon = await charger(id);
      if (ambiances.get(id) !== a) return;
      if (!tampon) { ambiances.delete(id); return; }
      if (!gain) {
        ambiances.delete(id);
        if (a.source) { vers(a.niveau.gain, 0, fondu); a.source.stop(ctx.currentTime + fondu + 0.05); }
        return;
      }
      if (!a.source) {
        Object.assign(a, brancher(tampon, 0));
        const f = fiches.get(id);
        a.source.loop = true; a.source.loopStart = f.debut; a.source.loopEnd = f.fin;
        a.source.start(0, f.debut);
      }
      vers(a.niveau.gain, a.gain, fondu);
    },
    /** Joue un son une fois. Rend sa durée, ou 0 s'il n'a pas été joué. */
    async jouer(id, gain = 1) {
      if (!ctx || !permis()) return 0;
      const tampon = await charger(id);
      if (!tampon || !permis()) return 0;
      const { source } = brancher(tampon, gain);
      gestes.add(source);
      source.start();
      return tampon.duration;
    },
    /** Arrête tout ce qui joue, sans couper le son du jeu. */
    taire(fondu = 0.2) {
      for (const id of [...ambiances.keys()]) this.ambiance(id, 0, fondu);
      for (const s of gestes) s.stop(ctx.currentTime + 0.02);
    },
  };
}
