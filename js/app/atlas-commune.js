/* TITAN · La Cordée sur la carte de l'Atlas (mission N8) : les cairns des relations et leur mot, ce que la Cordée a bâti, une épreuve passée
   pour un défi. Chargé par js/app/aventure.js quand « screens.atlas » et « screens.cordee_commune » sont ouverts. Sans réponse du serveur,
   la carte reste celle d'avant : l'histoire ne dépend jamais des autres. */
(function (root) {
  "use strict";
  const UI = root.TitanUI, K = root.TitanCordeeCommune;
  const { esc, ecrire, bouton } = UI;
  const T = (cle, v) => UI.texte(`commune.${cle}`, v);
  const E = () => root.TitanAtlasEtat, A = () => root.TitanAtlas;
  /** Où se voit un ouvrage de la Cordée : le lieu de l'histoire où il a sa place, et le décalage de sa vignette sur la carte. */
  const OU = { four: ["hameau", 86, -58], passerelle: ["passerelle", -78, -66], salle: ["refuge", 80, -70] };
  const ouvert = () => root.titanFlags?.enabled?.("screens.cordee_commune", false) === true;
  const contexte = () => ({ id: root.state?.user?.id || "", epoque: root.titanAccountTransition?.epoch });
  const courant = (c) => { const d = contexte(); return Boolean(c.id) && !root.titanAccountTransition?.active && c.id === d.id && c.epoque === d.epoque; };
  let cairns = [], batis = [], lu = "", defi = null;

  async function rpc(nom, params, c) {
    const { data } = await root.titanClient.auth.getSession(), s = data?.session;
    if (!s?.access_token || s.user?.id !== c.id || !courant(c)) throw new Error("ATLAS_SESSION_CHANGED");
    const r = await root.titanClient.rpc(nom, params).setHeader("Authorization", `Bearer ${s.access_token}`);
    if (!courant(c)) throw new Error("ATLAS_SESSION_CHANGED");
    if (r.error) throw r.error;
    return r.data;
  }
  /** Une lecture par visite et par compte. Une lecture manquée ne se dit pas : rien ne manque à l'histoire. */
  async function lire() {
    const c = contexte();
    if (!ouvert() || !c.id || c.id.startsWith("guest_") || lu === c.id || !root.navigator.onLine || !E()?.vue()) return;
    lu = c.id;
    const [x, y] = await Promise.allSettled([rpc("titan_friend_cairns_v1", { p_region: E().vue().pack.id }, c), rpc("titan_crew_v1", {}, c)]);
    if (!courant(c)) return;
    if (Array.isArray(x.value)) cairns = x.value.filter((m) => m?.kind === "cairn");
    if (Array.isArray(y.value?.built)) batis = y.value.built.filter((o) => OU[o?.work]);
    if (cairns.length || batis.length) root.TitanAtlasPage.dessiner();
  }

  /* ---------- Sur la carte ---------- */
  const monCairn = (v, lieu) => A().faits(v.pack, v.etat)[`libre.${lieu}`] === "cairn";
  const derniers = () => [...new Map([...batis].reverse().map((o) => [o.work, o])).values()];
  const image = (o) => `/assets/atlas/ouvrages/${o.work}-3${K.DECORS.includes(o.decor) ? `-${o.decor}` : ""}.webp`;
  /** Les petites choses posées près des lieux : [ce que c'est, x, y], en pixels de la carte. */
  function signes(v) {
    if (!ouvert()) return [];
    const lieux = v.pack.carte.lieux, poses = new Set(cairns.map((m) => m.place));
    for (const k of Object.keys(A().faits(v.pack, v.etat))) if (k.startsWith("libre.") && monCairn(v, k.slice(6))) poses.add(k.slice(6));
    return [...derniers().map((o) => { const [l, x, y] = OU[o.work]; return { quoi: "ouvrage", lieu: l, image: image(o), x: lieux[l][0] + x, y: lieux[l][1] + y }; }),
      ...[...poses].filter((l) => lieux[l]).map((l) => ({ quoi: "cairn", x: lieux[l][0] + 40, y: lieux[l][1] - 12 }))];
  }

  /* ---------- Dans la feuille d'un lieu ---------- */
  const ligne = (titre, detail, attrs) => `<button type="button" class="lig"${UI.attributs(attrs)}><span class="c"><span class="t-ligne">${ecrire(titre)}</span>${detail ? `<span class="t-secondaire">${ecrire(detail)}</span>` : ""}</span></button>`;
  const motDe = (lieu) => cairns.find((m) => m.place === lieu && m.who?.me)?.word || "";
  function lieuHtml(v, lieu) {
    if (!ouvert()) return "";
    const siens = cairns.filter((m) => m.place === lieu && !m.who?.me), ici = A().ici(v.pack, v.etat).lieu === lieu, mot = motDe(lieu);
    const dits = siens.slice(0, 3).map((m) => `<p class="t-secondaire" data-cairn>${ecrire(m.word ? T("carte.cairnDe", { nom: m.who?.name || T("membre"), mot: T(`mot.${m.word}`) }) : T("carte.cairnMuet", { nom: m.who?.name || T("membre") }))}</p>`).join("");
    const lignes = [...derniers().filter((o) => OU[o.work][0] === lieu).map((o) => ligne(T(`ouvrage.${o.work}`), T("carte.bati"), { "data-at": "cordee-ouvrage", "data-id": o.id, "aria-haspopup": "dialog" })),
      ...(ici && monCairn(v, lieu) && root.navigator.onLine ? [ligne(T("carte.cairnMot"), mot ? T(`mot.${mot}`) : "", { "data-at": "cordee-mot", "data-id": lieu, "aria-haspopup": "dialog" })] : [])];
    return `${dits}${lignes.length ? `<div class="at-lignes">${lignes.join("")}</div>` : ""}`;
  }
  function voirOuvrage(id) {
    const o = batis.find((x) => x.id === id);
    if (!o) return;
    const noms = (o.names || []).map((p) => (p.me ? UI.texte("communaute.toi") : p.name)), dit = noms.length ? T("chronique.par", { noms: enumerer(noms), jour: jour(o.finishedAt) }) : "";
    UI.feuille({ titre: T(`ouvrage.${o.work}`), espace: "aventure", contenu: `<div class="cr-feuille" data-ouvrage-bati="${esc(o.id)}"><img class="at-bati" src="${esc(image(o))}" alt="" width="1080" height="720" decoding="async">${o.inscription ? `<p class="t-texte">${ecrire(T("cite", { texte: o.inscription }))}</p>` : ""}<p class="t-secondaire">${ecrire(dit)}</p>${bouton({ libelle: T("nom"), genre: "second", href: "/social?vue=equipe" })}</div>` });
  }
  const enumerer = (noms) => (noms.length < 2 ? noms[0] || "" : T("et", { debut: noms.slice(0, -1).join(", "), fin: noms.at(-1) }));
  const jour = (iso) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }).replace(/^1 /, "1er ");
  /** Un mot de la liste sur son cairn. Rien ne s'écrit à la main : personne ne peut blesser. */
  async function choisirMot(lieu) {
    const c = contexte(), actif = motDe(lieu) || "aucun", mot = await UI.choisir({ titre: T("carte.cairnMot"), actif, espace: "aventure", options: [{ id: "aucun", libelle: T("carte.cairnSans") }, ...K.MOTS.map((m) => ({ id: m, libelle: T(`mot.${m}`) }))] });
    if (!mot || mot === actif || !courant(c)) return;
    try {
      await rpc("titan_cairn_word_v1", { p_region: E().vue().pack.id, p_place: lieu, p_word: mot === "aucun" ? "" : mot }, c);
      cairns = [...cairns.filter((m) => !(m.place === lieu && m.who?.me)), ...(mot === "aucun" ? [] : [{ place: lieu, kind: "cairn", word: mot, who: { me: true } }])];
      if (mot !== "aucun") UI.message({ texte: T("carte.cairnPose") });
      root.TitanAtlasPage.dessiner();
    } catch (e) { if (courant(c)) UI.message({ texte: dire(e) }); }
  }
  const dire = (e) => { const code = K.refus(e); return code ? T(`refus.${code}`) : UI.texte(root.navigator.onLine ? "atlas.fait.erreur" : "aventure.refus.appareil"); };

  /* ---------- Une épreuve pour un défi ---------- */
  /** /adventure?defi=…&epreuve=… : l'épreuve s'ouvre une fois, sans bouger le personnage ni son Élan. */
  function arriver() {
    const p = new URLSearchParams(root.location.search), id = p.get("defi"), epreuve = p.get("epreuve");
    if (!/^[0-9a-f-]{36}$/.test(id || "") || !/^[a-z0-9_]{1,30}$/.test(epreuve || "")) return;
    defi = { defi: id, epreuve };
  }
  function prendreDefi(v) {
    const d = defi;
    if (!d || !ouvert()) return null;
    defi = null;
    const p = new URLSearchParams(root.location.search); p.delete("defi"); p.delete("epreuve");
    root.history.replaceState(root.history.state, "", `${root.location.pathname}${p.size ? `?${p}` : ""}${root.location.hash}`);
    return v.pack.epreuves[d.epreuve] ? d : null;
  }
  const envoyer = (d, gestes, outil) => { const c = contexte(); return rpc("titan_defi_result_v1", { p_challenge: d.defi, p: { moves: gestes, tool: outil || "" } }, c).then(() => ({ ok: true, texte: T("defis.compte") }), (e) => ({ ok: false, texte: dire(e) })); };
  const voirDefi = () => bouton({ libelle: T("defis.voir"), href: "/social?vue=defis" });
  /** Après une épreuve réussie dans l'histoire : la laisser à quelqu'un, si on veut. */
  const laisser = (id) => (ouvert() && root.navigator.onLine && !String(contexte().id || "guest_").startsWith("guest_") ? bouton({ libelle: T("defis.laisser"), genre: "texte", href: `/social?vue=defis&epreuve=${encodeURIComponent(id)}` }) : "");

  const gestes = { "cordee-ouvrage": voirOuvrage, "cordee-mot": (id) => { void choisirMot(id); } };
  root.TitanAtlasCommune = { lire, signes, lieuHtml, gestes, prendreDefi, envoyer, voirDefi, laisser, choisirMot, rpc, contexte, courant, enumerer, ligne };
  arriver();
  root.addEventListener("titan:atlas-updated", () => { void lire(); });
  root.addEventListener("titan:account-changing", () => { cairns = []; batis = []; lu = ""; defi = null; });
  void lire();
  if (defi) root.TitanAtlasPage.dessiner();
})(window);
