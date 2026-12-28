/* TITAN · Les zones privées (mission N4). Jusqu'à cinq lieux que le serveur retire de tout tracé partagé (titan_route_shared_v1). Seule la
   personne les voit. Ouvert par Réglages, Confidentialité, ou par /reglages#zones-privees, derrière screens.carte.
   La base retire un cercle plus large et décalé (migration 20270105150100) : l'écran montre le cercle choisi, jamais ce décalage. */
(function (root) {
  "use strict";
  const UI = root.TitanUI, { esc, ecrire } = UI;
  const T = (cle, v) => UI.texte(`carte.zones.${cle}`, v);
  const MAX = 5, RAYONS = [200, 400, 600, 800, 1000];
  const REFUS = { ZONE_LIMIT: "limite", BAD_NAME: "nom", BAD_POSITION: "position", BAD_RADIUS: "rayon", ZONE_NOT_FOUND: "partie" };
  const dire = (e) => T(`refus.${e?.missing ? "absent" : e?.unreachable ? "horsLigne" : REFUS[Object.keys(REFUS).find((c) => String(e?.message).includes(c)) || ""] || "panne"}`);
  const valide = (p) => p && Number.isFinite(p.lat) && Number.isFinite(p.lon) && Math.abs(p.lat) <= 85 && Math.abs(p.lon) <= 180 && (p.lat || p.lon);
  /** « 45,9 6,1 » comme « 45.9, 6.1 » : les deux écritures d'une position. */
  function position(texte) {
    const m = /^\s*(-?\d{1,3}(?:[.,]\d+)?)\s*°?\s*[;,\s]\s*(-?\d{1,3}(?:[.,]\d+)?)\s*°?\s*$/.exec(String(texte || ""));
    const p = m ? { lat: Number(m[1].replace(",", ".")), lon: Number(m[2].replace(",", ".")) } : null;
    return valide(p) ? p : null;
  }

  /** Le serveur dit de combien de sorties et de défis la zone a retiré un parcours déjà posé (v2-42) ; un serveur d'avant ne dit rien. */
  function retire(sorties, defis) {
    const ou = [sorties && T("desSorties", { n: sorties }), defis && T("desDefis", { n: defis })].filter(Boolean);
    return ou.length ? `${T("gardeeTitre")} ${T("retire", { n: sorties + defis, ou: ou.length > 1 ? T("et", { debut: ou[0], fin: ou[1] }) : ou[0] })}` : T("gardee");
  }

  /** acces : { zones(), garder({ id, nom, lat, lon, rayon }), retirer(id), depart(), encore() } de TitanRoutes.zones. */
  function ouvrir(acces) {
    const corps = document.createElement("div");
    corps.className = "rg-corps"; corps.dataset.zones = "";
    let zones = null, /** @type {any} */ plan = null, ici = "liste", tour = 0;
    const d = UI.feuille({ titre: T("titre"), contenu: corps, surFermeture: () => { tour++; plan?.detruire(); plan = null; } });
    const la = (n) => n === tour && d.open && acces.encore();
    const viser = (sel) => /** @type {HTMLElement|null} */ (corps.querySelector(sel))?.focus({ preventScroll: true });

    async function liste(phrase = "", foyer = "") {
      const n = ++tour; ici = "liste"; plan?.detruire(); plan = null;
      if (!zones) {
        corps.innerHTML = UI.squelette();
        try { const lues = await acces.zones(); if (!la(n)) return; zones = lues; } catch (e) {
          if (!la(n)) return;
          corps.innerHTML = `<p class="t-texte" role="status">${ecrire(dire(e))}</p>${e?.missing ? "" : UI.bouton({ libelle: T("encore"), genre: "second", petit: true, attrs: { "data-z-encore": true } })}`;
          return;
        }
      }
      corps.innerHTML = `<p class="t-secondaire">${ecrire(T("aide"))}</p>
        <p class="t-texte" role="status">${ecrire(phrase)}</p>
        <div>${zones.map((z) => UI.rangee({ titre: z.name, detail: T("autour", { n: z.radiusM }), action: true, attrs: { "data-z-ouvrir": z.id } })).join("")}</div>
        ${zones.length ? "" : `<p class="t-texte">${ecrire(T("aucune"))}</p>`}
        <div class="rg-pile">${zones.length < MAX ? UI.bouton({ libelle: T("ajouter"), attrs: { "data-z-ajouter": true } }) : `<p class="t-secondaire">${ecrire(T("refus.limite"))}</p>`}</div>`;
      if (foyer) viser(foyer);
    }

    function formulaire(z) {
      const n = ++tour; ici = "forme"; plan?.detruire(); plan = null;
      let lieu = z ? { lat: z.lat, lon: z.lon } : null, rayon = z?.radiusM || 400;
      if (!RAYONS.includes(rayon)) rayon = RAYONS.reduce((a, b) => (b >= rayon && a < rayon ? b : a), 200);
      const ecritLieu = () => (lieu ? `${lieu.lat.toFixed(5)}, ${lieu.lon.toFixed(5)}` : "");
      corps.innerHTML = `<form class="ct-forme" novalidate>
        ${UI.champ({ id: "z-nom", libelle: T("nom"), valeur: z?.name || "", taille: "texte", clavier: "text", attrs: { maxlength: 40, autocomplete: "off" } })}
        <fieldset class="ct-forme"><legend class="t-secondaire">${ecrire(T("ou"))}</legend>
          <div class="ct-zone-plan" data-z-plan hidden></div>
          <p class="t-secondaire" id="z-aide" data-z-aide hidden>${ecrire(T("deplacer"))} <span class="ct-au-clavier">${ecrire(T("clavier"))}</span></p>
          <p class="t-texte" role="status" data-z-lieu></p>
          <div class="ct-gestes">${UI.bouton({ libelle: T("ici"), genre: "second", petit: true, attrs: { "data-z-ici": true } })}${UI.bouton({ libelle: T("depart"), genre: "second", petit: true, attrs: { "data-z-depart": true } })}${UI.bouton({ libelle: T("saisir"), genre: "texte", petit: true, attrs: { "data-z-saisir": true, "aria-expanded": "false", "aria-controls": "z-saisie" } })}</div>
          <div id="z-saisie" hidden>${UI.champ({ id: "z-lieu", libelle: T("coordonnees"), valeur: ecritLieu(), gris: "45.89920, 6.12940", taille: "texte", clavier: "text", attrs: { autocomplete: "off", spellcheck: "false" } })}</div>
        </fieldset>
        <div><p class="t-secondaire">${ecrire(T("rayon"))}</p>${UI.choix({ nom: T("rayon"), options: RAYONS.map((r) => ({ id: String(r), libelle: T("metres", { n: r.toLocaleString("fr-FR") }) })), actif: String(rayon), attrs: { "data-z-rayon": true } })}</div>
        <p class="rg-erreur" role="alert" data-z-erreur></p>
        <div class="rg-pile">${UI.bouton({ libelle: T("garder"), envoi: true, attrs: { "data-z-garder": true } })}${z ? UI.bouton({ libelle: T("retirer"), genre: "danger", attrs: { "data-z-retirer": true } }) : ""}${UI.bouton({ libelle: T("retour"), genre: "texte", attrs: { "data-z-retour": true } })}</div></form>`;
      const forme = corps.querySelector("form"), champ = /** @type {HTMLInputElement} */ (corps.querySelector("#z-lieu")), nom = /** @type {HTMLInputElement} */ (corps.querySelector("#z-nom")), hote = /** @type {HTMLElement} */ (corps.querySelector("[data-z-plan]"));
      const erreur = (t) => { corps.querySelector("[data-z-erreur]").textContent = t; }, dit = (t) => { corps.querySelector("[data-z-lieu]").textContent = t; };
      const saisie = (oui) => { /** @type {HTMLElement} */ (corps.querySelector("#z-saisie")).hidden = !oui; corps.querySelector("[data-z-saisir]").setAttribute("aria-expanded", String(oui)); };
      const poser = (p, phrase) => { lieu = { lat: p.lat, lon: p.lon }; champ.value = ecritLieu(); erreur(""); dit(phrase); plan?.aller(lieu); };
      /** Le départ de la dernière sortie : demandé par la personne, ou premier regard d'une zone neuve. Vrai quand le point est posé. */
      async function auDepart() { const p = await acces.depart(); if (!la(n) || !p) return false; poser(p, T("departDu", { jour: p.jour })); return true; }
      /** La carte sous le point. Sans elle, une phrase le dit, et les boutons ou les coordonnées suffisent. */
      async function montrer() {
        let voulue = false;
        try {
          const { P } = await acces.outils();
          if (!la(n)) return;
          if (P.possible()) {
            voulue = true; hote.hidden = false;
            const p = plan = P.viser(hote, { nom: T("carte"), aide: "z-aide", lieu, rayon, surLieu: (l) => { lieu = l; champ.value = ecritLieu(); erreur(""); dit(l ? "" : T("approche")); } });
            voulue = await p.pret;
            if (!la(n) || plan !== p) return;
          }
        } catch { voulue = false; }
        if (!la(n)) return;
        /** @type {HTMLElement} */ (corps.querySelector("[data-z-aide]")).hidden = !voulue;
        if (!voulue) { plan?.detruire(); plan = null; hote.hidden = true; if (!lieu) dit(T("sansCarte")); return; }
        // Une zone neuve s'ouvre là où la personne sort le plus souvent : elle voit l'endroit, et le corrige d'un geste.
        if (lieu) plan.aller(lieu); else await auDepart().catch(() => false);
      }
      champ.addEventListener("change", () => { const p = position(champ.value); if (p) poser(p, ""); else lieu = null; });
      corps.querySelector("[data-z-rayon]").addEventListener("titan:choix", (e) => { rayon = Number(/** @type {CustomEvent} */ (e).detail.choix); plan?.rayon(rayon); });
      forme.addEventListener("click", async (e) => {
        const b = /** @type {HTMLButtonElement|null} */ (/** @type {Element} */ (e.target).closest("button")); if (!b) return;
        if (b.hasAttribute("data-z-retour")) return void liste("", z ? `[data-z-ouvrir="${z.id}"]` : "[data-z-ajouter]");
        if (b.hasAttribute("data-z-ici")) {
          if (!navigator.geolocation?.getCurrentPosition) return dit(T("sansGps"));
          b.disabled = true; dit(T("cherche"));
          navigator.geolocation.getCurrentPosition((p) => { b.disabled = false; if (la(n)) poser({ lat: p.coords.latitude, lon: p.coords.longitude }, T("trouvee", { n: Math.max(1, Math.round(p.coords.accuracy || 0)) })); },
            (x) => { b.disabled = false; if (la(n)) dit(T(x?.code === 1 ? "gpsRefuse" : "sansGps")); }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
        }
        if (b.hasAttribute("data-z-saisir")) { const oui = b.getAttribute("aria-expanded") !== "true"; saisie(oui); if (oui) champ.focus(); }
        if (b.hasAttribute("data-z-depart")) {
          b.disabled = true; dit(T("lecture"));
          try { if (!await auDepart() && la(n)) dit(T("sansDepart")); } catch (x) { if (la(n)) dit(dire(x)); }
          b.disabled = false;
        }
        if (b.hasAttribute("data-z-retirer")) {
          if (await UI.demander({ titre: T("retirerTitre", { nom: z.name }), phrase: T("retirerPhrase"), oui: T("retirer"), danger: true }) !== true || !la(n)) return;
          b.disabled = true;
          try { await acces.retirer(z.id); if (!la(n)) return; zones = zones.filter((x) => x.id !== z.id); await liste(T("retiree"), "[data-z-ajouter]"); } catch (x) { b.disabled = false; if (la(n)) erreur(dire(x)); }
        }
      });
      forme.addEventListener("submit", async (e) => {
        e.preventDefault();
        const p = position(champ.value), appel = nom.value.trim(), b = /** @type {HTMLButtonElement} */ (corps.querySelector("[data-z-garder]"));
        if (b.disabled) return;
        if (!appel) { erreur(T("refus.nom")); return nom.focus(); }
        if (!p) { erreur(T("refus.position")); const toile = /** @type {HTMLElement|null} */ (hote.hidden ? null : hote.querySelector("canvas")); if (toile && !champ.value) return toile.focus(); saisie(true); return champ.focus(); }
        b.disabled = true; erreur("");
        try {
          const { id, outings = 0, challenges = 0 } = await acces.garder({ id: z?.id || null, nom: appel, lat: p.lat, lon: p.lon, rayon });
          if (!la(n)) return;
          const neuve = { id, name: appel, lat: p.lat, lon: p.lon, radiusM: rayon };
          zones = z ? zones.map((x) => (x.id === z.id ? neuve : x)) : [...zones, neuve];
          await liste(retire(outings, challenges), `[data-z-ouvrir="${id}"]`);
        } catch (x) { b.disabled = false; if (la(n)) erreur(dire(x)); }
      });
      nom.focus({ preventScroll: true });
      void montrer();
    }
    corps.addEventListener("click", (e) => {
      if (ici !== "liste") return;
      const b = /** @type {HTMLElement|null} */ (/** @type {Element} */ (e.target).closest("button")); if (!b) return;
      if (b.hasAttribute("data-z-encore")) void liste();
      else if (b.hasAttribute("data-z-ajouter")) { e.stopPropagation(); formulaire(null); }
      else if (b.dataset.zOuvrir) { e.stopPropagation(); formulaire(zones.find((z) => z.id === b.dataset.zOuvrir)); }
    });
    void liste();
    return d;
  }
  /** @type {any} */ (root).TitanZones = { ouvrir, position };
})(window);
