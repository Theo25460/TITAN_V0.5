/* TITAN · Composants de l'interface (HUMAN DESIGN III, lot L0). Chaque fonction reçoit des valeurs et rend du HTML : aucune donnée
   n'est lue ici, aucun texte n'est écrit en dur (js/textes/fr.js), chaque valeur reçue est échappée.
   Styles : css/titan/composants.css. Règles : docs/human-design-iii/09-master-prompt-implementation.md, « Composants ». */
(function (root) {
  "use strict";
  const ENTITES = /** @type {Record<string, string>} */ ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" });
  const FAMILLES = ["endurance", "force", "technique", "jeu", "mobilite"];
  /** @param {unknown} v */
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ENTITES[c]);
  /** Un nombre et son unité, un mot et son « : » ne se séparent pas en fin de ligne. Même règle dans mobile/src/ui/keepTogether.ts.
      @param {unknown} t */
  const insecables = (t) => String(t ?? "")
    .replace(/(\d) (?=(?:km|m|kg|t|h|min|s|XP|bpm|W|%|\/km|\/h)(?![\p{L}\d]))/gu, "$1\u00a0").replace(/(\d\u00a0h) (?=\d)/g, "$1\u00a0")
    .replace(/ (?=[:;?!»](?:\s|$|[.,)]))/g, "\u00a0").replace(/« /g, "«\u00a0")
    .replace(/(\d|\b1er) (?=(?:janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)(?!\p{L}))/gu, "$1\u00a0");
  /** Un texte affiché. Une valeur saisie, un identifiant, une adresse ou un texte pour lecteur d'écran passent par esc() seul. @param {unknown} t */
  const ecrire = (t) => esc(insecables(t));
  /** @param {string} cle @param {Record<string, string | number>} [valeurs] */
  const texte = (cle, valeurs) => root.titanTexte(cle, valeurs);
  /** Attributs supplémentaires : { "data-action": "x" }. false, null et undefined disparaissent, true donne l'attribut seul.
      @param {Record<string, unknown>} [a] */
  const attributs = (a = {}) => Object.entries(a).filter(([k, v]) => /^[a-z][a-z0-9-]*$/i.test(k) && !/^on/i.test(k) && v !== false && v !== null && v !== undefined).map(([k, v]) => (v === true ? ` ${k}` : ` ${k}="${esc(v)}"`)).join("");
  /** @param {string} f */
  const famille = (f) => (FAMILLES.includes(f) ? f : "mobilite");

  /** Une icône accompagne un mot ou nomme un sport : elle est toujours muette, le nom est écrit à côté ou dans le bouton. */
  const icone = (nom, classe = "") => root.titanIcon(nom, `i ${classe}`.trim());

  /** Le bouton. genre : « principal » (un par écran), « second », « texte », « danger ». seance : citron, il note ou démarre une séance.
      envoi : c'est lui que la touche Entrée d'un formulaire actionne. */
  function bouton({ libelle, genre = "principal", seance = false, icone: nom = "", href = "", petit = false, inactif = false, envoi = false, attrs = {} }) {
    const classe = ["bt", { principal: "j", second: "c", texte: "t", danger: "d" }[genre] || "j", seance && genre === "principal" ? "s" : "", petit ? "p44" : ""].filter(Boolean).join(" ");
    const dedans = `${nom ? icone(nom) : ""}<span>${ecrire(libelle)}</span>`;
    return href
      ? `<a class="${classe}" href="${esc(href)}"${attributs(attrs)}>${dedans}</a>`
      : `<button type="${envoi ? "submit" : "button"}" class="${classe}"${inactif ? " disabled" : ""}${attributs(attrs)}>${dedans}</button>`;
  }

  /** Une icône seule remplace un mot connu : son nom est obligatoire (DES-11). */
  function boutonIcone({ icone: dessin, nom, href = "", point = false, attrs = {} }) {
    if (!String(nom || "").trim()) throw new Error("boutonIcone : un nom accessible est obligatoire");
    const dedans = `${icone(dessin)}${point ? '<span class="pt"></span>' : ""}`;
    return href
      ? `<a class="ib" href="${esc(href)}" aria-label="${esc(nom)}"${attributs(attrs)}>${dedans}</a>`
      : `<button type="button" class="ib" aria-label="${esc(nom)}"${attributs(attrs)}>${dedans}</button>`;
  }

  /** L'icône d'un sport, dans la couleur de sa famille. cadre : le carré creux du choix d'un sport. */
  const sport = ({ icone: nom, famille: f, cadre = false }) => `<span class="sp${cadre ? " cadre" : ""}" data-famille="${famille(f)}">${icone(nom)}</span>`;

  /** Un nombre et son unité, à la moitié de la taille du nombre. taille : rangee, moyen, grand, tres-grand. */
  function chiffre({ valeur, unite = "", taille = "rangee" }) {
    const style = { rangee: "chiffre-rangee", moyen: "chiffre", grand: "grand-chiffre", "tres-grand": "tres-grand-chiffre" }[taille] || "chiffre-rangee";
    return `<span class="n t-${style}">${ecrire(valeur)}${unite ? `<small>${ecrire(unite)}</small>` : ""}</span>`;
  }

  /** Zéro est une valeur ; un texte vide, null et undefined n'en sont pas. @param {unknown} v */
  const presente = (v) => v !== null && v !== undefined && v !== "";
  /** La rangée : un visuel, un nom, un détail (deux informations au plus), une valeur ou un chevron. Toute la rangée se touche.
      signe : une icône après le nom et ce qu'elle dit. alerte : ce qui attend la personne, sur sa propre ligne. */
  function rangee({ visuel = "", titre, detail = "", signe = null, alerte = "", valeur = "", unite = "", complement = "", href = "", action = false, chevron = Boolean(href || action), attrs = {} }) {
    const dedans = `${visuel}<span class="c"><span class="t-ligne">${ecrire(titre)}${signe ? `<span class="signe" data-signe>${icone(signe.icone)}<span class="hors-ecran">, ${esc(signe.dit)}</span></span>` : ""}</span>${detail ? `<span class="t-secondaire">${ecrire(detail)}</span>` : ""}${alerte ? `<span class="t-secondaire alerte" data-alerte>${ecrire(alerte)}</span>` : ""}</span>${presente(valeur) || complement ? `<span class="d">${presente(valeur) ? chiffre({ valeur, unite }) : ""}${complement ? `<span class="t-secondaire">${ecrire(complement)}</span>` : ""}</span>` : ""}${chevron ? icone("chevron", "fin") : ""}`;
    if (href) return `<a class="lig" href="${esc(href)}"${attributs(attrs)}>${dedans}</a>`;
    return action ? `<button type="button" class="lig"${attributs(attrs)}>${dedans}</button>` : `<div class="lig"${attributs(attrs)}>${dedans}</div>`;
  }

  /** La barre d'avancement. ton : « progression » (cyan), « espace » (mission, défi), « autre » (les autres personnes). */
  function barre({ valeur, max, nom, ton = "progression" }) {
    const m = Math.max(0, Number(max) || 0), v = Math.max(0, Number(valeur) || 0);
    const part = m ? Math.min(100, Math.round((v / m) * 1000) / 10) : 0;
    return `<div class="bar ${{ progression: "p", espace: "a", autre: "n" }[ton] || "p"}" role="progressbar" aria-label="${esc(nom)}" aria-valuemin="0" aria-valuemax="${m}" aria-valuenow="${Math.min(v, m)}"><i style="width:${part}%"></i></div>`;
  }

  /** Le bandeau d'état : hors ligne ou envoi en attente, une ligne sous l'en-tête. */
  const bandeau = ({ texte: phrase, action = "", ton = "attente", attrs = {} }) =>
    `<div class="bandeau ${ton === "erreur" ? "e" : "w"}" role="status"${attributs(attrs)}><span>${ecrire(phrase)}</span>${action ? bouton({ libelle: action, genre: "texte", petit: true, attrs: { "data-bandeau-action": true } }) : ""}</div>`;

  /** L'état vide : une image de ce que l'écran deviendra, une phrase, un bouton. image : du HTML déjà dessiné par un composant. */
  const vide = ({ image = "", phrase, bouton: b = null }) =>
    `<div class="vide">${image ? `<div class="vide-image" inert aria-hidden="true">${image}</div>` : ""}<p class="t-texte">${ecrire(phrase)}</p>${b ? bouton(b) : ""}</div>`;

  /** Le squelette : les formes du contenu, sans texte. La feuille de style ne le montre qu'après 300 ms. */
  function squelette({ forme = "rangees", nombre = 3 } = {}) {
    const n = Math.max(1, Math.min(12, Math.round(nombre)));
    const piece = { rangees: '<div class="sq-rangee"><i></i><span><i></i><i></i></span></div>', graphique: '<div class="sq-graphique"></div>', chiffre: '<div class="sq-chiffre"></div>' }[forme] || '<div class="sq-graphique"></div>';
    return `<div class="sq"><span class="hors-ecran" role="status">${esc(texte("commun.chargement"))}</span><div aria-hidden="true">${piece.repeat(forme === "rangees" ? n : 1)}</div></div>`;
  }

  /** Écrit une partie de l'écran si elle change, et rend le clavier au même bouton : même identifiant, même première donnée, sinon même
      rang. Un dessin identique ne touche à rien, sauf si l'écran a été vidé entre-temps (changement de compte, chargement). */
  const ecrits = new WeakMap(), TOUCHES = "a[href], button, input, [tabindex]";
  function poser(el, html) {
    const avant = ecrits.get(el);
    if (!el || (avant?.html === html && avant.premier === el.firstChild)) return false;
    const actif = el.contains(document.activeElement) ? document.activeElement : null, donnee = actif && [...actif.attributes].find((a) => a.name.startsWith("data-"));
    const repere = !actif ? "" : actif.id ? `#${CSS.escape(actif.id)}` : donnee ? `[${donnee.name}="${CSS.escape(donnee.value)}"]` : "", rang = actif ? [...el.querySelectorAll(TOUCHES)].indexOf(actif) : -1;
    el.innerHTML = html;
    ecrits.set(el, { html, premier: el.firstChild });
    if (actif) ((repere && el.querySelector(repere)) || el.querySelectorAll(TOUCHES)[rang])?.focus({ preventScroll: true });
    return true;
  }

  /** Redessine el, et garde ses champs de fichier : pendant que le téléphone montre ses fichiers, la page peut changer, et un fichier choisi
      dans un champ remplacé serait perdu sans message. Un champ se reconnaît à sa première donnée. */
  function redessiner(el, html) {
    const fichiers = [...el.querySelectorAll('input[type="file"]')], donnee = (f) => [...f.attributes].find((a) => a.name.startsWith("data-"))?.name;
    el.innerHTML = html;
    for (const f of fichiers) if (donnee(f)) el.querySelector(`input[type="file"][${donnee(f)}]`)?.replaceWith(f);
  }

  root.TitanUI = Object.assign(root.TitanUI || {}, { esc, insecables, ecrire, texte, attributs, famille, icone, bouton, boutonIcone, sport, chiffre, rangee, barre, bandeau, vide, squelette, poser, redessiner });
  if (typeof module !== "undefined") module.exports = root.TitanUI;
})(typeof window === "undefined" ? globalThis : window);
