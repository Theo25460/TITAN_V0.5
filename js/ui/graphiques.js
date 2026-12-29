/* TITAN · Les quatre graphiques de la charte, et pas un de plus : crête, barres, ligne, programme.
   Chacun a une phrase de réponse, trois repères d'axe au plus, sa valeur au toucher, au survol ou au clavier, et un tableau
   pour les lecteurs d'écran. Les formes s'étirent, les textes jamais : ils sont en HTML, à côté du dessin. */
(function (root) {
  "use strict";
  const UI = root.TitanUI;
  const { esc, ecrire, texte } = UI;
  const r1 = (n) => Math.round(n * 10) / 10;
  const nb = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const nombre = (v) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(v);

  /** Le haut de l'échelle : un nombre rond au moins égal au maximum. entier : le repère du milieu reste un nombre entier.
      @param {number} max @param {boolean} [entier] */
  function sommet(max, entier = false) {
    if (!(max > 0)) return 1;
    const p = 10 ** Math.floor(Math.log10(max));
    for (const k of [1, 1.2, 1.6, 2, 3, 4, 5, 6, 8, 10, 12]) {
      const haut = Number((k * p).toPrecision(3));
      if (haut >= max - 1e-9 && (!entier || haut <= 1 || Number.isInteger(haut / 2))) return haut;
    }
    return 10 * p;
  }

  const titre = (phrase, niveau) => (phrase ? `<h${niveau} class="t-section">${ecrire(phrase)}</h${niveau}>` : "");
  /** Les valeurs, une ligne par période (ou par sport). La bulle du graphique lit les mêmes cellules.
      tableau: false, dans chaque graphique : la page ouvre elle-même ce tableau d'un toucher, un lecteur d'écran ne l'entend pas deux fois. */
  const tableau = (nom, libelles, valeurs, lu = true, colonne = texte("commun.periode")) => `<div class="hors-ecran"${lu ? "" : " hidden"}><table><caption>${esc(nom)}</caption><thead><tr><th scope="col">${esc(colonne)}</th><th scope="col">${esc(texte("commun.valeur"))}</th></tr></thead><tbody>${libelles.map((l, k) => `<tr><th scope="row">${esc(l)}</th><td>${esc(valeurs[k])}</td></tr>`).join("")}</tbody></table></div>`;
  /** Un curseur invisible posé sur le dessin : le doigt, la souris, les flèches et un lecteur d'écran lisent la même valeur. k : celle du départ. */
  const lecture = (nom, libelles, valeurs, k = libelles.length - 1) => {
    const n = libelles.length;
    if (!n) return "";
    return `<input type="range" class="gr-lecture" min="0" max="${n - 1}" step="1" value="${k}" aria-label="${esc(nom)}" aria-valuetext="${esc(`${libelles[k]}, ${valeurs[k]}`)}"><span class="gr-bulle t-secondaire" aria-hidden="true" hidden><b></b><span></span></span>`;
  };
  /** Trois repères au plus sous le dessin, centrés sur leur période sans sortir du cadre. */
  const axe = (reperes, position) => (reperes?.length ? `<div class="gr-x t-legende" aria-hidden="true">${reperes.slice(0, 3).map(({ index, texte: t }) => { const x = r1(position(index)); return `<span class="${x < 8 ? "debut" : x > 92 ? "fin" : ""}" style="left:${x}%">${ecrire(t)}</span>`; }).join("")}</div>` : "");
  const legendes = (libelles, n) => Array.from({ length: n }, (_, k) => String(libelles?.[k] ?? k + 1));
  const cadre = ({ forme, phrase, nom, niveau, detail = "", sens = "", dessin, reperes, position, libelles, valeurs, lu, attrs = "", depart }) =>
    `<figure class="gr gr-${forme}" data-graphique data-positions="${libelles.map((_, k) => r1(position(k))).join(" ")}"${attrs}>${titre(phrase, niveau)}${detail ? `<p class="t-secondaire">${ecrire(detail)}</p>` : ""}${sens ? `<p class="gr-sens t-legende">${ecrire(sens)}</p>` : ""}<div class="gr-cadre"><div class="gr-dessin">${dessin}</div>${lecture(phrase || nom, libelles, valeurs, depart)}</div>${axe(reperes, position)}${tableau(phrase || nom, libelles, valeurs, lu)}</figure>`;

  /** La crête : une barre fine par semaine, sa hauteur est le temps passé. La semaine en cours prend l'accent. Une semaine sans sport garde un
      point au sol : on lit le rythme, trous compris. La barre est un trait de largeur fixe : il ne se déforme pas quand le dessin s'étire. */
  /** recentes : combien de semaines, depuis la fin, prennent cette couleur. seul : le dessin et ses repères, sans curseur ni valeurs. Un lien qui l'entoure le nomme (l'Accueil). */
  function crete({ nom, phrase = "", detail = "", minutes, libelles, reperes = [], format = (m) => `${nombre(m)} min`, niveau = 2, pousse = false, tableau: lu = true, seul = false, recentes = 1, moyenne = 0 }) {
    const v = (minutes || []).map((m) => Math.max(0, nb(m))), n = v.length, L = 1000, H = 100;
    const pas = L / Math.max(1, n), max = Math.max(0, ...v);
    const barre = (m, k) => {
      const x = r1(pas * (k + 0.5)), ici = k >= n - recentes ? " ici" : "";
      return m ? `<path class="m${ici}" d="M${x} ${H}V${r1(H - (m / max) * 94)}"/>` : `<path class="v${ici}" d="M${x} 98v0"/>`;
    };
    const dessin = `<svg viewBox="0 0 ${L} ${H}" preserveAspectRatio="none" aria-hidden="true" focusable="false" style="--n:${n}">${v.map(barre).join("")}</svg>`;
    const lib = legendes(libelles, n), position = (k) => ((k + 0.5) * pas) / (L / 100);
    // La grande crête (les Statistiques) : la moyenne en pointillé, puis la plus haute période porte sa valeur : elle donne l'échelle.
    const haut = v.indexOf(max), dits = moyenne && max ? [haut] : [];
    const plus = moyenne && max ? `<i class="gr-moyenne" style="bottom:${r1((nb(moyenne) / max) * 94)}%"></i>${dits.map((k) => `<span class="gr-dit t-etiquette n${position(k) < 14 ? " debut" : position(k) > 86 ? " fin" : ""}" style="left:${r1(position(k))}%;bottom:${r1((v[k] / max) * 94)}%" aria-hidden="true">${ecrire(format(v[k]))}</span>`).join("")}` : "";
    if (seul) return `<span class="gr gr-crete${pousse ? " pousse" : ""}"><span class="gr-dessin">${dessin}</span>${axe(reperes, position).replace(/^<div|<\/div>$/g, (b) => b.replace("div", "span"))}</span>`;
    return cadre({ lu, forme: `crete${moyenne ? " gr-large" : ""}${pousse ? " pousse" : ""}`, phrase, nom, niveau, detail, dessin: dessin + plus, reperes, position, libelles: lib, valeurs: v.map((m) => format(m)) });
  }

  /** Les premières séances, chacune sa barre, puis la place des suivantes en pointillé. La valeur et le jour sont écrits. @param {{ faites: { valeur: number, texte: string, jour: string }[], reste: number }} o */
  function places({ faites, reste }) {
    const haut = Math.max(1, ...faites.map((x) => nb(x.valeur)));
    return `<ul class="gr-places">${faites.map((x) => `<li><span class="t-ligne n">${ecrire(x.texte)}</span><i style="block-size:${r1(Math.max(.06, nb(x.valeur) / haut) * 100)}%"></i><span class="t-secondaire">${ecrire(x.jour)}</span></li>`).join("")}${"<li class=\"libre\" aria-hidden=\"true\"><i></i></li>".repeat(reste)}</ul>`;
  }

  /** Les barres : une somme par période, depuis zéro. moyenne : un repère pointillé. dits : la lecture de chaque barre, quand un nombre ne suffit pas. enCours : la dernière période est pleine ; ici : une autre, par son rang. */
  function barres({ phrase, detail = "", valeurs, libelles, reperes = [], moyenne = null, unite = "", famille = "", format = null, enCours = true, ici = null, niveau = 2, tableau: lu = true, dits = null }) {
    const v = (valeurs || []).map((x) => Math.max(0, nb(x))), n = v.length, pleine = ici ?? (enCours ? n - 1 : -1);
    const dire = format || ((x) => `${nombre(x)}${unite ? ` ${unite}` : ""}`);
    const haut = sommet(Math.max(0, ...v, nb(moyenne)), v.every(Number.isInteger));
    const part = (x) => r1((x / haut) * 100);
    const dessin = `<div class="gr-grille" aria-hidden="true">${[haut, haut / 2, 0].map((t) => `<i style="bottom:${part(t)}%"><span class="gr-y">${ecrire(nombre(t))}</span></i>`).join("")}</div><div class="gr-serie" aria-hidden="true">${v.map((x, k) => `<i class="gr-b${k === pleine ? " ici" : ""}" style="height:${part(x)}%"></i>`).join("")}</div>${moyenne ? `<i class="gr-moyenne" style="bottom:${part(nb(moyenne))}%"></i>` : ""}`;
    return cadre({ lu, forme: "barres", phrase, niveau, detail, dessin, reperes, position: (k) => ((k + 0.5) / Math.max(1, n)) * 100, libelles: legendes(libelles, n), valeurs: dits || v.map((x) => dire(x)), attrs: famille ? ` data-famille="${UI.famille(famille)}"` : "" });
  }

  /** La ligne : une mesure dans le temps, premier et dernier points étiquetés (court : leur écriture, si elle est plus brève). inverse : moins, c'est mieux (une allure) ; ça monte, et sens le dit au-dessus du dessin.
      Une mesure absente (null) n'est pas un zéro : elle n'a pas de point et se lit « Aucune mesure ».
      attendu : une avance régulière, en pointillé ; la ligne part alors de zéro et n'a de point qu'à la fin. */
  function ligne({ phrase, detail = "", valeurs, libelles, reperes = [], famille = "", format = nombre, court = format, inverse = false, sens = "", niveau = 2, attendu = null, tableau: lu = true }) {
    const v = (valeurs || []).map((m) => (m === null || m === undefined || m === "" || !Number.isFinite(Number(m)) ? null : Number(m))), n = v.length;
    const points = v.flatMap((m, k) => (m === null ? [] : [{ m, k }])), mesures = points.map((p) => p.m), premier = points[0], dernier = points[points.length - 1];
    const bas = attendu ? 0 : Math.min(...mesures), haut = Math.max(...mesures, ...(attendu || [])), marge = attendu ? haut * 0.04 : (haut - bas) * 0.26 || 1; // la place d'une valeur écrite sous le point le plus bas
    const y = (x) => { const p = (x - bas + marge) / (haut - bas + 2 * marge); return r1((inverse ? p : 1 - p) * 100); };
    const x = (k) => (n > 1 ? (k / (n - 1)) * 100 : 100);
    // La première valeur s'écrit du côté où la courbe ne va pas, sinon la courbe la barre.
    const autre = premier && points.find((p) => p.m !== premier.m), descend = !!autre && y(autre.m) > y(premier.m);
    const dessin = dernier ? `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false"><polyline points="${points.map(({ m, k }) => `${r1(x(k))} ${y(m)}`).join(" ")}"/>${attendu ? `<polyline class="attendu" points="${attendu.map((m, k) => `${r1(x(k))} ${y(m)}`).join(" ")}"/>` : ""}</svg>${(attendu ? [dernier] : points).map((p) => `<i class="gr-p${p === dernier ? " ici" : ""}" style="left:${r1(x(p.k))}%;top:${y(p.m)}%"></i>`).join("")}<span class="gr-fin" style="top:${y(dernier.m)}%" aria-hidden="true">${ecrire(court(dernier.m))}</span>${attendu ? (Math.abs(y(attendu[n - 1]) - y(dernier.m)) > 10 ? `<span class="gr-fin attendu" style="top:${y(attendu[n - 1])}%" aria-hidden="true">${ecrire(court(attendu[n - 1]))}</span>` : "") : points.length > 1 ? `<span class="gr-debut${descend ? " haut" : ""}" style="top:${y(premier.m)}%" aria-hidden="true">${ecrire(court(premier.m))}</span>` : ""}` : "";
    return cadre({ lu, forme: "ligne", phrase, niveau, detail, sens, dessin, reperes, position: x, libelles: legendes(libelles, n), valeurs: v.map((m) => (m === null ? texte("commun.aucuneMesure") : format(m))), attrs: famille ? ` data-famille="${UI.famille(famille)}"` : "" });
  }

  /** Le programme : une ligne par sport, une colonne par semaine, quatre forces de couleur. Sous des signes, deux repères suffisent :
      le premier et le dernier. Une seule fois, dans les Statistiques. */
  function programme({ phrase, detail = "", lignes, libelles, valeurs = null, reperes = [], niveau = 2, tableau: lu = true }) {
    const force = (f) => Math.min(4, Math.max(0, Math.round(nb(f))));
    const n = libelles?.length || Math.max(0, ...lignes.map((l) => l.forces.length));
    const grille = `<div class="prog"${lu ? ' aria-hidden="true"' : ""}>${lignes.map((l) => `${l.icone ? UI.sport({ icone: l.icone, famille: l.famille }) : `<span class="t-etiquette">${ecrire(l.nom)}</span>`}<div data-famille="${UI.famille(l.famille)}"${lu ? "" : ` role="img" aria-label="${esc(l.dit || "")}"`}>${l.forces.map((f) => `<i data-force="${force(f)}"></i>`).join("")}</div>`).join("")}${reperes.length ? `<span></span>${axe(reperes.length > 2 && lignes[0]?.icone ? [reperes[0], reperes.at(-1)] : reperes, (k) => ((k + 0.5) / Math.max(1, n)) * 100)}` : ""}</div>`;
    const lib = legendes(libelles, n);
    return `<figure class="gr gr-programme">${titre(phrase, niveau)}${detail ? `<p class="t-secondaire">${ecrire(detail)}</p>` : ""}${grille}<div class="hors-ecran"${lu ? "" : " hidden"}><table><caption>${esc(phrase)}</caption><thead><tr><th scope="col">${esc(texte("commun.sport"))}</th>${lib.map((l) => `<th scope="col">${esc(l)}</th>`).join("")}</tr></thead><tbody>${lignes.map((l, i) => `<tr><th scope="row">${esc(l.nom)}</th>${l.forces.map((f, k) => `<td>${esc(valeurs?.[i]?.[k] ?? force(f))}</td>`).join("")}</tr>`).join("")}</tbody></table></div></figure>`;
  }

  /** Les parts : le signe du sport, son nom, sa valeur, et sa barre dessous, depuis zéro ; la plus longue prend toute la place. */
  function parts({ phrase, detail = "", lignes, niveau = 2, tableau: lu = true }) {
    const haut = Math.max(0, ...lignes.map((l) => nb(l.valeur)));
    const rangs = lignes.map((l) => `<div data-famille="${UI.famille(l.famille)}">${l.icone ? UI.icone(l.icone) : ""}<span class="t-ligne">${ecrire(l.nom)}</span><span class="t-ligne n">${ecrire(l.texte)}</span><i>${nb(l.valeur) > 0 ? `<b style="width:${r1((nb(l.valeur) / haut) * 100)}%"></b>` : ""}</i></div>`).join("");
    return `<figure class="gr gr-parts">${titre(phrase, niveau)}${detail ? `<p class="t-secondaire">${ecrire(detail)}</p>` : ""}<div class="parts"${lu ? ' aria-hidden="true"' : ""}>${rangs}</div>${tableau(phrase, lignes.map((l) => l.nom), lignes.map((l) => l.texte), lu, texte("commun.sport"))}</figure>`;
  }

  /** Les derniers résultats, le plus récent à droite : une case et sa lettre par match. La couleur ne dit rien que la lettre ne dise.
      sens : de quel côté est le dernier. */
  const bilan = ({ phrase, detail = "", sens = "", resultats, famille = "", niveau = 2 }) => `<figure class="gr gr-bilan"${famille ? ` data-famille="${UI.famille(famille)}"` : ""}>${titre(phrase, niveau)}${detail ? `<p class="t-secondaire">${ecrire(detail)}</p>` : ""}<ol class="bilan">${resultats.map((r) => `<li class="t-ligne" data-resultat="${esc(r.genre)}"><span aria-hidden="true">${ecrire(r.lettre)}</span><span class="hors-ecran">${ecrire(r.dit)}</span></li>`).join("")}</ol>${sens ? `<p class="gr-sens t-legende" aria-hidden="true">${ecrire(sens)}</p>` : ""}</figure>`;

  /** Kilomètre par kilomètre : une barre par ligne, plus longue quand il est plus rapide. Le plus rapide est plein, et dit.
      lignes : [{ nom, dit, temps, vitesse, rapide, monte }] */
  function kilometres({ lignes, famille = "", rapide = "" }) {
    const v = lignes.map((l) => l.vitesse), bas = Math.min(...v), haut = Math.max(...v);
    return `<ol class="kilometres"${famille ? ` data-famille="${UI.famille(famille)}"` : ""}>${lignes.map((l) => `<li data-km${l.rapide ? " data-rapide" : ""}><span class="t-secondaire" aria-hidden="true">${ecrire(l.nom)}</span><span class="t-etiquette n" aria-hidden="true">${ecrire(l.temps)}</span><span class="piste" aria-hidden="true"><i style="width:${haut > bas ? r1(34 + ((l.vitesse - bas) / (haut - bas)) * 66) : 80}%"></i></span>${lignes.some((x) => x.monte) ? `<span class="t-secondaire n" aria-hidden="true">${ecrire(l.monte || "")}</span>` : ""}<span class="hors-ecran">${esc([l.dit, l.temps, l.monte, l.rapide ? rapide : ""].filter(Boolean).join(", "))}</span></li>`).join("")}</ol>`;
  }

  if (typeof document !== "undefined") {
    const montrer = (figure, k) => {
      const ligneDuTableau = figure.querySelectorAll("tbody tr")[k], bulle = figure.querySelector(".gr-bulle"), curseur = figure.querySelector(".gr-lecture");
      if (!ligneDuTableau || !bulle || !curseur) return;
      const [periode, valeur] = ligneDuTableau.children;
      curseur.value = String(k);
      curseur.setAttribute("aria-valuetext", `${periode.textContent}, ${valeur.textContent}`);
      bulle.firstElementChild.textContent = valeur.textContent;
      bulle.lastElementChild.textContent = periode.textContent;
      const x = Number(figure.dataset.positions.split(" ")[k]);
      bulle.style.left = `${x}%`;
      bulle.classList.toggle("debut", x < 20);
      bulle.classList.toggle("fin", x > 80);
      bulle.hidden = false;
    };
    const cacher = (figure) => { const b = figure?.querySelector(".gr-bulle"); if (b) b.hidden = true; };
    const pointer = (e) => {
      const c = e.target;
      if (!(c instanceof HTMLInputElement) || !c.matches(".gr-lecture")) return;
      if (e.type === "pointermove" && e.pointerType !== "mouse" && !e.buttons) return;
      const figure = c.closest("[data-graphique]"), cadreDuDessin = figure.querySelector(".gr-dessin").getBoundingClientRect();
      const ici = ((e.clientX - cadreDuDessin.left) / cadreDuDessin.width) * 100;
      const positions = figure.dataset.positions.split(" ").map(Number);
      montrer(figure, positions.reduce((m, x, k) => (Math.abs(x - ici) < Math.abs(positions[m] - ici) ? k : m), 0));
    };
    document.addEventListener("pointerdown", pointer);
    document.addEventListener("pointermove", pointer);
    document.addEventListener("input", (e) => { if (e.target instanceof HTMLInputElement && e.target.matches(".gr-lecture") && !e.target.matches(":active")) montrer(e.target.closest("[data-graphique]"), Number(e.target.value)); });
    document.addEventListener("focusin", (e) => { if (e.target instanceof HTMLInputElement && e.target.matches(".gr-lecture:focus-visible")) montrer(e.target.closest("[data-graphique]"), Number(e.target.value)); });
    document.addEventListener("focusout", (e) => { if (e.target instanceof Element && e.target.matches(".gr-lecture")) cacher(e.target.closest("[data-graphique]")); });
    document.addEventListener("pointerout", (e) => { if (e.target instanceof Element && e.target.matches(".gr-lecture") && e.pointerType === "mouse" && document.activeElement !== e.target) cacher(e.target.closest("[data-graphique]")); });
  }

  /* Le laboratoire (N7) a ses propres formes, chargées avec lui (js/ui/graphiques-labo.js) : même cadre, même lecture, même tableau. */
  const cadreGraphique = cadre;
  Object.assign(UI, { sommet, crete, places, barres, parts, ligne, bilan, programme, kilometres, cadreGraphique });
  if (typeof module !== "undefined") module.exports = { sommet, crete, places, barres, parts, ligne, bilan, programme, kilometres, cadreGraphique };
})(typeof window === "undefined" ? globalThis : window);
