/* TITAN · Explorer une sortie (mission N4) : la carte, le profil qui lui répond, la portion choisie, les portions, les kilomètres et les
   passages. Le tracé est privé : rien ici ne l'envoie, sauf la portion que la personne demande de suivre et les deux bouts d'une portion, pour
   que son propre compte retrouve ses sorties proches.
   Se charge à la demande, par js/app/parcours.js, avec trace.js, carte-sortie.js et carte-plan.js. */
(function (root) {
  "use strict";
  const C = root.TitanCarteSortie, UI = root.TitanUI, P = root.TitanPlan;
  const { esc, ecrire } = UI;
  const T = (cle, v) => UI.texte(`carte.${cle}`, v), F = () => root.TitanFormat, SP = () => root.TitanSports;
  const GRATUITS = 2, LECTURES_MAX = 40;
  const lire = (doc) => { try { const t = root.TitanTrace.lire(doc); return t ? C.suite(t) : null; } catch { return null; } };

  /* ---------- Dire les valeurs ---------- */
  const nb = (v, d = 0) => F().number(v, d);
  const dist = (m) => (m < 1000 ? T("m", { n: nb(Math.round(m)) }) : T("km", { n: nb(m / 1000, m < 10000 ? 2 : 1) }));
  const horloge = (s) => { const n = Math.max(0, Math.round(s)), h = Math.floor(n / 3600), m = Math.floor(n % 3600 / 60), x = String(n % 60).padStart(2, "0"); return h ? `${h}:${String(m).padStart(2, "0")}:${x}` : `${m}:${x}`; };
  const ecart = (s) => { const n = Math.round(s); return n === 0 ? T("pareil") : `${n > 0 ? "+" : "−"}${horloge(Math.abs(n))}`; };
  /** L'allure se dit comme le sport la dit : au kilomètre, aux cent mètres dans l'eau, en kilomètres par heure sur des roues. */
  function rythme(sport) {
    if (SP().formOf(sport) === "swim") return { nom: "allure", dire: (a) => [horloge(a / 10), T("aux100")] };
    if (SP().paceMode(sport) === "pace") return { nom: "allure", dire: (a) => [horloge(a), T("auKm")] };
    return { nom: "vitesse", dire: (a) => [nb(3600 / a, 1), T("kmh")] };
  }
  const NOMS = { pente: "pente", altitude: "altitude", cardio: "cardio", puissance: "puissance" };
  function dire(mesure, v, r) {
    if (v === null || v === undefined) return null;
    if (mesure === "allure") return r.dire(v);
    if (mesure === "pente") return [`${v > .5 ? "+" : v < -.5 ? "−" : ""}${nb(Math.abs(v))}`, "%"];
    return [nb(Math.round(v)), T({ altitude: "metres", cardio: "bpm", puissance: "watts" }[mesure])];
  }
  const nomDe = (mesure, r) => T(`mesures.${mesure === "allure" ? r.nom : NOMS[mesure]}`);

  /* ---------- L'aperçu : le résultat et la page d'une séance ---------- */
  /** Le tracé coloré, sur le fond de carte s'il existe. Rien ne s'y touche : le bouton posé dessus ouvre l'explorateur.
      @returns {any} null quand la trace ne se lit pas */
  function apercu(hote, { doc, sport = "", nom = "", marge = undefined, uni = false }) {
    const s = lire(doc);
    if (!s) return null;
    hote.classList.add("ct-hote"); hote.dataset.space = "progres"; hote.replaceChildren();
    const boite = document.createElement("div"); hote.append(boite);
    const mesure = C.disponibles(s)[0] || "altitude", e = C.echelle(s, mesure), plan = P.creer(boite, { suite: s, nom, interactif: false, ...(marge ? { marge } : {}) });
    // `uni` : une seule couleur, l'accent. Dans un fil, la forme compte ; l'effort se lit sur la page de la séance.
    plan.peindre(e && !uni ? C.morceaux(s, e) : s.tronc.map(([de, a]) => ({ de, a, niveau: uni ? 7 : 6 })));
    plan.reperes(bouts(s));
    const fond = plan.fond();
    return { plan, mesure, sport, fond, bouts: bouts(s), detruire: () => plan.detruire() };
  }
  /** Plusieurs sorties photographiées par une seule carte, hors de l'écran : ensemble (« grand »), puis chacune (« petites »).
      @param {any} o { docs: [{ id, doc }], grand: { ids, l, h, faite } | null, petites: { ids, cote, faite }, encore } @returns {Promise<boolean>} */
  async function album({ docs, grand, petites, encore }) {
    const points = [], places = new Map();
    for (const { id, doc } of docs) {
      const s = lire(doc), de = points.length;
      if (!s) continue;
      points.push(...s.points);
      places.set(id, { points: s.points, tronc: s.tronc.map(([a, b]) => [a + de, b + de]) });
    }
    if (!places.size) return false;
    const choix = (ids) => { const l = ids.map((id) => places.get(id)).filter(Boolean); return { tronc: l.flatMap((x) => x.tronc), points: l.flatMap((x) => x.points) }; };
    const hote = document.createElement("div"), taille = (l, h) => { hote.style.width = `${l}px`; hote.style.height = `${h}px`; };
    hote.className = "ct-hote ct-album"; hote.inert = true;
    taille(grand?.l || petites.cote, grand?.h || petites.cote);
    document.body.append(hote);
    const boite = document.createElement("div"); hote.append(boite);
    const plan = P.creer(boite, { suite: { points, tronc: [...places.values()].flatMap((x) => x.tronc) }, nom: "", interactif: false, marge: { top: 20, right: 20, bottom: 20, left: 20 } });
    try {
      if (!(await plan.fond())) return false;
      const photo = async (ids) => { const c = choix(ids); return c.tronc.length && encore() && (await plan.isoler(c)) ? plan.photo() : null; };
      if (grand) { const b = await photo(grand.ids); if (b && encore()) await grand.faite(b); }
      taille(petites.cote, petites.cote);
      for (const id of petites.ids) { const b = await photo([id]); if (!encore()) return false; if (b) await petites.faite(id, b); }
      return true;
    } finally { plan.detruire(); hote.remove(); }
  }
  /** Le départ et l'arrivée : un seul repère quand la sortie revient à son point de départ. */
  function bouts(s) {
    const a = s.points[0], b = s.points.at(-1), boucle = C.plusPres({ ...s, points: s.points.slice(0, 2) }, b.lat, b.lon).ecartM < 60;
    return boucle ? [{ lat: a.lat, lon: a.lon, genre: "bout", texte: "" }] : [{ lat: a.lat, lon: a.lon, genre: "bout", texte: "" }, { lat: b.lat, lon: b.lon, genre: "bout fin", texte: "" }];
  }

  /* ---------- Le profil ---------- */
  const PAS_ALT = [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000], PAS_KM = [.1, .2, .5, 1, 2, 5, 10, 20, 50, 100, 200];
  const r1 = (x) => Math.round(x * 10) / 10;
  /** Le relief, rempli des couleurs de la mesure. Sans altitude, la mesure elle-même fait la courbe. */
  function profil(s, mesure, e, couleurs, neutre, large, haut) {
    const relief = s.points.some((p) => p.ele !== null), n = Math.max(2, Math.min(600, Math.round(large))), haute = haut - 20;
    const cols = Array.from({ length: n }, (_, i) => C.au(s, s.total * i / (n - 1)));
    const nomme = { allure: "allure", pente: "pente", altitude: "ele", cardio: "hr", puissance: "power" }[mesure];
    const val = (p) => (relief ? p.ele : p[nomme]), v = cols.map(val).filter((x) => x !== null);
    if (!v.length) return "";
    const retourne = !relief && mesure === "allure";
    let min = Math.min(...v), max = Math.max(...v);
    if (!relief && e) { min = e.min; max = e.max; }
    const jeu = Math.max(relief ? 20 : (max - min) || 1, max - min), bas = min - jeu * .12, y = (x) => { const k = (Math.max(min, Math.min(max, x)) - bas) / (jeu * 1.2); return r1((retourne ? 1 - (1 - k) * .9 : 1 - k) * haute); }, x = (i) => r1(i / (n - 1) * large);
    const parts = new Map();
    for (let i = 0; i < n - 1; i++) {
      const a = cols[i], b = cols[i + 1];
      if (a.seg !== b.seg || val(a) === null || val(b) === null) continue;
      const k = e ? C.niveau(e, a[nomme] === null || b[nomme] === null ? null : (a[nomme] + b[nomme]) / 2) : 6, c = parts.get(k) || [];
      const avant = c.at(-1);
      if (avant && avant.a === i) avant.a = i + 1; else c.push({ de: i, a: i + 1 });
      parts.set(k, c);
    }
    const dessus = (de, a) => { let t = ""; for (let i = de; i <= a; i++) t += `${i === de ? "" : "L"}${x(i)} ${y(val(cols[i]) ?? min)}`; return t; };
    const bandes = [...parts].map(([k, c]) => { const teinte = k < 0 ? neutre : couleurs[k]; return `<path fill="${teinte}" stroke="${teinte}" stroke-width=".6" d="${c.map(({ de, a }) => `M${x(de)} ${haute}L${dessus(de, a)}L${x(a)} ${haute}Z`).join("")}"/>`; }).join("");
    const contour = []; let i0 = -1;
    for (let i = 0; i < n; i++) { const vide = val(cols[i]) === null || (i && cols[i].seg !== cols[i - 1].seg); if (vide && i0 >= 0) { if (i - 1 > i0) contour.push(`M${dessus(i0, i - 1)}`); i0 = -1; } if (i0 < 0 && val(cols[i]) !== null) i0 = i; }
    if (i0 >= 0 && i0 < n - 1) contour.push(`M${dessus(i0, n - 1)}`);
    let lignes = "";
    if (relief) {
      const pas = PAS_ALT.find((q) => (max - min) / q <= 3.2) || 5000;
      for (let h = Math.ceil(min / pas) * pas; h <= max; h += pas) if (y(h) > 12 && y(h) < haute - 4) lignes += `<line x1="0" x2="${large}" y1="${y(h)}" y2="${y(h)}"/><text x="12" y="${y(h) - 4}">${nb(h)}${lignes ? "" : " m"}</text>`;
    }
    const total = s.total / 1000, pasKm = PAS_KM.find((q) => total / q <= Math.max(3, Math.min(6, large / 80))) || 500; let axe = "";
    for (let km = pasKm; km < total - pasKm * .3 && km / total * large < large - 70; km += pasKm) axe += `<text x="${r1(km / total * large)}" y="${haut - 4}" text-anchor="middle">${nb(km, pasKm < 1 ? 1 : 0)}</text>`;
    return `<svg viewBox="0 0 ${large} ${haut}" width="${large}" height="${haut}" aria-hidden="true" focusable="false"><g class="ct-bandes">${bandes}</g><g class="ct-grille">${lignes}</g><path class="ct-crete" d="${contour.join("")}"/><g class="ct-axe"><text x="0" y="${haut - 4}">0</text>${axe}<text x="${large}" y="${haut - 4}" text-anchor="end">${dist(s.total)}</text></g></svg>`;
  }

  /* ---------- Les courbes de comparaison ---------- */
  /** L'écart entre deux passages, au fil du chemin : au-dessus de la ligne, l'autre passage est devant. */
  function courbeEcart(liste, nom) {
    const W = 320, H = 96, m = liste.at(-1).m || 1, haut = Math.min(0, ...liste.map((x) => x.s)), bas = Math.max(0, ...liste.map((x) => x.s)), large = Math.max(5, bas - haut), y = (s) => r1(6 + (s - haut) / large * (H - 12)), zero = y(0), x = (q) => r1(q / m * W);
    const d = liste.map((p, i) => `${i ? "L" : "M"}${x(p.m)} ${y(p.s)}`).join("");
    return `<svg class="ct-ecarts" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${esc(nom)}" focusable="false"><path class="ct-plein" d="${d}L${W} ${zero}L0 ${zero}Z"/><line x1="0" x2="${W}" y1="${zero}" y2="${zero}"/><path class="ct-courbe" d="${d}"/></svg>`;
  }
  /** Un point par passage : à droite le plus récent, en haut le plus rapide. */
  function pointsParDate(liste, ici) {
    const W = 320, H = 88, t = liste.map((p) => p.quand), v = liste.map((p) => p.dureeS), t0 = Math.min(...t), t1 = Math.max(...t), v0 = Math.min(...v), v1 = Math.max(...v);
    return `<svg class="ct-dates" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">${liste.map((p) => `<circle class="${p === ici ? "ici" : ""}" cx="${r1(10 + (t1 > t0 ? (p.quand - t0) / (t1 - t0) : .5) * (W - 20))}" cy="${r1(12 + (v1 > v0 ? (p.dureeS - v0) / (v1 - v0) : .5) * (H - 24))}" r="${p === ici ? 7 : 5}"/>`).join("")}</svg>`;
  }

  /* ---------- L'explorateur ---------- */
  let derniere = "";
  /** @param {HTMLElement} hote
      @param {any} o { doc, sport, id, quand (ms), nom, encore(), abonne, acces } ; acces : { rpc(nom, args), trace(id), itineraires(), itineraire(id) } */
  function monter(hote, o) {
    const s = lire(o.doc);
    if (!s) return null;
    const r = rythme(o.sport), mesures = C.disponibles(s), relief = s.points.some((p) => p.ele !== null);
    const A = o.acces || {}, vivant = () => !fini && hote.isConnected && (o.encore ? o.encore() : true);
    const portions = C.portions(s), kms = C.kilometres(s), tours = C.tours(s), pauses = C.pauses(s), bornes = C.bornes(s);
    let fini = false, mesure = mesures.includes(derniere) ? derniere : mesures[0] || "", echelle = mesure ? C.echelle(s, mesure) : null;
    let ici = haut(s), de = 0, a = s.total, vue = portions.length ? "portions" : "kilometres", large = 0, trame = 0;
    let montrer = { relief: true, reperes: true, prevu: "" }, suivies = null, passagesDe = null, face = null, tour = 0, prevus = null;
    const cache = new Map();

    const vues = [["portions", T("vues.portions")], ["kilometres", T("vues.kilometres")], ["passages", T("vues.passages")]].filter(([id]) => id !== "passages" || (s.timed && A.rpc && o.id));
    hote.classList.add("ct");
    hote.dataset.carte = ""; hote.dataset.space = "progres";
    hote.innerHTML = `<div class="ct-gauche"><div class="ct-cadre"><div data-ct-plan></div>
        <div class="ct-boutons">${UI.boutonIcone({ icone: "layers", nom: T("calques"), attrs: { "data-ct-calques": true, "aria-haspopup": "dialog" } })}${UI.boutonIcone({ icone: "agrandir", nom: T("plein"), attrs: { "data-ct-plein": true } })}</div></div>
        <div class="ct-lecture"><p class="t-secondaire ct-sans-fond" role="status" data-ct-sans-fond></p>${mesures.length ? `<div class="ct-mesures">${mesures.length > 1 ? UI.choix({ nom: T("couleur"), options: mesures.map((m) => ({ id: m, libelle: nomDe(m, r) })), actif: mesure, attrs: { "data-ct-mesure": true } }) : ""}<div class="ct-legende" data-ct-legende></div></div>` : ""}
        <dl class="ct-ici" data-ct-ici></dl>
        <div class="ct-profil" data-ct-profil><div class="ct-dessin-profil"></div><div class="ct-voile avant"></div><div class="ct-voile apres"></div>
          <span class="ct-curseur" role="slider" tabindex="0" data-ct-glisse="ici" aria-label="${esc(T("curseur"))}" aria-valuemin="0" aria-valuemax="${Math.round(s.total)}"></span>
          <div class="ct-reglette"><i></i></div>
          <span class="ct-poignee" role="slider" tabindex="0" data-ct-glisse="de" aria-label="${esc(T("poigneeDe"))}" aria-valuemin="0" aria-valuemax="${Math.round(s.total)}"></span>
          <span class="ct-poignee" role="slider" tabindex="0" data-ct-glisse="a" aria-label="${esc(T("poigneeA"))}" aria-valuemin="0" aria-valuemax="${Math.round(s.total)}"></span></div>
        <p class="t-secondaire ct-aide">${ecrire(T("aide"))}</p></div></div>
      <div class="ct-droite"><section class="ct-choix" data-ct-portion></section>
        <section class="ct-listes">${UI.segments({ nom: T("vues.nom"), vues: vues.map(([id, libelle]) => ({ id, libelle })), actif: vue, attrs: { "data-ct-vues": true } })}<div role="tabpanel" data-ct-liste></div></section>
        <section class="ct-prive">${UI.icone("lock")}<p class="t-secondaire">${ecrire(T("prive"))} <a href="/reglages#zones-privees">${ecrire(T("priveLien"))}</a></p></section></div>
      <p class="hors-ecran" role="status" data-ct-dit></p>`;
    const $ = (q) => /** @type {any} */ (hoteDe(q));
    const plein = { d: null };
    function hoteDe(q) { return hote.querySelector(q) || plein.d?.querySelector(q) || null; }
    const annoncer = (t) => { const n = $("[data-ct-dit]"); if (n) n.textContent = t; };
    const gauche = $(".ct-gauche"), zone = $("[data-ct-profil]");

    const plan = P.creer($("[data-ct-plan]"), { suite: s, nom: o.nom || T("nom", { distance: dist(s.total) }), marge: { top: 32, right: 56, bottom: 32, left: 32 },
      surPoint: (lat, lon, seuil) => { const p = C.plusPres(s, lat, lon, ici); if (p.ecartM <= seuil) { ici = p.m; bouger(); } }, surFond: () => { if (vivant()) $(".ct-cadre").classList.add("avec-fond"); } });

    /* -- Ce qui change avec la mesure -- */
    function peindre() {
      echelle = mesure ? C.echelle(s, mesure) : null;
      plan.peindre(echelle ? C.morceaux(s, echelle) : s.tronc.map(([x, y]) => ({ de: x, a: y, niveau: 6 })));
      const n = $("[data-ct-legende]");
      if (n && echelle) {
        const [g, d] = echelle.inverse ? [echelle.max, echelle.min] : [echelle.min, echelle.max], dit = (v) => { const x = dire(mesure, v, r); return `${x[0].replace("+", "")} ${x[1]}`; };
        n.innerHTML = `<span><b>${ecrire(T(`bouts.${mesure}.bas`))}</b> ${ecrire(dit(g))}</span><i aria-hidden="true" style="background:linear-gradient(90deg,${plan.couleurs.map((c, i) => `${c} ${r1(i / C.NIVEAUX * 100)}% ${r1((i + 1) / C.NIVEAUX * 100)}%`).join(",")})"></i><span><b>${ecrire(T(`bouts.${mesure}.haut`))}</b> ${ecrire(dit(d))}</span>`;
      }
      dessinerProfil();
    }
    function dessinerProfil() {
      large = Math.round(zone.clientWidth) || large || 320;
      const h = Math.round(parseFloat(getComputedStyle(zone).getPropertyValue("--ct-haut")) || 132);
      $(".ct-dessin-profil").innerHTML = profil(s, mesure || "altitude", echelle, plan.couleurs, plan.neutre, large, h);
      placer();
    }

    /* -- Ce qui suit le doigt -- */
    const pour = (m) => m / s.total * 100;
    function placer() {
      const [x, y] = [Math.min(de, a), Math.max(de, a)];
      zone.style.setProperty("--ici", `${pour(ici)}%`); zone.style.setProperty("--de", `${pour(x)}%`); zone.style.setProperty("--a", `${pour(y)}%`);
      for (const [nom, v] of [["ici", ici], ["de", de], ["a", a]]) { const n = $(`[data-ct-glisse="${nom}"]`); n.setAttribute("aria-valuenow", String(Math.round(v))); n.setAttribute("aria-valuetext", nom === "ici" ? ditIci() : dist(v)); }
    }
    function mesuresIci() {
      const p = C.au(s, ici);
      return [[T("chiffres.distance"), dist(ici).split(" ")], ...(s.timed ? [[T("chiffres.temps"), [horloge(p.s), ""]]] : []), ...(s.timed ? [[nomDe("allure", r), dire("allure", p.allure, r)]] : []),
        ...(relief ? [[T("mesures.pente"), dire("pente", p.pente, r)], [T("mesures.altitude"), dire("altitude", p.ele, r)]] : []), ...(mesures.includes("cardio") ? [[T("mesures.cardio"), dire("cardio", p.hr, r)]] : []), ...(mesures.includes("puissance") ? [[T("mesures.puissance"), dire("puissance", p.power, r)]] : [])];
    }
    const ditIci = () => mesuresIci().filter(([, v]) => v).map(([nom, v]) => `${nom} ${v.filter(Boolean).join(" ")}`).join(", ");
    function chiffres() {
      const liste = mesuresIci(), n = $("[data-ct-ici]");
      if (n.children.length !== liste.length) n.innerHTML = liste.map(([nom]) => `<div><dt class="t-secondaire">${ecrire(nom)}</dt><dd></dd></div>`).join("");
      liste.forEach(([, v], i) => { n.children[i].lastElementChild.innerHTML = v ? UI.chiffre({ valeur: v[0], unite: v[1] }) : `<span class="t-secondaire">${ecrire(T("inconnu"))}</span>`; });
    }
    /** Un mouvement par image : le doigt donne plus de positions que l'écran n'en montre. */
    function bouger() {
      if (trame) return;
      trame = requestAnimationFrame(() => { trame = 0; if (fini) return; const p = C.au(s, ici); plan.curseur({ lat: p.lat, lon: p.lon }); chiffres(); placer(); });
    }
    const entiere = () => Math.abs(a - de) >= s.total - 1;
    function choisir(x, y, { cadrer = false, titre = "" } = {}) {
      de = Math.max(0, Math.min(x, y)); a = Math.min(s.total, Math.max(x, y));
      nomme = titre; passagesDe = null; face = null; tour++;
      surligner(); placer(); portion(); marquer();
      if (cadrer) plan.cadrer(entiere() ? null : C.entre(s, de, a));
      if (vue === "passages") void chercher();
    }
    let nomme = "";
    const surligner = () => plan.portion(entiere() ? null : decoupe(de, a));
    /** Entre deux distances, sans relier deux tronçons. */
    function decoupe(x, y) { const out = []; for (const p of C.entre(s, x, y)) { if (!out.length || out.at(-1)[0].seg !== p.seg) out.push([]); out.at(-1).push(p); } return out; }

    /* -- La portion choisie -- */
    /** La sortie entière dit les nombres déjà écrits dans la séance : la trace, allégée, en serait à quelques mètres. */
    const officiel = (v) => { if (!v || !entiere()) return v; const d = o.distanceM > 0 ? o.distanceM : v.distanceM, t = v.dureeS !== null && o.dureeS > 0 ? o.dureeS : v.dureeS; return { ...v, distanceM: d, dureeS: t, allure: t ? t / d * 1000 : v.allure, monteeM: Number.isFinite(o.ascentM) && o.ascentM !== null ? o.ascentM : v.monteeM }; };
    const ditKm = (x, y) => T("deA", { de: nb(x / 1000, 1), a: nb(y / 1000, 1) });
    function portion() {
      const n = $("[data-ct-portion]"), v = officiel(C.stats(s, de, a));
      if (!v) { n.innerHTML = ""; return; }
      const cases = [...(v.dureeS === null ? [] : [[T("chiffres.duree"), [horloge(v.dureeS), ""]]]), [T("chiffres.distance"), dist(v.distanceM).split(" ")], ...(relief ? [[T("chiffres.montee"), [nb(v.monteeM), T("metres")]], [T("chiffres.descente"), [nb(v.descenteM), T("metres")]]] : []),
        ...(v.allure === null ? [] : [[nomDe("allure", r), r.dire(v.allure)]]), ...(v.cardio === null ? [] : [[T("chiffres.cardio"), [nb(v.cardio), T("bpm")]]]), ...(v.puissance === null ? [] : [[T("chiffres.puissance"), [nb(v.puissance), T("watts")]]]), ...(v.arretS >= 10 ? [[T("chiffres.arret"), [horloge(v.arretS), ""]]] : [])];
      const garder = Array.isArray(suivies) && !entiere() && v.distanceM >= 100 && !suivieIci();
      n.innerHTML = `<header><h3 class="t-section">${ecrire(entiere() ? T("toute") : nomme || T("choisie"))}</h3>${entiere() ? "" : `<p class="t-secondaire">${ecrire(ditKm(de, a))}</p>`}</header>
        <dl class="ct-cases">${cases.map(([nom, x]) => `<div><dt class="t-secondaire">${ecrire(nom)}</dt><dd>${UI.chiffre({ valeur: x[0], unite: x[1] })}</dd></div>`).join("")}</dl>
        ${entiere() ? "" : `<div class="ct-gestes">${garder ? UI.bouton({ libelle: T("suivre"), genre: "second", petit: true, attrs: { "data-ct-suivre": true, "aria-haspopup": "dialog" } }) : ""}${UI.bouton({ libelle: T("tout"), genre: "texte", petit: true, attrs: { "data-ct-tout": true } })}</div>`}`;
    }

    /* -- Les listes -- */
    const actif = (x) => Math.abs(x.de - de) < 1 && Math.abs(x.a - a) < 1;
    const suivieIci = () => (suivies || []).some((q) => q.ici && actif(q.ici));
    const ligneDe = (x, titre, details, valeur, rang) => `<li><button type="button" class="ct-ligne" data-ct-va="${rang}" aria-pressed="${actif(x)}"><span class="c"><span class="t-ligne">${ecrire(titre)}</span><span class="t-secondaire">${ecrire(details.filter(Boolean).join(", "))}</span></span><span class="n">${ecrire(valeur)}</span></button></li>`;
    /** @type {any[]} */ let rangs = [];
    function vuePortions() {
      const compte = { montee: 0, descente: 0, plat: 0 }, seuls = { montee: portions.filter((x) => x.genre === "montee").length, descente: portions.filter((x) => x.genre === "descente").length, plat: portions.filter((x) => x.genre === "plat").length };
      const miennes = (suivies || []).filter((q) => q.ici).map((q) => ({ ...q.ici, titre: q.name, suivie: q.id }));
      rangs = [...miennes, ...portions.map((x) => ({ ...x, titre: seuls[x.genre] > 1 ? T(`genres.${x.genre}N`, { n: ++compte[x.genre] }) : T(`genres.${x.genre}`) }))];
      const uneLigne = (x, i) => { const v = C.stats(s, x.de, x.a), pente = relief ? (v.monteeM - v.descenteM) / v.distanceM * 100 : null; return ligneDe(x, x.titre, [dist(v.distanceM), relief ? (x.genre === "descente" ? T("moins", { n: nb(v.descenteM) }) : T("plus", { n: nb(v.monteeM) })) : "", x.genre !== "plat" && pente !== null && Math.abs(pente) >= 1 ? `${nb(Math.abs(pente))} %` : ""].slice(0, 2), v.dureeS === null ? "" : horloge(v.dureeS), i); };
      return `${miennes.length ? `<h4 class="t-ligne">${ecrire(T("suivies"))}</h4><ul class="ct-rangs">${miennes.map(uneLigne).join("")}</ul>` : ""}${portions.length ? `${miennes.length ? `<h4 class="t-ligne">${ecrire(T("relief"))}</h4>` : ""}<ul class="ct-rangs">${portions.map((x, i) => uneLigne(rangs[miennes.length + i], miennes.length + i)).join("")}</ul>` : `<p class="t-secondaire">${ecrire(T(relief ? "sansRelief" : "sansAltitude"))}</p>`}${miennes.length && suivieIci() ? UI.bouton({ libelle: T("nePlusSuivre"), genre: "texte", petit: true, attrs: { "data-ct-oublier": true } }) : ""}`;
    }
    function vueKilometres() {
      const liste = (xs, titre) => { const v = xs.map((x) => C.stats(s, x.de, x.a)), allures = v.map((x) => x?.allure).filter(Boolean), lent = Math.max(...allures), vite = Math.min(...allures), depart = rangs.length;
        rangs.push(...xs);
        return `<ul class="ct-rangs serre">${xs.map((x, i) => { const q = v[i], part = q?.allure && lent > vite ? 30 + (lent - q.allure) / (lent - vite) * 70 : 60, d = q?.allure ? r.dire(q.allure) : null;
          return `<li><button type="button" class="ct-ligne" data-ct-va="${depart + i}" aria-pressed="${actif(x)}"><span class="k">${ecrire(titre(x, i))}</span>${s.timed ? `<span class="b" aria-hidden="true"><i style="width:${Math.round(part)}%"></i></span>` : ""}<span class="n">${ecrire(d ? d[0] : dist(x.a - x.de))}<small> ${ecrire(d ? d[1] : "")}</small></span>${relief && q ? `<span class="p t-secondaire">${ecrire(q.monteeM >= q.descenteM ? T("plus", { n: nb(q.monteeM) }) : T("moins", { n: nb(q.descenteM) }))}</span>` : ""}</button></li>`; }).join("")}</ul>`; };
      rangs = [];
      return `${tours.length > 1 ? `<h4 class="t-ligne">${ecrire(T("tours"))}</h4>${liste(tours, (x, i) => T("tourN", { n: i + 1 }))}<h4 class="t-ligne">${ecrire(T("vues.kilometres"))}</h4>` : ""}${liste(kms, (x) => (x.a - x.de < 950 || x.a - x.de > 1900 ? T("deACourt", { de: nb(x.de / 1000, 1), a: nb(x.a / 1000, 1) }) : T("kmN", { n: nb(Math.round(x.a / 1000)) })))}`;
    }
    function vuePassages() {
      if (entiere() && !toute) return `<p class="t-secondaire">${ecrire(T("passages.choisir"))}</p>${UI.bouton({ libelle: T("passages.toute"), genre: "second", petit: true, attrs: { "data-ct-toute": true } })}`;
      if (!passagesDe) return `<p class="t-secondaire" role="status">${ecrire(T("passages.cherche"))}</p>`;
      if (passagesDe.absent) return `<p class="t-secondaire">${ecrire(T("passages.absent"))}</p>`;
      if (passagesDe.panne) return `<p class="t-secondaire" role="alert">${ecrire(T(navigator.onLine === false ? "passages.horsLigne" : "passages.panne"))}</p>${UI.bouton({ libelle: T("passages.encore"), genre: "second", petit: true, attrs: { "data-ct-encore": true } })}`;
      const tous = passagesDe.liste, la = tous.find((p) => p.moi), autres = tous.filter((p) => !p.moi);
      if (!autres.length && passagesDe.fini) return `<p class="t-secondaire">${ecrire(T("passages.aucun"))}</p>`;
      const jour = (t) => new Date(t).toLocaleDateString("fr-FR", { day: "numeric", month: "long", ...(new Date(t).getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }) });
      const doublons = new Set(tous.map((p) => jour(p.quand)).filter((j, i, l) => l.indexOf(j) !== i)), date = (p) => (doublons.has(jour(p.quand)) ? T("passages.jourHeure", { jour: jour(p.quand), heure: F().time(new Date(p.quand)) }) : jour(p.quand));
      const vite = Math.min(...tous.map((p) => p.dureeS)), choisi = face && tous.includes(face) ? face : null;
      const reponse = la && autres.length ? (la.dureeS <= vite + .5 ? T("passages.plusVite") : T("passages.moinsVite", { ecart: horloge(la.dureeS - vite) })) : "";
      return `${reponse ? `<p class="t-texte" data-ct-reponse>${ecrire(reponse)}</p>` : ""}${tous.length > 2 ? `<figure class="ct-figure">${pointsParDate(tous, la)}<figcaption class="t-secondaire">${ecrire(T("passages.points"))}</figcaption></figure>` : ""}
        <ul class="ct-rangs">${tous.map((p, i) => `<li>${p.moi ? `<div class="ct-ligne ici" data-ct-moi><span class="c"><span class="t-ligne">${ecrire(date(p))}</span><span class="t-secondaire">${ecrire(T("passages.ceJour"))}</span></span><span class="n">${ecrire(horloge(p.dureeS))}</span></div>` : `<button type="button" class="ct-ligne" data-ct-face="${i}" aria-pressed="${p === choisi}"><span class="c"><span class="t-ligne">${ecrire(date(p))}</span>${la ? `<span class="t-secondaire">${ecrire(ecart(p.dureeS - la.dureeS))}</span>` : ""}</span><span class="n">${ecrire(horloge(p.dureeS))}</span></button>`}</li>`).join("")}</ul>
        ${passagesDe.fini ? "" : `<p class="t-secondaire" role="status">${ecrire(T("passages.lecture"))}</p>`}
        ${choisi && la ? comparaison(la, choisi, date(choisi)) : ""}
        ${passagesDe.reste && !o.abonne ? `<a class="bt c" href="/profile#titan-plus" data-ct-plus><span>${ecrire(T("passages.tous"))}</span><span class="repere-plus">${ecrire(T("passages.titanPlus"))}</span></a>` : ""}`;
    }
    function comparaison(la, autre, date) {
      const e = C.ecarts(la, autre), fin = e.at(-1).s, pire = e.reduce((k, x) => (Math.abs(x.s) > Math.abs(k.s) ? x : k), e[0]);
      const phrase = Math.abs(fin) < 1 && Math.abs(pire.s) < 3 ? T("passages.memeRythme") : T(fin >= 0 ? "passages.devant" : "passages.derriere", { date, ecart: horloge(Math.abs(fin)) });
      return `<figure class="ct-figure" data-ct-compare>${courbeEcart(e, phrase)}<figcaption><p class="t-texte">${ecrire(phrase)}</p>${Math.abs(pire.s) >= 3 && Math.abs(pire.s - fin) >= 3 ? `<p class="t-secondaire">${ecrire(T("passages.auPlus", { ecart: horloge(Math.abs(pire.s)), km: nb((de + pire.m) / 1000, 1) }))}</p>` : ""}<p class="t-secondaire">${ecrire(T("passages.terrain"))}</p></figcaption></figure>`;
    }
    function lister() {
      const n = $("[data-ct-liste]"), foyer = n.contains(document.activeElement) ? [...document.activeElement.attributes].find((x) => x.name.startsWith("data-ct-")) : null;
      n.innerHTML = vue === "portions" ? vuePortions() : vue === "kilometres" ? vueKilometres() : vuePassages();
      n.setAttribute("aria-label", T(`vues.${vue}`));
      if (foyer) n.querySelector(`[${foyer.name}="${CSS.escape(foyer.value)}"]`)?.focus({ preventScroll: true });
    }
    /** Une portion choisie depuis la liste ou les poignées : la liste dit laquelle, sans se redessiner. */
    function marquer() {
      if (vue === "passages") return lister();
      if (vue === "portions" && (suivies || []).length) return lister();
      for (const b of $("[data-ct-liste]").querySelectorAll("[data-ct-va]")) b.setAttribute("aria-pressed", String(actif(rangs[Number(b.dataset.ctVa)])));
    }

    /* -- Les passages -- */
    /** Les sorties qui passent aux deux bouts de la portion, de la plus récente à la plus ancienne. Sans TITAN+, on s'arrête aux deux derniers. */
    async function chercher() {
      if (entiere() && !toute) return lister();
      const mien = ++tour, encore = () => vivant() && mien === tour, l = C.ligne(s, de, a), bout = (p) => [Math.round(p.lat * 1e5), Math.round(p.lon * 1e5)];
      passagesDe = null; face = null; lister();
      const moi = C.passages(l, s).map((p) => ({ ...p, moi: true, quand: (o.quand || s.t0) }));
      const reference = moi.sort((x, y) => Math.abs(x.de - de) - Math.abs(y.de - de))[0];
      const etat = { liste: reference ? [reference] : [], fini: false, reste: false, panne: false };
      try {
        const [d1, d2] = [bout(l[0]), bout(l.at(-1))], proches = await A.rpc("titan_routes_near_v1", { p_from_lat: d1[0], p_from_lon: d1[1], p_to_lat: d2[0], p_to_lon: d2[1] });
        if (!encore()) return;
        const famille = SP().familyOf(o.sport), memes = (proches || []).filter((x) => String(x.id) !== String(o.id) && (x.sport === o.sport || (SP().familyOf(x.sport) === famille && SP().paceMode(x.sport) === SP().paceMode(o.sport)))).sort((x, y) => Date.parse(y.startedAt) - Date.parse(x.startedAt)).slice(0, LECTURES_MAX);
        passagesDe = etat; lister();
        for (const x of memes) {
          if (!o.abonne && etat.liste.length >= GRATUITS && Date.parse(x.startedAt) < etat.liste[GRATUITS - 1].quand) { etat.reste = true; break; }
          if (!cache.has(x.id)) { const doc = await A.trace(x.id); cache.set(x.id, doc ? lire(doc) : null); }
          if (!encore()) return;
          const autre = cache.get(x.id), trouves = autre ? C.passages(l, autre) : [];
          if (!trouves.length) continue;
          // Une sortie qui passe plusieurs fois compte pour sa plus rapide.
          const p = trouves.sort((u, w) => u.dureeS - w.dureeS)[0];
          etat.liste = [...etat.liste, { ...p, moi: false, id: x.id, quand: autre.points[0].t + (C.au(autre, p.de).t - autre.points[0].t) }].sort((u, w) => w.quand - u.quand);
          if (!face) face = etat.liste.find((q) => !q.moi);
          lister();
        }
        etat.fini = true; lister();
        annoncer(etat.liste.length > 1 ? T("passages.trouves", { n: etat.liste.length }) : T("passages.aucun"));
      } catch (e) { if (encore()) { passagesDe = { panne: true, absent: e?.missing === true }; lister(); } }
    }
    let toute = false;

    /* -- Les portions suivies -- */
    async function lireSuivies() {
      if (!A.rpc || !s.timed) return;
      try {
        const liste = await A.rpc("titan_stretches_v1", {});
        if (!vivant()) return;
        suivies = (liste || []).map((q) => { const l = (q.line || []).map(([lat, lon]) => ({ lat: lat / 1e5, lon: lon / 1e5 })), p = C.passages(l, s)[0]; return { id: q.id, name: q.name, ici: p ? { de: p.de, a: p.a } : null }; });
        portion();
        if (vue === "portions") lister();
      } catch { suivies = null; /* le serveur ne connaît pas encore les portions suivies : le bouton ne s'affiche pas */ }
    }
    function suivre() {
      const l = C.ligne(s, de, a), propose = nomme || ditKm(de, a), forme = document.createElement("form");
      forme.noValidate = true; forme.className = "ct-forme";
      forme.innerHTML = `${UI.champ({ id: "ct-nom", libelle: T("nomPortion"), valeur: propose, taille: "texte", clavier: "text", attrs: { maxlength: 60, name: "nom" } })}<p class="t-secondaire">${ecrire(T("suivrePhrase"))}</p><p class="t-texte" role="alert" data-refus></p>${UI.bouton({ libelle: T("suivreOui"), envoi: true })}`;
      const d = UI.feuille({ titre: T("suivre"), contenu: forme }), b = forme.querySelector("button"), id = crypto.randomUUID();
      forme.addEventListener("submit", async (e) => {
        e.preventDefault();
        const nom = /** @type {any} */ (forme.elements).nom.value.trim(), refus = forme.querySelector("[data-refus]");
        if (b.disabled) return;
        if (!nom) { refus.textContent = T("refus.BAD_NAME"); return; }
        b.disabled = true; refus.textContent = "";
        try {
          const rep = await A.rpc("titan_stretch_save_v1", { p_client_id: id, p_name: nom, p_sport: o.sport, p_line: l.map((p) => [Math.round(p.lat * 1e5), Math.round(p.lon * 1e5)]) });
          if (!vivant()) return;
          suivies = [...(suivies || []), { id: rep.id, name: nom, ici: { de, a } }]; nomme = nom;
          d.close(); portion(); lister(); UI.message({ texte: T("suivie") });
        } catch (err) { b.disabled = false; const c = ["STRETCH_LIMIT", "BAD_NAME", "BAD_LINE"].find((x) => String(err?.message).includes(x)); refus.textContent = T(`refus.${c || "panne"}`); }
      });
    }
    async function oublier() {
      const q = (suivies || []).find((x) => x.ici && actif(x.ici));
      if (!q || !await UI.demander({ titre: T("oublierTitre"), phrase: T("oublierPhrase", { nom: q.name }), oui: T("nePlusSuivre"), danger: true }) || !vivant()) return;
      try { await A.rpc("titan_stretch_delete_v1", { p_id: q.id }); if (!vivant()) return; suivies = suivies.filter((x) => x !== q); nomme = ""; portion(); lister(); } catch { UI.message({ texte: T("refus.panne") }); }
    }

    /* -- Les calques -- */
    function reperes() {
      plan.reperes([...bouts(s), ...(montrer.reperes ? [...bornes.map((b) => ({ lat: b.lat, lon: b.lon, genre: "borne", texte: String(b.km) })), ...pauses.filter((p) => p.dureeS >= 30).slice(0, 20).map((p) => ({ lat: p.lat, lon: p.lon, genre: "pause", texte: F().duration(p.dureeS / 60) }))] : [])]);
    }
    async function prevoir(id) {
      montrer.prevu = id;
      if (!id) return plan.prevu(null);
      const segs = await A.itineraire(id).catch(() => null);
      if (!vivant() || montrer.prevu !== id) return;
      if (!segs) { montrer.prevu = ""; return UI.message({ texte: T("prevuPanne") }); }
      const loin = C.horsPrevu(segs, s);
      plan.prevu(segs, loin.flatMap((x) => decoupe(x.de, x.a)));
      const m = loin.reduce((n, x) => n + x.a - x.de, 0);
      annoncer(m ? T("prevuEcart", { distance: dist(m) }) : T("prevuSuivi"));
      UI.message({ texte: m ? T("prevuEcart", { distance: dist(m) }) : T("prevuSuivi") });
    }
    async function calques() {
      const corps = document.createElement("div");
      const dessiner = () => { corps.innerHTML = `${plan.avecFond() ? UI.interrupteur({ libelle: T("reliefCourbes"), coche: montrer.relief, attrs: { "data-ct-relief": true } }) : `<p class="t-secondaire">${ecrire(T("sansFond"))}</p>`}${UI.interrupteur({ libelle: T(pauses.length ? "bornesPauses" : "bornes"), coche: montrer.reperes, attrs: { "data-ct-reperes": true } })}
        ${prevus?.length ? `<h3 class="t-ligne">${ecrire(T("prevu"))}</h3>${UI.choix({ nom: T("prevu"), liste: true, actif: montrer.prevu, options: [{ id: "", libelle: T("prevuAucun") }, ...prevus.map((p) => ({ id: p.id, libelle: p.nom, note: dist(p.distanceM) }))], attrs: { "data-ct-prevu": true } })}` : ""}`; };
      dessiner();
      const d = UI.feuille({ titre: T("calques"), contenu: corps });
      corps.addEventListener("change", (e) => { const n = /** @type {HTMLInputElement} */ (e.target); if (n.matches("[data-ct-relief]")) plan.relief(montrer.relief = n.checked); if (n.matches("[data-ct-reperes]")) { montrer.reperes = n.checked; reperes(); } });
      corps.addEventListener("titan:choix", (e) => { d.close(); void prevoir(/** @type {any} */ (e).detail.choix); });
      if (!prevus && A.itineraires) { prevus = await A.itineraires().catch(() => []); if (vivant() && d.open && prevus.length) dessiner(); }
    }

    /* -- Plein écran : la même carte et le même profil, déplacés dans une fenêtre -- */
    function ouvrirPlein() {
      const d = document.createElement("dialog"), place = document.createComment("");
      d.className = "titan ct ct-ecran"; d.dataset.space = "progres"; d.setAttribute("aria-label", T("plein"));
      gauche.before(place); d.append(gauche); document.body.append(d);
      const b = d.querySelector("[data-ct-plein]"), icone = b.innerHTML, nom = b.getAttribute("aria-label");
      b.innerHTML = UI.icone("reduire"); b.setAttribute("aria-label", T("sortir"));
      plein.d = d;
      d.addEventListener("click", geste); d.addEventListener("titan:choix", surMesure);
      d.addEventListener("close", () => { b.innerHTML = icone; b.setAttribute("aria-label", nom); if (place.isConnected) place.replaceWith(gauche); d.remove(); plein.d = null; plan.gesteLibre(false); if (!fini) { dessinerProfil(); b.focus({ preventScroll: true }); } }, { once: true });
      d.showModal(); UI.suivreRetour(d); plan.gesteLibre(true); dessinerProfil(); b.focus();
    }

    /* -- Les gestes -- */
    const surMesure = (e) => { if (!e.target.matches?.("[data-ct-mesure]")) return; mesure = derniere = e.detail.choix; peindre(); chiffres(); };
    function geste(e) {
      const b = e.target instanceof Element ? e.target.closest("button") : null;
      if (!b) return;
      const d = b.dataset;
      if ("ctCalques" in d) void calques();
      else if ("ctPlein" in d) { if (plein.d) plein.d.close(); else ouvrirPlein(); }
      else if ("ctVa" in d) { const x = rangs[Number(d.ctVa)]; if (actif(x)) { nomme = ""; choisir(0, s.total, { cadrer: true }); } else choisir(x.de, x.a, { cadrer: true, titre: x.titre || b.querySelector(".k, .t-ligne")?.textContent || "" }); ici = de; bouger(); }
      else if ("ctTout" in d) { toute = false; choisir(0, s.total, { cadrer: true }); $("[data-ct-portion] h3")?.scrollIntoView({ block: "nearest" }); }
      else if ("ctToute" in d) { toute = true; void chercher(); }
      else if ("ctEncore" in d) void chercher();
      else if ("ctFace" in d) { face = passagesDe.liste[Number(d.ctFace)]; lister(); }
      else if ("ctSuivre" in d) suivre();
      else if ("ctOublier" in d) void oublier();
    }
    hote.addEventListener("click", geste);
    hote.addEventListener("titan:choix", surMesure);
    hote.addEventListener("titan:vue", (e) => { vue = /** @type {any} */ (e).detail.vue; lister(); if (vue === "passages" && !passagesDe) void chercher(); });

    /** Les trois curseurs : le doigt, la souris et le clavier font la même chose. */
    const metres = (x) => { const q = zone.getBoundingClientRect(); return Math.max(0, Math.min(1, (x - q.left) / (q.width || 1))) * s.total; };
    function regler(quoi, m) {
      const v = Math.max(0, Math.min(s.total, m));
      if (quoi === "ici") { ici = v; return bouger(); }
      if (quoi === "de") de = Math.min(v, a - Math.min(20, s.total)); else a = Math.max(v, de + Math.min(20, s.total));
      ici = quoi === "de" ? de : a; nomme = ""; toute = false; bouger(); surlignerBientot();
    }
    let attente = 0;
    const surlignerBientot = () => { if (attente) return; attente = requestAnimationFrame(() => { attente = 0; if (!fini) { surligner(); portion(); } }); };
    let tient = "";
    zone.addEventListener("pointerdown", (e) => {
      if (e.button) return;
      const n = e.target.closest("[data-ct-glisse]"), bas = e.clientY > zone.getBoundingClientRect().bottom - 44;
      // Sur la réglette, toucher à côté d'une poignée prend la plus proche.
      tient = n && n.dataset.ctGlisse !== "ici" ? n.dataset.ctGlisse : bas ? (Math.abs(metres(e.clientX) - de) <= Math.abs(metres(e.clientX) - a) ? "de" : "a") : "ici";
      zone.setPointerCapture(e.pointerId); $(`[data-ct-glisse="${tient}"]`).focus({ preventScroll: true });
      zone.classList.add("tient");
      if (!n || tient === "ici") regler(tient, metres(e.clientX));
      if (e.pointerType === "mouse") e.preventDefault();
    });
    zone.addEventListener("pointermove", (e) => { if (tient) regler(tient, metres(e.clientX)); });
    const lacher = () => { if (!tient) return; const q = tient; tient = ""; zone.classList.remove("tient"); if (q !== "ici") choisir(de, a); };
    zone.addEventListener("pointerup", lacher); zone.addEventListener("pointercancel", lacher); zone.addEventListener("lostpointercapture", lacher);
    zone.addEventListener("keydown", (e) => {
      const quoi = e.target.dataset?.ctGlisse;
      if (!quoi) return;
      const pas = Math.max(10, s.total / 200), v = { ici, de, a }[quoi], vers = { ArrowRight: v + pas, ArrowUp: v + pas, ArrowLeft: v - pas, ArrowDown: v - pas, PageUp: v + 1000, PageDown: v - 1000, Home: quoi === "a" ? de : 0, End: quoi === "de" ? a : s.total }[e.key];
      if (vers === undefined || e.altKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault(); regler(quoi, vers);
      if (quoi !== "ici") choisir(de, a);
    });

    const regard = new ResizeObserver(() => { if (!fini && Math.abs(zone.clientWidth - large) > 1) dessinerProfil(); });
    regard.observe(zone);
    peindre(); reperes(); chiffres(); portion(); lister(); bouger();
    // Hors réseau, sans hébergeur ou sans WebGL : le tracé se lit et se touche pareil, et une phrase dit ce qui manque.
    void plan.fond().then((la) => { const n = $("[data-ct-sans-fond]"); if (!la && n && vivant()) n.textContent = T("sansFond"); });
    void lireSuivies();
    return { suite: s, plan, detruire() { if (fini) return; fini = true; plein.d?.close(); regard.disconnect(); cancelAnimationFrame(trame); cancelAnimationFrame(attente); plan.detruire(); } };
  }
  /** Le curseur s'ouvre sur le point le plus haut, ou au milieu quand l'altitude manque. */
  function haut(s) {
    let mieux = null;
    for (const p of s.points) if (p.ele !== null && (!mieux || p.ele > mieux.ele)) mieux = p;
    return mieux ? mieux.m : s.total / 2;
  }

  /** @type {any} */ (root).TitanCarteTrace = { apercu, album, monter, profil, rythme };
})(window);
