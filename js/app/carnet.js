/* TITAN · Mon carnet (mission F21) : l'enregistrer depuis Réglages, et le vérifier avant de le réimporter (js/app/migration.js).
   Chargé à l'ouverture seulement, avec le format et la vérification (js/core/carnet-scelle.js), partagés avec l'application et la page de lecture.
   Le sceau vient de la fonction carnet-sceau ; sans elle, le même carnet s'écrit ici, sans sceau, et l'écran le dit. Rien n'est gardé. */
(function (root) {
  "use strict";
  const UI = root.TitanUI, { ecrire } = UI;
  const T = (cle, v) => root.titanTexte(`carnetScelle.${cle}`, v);
  const PAGE = "/assets/carnet/lire-mon-carnet-titan.html";
  const invite = () => !root.state?.user?.id || String(root.state.user.id).startsWith("guest_");

  const charges = new Map();
  const script = (src) => charges.get(src) || charges.set(src, new Promise((ok, non) => {
    const s = document.createElement("script");
    s.src = src; s.onload = () => ok(null);
    s.onerror = () => { s.remove(); charges.delete(src); non(new Error("CARNET_CHARGEMENT")); };
    document.head.append(s);
  })).get(src);
  /** Tout ce qu'il faut pour lire, vérifier et écrire un carnet. */
  async function charger() {
    await Promise.all([script("/js/vendor/tweetnacl-1.0.3.js"), script("/js/core/carnet-cles.js?v=1"), script("/js/core/carnet-scelle.js?v=1"), script("/js/core/carnet-cachet.js?v=1"), script("/js/textes/carnet.js?v=1")]);
  }
  /** Les phrases de l'Atlas, pour nommer l'aventure d'un carnet écrit ici. Sans elles, le carnet dit ses comptes. */
  const chargerAtlas = () => Promise.all([script("/js/textes/atlas.js?v=1"), script("/js/core/atlas-moteur.js?v=1").then(() => script("/js/core/atlas-aube.js?v=1")).then(() => script("/js/core/atlas-partie.js?v=1"))]).then(() => true, () => false);
  const hexa = (tampon) => Array.from(new Uint8Array(tampon), (x) => x.toString(16).padStart(2, "0")).join("");
  const outils = () => ({
    nacl: root.nacl, cles: root.TitanCarnetCles,
    hacher: root.crypto?.subtle ? async (t) => hexa(await root.crypto.subtle.digest("SHA-512", new TextEncoder().encode(t))) : null,
  });

  /** Ce que TITAN peut promettre avant d'enregistrer : « scelle », ou pourquoi il n'y aura pas de sceau. */
  const promesse = () => (!root.TitanCarnetCles.some((c) => !c.jusque && !c.perdue) ? "cle" : invite() ? "invite" : !navigator.onLine ? "horsLigne" : "scelle");
  const contexte = () => {
    const id = root.state?.user?.id, client = root.titanClient, epoque = root.titanAccountTransition?.epoch;
    return { id, client, la: () => root.state?.user?.id === id && root.titanClient === client && root.titanAccountTransition?.epoch === epoque && !root.titanAccountTransition?.active };
  };
  async function jeton({ id, client }) {
    const { data, error } = await client.auth.getSession();
    if (error || !data?.session?.access_token || data.session.user?.id !== id) throw new Error("CARNET_COMPTE");
    return data.session.access_token;
  }

  /** Le carnet scellé par le serveur, relu ici avant d'être enregistré : un sceau que cet appareil ne reconnaît pas n'est pas annoncé. */
  async function scelle(ici, sante) {
    const r = await fetch("/.netlify/functions/carnet-sceau", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${await jeton(ici)}` }, body: JSON.stringify({ sante }), cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(60000) });
    if (!r.ok) throw Object.assign(new Error("CARNET_SCEAU"), { code: (await r.json().catch(() => null))?.code });
    const C = root.TitanCarnetScelle, texte = await r.text(), f = C.lire(texte), verdict = await C.verifier(f, outils());
    if (verdict.etat !== "scelle") throw new Error("CARNET_SCEAU");
    return { texte, n: C.seancesDe(f).length, verdict };
  }
  /** Le même carnet, écrit ici et sans sceau : depuis le compte, ou depuis cet appareil quand le compte ne répond pas. */
  async function libre(ici, sante) {
    const C = root.TitanCarnetScelle, u = root.state?.user || {};
    let brut = { profile: { username: u.name, level: u.level, xp: u.xp }, trainingLogs: structuredClone([...(root.state?.history || []), ...(root.state?.archivedHistory || [])]) }, source = "appareil";
    if (!invite() && ici.client && navigator.onLine) {
      const acces = await jeton(ici);
      const { data, error } = await ici.client.rpc("export_own_data").setHeader("Authorization", `Bearer ${acces}`).then((r) => r, (e) => ({ data: null, error: e }));
      if (!error && data?.userId === ici.id) { brut = data; source = "compte"; await chargerAtlas(); }
    }
    const f = C.fichier(C.composer(brut, { noms: C.nomsDe({ t: root.TITAN_TEXTES.atlas ? (k, v) => root.titanTexte(`atlas.${k}`, v) : null }), source, sante }));
    return { texte: C.ecrire(f), n: C.seancesDe(f).length, verdict: { etat: "libre" }, source };
  }
  function enregistrer(texte) {
    const url = URL.createObjectURL(new Blob([texte], { type: "application/json" })), a = document.createElement("a"), d = new Date();
    a.href = url;
    a.download = `carnet-titan-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /* ---------- La feuille « Mon carnet » ---------- */
  function dessiner(etat) {
    const p = (t, classe = "t-secondaire") => `<p class="${classe}">${ecrire(t)}</p>`, occupe = etat.occupe;
    const suite = `<div class="rg-suite">${UI.rangee({ titre: T("lire"), detail: T("lireDetail"), href: "/lire-mon-carnet", attrs: { "data-carnet-lire": true } })}
      <a class="lig" href="${PAGE}" download="lire-mon-carnet-titan.html" data-carnet-garder><span class="c"><span class="t-ligne">${ecrire(T("garder"))}</span><span class="t-secondaire">${ecrire(T("garderDetail"))}</span></span>${UI.icone("download")}</a></div>`;
    if (etat.fait) return `<div class="rg-carnet" data-carnet-fait="${etat.fait.verdict.etat}"><span data-carnet-cachet></span><div role="status"><p class="t-ligne">${ecrire(T(`fait.${etat.fait.verdict.etat}`))}</p>${p(T("faitDetail", { n: etat.fait.n }))}${etat.fait.source === "appareil" && !invite() ? p(T("faitAppareil")) : ""}</div></div>${suite}`;
    // Une phrase, l'avertissement, la mesure de santé, le bouton. Un carnet qui ne sera pas scellé le dit ici ; le reste est derrière « En savoir plus » (F39).
    const promis = etat.promesse, dit = `<p class="t-secondaire" data-carnet-promesse="${promis}">${ecrire(promis === "scelle" ? T("prouve") : T(`sansSceau.${promis}`))}</p>`;
    const local = promis === "invite" || promis === "horsLigne" || (promis === "cle" && (invite() || !navigator.onLine));
    return `${p(T("intro"), "t-texte")}${p(T("relire"))}
      ${UI.interrupteur({ libelle: T("sante"), detail: T("santeDetail"), coche: etat.sante, inactif: occupe, attrs: { "data-carnet-sante": true } })}
      ${promis === "scelle" ? "" : `<section class="rg-dedans">${dit}${local ? p(T("appareil")) : ""}</section>`}
      <p class="rg-erreur" role="alert">${ecrire(etat.erreur ? T(`refus.${etat.erreur}`) : "")}</p>
      <div class="rg-pile">${UI.bouton({ libelle: T(occupe ? "enCours" : etat.erreur ? "encore" : "enregistrer"), icone: occupe ? "" : "download", inactif: occupe, attrs: { "data-carnet-enregistrer": true } })}${etat.erreur && etat.erreur !== "panne" ? UI.bouton({ libelle: T("sans"), genre: "second", inactif: occupe, attrs: { "data-carnet-sans": true } }) : ""}</div>
      ${etat.plus ? `<section class="rg-dedans"><h3 class="t-ligne" tabindex="-1" data-carnet-dedans>${ecrire(T("dedans"))}</h3><ul class="t-secondaire">${root.TITAN_TEXTES.carnetScelle.contient.map((l) => `<li>${ecrire(l)}</li>`).join("")}</ul>${p(T("absents"))}</section>
      ${promis === "scelle" ? `<section class="rg-dedans"><h3 class="t-ligne">${ecrire(T("sceau"))}</h3>${dit}</section>` : ""}${suite}` : UI.bouton({ libelle: T("plus"), genre: "texte", attrs: { "data-carnet-plus": promis } })}`;
  }

  async function ouvrir() {
    await charger();
    const ici = contexte(), corps = document.createElement("div");
    corps.className = "rg-corps"; corps.dataset.carnet = "";
    const etat = { sante: root.TitanAccordsCompte?.accordee() === true, promesse: promesse(), occupe: false, erreur: "", fait: null, plus: false };
    const rendre = () => {
      corps.innerHTML = dessiner(etat);
      if (etat.fait?.verdict.etat === "scelle") corps.querySelector("[data-carnet-cachet]").append(root.TitanCarnetCachet.noeud(root.TitanCarnetCachet.dessin(etat.fait.verdict.empreinte), "rg-cachet"));
    };
    const relire = () => { if (!etat.occupe && !etat.fait && etat.promesse !== promesse()) { etat.promesse = promesse(); etat.erreur = ""; rendre(); } };
    rendre();
    const d = UI.feuille({ titre: T("titre"), contenu: corps, surFermeture: () => { root.removeEventListener("online", relire); root.removeEventListener("offline", relire); root.removeEventListener("titan:account-changing", partir); } });
    const partir = () => d.close();
    root.addEventListener("online", relire); root.addEventListener("offline", relire); root.addEventListener("titan:account-changing", partir);
    async function faire(sans) {
      if (etat.occupe) return;
      etat.occupe = true; etat.erreur = ""; rendre();
      const vise = sans ? "libre" : etat.promesse === "scelle" ? "scelle" : "libre";
      let fait = null, erreur = "";
      try { fait = await (vise === "scelle" ? scelle(ici, etat.sante) : libre(ici, etat.sante)); } catch (e) { erreur = vise === "libre" ? "panne" : e?.code === "TROP_GROS" ? "gros" : "sceau"; }
      // Un carnet qui arrive après un changement de compte n'est ni montré ni enregistré.
      if (!d.open || !ici.la()) return;
      etat.occupe = false; etat.erreur = erreur; etat.fait = fait;
      if (fait) enregistrer(fait.texte);
      rendre();
      if (!fait) /** @type {HTMLElement} */ (corps.querySelector("[data-carnet-enregistrer]")).focus({ preventScroll: true });
      else d.querySelector("h2")?.focus({ preventScroll: true });
    }
    corps.addEventListener("click", (e) => {
      const b = /** @type {Element} */ (e.target).closest("button");
      if (b?.hasAttribute("data-carnet-enregistrer")) void faire(false);
      if (b?.hasAttribute("data-carnet-sans")) void faire(true);
      if (b?.hasAttribute("data-carnet-plus")) { etat.plus = true; rendre(); /** @type {HTMLElement} */ (corps.querySelector("[data-carnet-dedans]")).focus({ preventScroll: true }); }
    });
    corps.addEventListener("change", (e) => { const c = /** @type {HTMLInputElement} */ (e.target); if (c.dataset.carnetSante !== undefined) etat.sante = c.checked; });
    return d;
  }

  /* ---------- Avant un réimport ---------- */
  /** Le sceau d'un fichier, vérifié ici, et ce que ce compte peut en reprendre (TitanMigration.carnet). La marque du compte vient du serveur ; un
      serveur qui ne connaît pas les carnets, ou dont le drapeau est fermé, importe ce fichier comme tout autre export. */
  async function verdict(texte, rpc) {
    await charger();
    const C = root.TitanCarnetScelle, dit = await root.TitanMigration.carnet(texte, {
      ...outils(),
      marque: async () => {
        try { return await rpc("titan_carnet_mark_v1", {}); } catch (e) {
          if (e?.code === "PGRST202" || /FEATURE_DISABLED|Could not find the function/.test(String(e?.message))) return null;
          throw e;
        }
      },
    });
    return { ...dit, sante: !dit.refus && C.seancesDe(C.lire(texte)).some((s) => C.SANTE.some((k) => s.details?.extras?.[k] !== undefined)) };
  }

  root.TitanCarnet = { ouvrir, verdict };
})(/** @type {any} */ (window));
