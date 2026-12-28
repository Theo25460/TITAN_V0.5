/* TITAN · Le plan d'une sortie (mission N4). Deux dessins, les mêmes gestes : le tracé seul, dessiné ici, puis le fond de carte de TITAN
   (MapLibre, docs/CARTE.md) qui prend sa place quand il est prêt. Sans adresse de carte, sans réseau, sans WebGL ou si l'hébergeur ne répond
   pas, le tracé seul reste : rien ne manque pour lire la sortie.
   VIE PRIVÉE : le fond vient d'un seul hôte, celui de TITAN. Il apprend quels morceaux de carte sont lus, jamais le tracé ni le compte.
   MapLibre (415 Ko compressés) ne se charge qu'ici, à l'ouverture d'une carte. */
(function (root) {
  "use strict";
  const C = root.TitanCarteSortie, UI = root.TitanUI, RAD = Math.PI / 180;
  const T = (cle, v) => UI.texte(`carte.${cle}`, v);
  const MOTEUR = "/js/vendor/maplibre-gl-6.23.1/maplibre-gl.mjs", OUVRIER = "/js/vendor/maplibre-gl-6.23.1/maplibre-gl-worker.mjs", LECTEUR = "/js/vendor/pmtiles-4.5.0.js", FEUILLE = "/js/vendor/maplibre-gl-6.23.1/maplibre-gl.css";
  const PATIENCE_MS = 12000;
  const vide = { type: "FeatureCollection", features: [] };

  /* ---------- Le fond de carte ---------- */
  const adresse = () => String(root.TITAN_CARTE?.base || "").replace(/\/$/, "");
  const script = (src) => new Promise((ok, non) => { const s = document.createElement("script"); s.src = src; s.onload = () => ok(null); s.onerror = () => { s.remove(); non(new Error("fichier")); }; document.head.append(s); });
  const feuille = (href) => new Promise((ok, non) => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = href; l.onload = () => ok(null); l.onerror = () => { l.remove(); non(new Error("feuille")); }; document.head.append(l); });
  let moteur = null, refus = 0; const dessins = new Map();
  const lireMoteur = () => (moteur ||= Promise.all([import(MOTEUR), root.pmtiles ? null : script(LECTEUR), feuille(FEUILLE)]).then(([M]) => {
    M.setWorkerUrl(OUVRIER);
    M.addProtocol("pmtiles", new root.pmtiles.Protocol().tile);
    return M;
  }).catch((e) => { moteur = null; throw e; }));
  async function json(url) {
    const r = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(PATIENCE_MS) });
    if (!r.ok) throw new Error(`carte ${r.status}`);
    return r.json();
  }
  /** carte.json dit quelle carte est en service ; ses fichiers portent leur date et ne changent plus. */
  /** Le jour ou la nuit : la carte prend le mode de l'endroit où elle se pose. Une carte publiée avant n'a que celui de nuit. */
  const lireDessin = (clair) => dessins.get(clair) || dessins.set(clair, json(`${adresse()}/carte.json`).then((m) => {
    const url = String((clair && m?.clairs?.fr) || m?.styles?.fr || "");
    if (!url.startsWith(`${adresse()}/`)) throw new Error("style"); // jamais un autre hôte, même si le fichier le demandait
    return json(url);
  }).catch((e) => { dessins.delete(clair); throw e; })).get(clair);
  /** Le fond de la charte à cet endroit est-il clair ? Un bloc de nuit posé sur un écran de jour garde sa nuit. */
  const deJour = (el) => { const h = /^#([0-9a-f]{6})$/i.exec(getComputedStyle(el).getPropertyValue("--fond").trim()); return Boolean(h) && [0, 2, 4].reduce((n, i) => n + parseInt(h[1].slice(i, i + 2), 16), 0) > 382; };
  function webgl() {
    try { const c = document.createElement("canvas").getContext("webgl2"); c?.getExtension("WEBGL_lose_context")?.loseContext(); return Boolean(c); } catch { return false; }
  }
  let peutDessiner = null;
  /** Une panne de l'hébergeur ne se redemande pas à chaque carte ouverte : on attend cinq minutes. */
  const possible = () => Boolean(adresse()) && navigator.onLine !== false && Date.now() - refus > 300000 && (peutDessiner ??= webgl());

  /** Une carte prête à dessiner. naissance(carte) la donne dès sa création : fermer l'écran pendant le chargement l'arrête. vivant() dit si
      l'écran est encore là. Rend null s'il ne l'est plus, et une erreur quand le fond ne vient pas. */
  async function naitre(boite, vivant, naissance, options) {
    const [M, style] = await Promise.all([lireMoteur(), lireDessin(deJour(boite))]);
    if (!vivant()) return null;
    const textes = Object.fromEntries(Object.entries({ "Map.Title": "nom", "AttributionControl.ToggleAttribution": "sources", "CooperativeGesturesHandler.WindowsHelpText": "gesteCtrl", "CooperativeGesturesHandler.MacHelpText": "gesteCmd", "CooperativeGesturesHandler.MobileHelpText": "gesteDoigts" }).map(([k, v]) => [k, T(`plan.${v}`)]));
    const carte = new M.Map({ container: boite, style, maxZoom: 17, minZoom: 4, attributionControl: { compact: false }, fadeDuration: 0, dragRotate: false, pitchWithRotate: false, touchPitch: false, maxPitch: 0, locale: textes, refreshExpiredTiles: false, ...options });
    naissance(carte);
    carte.touchZoomRotate?.disableRotation(); carte.keyboard?.disableRotation?.();
    let la = false;
    await new Promise((ok, non) => {
      const trop = setTimeout(() => non(new Error("patience")), PATIENCE_MS);
      carte.once("load", () => { la = true; clearTimeout(trop); ok(null); });
      // Avant le premier dessin, une erreur veut dire « pas de fond » ; après, un morceau manquant ne retire pas la carte.
      carte.on("error", (x) => { if (!la) { clearTimeout(trop); non(x.error || new Error("carte")); } });
    });
    return vivant() ? carte : null;
  }

  /* ---------- Le tracé seul ---------- */
  const mercator = (lat) => Math.log(Math.tan(Math.PI / 4 + Math.max(-85, Math.min(85, lat)) * RAD / 2)) / RAD;
  /** Le même cadrage que MapLibre : quand le fond arrive, le tracé ne bouge pas. */
  function projection([[o, s], [e, n]], w, h, marge) {
    const y0 = mercator(s), y1 = mercator(n), dx = Math.max(e - o, 1e-5), dy = Math.max(y1 - y0, 1e-5);
    const k = Math.min(Math.max(10, w - marge.left - marge.right) / dx, Math.max(10, h - marge.top - marge.bottom) / dy, 512 * 2 ** 17 / 360);
    const cx = (marge.left + w - marge.right) / 2, cy = (marge.top + h - marge.bottom) / 2, mx = (o + e) / 2, my = (y0 + y1) / 2;
    return {
      vers: (lat, lon) => [cx + (lon - mx) * k, cy - (mercator(lat) - my) * k],
      depuis: (x, y) => [(2 * Math.atan(Math.exp((my + (cy - y) / k) * RAD)) - Math.PI / 2) / RAD, mx + (x - cx) / k],
    };
  }
  const r1 = (x) => Math.round(x * 10) / 10;

  /** @param {HTMLElement} hote @param {any} o { suite, nom, marge, interactif, surPoint(lat, lon), surFond() } */
  function creer(hote, { suite, nom, marge = { top: 24, right: 24, bottom: 24, left: 24 }, interactif = true, surPoint = null, surFond = null }) {
    const charte = getComputedStyle(hote), jeton = (n) => charte.getPropertyValue(n).trim() || "#AEB7BD";
    const fondC = jeton("--fond"), encre = jeton("--encre"), encre2 = jeton("--encre-2"), couleurs = C.rampe({ fond: fondC, accent: jeton("--cyan"), encre });
    const cadre = C.emprise(suite.points), e = /** @type {any} */ ({ traits: vide, portion: null, prevu: null, ecarts: [], reperes: [], curseur: null });
    hote.classList.add("ct-plan");
    hote.innerHTML = `<div class="ct-fond" data-ct-fond></div><svg class="ct-dessin" role="img" aria-label="${UI.esc(nom)}" focusable="false"><g></g></svg><div class="ct-reperes" aria-hidden="true"></div>`;
    const svg = hote.querySelector("svg"), g = svg.querySelector("g"), couche = /** @type {HTMLElement} */ (hote.querySelector(".ct-reperes"));
    let carte = null, prete = false, fini = false, proj = null, relief = true, geste = true, vue = 0;

    const taille = () => [hote.clientWidth || 320, hote.clientHeight || 220];
    const place = (lat, lon) => { if (prete) { const p = carte.project([lon, lat]); return [p.x, p.y]; } return proj ? proj.vers(lat, lon) : [0, 0]; };
    const chemin = (l) => l.map((p, i) => { const [x, y] = proj.vers(p.lat, p.lon); return `${i ? "L" : "M"}${r1(x)} ${r1(y)}`; }).join("");
    const deGeo = (f) => f.geometry.coordinates.map(([lon, lat]) => ({ lat, lon }));

    function dessiner() {
      if (prete) return;
      const [w, h] = taille();
      proj = projection(cadre, w, h, marge);
      svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
      const t = suite.tronc.map(([a, b]) => suite.points.slice(a, b + 1)), ligne = (cl, l, plus = "") => (l.length > 1 ? `<path class="${cl}" d="${chemin(l)}"${plus}/>` : "");
      g.innerHTML = `${(e.prevu || []).map((l) => ligne("ct-prevu", l)).join("")}${(e.portion || []).map((l) => ligne("ct-choisie", l)).join("")}${t.map((l) => ligne("ct-bord", l)).join("")}${e.traits.features.map((f) => ligne("ct-trait", deGeo(f), ` stroke="${f.properties.couleur}"`)).join("")}${e.ecarts.map((l) => ligne("ct-ecart", l)).join("")}`;
      placer();
    }
    /** Les repères sont du texte de la page, posés sur le plan : la même police, nette à toutes les tailles. */
    function placer() {
      for (const n of /** @type {any} */ (couche.children)) { const [x, y] = place(n._p.lat, n._p.lon); n.style.translate = `${r1(x)}px ${r1(y)}px`; }
    }
    function poserReperes() {
      couche.replaceChildren(...[...e.reperes, ...(e.curseur ? [{ ...e.curseur, genre: "ici", texte: "" }] : [])].map((r) => {
        const n = /** @type {any} */ (document.createElement("span"));
        n.className = `ct-repere ${r.genre}`; n.textContent = r.texte; n._p = r;
        return n;
      }));
      placer();
    }

    /* Le fond : les mêmes données, dites à MapLibre. */
    const lignes = (l) => C.collection((l || []).filter((x) => x.length > 1).map((x) => C.trait(x)));
    function verser() {
      if (!prete) return;
      const dire = (id, d) => carte.getSource(id)?.setData(d);
      dire("ct-traits", e.traits); dire("ct-prevu", lignes(e.prevu)); dire("ct-portion", lignes(e.portion)); dire("ct-ecarts", lignes(e.ecarts));
    }
    function ajouter() {
      const avant = carte.getStyle().layers.find((l) => l.type === "symbol")?.id, forme = { "line-cap": "round", "line-join": "round" };
      for (const id of ["ct-traits", "ct-prevu", "ct-portion", "ct-ecarts"]) carte.addSource(id, { type: "geojson", data: vide, tolerance: .2 });
      carte.addSource("ct-tout", { type: "geojson", data: lignes(suite.tronc.map(([a, b]) => suite.points.slice(a, b + 1))), tolerance: .2 });
      const trait = (id, source, paint, layout = forme) => carte.addLayer({ id, type: "line", source, layout, paint }, avant);
      trait("ct-prevu", "ct-prevu", { "line-color": encre2, "line-width": 2 });
      trait("ct-choisie", "ct-portion", { "line-color": encre, "line-width": 13 });
      trait("ct-bord", "ct-tout", { "line-color": fondC, "line-width": 9 });
      trait("ct-traits", "ct-traits", { "line-color": ["get", "couleur"], "line-width": 5 });
      trait("ct-ecarts", "ct-ecarts", { "line-color": fondC, "line-width": 5, "line-dasharray": [.6, 1.4] }, { "line-cap": "butt", "line-join": "round" });
      if (!relief) montrerRelief();
    }
    const montrerRelief = () => { for (const id of ["relief", "courbes", "altitudes"]) if (carte?.getLayer(id)) carte.setLayoutProperty(id, "visibility", relief ? "visible" : "none"); };
    async function fond() {
      if (!possible()) return false;
      try {
        const nee = await naitre(/** @type {HTMLElement} */ (hote.querySelector("[data-ct-fond]")), () => !fini && hote.isConnected, (c) => { carte = c; }, { bounds: cadre, fitBoundsOptions: { padding: marge }, cooperativeGestures: interactif && geste, interactive: interactif });
        if (!nee) return false;
        ajouter();
        prete = true;
        if (interactif) carte.getCanvas().setAttribute("aria-label", nom); else { carte.getCanvas().setAttribute("aria-hidden", "true"); carte.getCanvas().tabIndex = -1; }
        verser(); placer();
        carte.on("move", placer); carte.on("resize", placer);
        if (surPoint) carte.on("click", (x) => surPoint(x.lngLat.lat, x.lngLat.lng, seuil(x.lngLat.lat)));
        // Le dessin reste dessus tant que MapLibre n'a pas tracé la sortie : sinon la ligne disparaît un instant.
        await new Promise((ok) => { const t = setTimeout(ok, 1500); carte.once("idle", () => { clearTimeout(t); ok(null); }); });
        if (fini) return false;
        hote.classList.add("avec-fond");
        surFond?.();
        return true;
      } catch {
        if (!fini) refus = Date.now();
        carte?.remove(); carte = null; prete = false;
        return false;
      }
    }
    /** Trente pixels, en mètres à ce zoom : au-delà, on n'a pas touché le tracé. */
    function seuil(lat) {
      const [w, h] = taille(), [a, b] = prete ? [carte.unproject([w / 2, h / 2]), carte.unproject([w / 2 + 30, h / 2])].map((p) => p.lng) : [proj.depuis(w / 2, h / 2)[1], proj.depuis(w / 2 + 30, h / 2)[1]];
      return Math.abs(b - a) * 111195 * Math.cos(lat * RAD);
    }
    if (surPoint) svg.addEventListener("click", (x) => { if (!proj) return; const r = svg.getBoundingClientRect(), [lat, lon] = proj.depuis(x.clientX - r.left, x.clientY - r.top); surPoint(lat, lon, seuil(lat)); });
    const regard = new ResizeObserver(() => { cancelAnimationFrame(vue); vue = requestAnimationFrame(() => { if (fini) return; if (prete) carte.resize(); else dessiner(); }); });
    regard.observe(hote);

    const plan = {
      couleurs, neutre: encre2,
      peindre(morceaux) { e.traits = C.traits(suite, morceaux, couleurs, encre2); if (prete) verser(); else dessiner(); },
      portion(l) { e.portion = l; if (prete) carte.getSource("ct-portion")?.setData(lignes(l)); else dessiner(); },
      prevu(l, ecarts = []) { e.prevu = l; e.ecarts = ecarts; if (prete) verser(); else dessiner(); },
      reperes(l) { e.reperes = l; poserReperes(); },
      curseur(p) {
        const la = couche.querySelector(".ici");
        if (!e.curseur || !p || !la) { e.curseur = p; return poserReperes(); }
        e.curseur = p; /** @type {any} */ (la)._p = p;
        const [x, y] = place(p.lat, p.lon); /** @type {any} */ (la).style.translate = `${r1(x)}px ${r1(y)}px`;
      },
      cadrer(points = null) { if (prete) carte.fitBounds(points ? C.emprise(points) : cadre, { padding: marge, maxZoom: 16, duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 500 }); },
      /** Ne montre que ces morceaux, cadrés, à la taille du moment. Vrai quand la carte a fini de se dessiner. @returns {Promise<boolean>} */
      isoler({ points, tronc }) {
        if (!prete) return Promise.resolve(false);
        carte.resize();
        e.traits = C.traits(suite, tronc.map(([de, a]) => ({ de, a, niveau: 7 })), couleurs, encre2);
        carte.getSource("ct-tout")?.setData(lignes(tronc.map(([a, b]) => suite.points.slice(a, b + 1)))); verser();
        carte.fitBounds(C.emprise(points), { padding: marge, maxZoom: 15, duration: 0 });
        return new Promise((ok) => { const t = setTimeout(() => ok(true), 4000); carte.once("idle", () => { clearTimeout(t); ok(!fini); }); });
      },
      relief(oui) { relief = oui; if (prete) montrerRelief(); },
      /** Dans la page, un doigt fait défiler l'écran et deux déplacent la carte ; en plein écran, un doigt suffit. */
      gesteLibre(oui) { geste = !oui; if (carte?.cooperativeGestures) carte.cooperativeGestures[oui ? "disable" : "enable"](); },
      avecFond: () => prete, fond,
      /** La carte telle qu'elle se voit, pour la remontrer sans la recharger. Null tant que le fond n'est pas là. @returns {Promise<Blob | null>} */
      photo: () => new Promise((ok) => {
        if (!prete) return ok(null);
        carte.once("render", () => { try { carte.getCanvas().toBlob((b) => ok(b), "image/webp", .86); } catch { ok(null); } });
        carte.triggerRepaint();
      }),
      /** Où tombe un point, en part de la largeur et de la hauteur. */
      part(lat, lon) { const [w, h] = taille(), [x, y] = place(lat, lon); return [x / w, y / h]; },
      detruire() { fini = true; regard.disconnect(); cancelAnimationFrame(vue); carte?.remove(); carte = null; prete = false; },
    };
    dessiner();
    return plan;
  }

  /* ---------- Choisir un lieu ---------- */
  const TOUR_M = 40075016.686, LOIN = { center: [2.4, 46.6], zoom: 4.6 }, VU_PX = 12;
  /** La carte glisse sous un point fixe, au milieu. Toucher un endroit l'amène sous le point ; au clavier, les flèches et + ou − font pareil.
      Le cercle garde sa taille en mètres. surLieu(lieu) dit ce qui est sous le point après un geste, ou null tant que le cercle est trop petit
      pour montrer ce qu'il couvre.
      @param {HTMLElement} hote @param {any} o { nom, aide (id de la phrase), lieu, rayon, surLieu } */
  function viser(hote, { nom, aide = "", lieu = null, rayon, surLieu }) {
    hote.innerHTML = `<div class="ct-plan"><div class="ct-fond"></div><div class="ct-visee" aria-hidden="true"><i></i><span class="ct-repere bout"></span></div></div>
      <div class="ct-boutons">${UI.boutonIcone({ icone: "plus", nom: T("plan.plus"), attrs: { "data-ct-zoom": "1" } })}${UI.boutonIcone({ icone: "minus", nom: T("plan.moins"), attrs: { "data-ct-zoom": "-1" } })}</div>`;
    const boite = /** @type {HTMLElement} */ (hote.querySelector(".ct-plan")), rond = /** @type {HTMLElement} */ (hote.querySelector(".ct-visee > i"));
    let carte = null, fini = false, metres = rayon;
    const geste = { geste: true }, doux = () => (matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 300);
    const large = (lat = carte.getCenter().lat, zoom = carte.getZoom()) => metres / (TOUR_M * Math.cos(lat * RAD) / (512 * 2 ** zoom));
    /** Le cercle prend sept dixièmes de la hauteur : la rue et ses voisines se lisent autour. */
    const zoomPour = (lat) => Math.min(17, Math.log2(TOUR_M * Math.cos(lat * RAD) * .35 * (boite.clientHeight || 240) / (512 * metres)));
    const cadre = (p) => (p ? { center: [p.lon, p.lat], zoom: zoomPour(p.lat) } : LOIN);
    const tracer = () => { const r = large(); rond.style.width = `${r1(r * 2)}px`; rond.hidden = r < VU_PX; };
    const pret = (async () => {
      if (!possible()) return false;
      try {
        carte = await naitre(/** @type {HTMLElement} */ (boite.querySelector(".ct-fond")), () => !fini && hote.isConnected, (c) => { carte = c; },
          { ...cadre(lieu), keyboard: false, scrollZoom: { around: "center" }, touchZoomRotate: { around: "center" } });
        if (!carte) return false;
        const toile = carte.getCanvas();
        toile.setAttribute("role", "application"); toile.setAttribute("aria-label", nom); if (aide) toile.setAttribute("aria-describedby", aide);
        carte.on("move", tracer); carte.on("resize", tracer); tracer();
        carte.on("moveend", (x) => { if (!x.originalEvent && !x.geste) return; const c = carte.getCenter(); surLieu(large() < VU_PX ? null : { lat: c.lat, lon: c.lng }); });
        carte.on("dblclick", (x) => x.preventDefault()); // deux touches de suite recentrent, sans zoomer à côté du point
        // De loin, toucher rapproche aussi : on arrive à sa rue en quelques touches.
        carte.on("click", (x) => carte.easeTo({ center: x.lngLat, ...(large() < VU_PX ? { zoom: carte.getZoom() + 2 } : {}), duration: doux() }, geste));
        boite.classList.add("avec-fond");
        return true;
      } catch {
        if (!fini) refus = Date.now();
        carte?.remove(); carte = null;
        return false;
      }
    })();
    const zoomer = (de) => carte?.zoomTo(carte.getZoom() + de, { duration: doux() }, geste);
    hote.addEventListener("click", (e) => { const b = /** @type {HTMLElement|null} */ (/** @type {Element} */ (e.target).closest("[data-ct-zoom]")); if (b) { e.stopPropagation(); zoomer(Number(b.dataset.ctZoom)); } });
    boite.addEventListener("keydown", (e) => {
      const pas = e.shiftKey ? 120 : 30, vers = { ArrowLeft: [-pas, 0], ArrowRight: [pas, 0], ArrowUp: [0, -pas], ArrowDown: [0, pas] }[e.key], de = { "+": 1, "=": 1, "-": -1, "−": -1 }[e.key];
      if (!carte || e.ctrlKey || e.metaKey || e.altKey || !(vers || de)) return;
      e.preventDefault(); e.stopPropagation();
      if (vers) carte.panBy(vers, { duration: 0 }, geste); else zoomer(de);
    });
    return {
      pret,
      aller(p) { carte?.jumpTo(cadre(p)); },
      /** Le cercle change de taille sous les yeux ; la carte ne bouge que s'il déborde ou disparaît. */
      rayon(m) { const vu = carte && large() >= VU_PX; metres = m; if (!carte) return; if (vu && (large() < VU_PX || large() * 2 > boite.clientHeight * .9)) carte.jumpTo({ zoom: zoomPour(carte.getCenter().lat) }); tracer(); },
      detruire() { fini = true; carte?.remove(); carte = null; hote.innerHTML = ""; },
    };
  }

  /** @type {any} */ (root).TitanPlan = { creer, viser, possible, adresse, naitre };
})(window);
