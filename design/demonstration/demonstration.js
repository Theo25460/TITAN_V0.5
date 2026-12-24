/* Page de démonstration des composants (lot L0) : trois vues, six couleurs d'espace. Adresse : #espace/vue, par exemple
   #progres/graphiques. Tout est inventé, rien n'est lu ni envoyé. */
(function () {
  "use strict";
  const UI = window.TitanUI;
  const ESPACES = [["qg", "Accueil"], ["seance", "Séance"], ["progres", "Progrès"], ["aventure", "Aventure"], ["cercle", "Communauté"], ["profil", "Profil"]];
  const VUES = [["commandes", "Commandes"], ["contenu", "Contenu"], ["graphiques", "Graphiques"]];
  const racine = document.getElementById("demonstration");
  const SEMAINES = ["5 oct.", "12 oct.", "19 oct.", "26 oct.", "2 nov.", "9 nov.", "16 nov.", "23 nov.", "30 nov.", "7 déc.", "14 déc.", "21 déc."].map((s) => `Semaine du ${s}`);
  const MOIS = [{ index: 0, texte: "oct." }, { index: 4, texte: "nov." }, { index: 8, texte: "déc." }];
  const MINUTES = [142, 205, 96, 188, 240, 171, 263, 120, 214, 287, 246, 127];
  const heures = (m) => `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`;
  const allure = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const section = (titre, corps) => `<section class="sec"><h2 class="t-section">${UI.ecrire(titre)}</h2>${corps}</section>`;

  const vues = {
    commandes: () => `
      <div class="sec">${UI.bouton({ libelle: "Créer un objectif", attrs: { "data-demo": "message" } })}
        <div class="duo" style="margin-top:10px">${UI.bouton({ libelle: "Importer", genre: "second", icone: "upload" })}${UI.bouton({ libelle: "Supprimer", genre: "danger" })}</div>
        ${UI.bouton({ libelle: "Tout voir", genre: "texte" })}</div>
      ${section("Choisir", `${UI.segments({ nom: "Mode de saisie", vues: [{ id: "faite", libelle: "Déjà faite" }, { id: "direct", libelle: "En direct" }], actif: "faite" })}
        <div class="puces" style="margin-top:12px">${UI.filtre({ libelle: "Course", icone: "sport-running", actif: true, choix: true, attrs: { "data-demo": "feuille" } })}${UI.filtre({ libelle: "3 mois", choix: true, attrs: { "data-demo": "feuille" } })}${UI.filtre({ libelle: "Muscu", icone: "sport-weightlifting" })}</div>`)}
      ${section("Course à pied", `<div style="display:grid;gap:24px">${UI.champ({ id: "distance", libelle: "Distance", valeur: "8,2", unite: "km", taille: "grand" })}<div class="duo">${UI.champ({ id: "duree", libelle: "Durée", valeur: "45:10" })}${UI.champ({ id: "poids", libelle: "Poids", valeur: "8a", unite: "kg", erreur: "Écris un nombre." })}</div>${UI.curseur({ id: "ressenti", valeur: 6 })}${UI.curseur({ id: "ressenti-vide", valeur: null })}</div>`)}
      ${section("Développé couché", UI.series({ nom: "Séries de Développé couché", lignes: [UI.serie({ numero: 1, derniere: "80 × 8", charge: "82,5", repetitions: 8, faite: true }), UI.serie({ numero: 2, derniere: "80 × 7", charge: "82,5", repetitions: 8, active: true }), UI.serie({ numero: 3, derniere: "77,5 × 8", charge: "80", repetitions: 8 })] }))}
      ${section("Ouvrir", `${UI.rangee({ titre: "Une feuille", detail: "Le retour la ferme d’abord", action: true, attrs: { "data-demo": "feuille" } })}${UI.rangee({ titre: "Un écran complet", detail: "Le retour rend ta place", action: true, attrs: { "data-demo": "ecran" } })}${UI.rangee({ titre: "Un message court", action: true, attrs: { "data-demo": "message" } })}`)}`,
    contenu: () => `
      ${UI.bandeau({ texte: UI.texte("etats.attente", { n: 1 }), action: "Voir" })}
      <div class="sec">${UI.chiffre({ valeur: "2", unite: "jours sur 4", taille: "grand" })}</div>
      <div class="sec">${UI.semaine({ jours: [
        { lettre: "L", nom: "Lundi 21", numero: 21, etat: "fait", famille: "force", sport: "sport-weightlifting", detail: "musculation", action: "lundi" },
        { lettre: "M", nom: "Mardi 22", numero: 22, etat: "fait", famille: "endurance", sport: "sport-running", detail: "course", action: "mardi" },
        { lettre: "M", nom: "Mercredi 23", numero: 23, action: "mercredi" },
        { lettre: "J", nom: "Jeudi 24", numero: 24, etat: "prevu", famille: "endurance", sport: "sport-running", detail: "course", aujourdhui: true, action: "jeudi" },
        { lettre: "V", nom: "Vendredi 25", numero: 25, action: "vendredi" },
        { lettre: "S", nom: "Samedi 26", numero: 26, etat: "prevu", famille: "endurance", sport: "sport-trail", detail: "trail", action: "samedi" },
        { lettre: "D", nom: "Dimanche 27", numero: 27, action: "dimanche" }] })}</div>
      ${section("Dernières séances", `${UI.rangee({ visuel: UI.sport({ icone: "sport-running", famille: "endurance" }), titre: "Course à pied", detail: "Mardi 22", valeur: "11,3", unite: "km", href: "#" })}${UI.rangee({ visuel: UI.sport({ icone: "sport-weightlifting", famille: "force" }), titre: "Haut du corps", detail: "Lundi 21", valeur: "1 h 05", href: "#" })}${UI.rangee({ visuel: UI.sport({ icone: "sport-bouldering", famille: "technique" }), titre: "Bloc", detail: "Samedi 19", complement: "12 blocs", href: "#" })}`)}
      ${section("100 km en décembre", `${UI.barre({ valeur: 72, max: 100, nom: "100 km en décembre" })}<p class="t-secondaire" style="margin-top:8px">${UI.ecrire("72 km, encore 28 en 8 jours")}</p><div style="display:grid;gap:12px;margin-top:20px">${UI.barre({ valeur: 1, max: 2, nom: "Mission de la balise 4", ton: "espace" })}${UI.barre({ valeur: 3, max: 5, nom: "Lucas", ton: "autre" })}</div>`)}
      <div class="sec"><div class="bloc record"><p class="t-ligne">Nouveau, dimanche</p>${UI.chiffre({ valeur: "15,8", unite: "km", taille: "grand" })}<p class="t-texte">${UI.ecrire("Ta plus longue sortie. L’ancienne : 14,2 km.")}</p></div></div>
      ${section("Statistiques", UI.vide({ image: UI.crete({ nom: "Exemple", minutes: [40, 70, 55, 90, 80, 120], libelles: ["1", "2", "3", "4", "5", "6"] }).replace(/<div class="hors-ecran">[\s\S]*<\/table><\/div>|<input[^>]*>/g, ""), phrase: "Encore une course pour tracer ta première courbe.", bouton: { libelle: "Noter une course", genre: "second" } }))}
      ${section("En chargement", UI.squelette({ nombre: 2 }))}`,
    graphiques: () => `
      <div class="sec">${UI.crete({ phrase: "Tu bouges chaque semaine", minutes: MINUTES, libelles: SEMAINES, reperes: MOIS, format: heures })}</div>
      <div class="sec">${UI.barres({ phrase: "Tu cours plus : 18 km par semaine, contre 13 cet été", valeurs: [14, 19, 8, 17, 22, 18, 26, 12, 17, 28, 16, 20], libelles: SEMAINES, reperes: MOIS, moyenne: 18, unite: "km", famille: "endurance" })}</div>
      <div class="sec">${UI.ligne({ phrase: "Et un peu plus vite", detail: "Allure moyenne de tes sorties de 7 à 13 km", valeurs: [352, 349, 351, 344, 346, 341, 342, 339, 335, 336, 332, 329], libelles: SEMAINES, reperes: [MOIS[0], MOIS[1], { index: 11, texte: "déc." }], famille: "endurance", inverse: true, format: allure })}</div>
      <div class="sec">${UI.programme({ phrase: "Tes sports, semaine après semaine", libelles: SEMAINES, reperes: MOIS, lignes: [
        { nom: "Course", famille: "endurance", forces: [2, 3, 1, 3, 4, 3, 4, 2, 3, 4, 3, 2] }, { nom: "Muscu", famille: "force", forces: [2, 2, 1, 2, 2, 3, 2, 0, 2, 2, 3, 1] },
        { nom: "Bloc", famille: "technique", forces: [0, 2, 0, 2, 1, 2, 2, 0, 2, 2, 1, 0] }, { nom: "Tennis", famille: "jeu", forces: [0, 0, 1, 0, 2, 0, 3, 0, 0, 3, 2, 0] }, { nom: "Yoga", famille: "mobilite", forces: [1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1] }] })}</div>`,
  };

  const lire = () => {
    const [espace, vue] = location.hash.slice(1).split("/");
    return { espace: ESPACES.some(([id]) => id === espace) ? espace : "qg", vue: vues[vue] ? vue : "commandes" };
  };
  function dessiner() {
    const { espace, vue } = lire();
    document.body.dataset.space = espace;
    racine.innerHTML = `<header class="tete"><h1 class="t-titre">Composants</h1>${UI.boutonIcone({ icone: "bell", nom: "Notifications", point: true })}${UI.boutonIcone({ icone: "settings", nom: "Réglages" })}</header><main style="padding-bottom:96px">
      <div class="sec" style="margin-top:4px"><div class="puces" role="group" aria-label="Espace">${ESPACES.map(([id, nom]) => UI.filtre({ libelle: nom, actif: id === espace, attrs: { "data-espace": id } })).join("")}</div></div>
      <div class="sec" style="margin-top:16px">${UI.segments({ nom: "Vue", vues: VUES.map(([id, libelle]) => ({ id, libelle, href: `#${espace}/${id}` })), actif: vue })}</div>
      <div class="demo-vue" style="margin-top:16px">${vues[vue]()}</div></main>`;
  }

  function ouvrirFeuille() {
    const d = UI.feuille({
      titre: "Choisir un sport", espace: document.body.dataset.space,
      contenu: ["running", "weightlifting", "bouldering", "trail", "tennis", "yoga"].map((s, k) => UI.rangee({ visuel: UI.sport({ icone: `sport-${s}`, famille: ["endurance", "force", "technique", "endurance", "jeu", "mobilite"][k], cadre: true }), titre: ["Course", "Muscu", "Bloc", "Trail", "Tennis", "Yoga"][k], action: true, chevron: false, attrs: { "data-fermer": true } })).join(""),
      pied: UI.bouton({ libelle: "Démarrer la séance", seance: true, attrs: { "data-demo": "message" } }),
    });
    d.dataset.test = "feuille";
  }
  function ouvrirEcran() {
    const ecran = document.createElement("div");
    ecran.dataset.ecranComplet = "";
    ecran.innerHTML = `<header class="tete fille">${UI.boutonIcone({ icone: "chevronLeft", nom: UI.texte("commun.retour"), attrs: { "data-retour-ecran": true } })}<h1 class="t-titre" tabindex="-1">Course à pied</h1></header><main><div class="sec">${UI.chiffre({ valeur: "11,3", unite: "km", taille: "grand" })}<p class="t-texte">Mardi 22 décembre, 7:10</p></div></main>`;
    const depuis = document.activeElement;
    const fermer = () => { ecran.remove(); racine.hidden = false; depuis?.focus?.({ preventScroll: true }); };
    const retirer = UI.empiler({ fermer, rendreDefilement: true });
    racine.hidden = true;
    document.body.append(ecran);
    window.scrollTo(0, 0);
    ecran.querySelector("h1").focus();
    ecran.querySelector("[data-retour-ecran]").addEventListener("click", () => { fermer(); retirer(); });
  }

  document.addEventListener("click", (e) => {
    const t = e.target instanceof Element ? e.target : null;
    const espace = t?.closest("[data-espace]")?.dataset.espace;
    if (espace) { history.replaceState(history.state, "", `#${espace}/${lire().vue}`); dessiner(); document.querySelector(`[data-espace="${espace}"]`).focus(); return; }
    const coche = t?.closest('[data-serie="coche"]');
    if (coche) { const faite = coche.getAttribute("aria-pressed") !== "true"; coche.setAttribute("aria-pressed", String(faite)); coche.closest(".serie").classList.toggle("f", faite); return; }
    if (t?.closest('a[href="#"]')) { e.preventDefault(); return; }
    const demo = t?.closest("[data-demo]")?.dataset.demo;
    if (demo === "feuille") ouvrirFeuille();
    if (demo === "ecran") ouvrirEcran();
    if (demo === "message") UI.message({ texte: "Séance enregistrée", action: { libelle: "Annuler", faire: () => {} } });
  });
  window.addEventListener("hashchange", dessiner);
  dessiner();
  document.documentElement.dataset.pret = "1";
})();
