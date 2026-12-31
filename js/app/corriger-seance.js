/* TITAN · Corriger une séance (HUMAN DESIGN III, lot L3 : PRO-16). La même saisie qu'à l'enregistrement, déjà remplie. Seul ce qui a
   changé part ; les bornes et les refus sont ceux d'avant. L'XP reste celle du premier envoi, c'est le compte qui en décide. */
(function (root) {
  "use strict";
  const UI = root.TitanUI;
  const { esc, ecrire, texte } = UI;
  const C = (cle, v) => texte(`progres.correction.${cle}`, v);
  const SP = () => root.TitanSports, Saisie = () => root.TitanSaisie;
  const rempli = (v) => v !== undefined && v !== null && v !== "";
  const virgule = (v) => (rempli(v) ? String(v).replace(".", ",") : "");
  const nombre = (v) => Number(String(v ?? "").trim().replace(",", "."));
  const minutes = (l) => root.TitanTraining.duration(l);
  /** Ce que la correction a changé : le temps compté avant et après, et l'XP qui ne bouge pas. */
  const bilan = (avant, apres) => {
    const [x, y] = [avant, apres].map((l) => Math.round(root.TitanProgress.minutesOf(l).minutes || 0)), dire = root.TitanFormat.duration;
    return x && y && x !== y ? C("faitTemps", { apres: dire(y), avant: dire(x) }) : C("fait");
  };
  /** La date comme un champ datetime-local l'attend : l'heure de l'endroit, sans fuseau. */
  const locale = (date) => { const d = new Date(date); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };

  /** Une feuille, la séance déjà écrite dedans. encore() : c'est toujours le même compte. @param {any} l */
  function ouvrir(l, { encore = () => true } = {}) {
    if (!encore() || (l.user_id && l.user_id !== root.state?.user?.id)) return null;
    const exercices = l.details?.exercises || [], corrigeables = exercices.length > 0 && !exercices.some((e) => e.kind === "hold");
    const avant = l.details?.extras || {}, grimpe = SP().formOf(l.sport) === "climbing" || Boolean(avant.grade_system);
    // Un dénivelé déjà noté se corrige, même pour un sport où la saisie ne le propose pas.
    const auTemps = ["min", "h"].includes(l.unit), monte = l.unit === "km" && (SP().hasElevation(l.sport) || rempli(l.details?.elevation)), duree = minutes(l);
    /* Le même contrat que la saisie : une mesure hors sujet n'est pas proposée, une ancienne qui a une valeur reste corrigeable. */
    const gerees = grimpe ? ["max_done", "attempts", "successful_routes"] : [];
    const catalogue = (root.SPORTS_CONFIG?.[l.sport]?.extraFields || []).filter((f) => f && /^[a-zA-Z0-9_-]+$/.test(f.id) && !gerees.includes(f.id) && ["number", "select", "checkbox", "text"].includes(f.type) && !f.eliteOnly);
    const champs = [...(root.TitanSportContracts ? root.TitanSportContracts.entryFields(l.sport, catalogue, { values: avant, skip: gerees }) : catalogue)].sort((a, b) => (a.priority || 99) - (b.priority || 99));

    // F6 : les secondes se corrigent là où elles décident de la réponse. Ailleurs, la minute suffit.
    const temps = exercices.length ? {} : Saisie().precise(l.sport), totales = duree ? Math.round(duree * 60) : 0, entiere = temps.secondes ? Math.floor(totales / 60) : duree ? Math.round(duree) : 0;
    const S = {
      extras: { ...Object.fromEntries(champs.filter((f) => rempli(avant[f.id])).map((f) => [f.id, f.type === "number" ? virgule(avant[f.id]) : avant[f.id]])) },
      elevation: virgule(l.details?.elevation), note: String(l.details?.note || ""), ouverts: ["note"], durH: entiere >= 60 ? String(Math.floor(entiere / 60)) : "", durM: entiere ? String(entiere % 60) : "", durS: temps.secondes && totales % 60 ? String(totales % 60) : "",
    };
    const depart = { durH: S.durH, durM: S.durM, durS: S.durS };
    const nommer = (f) => root.TITAN_TEXTES.saisie.courts[f.id] || root.TITAN_TEXTES.accents[f.label] || String(f.label || f.id);
    const visible = (f) => {
      const regle = f.visibleWhen;
      if (!regle?.field) return true;
      const v = String(S.extras[regle.field] ?? "");
      return Array.isArray(regle.in) ? regle.in.map(String).includes(v) : regle.equals !== undefined ? v === String(regle.equals) : true;
    };
    const optionnelles = () => Saisie().selonAge([
      ...(monte ? [{ id: "elevation", k: "elevation", type: "number", label: C("denivele"), unit: "m", entier: true, valeur: S.elevation, gris: "" }] : []),
      ...champs.filter(visible).map((f) => {
        const options = (f.options || []).map(String), v = S.extras[f.id];
        // Une ancienne valeur reste proposée quand le catalogue ne la connaît plus.
        return { id: f.id, k: `extras.${f.id}`, type: f.type, label: nommer(f), unit: f.unit || "", options: rempli(avant[f.id]) && !options.includes(String(avant[f.id])) ? [String(avant[f.id]), ...options] : options, valeur: f.type === "select" && rempli(v) ? String(v) : v, gris: "" };
      }),
      { id: "note", k: "note", type: "note", label: C("note"), valeur: S.note },
    ]);

    /* ---------- Les séries ---------- */
    const cellule = (k, valeur, nom, clavier) => `<span role="cell"><input class="v" type="text" inputmode="${clavier}" autocomplete="off" enterkeyhint="next" data-k="${k}" value="${esc(virgule(valeur))}" aria-label="${esc(nom)}"></span>`;
    const F = (cle, v) => texte(`progres.fiche.${cle}`, v);
    const serie = (n, s) => `<div class="serie r" role="row" data-serie-corrigee><span class="t-etiquette" role="rowheader">${n}</span>${cellule("poids", s.weight ?? 0, `${F("kilos")}, ${F("serie")} ${n}`, "decimal")}${cellule("reps", s.reps ?? 1, `${F("repetitions")}, ${F("serie")} ${n}`, "numeric")}${cellule("rir", s.rir ?? "", `${F("reserve")}, ${F("serie")} ${n}`, "numeric")}<span role="cell">${UI.boutonIcone({ icone: "minus", nom: C("retirerSerie", { n }), attrs: { "data-retirer-serie": true } })}</span></div>`;
    const tableau = (e, k) => `<section class="ex" data-exercice="${k}"><h3 class="t-ligne">${ecrire([e.name, e.variant].filter(Boolean).join(", "))}</h3><div class="series" role="table" aria-label="${esc(e.name)}"><div class="serie r h" role="row">${[F("serie"), F("kilos"), F("repetitions"), F("reserve")].map((nom) => `<span role="columnheader">${ecrire(nom)}</span>`).join("")}<span role="columnheader"><span class="hors-ecran">${ecrire(C("retirer"))}</span></span></div>${(e.setRows?.length ? e.setRows : root.TitanInsights.sets(e)).map((s, j) => serie(j + 1, s)).join("")}</div>${UI.bouton({ libelle: C("ajouterSerie"), genre: "texte", petit: true, icone: "plus", attrs: { "data-ajouter-serie": true } })}</section>`;
    const renumeroter = (table) => table.querySelectorAll("[data-serie-corrigee]").forEach((r, j) => { const n = j + 1; r.querySelector("[role=rowheader]").textContent = String(n); r.querySelectorAll("input").forEach((c) => c.setAttribute("aria-label", c.getAttribute("aria-label").replace(/\d+$/, String(n)))); r.querySelector("[data-retirer-serie]").setAttribute("aria-label", C("retirerSerie", { n })); });

    /* ---------- L'écran ---------- */
    const champ = (k, o) => UI.champ({ id: `corriger-${k}`, ...o, attrs: { "data-k": k, enterkeyhint: "next", ...o.attrs } });
    const principale = auTemps || exercices.length ? "" : champ("distance", { libelle: C(["km", "m"].includes(l.unit) ? "distance" : "valeur"), valeur: virgule(l.val), unite: l.unit });
    // La date se corrige à l'heure de l'endroit de la séance, celle que l'écran affiche (js/training-store.js).
    const ecart = root.TitanTraining.shown(l).getTime() - Date.parse(l.date) || 0;
    const form = document.createElement("form");
    form.noValidate = true;
    form.dataset.corriger = "";
    form.innerHTML = `<div class="principales">${principale}${Saisie().duree({ S, reference: {} }, temps)}</div>
      ${corrigeables ? exercices.map(tableau).join("") : exercices.length ? `<p class="t-secondaire">${ecrire(C("maintiens"))}</p>` : ""}
      ${grimpe ? `<div class="mesures">${champ("best", { libelle: C("meilleure"), valeur: avant.max_done || "", clavier: "text" })}${champ("successes", { libelle: C("reussites"), valeur: avant.successful_routes ?? "", clavier: "numeric" })}${champ("attempts", { libelle: C("essais"), valeur: avant.attempts ?? "", clavier: "numeric" })}</div>` : ""}
      <div class="corriger-mesures" data-mesures></div>
      ${champ("date", { libelle: C("jour"), taille: "texte", type: "datetime-local", valeur: locale(Date.parse(l.date) + ecart), attrs: { max: locale(Date.now() + ecart) } })}
      <p class="t-secondaire">${ecrire(C("gains"))}</p><button type="submit" hidden></button>`;
    const zoneMesures = form.querySelector("[data-mesures]");
    const dessiner = () => { zoneMesures.innerHTML = Saisie().mesures({ optionnelles: optionnelles(), S }); };
    dessiner();
    const d = UI.feuille({ titre: C("titre"), contenu: form, large: true, pied: `<p class="erreur-saisie" role="alert" data-panne></p>${UI.bouton({ libelle: C("enregistrer"), genre: "principal", attrs: { "data-enregistrer": true } })}` });
    d.classList.add("titan");
    const envoyer = /** @type {HTMLButtonElement} */ (d.querySelector("[data-enregistrer]")), panne = d.querySelector("[data-panne]");

    /* ---------- L'erreur, sous le champ à corriger ---------- */
    const juste = () => {
      panne.textContent = "";
      form.querySelector("#corriger-erreur")?.remove();
      form.querySelectorAll("[aria-invalid]").forEach((c) => { c.removeAttribute("aria-invalid"); c.removeAttribute("aria-describedby"); c.closest(".champ")?.classList.remove("e"); });
    };
    /** Une erreur s'écrit une tâche après être posée : un lecteur d'écran l'annonce. */
    function fautif(champ_, phrase) {
      juste();
      if (!champ_) { panne.textContent = UI.insecables(phrase); return; }
      const p = document.createElement("p");
      p.id = "corriger-erreur"; p.className = "erreur-saisie"; p.setAttribute("role", "alert");
      (champ_.closest(".champ-mesure, .series, [data-mesure]") || champ_).insertAdjacentElement("afterend", p);
      p.textContent = UI.insecables(phrase);
      champ_.setAttribute("aria-invalid", "true"); champ_.setAttribute("aria-describedby", "corriger-erreur"); champ_.closest(".champ")?.classList.add("e");
      champ_.scrollIntoView({ block: "center" });
      champ_.focus({ preventScroll: true });
    }
    const de = (k) => /** @type {HTMLInputElement | null} */ (form.querySelector(`[data-k="${CSS.escape(k)}"]`));
    const lu = (k) => (de(k)?.value ?? "").trim();

    /* ---------- Ce qui a changé, ou l'erreur ---------- */
    /** @returns {{ patch: any } | { champ: HTMLInputElement | null, phrase: string }} */
    function lire() {
      // Un nombre mal écrit se dit : il ne devient ni zéro, ni une mesure effacée.
      const illisible = /** @type {HTMLInputElement | undefined} */ ([...form.querySelectorAll('input[inputmode="decimal"], input[inputmode="numeric"]')].find((c) => !Number.isFinite(nombre(/** @type {HTMLInputElement} */ (c).value))));
      if (illisible) return { champ: illisible, phrase: C("nombreFaux") };
      const date = new Date(new Date(lu("date")).getTime() - ecart);
      if (!Number.isFinite(date.getTime()) || date.getTime() > Date.now() + 60000) return { champ: de("date"), phrase: C("dateFausse") };
      /** @type {any} */
      const patch = {};
      // Le champ n'a pas de secondes : une date qui n'a pas bougé à la minute près n'est pas envoyée.
      if (Math.floor(new Date(l.date).getTime() / 60000) !== Math.floor(date.getTime() / 60000)) patch.date = date.toISOString();
      if (S.note !== String(l.details?.note || "")) patch.note = S.note;
      if (corrigeables) {
        const lues = [...form.querySelectorAll("[data-exercice]")].map((s) => {
          const ex = exercices[Number(/** @type {HTMLElement} */ (s).dataset.exercice)];
          const rangs = [...s.querySelectorAll("[data-serie-corrigee]")].map((r) => { const c = (k) => /** @type {HTMLInputElement} */ (r.querySelector(`[data-k="${k}"]`)), rir = c("rir").value.trim(); return { champs: c, s: { weight: nombre(c("poids").value), reps: Math.round(nombre(c("reps").value)), rir: rir === "" ? null : nombre(rir) } }; });
          // Sans genre, le compte retiendrait « lesté » : un mouvement au poids du corps garde le sien.
          return { rangs, ex: { name: ex.name, ...(ex.kind ? { kind: ex.kind } : {}), variant: ex.variant || "", equipment: ex.equipment || "", setRows: rangs.map((r) => r.s) } };
        });
        for (const { champs: c, s } of lues.flatMap((x) => x.rangs)) {
          if (s.reps < 1 || s.reps > 500) return { champ: c("reps"), phrase: C("serieFausse") };
          if (s.weight < 0 || s.weight > 1000) return { champ: c("poids"), phrase: C("serieFausse") };
          if (s.rir !== null && !(s.rir >= 0 && s.rir <= 10)) return { champ: c("rir"), phrase: C("reserveFausse") };
        }
        const memes = lues.every(({ ex }, k) => { const a = exercices[k].setRows?.length ? exercices[k].setRows : root.TitanInsights.sets(exercices[k]); return a.length === ex.setRows.length && ex.setRows.every((s, j) => s.weight === (Number(a[j].weight) || 0) && s.reps === (Number(a[j].reps) || 0) && s.rir === (rempli(a[j].rir) ? Number(a[j].rir) : null)); });
        if (!memes) patch.exercises = lues.map((x) => x.ex);
      } else if (principale) {
        const v = nombre(lu("distance"));
        if (!(v > 0)) return { champ: de("distance"), phrase: C("valeurFausse") };
        if (v !== Number(l.val)) patch.val = v;
      }
      // Une durée qui n'a pas bougé garde ses secondes.
      if (["durH", "durM", "durS"].some((k) => lu(k) !== depart[k])) {
        const vide = !lu("durH") && !lu("durM") && !lu("durS"), m = Math.round((nombre(lu("durH")) * 60 + nombre(lu("durM")) + nombre(lu("durS")) / 60) * 100) / 100;
        if (vide ? auTemps : !(m >= 1 && m <= 1440)) return { champ: de(lu("durH") && !(nombre(lu("durM")) > 1440) ? "durH" : "durM"), phrase: C("dureeFausse") };
        patch.duration = vide ? null : m;
        if (auTemps) patch.val = l.unit === "h" ? Math.round((m / 60) * 100) / 100 : m;
        if (vide ? !duree : m === Number(duree)) { delete patch.duration; if (auTemps) delete patch.val; }
      }
      const finale = "duration" in patch ? patch.duration : duree || null, valeur = "val" in patch ? patch.val : Number(l.val);
      const faute = (root.TitanTraining.measureIssues?.({ sport: l.sport, km: l.unit === "km" ? valeur : null, meters: l.unit === "m" ? valeur : null, minutes: finale }) || [])[0];
      if (faute) return { champ: (faute.field === "duration" ? de("durM") : de("distance")) || de("durM"), phrase: faute.message };
      if (grimpe) {
        const best = lu("best"), systeme = avant.grade_system || "Fontainebleau bloc", n = (k) => (lu(k) === "" ? null : Math.round(nombre(lu(k))));
        if (best && root.TitanInsights?.grade && !root.TitanInsights.grade(best, systeme)) return { champ: de("best"), phrase: C("cotationFausse", { cotation: best }) };
        const x = { max_done: best || null, attempts: n("attempts"), successful_routes: n("successes") };
        for (const [k, cle] of [["attempts", "attempts"], ["successes", "successful_routes"]]) if (x[cle] !== null && !(x[cle] >= 0 && x[cle] <= 200)) return { champ: de(k), phrase: C("compteFaux") };
        if (x.attempts !== null && x.successful_routes !== null && x.successful_routes > x.attempts) return { champ: de("successes"), phrase: C("reussitesFausses") };
        const meilleure = x.max_done !== (avant.max_done || null), total = x.successful_routes !== (avant.successful_routes ?? null), essais = x.attempts !== (avant.attempts ?? null);
        if (meilleure || total || essais) patch.extras = x;
        // Le détail par cotation (« 6A ×4 ») ne vaut plus quand le total ou la meilleure change ici.
        if (avant.grades && (meilleure || total)) patch.extras.grades = null;
      }
      for (const f of champs) {
        const v = visible(f) ? S.extras[f.id] : "", brut = typeof v === "string" ? v.trim() : v;
        const poser = (x) => { patch.extras = { ...patch.extras, [f.id]: x }; };
        // Une mesure jamais notée reste absente : ni zéro, ni « non ».
        if (!rempli(brut)) { if (rempli(avant[f.id])) poser(null); continue; }
        let x = brut;
        if (f.type === "number") {
          x = nombre(brut);
          if (!Number.isFinite(x) || (f.min != null && x < f.min) || (f.max != null && x > f.max)) return { champ: de(`extras.${f.id}`), phrase: C("mesureFausse", { nom: nommer(f) }) };
        }
        if (x !== avant[f.id] && !(f.type === "number" && rempli(avant[f.id]) && x === Number(avant[f.id]))) poser(x);
      }
      if (monte) {
        const e = S.elevation.trim() === "" ? null : nombre(S.elevation), a = rempli(l.details?.elevation) ? Number(l.details.elevation) : null;
        if (e !== null && !(e >= 0 && e <= 12000)) return { champ: de("elevation"), phrase: C("denivelefaux") };
        if ((e === null ? null : Math.round(e)) !== a) patch.elevation = e === null ? null : Math.round(e);
      }
      return Object.keys(patch).length ? { patch } : { champ: null, phrase: C("rien") };
    }

    /* ---------- Les gestes ---------- */
    const poserValeur = (k, v) => { const avant = { ...S.extras }; if (k.startsWith("extras.")) S.extras[k.slice(7)] = v; else S[k] = v; Saisie().suivreScore(l.sport, k, avant, S.extras, zoneMesures); };
    form.addEventListener("input", (e) => {
      const c = e.target;
      if (!(c instanceof HTMLInputElement || c instanceof HTMLTextAreaElement)) return;
      if (c.getAttribute("aria-invalid") || panne.textContent) juste();
      const k = c.dataset.k || "";
      if (k === "note" || k === "elevation" || k.startsWith("extras.")) poserValeur(k, c instanceof HTMLInputElement && c.type === "checkbox" ? c.checked : c.value);
    });
    const montrer = async (id) => {
      if (id === Saisie().SANTE) id = await Saisie().ouvrirSante(optionnelles);
      if (!d.open) return;
      if (!id) return dessiner();
      S.ouverts.push(id); dessiner(); /** @type {HTMLElement | null} */ (zoneMesures.querySelector(`[data-mesure="${CSS.escape(id)}"] :is(input, textarea, button)`))?.focus();
    };
    form.addEventListener("click", async (e) => {
      const b = e.target instanceof Element ? e.target.closest("button") : null;
      if (!b) return;
      if ("ajouterSerie" in b.dataset) {
        const table = b.parentElement.querySelector(".series"), rangs = table.querySelectorAll("[data-serie-corrigee]"), derniere = rangs[rangs.length - 1];
        if (rangs.length >= 30) return;
        const v = (k) => /** @type {HTMLInputElement} */ (derniere.querySelector(`[data-k="${k}"]`)).value;
        table.insertAdjacentHTML("beforeend", serie(rangs.length + 1, { weight: v("poids"), reps: v("reps"), rir: null }));
        /** @type {HTMLElement} */ (table.lastElementChild.querySelector("input")).focus();
      } else if ("retirerSerie" in b.dataset) {
        const table = b.closest(".series"), rang = b.closest("[data-serie-corrigee]"), suite = /** @type {HTMLElement | null} */ (rang.nextElementSibling || rang.previousElementSibling);
        if (table.querySelectorAll("[data-serie-corrigee]").length < 2) return;
        rang.remove(); renumeroter(table);
        /** @type {HTMLElement | null} */ (suite?.querySelector("[data-retirer-serie]"))?.focus();
      } else if (b.dataset.pick) {
        const k = b.dataset.pick, id = k.slice(7), v = b.dataset.v;
        poserValeur(k, S.extras[id] !== undefined && String(S.extras[id]) === v && !(id === "match_result" && root.TitanRepere?.confirme(l.sport, S.extras, v)) ? "" : v);
        if (!S.ouverts.includes(id)) S.ouverts.push(id);
        dessiner();
        /** @type {HTMLElement | null} */ (zoneMesures.querySelector(`[data-pick="${CSS.escape(k)}"][data-v="${CSS.escape(v)}"]`))?.focus();
      } else if (b.dataset.ajouter) montrer(b.dataset.ajouter);
      else if (b.dataset.ajouter === "") {
        const { reste } = Saisie().repartir(optionnelles(), S.ouverts);
        const id = await UI.choisir({ titre: texte("saisie.autreTitre"), options: reste.map((o) => ({ id: o.id, libelle: o.label })) });
        if (id && d.open) montrer(id);
      }
    });
    let envoi = false;
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (envoi) return;
      if (!encore()) return d.close();
      const r = lire();
      if (!("patch" in r)) return fautif(r.champ, r.phrase);
      juste();
      // R7 : une donnée de santé ajoutée ici demande le même accord qu'à la saisie. L'effacer ne demande rien.
      if (root.TitanAccords.porteSante({ extras: r.patch.extras }) && !root.TitanAccordsCompte.peutNoter()) {
        const oui = await root.TitanAccordsCompte.demanderSante();
        if (oui === null || !d.open || !encore()) return;
        if (!oui) r.patch = root.TitanAccords.patchPourEnvoi(r.patch, null);
        if (!Object.keys(r.patch).length) return fautif(null, C("rien"));
      }
      envoi = true; envoyer.disabled = true; d.setAttribute("aria-busy", "true");
      try {
        const faite = await root.TitanSessions.update(l, r.patch);
        d.removeAttribute("aria-busy");
        if (!faite || !encore()) return d.close();
        d.close();
        UI.message({ texte: bilan(l, faite) });
      } catch (erreur) {
        if (encore()) fautif(null, erreur.message);
      } finally {
        envoi = false; envoyer.disabled = false; d.removeAttribute("aria-busy");
      }
    });
    envoyer.addEventListener("click", () => form.requestSubmit());
    return d;
  }

  root.TitanCorriger = { ouvrir };
})(window);
