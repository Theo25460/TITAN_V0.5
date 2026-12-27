/* TITAN · La séance d'un coach, vue du Planning (F3). Sa fiche : le titre et les consignes du coach, le jour, le sport. Les consignes se
   lisent quand la fiche s'ouvre et ne restent pas sur l'appareil (js/app/coach-memoire.js). Quand la personne a déjà ce sport ce jour-là,
   elle choisit : garder les deux, ou remplacer la sienne. Rien ne se perd sans elle, et la séance du coach garde son titre. */
(function (root) {
  "use strict";
  const UI = root.TitanUI;
  const { esc, ecrire, texte } = UI;
  const T = (cle, v) => texte(`planning.deCoach.${cle}`, v);
  const F = () => root.TitanFormat, S = () => root.TitanSports, D = () => root.TitanData, M = () => root.TitanCoachMemoire, P = () => root.TitanPrevision;
  const PAGES = 4;
  const majuscule = (s) => s.charAt(0).toLocaleUpperCase("fr-FR") + s.slice(1);
  const jourLong = (k) => new Date(`${k}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }).replace(/ 1 /, " 1er ");
  const aujourdhui = () => F().dateKey(new Date());
  const jourDe = (t) => t.moved_date || t.planned_date;
  /** « Footing, 45 min » : la séance de la personne, telle que son planning la nomme. */
  const nommer = (p) => [p.note || S().label(p.sport), p.km ? F().distance(p.km) : p.minutes ? F().duration(p.minutes) : ""].filter(Boolean).join(", ");

  /** Ce sport est déjà prévu ce jour-là : une réponse par séance de la personne, et d'abord celle qui ne touche à rien. */
  function question(t, autres) {
    const chaque = (p) => P().chaqueSemaine(root.state?.user?.schedule || {}, p.id);
    return { titre: T("dejaCeSport", { jour: jourLong(jourDe(t)) }), actif: "", espace: "planning", options: [
      { id: "garder", libelle: T("garder"), note: T("garderDetail") },
      ...autres.map((p) => ({ id: p.id, libelle: T("remplacer", { quoi: nommer(p) }), ...(chaque(p) ? { note: texte("planning.cetteFois") } : {}) })),
    ] };
  }
  /** Une séance acceptée prend son jour. choisir pose la question, et encore() dit que le même compte est toujours là. Fermer la question
      sans répondre garde les deux. Rend ce que la page doit dire, ou "". */
  async function ranger(compte, t, { choisir = UI.choisir, encore = () => true } = {}) {
    const jour = jourLong(jourDe(t));
    let { etat, autres } = M().place(compte, t), prise = null;
    if (etat === "occupee") {
      const reponse = await choisir(question(t, autres));
      if (!encore()) return "";
      // Le planning a pu changer pendant la question : seule une séance encore là se remplace.
      prise = M().place(compte, t).autres.find((p) => p.id === reponse) || null;
    }
    const dit = M().poser(compte, t, { remplace: prise?.id || "" });
    return prise && dit === "posee" ? T("remplacee", { seance: t.title, quoi: nommer(prise) }) : texte(`coach.seances.${dit}`, { jour });
  }

  /** Les consignes, telles que le coach les a écrites, lues maintenant. null : cette séance n'est plus dans le suivi. */
  async function consignes({ lien, id }) {
    for (let page = 0, offset = 0; page < PAGES; page++) {
      const { data, error } = await root.titanClient.rpc("titan_coach_portal", { p_action: "assignments", p_data: { link_id: lien, offset } });
      if (error) throw error;
      const rows = Array.isArray(data?.rows) ? data.rows : [], t = rows.find((x) => x.id === id);
      if (t) return String(t.instructions || "").trim();
      offset += rows.length;
      if (!rows.length || offset >= Number(data?.total || 0)) break;
    }
    return null;
  }

  const contenu = (s, jour) => `<p class="t-texte">${ecrire(`${majuscule(jourLong(jour))}, ${S().label(s.sport).toLocaleLowerCase("fr-FR")}`)}</p>
    ${UI.rangee({ visuel: `<span class="av pl-coach" aria-hidden="true">${esc(Array.from(s.coach || "?")[0].toLocaleUpperCase("fr-FR"))}</span>`, titre: s.coach || T("tonCoach"), detail: T("voirAvec"), href: "/coaching", attrs: { "data-vers-coach": true } })}
    <section class="pl-consignes" aria-label="${esc(T("consignes"))}" aria-live="polite" data-consignes>${UI.squelette({ nombre: 1 })}</section>`;
  function actions(s, prevue, jour, autres) {
    if (s.etat === "proposed") return UI.bouton({ libelle: T("repondre"), href: "/coaching" });
    const { demarrer } = root.TitanPrevoir.liens(prevue || { sport: s.sport });
    return `${jour === aujourdhui() ? UI.bouton({ libelle: texte("planning.demarrer"), seance: true, href: demarrer.href, attrs: demarrer.attrs }) : ""}${prevue ? UI.bouton({ libelle: T("changer"), genre: "second", attrs: { "data-changer": true } }) : ""}${autres.map((p) => UI.bouton({ libelle: T("remplacer", { quoi: nommer(p) }), genre: "second", attrs: { "data-remplacer": p.id } })).join("")}${autres.length ? UI.bouton({ libelle: T("garder"), genre: "second", attrs: { "data-garder": true } }) : ""}`;
  }

  /** seance : ce que la mémoire en sait ({ id, lien, titre, sport, jour, etat, coach }). prevue : sa ligne du planning, quand elle en a une ;
      changer(prevue) ouvre alors la feuille du Planning. */
  function ouvrir({ seance: s, prevue = null, changer = null, encore = () => true, surFin = null }) {
    const compte = D().owner(), jour = prevue?.jour || s.jour, t = { id: s.id, link_id: s.lien, title: s.titre, sport: s.sport, planned_date: s.jour };
    const autres = !prevue && s.etat === "accepted" ? M().place(compte, t).autres : [];
    const d = UI.feuille({ titre: s.titre, espace: "planning", contenu: contenu(s, jour), pied: actions(s, prevue, jour, autres), surFermeture: surFin });
    d.setAttribute("data-fiche-coach", s.id);
    const zone = d.querySelector("[data-consignes]");
    async function lire() {
      zone.innerHTML = UI.squelette({ nombre: 1 });
      let lu, rate = false;
      try { lu = await consignes(s); } catch { rate = true; }
      if (!d.open || !encore()) return;
      zone.innerHTML = rate ? `<p class="t-secondaire">${ecrire(T("panne"))}</p>${UI.bouton({ libelle: texte("commun.reessayer"), genre: "texte", petit: true, attrs: { "data-relire-consignes": true } })}`
        : lu ? `<h3 class="t-ligne">${ecrire(T("consignes"))}</h3><p class="t-texte">${ecrire(lu)}</p>` : `<p class="t-secondaire">${ecrire(T(lu === null ? "partie" : "sansConsigne"))}</p>`;
    }
    d.addEventListener("click", (e) => {
      const b = e.target instanceof Element ? e.target.closest("[data-relire-consignes], [data-changer], [data-remplacer], [data-garder], [data-demarrer]") : null;
      if (!(b instanceof HTMLElement)) return;
      if (!encore()) return void d.close();
      if ("relireConsignes" in b.dataset) return void lire();
      if (b.dataset.demarrer) return void root.TitanPrevoir.confier(b.dataset, compte);
      const quoi = b.dataset.remplacer;
      d.close();
      if ("garder" in b.dataset) return void UI.message({ texte: texte(`coach.seances.${M().poser(compte, t)}`, { jour: jourLong(jour) }) });
      if (!quoi) return void changer?.(prevue);
      const prise = M().place(compte, t).autres.find((p) => p.id === quoi);
      if (prise && M().poser(compte, t, { remplace: quoi }) === "posee") UI.message({ texte: T("remplacee", { seance: s.titre, quoi: nommer(prise) }) });
    });
    void lire();
    return d;
  }

  root.TitanCoachFiche = { question, ranger, consignes, ouvrir };
  if (typeof module !== "undefined") module.exports = root.TitanCoachFiche;
})(typeof window === "undefined" ? globalThis : window);
