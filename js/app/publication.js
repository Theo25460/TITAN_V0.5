/* TITAN · Une séance racontée (mission F39) : qui, quand, quoi, trois mesures, puis son image. Une sortie montre sa carte ; les autres séances,
   le dessin de leurs mesures (js/core/image-seance.js). L'Accueil et la Communauté s'en servent.
   LA CARTE COÛTE CHER (415 Ko) : elle ne se charge qu'une fois par sortie, après l'écran, puis sa photo reste sur cet appareil. La photo
   appartient au compte ouvert ; un autre compte, ou une déconnexion, l'efface. Sans réseau, la photo, ou le dessin des mesures. */
(function (root) {
  "use strict";
  const UI = root.TitanUI, { esc, ecrire, texte } = UI;
  const T = (cle, v) => texte(`image.${cle}`, v);
  const F = () => root.TitanFormat, SP = () => root.TitanSports, K = () => root.TitanFiche, I = () => root.TitanImage;
  const TONS = { trace: "--cyan" };
  const ton = (t) => `var(${TONS[t] || `--${t}`})`;
  const majuscule = (s) => s.charAt(0).toLocaleUpperCase("fr-FR") + s.slice(1);
  /** La boîte du dessin : plus haute au téléphone, plus large sur un ordinateur. */
  const BOITE = { petit: { L: 390, H: 200 }, large: { L: 720, H: 300 }, fil: { L: 720, H: 220 }, filPetit: { L: 390, H: 160 } };

  const forme = (f) => `<path d="${f.d}" style="fill:${f.plein ? ton(f.plein) : "none"}${f.trait ? `;stroke:${ton(f.trait)};stroke-width:${f.large}` : ""}${f.opacite ? `;${f.plein ? "fill-" : ""}opacity:${f.opacite}` : ""}"${f.tirets ? ` stroke-dasharray="${f.tirets.join(" ")}"` : ""}/>`;
  const svg = (r, dit) => `<svg viewBox="0 0 ${r.L} ${r.H}" role="img" aria-label="${esc(dit)}" focusable="false" stroke-linecap="round" stroke-linejoin="round">${r.formes.map(forme).join("")}</svg>`;
  /** Ce que vaut le dessin, en quelques mots. */
  function legende(r) {
    if (r.genre === "bassin") return T("bassin", { n: r.compte, m: r.unite });
    if (r.genre === "voies") return T(r.compte ? "voies" : "essais", { n: r.compte });
    return r.genre === "cadran" ? T("cadran", { n: r.compte }) : T(r.genre);
  }
  const poids = (e) => (e.kg ? `${F().number(e.kg, 2)} kg` : e.reps ? texte("image.reps", { n: e.reps }) : `${e.secondes} s`);
  /** Musculation : le nom, la charge, les séries. C'est du texte : il grandit avec les réglages de la personne. */
  const seriesHtml = (r) => `<ul class="im-series">${r.lignes.map((e) => `<li class="im-l"><span class="n">${ecrire(e.nom)}</span><span class="v">${ecrire(poids(e))}</span><span class="hors-ecran">, ${esc(texte("progres.series", { n: e.blocs.length }))}</span><span class="b" aria-hidden="true" style="--part:${Math.round(e.part * 100)}%">${e.blocs.map((b) => `<i style="flex:${Math.round(b * 1000)}"></i>`).join("")}</span></li>`).join("")}</ul>${r.reste ? `<p class="im-dit">${ecrire(T("reste", { n: r.reste }))}</p>` : ""}`;

  const kmDe = (log, points = null) => K()?.kilometres?.(log, points)?.map((x) => ({ v: x.vitesse })) || [];
  /** Le dessin d'une séance, ou rien quand elle n'a aucune mesure. @param {any} log @param {{ large?: boolean, points?: any, boite?: string, H?: number }} [o] */
  function imageHtml(log, { large = false, points = null, boite = large ? "large" : "petit", H = BOITE[boite].H } = {}) {
    const minutes = root.TitanProgress?.minutesOf?.(log)?.minutes || 0, km = kmDe(log, points);
    const r = I()?.dessin(log, { ...BOITE[boite], H, minutes, km, max: large ? 5 : 4 });
    if (!r) return "";
    if (r.genre === "series") return `<div class="im" data-image="series" style="background:${ton(r.fond)}">${seriesHtml(r)}</div>`;
    const dit = legende(r), montre = r.genre === "bassin";
    return `<div class="im" data-image="${r.genre}" style="background:${ton(r.fond)};aspect-ratio:${r.L}/${r.H}">${svg(r, dit)}${montre ? `<span class="im-dit" aria-hidden="true">${ecrire(dit)}</span>` : ""}</div>`;
  }
  /** Au-dessus des colonnes : ce qu'elles montrent, et leur meilleur kilomètre. */
  function titreHtml(log) {
    const vite = aCarte(log) || I()?.dessin(log, { ...BOITE.petit, km: kmDe(log) })?.genre !== "colonnes" ? null : K().kilometres(log).find((x) => x.rapide);
    return vite ? `<p class="im-titre"><span class="t-secondaire">${ecrire(T("colonnes"))}</span><span class="t-ligne">${ecrire(T("mieux", { v: `${vite.temps} /km` }))}</span></p>` : "";
  }
  /** Rien à montrer encore, ailleurs qu'à l'Accueil : le relief calculé, celui de l'entrée. */
  const reliefHtml = () => `<div class="im" data-image="relief" aria-hidden="true"></div>`;
  /** Le premier jour, sur l'Accueil : un bandeau de relief, bas, parce qu'il ne montre encore rien de la personne. Village ouvert, sa place revient
      à l'image du village en ruine dès que RUINE a une adresse : { petit, large, L, H }. */
  const RUINE = null;
  const departHtml = ({ large = false } = {}) => {
    if (RUINE && ouvert("screens.village")) return `<div class="im" data-image="ruine" style="aspect-ratio:${RUINE.L}/${RUINE.H}"><img src="${large ? RUINE.large : RUINE.petit}" alt="${esc(T("ruine"))}" width="${RUINE.L}" height="${RUINE.H}"></div>`;
    const r = I().depart(large ? { L: 1104, H: 300 } : { L: 390, H: 120 });
    return `<div class="im" data-image="depart" style="background:${ton(r.fond)};aspect-ratio:${r.L}/${r.H}">${svg(r, T("depart"))}</div>`;
  };

  /* ---------- La carte ---------- */
  const ouvert = (drapeau) => root.titanFlags?.enabled?.(drapeau, false) === true;
  const invite = () => String(root.state?.user?.id || "").startsWith("guest_");
  /** Cette séance a-t-elle un tracé à montrer ? Dit sans rien demander au serveur. */
  const aCarte = (log) => Boolean(log?.details?.gps || log?.details?.gpxStats) && !invite() && ouvert("screens.routes");
  const placeCarte = (log) => `<div class="im carte" data-image="carte" data-carte-de="${esc(K().idOf(log))}"></div>`;

  /* Les photos gardées. Une adresse par compte, séance, mode et forme ; quarante au plus. */
  const BOITE_PHOTOS = "titan-photos-carte-v1", MAX = 40;
  const boite = async () => { try { return root.caches ? await root.caches.open(BOITE_PHOTOS) : null; } catch { return null; } };
  const mode = (el) => { const h = /^#([0-9a-f]{6})$/i.exec(getComputedStyle(el).getPropertyValue("--fond").trim()); return h && parseInt(h[1].slice(0, 2), 16) > 127 ? "jour" : "nuit"; };
  const adressePhoto = (compte, id, clarte, forme) => `/__photo-carte/${encodeURIComponent(compte)}/${encodeURIComponent(id)}/${clarte}-${forme}`;
  const cle = (compte, id, el) => adressePhoto(compte, id, mode(el), el.clientWidth > 520 ? "large" : "petit");
  async function gardee(adresse) {
    try {
      const r = await (await boite())?.match(adresse);
      if (!r) return null;
      return { blob: await r.blob(), bouts: JSON.parse(decodeURIComponent(r.headers.get("x-bouts") || "[]")) };
    } catch { return null; }
  }
  async function garder(adresse, { blob, bouts }) {
    try {
      const b = await boite();
      if (!b) return;
      await b.put(adresse, new Response(blob, { headers: { "content-type": blob.type || "image/webp", "x-bouts": encodeURIComponent(JSON.stringify(bouts)) } }));
      const toutes = await b.keys();
      for (const r of toutes.slice(0, Math.max(0, toutes.length - MAX))) await b.delete(r);
    } catch { /* sans place, la carte se redessinera */ }
  }
  /** Ce qui n'appartient pas au compte ouvert s'efface. Sans compte, tout. */
  async function effacer(compte = "") {
    try {
      const b = await boite(), debut = compte ? `/__photo-carte/${encodeURIComponent(compte)}/` : "";
      for (const r of (await b?.keys()) || []) if (!debut || !new URL(r.url).pathname.startsWith(debut)) await b.delete(r);
    } catch { /* rien n'était gardé */ }
  }

  const script = (src) => new Promise((ok, non) => { const s = document.createElement("script"); s.src = src; s.onload = () => ok(null); s.onerror = () => { s.remove(); non(new Error("fichier")); }; document.head.append(s); });
  let itineraires = null;
  const parcours = () => (root.TitanRoutes?.apercu ? Promise.resolve(root.TitanRoutes) : (itineraires ||= script("/js/app/parcours.js?v=302.0").then(() => root.TitanRoutes, (e) => { itineraires = null; throw e; })));
  const calme = () => new Promise((ok) => (root.requestIdleCallback ? root.requestIdleCallback(ok, { timeout: 2500 }) : setTimeout(ok, 400)));

  function montrerPhoto(el, { blob, bouts }, nom) {
    const url = URL.createObjectURL(blob), img = new Image();
    img.alt = nom; img.className = "im-photo"; img.decoding = "async";
    img.onload = () => URL.revokeObjectURL(url);
    img.src = url;
    const points = bouts.map(([x, y, fin]) => `<i class="im-bout${fin ? " fin" : ""}" style="left:${(x * 100).toFixed(2)}%;top:${(y * 100).toFixed(2)}%"></i>`).join("");
    const pose = document.createElement("div");
    pose.className = "im-pose";
    pose.innerHTML = `${points}<a class="im-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">${esc(T("credit"))}</a>`;
    pose.prepend(img);
    el.replaceChildren(pose);
    el.dataset.etat = "photo";
  }
  /** Remplit la place d'une carte : la photo gardée, sinon le tracé puis la carte, sinon le dessin des mesures.
      @param {HTMLElement} el @param {any} log @param {{ compte: string, vivant: () => boolean, large?: boolean }} o */
  async function poserCarte(el, log, { compte, vivant, large = false }) {
    const id = K().idOf(log), la = () => el.isConnected && vivant(), nom = T("carte"), adresse = cle(compte, id, el);
    const sinon = () => { if (la()) el.outerHTML = imageHtml(log, { large }) || ""; };
    const photo = await gardee(adresse);
    if (!la()) return;
    if (photo) return montrerPhoto(el, photo, nom);
    if (navigator.onLine === false) return sinon();
    let plan = null;
    try {
      await calme();
      if (!la()) return;
      const R = await parcours(), t = await R.trace(log);
      if (!la()) return;
      if (!t?.doc) return sinon();
      const hote = document.createElement("div");
      el.replaceChildren(hote);
      const m = large ? 44 : 30;
      plan = await R.apercu(hote, t.doc, { sport: log.sport, nom, uni: true, marge: { top: m, right: m, bottom: m + 6, left: m } });
      // La carte est fermée : le tracé seul, sur le fond de la carte.
      if (!plan) { el.innerHTML = `<div class="im-trace">${R.dessin(t.segs, nom)}</div>`; el.dataset.etat = "trace"; return; }
      el.dataset.etat = "trace";
      if (!(await plan.fond) || !la()) { if (!la()) plan.detruire(); return; }
      const blob = await plan.plan.photo(), bouts = plan.bouts.map((b) => [...plan.plan.part(b.lat, b.lon), /fin/.test(b.genre)]);
      if (!blob || !la()) return;
      montrerPhoto(el, { blob, bouts }, nom);
      plan.detruire();
      if (vivant()) await garder(adresse, { blob, bouts });
    } catch { if (!plan) sinon(); }
  }

  /** Le début d'une longue note, coupé entre deux mots ; elle se lit en entier dans la séance. */
  const debut = (note, max = 110) => (note.length > max ? `${note.slice(0, max).replace(/\s+\S*$/, "")}…` : note);
  /** Trois mesures. En montagne, le dénivelé dit plus que l'allure. */
  const trois = (grille) => { const i = grille.findIndex((m) => /^D\+$|[Dd]énivelé/.test(m.nom)), n = Number(String(grille[i]?.valeur || "").replace(/\D/g, "")); return i > 1 && n >= 300 ? [grille[0], grille[i], grille[1]] : grille.slice(0, 3); };
  /** « Aujourd’hui, 7 h 10 », puis le jour seul : l'heure d'avant-hier se lit sur la page de la séance. */
  const jour = (log, quand, now) => { const j = majuscule(F().relativeDay(quand, now)); return new Date(quand).toDateString() === new Date(now).toDateString() ? `${j}, ${F().time(root.TitanTraining.shown?.(log) || quand)}` : j; };
  const mesuresHtml = (mesures) => `<dl class="pub-mesures">${mesures.map((m) => `<div><dd>${UI.chiffre({ valeur: m.valeur, unite: m.unite, taille: "moyen" })}</dd><dt class="t-secondaire">${ecrire(m.nom)}</dt></div>`).join("")}</dl>`;
  /** La dernière fois, avant de repartir (js/app/en-direct.js) : quand, la note, trois mesures et le dessin. Aucune carte ne se charge ici. */
  function rappelHtml(log, titre, now = new Date()) {
    const note = debut(String(log.details?.note || "").trim());
    return `<p class="t-ligne rappel-tete"><span>${ecrire(titre)}</span><span class="t-secondaire">${ecrire(jour(log, root.TitanTraining.at(log), now))}</span></p>${note ? `<p class="t-secondaire pub-note">${esc(note)}</p>` : ""}${mesuresHtml(trois(K().mesures(log).grille))}${imageHtml(log)}`;
  }
  /** Une séance sans dessin ni carte se raconte en une phrase, la sienne (js/app/accueil.js). Une note écrite suffit : jamais deux phrases. */
  const muette = (log) => !String(log.details?.note || "").trim() && !aCarte(log) && !imageHtml(log);
  /** La publication entière. qui : { nom, avatar, id }. phrase : ce que dit la séance quand rien ne la dessine. @param {any} log @param {any} o */
  function html(log, { qui, large = false, now = new Date(), niveau = 2, phrase = "" } = /** @type {any} */ ({})) {
    const id = K().idOf(log), quand = root.TitanTraining.at(log), note = debut(String(log.details?.note || "").trim()), mesures = trois(K().mesures(log).grille);
    return `<article class="pub" data-pub="${esc(id)}"><header class="pub-tete"><img class="av" src="${root.TitanCime.adresse(qui.avatar, qui.id)}" alt="" width="40" height="40" decoding="async"><p class="c"><span class="t-ligne">${ecrire(qui.nom)}</span><span class="t-secondaire">${ecrire(jour(log, quand, now))}</span></p>${UI.sport({ icone: SP().iconOf(log.sport), famille: SP().familyOf(log.sport) })}</header>
      <h${niveau} class="t-section pub-titre"><a href="${esc(K().adresse(id))}" data-open="${esc(id)}">${ecrire(root.TitanNouvelle?.titre(log) ?? SP().label(log.sport))}</a></h${niveau}>${note ? `<p class="t-secondaire pub-note">${esc(note)}</p>` : ""}
      ${mesuresHtml(mesures)}
      ${aCarte(log) ? placeCarte(log) : `${titreHtml(log)}${imageHtml(log, { large }) || phrase}`}</article>`;
  }

  /** Un partage du Fil : son titre, ses chiffres quand la phrase en dit, puis le dessin de la séance (js/core/partage.js). Le serveur ne donne
      ni exercices ni tracé : rien n'en est inventé. @param {any} m @param {{ id: string, large?: boolean }} o */
  function partage(m, { id, large = false, geste = "" }) {
    const p = root.TitanPartage.lire(m), nom = (x) => T(`mesures.${x.cle}`);
    const mesures = p.mesures.length ? `<dl class="pub-mesures">${p.mesures.map((x) => `<div><dd>${UI.chiffre({ valeur: x.valeur, unite: x.unite, taille: "moyen" })}</dd><dt class="t-secondaire">${ecrire(nom(x))}</dt></div>`).join("")}</dl>` : "";
    return `<div class="cm-dit"><h2 class="t-section" id="${esc(id)}">${ecrire(p.titre)}</h2>${p.reste ? `<p class="t-texte">${ecrire(p.reste)}</p>` : ""}</div>${mesures || geste ? `<div class="cm-bas">${mesures}${geste}</div>` : ""}${p.log ? imageHtml(p.log, { large, boite: large ? "fil" : "filPetit" }) : ""}`;
  }
  const GENRES = { record: "trophy", goal: "target", chapter: "compass", expedition: "compass", milestone: "flag", week: "flag", challenge: "flag" };
  /** Le signe d'un partage : son sport, ou ce qu'il fête. */
  const signe = (m) => (m.sport && SP()?.iconOf && !(m.kind in GENRES) ? UI.sport({ icone: SP().iconOf(m.sport), famille: SP().familyOf(m.sport) }) : m.kind in GENRES ? `<span class="cm-genre" data-genre="${esc(m.kind)}">${UI.icone(GENRES[m.kind])}</span>` : "");

  /** La barre du bas ne coupe pas une rangée en deux : l'image rend, ou prend, les quelques points qu'il faut. Au-delà d'un léger resserrement, rien ne
      bouge. @param {HTMLElement|null} im @param {Iterable<Element>} rangees @param {any} log pour refaire le dessin à sa nouvelle taille */
  function cadrer(im, rangees, log) {
    if (!im || root.scrollY > 0) return;
    im.dataset.boite ??= im.style.aspectRatio;
    im.style.aspectRatio = im.dataset.boite;
    const barre = document.querySelector(".asc-tabbar")?.getBoundingClientRect(), bas = barre?.height ? barre.top : 0, boite = im.getBoundingClientRect();
    if (!bas || boite.bottom > bas) return;
    const coupee = [...rangees].map((x) => x.getBoundingClientRect()).find((r) => r.height && r.top < bas && r.bottom > bas - 4);
    if (!coupee) return;
    const moins = coupee.bottom + 8 - bas, plus = bas - coupee.top + 1;
    const haut = moins <= boite.height * .3 ? boite.height - moins : plus <= boite.height * .16 ? boite.height + plus : 0;
    if (!haut) return;
    const neuf = im.querySelector(":scope > svg") && log ? imageHtml(log, { H: Math.round(BOITE.petit.L * haut / boite.width) }) : "";
    if (neuf) { const d = document.createElement("div"); d.innerHTML = neuf; im.replaceChildren(...d.firstElementChild.childNodes); }
    im.style.aspectRatio = `${boite.width} / ${Math.round(haut)}`;
  }

  const photos = { lire: gardee, garder, mode, adresse: adressePhoto };
  const api = { html, muette, partage, signe, imageHtml, rappelHtml, departHtml, reliefHtml, legende, aCarte, placeCarte, poserCarte, effacer, forme, photos, parcours, calme, cadrer };
  root.TitanPublication = api;
  if (typeof module !== "undefined") module.exports = api;
  if (typeof document === "undefined") return;
  root.addEventListener("titan:account-changing", () => { void effacer(); });
})(typeof window === "undefined" ? globalThis : window);
