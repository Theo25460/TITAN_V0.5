/* TITAN · Les rapports au nom du coach et le tableau du mois (mission N9 ; offre Coach Ultra, drapeau screens.coach_reports). Les chiffres
   viennent des séances partagées, relues au moment de les écrire. Chaque texte passe sous les yeux du coach avant que le PDF existe. Rien ne
   part d'ici : le coach reçoit des fichiers et les envoie lui-même. Le nom et le logo restent sur cet appareil. Ni l'effort ressenti, ni une
   note n'entre dans un fichier, même partagés avec le coach (js/core/coach-rapport.js). */
(root => (root.TitanCoachModules ||= []).push((C) => {
  "use strict";
  const { T, F, UI, SP } = C, P = root.TitanCoachUI;
  const { esc, ecrire } = UI;
  const t = (cle, v) => T(`rapports.${cle}`, v);
  const ENTETE = "titan_coach_entete_v1:", LOGO = { l: 600, h: 240, poids: 8e6 }, PAGE = 100, PAGES = 60, ENSEMBLE = 3, MAX = 60;
  const FICHIERS = { TitanPdf: "/js/core/pdf.js?v=1", TitanZip: "/js/core/zip.js?v=1", TitanCoachRapport: "/js/core/coach-rapport.js?v=1" };
  const R = () => root.TitanCoachRapport;
  const permis = () => C.drapeau("screens.coach_reports"), ouvert = () => permis() && C.acces().offre?.plan === "coach_pro";
  const liens = () => C.mesLiens("coach").filter((l) => !l.paused), nomDe = (l) => C.autre(l, "coach");
  const dit = (cle) => Object.assign(Error(cle), { dit: t(cle) });
  const outils = async () => { try { await root.TitanNouvelle.charger(FICHIERS); } catch { throw dit("fichiersPanne"); } };
  function telecharger(nom, octets, type) {
    const url = URL.createObjectURL(new Blob([octets], { type })), a = Object.assign(document.createElement("a"), { href: url, download: nom });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  /* ---------- L'en-tête : le nom et le logo du coach ---------- */
  let enTete = null;
  C.vider.push(() => { enTete = null; });
  const nomParDefaut = () => liens()[0]?.coach_name || T("personne");
  function entete() {
    if (enTete) return enTete;
    let v = null;
    try { v = JSON.parse(localStorage.getItem(ENTETE + C.compte()) || "null"); } catch { /* mémoire abîmée : le nom du compte */ }
    const logo = v?.logo && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v.logo.url) && v.logo.l > 0 && v.logo.h > 0 ? v.logo : null;
    return (enTete = { nom: typeof v?.nom === "string" && v.nom.trim() ? v.nom.trim().slice(0, 60) : nomParDefaut(), logo });
  }
  /** Le logo devient un petit JPEG sur fond blanc : c'est ce que le PDF sait porter, et la place d'une mémoire d'appareil. */
  async function reduire(f) {
    if (!/^image\/(png|jpeg|webp)$/.test(f.type) || f.size > LOGO.poids) throw dit("logoRefuse");
    const url = URL.createObjectURL(f), img = new Image();
    try {
      img.src = url;
      await img.decode().catch(() => { throw dit("logoRefuse"); });
      const k = Math.min(1, LOGO.l / img.naturalWidth, LOGO.h / img.naturalHeight), c = document.createElement("canvas"), g = c.getContext("2d");
      c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
      g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      return { url: c.toDataURL("image/jpeg", 0.9), l: c.width, h: c.height };
    } finally { URL.revokeObjectURL(url); }
  }
  const octetsDe = (logo) => logo && { l: logo.l, h: logo.h, octets: Uint8Array.from(atob(logo.url.split(",")[1]), (c) => c.charCodeAt(0)) };
  function changerEntete(fini) {
    let logo = entete().logo;
    const d = C.formulaire({
      titre: t("entete"), oui: T("enregistrer"), relit: false,
      corps: `${P.champ({ id: "co-rapport-nom", nom: "nom", libelle: t("tonNom"), valeur: entete().nom, max: 60, requis: true, vide: t("nomVide") })}<div class="co-bloc" data-logo></div>${P.phrase(t("enteteGarde"))}`,
      envoyer: async (f) => {
        enTete = { nom: String(f.get("nom")).replace(/\s+/g, " ").trim(), logo };
        try { localStorage.setItem(ENTETE + C.compte(), JSON.stringify(enTete)); } catch { /* appareil plein : l'en-tête sert jusqu'à la fermeture */ }
      },
      avant: (f) => (String(f.get("nom") || "").trim() ? "" : t("nomVide")),
      apres: () => fini(),
    });
    if (!d) return;
    const zone = d.querySelector("[data-logo]"), erreur = d.querySelector("[data-erreur]");
    const dessiner = () => { zone.innerHTML = `${logo ? `<img class="co-logo" src="${logo.url}" alt="${esc(t("tonLogo"))}">` : ""}<div class="cm-boutons"><label class="bt c p44"><span>${ecrire(t(logo ? "changerLogo" : "choisirLogo"))}</span><input type="file" class="hors-ecran" accept="image/png,image/jpeg,image/webp" data-logo-fichier></label>${logo ? P.petit(t("retirerLogo"), { "data-logo-retirer": true }, "texte") : ""}</div>`; };
    dessiner();
    zone.addEventListener("click", (e) => { if (e.target instanceof Element && e.target.closest("[data-logo-retirer]")) { logo = null; dessiner(); /** @type {HTMLElement} */ (zone.querySelector("input")).focus(); } });
    zone.addEventListener("change", async (e) => {
      const f = /** @type {HTMLInputElement} */ (e.target).files?.[0];
      if (!f) return;
      erreur.textContent = "";
      try { logo = await reduire(f); } catch (err) { erreur.textContent = UI.insecables(err.dit || t("logoRefuse")); }
      if (d.open) dessiner();
    });
  }

  /* ---------- Lire, puis écrire ---------- */
  /** Toutes les pages d'une lecture, ou une erreur : un rapport à moitié lu serait un rapport faux. */
  async function entier(action, demande, l, j) {
    const rows = []; let env = null;
    for (let p = 0; p < PAGES; p++) {
      const r = await C.rpc(action, { link_id: l.id, ...demande, offset: rows.length }, j);
      if (!Array.isArray(r?.rows) || r.rows.length > PAGE || (r.owner !== undefined && r.owner !== j.owner)) throw Error("UNAVAILABLE");
      env = r; rows.push(...r.rows);
      if (!r.rows.length || rows.length >= Number(r.total)) break;
    }
    return { ...env, rows };
  }
  const mesure = (m, vide = t("sansTemps")) => (m === null ? vide : F().duration(m));
  const sportDe = (id) => (id === "unknown" ? T("bilan.sansSport") : SP().label(id));
  const majuscule = P.majuscule;
  const nomMois = (c) => new Date(`${c.slice(0, 7)}-01T12:00:00`).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
  /** « 1er » pour le premier du mois, partout dans un rapport. */
  const premier = (dit) => dit.replace(/^1(?!\d)/, "1er");
  const date = (c, avec) => premier(new Date(`${c}T12:00:00`).toLocaleDateString("fr-FR", avec));
  /** Un mois ne porte son nom que s'il est fini. Sinon, ses jours : « du 1er au 14 janvier 2027 ». */
  const entierement = (b) => (b.id === "mois" || b.id === "passe") && F().dateKey(F().addDays(new Date(`${b.au}T12:00:00`), 1)).endsWith("-01");
  function entreJours(du, au, mois = "long") {
    const fin = date(au, { day: "numeric", month: mois, ...(mois === "long" ? { year: "numeric" } : {}) });
    if (du === au) return { jour: fin };
    const memeMois = du.slice(0, 7) === au.slice(0, 7), memeAn = du.slice(0, 4) === au.slice(0, 4);
    return { du: date(du, { day: "numeric", ...(memeMois ? {} : { month: mois, ...(memeAn || mois !== "long" ? {} : { year: "numeric" }) }) }), au: fin };
  }
  const periodeDite = (b) => { if (entierement(b)) return nomMois(b.du); const e = entreJours(b.du, b.au); return e.jour ? t("leJour", { jour: e.jour }) : t("entre", e); };
  /** Une barre porte les jours qu'elle compte : « 1er au 3 janv. », pas la semaine entière. Au-delà de huit semaines, la place manque : le premier jour. */
  const barre = (s, r) => { const du = s.lundi < r.du ? r.du : s.lundi, bout = F().dateKey(F().addDays(new Date(`${s.lundi}T12:00:00`), 6)), e = entreJours(du, bout > r.au ? r.au : bout, "short"); return e.jour || (r.semaines.length > 8 ? date(du, { day: "numeric", month: "short" }) : t("entreFichier", e)); };
  /** Dans un nom de fichier, la date se range toute seule : 2027-01, ou les deux jours. */
  const periodeRangee = (b) => (b.id === "mois" || b.id === "passe" ? b.du.slice(0, 7) : t("entreFichier", { du: b.du, au: b.au }));
  /** Un rapport se garde : ses dates portent leur année. */
  const jourEcrit = (c) => date(c, { day: "numeric", month: "long", year: "numeric" });
  const faits = (r) => [[t("faits.seances"), String(r.seances)], [t("faits.temps"), mesure(r.minutes)], [t("faits.jours"), String(r.jours)], ...(r.sur ? [[t("faits.prevues"), t("faits.sur", { n: r.faites, de: r.sur })]] : [])];
  const bonjour = (nom) => { const prenom = root.TitanCoachTraiter?.prenom(nom) || ""; return prenom ? t("texte.bonjour", { nom: prenom }) : t("texte.bonjourSans"); };
  /** Des faits, sans jugement : le coach y ajoute son avis. */
  function texteDe(nom, r, b) {
    const quand = entierement(b) ? t("texte.enMois", { mois: nomMois(b.du) }) : majuscule(periodeDite(b));
    if (!r.seances) return [bonjour(nom), "", t("texte.rien", { quand })].join("\n");
    const tete = r.sports[0];
    return [bonjour(nom), "", t(r.minutes ? "texte.seances" : "texte.seancesSans", { quand, n: r.seances, temps: mesure(r.minutes) }), r.sur ? t("texte.prevues", { n: r.faites, de: r.sur }) : "", r.sports.length > 1 ? t("texte.sport", { sport: sportDe(tete.sport).toLocaleLowerCase("fr-FR"), n: tete.seances }) : ""].filter((x, i) => x || i === 1).join("\n");
  }
  const pdfDe = (x, b) => R().pdf({
    coach: entete().nom, logo: octetsDe(entete().logo), texte: x.texte, bref: faits(x.r), duree: (m) => F().duration(m),
    mots: { titre: t("pdf.titre", { nom: x.nom }), periode: majuscule(periodeDite({ id: b.id, du: x.r.du, au: x.r.au })), bref: t("pdf.bref"), semaines: t("pdf.semaines"), sports: t("pdf.sports"), source: `${t("pdf.source", { jour: jourEcrit(F().dateKey(new Date())) })}${x.r.sansDuree ? ` ${t("pdf.sansDuree", { n: x.r.sansDuree })}` : ""}` },
    semaines: x.r.semaines.map((s) => ({ nom: barre(s, x.r), minutes: s.minutes })), sports: x.r.sports.map((s) => [sportDe(s.sport), [t("seances", { n: s.seances }), s.minutes === null ? "" : F().duration(s.minutes)].filter(Boolean).join(", ")]),
  });

  function ouvrir(ids = []) {
    if (!ouvert()) return;
    const tous = liens(), seul = ids.length === 1, choisis = new Set(ids.filter((id) => tous.some((l) => l.id === id)));
    let etape = "demande", dossiers = [], ici = 0, b = null, rates = [], pre = "";
    const d = C.feuille({ titre: t("titre"), large: true, attrs: { "data-rapports": true }, contenu: '<div tabindex="-1" class="co-verifie" data-rapport-corps></div>', pied: '<p class="t-secondaire e" role="alert" data-erreur></p><p class="t-secondaire" role="status" data-etat></p><div data-rapport-pied></div>' });
    if (!d) return;
    const corps = d.querySelector("[data-rapport-corps]"), pied = d.querySelector("[data-rapport-pied]"), etat = d.querySelector("[data-etat]");
    const relus = () => dossiers.filter((x) => x.relu), encore = () => dossiers.findIndex((x) => !x.relu && !x.passe);
    const bouton = (n) => UI.bouton({ libelle: n ? t("preparer", { n }) : t("personne"), inactif: !n || n > MAX, attrs: { "data-rapport-preparer": true } });
    const demandeHtml = () => `<form class="co-forme" novalidate>${P.selecteur({ nom: "periode", libelle: T("bilan.periode"), valeur: pre, options: R().PERIODES.map((id) => ({ id, libelle: t(`periodes.${id}`, { mois: nomMois(R().bornes(id).du) }) })) })}</form>
      ${P.liste([UI.rangee({ visuel: entete().logo ? `<img class="co-logo petit" src="${entete().logo.url}" alt="">` : UI.icone("edit"), titre: entete().nom, detail: t(entete().logo ? "enteteAvec" : "enteteSans"), action: true, attrs: { "data-rapport-entete": true, "aria-haspopup": "dialog" } })])}
      ${seul ? P.phrase(t("pourLui", { nom: nomDe(tous.find((l) => l.id === ids[0]) || {}) })) : `<fieldset class="co-qui"><legend class="t-section">${ecrire(t("pourQui"))}</legend><label class="co-effet"><span class="co-case"><input type="checkbox" data-rapport-tous${tous.length && choisis.size === tous.length ? " checked" : ""}></span><span class="c t-ligne">${ecrire(t("tous", { n: tous.length }))}</span></label>${tous.map((l) => `<label class="co-effet"><span class="co-case"><input type="checkbox" data-rapport-qui="${esc(l.id)}"${choisis.has(l.id) ? " checked" : ""}></span><span class="c t-ligne">${ecrire(nomDe(l))}</span></label>`).join("")}</fieldset>`}${P.phrase(t("jamais"))}`;
    function relireHtml() {
      const x = dossiers[ici];
      return `<div class="co-bloc" data-rapport-de="${esc(x.id)}"><h3 class="t-section">${ecrire(x.nom)}</h3>${P.phrase(majuscule([dossiers.length > 1 ? t("rang", { n: ici + 1, de: dossiers.length }) : "", periodeDite(b)].filter(Boolean).join(", ")))}${P.valeurs(faits(x.r))}${P.zone({ id: "co-rapport-mot", nom: "mot", libelle: t("ton", { nom: x.nom }), valeur: x.texte, max: 1500, lignes: 8 })}${P.phrase(t("aRelire"))}</div>`;
    }
    const finHtml = () => `<div class="co-bloc"><p class="t-ligne" data-rapport-fin>${ecrire(relus().length ? t("relus", { n: relus().length }) : t("aucunRelu"))}</p>${relus().length ? P.phrase(t("envoie")) : ""}</div>${dossiers.length ? P.liste(dossiers.map((x, k) => `<div class="lig"><span class="c"><span class="t-ligne">${ecrire(x.nom)}</span><span class="t-secondaire">${ecrire(t(x.relu ? "relu" : "passe"))}</span></span>${P.petit(t("relire"), { "data-rapport-relire": String(k), "aria-label": t("relireLe", { nom: x.nom }) }, "texte")}</div>`)) : ""}${rates.length ? P.section(t("rates", { n: rates.length }), P.phrase(rates.join(", ")), { niveau: 3 }) : ""}`;
    function peindre(haut = true) {
      const n = relus().length;
      corps.innerHTML = etape === "demande" ? demandeHtml() : etape === "relire" ? relireHtml() : finHtml();
      pied.innerHTML = etape === "demande" ? bouton(choisis.size) : etape === "relire" ? `<div class="question">${UI.bouton({ libelle: t("cestRelu"), attrs: { "data-rapport-relu": true } })}${dossiers.length > 1 ? UI.bouton({ libelle: t("passer"), genre: "second", attrs: { "data-rapport-passer": true } }) : ""}</div>` : UI.bouton({ libelle: n ? t("telecharger", { n }) : t("aucunRelu"), icone: "download", inactif: !n, attrs: { "data-rapport-fichiers": true } });
      if (etape === "demande") P.brancherChoix(corps.querySelector("form"), { choisir: C.choisir, suivre: C.suivre });
      if (haut) { d.querySelector(".feuille-corps").scrollTop = d.scrollTop = 0; corps.focus({ preventScroll: true }); }
    }
    const garder = () => { const z = corps.querySelector("textarea"); if (z instanceof HTMLTextAreaElement && dossiers[ici]) dossiers[ici].texte = z.value; };
    /** Le suivant qui n'a pas été lu ; sinon, la fin. */
    const suivre = () => { const k = encore(); etape = k < 0 ? "fin" : "relire"; if (k >= 0) ici = k; peindre(); };
    async function preparer(bt) {
      pre = String(new FormData(corps.querySelector("form")).get("periode"));
      b = R().bornes(pre);
      const file = tous.filter((l) => choisis.has(l.id)); let faitsN = 0;
      dossiers = []; rates = [];
      const { ok } = await C.faire(bt, async (j) => {
        const reste = [...file];
        await Promise.all(Array.from({ length: ENSEMBLE }, async () => {
          for (let l = reste.shift(); l; l = reste.shift()) {
            etat.textContent = t("lecture", { n: ++faitsN, de: file.length });
            try {
              const [seances, propositions] = await Promise.all([entier("sessions", { from_date: b.du, to_date: b.au }, l, j), entier("assignments", {}, l, j)]), r = R().resume({ seances, propositions, du: b.du, au: b.au });
              if (!r) throw Error("UNAVAILABLE");
              dossiers.push({ id: l.id, nom: nomDe(l), revision: l.revision, r, texte: UI.insecables(texteDe(nomDe(l), r, b)), relu: false, passe: false });
            } catch (e) { if (!C.courant(j) || C.panneDe(e, j)) throw e; rates.push(nomDe(l)); }
          }
        }));
      }, { relit: false });
      etat.textContent = "";
      if (!ok || !d.open) return;
      const rang = new Map(file.map((l, k) => [l.id, k]));
      dossiers.sort((x, y) => rang.get(x.id) - rang.get(y.id));
      suivre();
    }
    async function fichiers(bt) {
      const { ok, valeur } = await C.faire(bt, async (j) => {
        // Le partage a pu changer pendant la relecture : il se vérifie une dernière fois, et ce qui n'est plus partagé ne sort pas.
        const s = await C.rpc("snapshot", {}, j), vifs = new Map((s?.links || []).filter((l) => s.owner === j.owner && l.coach_id === j.owner && !l.revoked_at && !l.paused).map((l) => [l.id, l.revision])), changes = relus().filter((x) => vifs.get(x.id) !== x.revision);
        if (changes.length) { for (const x of changes) dossiers.splice(dossiers.indexOf(x), 1); throw Object.assign(Error("SHARING"), { dit: t("partageChange", { noms: new Intl.ListFormat("fr-FR").format(changes.map((x) => x.nom)) }) }); }
        const quand = periodeRangee(b), l = relus().map((x) => ({ nom: t("nomFichier", { nom: x.nom, quand }) + ".pdf", octets: pdfDe(x, b) }));
        if (l.length === 1) telecharger(root.TitanZip.nommer([l[0].nom])[0], l[0].octets, "application/pdf"); else telecharger(`${t("nomFichiers", { quand })}.zip`, root.TitanZip.creer(l), "application/zip");
        return l.length;
      }, { relit: false });
      if (!d.open) return;
      if (!ok) return void peindre(false);
      d.close();
      UI.message({ texte: t("prets", { n: valeur }) });
    }
    d.addEventListener("change", (e) => {
      const i = e.target;
      if (!(i instanceof HTMLInputElement) || etape !== "demande") return;
      if (i.hasAttribute("data-rapport-tous")) { for (const l of tous) choisis[i.checked ? "add" : "delete"](l.id); for (const x of corps.querySelectorAll("[data-rapport-qui]")) x.checked = i.checked; }
      else if (i.dataset.rapportQui) { choisis[i.checked ? "add" : "delete"](i.dataset.rapportQui); corps.querySelector("[data-rapport-tous]").checked = choisis.size === tous.length; } else return;
      pied.innerHTML = bouton(choisis.size);
    });
    d.addEventListener("click", (e) => {
      const x = e.target instanceof Element ? e.target.closest("button") : null;
      if (!(x instanceof HTMLButtonElement) || C.occupe() || !C.vivante()) return;
      if (x.hasAttribute("data-rapport-entete")) return changerEntete(() => { if (d.open && etape === "demande") { pre = String(new FormData(corps.querySelector("form")).get("periode")); peindre(false); /** @type {HTMLElement} */ (corps.querySelector("[data-rapport-entete]")).focus(); } });
      if (x.hasAttribute("data-rapport-preparer")) return void preparer(x);
      if (x.hasAttribute("data-rapport-fichiers")) return void fichiers(x);
      if (x.dataset.rapportRelire) { ici = Number(x.dataset.rapportRelire); etape = "relire"; return peindre(); }
      if (x.hasAttribute("data-rapport-relu") || x.hasAttribute("data-rapport-passer")) { garder(); const oui = x.hasAttribute("data-rapport-relu"); Object.assign(dossiers[ici], { relu: oui, passe: !oui }); suivre(); }
    });
    pre = R().premiere();
    peindre(false);
  }

  /* ---------- Le tableau du mois ---------- */
  async function tableau() {
    const liste = R().mois(), id = await C.choisir({ titre: t("quelMois"), actif: liste[new Date().getDate() <= 7 ? 1 : 0].id, options: liste.map((m) => ({ id: m.id, libelle: majuscule(nomMois(m.du)) })) }), m = liste.find((x) => x.id === id);
    if (!m) return;
    const jours = [], fin = new Date(`${m.au}T00:00:00`); fin.setDate(fin.getDate() + 1);
    for (const x = new Date(`${m.du}T00:00:00`); x <= fin; x.setDate(x.getDate() + 1)) jours.push(x.toISOString());
    const { ok } = await C.faire(null, async (j) => {
      const r = await C.rpc("", { p_data: { days: jours, planned_from: m.du } }, j, "titan_coach_board_v1", true);
      if (r?.owner !== j.owner || !r.rows || typeof r.rows !== "object") throw Error("UNAVAILABLE");
      telecharger(`${t("nomTableau", { quand: m.id })}.csv`, R().tableau(liens().filter((l) => r.rows[l.id]).map((l) => ({ nom: nomDe(l), lu: r.rows[l.id] })), m, ["sportif", "seances", "minutes", "sans", "jours", "prevues", "faites", "refusees"].map((k) => t(`colonnes.${k}`))), "text/csv;charset=utf-8");
    }, { relit: false });
    if (ok) UI.message({ texte: t("tableauPret", { mois: nomMois(m.du) }) });
  }

  const pret = async (b) => (await C.faire(b, outils, { relit: false })).ok && ouvert();
  C.gestes["data-rapports-ouvrir"] = async (b) => {
    if (!(await pret(b))) return;
    if (!C.traiter.ouvert()) return ouvrir(C.series.choisis());
    const r = await C.choisir({ titre: t("rangee"), actif: "", options: [{ id: "pdf", libelle: t("desPdf"), note: t("desPdfDetail"), visuel: UI.icone("edit") }, { id: "mois", libelle: t("duMois"), note: t("duMoisDetail"), visuel: UI.icone("calendar") }] });
    if (r === "pdf") ouvrir(C.series.choisis()); else if (r === "mois") tableau();
  };
  C.gestes["data-rapport-pour"] = async (b, id) => { if (await pret(b)) ouvrir([id]); };
  C.rapports = {
    rangee: () => (ouvert() && liens().length ? UI.rangee({ visuel: UI.icone("download"), titre: t("rangee"), detail: t("rangeeDetail"), action: true, attrs: { "data-rapports-ouvrir": true, "aria-haspopup": "dialog" } }) : ""),
    bouton: (l) => (ouvert() && !l.paused ? UI.bouton({ libelle: t("titreUn"), genre: "second", attrs: { "data-rapport-pour": l.id, "aria-haspopup": "dialog" } }) : ""),
  };
}))(window);
