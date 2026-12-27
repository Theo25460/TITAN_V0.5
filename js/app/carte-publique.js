/* TITAN · La carte publique, dans le Profil (L7 : PRF-10, PRF-11) : l'aperçu en haut, les interrupteurs dessous, au même écran.
   L'aperçu est la carte que les autres ouvrent (js/app/carte-athlete.js), avec les chiffres du journal déjà sur la page. Le partage
   (lien, code QR, nouveau lien) s'ouvre dans une feuille. Chaque changement attend la réponse du serveur (js/app/profil-serveur.js). */
(function (root) {
  "use strict";
  const UI = root.TitanUI, S = root.TitanProfilServeur;
  const { esc, ecrire, texte, bouton } = UI;
  const T = (cle, v) => texte(`profil.publique.${cle}`, v);
  const BLOCS = ["name", "level", "totals", "sports", "titles"];
  const P = () => root.TitanProgress, F = () => root.TitanFormat;
  const dire = (phrase) => UI.message({ texte: phrase });
  const adresse = () => `https://titan-app.fr/u/${S.etat().carte?.slug || ""}`;

  /** Ce que les autres verraient, avec les mêmes règles que le serveur : six sports au plus, du plus pratiqué au moins pratiqué. */
  function donnees() {
    const { carte, porte, vitrine, titres } = S.etat(), montre = (k) => carte.show?.[k] !== false, u = root.titanShell.user();
    const liste = P().activeLogs(root.state?.history || []), sports = P().mastery(liste).sort((a, b) => b.minutes - a.minutes);
    return {
      name: montre("name") ? root.state.user.name || T("anonyme") : T("anonyme"), avatar: u.avatar, graine: carte.slug || u.id, appearance: { frame: u.frame },
      level: montre("level") ? root.TitanData.progression().level : null,
      totals: montre("totals") ? { sessions: liste.length, minutes: sports.reduce((n, s) => n + s.minutes, 0), weeks: new Set(liste.map((l) => F().dateKey(F().weekStart(root.TitanTraining.at(l))))).size } : null,
      sports: montre("sports") ? sports.slice(0, 6) : [], titles: montre("titles") ? titres || [] : [],
      titre: montre("titles") ? porte : null, vitrine: montre("titles") ? vitrine || [] : [],
    };
  }
  function html() {
    const e = S.etat(), carte = e.carte;
    if (!carte) {
      if (e.carteAbsente) return `<p class="t-texte" role="status">${ecrire(T("absente"))}</p>`;
      if (!root.navigator.onLine) return `<p class="t-texte" role="status">${ecrire(T("horsLigne"))}</p>`;
      if (e.carteEnPanne) return `<div class="pf-sec"><p class="t-texte" role="alert">${ecrire(T("panne"))}</p>${bouton({ libelle: texte("commun.reessayer"), genre: "second", petit: true, attrs: { "data-carte-relire": true } })}</div>`;
      return UI.squelette();
    }
    const occupe = S.occupe("carte");
    return `<div class="pf-apercu"${carte.enabled ? "" : " data-eteinte"} role="group" aria-label="${esc(T("apercu"))}" data-carte-apercu>${root.TitanCarteAthlete.html(donnees(), { apercu: true })}</div>
      ${UI.interrupteur({ libelle: T("activer"), detail: T("activerAide"), coche: carte.enabled === true, inactif: occupe, attrs: { "data-carte-active": true } })}
      ${carte.enabled ? `<fieldset class="pf-montre"><legend class="hors-ecran">${ecrire(T("montre"))}</legend>${BLOCS.map((k) => UI.interrupteur({ libelle: T(`montrer.${k}`), coche: carte.show?.[k] !== false, inactif: occupe, attrs: { "data-carte-montre": k } })).join("")}</fieldset>` : ""}
      <p class="t-secondaire">${ecrire(T("prive"))}</p><p class="hors-ecran" role="status" data-carte-attente>${occupe ? ecrire(T("enregistre")) : ""}</p>`;
  }

  async function changer(e) {
    const c = e.target, d = c?.dataset || {}, bloc = d.carteMontre, active = "carteActive" in d;
    if (!bloc && !active) return;
    const ici = active ? "[data-carte-active]" : `[data-carte-montre="${bloc}"]`, contexte = S.contexte();
    try {
      if (!root.navigator.onLine) dire(texte("profil.reseau"));
      else if (active && c.checked && !(await root.TitanNom.avant())) { /* fermée : rien ne change, l'interrupteur revient */ }
      else if (await S.carte(active ? { active: c.checked } : { montre: { [bloc]: c.checked } }) && active) dire(T(S.etat().carte.enabled ? "activee" : "desactivee"));
    } catch (erreur) { if (S.encore(contexte)) root.TitanProfil.refus(erreur); }
    if (!S.encore(contexte)) return;
    root.TitanProfil.rendre();
    if (document.activeElement === document.body) /** @type {HTMLElement | null} */ (document.querySelector(`#profil ${ici}`))?.focus({ preventScroll: true });
  }

  /* ---------- Partager : le lien, son code QR, un nouveau lien ---------- */
  function code() {
    if (!root.qrcode) return "";
    const q = root.qrcode(0, "M");
    q.addData(adresse());
    q.make();
    return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
  }
  function partager() {
    const slug = S.etat().carte.slug, contexte = S.contexte();
    const contenu = () => `<div class="pf-code" role="img" aria-label="${esc(T("qr"))}">${code()}</div>
      <input class="pf-adresse" readonly value="${esc(adresse())}" aria-label="${esc(T("lien"))}">
      <div class="duo">${bouton({ libelle: T("copier"), icone: "copy", attrs: { "data-carte-copier": true } })}${bouton({ libelle: T("voir"), genre: "second", icone: "eye", href: `/u/${slug}`, attrs: { target: "_blank", rel: "noopener" } })}</div>
      ${bouton({ libelle: T("nouveau"), genre: "texte", attrs: { "data-carte-nouveau": true } })}`;
    const corps = document.createElement("div");
    corps.className = "pf-corps";
    corps.innerHTML = contenu();
    const d = UI.feuille({ titre: T("partager"), contenu: corps });
    if (!root.qrcode) void root.TitanCard?.loadQr?.().then(() => { if (d.isConnected && S.encore(contexte)) corps.querySelector(".pf-code").innerHTML = code(); });
    d.addEventListener("click", async (e) => {
      const b = e.target instanceof Element ? e.target.closest("button") : null;
      if (!b) return;
      if ("carteCopier" in b.dataset) {
        try { await navigator.clipboard.writeText(adresse()); dire(T("copie")); } catch { dire(T("copieRatee")); }
      } else if ("carteNouveau" in b.dataset) { d.close(); void nouveauLien(contexte); }
    });
  }
  let question = false;
  async function nouveauLien(contexte) {
    if (question || S.occupe("carte")) return;
    question = true;
    try {
      if (await UI.demander({ titre: T("nouveauTitre"), phrase: T("nouveauPhrase"), oui: T("nouveauOui") }) !== true || !S.encore(contexte)) return;
      if (!root.navigator.onLine) return dire(texte("profil.reseau"));
      if (await S.carte({ nouveauLien: true })) { dire(T("nouveauFait")); partager(); }
    } catch { if (S.encore(contexte)) dire(T("nouveauRate")); } finally { question = false; }
  }

  root.TitanCartePublique = {
    id: "public", titre: () => T("titre"), html, changer,
    outils: () => (S.etat().carte?.enabled ? UI.boutonIcone({ icone: "share", nom: T("partager"), attrs: { "data-carte-partager": true, "aria-haspopup": "dialog" } }) : ""),
    toucher: (b) => { if ("cartePartager" in b.dataset) partager(); else if ("carteRelire" in b.dataset) void S.relire(); },
  };
})(window);
