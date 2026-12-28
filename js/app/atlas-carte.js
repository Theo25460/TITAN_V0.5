/* TITAN · La carte d'une région de l'Atlas (mission N5) : la nuit, les pièces en couleurs, les chemins, les lieux, le porte-atlas.
   La carte se tire, se pince et se rapproche ; chaque lieu est un bouton, posé au-dessus de l'image pour rester net à toute distance.
   Aucune règle ici : ce qui se montre vient de js/core/atlas-partie.js. */
(function (root) {
  "use strict";
  const { esc } = root.TitanUI;
  const P = () => root.TitanAtlasPartie;
  const T = (cle, v) => root.TitanUI.texte(`atlas.${cle}`, v);
  const PRES = 2.2, OUVERTURE = 1.05, MARGE = 48, DOSSIER = "/assets/atlas/";
  const calme = () => root.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /** Le porte-atlas, de dos dans sa cape : un fond, la cape teinte, puis l'ombre du tissu. famille : « pion » sur la carte, « perso » en grand,
      où son compagnon s'assoit à côté de lui. */
  function porteur(perso, pack, famille, compagnon = "") {
    const base = `${DOSSIER}${famille}/${perso.aide}`, cape = pack.capes[perso.cape];
    return `<span class="at-porteur" data-famille="${famille}"${cape.motif ? ` data-motif="${cape.motif}"` : ""} style="--cape:${cape.couleur};--forme:url('${base}-cape.webp')"><img src="${base}-fond.webp" alt="" decoding="async"><i></i><img src="${base}-ombre.webp" alt="" decoding="async">${compagnon ? `<img data-compagnon="${compagnon}" src="${DOSSIER}${famille}/${compagnon}.webp" alt="" decoding="async">` : ""}</span>`;
  }

  /** hote : l'élément à remplir. surLieu(lieu) : un lieu touché. cadre() : { haut, bas, gauche } déjà pris par le titre et la feuille, en pixels. */
  function creer(hote, { pack, surLieu, cadre }) {
    const [L, H] = pack.carte.taille;
    hote.innerHTML = `<div class="at-plan" style="width:${L}px;height:${H}px"><img class="at-nuit" src="${DOSSIER}carte/nuit.webp" alt="" width="${L}" height="${H}" decoding="async"><div class="at-pieces"></div><div class="at-lueurs"></div>
      <svg class="at-chemins" viewBox="0 0 ${L} ${H}" aria-hidden="true"></svg></div><div class="at-pion"></div><ol class="at-lieux"></ol>`;
    const plan = hote.querySelector(".at-plan"), zone = hote.querySelector(".at-pieces"), lueurs = hote.querySelector(".at-lueurs"), svg = hote.querySelector(".at-chemins"), lieux = hote.querySelector(".at-lieux"), pion = hote.querySelector(".at-pion");
    const cam = { x: 0, y: 0, z: 1 };
    let raf = 0, place = [0, 0], marche = false, poses = [], premier = true;

    /* ---------- La caméra ---------- */
    const large = () => hote.clientWidth, haut = () => hote.clientHeight;
    const mini = () => Math.max(large() / L, haut() / H);
    const borne = (v, min, max) => Math.min(max, Math.max(min, v));
    function placer() {
      const m = cadre();
      cam.z = borne(cam.z, mini(), Math.max(PRES, mini()));
      cam.x = borne(cam.x, large() - L * cam.z, 0);
      // La feuille du bas couvre la carte : on peut remonter la vallée d'autant pour voir ce qu'elle cache.
      cam.y = borne(cam.y, haut() - m.bas - H * cam.z, 0);
      plan.style.transform = `translate3d(${cam.x}px,${cam.y}px,0) scale(${cam.z})`;
      svg.style.setProperty("--z", String(cam.z));
      for (const p of poses) {
        const y = cam.y + p.xy[1] * cam.z;
        p.el.style.transform = `translate(${cam.x + p.xy[0] * cam.z}px,${y}px)`;
        p.el.style.opacity = String(borne((y - m.haut) / 24, 0, 1)); // un lieu qui glisse sous le titre s'efface en entier, avant que son nom soit coupé
      }
      const k = borne(cam.z, 0.8, 1.4);
      pion.style.transform = `translate(${cam.x + place[0] * cam.z}px,${cam.y + place[1] * cam.z}px) scale(${k})`;
    }
    /** Le milieu de la carte restée visible. */
    function milieu() { const m = cadre(); return [m.gauche + (large() - m.gauche) / 2, m.haut + (haut() - m.haut - m.bas) / 2]; }
    function voler([x, y], z = cam.z, ms = 600) {
      cancelAnimationFrame(raf);
      const [cx, cy] = milieu(), a = { ...cam }, but = borne(z, mini(), Math.max(PRES, mini())), duree = calme() ? 0 : ms, debut = performance.now();
      return new Promise((ok) => {
        const pas = (t) => {
          const k = duree ? borne((t - debut) / duree, 0, 1) : 1, e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
          cam.z = a.z + (but - a.z) * e;
          cam.x = a.x + (cx - x * but - a.x) * e;
          cam.y = a.y + (cy - y * but - a.y) * e;
          placer();
          if (k < 1) raf = requestAnimationFrame(pas); else ok();
        };
        if (duree) raf = requestAnimationFrame(pas); else pas(debut);
      });
    }
    function rapprocher(k, x = milieu()[0], y = milieu()[1]) {
      const z = borne(cam.z * k, mini(), Math.max(PRES, mini())), q = z / cam.z;
      cam.x = x - (x - cam.x) * q; cam.y = y - (y - cam.y) * q; cam.z = z;
      placer();
    }
    const doigts = new Map();
    let ecart = 0, bouge = 0;
    const ou = (e) => { const r = hote.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    hote.addEventListener("pointerdown", (e) => {
      if (e.button) return;
      doigts.set(e.pointerId, ou(e));
      if (doigts.size === 1) bouge = 0;
      ecart = 0;
      cancelAnimationFrame(raf);
    });
    const suivre = (e) => {
      const avant = doigts.get(e.pointerId);
      if (!avant) return;
      const q = ou(e);
      bouge += Math.hypot(q[0] - avant[0], q[1] - avant[1]);
      if (doigts.size === 1) { cam.x += q[0] - avant[0]; cam.y += q[1] - avant[1]; if (bouge > 5) hote.classList.add("tire"); placer(); }
      doigts.set(e.pointerId, q);
      if (doigts.size === 2) {
        const [a, b] = [...doigts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (ecart) rapprocher(d / ecart, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
        ecart = d;
      }
    };
    const lever = (e) => { if (!doigts.delete(e.pointerId)) return; ecart = 0; if (!doigts.size) setTimeout(() => hote.classList.remove("tire"), 0); };
    root.addEventListener("pointermove", suivre);
    root.addEventListener("pointerup", lever);
    root.addEventListener("pointercancel", lever);
    hote.addEventListener("wheel", (e) => { e.preventDefault(); const [x, y] = ou(e); rapprocher(Math.exp(-e.deltaY * 0.0014), x, y); }, { passive: false });
    hote.addEventListener("dblclick", (e) => { const [x, y] = ou(e); rapprocher(1.6, x, y); });
    hote.addEventListener("click", (e) => {
      const b = e.target instanceof Element ? e.target.closest("[data-lieu]") : null;
      // Un clic au bout d'un déplacement n'ouvre rien. Au clavier, il n'y a pas de déplacement.
      if (b && (bouge <= 8 || !e.detail)) surLieu(b.dataset.lieu);
    });
    // Au clavier, le lieu qui prend le focus vient à l'écran.
    lieux.addEventListener("focusin", (e) => { const l = e.target.dataset?.lieu; if (l && e.target.matches(":focus-visible")) voler(pack.carte.lieux[l], cam.z, 250); });
    // Le navigateur fait défiler un cadre pour montrer le focus : ici c'est la caméra qui le fait.
    hote.addEventListener("scroll", () => { hote.scrollTop = 0; hote.scrollLeft = 0; });
    new ResizeObserver(() => { if (large()) placer(); }).observe(hote);

    /* ---------- Le dessin ---------- */
    function nommer(q) {
      const lieu = q.vu ? T(`lieu.${q.lieu}`) : T(`type.${pack.lieux[q.lieu].type}`);
      const dit = q.ici ? T("carte.ici", { lieu }) : q.relais ? T("carte.relais", { lieu }) : q.etat === "suite" ? T("carte.vers", { lieu, cout: q.cout }) : q.etat === "ferme" ? T("carte.versFerme", { lieu })
        : q.etat === "ouvert" ? T("carte.versLibre", { lieu }) : q.etat === "boussole" ? T("carte.boussole", { lieu: T("carte.inconnu") }) : lieu;
      return { lieu, dit: q.histoire ? `${dit}. ${T("carte.histoire")}` : dit };
    }
    function lieuHtml(q, choisi) {
      const { lieu, dit } = nommer(q), rond = q.etat === "suite" ? String(q.cout) : q.etat === "ferme" ? root.TitanUI.icone("lock") : q.histoire ? "!" : "";
      const classe = `at-lieu${q.balise ? " allumee" : ""}${choisi === q.lieu ? " choisi" : ""}`;
      const dedans = `<span class="at-rond" aria-hidden="true">${rond}</span><span class="at-nom" aria-hidden="true">${esc(lieu)}</span>`;
      return q.etat === "loin" ? `<span class="${classe}" data-etat="loin" role="img" aria-label="${esc(dit)}">${dedans}</span>`
        : `<button type="button" class="${classe}" data-etat="${q.etat}" data-lieu="${q.lieu}"${q.histoire ? " data-histoire" : ""} aria-label="${esc(dit)}"${q.ici ? ' aria-current="location"' : ""}>${dedans}</button>`;
    }
    /** Un cairn : trois pierres posées, éclairées de la gauche. Un ouvrage : sa vignette ronde, qui mène à son lieu comme le nom du lieu. */
    const signe = ({ quoi, x, y, lieu = "", image = "" }) => (quoi === "ouvrage" ? `<img class="at-signe" data-signe="ouvrage" data-lieu="${lieu}" src="${image}" alt="" width="60" height="60" decoding="async" style="left:${x}px;top:${y}px">`
      : `<svg class="at-signe" data-signe="cairn" viewBox="0 0 28 30" width="28" height="30" style="left:${x}px;top:${y}px"><ellipse fill="#000" fill-opacity=".45" cx="14" cy="27.5" rx="13" ry="2.5"/><path fill="#8d8678" d="M2.6 25.4c-.6-3.4 2.6-6.6 7.6-7 6-.5 13.4.6 14.9 4.2.9 2.300-.4 4.300-2.600 4.700-5.600 1-12.300.9-17 .2-1.600-.3-2.700-.9-2.900-2.100z"/><path fill="#a9a08d" d="M6.400 16.800c.2-3 3.600-5 8-4.900 4 .1 7.300 1.800 7.200 4.400-.1 2.300-3.300 3.200-7.500 3.200-4.300 0-7.800-.6-7.700-2.700z"/><path fill="#cdbf9f" d="M9.600 9.900c0-2.700 2.200-4.900 5-4.800 2.500.1 4.300 1.900 4.200 4.200-.1 2.200-2 3.300-4.700 3.300-2.700 0-4.500-.9-4.500-2.700z"/></svg>`);
    /** etat : l'état affiché. choisi : le lieu dont la feuille parle, s'il n'est pas celui où l'on se tient. signes : ce que les relations et
        la Cordée ont laissé, sans nom sur la carte ; la feuille du lieu le dit. */
    function dessiner(etat, { choisi = "", signes = [] } = {}) {
      const presentes = new Map([...zone.children].map((i) => [i.dataset.piece, i]));
      for (const nom of P().pieces(pack, etat)) {
        if (presentes.delete(nom)) continue;
        const [x, y, l, h] = pack.carte.places[nom], img = new Image();
        img.alt = ""; img.decoding = "async"; img.dataset.piece = nom;
        if (nom.includes("-")) img.className = "haut";
        img.style.cssText = `left:${x}px;top:${y}px;width:${l}px;height:${h}px`;
        // La première fois, la carte est déjà là ; ensuite, chaque pièce arrive en lumière.
        if (!premier) { img.style.opacity = "0"; img.onload = () => requestAnimationFrame(() => { img.style.opacity = ""; }); }
        img.src = `${DOSSIER}carte/${nom}.webp`;
        zone.append(img);
      }
      for (const vieille of presentes.values()) vieille.remove();
      // Ce que les choix payants ont laissé : de petites lumières, dessinées sans image.
      root.TitanUI.poser(lueurs, P().marques(pack, etat).flatMap((m) => m.lueurs.map(([x, y, r]) => `<i data-marque="${m.id}" style="left:${x}px;top:${y}px;--r:${r}px"></i>`)).join("") + signes.map((s) => signe(s)).join(""));
      const liste = P().chemins(pack, etat);
      svg.innerHTML = [["fait", "bord"], ["fait", "fait"], ["ferme", "ferme"], ["suite", "suite"]].flatMap(([e, classe]) => liste.filter((c) => c.etat === e).flatMap((c) => c.traits.filter((t) => !t.eau || classe !== "bord").map((t) => `<path class="${classe}${t.eau ? " eau" : ""}" data-chemin="${c.id}" d="${t.d}"/>`))).join("");
      const points = P().points(pack, etat), actif = lieux.contains(document.activeElement) ? document.activeElement.dataset.lieu : "";
      lieux.innerHTML = points.map((q) => `<li>${lieuHtml(q, choisi)}</li>`).join("");
      poses = points.map((q, i) => ({ xy: q.xy, el: lieux.children[i] }));
      if (actif) lieux.querySelector(`[data-lieu="${actif}"]`)?.focus({ preventScroll: true });
      root.TitanUI.poser(pion, porteur(etat.perso, pack, "pion"));
      if (!marche) place = pack.carte.lieux[root.TitanAtlas.ici(pack, etat).lieu];
      if (premier) { cam.z = OUVERTURE; premier = false; voler(place, OUVERTURE, 0); } else placer();
    }
    /** Le porte-atlas marche le long du chemin. Rien à attendre quand les animations sont réduites. */
    async function marcher(id, vers) {
      const points = pack.carte.traces[id] || [], [a, b] = id.split("~"), but = pack.carte.lieux[vers];
      const suite = !points.length ? [place, but] : vers === b || vers !== a ? points : [...points].reverse();
      if (calme()) { place = but; await voler(but); return; }
      marche = true;
      const longueurs = suite.slice(1).map((q, i) => Math.hypot(q[0] - suite[i][0], q[1] - suite[i][1])), total = longueurs.reduce((x, y) => x + y, 0);
      const debut = performance.now(), duree = borne(total * 4.5, 500, 1500), vol = voler(but, cam.z, duree);
      const pas = (t) => {
        let reste = borne((t - debut) / duree, 0, 1) * total, i = 0;
        while (i < longueurs.length - 1 && reste > longueurs[i]) reste -= longueurs[i++];
        const k = longueurs[i] ? reste / longueurs[i] : 1;
        place = [suite[i][0] + (suite[i + 1][0] - suite[i][0]) * k, suite[i][1] + (suite[i + 1][1] - suite[i][1]) * k];
        if (t - debut < duree && marche) requestAnimationFrame(pas); else { marche = false; place = but; placer(); }
      };
      requestAnimationFrame(pas);
      await vol;
      marche = false;
    }
    /** Une balise vient de s'allumer : un halo s'ouvre une fois. */
    function eclairer(lieu) {
      if (calme()) return;
      const p = pack.carte.lieux[lieu], halo = document.createElement("i");
      halo.className = "at-halo";
      halo.style.cssText = `left:${p[0]}px;top:${p[1]}px`;
      halo.onanimationend = () => halo.remove();
      plan.append(halo);
    }
    const allerA = (lieu, z) => voler(pack.carte.lieux[lieu], z);
    /** Deux lieux ensemble : celui où l'on est, et celui que l'on regarde. Trop loin pour tenir à l'écran : celui que l'on regarde. */
    function montrer(a, b) {
      const p = pack.carte.lieux[a], q = pack.carte.lieux[b], m = cadre();
      const tient = Math.abs(p[0] - q[0]) * cam.z < large() - m.gauche - 2 * MARGE && Math.abs(p[1] - q[1]) * cam.z < haut() - m.haut - m.bas - 2 * MARGE;
      return voler(tient ? [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2] : q);
    }
    return { dessiner, marcher, eclairer, allerA, montrer, rapprocher, placer };
  }

  /** La région vue de haut, sans rien à toucher (N6, l'écran de passage) : ses pièces en couleurs, ses chemins, et un feu par balise de « feux »,
      allumés l'un après l'autre. L'image se cadre sur eux et sur le chemin (js/core/atlas-partie.js, cadrer). */
  function apercu(hote, { pack, etat, feux }) {
    const [L, H] = pack.carte.taille, places = pack.carte.places, L_ = pack.carte.lieux;
    const pieces = P().pieces(pack, etat).map((nom) => { const [x, y, l, h] = places[nom]; return `<img src="${DOSSIER}carte/${nom}.webp" alt="" style="left:${x}px;top:${y}px;width:${l}px;height:${h}px" decoding="async"${nom.includes("-") ? ' class="haut"' : ""}>`; }).join("");
    const faits = P().chemins(pack, etat).filter((c) => c.etat === "fait");
    const traits = ["bord", "fait"].flatMap((classe) => faits.flatMap((c) => c.traits.filter((t) => !t.eau || classe === "fait").map((t) => `<path class="${classe}${t.eau ? " eau" : ""}" d="${t.d}"/>`))).join("");
    hote.innerHTML = `<div class="at-plan" style="width:${L}px;height:${H}px"><img class="at-nuit" src="${DOSSIER}carte/nuit.webp" alt="" width="${L}" height="${H}" decoding="async"><div class="at-pieces">${pieces}</div>
      <svg class="at-chemins" viewBox="0 0 ${L} ${H}">${traits}</svg>${feux.map((l, i) => `<i class="at-feu" data-feu="${l}" style="left:${L_[l][0]}px;top:${L_[l][1]}px;--i:${i}"></i>`).join("")}</div>`;
    const plan = hote.querySelector(".at-plan");
    new ResizeObserver(() => {
      const l = hote.clientWidth, h = hote.clientHeight;
      if (!l || !h) return;
      const { z, x, y } = P().cadrer(pack, etat, feux, { l, h });
      plan.style.setProperty("--z", String(z));
      plan.style.transform = `translate(${x}px,${y}px) scale(${z})`;
    }).observe(hote);
  }

  /** Un lieu de près (F19) : la même image, à la même place, pour chaque version du choix « id ». Rend la fonction qui montre une version ; de l'une à
      l'autre, seul ce que le choix change se fond. */
  function deuxFois(hote, { pack, id }) {
    const D = root.TitanDeuxHistoires, [L, H] = pack.carte.taille, places = pack.carte.places;
    hote.innerHTML = `<div class="at-plan" style="width:${L}px;height:${H}px"><img class="at-nuit" src="${DOSSIER}carte/nuit.webp" alt="" width="${L}" height="${H}" decoding="async"><div class="at-pieces"></div><div class="at-lueurs"></div></div>`;
    const plan = hote.querySelector(".at-plan"), zone = hote.querySelector(".at-pieces"), lueurs = hote.querySelector(".at-lueurs");
    new ResizeObserver(() => {
      const l = hote.clientWidth, h = hote.clientHeight;
      if (!l || !h) return;
      const { z, x, y } = D.cadre(pack, id, { l, h });
      plan.style.transform = `translate(${x}px,${y}px) scale(${z})`;
    }).observe(hote);
    let premier = true;
    return (etat) => {
      const la = new Map([...zone.children].filter((i) => !i.dataset.part).map((i) => [i.dataset.piece, i]));
      for (const nom of P().pieces(pack, etat)) {
        if (la.delete(nom)) continue;
        const [x, y, l, h] = places[nom], img = new Image();
        img.alt = ""; img.decoding = "async"; img.dataset.piece = nom;
        if (nom.includes("-")) img.className = "haut";
        img.style.cssText = `left:${x}px;top:${y}px;width:${l}px;height:${h}px`;
        if (!premier && !calme()) { img.style.opacity = "0"; img.onload = () => requestAnimationFrame(() => { img.style.opacity = ""; }); }
        img.src = `${DOSSIER}carte/${nom}.webp`;
        zone.append(img);
      }
      for (const vieille of la.values()) {
        if (premier || calme()) { vieille.remove(); continue; }
        vieille.dataset.part = ""; vieille.style.opacity = "0";
        vieille.addEventListener("transitionend", () => vieille.remove(), { once: true });
      }
      root.TitanUI.poser(lueurs, P().marques(pack, etat).flatMap((m) => m.lueurs.map(([x, y, r]) => `<i data-marque="${m.id}" style="left:${x}px;top:${y}px;--r:${r}px"></i>`)).join(""));
      premier = false;
    };
  }

  root.TitanAtlasCarte = { creer, apercu, deuxFois, porteur, DOSSIER };
})(window);
