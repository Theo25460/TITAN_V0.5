/* TITAN · Le Profil raconté par ses séances (F39) : la carte de ses sorties en couverture, puis une case par séance. Une sortie montre sa
   carte ; les autres, leur sport et leur mesure sur la couleur du sport. Tout est privé : seule la personne voit son Profil, et la Carte publique
   ne montre ni tracé ni séance.
   LA CARTE COÛTE CHER : une seule s'ouvre, après l'écran, le temps de photographier la couverture et les cases qui n'ont pas encore la leur. Les
   photos restent sur l'appareil (js/app/publication.js) et s'effacent avec le compte. Sans réseau ni carte : le dessin et les mesures. */
(function (root) {
  "use strict";
  const UI = root.TitanUI, { esc, ecrire, texte } = UI;
  const T = (cle, v) => texte(`profil.${cle}`, v);
  const CASES = 12, COUVERTURE = "couverture", NEUVES = 3, LOIN_M = 40000;
  const F = () => root.TitanFormat, SP = () => root.TitanSports, K = () => root.TitanFiche, Y = () => root.TitanPublication, I = () => root.TitanImage;

  /** Les dernières séances, la plus récente d'abord. */
  const dernieres = (logs) => root.TitanProgress.activeLogs(logs).slice().sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).slice(0, CASES);
  /** Les photos déjà lues, par compte : adresse de l'image, ou « rien » quand la sortie n'a pas de carte à montrer. */
  let compte = "", photos = new Map(), enCours = false, essayees = "";
  function vider() { for (const u of photos.values()) if (u) URL.revokeObjectURL(u); photos = new Map(); compte = ""; essayees = ""; }

  /* ---------- Ce qui se voit ---------- */
  function couverture(logs) {
    const url = photos.get(COUVERTURE), attend = url === undefined && dernieres(logs).some((l) => Y()?.aCarte(l));
    if (url) return `<div class="pf-couv" data-couverture="carte"><img src="${esc(url)}" alt="${esc(T("couverture"))}"><a class="im-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">${esc(texte("image.credit"))}</a></div>`;
    if (attend || !I()) return `<div class="pf-couv" data-couverture="attente"></div>`;
    const L = root.matchMedia("(min-width: 700px)").matches ? 1200 : 390, r = I().depart({ L, H: L === 1200 ? 280 : 200 });
    return `<div class="pf-couv" data-couverture="dessin" aria-hidden="true"><svg viewBox="0 0 ${r.L} ${r.H}" preserveAspectRatio="xMidYMid slice" focusable="false" stroke-linecap="round" stroke-linejoin="round">${r.formes.map(Y().forme).join("")}</svg></div>`;
  }
  function tuile(log) {
    const id = K().idOf(log), m = K().mesure(log), url = photos.get(id), jour = F().relativeDay(root.TitanTraining.at(log));
    const nom = [K().nommer(log), m.valeur, m.duree, jour].filter(Boolean).join(", ");
    const lien = (genre, corps, plus = "") => `<li><a href="${esc(K().adresse(id))}" data-tuile="${genre}" aria-label="${esc(nom)}"${plus}>${corps}</a></li>`;
    if (url) return lien("carte", `<img src="${esc(url)}" alt="" decoding="async"><span class="v">${ecrire(m.valeur)}</span>`);
    if (url === undefined && Y().aCarte(log)) return lien("attente", `<span class="v">${ecrire(m.valeur)}</span>`);
    return lien("mesure", `${UI.icone(SP().iconOf(log.sport))}<span class="g">${ecrire(m.valeur)}</span><span class="t-secondaire">${ecrire(m.duree || m.sous)}</span>`, ` data-famille="${esc(SP().familyOf(log.sport) || "")}"`);
  }
  const html = (logs) => { const l = dernieres(logs); return l.length ? `<section class="pf-tuiles" aria-labelledby="pf-seances"><h2 class="hors-ecran" id="pf-seances">${ecrire(T("dernieres"))}</h2><ul>${l.map(tuile).join("")}</ul></section>` : ""; };

  /* ---------- Les photos ---------- */
  const distance = (a, b) => Math.hypot((a.lat - b.lat) * 111195, (a.lon - b.lon) * 111195 * Math.cos(a.lat * Math.PI / 180));
  /** La couverture montre un seul coin du monde : celui de la dernière sortie. Une course à l'étranger ne rend pas la carte illisible. */
  const duMemeCoin = (docs) => docs.filter((d) => distance(d.debut, docs[0].debut) < LOIN_M);
  /** Rend les photos qui manquent, puis le dit. @param {{ logs: any[], el: HTMLElement, encore: () => boolean, dire: () => void }} o */
  async function preparer({ logs, el, encore, dire }) {
    const qui = String(root.state?.user?.id || ""), S = Y().photos;
    if (compte !== qui) { vider(); compte = qui; }
    const sorties = dernieres(logs).filter((l) => Y().aCarte(l)), ids = sorties.map((l) => K().idOf(l)), cle = `${ids.join()}${navigator.onLine}${S.mode(el)}`;
    if (enCours || essayees === cle || !sorties.length) return;
    enCours = true; essayees = cle;
    const la = () => compte === qui && encore(), adresse = (id) => S.adresse(qui, id, S.mode(el), "tuile");
    const poser = (id, blob) => { const u = photos.get(id); if (u) URL.revokeObjectURL(u); photos.set(id, blob ? URL.createObjectURL(blob) : ""); };
    try {
      const vieille = await S.lire(adresse(COUVERTURE)), manquent = [];
      if (vieille) poser(COUVERTURE, vieille.blob);
      for (const id of ids) { const p = await S.lire(adresse(id)); if (p) poser(id, p.blob); else manquent.push(id); }
      if (!la()) return;
      dire();
      const refaire = !vieille || ids.filter((id) => !vieille.bouts.includes(id)).length >= NEUVES;
      const rien = () => { for (const id of manquent) if (!photos.has(id)) photos.set(id, ""); if (!photos.has(COUVERTURE)) photos.set(COUVERTURE, ""); };
      if (!manquent.length && !refaire) return;
      if (navigator.onLine === false) { rien(); return dire(); }
      await Y().calme();
      const R = await Y().parcours(), docs = [];
      for (const l of sorties) {
        const id = K().idOf(l);
        if (!la()) return;
        if (!refaire && !manquent.includes(id)) continue;
        const t = await R.trace(l);
        if (t?.doc && t.segs[0]?.[0]) docs.push({ id, doc: t.doc, debut: t.segs[0][0] });
        else if (!photos.has(id)) photos.set(id, "");
      }
      if (!la()) return;
      if (docs.length) {
        const boite = el.getBoundingClientRect(), coin = duMemeCoin(docs).map((d) => d.id);
        await R.album({
          docs, encore: la,
          grand: refaire ? { ids: coin, l: Math.round(boite.width), h: Math.round(boite.height), faite: async (blob) => { poser(COUVERTURE, blob); dire(); await S.garder(adresse(COUVERTURE), { blob, bouts: ids }); } } : null,
          petites: { ids: docs.map((d) => d.id).filter((id) => manquent.includes(id)), cote: 240, faite: async (id, blob) => { poser(id, blob); dire(); await S.garder(adresse(id), { blob, bouts: [] }); } },
        });
      }
      if (la()) { rien(); dire(); }
    } catch { if (la()) { for (const id of [...ids, COUVERTURE]) if (!photos.has(id)) photos.set(id, ""); dire(); } }
    finally { enCours = false; }
  }
  root.addEventListener("titan:account-changing", vider);
  root.TitanProfilSeances = { html, couverture, preparer, CASES };
})(window);
