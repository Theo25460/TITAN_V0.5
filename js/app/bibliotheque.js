/* TITAN · Les modèles et les exercices à soi, sur cet appareil et dans le compte (mission N2, écrans HUMAN DESIGN III). La copie de
   l'appareil s'affiche toujours la première ; ce qui change part ensuite vers le compte, et attend ici tant qu'il n'y a pas de réseau.
   Un visiteur n'a que cet appareil. Les règles sont dans js/core/modeles.js, partagées avec l'application. */
(function (root) {
  "use strict";
  const M = () => root.TitanModeles;
  const DEBUT = "titan_library_v1:", FRAIS = 5 * 60000, TOURS = 20;
  const compte = () => String(root.state?.user?.id || "");
  const visiteur = () => !compte() || compte().startsWith("guest_");
  const cle = () => `${DEBUT}${compte() || "unassigned"}`;
  const ouverte = () => root.titanFlags?.enabled?.("screens.structure", false) === true;

  let lu = { cle: "", brut: "", etat: null }, fraiche = { cle: "", a: 0 }, envoi = null;
  /** Ce que l'appareil garde pour ce compte. Relu à chaque fois : un autre onglet a pu le changer. */
  function etat() {
    const k = cle();
    let brut = "", garde = null;
    try { brut = root.localStorage.getItem(k) || ""; } catch { /* un navigateur sans mémoire montre une liste vide */ }
    if (lu.etat && lu.cle === k && lu.brut === brut) return lu.etat;
    try { garde = JSON.parse(brut || "null"); } catch { /* illisible : la copie du compte la remplacera */ }
    const e = M().relire(garde), plus = root.titanIsElite?.() ? 20 : 5;
    lu = { cle: k, brut, etat: { ...e, limits: { ...e.limits, templates: Math.max(e.limits.templates, plus) } } };
    return lu.etat;
  }
  function ecrire(suite) {
    const texte = JSON.stringify(visiteur() ? { ...suite, attente: [], gardes: [] } : suite);
    if (texte === lu.brut && lu.cle === cle()) return true;
    try { root.localStorage.setItem(cle(), texte); } catch { return false; }
    root.dispatchEvent?.(new CustomEvent("titan:library-updated"));
    return true;
  }
  const modele = (id) => etat().templates.find((m) => m.id === id) || null;
  const exercice = (id) => etat().exercises.find((e) => `mine:${e.id}` === id || e.id === id) || null;
  const enAttente = (id) => M().enAttente(etat(), id);

  /** Garde un changement, puis l'envoie. Rend null, ou le mot qui dit pourquoi il ne peut pas être gardé. retour : « Annuler ». */
  function changer(op, options = {}) {
    const avant = etat(), demande = { ...op, at: Date.now() }, non = M().refus(avant, demande, options);
    if (non) return non;
    if (!ecrire(M().appliquer(avant, demande))) return "appareil";
    void accorder();
    return null;
  }

  /** Envoie ce qui attend, puis lit le compte. Une seule demande à la fois. Sans réseau, ou devant un serveur qui ne connaît pas encore
      les modèles, rien ne se perd : tout reste ici et repart plus tard. « retour » : le réseau revient, un envoi qui échouait à cet instant
      est refait. */
  function accorder({ relire = false, retour = false } = {}) {
    if (envoi) return retour ? envoi.then(() => accorder()) : envoi;
    const client = root.titanClient, de = cle(), epoque = root.titanAccountTransition?.epoch;
    if (!ouverte() || visiteur() || !client?.rpc || root.navigator?.onLine === false || root.titanAccountTransition?.active) return Promise.resolve();
    const la = () => cle() === de && client === root.titanClient && epoque === root.titanAccountTransition?.epoch && !root.titanAccountTransition?.active;
    const demander = async (nom, args) => { const { data, error } = await client.rpc(nom, args); if (error) throw error; return data; };
    const demande = (async () => {
      try {
        // Ce qui change pendant une réponse part au tour suivant.
        for (let n = 0; n < TOURS && la(); n++) {
          const ops = M().aEnvoyer(etat());
          if (!ops.length && !relire && fraiche.cle === de && Date.now() - fraiche.a < FRAIS) return;
          const reponse = ops.length ? await demander("titan_session_library_save_v1", { p_ops: ops }) : await demander("titan_session_library_v1");
          if (!la()) return;
          const r = M().recu(etat(), reponse, ops);
          ecrire(r.etat);
          fraiche = { cle: de, a: Date.now() };
          relire &&= ops.length > 0;
          for (const { code, nom } of r.refus) root.TitanUI?.message?.({ texte: root.TitanUI.texte(`modeles.refus.${{ FULL: "comptePlein", OLDER: "autreAppareil" }[code] || "serveur"}`, { nom }) });
        }
      } catch { /* la copie de cet appareil reste, et l'envoi reprendra */ }
    })();
    envoi = demande.finally(() => { envoi = null; });
    return envoi;
  }

  /** « Réunir » : ce que le visiteur de cet appareil avait gardé suit ses séances dans le compte. Un nom déjà pris ou une liste pleine ne
      bloque rien : la copie du visiteur ne bouge pas. Rend le nombre de choses reprises. */
  function reprendre(visiteurId) {
    if (!ouverte() || visiteur() || !String(visiteurId || "").startsWith("guest_")) return 0;
    let garde = null;
    try { garde = JSON.parse(root.localStorage.getItem(`${DEBUT}${visiteurId}`) || "null"); } catch { return 0; }
    const e = M().relire(garde);
    let n = 0;
    for (const x of e.exercises) if (!exercice(x.id) && !changer({ do: "exercise", ...x })) n++;
    for (const m of e.templates) if (!modele(m.id) && !changer({ do: "template", ...m })) n++;
    return n;
  }

  const api = { DEBUT, ouverte, etat, modele, exercice, enAttente, changer, accorder, reprendre };
  root.TitanBibliotheque = api;
  if (typeof module !== "undefined") module.exports = api;
  if (typeof document === "undefined") return;
  root.addEventListener("online", () => void accorder({ retour: true }));
  root.addEventListener("titan:flags-updated", () => void accorder());
  root.addEventListener("titan:account-changed", () => void accorder());
  root.addEventListener("storage", (e) => { if (e.key === null || e.key === cle()) root.dispatchEvent(new CustomEvent("titan:library-updated")); });
})(typeof window === "undefined" ? globalThis : window);
