/* TITAN · Les pièces des écrans du coaching (HUMAN DESIGN III, lot L8) : portrait, dates, champs, choix, volets, tableaux de valeurs.
   Des valeurs entrent, du HTML sort. Aucun appel, aucun droit. Les jours s'écrivent dans l'heure de la personne qui lit. */
(function (root) {
  "use strict";
  const UI = root.TitanUI;
  const { esc, ecrire, icone, bouton, attributs } = UI;
  const T = (cle, v) => UI.texte(`coach.${cle}`, v);
  const F = () => root.TitanFormat, SP = () => root.TitanSports, N = () => root.TitanNouvelle;
  const majuscule = (s) => s.charAt(0).toLocaleUpperCase("fr-FR") + s.slice(1);
  /** Un jour nu (« 2026-12-24 ») se lit à midi : aucun fuseau ne le fait glisser sur la veille. */
  const quand = (v) => new Date(/^\d{4}-\d{2}-\d{2}$/.test(String(v)) ? `${v}T12:00:00` : v);
  const premier = (s) => s.replace(/^1 /, "1er ").replace(/ 1 /, " 1er ");
  /** « 24 décembre », avec l'année quand ce n'est plus celle-ci. */
  function jour(v) {
    const d = quand(v);
    if (Number.isNaN(d.getTime())) return "";
    return premier(d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }) }));
  }
  /** « samedi 26 décembre » : le jour d'une séance prévue. */
  const jourLong = (v) => { const d = quand(v); return Number.isNaN(d.getTime()) ? "" : premier(d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })); };
  /** « demain », « samedi 26 décembre » : une séance prévue ; « hier », « mardi », « 12 sept. » : une séance faite. */
  function prevu(v) {
    const j = Math.round((F().weekStart ? new Date(quand(v)).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0) : 0) / F().DAY);
    return j === 0 ? T("aujourdhui") : j === 1 ? T("demain") : jourLong(v);
  }
  /** Un jour passé. À moins de six mois, l'année n'apprend rien : « 29 déc. » se lit en janvier. */
  const passe = (v) => { const d = quand(v), n = F().daysSince(d); return n !== null && n >= 7 && n < 180 ? premier(d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" })) : F().relativeDay(d); };
  /** « Hier à 18:42 » : l'heure d'un message. */
  const heure = (v) => T("le", { jour: majuscule(passe(v)), heure: F().time(v).replace(/^0/, "") });

  /** L'autre personne d'un lien : sa montagne, la même que dans la Communauté ; sans identifiant, son initiale. */
  const portrait = (nom, taille = "", id = null) => (id ? `<img class="av${taille ? ` ${taille}` : ""}" src="${root.TitanCime.image(id)}" alt="" width="44" height="44" decoding="async">` : `<span class="av cm-lettre${taille ? ` ${taille}` : ""}" aria-hidden="true">${esc((Array.from(String(nom || "").trim())[0] || "T").toLocaleUpperCase("fr-FR"))}</span>`);
  const sport = (id, cadre = false) => UI.sport({ icone: SP().iconOf(id), famille: SP().familyOf(id), cadre });
  const nomSport = (id) => (id ? SP().label(id) : T("tousSports"));
  /** « 8 km, 45 min » : la mesure et la durée d'une séance partagée. */
  function mesure(l) {
    const duree = root.TitanTraining?.duration?.(l), dit = l.unit === "km" ? F().distance(l.val) : l.unit === "min" ? F().duration(l.val) : F().quantity(l.val, l.unit).trim();
    return [dit === "—" ? "" : dit, duree && l.unit !== "min" ? F().duration(duree) : ""].filter(Boolean).join(", ");
  }

  /* ---------- Ce qui se lit ---------- */
  const section = (titre, contenu, { attrs = {}, fin = "", niveau = 2, etat = "" } = {}) => `<section class="co-bloc"${attributs(attrs)}><div class="cm-ligne-tete"><h${niveau} class="t-section">${ecrire(titre)}</h${niveau}>${etat ? `<span class="t-secondaire" role="status">${ecrire(etat)}</span>` : ""}${fin}</div>${contenu}</section>`;
  const phrase = (dit, attrs = {}) => `<p class="t-secondaire"${attributs(attrs)}>${ecrire(dit)}</p>`;
  const texteLong = (dit, attrs = {}) => `<p class="t-texte co-consignes"${attributs(attrs)}>${ecrire(dit)}</p>`;
  /** L'état d'une proposition, d'un changement ou d'un suivi : un mot, jamais une couleur seule. */
  const TONS = { wait: "attente", warn: "attente", done: "fait", ok: "fait", attente: "attente", avenir: "avenir", fait: "fait" };
  const etat = (dit, ton = "", attrs = {}) => `<span class="co-etat t-etiquette"${TONS[ton] ? ` data-ton="${TONS[ton]}"` : ""}${attributs(attrs)}>${ecrire(dit)}</span>`;
  /** lignes : [nom, valeur, attributs]. */
  const valeurs = (lignes, attrs = {}) => (lignes.length ? `<dl class="co-valeurs"${attributs(attrs)}>${lignes.map(([nom, dit, a]) => `<div${attributs(a || {})}><dt class="t-secondaire">${ecrire(nom)}</dt><dd class="t-texte">${ecrire(dit)}</dd></div>`).join("")}</dl>` : "");
  /** Un vrai tableau, qui défile seul s'il est trop large. colonnes : les titres ; lignes : [titre de ligne, …cases], attributs. */
  function tableau({ titre, colonnes, lignes, attrs = {}, cache = false }) {
    return `<div class="co-defile" tabindex="0" role="region" aria-label="${esc(titre)}"><table class="co-valeurs-table"${attributs(attrs)}><caption class="${cache ? "hors-ecran" : "t-secondaire"}">${ecrire(titre)}</caption><thead><tr>${colonnes.map((c) => `<th scope="col" class="t-legende">${ecrire(c)}</th>`).join("")}</tr></thead><tbody>${lignes.map((l) => `<tr${attributs(l.attrs || {})}>${l.cases.map((c, i) => { const v = typeof c === "object" ? c : { dit: c }; return `<${i ? "td" : 'th scope="row"'}${attributs(v.attrs || {})}>${ecrire(v.dit)}${v.note ? `<small class="t-legende">${ecrire(v.note)}</small>` : ""}</${i ? "td" : "th"}>`; }).join("")}</tr>`).join("")}</tbody></table></div>`;
  }
  const liste = (rangees, attrs = {}) => `<ul class="cm-liste"${attributs(attrs)}>${rangees.map((r) => `<li>${r}</li>`).join("")}</ul>`;
  const boutons = (...b) => (b.filter(Boolean).length ? `<div class="cm-boutons">${b.filter(Boolean).join("")}</div>` : "");
  const petit = (libelle, attrs, genre = "second") => bouton({ libelle, genre, petit: true, attrs });
  const panne = (dit, attrs) => `<div class="cm-panne" role="status"><p class="t-texte">${ecrire(dit)}</p>${bouton({ libelle: UI.texte("commun.reessayer"), genre: "second", petit: true, attrs })}</div>`;
  const sablier = (nombre = 2) => UI.squelette({ nombre });

  /* ---------- Ce qui s'écrit ---------- */
  const champ = ({ id, nom = id, libelle, valeur = "", type = "text", gris = "", max = null, requis = false, vide = "", attrs = {} }) => UI.champ({ id, libelle, valeur, gris, type, taille: "texte", clavier: "text", attrs: { name: nom, maxlength: max, required: requis, "data-vide": vide || null, ...attrs } });
  const date = ({ id, nom = id, libelle, valeur = "", min = null, max = null, requis = true, attrs = {} }) => champ({ id, nom, libelle, valeur, type: "date", requis, vide: T("erreurs.date"), attrs: { min, max, ...attrs } });
  const zone = ({ id, nom = id, libelle, valeur = "", gris = "", max = 2000, requis = false, vide = "", lignes = 4 }) => `<div class="co-zone"><label class="t-secondaire" for="${esc(id)}">${ecrire(libelle)}</label><textarea class="cm-texte t-texte" id="${esc(id)}" name="${esc(nom)}" rows="${lignes}" maxlength="${max}"${requis ? " required" : ""}${vide ? ` data-vide="${esc(vide)}"` : ""}${gris ? ` placeholder="${esc(gris)}"` : ""}>${esc(valeur)}</textarea></div>`;
  /** Une réponse dans une feuille, gardée dans un champ caché : la rangée dit ce qui est choisi. options : [{ id, libelle }] ou « sports ». */
  function selecteur({ nom, libelle, valeur = "", options = null, tous = "", attrs = {} }) {
    const dit = options ? options.find((o) => o.id === valeur)?.libelle || options[0]?.libelle || "" : valeur ? nomSport(valeur) : tous || T("choisir");
    return `<div class="co-choix"><input type="hidden" name="${esc(nom)}" value="${esc(valeur)}"${attributs(attrs)}><button type="button" class="lig" data-champ="${esc(nom)}"${options ? ` data-options="${esc(JSON.stringify(options))}"` : ` data-sports="${esc(tous)}"`} aria-haspopup="dialog"><span class="c"><span class="t-secondaire">${ecrire(libelle)}</span><span class="t-ligne" data-dit>${ecrire(dit)}</span></span>${icone("chevronDown", "fin")}</button></div>`;
  }
  /** Le même choix peut se répéter dans un formulaire (une séance, une autre) : chaque répétition porte data-rang. */
  function regler(forme, nom, valeur, dit) {
    const cache = forme.querySelector(`input[name="${CSS.escape(nom)}"]`), b = forme.querySelector(`[data-champ="${CSS.escape(nom)}"]`);
    if (!cache || !b) return;
    cache.value = valeur;
    b.querySelector("[data-dit]").innerHTML = ecrire(dit);
    cache.dispatchEvent(new Event("change", { bubbles: true }));
  }
  /** Écoute les choix d'un formulaire. ouvrir : la même question que le reste de la page, pour qu'un changement de compte la ferme. */
  function brancherChoix(forme, { choisir = UI.choisir, suivre = (d) => d } = {}) {
    forme.addEventListener("click", async (e) => {
      const b = e.target instanceof Element ? e.target.closest("[data-champ]") : null;
      if (!(b instanceof HTMLElement) || b.disabled) return;
      const chez = b.closest("[data-rang]") || forme, nom = b.dataset.champ, cache = chez.querySelector(`input[name="${CSS.escape(nom)}"]`), titre = b.querySelector(".t-secondaire").textContent;
      if (b.dataset.options) {
        const options = JSON.parse(b.dataset.options), r = await choisir({ titre, options, actif: cache.value });
        if (r !== null && chez.isConnected) regler(chez, nom, r, options.find((o) => o.id === r)?.libelle || "");
        return;
      }
      const poser = (id) => { if (chez.isConnected) { regler(chez, nom, id, id ? nomSport(id) : b.dataset.sports); b.focus?.({ preventScroll: true }); } };
      const miens = [...new Set([cache.value, "running", "cycling", "muscu_gym", "swimming", "trail"])].filter((id) => id && root.SPORTS_CONFIG?.[id]);
      const r = await choisir({ titre, actif: cache.value || "tous", options: [...(b.dataset.sports ? [{ id: "tous", libelle: b.dataset.sports }] : []), ...miens.map((id) => ({ id, libelle: nomSport(id), visuel: sport(id) })), { id: "autre", libelle: T("autreSport"), visuel: icone("search") }] });
      if (r === null || !chez.isConnected) return;
      if (r === "autre") return void requestAnimationFrame(() => { if (chez.isConnected) suivre(N().tous({ choisir: poser })); });
      poser(r === "tous" ? "" : r);
    });
    forme.addEventListener("titan:choix", (e) => {
      const cache = e.target instanceof Element ? e.target.closest("[data-note]")?.querySelector("input[type=hidden]") : null;
      if (cache instanceof HTMLInputElement) { cache.value = /** @type {CustomEvent} */ (e).detail.choix; cache.dispatchEvent(new Event("change", { bubbles: true })); }
    });
  }
  /** Une question à réponses courtes, gardée dans un champ caché : rien n'est coché d'avance. */
  const reponse = ({ nom, libelle, detail = "", valeur = "", options, liste = false }) => `<div class="cm-groupe co-note" data-note="${esc(nom)}"><p class="t-ligne">${ecrire(libelle)}</p>${detail ? `<p class="t-secondaire">${ecrire(detail)}</p>` : ""}<input type="hidden" name="${esc(nom)}" value="${esc(valeur)}">${UI.choix({ nom: libelle, actif: String(valeur || ""), options, liste })}</div>`;
  const note = ({ nom, libelle, valeur = "", notes = [1, 2, 3, 4, 5] }) => reponse({ nom, libelle, valeur, options: notes.map((n) => ({ id: String(n), libelle: String(n) })) });
  /** Les choix d'un cycle : ses semaines, les jours, les lundis où il peut commencer. */
  const semaines = (n) => Array.from({ length: Math.max(1, n) }, (_, i) => ({ id: String(i + 1), libelle: T("semaineN", { n: i + 1 }) }));
  const jours = () => Array.from({ length: 7 }, (_, i) => ({ id: String(i + 1), libelle: majuscule(new Date(2024, 0, 1 + i).toLocaleDateString("fr-FR", { weekday: "long" })) }));
  const lundis = (dates) => dates.map((d) => ({ id: d, libelle: majuscule(jourLong(d)) }));
  /** Le nom, le sport, le jour et les consignes d'une séance. depuis : le premier jour possible, compté à partir d'aujourd'hui. */
  function champsSeance({ title = "", sport: id = "running", planned_date: le = "", instructions = "" } = {}, { depuis = -7 } = {}) {
    const dans = (n) => F().dateKey(F().addDays(new Date(), n));
    return `${champ({ id: "co-nom", nom: "title", libelle: T("seance.nom"), valeur: title, gris: T("seance.nomExemple"), max: 100, requis: true, vide: T("erreurs.nom") })}${selecteur({ nom: "sport", libelle: T("seance.sport"), valeur: id })}${date({ id: "co-jour", nom: "planned_date", libelle: T("seance.jour"), valeur: le, min: dans(depuis), max: dans(366) })}${zone({ id: "co-consignes", nom: "instructions", libelle: T("seance.consignes"), valeur: instructions, gris: T("seance.consignesExemple") })}`;
  }
  const interrupteur = ({ nom, libelle, detail = "", coche = false, attrs = {} }) => UI.interrupteur({ libelle, detail, coche, attrs: { name: nom, ...attrs } });

  root.TitanCoachUI = { T, majuscule, quand, jour, jourLong, prevu, passe, heure, portrait, sport, nomSport, mesure, section, phrase, texteLong, etat, valeurs, tableau, liste, boutons, petit, panne, sablier, champ, date, zone, selecteur, regler, brancherChoix, reponse, note, semaines, jours, lundis, champsSeance, interrupteur };
  if (typeof module !== "undefined") module.exports = root.TitanCoachUI;
})(typeof window === "undefined" ? globalThis : window);
