/* TITAN · « Reprendre sa semaine » et « Écrire à partir du bilan » (F9). Le coach retrouve les séances qu'il a proposées, sept jours plus tard, les
   change s'il veut, et les envoie ensemble. Un message peut partir de trois faits de la semaine ou du bilan : le coach les relit, les change,
   et l'envoie lui-même. Les règles sont dans js/core/coach-reprise.js ; ici, on montre et on demande. */
(root => (root.TitanCoachModules ||= []).push((C) => {
  "use strict";
  const { T, F, UI, lectures: L } = C, P = root.TitanCoachUI, TB = root.TitanCoachTableau, R = root.TitanCoachReprise;
  const { ecrire } = UI;
  /** « du 11 au 17 janvier », « du 28 décembre au 3 janvier ». */
  const entre = ({ du, au }) => { const a = P.jour(du), b = P.jour(au), mois = b.replace(/^\S+/, ""); return T("mot.entre", { du: a.endsWith(mois) ? a.slice(0, -mois.length) : a, au: b }); };
  const plus = (s) => ({ du: F().dateKey(F().addDays(TB.midi(s.du), 7)), au: F().dateKey(F().addDays(TB.midi(s.au), 7)) });
  const taches = (l) => L.connu(l.id)?.taches || null;

  /* ---------- Trois faits, en mots ---------- */
  const DITS = {
    seances: (f) => (!f.n ? T("mot.aucune") : [T("bilan.seances", { n: f.n }), f.minutes === null ? "" : f.notees < f.n ? T("mot.dureePartielle", { duree: F().duration(f.minutes), n: f.notees }) : F().duration(f.minutes)].filter(Boolean).join(", ")),
    prevu: (f) => T("mot.prevu", { dit: T("tableau.faites", { n: f.faites, de: f.sur }) }),
    effort: (f) => `${T(f.n > 1 ? "mot.effortMoyen" : "mot.effort", { note: F().number(f.moyenne, 1) })}${f.n < f.de ? `, ${T("mot.effortNote", { n: f.n })}` : ""}`,
    derniere: (f) => T("mot.derniere", { seance: [P.nomSport(f.seance.sport), P.mesure(f.seance).split(", ")[0]].filter(Boolean).join(" "), jour: P.jourLong(f.seance.date) }),
    jours: (f) => T("mot.jours", { n: f.n }),
  };
  const enMots = (tete, faits) => (faits.length ? [tete, ...faits.map((f) => `- ${DITS[f.quoi](f)}`)].join("\n") : "");
  /** La semaine que l'on vient de reprendre, avec les nombres que le tableau montre pour elle. */
  function motDeSemaine(l, quelle, rows) {
    const s = L.connu(l.id)?.semaines, w = R.semaines()[quelle], passee = quelle === "passee", v = s ? TB.semaineDe(s.rows, passee ? 1 : 0) : null, p = passee ? TB.prevuPasse(rows) : TB.prevu(rows);
    const siennes = s ? s.rows.filter((x) => { const j = F().dateKey(root.TitanTraining.at(x)); return j >= w.du && j <= w.au; }) : [];
    return enMots(T(passee ? "mot.semaine" : "mot.semaineEnCours", { entre: entre(w) }), R.faits({ rows: siennes, seances: v ? v.seances : null, minutes: v?.minutes, sansDuree: v?.sansDuree, ...p }));
  }
  /** Le message, dans une feuille : rien ne part sans le bouton. dessus : ce qui vient de se faire. */
  function ouvrirMot(l, { texte, dessus = "" }) {
    const nom = C.autre(l, "coach");
    const d = C.formulaire({
      titre: T("mot.titre", { nom }), oui: T("proposer.envoyer", { nom }), dit: T("mot.envoye", { nom }), relit: false,
      corps: `${dessus ? `<p class="t-ligne" role="status" data-mot-dessus>${ecrire(dessus)}</p>` : ""}${P.zone({ id: "co-mot", nom: "body", libelle: T("mot.libelle"), valeur: texte, max: 1000, requis: true, vide: T("mot.vide"), lignes: 6 })}${P.phrase(T("mot.aide"))}`,
      avant: (f) => (String(f.get("body") || "").trim() ? "" : T("mot.vide")),
      // Le navigateur rend les fins de ligne d'un champ en « \r\n » : le message garde « \n », comme celui que l'application écrit.
      envoyer: (f, _d, j) => C.outils.envoyerMot(l, String(f.get("body")).replace(/\r\n/g, "\n").trim(), j),
      apres: async () => { await L.messages(l, { force: true }); C.dessiner(); },
    });
    d?.querySelector("form").setAttribute("data-mot", l.id);
    return d;
  }

  /* ---------- Écrire à partir du bilan ---------- */
  const motPossible = () => L.outils() && C.drapeau("screens.coachanalysis");
  C.gestes["data-mot-bilan"] = async (b) => {
    const l = C.lien(), d = b.closest("dialog"), bornes = l && L.connu(l.id)?.bornes;
    if (!d || !bornes || !motPossible()) return;
    // Un fait porte sur toute la période : ce qui n'est pas encore lu se lit d'abord.
    const { ok } = await C.faire(b, async (j) => {
      for (const [quoi, suite] of [["periode", (s) => L.periode(l, bornes, { suite: s, j })], ["taches", (s) => L.taches(l, { suite: s, j })]]) for (let n = -1, i = 0; i < 12; i++) {
        const lu = L.connu(l.id)?.[quoi];
        if (lu && (lu.rows.length >= lu.total || lu.rows.length === n)) break;
        n = lu ? lu.rows.length : -1;
        await suite(Boolean(lu));
      }
    }, { relit: false });
    const x = L.connu(l.id);
    if (!ok || !d.open || x?.bornes !== bornes) return;
    d.dispatchEvent(new CustomEvent("titan:coach-redessine"));
    const a = root.TitanCoachAnalysis?.analyse({ sessions: x.periode, assignments: x.taches || { rows: [] }, from: bornes.du, to: bornes.au });
    const entier = a?.available && a.sessionComplete, faits = a?.available ? R.faits({ rows: entier ? x.periode.rows : [], seances: entier ? a.sessions : null, minutes: a.minutes, sansDuree: a.missingDuration, jours: a.activeDays, ...(a.assignmentComplete ? { faites: a.completed, sur: a.due } : {}) }) : [];
    if (!faits.length) return UI.message({ texte: T("bilan.panne") });
    ouvrirMot(l, { texte: enMots(T("mot.periode", { entre: entre(bornes) }), faits) });
  };

  /* ---------- Reprendre sa semaine ---------- */
  const possible = (l) => !l.paused && R.choisir(taches(l)?.rows) !== "";
  const boutonHtml = (l, petit = false) => (possible(l) ? UI.bouton({ libelle: T("reprise.titre"), genre: "second", petit, attrs: { "data-reprendre": true, "aria-haspopup": "dialog" } }) : "");
  const lireTout = (l, j) => R.toutes((offset) => C.rpc("assignments", { link_id: l.id, offset }, j));
  function rangee(s) {
    const jour = P.majuscule(P.jourLong(s.planned_date)), sport = P.nomSport(s.sport);
    if (s.deja) return `<div class="lig" data-reprise="${UI.esc(s.id)}" data-deja>${P.sport(s.sport)}<span class="c"><span class="t-ligne">${ecrire(s.title)}</span><span class="t-secondaire">${ecrire(`${jour}, ${sport}`)}</span><span class="t-secondaire">${ecrire(T("reprise.deja"))}</span></span>${UI.icone("check")}</div>`;
    const note = R.passe(s) ? T("reprise.passe") : s.refusee ? T("reprise.refusee", { jour: P.jour(s.venue) }) : "";
    return `<div class="co-reprise" data-reprise="${UI.esc(s.id)}">${UI.interrupteur({ visuel: P.sport(s.sport), libelle: s.title, detail: `${jour}, ${sport}${note ? `. ${note}` : ""}`, coche: s.choisie, attrs: { "data-reprise-choix": s.id } })}${P.petit(T("reprise.modifier"), { "data-reprise-modifier": s.id, "aria-haspopup": "dialog", "aria-label": T("reprise.modifierLa", { seance: s.title, jour: P.jourLong(s.planned_date) }) }, "texte")}</div>`;
  }
  function ouvrir(l, rows) {
    const nom = C.autre(l, "coach"), sem = R.semaines(), choix = ["passee", "cette"].filter((k) => R.reprendre(rows, k).length);
    let quelle = R.choisir(rows), seances = [];
    const prendre = (k) => { quelle = k; seances = R.pointer(R.reprendre(rows, k), rows); };
    prendre(quelle);
    // Ce que l'on retire ici se compte : ce qui était déjà chez le sportif à l'ouverture n'est pas « envoyé ».
    let la = new Set(seances.filter((s) => s.deja).map((s) => s.id)), parties = 0, coupee = false;
    const d = C.feuille({ titre: T("reprise.titre"), attrs: { "data-feuille-reprise": l.id }, contenu: `<form class="co-forme" novalidate>${choix.length > 1 ? `<div class="puces" role="group" aria-label="${UI.esc(T("reprise.quelle"))}" data-reprise-semaines></div>` : ""}<div class="co-bloc" data-reprise-corps></div><p class="t-secondaire e" role="alert" data-erreur></p>${UI.bouton({ libelle: T("proposer.envoyer", { nom }), envoi: true })}${P.phrase(T("proposer.aide", { nom }))}</form><p class="t-secondaire" role="status" data-etat></p>` });
    if (!d) return;
    const f = d.querySelector("form"), b = f.querySelector("[type=submit]"), corps = f.querySelector("[data-reprise-corps]"), erreur = f.querySelector("[data-erreur]");
    const compter = () => { const n = R.restantes(seances).length; b.querySelector("span").textContent = UI.insecables(n ? T("reprise.envoyer", { n, nom }) : T("proposer.envoyer", { nom })); };
    function dessiner() {
      const vers = plus(sem[quelle]), dedans = rows.filter((t) => t.planned_date >= vers.du && t.planned_date <= vers.au && !["cancelled", "declined"].includes(t.status)).length - la.size;
      const zone = f.querySelector("[data-reprise-semaines]");
      if (zone) zone.innerHTML = choix.map((k) => UI.filtre({ libelle: T(`reprise.${k}`), actif: k === quelle, attrs: { "data-reprise-semaine": k } })).join("");
      corps.innerHTML = `<p class="t-texte">${ecrire(T("reprise.phrase", { entre: entre(sem[quelle]), nom }))}</p>${P.liste(seances.map(rangee), { "data-reprise-liste": true })}${dedans > 0 ? P.phrase(T("reprise.autres", { n: dedans, nom, entre: entre(vers) }), { "data-reprise-autres": true }) : ""}`;
      compter();
    }
    d.addEventListener("change", (e) => {
      const i = e.target, id = i instanceof HTMLInputElement && i.dataset.repriseChoix;
      if (!id) return;
      seances = R.changer(seances, id, { choisie: i.checked });
      erreur.textContent = "";
      compter();
    });
    d.addEventListener("click", (e) => {
      const x = e.target instanceof Element ? e.target.closest("[data-reprise-semaine], [data-reprise-modifier]") : null;
      if (!(x instanceof HTMLButtonElement) || C.occupe()) return;
      erreur.textContent = "";
      if (x.dataset.repriseSemaine) {
        if (x.dataset.repriseSemaine === quelle) return;
        prendre(x.dataset.repriseSemaine);
        la = new Set(seances.filter((s) => s.deja).map((s) => s.id));
        dessiner();
        return void f.querySelector(`[data-reprise-semaine="${quelle}"]`)?.focus({ preventScroll: true });
      }
      const s = seances.find((v) => v.id === x.dataset.repriseModifier);
      if (!s) return;
      C.formulaire({
        titre: T("reprise.modifierTitre"), oui: T("reprise.garder"), corps: P.champsSeance(s), relit: false,
        envoyer: async (v) => {
          seances = R.pointer(R.changer(seances, s.id, { title: String(v.get("title")), sport: String(v.get("sport")), planned_date: String(v.get("planned_date")), instructions: String(v.get("instructions") || "").replace(/\r\n/g, "\n") }), rows);
        },
        apres: () => { dessiner(); f.querySelector(`[data-reprise="${CSS.escape(s.id)}"] button`)?.focus({ preventScroll: true }); },
      });
    });
    // Le suivi s'arrête, ou se met en pause : ces séances n'ont plus de destinataire.
    d.addEventListener("titan:coach-redessine", () => { const n = C.mesLiens("coach").find((x) => x.id === l.id); if ((!n || n.paused) && !C.occupe()) d.close(); });
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!d.open || C.occupe()) return;
      if (!R.restantes(seances).length) { erreur.textContent = UI.insecables(T("reprise.choisis")); return; }
      const { ok } = await C.faire(b, async (j) => {
        const r = await R.envoyer(seances, { relire: async () => (rows = await lireTout(l, j)), assigner: (s) => C.rpc("assign", { link_id: l.id, ...s }, j) });
        if (!C.courant(j)) return;
        seances = r.liste;
        parties += r.parties;
        if (!r.erreur) return;
        coupee = true;
        // Ce qui est sûr, puis ce qui n'a pas marché, puis ce qui rassure : recommencer n'envoie rien deux fois.
        const n = seances.filter((s) => s.deja && !la.has(s.id)).length;
        throw Object.assign(Error(r.erreur.message), { dit: [n ? T("reprise.parties", { n, de: n + R.restantes(seances).length }) : "", C.dire(r.erreur), T("reprise.sansDouble")].filter(Boolean).join(" ") });
      }, { relit: false });
      if (!d.isConnected) return;
      const suivi = C.mesLiens("coach").find((x) => x.id === l.id);
      if (!ok) return !suivi || suivi.paused ? d.close() : dessiner();
      // Après une coupure, une séance arrivée sans réponse est bien partie d'ici. Sans coupure, celle que l'on découvre là vient d'ailleurs.
      const n = coupee ? seances.filter((s) => s.deja && !la.has(s.id)).length : parties, dit = n ? T("reprise.envoyees", { n, nom }) : T("reprise.dejaToutes"), mot = L.outils() ? motDeSemaine(l, quelle, rows) : "";
      d.close();
      if (mot) ouvrirMot(l, { texte: mot, dessus: dit }); else UI.message({ texte: dit });
      C.charger();
    });
    dessiner();
  }
  C.gestes["data-reprendre"] = async (b) => {
    const l = C.lien(), t = l && taches(l), j = C.job();
    if (!t) return;
    if (t.rows.length >= t.total) return ouvrir(l, t.rows);
    const { ok, valeur } = await C.faire(b, (jj) => lireTout(l, jj), { relit: false });
    if (ok && C.courant(j) && C.lien()?.id === l.id) ouvrir(l, valeur);
  };

  C.reprise = { boutonHtml, motPossible };
}))(window);
