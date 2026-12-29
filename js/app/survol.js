/* TITAN · Revoir une sortie en 3D (mission F39). La caméra suit le tracé au-dessus du relief ; un curseur et un bouton le parcourent.
   Se charge au toucher de « Revoir en 3D », par js/app/parcours.js, avec la carte (js/app/carte-plan.js) : rien n'en est lu avant.
   Le relief est celui de la carte de TITAN, lu sur son seul hôte. Le tracé ne quitte pas l'appareil.
   Mouvement réduit : rien n'avance seul ; le curseur et « Lire » restent à la personne. */
(function (root) {
  "use strict";
  const UI = root.TitanUI, C = root.TitanCarteSortie, P = root.TitanPlan, F = () => root.TitanFormat, RAD = Math.PI / 180;
  const T = (cle, v) => UI.texte(`carte.survol.${cle}`, v), { esc, ecrire } = UI;
  const RELIEF = "survol-relief", PENCHE = 62, EXAGERE = 1.35, MAX_TRAITS = 1200, MAX_DEVINE = 260;
  const calme = () => root.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /** Sans carte graphique (machine distante, pilote refusé), le navigateur dessine lui-même et la page attend chaque image. Lu ici, envoyé nulle part. */
  const sansGraphique = (gl) => {
    const x = gl?.getExtension("WEBGL_debug_renderer_info");
    return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(String(gl?.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ""));
  };
  /** Le côté de l'image posée sur chaque morceau de relief. MapLibre en prend 2048 : là, le premier dessin figeait la page une seconde à la fois. */
  const LEGER = 512;

  /** Vers où l'on va à cette distance : la direction du tracé un peu plus loin, pas celle du dernier point. */
  function cap(s, m) {
    const avance = Math.max(150, Math.min(700, s.total * .05)), a = C.au(s, Math.max(0, Math.min(m, s.total - avance) - avance * .3)), b = C.au(s, Math.min(s.total, m + avance));
    return Math.atan2((b.lon - a.lon) * Math.cos(a.lat * RAD), b.lat - a.lat) / RAD;
  }
  const versCap = (de, a, part) => de + ((((a - de) % 360) + 540) % 360 - 180) * part;
  /** Une sortie courte se lit de près, une longue d'un peu plus haut. */
  const hauteur = (total) => Math.max(12.2, Math.min(15.4, 15.2 - Math.log2(Math.max(1, total / 3000)) * .75));
  /** Vingt secondes pour un tour de quartier, une minute pour une grande sortie. */
  const temps = (total) => Math.max(20, Math.min(60, 14 + Math.sqrt(total) * .22)) * 1000;

  /** @param {any} doc @param {{ sport: string, nom: string, encore: () => boolean }} o @returns {any} */
  function ouvrir(doc, { sport, nom, encore }) {
    const lu = root.TitanTrace.lire(doc), s = lu ? C.suite(lu) : null;
    if (!s) return null;
    const d = document.createElement("dialog"), actif = /** @type {HTMLElement|null} */ (document.activeElement);
    d.className = "titan sv"; d.dataset.space = "progres"; d.setAttribute("aria-label", T("titre", { nom }));
    d.innerHTML = `<div class="sv-carte ct-plan"><div class="ct-fond" data-sv-carte></div><svg class="sv-devine" data-sv-devine aria-hidden="true" focusable="false"><path class="reste"/><path class="fait"/></svg></div>
      <div class="sv-haut">${UI.boutonIcone({ icone: "close", nom: T("fermer"), attrs: { "data-sv-fermer": true } })}</div>
      <p class="sv-attente t-texte" role="status" data-sv-dit>${ecrire(T("attente"))}</p>
      <div class="sv-bas"><dl class="sv-lecture" data-sv-lecture></dl><div class="sv-gestes"><button type="button" class="sv-lire" data-sv-lire disabled>${UI.icone("play")}<span class="hors-ecran">${ecrire(T("lire"))}</span></button><input type="range" class="curseur" min="0" max="1000" value="0" disabled aria-label="${esc(T("curseur"))}" data-sv-curseur></div></div>`;
    document.body.append(d);
    const $ = (q) => /** @type {any} */ (d.querySelector(q)), boite = $("[data-sv-carte]"), curseur = $("[data-sv-curseur]"), bouton = $("[data-sv-lire]"), lecture = $("[data-sv-lecture]");
    const charte = getComputedStyle(d), jeton = (n) => charte.getPropertyValue(n).trim(), roues = root.TitanSports.paceMode(sport) !== "pace" && root.TitanSports.formOf(sport) !== "swim";
    let carte = null, fini = false, m = 0, joue = false, image = 0, avant = 0, tourne = cap(s, 0), libre = false;
    const vivant = () => !fini && d.isConnected && encore();

    /* -- Ce qui se lit à cet endroit : trois mesures au plus, celles que la sortie a vraiment -- */
    const nb = (v, x = 0) => new Intl.NumberFormat("fr-FR", { minimumFractionDigits: x, maximumFractionDigits: x }).format(v), horloge = (v) => `${Math.floor(v / 60)}:${String(Math.round(v % 60)).padStart(2, "0")}`;
    function dire() {
      const p = C.au(s, m), mesures = [[T("distance"), nb(m / 1000, 1), "km"]];
      if (p.ele !== null) mesures.push([T("altitude"), nb(Math.round(p.ele)), "m"]);
      if (p.hr !== null) mesures.push([T("cardio"), nb(Math.round(p.hr)), "bpm"]);
      else if (p.allure !== null) { const a = Math.min(3599, p.allure); mesures.push(roues ? [T("vitesse"), nb(3600 / a, 1), "km/h"] : [T("allure"), horloge(Math.round(a)), "/km"]); }
      lecture.innerHTML = mesures.map(([n, v, u]) => `<div><dd>${UI.chiffre({ valeur: v, unite: u, taille: "moyen" })}</dd><dt class="t-secondaire">${ecrire(n)}</dt></div>`).join("");
      curseur.value = String(Math.round(m / s.total * 1000));
      curseur.style.setProperty("--part", String(m / s.total));
      curseur.setAttribute("aria-valuetext", mesures.map(([n, v, u]) => `${n} ${v} ${u}`).join(", "));
    }
    /* -- La carte -- */
    const pas = Math.max(1, Math.ceil(s.points.length / MAX_TRAITS));
    /** Le chemin fait jusqu'ici, tronçon par tronçon : un trou de la montre n'est jamais relié. */
    function fait() {
      const lignes = [], ici = C.au(s, m);
      for (const [a, b] of s.tronc) {
        if (s.points[a].m > m) break;
        const l = []; for (let i = a; i <= b && s.points[i].m <= m; i += pas) l.push(s.points[i]);
        if (s.points[b].m > m) l.push(ici); else if (l.at(-1) !== s.points[b]) l.push(s.points[b]);
        if (l.length > 1) lignes.push(C.trait(l));
      }
      carte.getSource("sv-fait")?.setData(C.collection(lignes));
      carte.getSource("sv-ici")?.setData({ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [ici.lon, ici.lat] } });
      return ici;
    }
    /* Une pente cache des bouts du tracé, qui semble alors coupé. Le même tracé, atténué, se pose par-dessus : on suit toujours le fil. */
    const devine = $("[data-sv-devine]"), traits = [".reste", ".fait"].map((q) => devine.querySelector(q)), saut = Math.max(1, Math.ceil(s.points.length / MAX_DEVINE));
    function deviner() {
      if (!carte) return;
      const vise = carte.getCenter(), b = carte.getBearing() * RAD, p = carte.getPitch() * RAD, cosLat = Math.cos(vise.lat * RAD), sol = C.au(s, m).ele || 0, d_ = ["", ""];
      const loin = boite.clientHeight / 2 / Math.tan((carte.getVerticalFieldOfView?.() || 36.87) / 2 * RAD) * 40075017 * cosLat / (512 * 2 ** carte.getZoom());
      // Derrière la caméra, un point se projette n'importe où : le trait s'interrompt là, hors de l'écran.
      const devant = (q) => loin + ((q.lon - vise.lng) * cosLat * Math.sin(b) + (q.lat - vise.lat) * Math.cos(b)) * 111195 * Math.sin(p) - ((q.ele || 0) - sol) * EXAGERE * Math.cos(p) > loin * .06;
      const ici = C.au(s, m);
      for (const [a, z] of s.tronc) {
        const l = []; for (let i = a; i < z; i += saut) l.push(s.points[i]);
        l.push(s.points[z]);
        const k = l.findIndex((q) => q.m > m), parts = k < 0 ? [[], l] : [k ? [ici, ...l.slice(k)] : l, k ? [...l.slice(0, k), ici] : []];
        parts.forEach((ligne, n) => { let leve = true; for (const q of ligne) { if (!devant(q)) { leve = true; continue; } const { x, y } = carte.project([q.lon, q.lat]); d_[n] += `${leve ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`; leve = false; } });
      }
      traits.forEach((x, n) => x.setAttribute("d", d_[n]));
    }
    function montrer(part = 1) {
      dire();
      if (!carte) return;
      const ici = fait();
      tourne = versCap(tourne, cap(s, m), part);
      // La personne a tourné la carte : la caméra suit encore le point, sans lui reprendre l'angle.
      carte.jumpTo(libre ? { center: [ici.lon, ici.lat] } : { center: [ici.lon, ici.lat], bearing: tourne, pitch: PENCHE, zoom: hauteur(s.total) });
    }
    const bouger = (t) => {
      if (!joue || !vivant()) return;
      const passe = Math.min(250, t - avant); avant = t;
      m = Math.min(s.total, m + passe / temps(s.total) * s.total);
      montrer(1 - Math.exp(-passe / 900));
      if (m >= s.total) return jouer(false);
      image = requestAnimationFrame(bouger);
    };
    function jouer(oui) {
      joue = oui; cancelAnimationFrame(image);
      bouton.innerHTML = `${UI.icone(oui ? "pause" : "play")}<span class="hors-ecran">${ecrire(T(oui ? "pause" : m >= s.total ? "revoir" : "lire"))}</span>`;
      if (!oui) return;
      if (m >= s.total) { m = 0; tourne = cap(s, 0); }
      libre = false; avant = performance.now(); image = requestAnimationFrame(bouger);
    }
    async function naitre() {
      const accent = jeton("--cyan"), encre = jeton("--encre"), fond = jeton("--fond");
      const nee = await P.naitre(boite, vivant, (c) => { carte = c; }, { center: [s.points[0].lon, s.points[0].lat], zoom: hauteur(s.total), pitch: PENCHE, bearing: tourne, maxPitch: 75, dragRotate: true, pitchWithRotate: true, touchPitch: true, keyboard: true });
      if (!nee) return;
      const source = carte.getStyle().sources.relief;
      if (!source) throw new Error("relief");
      carte.dragRotate.enable(); carte.touchZoomRotate.enableRotation(); carte.keyboard.enableRotation();
      // Vue de haut, on cherche un sommet, un village, un lac : les noms plus fins ne feraient que couvrir le relief.
      for (const id of ["lieux-dits", "altitudes", "noms-routes", "noms-utiles"]) if (carte.getLayer(id)) carte.setLayoutProperty(id, "visibility", "none");
      // Une source à part pour le sol : l'ombrage et le relief lisent les mêmes fichiers, pas aux mêmes zooms.
      carte.addSource(RELIEF, { ...source, attribution: "" });
      carte.setTerrain({ source: RELIEF, exaggeration: EXAGERE });
      const pose = carte.painter?.renderToTexture;
      if (pose?.rttSize > LEGER && sansGraphique(carte.painter.context?.gl)) pose.rttSize = LEGER;
      carte.setSky?.({ "sky-color": jeton("--eau"), "horizon-color": fond, "fog-color": fond, "sky-horizon-blend": .6, "horizon-fog-blend": .5, "fog-ground-blend": .85 });
      const devant = carte.getStyle().layers.find((l) => l.type === "symbol")?.id, rond = { "line-cap": "round", "line-join": "round" }, tout = C.collection(s.tronc.filter(([a, b]) => b > a).map(([a, b]) => C.trait(s.points.slice(a, b + 1))));
      carte.addSource("sv-tout", { type: "geojson", data: tout });
      for (const id of ["sv-fait", "sv-ici"]) carte.addSource(id, { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      const trait = (id, src, paint) => carte.addLayer({ id, type: "line", source: src, layout: rond, paint }, devant);
      trait("sv-bord", "sv-tout", { "line-color": fond, "line-width": 9 });
      trait("sv-reste", "sv-tout", { "line-color": encre, "line-width": 3.5, "line-opacity": .55 });
      trait("sv-trace", "sv-fait", { "line-color": accent, "line-width": 6 });
      carte.addLayer({ id: "sv-point", type: "circle", source: "sv-ici", paint: { "circle-radius": 8, "circle-color": accent, "circle-stroke-color": fond, "circle-stroke-width": 3, "circle-pitch-alignment": "viewport" } });
      for (const g of ["rotatestart", "pitchstart", "zoomstart"]) carte.on(g, (e) => { if (e.originalEvent) libre = true; });
      carte.on("dragstart", (e) => { if (e.originalEvent) { libre = true; if (joue) jouer(false); } });
      boite.parentElement.classList.add("avec-fond");
      carte.on("render", deviner);
      montrer();
      await new Promise((ok) => { const t = setTimeout(ok, 5000); carte.once("idle", () => { clearTimeout(t); ok(null); }); });
      if (!vivant()) return;
      $("[data-sv-dit]").remove(); d.dataset.pret = "true";
      bouton.disabled = curseur.disabled = false; bouton.focus({ preventScroll: true });
      if (!calme()) jouer(true);
    }
    curseur.addEventListener("input", () => { if (joue) jouer(false); m = Number(curseur.value) / 1000 * s.total; montrer(); });
    d.addEventListener("click", (e) => { const b = e.target instanceof Element ? e.target.closest("button") : null; if (b === bouton) jouer(!joue); else if (b?.hasAttribute("data-sv-fermer")) d.close(); });
    // Un onglet caché ne tourne pas dans le vide.
    const cache = () => { if (document.hidden && joue) jouer(false); };
    document.addEventListener("visibilitychange", cache);
    /* Fermer rend la place tout de suite. L'événement « close » attend une image, et rendre la carte attend la carte graphique :
       sur un appareil chargé, la page restait figée une seconde ou plus. La carte s'en va donc après, hors de la page.
       La fermeture se lit sur l'attribut « open » : le bouton, Échap et le retour passent tous par là, dans le geste même. */
    const veille = new MutationObserver(() => { if (!d.open) finir(); });
    function finir() {
      if (fini) return;
      fini = true; veille.disconnect(); joue = false; cancelAnimationFrame(image); document.removeEventListener("visibilitychange", cache); d.remove();
      if (actif?.isConnected) actif.focus({ preventScroll: true }); else /** @type {HTMLElement|null} */ (document.querySelector("[data-revoir]"))?.focus({ preventScroll: true });
      const rendue = carte; carte = null; if (rendue) setTimeout(() => rendue.remove());
    }
    d.showModal(); veille.observe(d, { attributes: true, attributeFilter: ["open"] }); UI.suivreRetour(d); dire();
    naitre().catch(() => { if (!fini) { d.close(); UI.message({ texte: T("panne") }); } });
    return d;
  }

  root.TitanSurvol = { ouvrir };
})(/** @type {any} */ (window));
