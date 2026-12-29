// À exécuter après gens.js : MAINS(qui, bat) donne, pour chaque lieu du bâtiment, à quelle distance (en cm) chaque main passe du point de contact déclaré. Le jeu garde le dernier mot avec contacts.mjs.
window.MAINS = async (qui, bat = window.BAT) => {
  const T = await import("/chapitre-1/lib/three.mjs"), G = await import("/village-batiments/" + bat + ".mjs"), R = [];
  for (const [lieu, q] of Object.entries(G.LIEUX)) {
    const c = G.CONTACT[lieu]; if (!c) continue; const nom = qui[lieu] || qui["*"], g = (G.GESTE || {})[lieu] || lieu, s = await window.CH.loadAsync("/village-habitants/" + nom + ".glb"), a = s.animations.find((x) => x.name === g); if (!a) { R.push([lieu, nom, "geste absent"]); continue; }
    const o = s.scene, mx = new T.AnimationMixer(o), k = mx.clipAction(a), P = new T.Vector3(...c.ou), V = new T.Vector3(); k.play(); const m = { R: [9], L: [9] };
    for (let t = 0; t <= 60; t++) { mx.setTime((a.duration * t) / 60.001); o.updateMatrixWorld(true); for (const h of ["R", "L"]) { o.getObjectByName("prise_" + h).getWorldPosition(V); const d = V.distanceTo(P); if (d < m[h][0]) m[h] = [d, (a.duration * t) / 60, V.x, V.y, V.z]; } }
    R.push([lieu, nom, g, ...["R", "L"].map((h) => h + " " + (m[h][0] * 100).toFixed(1) + " cm à " + m[h][1].toFixed(2) + " s en " + m[h].slice(2).map((v) => v.toFixed(2)).join("/"))]);
  }
  return R;
};
