// Pour les images de contrôle : les objets de travail, et les habitants à leurs gestes, pour le bâtiment window.BAT. À exécuter après voir.js.
(async () => {
  const L = await import("/village/jeu/lumiere.mjs"), T = await import("/chapitre-1/lib/three.mjs"), O = await import("/village/jeu/outils.mjs"), { Moule, Choses, mat4 } = await import("/village/jeu/choses.mjs"), G = await import("/village-batiments/" + (window.BAT || "forge") + ".mjs"), { modeles, PORTE } = await import("/village-habitants/outils.mjs"), { m, l } = J, MOD = modeles(T), PEINT = L.peint(), OU = new O.Outils(m), A = new T.Vector3(), B = new T.Vector3(), ch = new T.GLTFLoader(), po = (window.CH = ch, L.profondeur.gens()); let la = [], tout = null;
  window.GENS = async (D) => {
    for (const o of la) { m.scene.remove(o); o.traverse((x) => { const i = m.gens.indexOf(x); if (i >= 0) m.gens.splice(i, 1); }); } la = []; if (!D.length) { if (tout) tout.o.material.visible = false; return; }
    if (tout && tout.niveau !== window.NIVEAU) { tout.o.removeFromParent(); tout = null; } if (!tout) { const f = new Moule(7), Q = G.pieces(f); tout = new Choses(m, l.im, f); tout.niveau = window.NIVEAU; for (const q of Q) if (q.niveaux && !q.niveaux.includes(window.NIVEAU)) continue; else if (!q.cache || window.TOUT || q.nom === "fers") tout.mettre(q.i, mat4(q.x, l.haut(q.x, q.z) + q.h, q.z, q.ry)); window.PIECES = f.I.length / 3; } tout.o.material.visible = true;
    for (const [n, geste, ph, lieu] of D) {
      const q = lieu || G.LIEUX[geste], s = await ch.loadAsync("/village-habitants/" + n + ".glb"), t = await new T.TextureLoader().loadAsync("/village-habitants/" + n + ".png"); t.flipY = false; t.colorSpace = T.SRGBColorSpace; const g = s.scene, mat = L.villageois(t); g.traverse((o) => { if (!o.isMesh) return; o.material = mat; o.frustumCulled = false; o.userData.ombre = po; m.gens.push(o); });
      g.position.set(q.x, l.haut(q.x, q.z) + (q.h || 0), q.z); g.rotation.y = q.cap; m.scene.add(g); const mx = new T.AnimationMixer(g), a = mx.clipAction(s.animations.find((x) => x.name === ((G.GESTE || {})[geste] || geste))); a.play(); a.time = ph * a.getClip().duration; mx.update(0); la.push(g); g.updateWorldMatrix(true, true);
      for (const [nom, noeud] of (PORTE[n] || {})[geste] || []) { if (!MOD[nom] || MOD[nom].ouvrage) continue; const o = new T.Mesh(MOD[nom].f(new O.Forme()).geo(), PEINT), w = noeud ? g.getObjectByName(noeud) : g; o.frustumCulled = false; w.getWorldPosition(o.position); w.getWorldQuaternion(o.quaternion); m.scene.add(o); la.push(o); }
    }
  };
})()
