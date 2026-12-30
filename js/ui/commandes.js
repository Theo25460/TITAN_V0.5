/* TITAN · Les commandes de l'interface : segments, filtre, champ mesure, curseur de ressenti, ligne de série, semaine.
   Les fonctions rendent du HTML ; les écouteurs du bas gardent l'état visible et l'état lu par un lecteur d'écran ensemble. */
(function (root) {
  "use strict";
  const UI = root.TitanUI;
  const { esc, ecrire, texte, attributs, icone } = UI;

  /** Deux ou trois vues d'un même sujet, jamais plus. Une vue qui a une adresse (href) est un lien, sinon un onglet. */
  function segments({ nom, vues, actif, attrs = {} }) {
    if (!Array.isArray(vues) || vues.length < 2 || vues.length > 3) throw new Error("segments : deux ou trois vues");
    if (vues.every((v) => v.href)) {
      return `<nav class="seg" aria-label="${esc(nom)}"${attributs(attrs)}>${vues.map((v) => `<a href="${esc(v.href)}"${v.id === actif ? ' aria-current="page"' : ""}>${ecrire(v.libelle)}</a>`).join("")}</nav>`;
    }
    return `<div class="seg" role="tablist" aria-label="${esc(nom)}"${attributs(attrs)}>${vues.map((v) => `<button type="button" role="tab" data-vue="${esc(v.id)}" aria-selected="${v.id === actif}" tabindex="${v.id === actif ? 0 : -1}">${ecrire(v.libelle)}</button>`).join("")}</div>`;
  }

  /** L'étiquette de filtre : pleine quand elle est active. choix : elle ouvre une feuille, un chevron le montre. */
  const filtre = ({ libelle, actif = false, icone: nom = "", choix = false, attrs = {} }) =>
    `<button type="button" class="puce${actif ? " on" : ""}"${choix ? ' aria-haspopup="dialog"' : ` aria-pressed="${actif}"`}${attributs(attrs)}>${nom ? icone(nom) : ""}<span>${ecrire(libelle)}</span>${choix ? icone("chevronDown") : ""}</button>`;

  /** L'interrupteur : une vraie case (role switch), toute la rangée la touche. « switch » donne le dessin et la vibration d'iOS à Safari. */
  const interrupteur = ({ visuel = "", libelle, detail = "", coche = false, inactif = false, attrs = {} }) =>
    `<label class="lig inter">${visuel}<span class="c"><span class="t-ligne">${ecrire(libelle)}</span>${detail ? `<span class="t-secondaire">${ecrire(detail)}</span>` : ""}</span><input type="checkbox" role="switch" switch${coche ? " checked" : ""}${inactif ? " disabled" : ""}${attributs(attrs)}></label>`;

  /** Un choix exclusif. En ligne, de deux à sept réponses courtes ; liste : une rangée par réponse, son icône, son titre, sa note dessous, une coche.
      cercles : la liste s'ouvre sans réponse (un accord) ; un cercle vide montre où elle se pose, la coche prend sa place.
      L'écran reçoit « titan:choix » avec la réponse. */
  const choix = ({ nom, options, actif, liste = false, cercles = false, attrs = {} }) => {
    const connu = options.some((x) => x.id === actif);
    return `<div class="choix${liste ? " liste" : ""}${liste && cercles ? " cercles" : ""}" role="radiogroup" aria-label="${esc(nom)}"${attributs(attrs)}>${options.map((o, i) => `<button type="button" role="radio" data-choix="${esc(o.id)}" aria-checked="${o.id === actif}" tabindex="${o.id === actif || (i === 0 && !connu) ? 0 : -1}">${liste ? `${o.visuel || ""}<span class="c"><span class="t-ligne">${ecrire(o.libelle)}</span>${o.note ? `<span class="t-secondaire">${ecrire(o.note)}</span>` : ""}</span>${icone("check")}` : ecrire(o.libelle)}</button>`).join("")}</div>`;
  };

  /** Le champ mesure : un grand chiffre souligné, l'unité à droite, le clavier des nombres. gris : la dernière fois, une suggestion.
      taille « texte » : un nom, une date ou une heure, écrits comme du texte. */
  function champ({ id, libelle, valeur = "", gris = "", unite = "", taille = "moyen", type = "text", clavier = "decimal", erreur = "", attrs = {} }) {
    const notes = [unite ? `${id}-unite` : "", erreur ? `${id}-erreur` : ""].filter(Boolean).join(" ");
    return `<div class="champ-mesure"><label class="t-secondaire" for="${esc(id)}">${ecrire(libelle)}</label><div class="champ${erreur ? " e" : ""}"><input id="${esc(id)}" class="t-${{ grand: "grand-chiffre", texte: "ligne" }[taille] || "chiffre"}" type="${esc(type)}"${type === "text" ? ` inputmode="${clavier === "numeric" ? "numeric" : clavier === "text" ? "text" : "decimal"}"` : ""} autocomplete="off" value="${esc(valeur)}"${gris ? ` placeholder="${esc(gris)}"` : ""}${notes ? ` aria-describedby="${esc(notes)}"` : ""}${erreur ? ' aria-invalid="true"' : ""}${attributs(attrs)}>${unite ? `<span class="t-section" id="${esc(id)}-unite">${ecrire(unite)}</span>` : ""}</div>${erreur ? `<p class="t-secondaire e" id="${esc(id)}-erreur">${ecrire(erreur)}</p>` : ""}</div>`;
  }

  /** 1 à 10 : très facile, facile, soutenu, dur, maximal. @param {number} n */
  const ressenti = (n) => root.TITAN_TEXTES.ressenti.noms[Math.min(10, Math.max(1, Math.round(Number(n) || 1))) - 1];
  const direRessenti = (n) => texte("ressenti.valeur", { n, nom: ressenti(n) });

  /** Le curseur de ressenti. valeur nulle : rien n'est choisi, le curseur attend au milieu, sans couleur. */
  function curseur({ id, valeur = null, attrs = {} }) {
    const regle = valeur !== null && valeur !== undefined && valeur !== "";
    const v = regle ? Math.min(10, Math.max(1, Math.round(Number(valeur) || 1))) : 5;
    const dit = regle ? direRessenti(v) : texte("ressenti.vide");
    return `<div class="ressenti"><div class="ressenti-tete"><label class="t-ligne" for="${esc(id)}">${ecrire(texte("ressenti.titre"))}</label><output class="t-ligne" for="${esc(id)}">${ecrire(dit)}</output></div><input type="range" id="${esc(id)}" class="curseur" min="1" max="10" step="1" value="${v}" aria-valuetext="${esc(dit)}"${regle ? "" : " data-vide"} style="--part:${(v - 1) / 9}"${attributs(attrs)}></div>`;
  }

  /** Le tableau des séries d'un exercice (ACS-04) : des lignes, des colonnes et leurs en-têtes, pour l'œil et pour un lecteur d'écran. */
  const series = ({ nom, tete = serieTete(), lignes }) => `<div class="series" role="table" aria-label="${esc(nom)}">${tete}${lignes.join("")}</div>`;
  const serieTete = ({ derniere = texte("serie.derniere"), charge = texte("serie.kilos"), repetitions = texte("serie.repetitions") } = {}) => `<div class="serie h" role="row"><span role="columnheader"><span class="hors-ecran">${ecrire(texte("serie.numero"))}</span></span><span role="columnheader">${ecrire(derniere)}</span><span role="columnheader">${ecrire(charge)}</span><span role="columnheader">${ecrire(repetitions)}</span><span role="columnheader"><span class="hors-ecran">${ecrire(texte("serie.colonneFaite"))}</span></span></div>`;

  /** Une série : la dernière fois, la charge, les répétitions, une coche de 44 px. copier : toucher la dernière fois la recopie.
      grises : la dernière fois, en gris dans les cases vides. champs : attributs des deux cases. */
  function serie({ numero, derniere = "", copier = "", charge = "", repetitions = "", grises = {}, faite = false, active = false, noms = {}, champs = {}, attrs = {} }) {
    const n = Number(numero);
    const entree = (nom, valeur, nature) => `<span role="cell"><input class="v" type="text" inputmode="${nature === "charge" ? "decimal" : "numeric"}" autocomplete="off" enterkeyhint="next" data-serie="${nature}" value="${esc(valeur)}" aria-label="${esc(nom)}"${grises[nature] ? ` placeholder="${esc(grises[nature])}"` : ""}${attributs(champs[nature])}></span>`;
    return `<div class="serie${faite ? " f" : ""}${active ? " a" : ""}" role="row"${attributs(attrs)}><span class="t-etiquette" role="rowheader">${ecrire(n)}</span><span role="cell">${copier ? `<button type="button" class="der t-secondaire" data-serie="copier" aria-label="${esc(copier)}">${ecrire(derniere)}</button>` : `<span class="t-secondaire">${ecrire(derniere)}</span>`}</span>${entree(noms.charge || texte("serie.charge", { n }), charge, "charge")}${entree(noms.repetitions || texte("serie.nombre", { n }), repetitions, "repetitions")}<span role="cell"><button type="button" class="ok" data-serie="coche" aria-pressed="${faite}" aria-label="${esc(texte("serie.faite", { n }))}">${icone("check")}</button></span></div>`;
  }

  /** La semaine : sept carrés. Fait est plein dans la couleur de la famille, prévu est en pointillé, aujourd'hui est cerclé. */
  function semaine({ jours, nom = texte("semaine.nom") }) {
    return `<ol class="jours" aria-label="${esc(nom)}">${jours.map((j) => {
      const etat = j.etat === "fait" || j.etat === "prevu" ? j.etat : "";
      const dit = `${j.nom}${j.aujourdhui ? `, ${texte("semaine.aujourdhui")}` : ""}, ${etat ? `${texte(`semaine.${etat}`)}${j.detail ? ` : ${j.detail}` : ""}` : texte("semaine.repos")}`;
      const dessin = `<b aria-hidden="true">${ecrire(j.lettre)}</b><span class="carre ${etat}${j.aujourdhui ? " auj" : ""}" aria-hidden="true">${etat && j.sport ? icone(j.sport) : ecrire(j.numero)}</span><span class="hors-ecran">${esc(dit)}</span>`;
      const famille = etat ? ` data-famille="${UI.famille(j.famille)}"` : "";
      const corps = j.href ? `<a href="${esc(j.href)}">${dessin}</a>` : j.action ? `<button type="button" data-jour="${esc(j.action)}">${dessin}</button>` : `<div>${dessin}</div>`;
      return `<li${famille}>${corps}</li>`;
    }).join("")}</ol>`;
  }

  if (typeof document !== "undefined") {
    document.addEventListener("input", (e) => {
      const c = e.target;
      if (!(c instanceof HTMLInputElement) || !c.matches(".ressenti input.curseur")) return;
      const dit = direRessenti(Number(c.value));
      c.removeAttribute("data-vide");
      c.style.setProperty("--part", String((Number(c.value) - 1) / 9));
      c.setAttribute("aria-valuetext", dit);
      const sortie = c.closest(".ressenti")?.querySelector("output");
      if (sortie) sortie.textContent = dit;
    });
    // Un curseur qui attend au milieu : toucher sa place exacte le règle aussi, alors qu'aucune valeur ne change.
    document.addEventListener("pointerup", (e) => {
      const c = e.target;
      if (c instanceof HTMLInputElement && c.matches("input.curseur[data-vide]")) c.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const choisir = (onglet) => {
      const liste = onglet.closest('.seg[role="tablist"]');
      for (const o of liste.querySelectorAll('[role="tab"]')) {
        o.setAttribute("aria-selected", String(o === onglet));
        o.tabIndex = o === onglet ? 0 : -1;
      }
      liste.dispatchEvent(new CustomEvent("titan:vue", { bubbles: true, detail: { vue: onglet.dataset.vue } }));
    };
    document.addEventListener("click", (e) => {
      const onglet = e.target instanceof Element ? e.target.closest('.seg [role="tab"]') : null;
      if (onglet && onglet.getAttribute("aria-selected") !== "true") choisir(onglet);
    });
    document.addEventListener("keydown", (e) => {
      const onglet = e.target instanceof Element ? e.target.closest('.seg [role="tab"]') : null;
      if (!onglet) return;
      const tous = [...onglet.closest(".seg").querySelectorAll('[role="tab"]')], i = tous.indexOf(onglet);
      const vers = { ArrowRight: (i + 1) % tous.length, ArrowLeft: (i - 1 + tous.length) % tous.length, Home: 0, End: tous.length - 1 }[e.key];
      if (vers === undefined) return;
      e.preventDefault();
      tous[vers].focus();
      choisir(tous[vers]);
    });
    const repondre = (radio) => {
      const groupe = radio.closest(".choix");
      for (const r of groupe.querySelectorAll('[role="radio"]')) {
        r.setAttribute("aria-checked", String(r === radio));
        r.tabIndex = r === radio ? 0 : -1;
      }
      groupe.dispatchEvent(new CustomEvent("titan:choix", { bubbles: true, detail: { choix: radio.dataset.choix } }));
    };
    document.addEventListener("click", (e) => {
      const radio = e.target instanceof Element ? e.target.closest('.choix [role="radio"]') : null;
      if (radio && radio.getAttribute("aria-checked") !== "true") repondre(radio);
    });
    document.addEventListener("keydown", (e) => {
      const radio = e.target instanceof Element ? e.target.closest('.choix [role="radio"]') : null;
      if (!radio || e.altKey || e.ctrlKey || e.metaKey) return;
      const tous = [...radio.closest(".choix").querySelectorAll('[role="radio"]')], i = tous.indexOf(radio);
      const vers = { ArrowRight: (i + 1) % tous.length, ArrowDown: (i + 1) % tous.length, ArrowLeft: (i - 1 + tous.length) % tous.length, ArrowUp: (i - 1 + tous.length) % tous.length }[e.key];
      if (vers === undefined) return;
      e.preventDefault();
      tous[vers].focus();
      repondre(tous[vers]);
    });
  }

  Object.assign(UI, { segments, filtre, interrupteur, choix, champ, ressenti, curseur, series, serieTete, serie, semaine });
  if (typeof module !== "undefined") module.exports = { segments, filtre, interrupteur, choix, champ, ressenti, curseur, series, serieTete, serie, semaine };
})(typeof window === "undefined" ? globalThis : window);
