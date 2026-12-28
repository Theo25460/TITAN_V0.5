/* TITAN · Le même pont, deux histoires (mission F19) : dans un lieu où l'on a fait son choix, visiter celui d'une personne de sa Cordée qui veut bien
   le montrer, lui laisser un mot de la liste, et montrer les siens. Chargé par js/app/aventure.js après la Cordée, quand « screens.deux_histoires » est
   ouvert. Le serveur décide de tout ce qui se voit ; rien n'est gardé sur l'appareil. Sans réponse, l'histoire reste celle d'avant.
   Les règles : js/core/deux-histoires.js. */
(function (root) {
  "use strict";
  const UI = root.TitanUI, D = root.TitanDeuxHistoires, CM = root.TitanAtlasCommune;
  const { ecrire, bouton } = UI;
  const T = (cle, v) => UI.texte(`versions.${cle}`, v), TA = (cle) => UI.texte(`atlas.${cle}`);
  const E = () => root.TitanAtlasEtat, page = () => root.TitanAtlasPage;
  const { rpc, contexte, courant } = CM;
  const ouvert = () => root.titanFlags?.enabled?.("screens.deux_histoires", false) === true && root.titanFlags.enabled("screens.cordee_commune", false) === true;
  const invite = (c) => !c.id || c.id.startsWith("guest_");
  /** Mes choix que le serveur a reçus : un geste encore en route n'ouvre rien. */
  const recus = () => { const v = E()?.vue(); return v ? { pack: v.pack, etat: v.base.etat || v.etat } : null; };
  const FRAIS = 5 * 60_000;
  let brut = null, lue = "", quand = 0, visite = null;

  /** Une réponse du serveur, gardée tant que la page est ouverte. */
  function garder(x) { brut = x || null; page().dessiner(); visite?.revoir(); }
  /** Les versions se redemandent à chaque visite, quand mes choix changent, et au retour sur la page. Aucun choix : rien à demander. */
  async function lire() {
    const c = contexte(), v = recus(), s = v && D.signature(v.pack, v.etat), cle = `${c.id} ${s}`;
    if (!ouvert() || invite(c) || !s || (lue === cle && Date.now() - quand < FRAIS) || !root.navigator.onLine) return;
    lue = cle; quand = Date.now();
    try { garder(await rpc("titan_story_versions_v1", { p_region: v.pack.id }, c)); } catch { if (courant(c)) lue = ""; } // une lecture manquée ne se dit pas
  }
  const vues = () => { const v = recus(); return v && ouvert() && !invite(contexte()) ? D.lire(v.pack, v.etat, brut) : { cordee: false, montre: false, choix: {} }; };
  const de = (id) => vues().choix[id] || { visites: [], mots: [] };
  const dire = (e) => (root.navigator.onLine ? T(`refus.${D.refus(e) || "autre"}`) : T("reseau"));

  /* ---------- Dans la feuille d'un lieu, et dans l'Histoire ---------- */
  function lieuHtml(v, lieu) {
    const id = D.duLieu(v.pack, lieu), mien = recus();
    if (!id || !vues().cordee || !D.choix(mien.pack, mien.etat, id)) return "";
    return `<div class="at-lignes">${CM.ligne(T("ouvrir"), CM.enumerer(de(id).visites.map((x) => x.nom)), { "data-at": "versions", "data-id": id, "aria-haspopup": "dialog" })}</div>`;
  }
  const accordHtml = (montre) => `<div class="at-accord">${UI.interrupteur({ libelle: T("montrer"), detail: T("montrerAide"), coche: montre, attrs: { "data-versions": "" } })}
    <p class="t-secondaire">${["regle.apres", "regle.membres", "regle.arret"].map((c) => ecrire(T(c))).join(" ")}</p></div>`;
  const histoireHtml = () => { const x = vues(); return x.cordee ? `<section>${accordHtml(x.montre)}</section>` : ""; };

  /** Mon nom va être lu : un nom que personne n'a choisi se demande d'abord (js/app/nom.js). Reprendre un accord ou un mot ne demande rien. */
  const nommer = async () => Boolean(await root.TitanNom.avant());
  /** Donner ou reprendre son accord : un geste, sans question. L'interrupteur revient à sa place si le serveur n'a pas répondu. */
  async function montrer(boite) {
    const c = contexte(), oui = boite.checked;
    boite.disabled = true;
    if (oui && !(await nommer())) { boite.checked = false; boite.disabled = false; return; }
    try {
      const x = await rpc("titan_story_show_v1", { p_on: oui, p_region: E().vue().pack.id }, c);
      garder(x);
      UI.message({ texte: T(oui ? "montre" : "cache") });
    } catch (e) {
      if (!courant(c)) return;
      boite.checked = !oui; boite.disabled = false;
      UI.message({ texte: dire(e) });
    }
  }

  /* ---------- La visite ---------- */
  function ouvrir(id) {
    const c = contexte(), v = recus(), lieu = TA(`lieu.${D.lieuDe(v.pack, id)}`), mien = D.choix(v.pack, v.etat, id), d = page().pleinEcran("versions", T("titre", { lieu }));
    let chez = "", etat = "lire"; // chez : la personne visitée, "" pour soi ; etat : "lire", "pret" ou "seul" (sans réseau)
    d.innerHTML = `<div class="at-vallee at-pres" aria-hidden="true"></div><div class="at-passage at-visite"><h2 class="t-section" tabindex="-1">${ecrire(lieu)}</h2><div data-qui></div><div class="at-version" data-version aria-live="polite"></div></div>
      <footer class="at-pied">${bouton({ libelle: UI.texte("commun.fermer"), genre: "second", attrs: { "data-fin": true } })}</footer>`;
    const montrerCarte = root.TitanAtlasCarte.deuxFois(d.querySelector(".at-vallee"), { pack: v.pack, id }), qui = d.querySelector("[data-qui]"), zone = d.querySelector("[data-version]");
    function revoir() {
      const { visites, mots } = de(id), hote = etat === "pret" ? visites.find((x) => x.id === chez) : null, valeur = hote?.choix || mien, r = D.recit(v.pack, v.etat, id, valeur);
      if (!hote) chez = "";
      montrerCarte(D.avec(v.pack, v.etat, id, valeur));
      UI.poser(qui, etat === "pret" && visites.length ? UI.choix({ nom: T("qui"), actif: chez || "moi", options: [{ id: "moi", libelle: T("toi") }, ...visites.map((x) => ({ id: x.id, libelle: x.nom }))] }) : "");
      d.dataset.chez = hote ? "autre" : "moi";
      const texte = (cle) => `<p class="t-texte">${ecrire(TA(cle))}</p>`;
      const recit = `<h3 class="at-choix">${ecrire(TA(r.choix))}</h3><p class="t-secondaire">${ecrire(!hote ? T("tien") : valeur === mien ? T("pareil") : T("autre", { choix: TA(D.recit(v.pack, v.etat, id, mien).choix) }))}</p>
        <p class="t-etiquette">${ecrire(hote ? T("voit", { nom: hote.nom }) : T("tuVois"))}</p>${r.lieu.map(texte).join("")}${r.suite ? `<div class="at-suite">${page().qui(r.qui)}${texte(r.suite)}</div>` : ""}`;
      const mot = hote ? `<div class="at-lignes">${CM.ligne(T("laisser", { nom: hote.nom }), T(hote.mot ? `mot.${hote.mot}` : "sans"), { "data-mot": hote.id, "aria-haspopup": "dialog" })}</div><p class="t-secondaire">${ecrire(T("visite", { nom: hote.nom }))}</p>` : "";
      const chezMoi = etat === "seul" ? `<p class="t-secondaire" data-reseau>${ecrire(T("reseau"))}</p>` : etat === "lire" || !vues().cordee ? ""
        : `${visites.length ? "" : `<p class="t-secondaire" data-rien>${ecrire(T("rien"))}</p>`}${mots.length ? `<section class="at-mots"><h3 class="t-etiquette">${ecrire(T("recus"))}</h3>${mots.map((x) => `<p class="t-texte" data-recu>${ecrire(T("recu", { nom: x.nom, mot: T(`mot.${x.mot}`) }))}</p>`).join("")}</section>` : ""}${accordHtml(vues().montre)}`;
      UI.poser(zone, recit + (hote ? mot : chezMoi));
    }
    visite = { revoir };
    d.addEventListener("titan:choix", (e) => { chez = e.detail.choix === "moi" ? "" : e.detail.choix; revoir(); d.querySelector(".at-visite").scrollTop = 0; });
    d.addEventListener("change", (e) => { if (e.target.dataset.versions !== undefined) void montrer(e.target); });
    d.addEventListener("click", (e) => {
      const b = e.target instanceof Element ? e.target.closest("button") : null;
      if (b?.dataset.fin !== undefined) d.close(); else if (b?.dataset.mot) void laisser(id, b.dataset.mot);
    });
    d.addEventListener("close", () => { visite = null; });
    revoir();
    d.querySelector("h2").focus({ preventScroll: true });
    // Toujours la réponse d'aujourd'hui : une version reprise entre-temps ne s'affiche pas, même un instant.
    (root.navigator.onLine ? rpc("titan_story_versions_v1", { p_region: v.pack.id }, c) : Promise.reject(new Error("hors ligne"))).then((x) => {
      if (!d.open) { garder(x); return; }
      etat = "pret"; brut = x;
      const { visites } = de(id);
      chez = (visites.find((q) => q.choix !== mien) || visites[0])?.id || "";
      garder(x);
    }, (e) => {
      if (!courant(c)) return;
      if (D.absent(e)) { garder(null); d.close(); return; }
      etat = "seul"; revoir();
    });
  }
  /** Un mot de la liste. Le même geste le change ou le reprend. */
  async function laisser(id, hote) {
    const c = contexte(), x = de(id).visites.find((q) => q.id === hote);
    if (!x) return;
    const actif = x.mot || "aucun", mot = await UI.choisir({ titre: T("laisser", { nom: x.nom }), actif, espace: "aventure", options: [{ id: "aucun", libelle: T("sans") }, ...D.MOTS.map((m) => ({ id: m, libelle: T(`mot.${m}`) }))] });
    if (!mot || mot === actif || !courant(c) || (mot !== "aucun" && !(await nommer())) || !courant(c)) return;
    try {
      garder(await rpc("titan_story_word_v1", { p_region: E().vue().pack.id, p_fork: id, p_host: hote, p_word: mot === "aucun" ? "" : mot }, c));
      UI.message({ texte: mot === "aucun" ? T("retire") : T("laisse", { nom: x.nom }) });
    } catch (e) {
      if (!courant(c)) return;
      UI.message({ texte: dire(e) });
      // Partie entre-temps : la liste se relit, et la version s'en va de l'écran.
      if (D.refus(e) === "partie") try { garder(await rpc("titan_story_versions_v1", { p_region: E().vue().pack.id }, c)); } catch { /* la prochaine ouverture relira */ }
    }
  }

  root.TitanAtlasVersions = { lire, lieuHtml, histoireHtml, montrer, gestes: { versions: ouvrir } };
  root.addEventListener("titan:atlas-updated", () => { void lire(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) void lire(); });
  root.addEventListener("titan:account-changing", () => { brut = null; lue = ""; visite = null; });
  void lire();
})(window);
