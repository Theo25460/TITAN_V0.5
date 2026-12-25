/* TITAN · Les groupes de sportifs (HUMAN DESIGN III, lot L8), côté coach, derrière screens.coach_groups : fermé, rien n'existe.
   Chaque appel passe par titan_coach_group_v1, qui relit chaque partage à chaque lecture et à chaque envoi. Un groupe privé, un bloc
   préparé depuis un modèle, une version par sportif, l'aperçu de qui reçoit quoi, puis l'envoi, un sportif à la fois. L'identifiant
   d'un envoi vit jusqu'à la réponse : une réponse perdue se rejoue, rien ne part deux fois. js/core/coach-group.js décide. */
(function (root) {
  "use strict";
  const UI = root.TitanUI, P = root.TitanCoachUI;
  const { esc, ecrire } = UI;
  /** Les phrases du modèle séparent par « · » : à l'écran, une virgule (DES-10). Un nom écrit par le coach passe par ecrire(), tel quel. */
  const dire = (s) => ecrire(String(s ?? "").replaceAll(" · ", ", "));
  const T = (cle, v) => UI.texte(`coach.groupes.${cle}`, v);
  const PR = (cle, v) => UI.texte(`coach.programmes.${cle}`, v);
  const CG = () => root.TitanCoachGroup;
  const FN = "titan_coach_group_v1";
  /** Gardé d'un dessin à l'autre, pour un seul compte : le groupe ouvert, et l'identifiant d'un envoi sans réponse. */
  const memoire = { compte: "", ouvert: null, envois: new Map() };

  // ctx : { C, ok(), onChanged() }
  function mount(place, ctx) {
    if (!place || !CG()) return null;
    const { C } = ctx;
    if (memoire.compte !== C.compte()) { memoire.compte = C.compte(); memoire.ouvert = null; memoire.envois.clear(); }
    let groupes = null, groupe = null, erreur = "", serie = 0;
    const mots = (e) => CG().message(e.message) || root.TitanCoachProgram?.message?.(e.message) || (["AUTH_REQUIRED", "ACCOUNT_CHANGED"].includes(e.message) ? undefined : T(navigator.onLine ? "pasDeuxFois" : "horsLigne"));
    const appeler = (action, donnees = {}, j = C.job(), fonction = FN) => C.rpc(action, donnees, j, fonction).catch((e) => { throw Object.assign(e, { dit: mots(e) }); });
    const agir = (b, action) => C.faire(b, action, { relit: false });

    const membres = (g) => [T("membres", { n: g.members }), g.active < g.members && T("actifs", { n: g.active }), g.members - g.active > 0 && T("pauses", { n: g.members - g.active }), g.ended && T("arretes", { n: g.ended })].filter(Boolean).join(", ");
    function revue(g) {
      const v = CG().review(g);
      return P.section(T("revue"), `<p class="t-texte" data-gr-load><strong>${dire(v.headline)}</strong>${v.places ? dire(`. ${v.places}`) : ""}</p>
        <ul class="cm-liste">${v.rows.map((r) => {
          // Une ligne mène au sportif : ce groupe ne montre jamais ses séances. Un suivi arrêté ou en pause ne mène nulle part.
          const dit = `<span class="c"><span class="t-ligne">${ecrire(r.name)}</span>${[r.label, r.plan].filter(Boolean).map((x) => `<span class="t-secondaire">${dire(x)}</span>`).join("")}</span>${P.etat(r.short, r.cases ? "wait" : "")}`;
          return `<li data-gr-member="${esc(r.link_id)}" data-next="${esc(r.next || r.state)}">${r.ended || r.paused ? `<div class="lig">${dit}</div>` : `<a class="lig" href="${esc(C.adresse({ sportif: r.link_id }))}" data-link="${esc(r.link_id)}">${dit}${UI.icone("chevron", "fin")}</a>`}</li>`;
        }).join("")}</ul>
        ${P.phrase(T("revueAide"))}`, { attrs: { "data-gr-review": true }, niveau: 3 });
    }
    const ditBloc = (d) => [T("des", { jour: CG().day(d.start_date) }), T("envoyes", { n: d.sent, de: d.recipients }), d.failed && T("aReprendre", { n: d.failed }), !d.first_sent_at ? T("pasEnvoye") : d.completed_at && T("complet")].filter(Boolean).join(", ");
    function ouvert(g) {
      const blocs = g.dispatches || [];
      return `<div class="co-suite" data-gr-open="${esc(g.id)}">${P.section(g.title, P.boutons(P.petit(T("changerMembres"), { "data-gr-edit": true }), P.petit(T("supprimer"), { "data-gr-delete": true }, "texte")))}${revue(g)}
        ${P.section(T("blocs"), `${blocs.length ? P.liste(blocs.map((d) => `<div class="lig" data-gr-dispatch="${esc(d.id)}"><span class="c"><span class="t-ligne">${ecrire(d.title)}</span><span class="t-secondaire">${ecrire(ditBloc(d))}</span></span>${P.petit(T(d.failed && d.first_sent_at ? "reprendre" : "apercu"), { "data-gr-dispatch-open": d.id }, "texte")}</div>`)) : P.phrase(T("aucunBloc"))}${UI.bouton({ libelle: T("preparer"), attrs: { "data-gr-prepare": true } })}`, { niveau: 3 })}</div>`;
    }
    function dessiner() {
      if (!ctx.ok()) return;
      const liste = groupes?.groups || [];
      C.poser(place, `<div class="co-suite" data-gr>${P.section(T("titre"), `${P.phrase(T("aide"))}${erreur ? P.panne(erreur, { "data-gr-relire": true }) : ""}
        ${groupes === null ? (erreur ? "" : P.sablier(1)) : liste.length ? P.liste(liste.map((g) => `<div class="lig" data-gr-group="${esc(g.id)}"><span class="c"><span class="t-ligne">${ecrire(g.title)}</span><span class="t-secondaire">${ecrire([membres(g), g.incomplete && T("incomplets", { n: g.incomplete })].filter(Boolean).join(", "))}</span></span><button type="button" class="bt t p44" data-gr-toggle="${esc(g.id)}" aria-expanded="${memoire.ouvert === g.id}"><span>${ecrire(T(memoire.ouvert === g.id ? "fermer" : "ouvrir"))}</span></button></div>`), { "data-gr-list": true }) : erreur ? "" : P.phrase(T("aucun"), { "data-gr-empty": true })}
        ${UI.bouton({ libelle: T("creer"), genre: "second", petit: true, inactif: groupes === null, attrs: { "data-gr-new": true } })}`)}${groupe && memoire.ouvert === groupe.id ? ouvert(groupe) : ""}</div>`);
    }
    async function lire() {
      const n = ++serie;
      try {
        const tous = await appeler("groups");
        if (n !== serie || !ctx.ok()) return;
        if (memoire.ouvert && !tous.groups.some((g) => g.id === memoire.ouvert)) memoire.ouvert = null;
        const un = memoire.ouvert ? await appeler("review", { id: memoire.ouvert }) : null;
        if (n !== serie || !ctx.ok()) return;
        groupes = tous; groupe = un; erreur = "";
      } catch (e) {
        if (n !== serie || !ctx.ok()) return;
        if (["FEATURE_DISABLED", "COACH_ONLY"].includes(e.message)) { groupes = groupe = null; erreur = ""; return void C.poser(place, ""); }
        erreur = C.dire(e);
      }
      dessiner();
    }
    const change = () => { lire(); ctx.onChanged?.(); };

    function composer(g) {
      const liens = groupes?.links || [], dedans = new Set((g?.members || []).filter((m) => m.link_state !== "revoked").map((m) => m.link_id));
      let r = null, n = 0;
      C.formulaire({
        titre: g ? T("membresDe", { nom: g.title }) : T("creer"), oui: g ? UI.texte("coach.enregistrer") : T("creerOui"), relit: false,
        corps: `${P.champ({ id: "gr-nom", nom: "title", libelle: T("nom"), valeur: g?.title || "", max: 60, requis: true, vide: T("sansNom") })}<fieldset class="co-rang"><legend class="t-ligne">${ecrire(T("sportifs"))}</legend>${liens.map((l) => UI.interrupteur({ libelle: l.name || UI.texte("coach.personne"), detail: l.active ? "" : UI.texte("coach.pause"), coche: dedans.has(l.link_id), attrs: { name: "link", value: l.link_id } })).join("") || P.phrase(T("sansSuivi"))}</fieldset>${P.phrase(T("prive"))}`,
        envoyer: async (f, _d, j) => { const ids = f.getAll("link").map(String); n = ids.length; r = await appeler(g ? "edit_group" : "create_group", { ...(g ? { id: g.id, revision: g.revision } : {}), title: String(f.get("title") || ""), link_ids: ids }, j); },
        apres: () => { memoire.ouvert = r.id; UI.message({ texte: T(g ? "enregistre" : "cree", { n }) }); change(); },
      });
    }
    async function preparer(g, b) {
      const { ok, valeur: biblio } = await agir(b, (j) => appeler("library", {}, j, "titan_coach_program_v1"));
      if (!ok) return;
      const lib = biblio?.programs || [], dates = (root.TitanCoachProgram?.mondays?.(C.borne(), 9) || []).slice(1);
      if (!lib.length) return void UI.message({ texte: T("sansModele") });
      let r = null;
      C.formulaire({
        titre: T("preparerPour", { nom: g.title }), oui: T("preparer"), relit: false,
        corps: `${P.selecteur({ nom: "program", libelle: PR("modele"), valeur: lib[0].id, options: lib.map((p) => ({ id: p.id, libelle: p.title, note: [PR("semaines", { n: p.weeks }), PR("version", { n: p.version })].join(", ") })) })}${P.selecteur({ nom: "start", libelle: PR("debut"), valeur: dates[0], options: P.lundis(dates) })}${P.phrase(T("preparerAide"))}`,
        envoyer: async (f, _d, j) => { r = await appeler("prepare", { group_id: g.id, program_id: String(f.get("program")), start_date: String(f.get("start")) }, j); },
        apres: () => { lire(); if (r?.dispatch) diffuser(r.dispatch); },
      });
    }

    /* ----- Un bloc : qui reçoit quelle version, l'envoi, son résultat, sa reprise ----- */
    function diffuser(premier) {
      let bloc = premier, retour = null;
      const d = C.feuille({ titre: premier.title, large: true, contenu: '<div class="co-suite" data-gr-dispatch-body></div>' });
      if (!d) return;
      const corps = d.querySelector("[data-gr-dispatch-body]");
      const destinataire = (r) => `<li class="co-dossier" data-gr-recipient="${esc(r.link_id)}" data-outcome="${esc(r.code)}"><div class="cm-ligne-tete"><p class="t-ligne" data-gr-name>${ecrire(r.name)}</p>${P.etat(r.label, r.tone)}</div>
        ${r.ended ? "" : `<p class="t-texte">${dire(r.variant)}</p>${P.phrase([r.start && T("du", { a: r.start, b: r.end }), r.session_count !== null && PR("seances", { n: r.session_count })].filter(Boolean).join(", "))}`}${r.text && !r.sent ? P.phrase(r.text) : ""}
        ${P.boutons(!r.sent && !r.ended && !r.excluded && P.petit(T("adapter"), { "data-gr-adapt": r.link_id, "aria-label": T("adapterPour", { nom: r.name }) }), r.sessions.length > 0 && P.petit(T("version"), { "data-gr-version": r.link_id, "aria-label": T("versionNom", { nom: r.name }) }, "texte"), !r.sent && P.petit(T(r.excluded ? "remettre" : "laisser"), { "data-gr-exclude": r.link_id, "data-on": String(!r.excluded), "aria-label": T(r.excluded ? "remettreNom" : "laisserNom", { nom: r.name }) }, "texte"))}</li>`;
      function peindre() {
        const v = CG().preview(bloc), res = retour ? CG().results(retour) : null;
        corps.innerHTML = `<div class="co-bloc">${P.phrase([T("des", { jour: CG().day(bloc.start_date) }), PR("semaines", { n: bloc.weeks }), PR("seances", { n: (bloc.sessions || []).length })].join(", "))}<p class="t-ligne" data-gr-headline>${dire(v.headline)}</p>${v.blocked.length ? P.phrase(T("bloques", { n: v.blocked.length }), { "data-gr-blocked": true }) : ""}</div>
          ${res ? `<section class="co-bloc" data-gr-results tabindex="-1" aria-live="polite"><h3 class="t-ligne">${ecrire(T("resultat"))}</h3><p class="t-texte">${dire(res.headline)}</p>${res.note ? P.phrase(res.note) : ""}<ul class="co-dossiers">${res.rows.map((r) => `<li data-gr-result="${esc(r.link_id)}" data-sent="${r.sent}"><span class="t-ligne" data-gr-name>${ecrire(r.name)}</span><span class="t-secondaire"> ${ecrire([r.label, r.text].filter(Boolean).join(". "))}</span></li>`).join("")}</ul></section>` : ""}
          <ul class="co-dossiers">${v.rows.map(destinataire).join("")}</ul>
          <div class="co-forme"><p class="t-secondaire e" role="alert" data-erreur></p><p class="t-secondaire" role="status" data-etat></p>
            ${v.can_send ? UI.bouton({ libelle: T(v.incomplete ? "reprendreEnvoi" : "envoyer", { n: v.counts.ready }), attrs: { "data-gr-send": true } }) : v.complete ? P.phrase(T("tousServis"), { "data-gr-complete": true }) : v.incomplete ? P.phrase(T("personnePret"), { "data-gr-wait": true }) : ""}
            ${v.incomplete && !v.can_send ? UI.bouton({ libelle: T("reverifier"), genre: "second", attrs: { "data-gr-refresh": true } }) : ""}${P.phrase(T("envoiAide"))}</div>`;
      }
      const remplacer = (b, action) => agir(b, async (j) => { bloc = (await action(j)) || bloc; }).then(({ ok }) => { if (ok) { retour = null; peindre(); } return ok; });
      d.addEventListener("click", async (e) => {
        const b = e.target instanceof Element ? e.target.closest("button") : null;
        if (!b || C.occupe()) return;
        const r = (id) => bloc.recipients.find((x) => x.link_id === id);
        if (b.hasAttribute("data-gr-refresh")) return void remplacer(b, (j) => appeler("dispatch", { id: bloc.id }, j));
        if (b.dataset.grVersion) {
          const x = CG().preview(bloc).rows.find((y) => y.link_id === b.dataset.grVersion);
          return void C.feuille({ titre: T("versionDe", { nom: x.name }), contenu: `<ol class="cm-lignes" data-gr-sessions>${x.sessions.map((s) => `<li class="t-texte"${s.moved ? ' data-moved="true"' : ""}>${ecrire(`${P.majuscule(s.when)} : ${s.title}${s.moved ? `, ${T("adaptee")}` : ""}`)}</li>`).join("")}</ol>${x.removed.length ? P.phrase(T("sans", { liste: x.removed.join(", ") })) : ""}` });
        }
        if (b.dataset.grAdapt) return adapter(bloc, r(b.dataset.grAdapt), (suivant) => { bloc = suivant; retour = null; peindre(); });
        if (b.dataset.grExclude) return void remplacer(b, async (j) => (await appeler("variant", { id: bloc.id, revision: bloc.revision, link_id: b.dataset.grExclude, excluded: b.dataset.on === "true" }, j)).dispatch);
        if (!b.hasAttribute("data-gr-send")) return;
        // Le même identifiant jusqu'à la réponse du serveur : une réponse perdue se rejoue, rien ne s'écrit deux fois.
        let op = memoire.envois.get(bloc.id), perime = false;
        if (!op || op.cle !== bloc.preview_key) { op = { id: root.TitanCoachProgram.opId(), cle: bloc.preview_key }; memoire.envois.set(bloc.id, op); }
        const { ok } = await agir(b, async (j) => {
          let resultat;
          try { resultat = await appeler("send", { id: bloc.id, preview_key: op.cle, op_id: op.id }, j); } catch (x) {
            // Quelque chose a changé depuis l'aperçu : rien n'est parti. On montre l'aperçu d'aujourd'hui.
            if (x.message === "COACH_CONFLICT") { memoire.envois.delete(bloc.id); bloc = await appeler("dispatch", { id: bloc.id }, j); perime = true; }
            throw x;
          }
          memoire.envois.delete(bloc.id);
          retour = resultat;
          // L'envoi est fait : une relecture ratée ne le fait pas passer pour un échec.
          bloc = await appeler("dispatch", { id: bloc.id }, j).catch(() => ({ ...bloc, preview_key: null }));
        });
        if (perime) { retour = null; const dit = d.querySelector("[data-erreur]").textContent; peindre(); d.querySelector("[data-erreur]").textContent = dit; return; }
        if (!ok) return;
        peindre();
        d.querySelector("[data-gr-results]")?.focus();
        change();
      });
      peindre();
    }
    function adapter(bloc, r, fini) {
      const v = r.variant || {}, S = bloc.sessions || [], jours = [...new Set(S.map((x) => x.day))].sort(), places = Object.fromEntries((v.moves || []).map((m) => [m.key, m])), sans = new Set(v.skip || []);
      let suivant = null;
      C.formulaire({
        titre: T("versionDe", { nom: r.name || UI.texte("coach.personne") }), large: true, oui: T("garderVersion"), relit: false,
        corps: `${P.selecteur({ nom: "shift", libelle: T("debut"), valeur: String(Number(v.shift_weeks || 0)), options: [0, 1, 2, 3, 4].map((n) => ({ id: String(n), libelle: n ? T("plusTard", { n }) : T("commeGroupe") })) })}
          <fieldset class="co-rang"><legend class="t-ligne">${ecrire(T("jours"))}</legend>${jours.map((x) => P.selecteur({ nom: `map-${x}`, libelle: T("seancesDu", { jour: CG().DAYS[x] }), valeur: String((v.day_map || {})[x] || x), options: P.jours() })).join("")}</fieldset>
          <div class="co-rangs">${S.map((x) => `<fieldset class="co-rang" data-gr-session="${esc(x.key)}"><legend class="hors-ecran">${ecrire(x.title)}</legend>${UI.interrupteur({ libelle: x.title, detail: T("garderSeance"), coche: !sans.has(x.key), attrs: { name: `keep-${x.key}` } })}<div class="co-paire">${P.selecteur({ nom: `week-${x.key}`, libelle: PR("semaine"), valeur: String(places[x.key]?.week || x.week), options: P.semaines(bloc.weeks) })}${P.selecteur({ nom: `day-${x.key}`, libelle: UI.texte("coach.seance.jour"), valeur: String(places[x.key]?.day || ""), options: [{ id: "", libelle: T("jourHabituel") }, ...P.jours()] })}</div></fieldset>`).join("")}</div>${P.phrase(T("adapterAide"))}`,
        envoyer: async (f, _d, j) => {
          const map = Object.fromEntries(jours.map((x) => [x, Number(f.get(`map-${x}`) || x)])), keep = {}, place2 = {};
          for (const x of S) {
            keep[x.key] = f.get(`keep-${x.key}`) === "on";
            const week = Number(f.get(`week-${x.key}`) || x.week), jour = Number(f.get(`day-${x.key}`) || 0);
            if (jour || week !== x.week) place2[x.key] = { week, day: jour || map[x.day] || x.day };
          }
          suivant = (await appeler("variant", { id: bloc.id, revision: bloc.revision, link_id: r.link_id, variant: CG().variantFrom(S, { shift: Number(f.get("shift") || 0), map, keep, place: place2 }) }, j)).dispatch;
        },
        apres: () => fini(suivant),
      });
    }

    place.addEventListener("click", async (e) => {
      const b = e.target instanceof Element ? e.target.closest("button") : null, g = groupe;
      if (!b || !ctx.ok() || C.occupe()) return;
      if (b.hasAttribute("data-gr-relire")) { erreur = ""; dessiner(); return void lire(); }
      if (b.hasAttribute("data-gr-new")) return composer(null);
      if (b.dataset.grToggle) { memoire.ouvert = memoire.ouvert === b.dataset.grToggle ? null : b.dataset.grToggle; groupe = null; dessiner(); if (memoire.ouvert) lire(); return; }
      if (!g) return;
      if (b.hasAttribute("data-gr-edit")) return composer(g);
      if (b.hasAttribute("data-gr-prepare")) return void preparer(g, b);
      if (b.dataset.grDispatchOpen) { const { ok, valeur } = await agir(b, (j) => appeler("dispatch", { id: b.dataset.grDispatchOpen }, j)); if (ok && valeur) diffuser(valeur); return; }
      if (b.hasAttribute("data-gr-delete") && (await C.confirmer({ titre: T("supprimerTitre", { nom: g.title }), phrase: T("supprimerPhrase"), oui: T("supprimer"), danger: true }, (j) => appeler("delete_group", { id: g.id }, j), { relit: false })).ok) { memoire.ouvert = null; change(); }
    });
    dessiner();
    lire();
    return { reload: lire };
  }

  root.TitanCoachGroups = { mount };
})(window);
