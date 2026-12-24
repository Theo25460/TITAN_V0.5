/* TITAN · Le nom montré aux autres (HUMAN DESIGN III, lot L9, ENT-02). À l'inscription, aucun nom n'est demandé : le compte en porte un
   provisoire. Avant le premier geste vers une autre personne, cette feuille propose d'en choisir un.

   root.TitanNom.avant() se pose juste avant l'envoi, sans paramètre :  if (!(await root.TitanNom.avant())) return;
   Vrai : le geste part (nom déjà choisi, nom enregistré, « Plus tard »). Faux : la personne a fermé la feuille, ou changé de compte.
   Un seul avis par compte et par appareil. Aucun appel au serveur tant que rien n'est enregistré. */
(function (root) {
  "use strict";
  /** Les noms posés à l'inscription par le site et l'application, et par le serveur. La seule liste du site (js/app/moment.js la relit). */
  const PROVISOIRES = ["Athlète", "Recrue Titan", "Agent"];
  const provisoire = (nom) => PROVISOIRES.includes(String(nom || "").trim());
  const cle = (compte) => `titan_nom_v1:${compte}`;
  const compte = () => root.state?.user?.id || "";
  const demande = (c) => { try { return Boolean(root.localStorage.getItem(cle(c))); } catch { return false; } };
  const retenir = (c) => { try { root.localStorage.setItem(cle(c), String(Date.now())); } catch { /* la question reviendra : sans gravité */ } };
  /** Le profil part d'abord, pour que le geste porte le bon nom. Un refus ou un réseau lent ne retient pas le geste : le nom reste sur
      l'appareil et sa file d'envoi le renvoie (js/state.js). */
  const ATTENTE = 6000;
  let ouverte = null;

  function question(c) {
    const UI = root.TitanUI, t = UI.texte;
    return new Promise((repondre) => {
      let reponse = false;
      const change = () => { reponse = false; d.close(); };
      const d = UI.feuille({
        titre: t("entree.nom"),
        contenu: `<form class="reglages-seance" id="nom-choisi" novalidate>${UI.champ({ id: "nom-champ", libelle: t("reglages.identiteNom"), taille: "texte", clavier: "text", attrs: { name: "nom", maxlength: 24, autocomplete: "nickname", "aria-describedby": "nom-erreur" } })}<p class="t-secondaire e" id="nom-erreur" role="alert"></p></form>`,
        pied: `<div class="question">${UI.bouton({ libelle: t("entree.nomGarder"), envoi: true, attrs: { form: "nom-choisi" } })}${UI.bouton({ libelle: t("entree.plusTard"), genre: "second", attrs: { "data-nom-plus-tard": true } })}</div>`,
        surFermeture: () => { root.removeEventListener("titan:account-changing", change); ouverte = null; repondre(reponse && compte() === c); },
      });
      root.addEventListener("titan:account-changing", change);
      const finir = () => { retenir(c); reponse = true; d.removeAttribute("aria-busy"); d.close(); };
      const champ = /** @type {HTMLInputElement} */ (d.querySelector("#nom-champ"));
      d.querySelector("[data-nom-plus-tard]").addEventListener("click", finir);
      d.querySelector("form").addEventListener("submit", async (e) => {
        e.preventDefault();
        if (d.getAttribute("aria-busy") === "true") return;
        const nom = root.titanCleanProfileName?.(champ.value) || "", court = nom.length < 2;
        d.querySelector("#nom-erreur").textContent = court ? t("reglages.identiteCourt") : "";
        champ.toggleAttribute("aria-invalid", court);
        if (court) return champ.focus();
        d.setAttribute("aria-busy", "true");
        d.querySelectorAll("button, input").forEach((b) => { b.disabled = true; });
        root.state.user.name = nom;
        await Promise.race([Promise.resolve(root.saveState?.({ forceCloud: true })).catch(() => null), new Promise((r) => root.setTimeout(r, ATTENTE))]);
        if (!d.isConnected) return;
        root.titanShell?.refresh?.();
        finir();
      });
    });
  }

  /** @returns {boolean | Promise<boolean>} */
  function avant() {
    const c = compte();
    if (ouverte) return ouverte;
    // Hors connexion, le geste ne peut pas partir : il le dit lui-même.
    if (!c || String(c).startsWith("guest_") || !provisoire(root.state.user.name) || root.navigator.onLine === false || demande(c)) return true;
    return (ouverte = question(c));
  }

  root.TitanNom = { PROVISOIRES, provisoire, avant };
})(window);
