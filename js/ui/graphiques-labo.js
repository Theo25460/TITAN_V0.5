/* TITAN · Les graphiques du laboratoire (mission N7, écrans HUMAN DESIGN III). Ils ne se chargent qu'avec lui.
   Même contrat que js/ui/graphiques.js : une phrase, trois repères d'axe au plus, chaque valeur lue au toucher, au survol ou au clavier,
   et un tableau. Une seule teinte par dessin ; une période d'avant se reconnaît à sa forme, jamais à sa seule couleur. */
(function (root) {
  "use strict";
  const UI = root.TitanUI;
  const { ecrire, texte, cadreGraphique } = UI;
  const r1 = (n) => Math.round(n * 10) / 10;
  const t = (cle, v) => texte(`laboratoire.graphiques.${cle}`, v);
  const minutes = (unite) => /^min\/|^allure/.test(unite || "");

  /** Un à trois nombres ronds entre deux valeurs. Une allure compte en secondes rondes : 5:30, 5:45, 6:00. */
  function gradins(min, max, unite = "") {
    if (!(max > min)) return [min];
    const k = minutes(unite) ? 60 : 1, a = min * k, b = max * k, pas = k === 60 ? [1, 2, 5, 10, 15, 20, 30, 60, 120, 300, 600, 1800] : [];
    if (k === 1) for (let e = Math.floor(Math.log10((b - a) / 3)) - 1; pas.length < 12; e++) pas.push(...[1, 2, 5].map((m) => m * 10 ** e));
    for (const p of pas) {
      const debut = Math.ceil(a / p - 1e-9), fin = Math.floor(b / p + 1e-9);
      if (fin - debut <= 2) return fin < debut ? [(a + b) / 2 / k] : Array.from({ length: fin - debut + 1 }, (_, i) => Number((((debut + i) * p) / k).toPrecision(12)));
    }
    return [(a + b) / 2 / k];
  }

  /** L'échelle d'un dessin : du plus petit au plus grand, avec un peu d'air. mieux « bas » : une allure plus rapide se lit plus haut. */
  function echelle(valeurs, { inverse = false, air = 0.12 } = {}) {
    const v = valeurs.filter((x) => typeof x === "number" && Number.isFinite(x));
    if (!v.length) return { min: 0, max: 1, y: () => 50 };
    const bas = Math.min(...v), haut = Math.max(...v), marge = (haut - bas) * air, min = bas - marge, max = haut + marge;
    return { min, max, y: (x) => { const p = max > min ? (x - min) / (max - min) : 0.5; return r1((inverse ? p : 1 - p) * 100); } };
  }
  const lignesY = (e, unite, ecrireY) => `<div class="gr-grille" aria-hidden="true">${gradins(e.min, e.max, unite).map((v) => `<i style="top:${e.y(v)}%"><span class="gr-y">${ecrire(ecrireY(v))}</span></i>`).join("")}</div>`;
  const svg = (dedans) => (dedans ? `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">${dedans}</svg>` : "");
  const couleur = (famille) => (famille ? ` data-famille="${UI.famille(famille)}"` : "");
  const trait = (points) => points.map(([x, y]) => `${x} ${y}`).join(" ");

  /** Chaque séance à sa date. mediane : le niveau du moment ; bande : où tombent quatre séances sur cinq. jalons : le début d'un cycle.
      Sans médiane (trop peu de séances), des points seulement. reperes : [{ t, texte }], des dates sous le dessin. */
  function nuage({ phrase = "", nom = phrase, detail = "", points, mediane = [], bande = null, de, a, mieux = "haut", unite = "", format, court = format, libelles, reperes = [], jalons = [], famille = "", niveau = 2, tableau = true }) {
    const x = (quand) => r1(a > de ? Math.min(100, Math.max(0, ((quand - de) / (a - de)) * 100)) : 50);
    const e = echelle([...points.map((p) => p.v), ...(bande ? mediane.flatMap((p) => [p.v - bande, p.v + bande]) : [])], { inverse: mieux === "bas" });
    const haut = mediane.map((p) => [x(p.t), e.y(p.v + (bande || 0))]), bas = mediane.map((p) => [x(p.t), e.y(p.v - (bande || 0))]).reverse();
    const dessine = `${bande && mediane.length > 1 ? `<polygon class="gr-bande" points="${trait([...haut, ...bas])}"/>` : ""}${mediane.length > 1 ? `<polyline points="${trait(mediane.map((p) => [x(p.t), e.y(p.v)]))}"/>` : ""}`;
    const note = (p, cote) => `<span class="gr-note ${cote}" style="left:${x(p.t)}%;top:${e.y(p.v)}%" aria-hidden="true">${ecrire(court(p.v))}</span>`;
    const dessin = `${points.length ? lignesY(e, unite, court) : ""}${jalons.filter((j) => j.t > de && j.t < a).map((j) => `<i class="gr-jalon" style="left:${x(j.t)}%" aria-hidden="true"><span>${ecrire(j.texte)}</span></i>`).join("")}${svg(dessine)}${points.map((p) => `<i class="gr-p" style="left:${x(p.t)}%;top:${e.y(p.v)}%"></i>`).join("")}${mediane.length > 1 ? note(mediane[0], "debut") + note(mediane[mediane.length - 1], "fin") : ""}`;
    return cadreGraphique({ forme: "nuage", phrase, nom, niveau, detail, dessin, reperes: reperes.map((r, k) => ({ index: -1 - k, texte: r.texte })), position: (k) => x(k < 0 ? reperes[-1 - k].t : points[k].t), libelles, valeurs: points.map((p) => format(p.v)), lu: tableau, attrs: couleur(famille) });
  }

  /** Un an : une colonne par semaine, un jour par case, plus claire quand le temps est plus long. Un jour à venir n'a pas de case. */
  function annee({ phrase = "", nom = phrase, detail = "", semaines, libelles, valeurs, reperes = [], famille = "", niveau = 2, tableau = true }) {
    const force = (j) => (!j ? "" : !j.ids.length ? 0 : j.minutes < 30 ? 1 : j.minutes < 60 ? 2 : j.minutes < 90 ? 3 : 4), n = semaines.length;
    const dessin = `<div class="gr-annee" aria-hidden="true">${semaines.map((s) => `<span>${s.jours.map((j) => `<i data-force="${force(j)}"></i>`).join("")}</span>`).join("")}</div>`;
    return cadreGraphique({ forme: "annee", phrase, nom, niveau, detail, dessin, reperes, position: (k) => ((k + 0.5) / Math.max(1, n)) * 100, libelles, valeurs, lu: tableau, attrs: couleur(famille) });
  }

  /** Une barre par semaine et, derrière, la bande de l'habitude. Elle s'arrête là où il n'y a pas assez de semaines pour la connaître. */
  function charge({ phrase = "", nom = phrase, detail = "", barres, bande, libelles, format, court = format, reperes = [], famille = "", niveau = 2, tableau = true, dits = null }) {
    const n = barres.length, haut = UI.sommet(Math.max(0, ...barres.map((b) => b.valeur), ...bande.map((b) => b?.haut || 0))), y = (v) => r1(100 - (v / haut) * 100), centre = (k) => r1(((k + 0.5) / Math.max(1, n)) * 100), demi = r1(50 / Math.max(1, n));
    const morceaux = [];
    bande.forEach((b, k) => { if (!b) return; if (bande[k - 1]) morceaux[morceaux.length - 1].push(k); else morceaux.push([k]); });
    // Une semaine seule a sa propre largeur ; plusieurs se suivent de centre en centre.
    const polygone = (m) => { const xs = m.length > 1 ? m.map((k) => [centre(k), k]) : [[r1(centre(m[0]) - demi), m[0]], [r1(centre(m[0]) + demi), m[0]]]; return `<polygon class="gr-bande" points="${trait([...xs.map(([x, k]) => [x, y(bande[k].haut)]), ...xs.reverse().map(([x, k]) => [x, y(bande[k].bas)])])}"/>`; };
    const dessin = `<div class="gr-grille" aria-hidden="true">${[haut, haut / 2, 0].map((v) => `<i style="top:${y(v)}%"><span class="gr-y">${ecrire(court(v))}</span></i>`).join("")}</div>${svg(morceaux.map(polygone).join(""))}<div class="gr-serie" aria-hidden="true">${barres.map((b) => `<i class="gr-b${b.encours ? " ici" : ""}" style="height:${r1((b.valeur / haut) * 100)}%"></i>`).join("")}</div>`;
    return cadreGraphique({ forme: "charge", phrase, nom, niveau, detail, dessin, reperes, position: centre, libelles, valeurs: dits || barres.map((b) => format(b.valeur)), lu: tableau, attrs: couleur(famille) });
  }

  /** Une valeur par durée ou par pente. La période d'avant est en pointillé, ses points sont creux. xs : les abscisses, toujours écrites. */
  function courbes({ phrase = "", nom = phrase, detail = "", xs, series, mieux = "haut", unite = "", format, court = format, libelles, reperes = [], famille = "", niveau = 2, tableau = true }) {
    const n = xs.length, x = (k) => r1(n > 1 ? (k / (n - 1)) * 100 : 50), e = echelle(series.flatMap((s) => s.valeurs), { inverse: mieux === "bas" }), la = (v) => typeof v === "number" && Number.isFinite(v);
    const points = (s) => s.valeurs.flatMap((v, k) => (la(v) ? [[x(k), e.y(v)]] : [])), [ici, avant] = series;
    const dessin = `${lignesY(e, unite, court)}${svg(`${avant ? `<polyline class="attendu" points="${trait(points(avant))}"/>` : ""}<polyline points="${trait(points(ici))}"/>`)}${avant ? points(avant).map(([px, py]) => `<i class="gr-p avant" style="left:${px}%;top:${py}%"></i>`).join("") : ""}${points(ici).map(([px, py]) => `<i class="gr-p" style="left:${px}%;top:${py}%"></i>`).join("")}`;
    const legende = avant ? `<ul class="gr-legende t-legende" aria-hidden="true"><li><i></i>${ecrire(ici.nom)}</li><li><i class="avant"></i>${ecrire(avant.nom)}</li></ul>` : "";
    const dire = (k) => [la(ici.valeurs[k]) ? format(ici.valeurs[k]) : "", avant && la(avant.valeurs[k]) ? t("avant", { valeur: format(avant.valeurs[k]) }) : ""].filter(Boolean).join(", ") || texte("commun.aucuneMesure");
    return cadreGraphique({ forme: "courbes", phrase, nom, niveau, detail, dessin, reperes, position: x, libelles, valeurs: xs.map((_, k) => dire(k)), lu: tableau, attrs: couleur(famille) }).replace(/<\/figure>$/, `${legende}</figure>`);
  }

  /** Avant et après, ou un groupe par jour : tous les points, la moitié du milieu, et la médiane écrite. Plus à droite, c'est mieux. */
  function groupes({ phrase = "", detail = "", groupes: liste, format, mieux = "haut", famille = "", niveau = 2 }) {
    const e = echelle(liste.flatMap((g) => g.valeurs), { inverse: mieux !== "bas", air: 0.06 }), x = e.y, combien = (n) => texte("progres.seances", { n });
    return `<figure class="gr gr-groupes"${couleur(famille)}>${phrase ? `<h${niveau} class="t-section">${ecrire(phrase)}</h${niveau}>` : ""}${detail ? `<p class="t-secondaire">${ecrire(detail)}</p>` : ""}<ul>${liste.map((g) => { const [a, b] = [x(g.q1), x(g.q3)].sort((p, q) => p - q); return `<li><span class="t-etiquette">${ecrire(g.nom)}</span><span class="t-etiquette n">${ecrire(format(g.mediane))}</span><span class="t-legende">${ecrire(combien(g.valeurs.length))}</span><span class="piste" aria-hidden="true"><i class="bt50" style="left:${a}%;width:${r1(b - a)}%"></i>${g.valeurs.map((v) => `<i class="pt" style="left:${x(v)}%"></i>`).join("")}<i class="md" style="left:${x(g.mediane)}%"></i></span></li>`; }).join("")}</ul></figure>`;
  }

  /** Deux mesures d'une même séance, ou d'une même semaine. */
  function croise({ phrase = "", nom = phrase, detail = "", points, nomX, nomY, uniteX = "", unite = "", formatX, formatY, courtX = formatX, courtY = formatY, famille = "", niveau = 2, tableau = true }) {
    const tries = [...points].sort((p, q) => p.x - q.x || p.y - q.y), ex = echelle(tries.map((p) => p.x), { inverse: true, air: 0.06 }), ey = echelle(tries.map((p) => p.y));
    const dessin = `${lignesY(ey, unite, courtY)}${tries.map((p) => `<i class="gr-p" style="left:${ex.y(p.x)}%;top:${ey.y(p.y)}%"></i>`).join("")}`;
    const gx = gradins(ex.min, ex.max, uniteX), reperes = gx.map((v, index) => ({ index: -1 - index, texte: courtX(v) }));
    return cadreGraphique({ forme: "croise", phrase, nom, niveau, detail, dessin, reperes, position: (k) => (k < 0 ? ex.y(gx[-1 - k]) : ex.y(tries[k].x)), libelles: tries.map((p) => formatX(p.x)), valeurs: tries.map((p) => formatY(p.y)), lu: tableau, attrs: couleur(famille) })
      .replace(/<\/figure>$/, `<p class="t-legende" aria-hidden="true">${ecrire(t("axes", { x: nomX, y: nomY }))}</p></figure>`);
  }

  const api = { gradins, nuage, annee, charge, courbes, groupes, croise };
  root.TitanGraphiquesLabo = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window === "undefined" ? globalThis : window);
