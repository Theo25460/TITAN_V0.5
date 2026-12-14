# 10  /  Registre de réalisation

44 fiches. [Version filtrable](annexes/corrections.csv). Les numéros de vue renvoient à la planche puis à sa position. Les risques et les bénéfices restent des hypothèses produit. Les estimations portent sur un changement isolé, intégration et tests ciblés compris, hors validation des boutiques. Elles ne s’additionnent pas directement.

P1 engage un parcours essentiel, la confiance ou l’accessibilité. P2 améliore une tâche secondaire ou exige d’abord une confirmation sur appareil. Aucun incident bloquant généralisé n’est établi. Pour un risque non reproduit, le premier travail est un test. Ne livrer de changement que si le test le justifie.

| ID | Objet | Priorité | Phase | Nature | Surface |
|---|---|---|---|---|---|
| [P01](#p01) | Accueil | P1 | 1 | structure | Web public |
| [P02](#p02) | Récit public | P1 | 4 | reconstruction | Web public |
| [P03](#p03) | Essai sportif | P1 | 3 | structure | Web public |
| [P04](#p04) | Pages par sport et catalogue | P2 | 2 | structure | Web public |
| [P05](#p05) | Offres et disponibilité | P1 | 3 | structure | Web public |
| [P06](#p06) | Confidentialité allemande | P1 | 1 | rapide | Web public |
| [P07](#p07) | Inscription et connexion | P2 | 3 | structure | Web public |
| [P08](#p08) | Assistance et erreurs de lien | P2 | 4 | structure | Web public |
| [W01](#w01) | QG ordinateur | P1 | 4 | reconstruction | Web connecté |
| [W02](#w02) | Journal vide et recherche | P1 | 3 | structure | Web connecté |
| [W03](#w03) | Journal renseigné | P1 | 4 | reconstruction | Web connecté |
| [W04](#w04) | Semaine et statistiques | P1 | 4 | reconstruction | Web connecté |
| [W05](#w05) | Course et saisie web | P1 | 3 | structure | Web connecté |
| [W06](#w06) | Sauvegarde en attente | P1 | 2 | structure | Web connecté |
| [W07](#w07) | Espace Coach | P1 | 4 | reconstruction | Web connecté, Android et iOS |
| [W08](#w08) | Plan et objectifs | P2 | 4 | structure | Web connecté, Android et iOS |
| [W09](#w09) | Profil et identité | P2 | 4 | structure | Web connecté |
| [W10](#w10) | Communauté, amis, défis | P2 | 4 | structure | Web connecté, Android et iOS |
| [A01](#a01) | Pas du jour | P1 | 1 | rapide | Web connecté |
| [A02](#a02) | Semaine type | P1 | 1 | rapide | Web connecté |
| [N01](#n01) | Navigation principale | P1 | 3 | structure | Web connecté, Android et iOS |
| [D01](#d01) | Surfaces et couleurs | P1 | 2 | structure | Web et applications |
| [D02](#d02) | Attente et erreur | P1 | 2 | structure | Android et iOS |
| [M01](#m01) | QG mobile | P1 | 4 | reconstruction | Android et iOS |
| [M02](#m02) | Choix du mode sportif | P1 | 3 | structure | Android et iOS |
| [M03](#m03) | Formulaire de séance | P1 | 3 | structure | Android et iOS |
| [M04](#m04) | Fin de séance | P1 | 4 | reconstruction | Android et iOS |
| [M05](#m05) | Compteur GPS et mode mixte | P1 | 3 | structure | Android et iOS |
| [M06](#m06) | Feuilles GPS | P2 | 5 | structure | Android et iOS |
| [M07](#m07) | Progrès et records | P2 | 4 | structure | Android et iOS |
| [M08](#m08) | Mon Atelier | P2 | 4 | structure | Android et iOS |
| [M09](#m09) | Aventure et quêtes | P2 | 4 | structure | Web connecté, Android et iOS |
| [M10](#m10) | Introduction et aide | P2 | 5 | rapide | Android et iOS |
| [M11](#m11) | Garmin | P1 | 1 | rapide | Android et iOS |
| [M12](#m12) | Haptique des commandes | P2 | 5 | structure | Android et iOS |
| [M13](#m13) | Séance LIVE | P1 | 2 | rapide | Android et iOS |
| [AN01](#an01) | Bannières Android | P1 | 2 | structure | Android |
| [AN02](#an02) | Sources et pas Android | P2 | 3 | structure | Android |
| [AN03](#an03) | Offres Google Play | P2 | 4 | structure | Android |
| [IO01](#io01) | Achats iPhone | P1 | 4 | structure | iOS |
| [IO02](#io02) | Atelier et publicité volontaire iOS | P2 | 5 | structure | iOS |
| [IO03](#io03) | Publicités temporaires iPhone | P2 | 5 | structure | iOS |
| [IO04](#io04) | Pas indisponibles sur iPhone | P2 | 3 | rapide | iOS |
| [IO05](#io05) | Clavier et pied fixe iOS | P1 | 2 | structure | iOS |

## P01

**Accueil** · Web public · P1 · Phase 1 · structure · M · 2–5 j

**Problème** — Le bloc de droite donne le rang avant le record.  
**Source** — [tools/build-public-site.mjs](../../tools/build-public-site.mjs) · pub-hero / pub-mock  
**Preuve** — Rendu web ou mesure. [P1.1](captures/P1.jpg), [P2.1](captures/P2.jpg). Le bloc de droite donne le rang avant le record. À 390 px, les deux appels commencent à 518 et 582 px. Le résultat sportif passe sous le premier écran.  
**Conséquence possible** — Le visiteur doit relier le paysage, les XP et sa propre pratique.

**Modification** — Remonter le record fictif 10 km en 47:12 contre 49:03. Réduire la promesse à un titre et une phrase. Proposer « Essayer avec mon sport » puis « Commencer » en lien.  
**Composition cible** — À gauche titre et essai, à droite un seul chrono avec gain de 1 min 51 s. À 390 px le chrono précède le bouton.  
**À conserver ou déplacer** — Garder vallée et mention fictive. Retirer les sept cases, différer le rang et sa jauge.  
**Dépendances** — Générateur FR et variantes, ancres, événements de conversion.

**Impact attendu** — Fort · première compréhension.  
**Acceptation** — 390 × 844 avec choix de consentement déjà fait, chrono et CTA entiers. Sans choix, CTA non masqué et refus accessible. Un H1.

## P02

**Récit public** · Web public · P1 · Phase 4 · reconstruction · L · 5–10 j

**Problème** — Une succession de sections répète le même bénéfice.  
**Source** — [tools/build-public-site.mjs](../../tools/build-public-site.mjs) · home, [index.html](../../index.html) · main  
**Preuve** — Rendu web ou mesure. [P1.1](captures/P1.jpg). Mesure hors bandeau de première visite, 11 sections, environ 1 796 mots, 10 210 px à 1440 et 14 993 à 390. Plusieurs listes racontent deux fois la progression.  
**Conséquence possible** — La démonstration et la décision sont séparées par un long catalogue.

**Modification** — Éditer cinq temps, séance témoin, essai, progression et monde, offre, questions et démarrage. Transformer le récit des six étapes en trois légendes de la même séance.  
**Composition cible** — Une seule traversée verticale, exemple persistant dans le récit. Aucun carrousel obligatoire.  
**À conserver ou déplacer** — Déplacer tableaux et règles détaillées vers leurs pages canoniques. Garder liens crawlables, FAQ visible conforme aux données structurées.  
**Dépendances** — P01, P03, P05, garde SEO et traductions.

**Impact attendu** — Fort · accès à l’essai et au choix.  
**Acceptation** — À 390 px viser ≤ 8 400 px hors menu ouvert, ≤ 900 mots visibles. Diff du sitemap et des destinations sans perte, contrôle des titres et données structurées.

## P03

**Essai sportif** · Web public · P1 · Phase 3 · structure · M · 2–5 j

**Problème** — Après ancrage à 390, l’action course est à y 1017, les boutons de ressenti à 1182.  
**Source** — [index.html](../../index.html) · #essayer / #m1-rpg, [tools/build-public-site.mjs](../../tools/build-public-site.mjs)  
**Preuve** — Rendu web ou mesure. [P2.2](captures/P2.jpg). Après ancrage à 390, l’action course est à y 1017, les boutons de ressenti à 1182. Le résultat s’intercale entre les deux entrées.  
**Conséquence possible** — On peut quitter l’essai avant de voir la seconde commande.

**Modification** — Mettre sport puis ressenti dans le même fieldset logique avec deux groupes nommés. Actualiser le chiffre sans déplacer le focus. Limiter le texte initial à deux lignes.  
**Composition cible** — Six sports sur deux colonnes, trois intensités, résultat et lien de suite. Détail dépliable.  
**À conserver ou déplacer** — Conserver la confidentialité et la préselection. Déplacer le texte des mesures sous « Comment est-ce calculé ? ».  
**Dépendances** — P01, ordre DOM, lien onboarding?sport, état sans JS.

**Impact attendu** — Fort · continuité de l’essai.  
**Acceptation** — À 390 × 844 après ancrage, les deux choix et le résultat sont visibles. Vélo produit 32 km en 1 h 15 et conserve cycling à l’étape suivante.

## P04

**Pages par sport et catalogue** · Web public · P2 · Phase 2 · structure · M · 2–5 j

**Problème** — Trois pages ouvrent sur le même grand aplat cyan.  
**Source** — [css/public.css](../../css/public.css) · .pub-page-head, [sports.html](../../sports.html), [suivi-velo.html](../../suivi-velo.html)  
**Preuve** — Rendu web ou mesure. [P3.1](captures/P3.jpg)–3. Trois pages ouvrent sur le même grand aplat cyan. Le catalogue commence par Endurance après plusieurs centaines de pixels d’introduction.  
**Conséquence possible** — Une recherche ciblée arrive sur une promesse avant la réponse.

**Modification** — Créer deux gabarits. Sur un sport montrer d’emblée une séance et sa mesure distinctive. Sur le catalogue placer recherche locale et sommaire de familles au-dessus du premier sport.  
**Composition cible** — Titre compact sur fond nuit et échantillon de données à droite. En mobile une ligne exemple immédiatement sous le titre.  
**À conserver ou déplacer** — Conserver tous les sports et liens. Supprimer l’aplat pleine largeur et les boutons de même poids.  
**Dépendances** — Générateurs publics, index sports, enhancement sans JS.

**Impact attendu** — Modéré · réponse à une recherche sportive.  
**Acceptation** — À 390 × 844, premier exemple ou résultat visible. « gravel » mène au bon sport. Sans JS les familles et liens restent lisibles.

## P05

**Offres et disponibilité** · Web public · P1 · Phase 3 · structure · M · 2–5 j

**Problème** — Sur l’accueil les capacités Coach apparaissent avant Classique.  
**Source** — [tools/build-public-site.mjs](../../tools/build-public-site.mjs) · availPlanned, planCoach, planUltra, [titan-plus.html](../../titan-plus.html)  
**Preuve** — Rendu web ou mesure. [P1.3](captures/P1.jpg)–4. Sur l’accueil les capacités Coach apparaissent avant Classique. La page dédiée annonce « Bientôt disponible » et mesure 12 113 px à 390. La disponibilité commerciale réelle reste à vérifier.  
**Conséquence possible** — Un sportif doit comprendre des places de coach avant de comparer sa propre offre.

**Modification** — Afficher d’abord Classique et TITAN+ par bénéfice. Séparer « J’accompagne des sportifs ». Afficher la disponibilité par boutique depuis un état éditorial validé, inconnu par défaut.  
**Composition cible** — Comparaison sur trois axes, routines, analyses, personnalisation. Ensuite choix Coach 5 ou 15 avec effet sur les droits des sportifs.  
**À conserver ou déplacer** — Garder gratuité, règles XP, perte de place et comparaison complète accessible. Sortir les paragraphes de vente de l’accueil.  
**Dépendances** — États Play et StoreKit, pages traduites, règles de droits inchangées.

**Impact attendu** — Fort · lecture des droits.  
**Acceptation** — Aucune promesse de paiement non vérifiée. Prix uniquement issu du canal pertinent. À 390, comprendre une différence avant le premier défilement sur la page dédiée.

## P06

**Confidentialité allemande** · Web public · P1 · Phase 1 · rapide · S · 0,5–2 j

**Problème** — Datenschutzerklärung porte le document à 387 px pour des fenêtres de 320, 360 et 375 px.  
**Source** — [css/public.css](../../css/public.css) · .pub-page-head h1, [de/datenschutz.html](../../de/datenschutz.html)  
**Preuve** — Rendu web ou mesure. [P2.6](captures/P2.jpg). Datenschutzerklärung porte le document à 387 px pour des fenêtres de 320, 360 et 375 px. Test CSS temporaire sur le H1 concluant.  
**Conséquence possible** — La fin du titre est coupée et le document se déplace latéralement.

**Modification** — Appliquer overflow-wrap:anywhere et min-inline-size:0 au titre et à son parent flex si nécessaire. Activer hyphens:auto avec lang=de.  
**Composition cible** — Titre entier sur deux lignes à 320. Les tables seules disposent de leur défilement.  
**À conserver ou déplacer** — Garder les termes complets. Ne jamais cacher le débordement du body.  
**Dépendances** — Règle partagée et contrôle FR, DE, EN.

**Impact attendu** — Fort · recomposition du texte.  
**Acceptation** — scrollWidth du document égal à innerWidth à 320, 360, 375, 390 et 412. Tables utilisables au clavier.

## P07

**Inscription et connexion** · Web public · P2 · Phase 3 · structure · M · 2–5 j

**Problème** — Deux cases suivent les champs, dont les statistiques facultatives.  
**Source** — [login.html](../../login.html) · formulaire et badges, [js/app/auth.js](../../js/app/auth.js)  
**Preuve** — Rendu web ou mesure. [P2.4](captures/P2.jpg). Deux cases suivent les champs, dont les statistiques facultatives. En inscription le formulaire et les sorties annexes excèdent la fenêtre de 844 px.  
**Conséquence possible** — Les finalités obligatoire et facultative se lisent comme un seul bloc.

**Modification** — Distinguer accord obligatoire et mesure facultative par des intitulés explicites, espacer de 16 px. Placer l’aide contextuelle et l’erreur sous le champ associé.  
**Composition cible** — Nom, e-mail, mot de passe, accord, option facultative désactivée, création, lien compte existant.  
**À conserver ou déplacer** — Conserver oubli, mode invité et fournisseurs disponibles. Déplacer les badges après les sorties du formulaire.  
**Dépendances** — Auth, consentement, URL next et récupération.

**Impact attendu** — Modéré · choix éclairé.  
**Acceptation** — Création possible sans statistiques, Tab dans l’ordre visuel, erreur reliée au champ, retour vers la destination initiale après connexion de test.

## P08

**Assistance et erreurs de lien** · Web public · P2 · Phase 4 · structure · M · 2–5 j

**Problème** — Aide très longue et gabarits de secours divergents.  
**Source** — [service.html](../../service.html) · catégories, [js/app/assistance.js](../../js/app/assistance.js), [dynamic-page.html](../../dynamic-page.html)  
**Preuve** — Rendu web ou mesure. [P3.4](captures/P3.jpg). Service atteint 6 928 px à 1440. La route dynamique sans contenu montre une autre présentation de page introuvable que 404.html.  
**Conséquence possible** — L’utilisateur qui cherche une solution doit retrouver ses repères dans deux habillages.

**Modification** — En tête, choisir un sujet parmi compte, activité, données, abonnement. Dérouler la réponse dans la page et transmettre le sujet au contact uniquement sur demande.  
**Composition cible** — Titre court, quatre lignes puis aide ou contact. Même en-tête de secours sur les deux erreurs.  
**À conserver ou déplacer** — Conserver recours et suppression accessibles en permanence. Enlever le doublon de titre d’erreur.  
**Dépendances** — Ancres, service, règles de redirection et pages hors ligne.

**Impact attendu** — Modéré · autonomie en cas de difficulté.  
**Acceptation** — Mot de passe et suppression trouvables en ≤ 2 activations depuis service. Sans réseau, lien de retour valide et aucun faux succès.

## W01

**QG ordinateur** · Web connecté · P1 · Phase 4 · reconstruction · L · 5–10 j

**Problème** — Paysage, salutation et niveau occupent le haut.  
**Source** — [js/app/qg.js](../../js/app/qg.js) · #qg-hero-title, [css/ascension-app.css](../../css/ascension-app.css)  
**Preuve** — Rendu web ou mesure. [W1.1](captures/W1.jpg). Paysage, salutation et niveau occupent le haut. L’action cyan arrive ensuite à gauche et rivalise avec « Nouvelle séance » dans le rail.  
**Conséquence possible** — La priorité quotidienne est moins évidente que les accès permanents.

**Modification** — Placer date, prochaine action et état de sauvegarde sur l’axe principal. Priorité reprise en cours, brouillon, prévu, première séance puis choix libre. Fusionner les accès de même destination visuellement.  
**Composition cible** — Rail 208, zone utile plafonnée à 1200, grille 7/5. À droite semaine et dernière activité. Un bandeau de monde en bas.  
**À conserver ou déplacer** — Garder le lien permanent du rail plus discret et les aides accessibles. Descendre le niveau dans la signature.  
**Dépendances** — N01, D01, état de file, événements inter-onglets.

**Impact attendu** — Fort · décision quotidienne.  
**Acceptation** — À 1280 × 720, action, durée et état visibles sans défilement. Au retour d’un brouillon ou d’un changement de compte, aucun raccourci périmé.

## W02

**Journal vide et recherche** · Web connecté · P1 · Phase 3 · structure · M · 2–5 j

**Problème** — À 390 px recherche y 206, période 264, familles 316 puis premier enregistrement à 574.  
**Source** — [js/app/journal.js](../../js/app/journal.js) · ui, filtered, #jr-q  
**Preuve** — Rendu web ou mesure. [W2.1](captures/W2.jpg), [W3.4](captures/W3.jpg). À 390 px recherche y 206, période 264, familles 316 puis premier enregistrement à 574.  
**Conséquence possible** — Des outils sans contenu repoussent l’action utile.

**Modification** — Séparer zéro séance, aucun résultat, archives seules et chargement. Zéro séance affiche « Enregistrer » et « Importer ». Zéro résultat garde les filtres et propose de les réinitialiser.  
**Composition cible** — Avec données, une ligne recherche, période et vue. Sur téléphone ouvrir les autres filtres dans une feuille avec compteur.  
**À conserver ou déplacer** — Retirer les filtres inertes du premier usage. Garder import, calendrier, archives et préférences.  
**Dépendances** — Index historique, paramètres imposés, synchronisation.

**Impact attendu** — Fort · première activité.  
**Acceptation** — Avec zéro séance CTA avant y 350 à 390. Avec 34, première ligne visible, filtre et position restaurés au retour. Archives seules accessibles.

## W03

**Journal renseigné** · Web connecté · P1 · Phase 4 · reconstruction · L · 5–10 j

**Problème** — La liste dense manque de contexte simultané sur grand écran.  
**Source** — [js/app/journal.js](../../js/app/journal.js) · liste et calendrier, [css/one-seance-progres.css](../../css/one-seance-progres.css)  
**Preuve** — Rendu web ou mesure. [W2.2](captures/W2.jpg). La liste de 34 séances s’étend sur 2 931 px. L’ouverture et le retour sont les moments où la position de lecture importe.  
**Conséquence possible** — Parcourir plusieurs sorties oblige à reconstruire leur contexte si le détail masque la liste.

**Modification** — À partir de 1180 px dans la fenêtre, ouvrir un panneau latéral non modal de 360 px si la liste garde 560 px. Sinon conserver une vue dédiée. Lier la sélection à l’URL.  
**Composition cible** — Date et sport à gauche, valeur et durée alignées à droite, détail du jour sélectionné en regard.  
**À conserver ou déplacer** — Garder pagination, export et correction. Sortir le détail du flux long. Ne jamais afficher deux exemplaires du même formulaire.  
**Dépendances** — W02, historique navigateur, accès par session, focus.

**Impact attendu** — Fort · comparaison de séances.  
**Acceptation** — Sélection de trois lignes au clavier puis retour sans perte de filtre ni saut supérieur à une ligne. Pas de panneau si la largeur manque.

## W04

**Semaine et statistiques** · Web connecté · P1 · Phase 4 · reconstruction · L · 5–10 j

**Problème** — « Ta semaine » et « Mon chapitre » entourent des métriques différentes.  
**Source** — [js/app/semaine.js](../../js/app/semaine.js) · semaine, [js/app/analyses.js](../../js/app/analyses.js) · analyses  
**Preuve** — Rendu web ou mesure. [W2.3](captures/W2.jpg), [W1.3](captures/W1.jpg). « Ta semaine » et « Mon chapitre » entourent des métriques différentes. Avec 34 séances le contenu atteint 3 622 px et environ 897 mots.  
**Conséquence possible** — Période et question sportive sont difficiles à associer.

**Modification** — Ouvrir sur « Cette semaine » avec dates, jours actifs et durée. Rendre une seule comparaison à période comparable et un accès aux séances sources.  
**Composition cible** — Graphique sur 8 colonnes, lecture chiffrée sur 4. Dessous tendances, maîtrise et bilans sur demande.  
**À conserver ou déplacer** — Enlever le titre intermédiaire. Conserver vues privées, détail des calculs et données insuffisantes.  
**Dépendances** — N01, droits TITAN+, dates locales et comparabilité.

**Impact attendu** — Fort · compréhension de la semaine.  
**Acceptation** — Jeu vide sans variation trompeuse. À 1440, période et source visibles ensemble. Changer de sport met à jour titre, unité, graphique et alternative texte.

## W05

**Course et saisie web** · Web connecté · P1 · Phase 3 · structure · M · 2–5 j

**Problème** — Sur 390, « En direct » commence à y 173 et « Chrono » à 277.  
**Source** — [js/app/seance.js](../../js/app/seance.js) · .seance-field et data-act=save  
**Preuve** — Rendu web ou mesure. [W3.1](captures/W3.jpg), [W6.2](captures/W6.jpg). Sur 390, « En direct » commence à y 173 et « Chrono » à 277. Le ressenti débute à 1192. Des champs spécifiques séparent les deux.  
**Conséquence possible** — L’ordre de saisie met la télémétrie facultative devant une donnée simple.

**Modification** — Regrouper les modes Saisir, Chrono, Importer. Ne monter le chronomètre que dans son mode ou en reprise. Après distance et durée placer le ressenti puis « Mesures avancées ».  
**Composition cible** — Deux colonnes sur PC, saisie et récapitulatif. Une colonne mobile, sauvegarde restant accessible.  
**À conserver ou déplacer** — Garder le brouillon, l’heure, l’import et tous les champs spécifiques. Retirer le second déclencheur du chrono.  
**Dépendances** — D02, sport, récupération, validations et GPX.

**Impact attendu** — Fort · rapidité de saisie.  
**Acceptation** — Course 5 km et 30 min enregistrable sans ouvrir les détails. En erreur, déplier et cibler automatiquement le premier champ invalide.

## W06

**Sauvegarde en attente** · Web connecté · P1 · Phase 2 · structure · M · 2–5 j

**Problème** — Le récap de 5 km présente d’abord la performance, puis un premier repère et « Confirmation en attente ».  
**Source** — [js/app/moment.js](../../js/app/moment.js) · syncStatus, [js/app/journal.js](../../js/app/journal.js) · data-retry  
**Preuve** — Rendu web ou mesure. [W3.2](captures/W3.jpg)–3. Le récap de 5 km présente d’abord la performance, puis un premier repère et « Confirmation en attente ». La reprise se fait dans le Journal.  
**Conséquence possible** — Un succès local peut être confondu avec une confirmation du compte.

**Modification** — À côté de la distance inscrire « Sur cet appareil · envoi en attente » avec accès direct à la file. Distinguer vérification des gains et échec d’envoi.  
**Composition cible** — Distance et état en premier, détail de la reprise, chiffres, sortie. Même libellé dans la ligne de journal.  
**À conserver ou déplacer** — Garder le stockage et la reprise automatique. Différer les gains non confirmés et tout appel commercial.  
**Dépendances** — File par compte, reçus, D02, M04.

**Impact attendu** — Fort · confiance hors ligne.  
**Acceptation** — Couper la réponse après saisie. Recharger et réessayer deux fois, une seule séance, une attribution, aucun gain présenté comme acquis avant reçu.

## W07

**Espace Coach** · Web connecté, Android et iOS · P1 · Phase 4 · reconstruction · L · 5–10 j

**Problème** — Le détail du sportif reste affiché même après sa sortie de la liste filtrée.  
**Source** — [js/app/coaching.js](../../js/app/coaching.js) · data-co-roster et data-co-calendar, [mobile/src/screens/community/CoachScreen.tsx](../../mobile/src/screens/community/CoachScreen.tsx)  
**Preuve** — Rendu web ou mesure. [W4.1](captures/W4.jpg)–2. La liste, les filtres et le sportif sélectionné se succèdent. Le filtre yoga laisse Émilie dans la zone de détail du scénario.  
**Conséquence possible** — On peut prendre le contexte d’une autre personne pour celui du filtre actif.

**Modification** — Si la sélection sort des résultats, conserver un avertissement « Hors filtre » et neutraliser les actions jusqu’à resélection. N’effectuer aucune action sur un autre sportif automatiquement.  
**Composition cible** — Sur bureau, colonne 320 de sportifs et en-tête persistant nom, sport, période et droits au-dessus du détail. Sur téléphone, liste puis détail.  
**À conserver ou déplacer** — Retirer les tuiles horizontales. Garder capacité, consentement, révocation, calendrier et export.  
**Dépendances** — Vérifier identité et révision au clic, capacités web et mobile distinctes.

**Impact attendu** — Fort · identification du sportif.  
**Acceptation** — Filtrer yoga, aucun envoi ni export ambigu. Révoquer pendant le chargement, détail retiré. Au retour, filtre et focus conservés.

## W08

**Plan et objectifs** · Web connecté, Android et iOS · P2 · Phase 4 · structure · M · 2–5 j

**Problème** — Plan vide avec bilan et outils de blocs.  
**Source** — [js/app/prevoir.js](../../js/app/prevoir.js) · .pv-day, [js/app/objectifs.js](../../js/app/objectifs.js), [mobile/src/screens/progress/PlanScreen.tsx](../../mobile/src/screens/progress/PlanScreen.tsx)  
**Preuve** — Rendu web ou mesure. [W4.3](captures/W4.jpg)–4, [M2.4](captures/M2.jpg). Plan vide avec bilan et outils de blocs. L’aperçu mobile cumule semaine puis bilan et réglages sur 2 352 px de contenu défilant.  
**Conséquence possible** — Le réglage du plan arrive avant l’expérience du premier créneau.

**Modification** — En l’absence de plan proposer d’abord un jour et une durée. Faire apparaître le bilan après une période exploitable. Garder les modèles accessibles.  
**Composition cible** — Semaine horizontale sans glissement imposé, journée choisie en détail, objectif lié en pied.  
**À conserver ou déplacer** — Déplacer ajustements, scénarios et blocs dans « Organiser ». Garder pause et reprise.  
**Dépendances** — A02, calendrier, objectifs, gestion des semaines partielles.

**Impact attendu** — Modéré · premier plan.  
**Acceptation** — Créer un créneau depuis le vide sans fermer d’encart. Aucun conseil fondé sur une semaine sans donnée. Même date après retour.

## W09

**Profil et identité** · Web connecté · P2 · Phase 4 · structure · M · 2–5 j

**Problème** — Personnaliser, Atelier, carte publique, raccourcis et sections de compte occupent la même page.  
**Source** — [js/app/profil.js](../../js/app/profil.js) · .pf-ways / #personnage, [js/app/atelier.js](../../js/app/atelier.js)  
**Preuve** — Rendu web ou mesure. [W1.2](captures/W1.jpg). Personnaliser, Atelier, carte publique, raccourcis et sections de compte occupent la même page. Le passeport clair prend une colonne entière.  
**Conséquence possible** — Deux chemins visuels semblent proposer la même personnalisation.

**Modification** — Réunir avatar, cadre et ambiance sous « Mon Atelier ». Séparer visibilité et compte. Garder les entrées historiques et les faire ouvrir la bonne section.  
**Composition cible** — Passeport compact puis sports et record. Trois lignes, Mon Atelier, Vie privée, Compte et réglages.  
**À conserver ou déplacer** — Conserver collection et carte publique en aperçu privé. Rediriger les liens sans effacer les ancres.  
**Dépendances** — N01, M08, droits acquis et temporaires.

**Impact attendu** — Modéré · accès à la personnalisation.  
**Acceptation** — Depuis Profil, un clic pour l’Atelier ou la confidentialité. #personnage, #collection et /boutique restent utilisables. Aperçu sans écriture.

## W10

**Communauté, amis, défis** · Web connecté, Android et iOS · P2 · Phase 4 · structure · M · 2–5 j

**Problème** — L’exemple web ouvre sur Défis et l’aperçu mobile sur Amis.  
**Source** — [js/app/communaute.js](../../js/app/communaute.js) · #amis, [js/app/classement.js](../../js/app/classement.js), [mobile/src/screens/community/CommunityScreen.tsx](../../mobile/src/screens/community/CommunityScreen.tsx)  
**Preuve** — Rendu web ou mesure. [W5.1](captures/W5.jpg) et [M4.3](captures/M4.jpg). L’exemple web ouvre sur Défis et l’aperçu mobile sur Amis. Les deux états de compte ne sont pas identiques.  
**Conséquence possible** — Les invitations peuvent être éclipsées par les activités secondaires.

**Modification** — Ouvrir sur l’objet du lien, sinon une invitation en attente puis le dernier onglet valide. Donner un accès permanent à Amis et un historique distinct des résultats.  
**Composition cible** — Une demande avec identité et portée, puis Amis, Défis, Groupe. Classements sous Défis, Moments dans le fil.  
**À conserver ou déplacer** — Déplacer guilde, cordée et expédition sous Groupe sans les fusionner côté données. Garder blocage et signalement.  
**Dépendances** — Liens privés, options actives, consentement, classement et règles d’équité.

**Impact attendu** — Modéré · retrouver ses proches.  
**Acceptation** — Invitation expirée sans identité divulguée. Aucune adhésion automatique. Classement accessible en deux actions depuis Communauté quand disponible.

## A01

**Pas du jour** · Web connecté · P1 · Phase 1 · rapide · S · 0,5–2 j

**Problème** — Le nom accessible reformule et raccourcit le libellé de la ligne des pas.  
**Source** — [js/app/pas.js](../../js/app/pas.js) · row / .qg-glance, lignes 172–184  
**Preuve** — Mesure web et inspection du nom accessible. Mesure axe 4.14.1 à 390 et 1440. Le texte visible contient « avec ton accord », le nom accessible l’omet et ajoute « Voir les sources ».  
**Conséquence possible** — Un utilisateur de commande vocale risque de ne pas retrouver la phrase affichée.

**Modification** — Laisser le contenu nommer le lien et ajouter la destination par aria-describedby. Mutualiser la chaîne pour les autres états.  
**Composition cible** — Une ligne valeur, source et fraîcheur, puis chevron.  
**À conserver ou déplacer** — Retirer aria-label divergent. Garder accord, unité et dernière lecture.  
**Dépendances** — Tous les retours de row, y compris sans données, invité et hors ligne.

**Impact attendu** — Fort · commande vocale.  
**Acceptation** — Le nom contient le texte visible dans l’ordre. Zéro label-content-name-mismatch sur les deux fenêtres, puis essai vocal.

## A02

**Semaine type** · Web connecté · P1 · Phase 1 · rapide · S · 0,5–2 j

**Problème** — Les jours sont annoncés sans leur numéro de date.  
**Source** — [js/app/prevoir.js](../../js/app/prevoir.js) · .pv-day lignes 64–67  
**Preuve** — Rendu web ou mesure. [W3.5](captures/W3.jpg) et axe. Sept alertes par largeur. Le premier bouton montre « L 14 » et annonce « Lundi : rien de prévu. Libre » sans date.  
**Conséquence possible** — L’ambiguïté augmente lors d’un changement de semaine.

**Modification** — Composer le nom par aria-labelledby depuis le libellé visible incluant le nombre puis un complément de date et l’état. Le mois est indispensable entre deux mois.  
**Composition cible** — Jour et date toujours visibles. Statut écrit ou décrit.  
**À conserver ou déplacer** — Ne pas supprimer les états. Éviter la double lecture du jour complet.  
**Dépendances** — W08, gestion lundi et semaine chevauchante.

**Impact attendu** — Fort · repérage dans la semaine.  
**Acceptation** — 7 sur 7 noms incluent la date affichée, le mois est annoncé. Aucune alerte à 390 et 1440. Navigation clavier inchangée.

## N01

**Navigation principale** · Web connecté, Android et iOS · P1 · Phase 3 · structure · M · 2–5 j

**Problème** — Les variantes par compte donnent la deuxième place à Progrès ou Journal.  
**Source** — [js/app/shell-nav.js](../../js/app/shell-nav.js) · TERRITORIES, [mobile/src/navigation/Tabs.tsx](../../mobile/src/navigation/Tabs.tsx) · Tabs  
**Preuve** — Rendu web ou mesure. [W1.3](captures/W1.jpg)–4, [W5.3](captures/W5.jpg), M1. Les variantes par compte donnent la deuxième place à Progrès ou Journal. Dans la variante standard il faut passer par Progrès pour ouvrir le Journal depuis la barre.  
**Conséquence possible** — Un geste fréquent dépend de la variante et de la connaissance du vocabulaire.

**Modification** — Retenir la variante Accueil, Journal, Séance, Aventure, Communauté. Conserver « Progrès » comme second onglet explicite du Journal. Profil accessible par portrait nommé et menu.  
**Composition cible** — Barre fixe, action centrale et en-tête avec portrait. Sur PC, Journal et Progrès visibles côte à côte dans le rail.  
**À conserver ou déplacer** — Garder les URL, liens profonds et raccourcis. Retirer les doublons d’Atelier du rail après W09.  
**Dépendances** — D01, option screens.nav_b1, cache par compte, TabTop, mode police agrandie.

**Impact attendu** — Fort · accès direct au Journal.  
**Acceptation** — Journal en un geste depuis la barre, statistiques en deux maximum, avatar vocalisé. Tester option vraie, fausse, retardée et changement de compte sans activer la production.

## D01

**Surfaces et couleurs** · Web et applications · P1 · Phase 2 · structure · M · 2–5 j

**Problème** — Les records et les objets utilisent des surfaces pleines successives.  
**Source** — [mobile/src/components/Card.tsx](../../mobile/src/components/Card.tsx) · Card, [Section.tsx](../../mobile/src/components/Section.tsx), [css/ascension.css](../../css/ascension.css), [css/one-seance-progres.css](../../css/one-seance-progres.css)  
**Preuve** — Rendu partagé et inventaire statique. [M2.3](captures/M2.jpg) et [M4.2](captures/M4.jpg). Les records et les objets utilisent des surfaces pleines successives. Le dépôt contient 245 occurrences JSX de Card, y compris des variantes transparentes.  
**Conséquence possible** — Une valeur, un objet à essayer et un groupe de commandes reçoivent un poids similaire.

**Modification** — Par défaut dans les nouvelles listes utiliser une ligne interactive. Réserver la surface pleine à une sélection ou un groupe autonome. Introduire les variantes progressivement.  
**Composition cible** — Fond continu, titre de section et séparateur fin. Accent sur la valeur ou le bouton actif.  
**À conserver ou déplacer** — Garder les cadres de visuels comparables et les dialogues. Supprimer la carte autour des listes déjà groupées.  
**Dépendances** — Inventaire modules, tokens, vérification des autres consommateurs de Card.

**Impact attendu** — Fort · lisibilité des listes.  
**Acceptation** — Sur Records et Journal, aucune ligne dans une seconde surface décorative. Aucun changement global non contrôlé du composant existant.

## D02

**Attente et erreur** · Android et iOS · P1 · Phase 2 · structure · M · 2–5 j

**Problème** — Trois squelettes au Journal, erreur générique aux événements et sortie web au Coach pendant la simulation.  
**Source** — [mobile/src/components/States.tsx](../../mobile/src/components/States.tsx) · ErrorState / LoadingCards, [mobile/src/screens/community/EventsScreen.tsx](../../mobile/src/screens/community/EventsScreen.tsx)  
**Preuve** — Simulation Expo. [M6.4](captures/M6.jpg)–6. Trois squelettes au Journal, erreur générique aux événements et sortie web au Coach pendant la simulation. Aucune panne de production déduite.  
**Conséquence possible** — Le texte générique ne dit pas ce qui reste utilisable.

**Modification** — Ajouter sujet, état de fraîcheur et relance par section. Si les droits sont inconnus, masquer les données privées. Si aucune copie locale n’existe, le dire.  
**Composition cible** — Rangée d’état à côté du titre. Le squelette reprend la taille de la future ligne.  
**À conserver ou déplacer** — Conserver réessai, état hors ligne et aide. Retirer la boîte d’erreur pour une section mineure.  
**Dépendances** — Cache, reprise réseau, autorisations, composants de statut.

**Impact attendu** — Fort · reprise après erreur.  
**Acceptation** — Tester 0, 3 et 15 secondes, erreur puis succès. Une annonce par changement. Double appui sur Réessayer produit une seule requête active.

## M01

**QG mobile** · Android et iOS · P1 · Phase 4 · reconstruction · L · 5–10 j

**Problème** — À 360 × 740, la séance est à y 464, les pas à 556, Rétro à 647 et la semaine à 762.  
**Source** — [mobile/src/screens/home/HomeScreen.tsx](../../mobile/src/screens/home/HomeScreen.tsx) · HomeScreen, [mobile/src/components/QgBanner.tsx](../../mobile/src/components/QgBanner.tsx)  
**Preuve** — Simulation Expo. [M1.1](captures/M1.jpg), [M1.4](captures/M1.jpg) et [M1.5](captures/M1.jpg). À 360 × 740, la séance est à y 464, les pas à 556, Rétro à 647 et la semaine à 762. Le texte d’en-tête invite à allumer une balise alors que l’action est sportive.  
**Conséquence possible** — Deux priorités concurrentes et peu de retour sur la régularité au premier regard.

**Modification** — Limiter l’en-tête à date, identité et niveau. Après l’action afficher la semaine, puis une seule conséquence d’aventure. Réserver Rétro au Journal ou à une ligne plus bas.  
**Composition cible** — Titre sport et durée sur fond nuit, bouton unique proche du milieu, sept jours à la suite et vignette de monde.  
**À conserver ou déplacer** — Conserver pas consentis, brouillon et sortie en cours prioritaires. Déplacer incitation au compteur et promotion Rétro.  
**Dépendances** — N01, D01, priorité identique à W01, reprise GPS, données locales.

**Impact attendu** — Fort · lecture de la semaine.  
**Acceptation** — À 360 × 740 et taille standard, action et semaine visibles. Sans historique, aucun score culpabilisant. Pendant une sortie le premier bouton reprend la sortie.

## M02

**Choix du mode sportif** · Android et iOS · P1 · Phase 3 · structure · M · 2–5 j

**Problème** — À 360 × 740, « Suivre ma sortie en GPS » commence à y 753 après trois répétitions, barre à 671.  
**Source** — [mobile/src/screens/session/RecordScreen.tsx](../../mobile/src/screens/session/RecordScreen.tsx) · RecordScreen, [SportSheet.tsx](../../mobile/src/screens/session/SportSheet.tsx)  
**Preuve** — Simulation Expo. [M1.2](captures/M1.jpg). À 360 × 740, « Suivre ma sortie en GPS » commence à y 753 après trois répétitions, barre à 671. Course ouvre le formulaire avec l’option GPS en haut.  
**Conséquence possible** — Un utilisateur en départ doit chercher le mode principal ou traverser la saisie manuelle.

**Modification** — Dans Séance proposer en premier « Démarrer en GPS » pour le sport compatible récent et « Saisir une séance ». Garder les quatre favoris puis la dernière répétition.  
**Composition cible** — Deux actions de hauteur 56, liste compacte, « Autres imports » en fin. La sortie active remplace Démarrer.  
**À conserver ou déplacer** — Retirer deux répétitions de la vue initiale. Garder toutes via Historique. Ne pas imposer une feuille aux raccourcis explicites.  
**Dépendances** — N01, compatibilité GPS, modes de la feuille, reprise active et autorisations.

**Impact attendu** — Fort · départ en mouvement.  
**Acceptation** — Depuis QG, deux appuis jusqu’à la préparation GPS avec sport récent compatible. Même budget pour un formulaire favori. Aucun démarrage automatique du capteur.

## M03

**Formulaire de séance** · Android et iOS · P1 · Phase 3 · structure · M · 2–5 j

**Problème** — La course affiche date, mesures, import puis données spécifiques.  
**Source** — [mobile/src/screens/session/SessionFormScreen.tsx](../../mobile/src/screens/session/SessionFormScreen.tsx) · SportMetricsEditor, [ExerciseEditor.tsx](../../mobile/src/screens/session/ExerciseEditor.tsx)  
**Preuve** — Simulation Expo. [M1.3](captures/M1.jpg) et [M1.6](captures/M1.jpg). La course affiche date, mesures, import puis données spécifiques. La musculation expose repos, suggestions et saisie par série ensemble.  
**Conséquence possible** — Les champs rares repoussent le ressenti et font paraître le formulaire plus long.

**Modification** — Déplier les mesures avancées si elles sont préremplies ou invalides. Garder ressenti avant détails. En musculation rendre la dernière série éditable et dupliquable, repos sur demande.  
**Composition cible** — Distance et durée groupées ou série active pleine largeur. Barre d’action en pied tant que le clavier ne gêne pas.  
**À conserver ou déplacer** — Déplacer GPX dans le choix de source avec raccourci accessible. Conserver les valeurs masquées et la précision des secondes.  
**Dépendances** — D02, M02, brouillon, dernières séries et validation des sports.

**Impact attendu** — Fort · effort de saisie.  
**Acceptation** — Masquer puis rouvrir sans perte. Erreur avancée ouverte et lue. Ajouter une série identique en une action sans rouvrir la recherche.

## M04

**Fin de séance** · Android et iOS · P1 · Phase 4 · reconstruction · L · 5–10 j

**Problème** — 15 km sur un aplat lime, +830 XP, deux records, maîtrise et monde sur plus de 1800 px de contenu.  
**Source** — [mobile/src/screens/session/SessionResultScreen.tsx](../../mobile/src/screens/session/SessionResultScreen.tsx) · SessionResultScreen, RewardReveal  
**Preuve** — Simulation Expo. [M3.1](captures/M3.jpg)–2. 15 km sur un aplat lime, +830 XP, deux records, maîtrise et monde sur plus de 1800 px de contenu. Les états confirmé et retenu commencent presque pareil.  
**Conséquence possible** — La récompense gagne autant de place que l’effort et le statut peut passer inaperçu.

**Modification** — Afficher résultat et statut ensemble. Élire un fait distinctif réellement confirmé, puis une conséquence facultative. Regrouper les autres dans « Voir le détail ».  
**Composition cible** — 15 km et 1 h 19 sur fond nuit, record ambre, XP sur une ligne, conséquence illustrée, Terminer toujours disponible.  
**À conserver ou déplacer** — Conserver Journal, partage, crédits et compte. Ne pas jouer de célébration de gains retenus. Retirer les aplats empilés.  
**Dépendances** — W06, reçus, ShareStory, préférences de mouvement, politique publicitaire.

**Impact attendu** — Fort · compréhension du résultat.  
**Acceptation** — Tester local, envoi, retenu, confirmé, refusé. Statut et Terminer lisibles à 360. Zéro récompense doublée ou interstitiel sur record.

## M05

**Compteur GPS et mode mixte** · Android et iOS · P1 · Phase 3 · structure · M · 2–5 j

**Problème** — « Terminer » au centre en lime domine « Pause ».  
**Source** — [mobile/src/screens/session/GpsRecordScreen.tsx](../../mobile/src/screens/session/GpsRecordScreen.tsx) · contrôles lignes 524–530, [mobile/src/components/GpsDashboard.tsx](../../mobile/src/components/GpsDashboard.tsx)  
**Preuve** — Simulation Expo. [G1.2](captures/G1.jpg)–4 et [G2.3](captures/G2.jpg). « Terminer » au centre en lime domine « Pause ». L’alerte hors parcours arrive juste au-dessus des commandes sous la carte et les mesures. Une confirmation de fin existe déjà.  
**Conséquence possible** — La cible la plus saillante n’est pas le geste réversible. L’information d’écart peut passer sous le regard.

**Modification** — Pendant le mouvement, Pause occupe la moitié de la barre. Garder Terminer visible secondaire et confirmé. Réserver une bande d’état avant les chiffres pour écart, signal et reprise.  
**Composition cible** — Statut fixe, deux mesures dominantes, détails sur une ligne, puis commandes stables. En pause Reprendre reprend la place de Pause.  
**À conserver ou déplacer** — Garder carte, vue mixte, confirmation et mode sans fond. Déplacer les métriques secondaires sous Plus si peu de hauteur.  
**Dépendances** — GPS, reprise disque, annonces et suivi du parcours. Tester sur matériel.

**Impact attendu** — Fort · pause en mouvement.  
**Acceptation** — 360 × 780, écart et distance visibles ensemble. Cibles ≥ 56 unités, pas de déplacement à la perte de signal. Annuler la fin garde l’enregistrement.

## M06

**Feuilles GPS** · Android et iOS · P2 · Phase 5 · structure · M · 2–5 j

**Problème** — Deux feuilles semblent superposées pendant la transition simulée.  
**Source** — [mobile/src/screens/session/GpsRecordScreen.tsx](../../mobile/src/screens/session/GpsRecordScreen.tsx) · sheet, [mobile/src/components/GpsSheets.tsx](../../mobile/src/components/GpsSheets.tsx)  
**Preuve** — Simulation Expo. [G1.5](captures/G1.jpg). Deux titres de feuille restent visibles dans la capture « Retour au départ ». Le code utilise une seule valeur sheet. La superposition persistante sur appareil n’est pas établie.  
**Conséquence possible** — Une transition qui laisse le fond actif rend Retour ambigu.

**Modification** — Tester après stabilisation puis basculer le contenu dans un hôte de feuille unique si reproduit. Retour depuis un sous-écran réaffiche Plus.  
**Composition cible** — Un seul titre et une seule poignée. Focus sur titre puis premier choix.  
**À conserver ou déplacer** — Garder le contexte de la sortie. Supprimer tout second fond interactif.  
**Dépendances** — Sheet, animation réduite, retour système, VoiceOver et TalkBack.

**Impact attendu** — Modéré · retour prévisible.  
**Acceptation** — Ouvrir et fermer dix fois. Une seule feuille accessible à chaque étape et retour final sur Plus. Si non reproduit sur les deux OS, conserver le test seul.

## M07

**Progrès et records** · Android et iOS · P2 · Phase 4 · structure · M · 2–5 j

**Problème** — Six raccourcis précèdent trois onglets.  
**Source** — [mobile/src/screens/progress/ProgressScreen.tsx](../../mobile/src/screens/progress/ProgressScreen.tsx) et [mobile/src/screens/progress/RecordsScreen.tsx](../../mobile/src/screens/progress/RecordsScreen.tsx) · Card par record, ligne 87  
**Preuve** — Simulation Expo. [M2.1](captures/M2.jpg)–3. Six raccourcis précèdent trois onglets. Sur Records, chaque valeur a une carte avec une action Partager répétée.  
**Conséquence possible** — La comparaison verticale est lente et l’entrée Journal concurrence la future navigation.

**Modification** — Limiter le premier niveau à Semaine, Tendances et Records. Proposer Maîtrise, carrière et objectifs dans le détail associé. Aligner les valeurs par sport.  
**Composition cible** — Groupe sport, ligne intitulé, valeur à droite et date. Une seule performance mise en avant si elle est récente.  
**À conserver ou déplacer** — Déplacer Partager dans le détail et le menu de ligne accessible. Conserver séance source et filtres.  
**Dépendances** — N01, D01, unités selon sport, filtres et données insuffisantes.

**Impact attendu** — Modéré · comparaison des records.  
**Acceptation** — À 390, trois valeurs lisibles sans défilement dans le jeu course. Source en un appui et partage en deux. Éviter les records vides en série.

## M08

**Mon Atelier** · Android et iOS · P2 · Phase 4 · structure · M · 2–5 j

**Problème** — Solde, sélecteur Cadres puis second titre Cadres, vignette dans une surface, prix puis autres formats.  
**Source** — [mobile/src/screens/profile/AtelierScreen.tsx](../../mobile/src/screens/profile/AtelierScreen.tsx) · slot / styles.item  
**Preuve** — Simulation Expo. [M4.2](captures/M4.jpg). Solde, sélecteur Cadres puis second titre Cadres, vignette dans une surface, prix puis autres formats.  
**Conséquence possible** — L’objet à essayer a moins d’espace que son habillage.

**Modification** — Mettre le portrait d’essai au-dessus des catégories. Montrer les cadres à échelle identique, nom, prix ou statut sous le visuel. Une action d’application explicite.  
**Composition cible** — Aperçu central, solde aligné, trois catégories, grille libre à deux colonnes.  
**À conserver ou déplacer** — Supprimer le titre répété et le fond intérieur. Garder prix, conditions, annulation et acquisition séparée.  
**Dépendances** — W09, D01, catalogue, droits serveur et restauration de tenue.

**Impact attendu** — Modéré · essai sans ambiguïté.  
**Acceptation** — Naviguer entre catégories ne dépense rien. Une seule confirmation d’achat, statut porté explicite hors couleur. Revenir annule l’aperçu.

## M09

**Aventure et quêtes** · Web connecté, Android et iOS · P2 · Phase 4 · structure · M · 2–5 j

**Problème** — La vallée est proposée dans la grande scène puis de nouveau dans la grille.  
**Source** — [mobile/src/screens/adventure/AdventureScreen.tsx](../../mobile/src/screens/adventure/AdventureScreen.tsx) et [WorldScreen.tsx](../../mobile/src/screens/adventure/WorldScreen.tsx), [js/app/aventure.js](../../js/app/aventure.js)  
**Preuve** — Simulation Expo. [M3.4](captures/M3.jpg)–6 et [W6.3](captures/W6.jpg). La vallée est proposée dans la grande scène puis de nouveau dans la grille. Sur PC le monde et la mission coexistent avec quatre vignettes.  
**Conséquence possible** — La destination active et ses alternatives se concurrencent.

**Modification** — Déduire le titre et la prochaine condition du chapitre actif. Proposer « Changer de monde » et un accès Quêtes avec état. Sans campagne montrer les quatre destinations une seule fois.  
**Composition cible** — Paysage entier, objectif sportif chiffré, bouton, chemin. Sur PC panneau de mission à droite, carte à gauche.  
**À conserver ou déplacer** — Garder lore, gardiens, indices, difficulté et journal de campagne en détail. Éliminer la deuxième sélection permanente.  
**Dépendances** — M04, progression validée, campagnes ouvertes, navigation profonde.

**Impact attendu** — Modéré · objectif d’aventure lisible.  
**Acceptation** — Un seul appel principal pour choisir, continuer ou allumer selon l’état. Une condition non remplie est lisible sans ouvrir le lore. Aucun changement des gains.

## M10

**Introduction et aide** · Android et iOS · P2 · Phase 5 · rapide · S · 0,5–2 j

**Problème** — Visite en quatre étapes et guide en douze.  
**Source** — [mobile/src/screens/auth/TourScreen.tsx](../../mobile/src/screens/auth/TourScreen.tsx) et [mobile/src/screens/settings/GuideScreen.tsx](../../mobile/src/screens/settings/GuideScreen.tsx)  
**Preuve** — Simulation Expo. [M5.1](captures/M5.jpg) et [M5.4](captures/M5.jpg). Visite en quatre étapes et guide en douze. L’aide propose deux parcours introductifs.  
**Conséquence possible** — Une personne qui cherche une réponse peut recommencer une visite générale.

**Modification** — Nommer séparément « Voir une séance exemple » et « Consulter le guide ». Permettre l’accès direct à une étape depuis l’aide.  
**Composition cible** — Une démonstration courte avec Passer et un sommaire de tâches.  
**À conserver ou déplacer** — Conserver l’accès au guide complet et le choix de le revoir. Retirer les relances après refus mémorisé.  
**Dépendances** — État local, nouvel utilisateur et compte existant.

**Impact attendu** — Modéré · aide ciblée.  
**Acceptation** — Passer en un geste. Revoir une section sans repartir à zéro. Vérifier la reprise après fermeture.

## M11

**Garmin** · Android et iOS · P1 · Phase 1 · rapide · S · 0,5–2 j

**Problème** — L’action de révocation apparaît dans un état sans lien ni autorisation.  
**Source** — [mobile/src/screens/settings/GarminScreen.tsx](../../mobile/src/screens/settings/GarminScreen.tsx) · garmin-disconnect ligne 142  
**Preuve** — Simulation Expo. [M6.2](captures/M6.jpg). L’aperçu propose Retirer l’autorisation quand aucun compte n’est connecté, autorisation non donnée. Le bouton n’est pas conditionné à linked.  
**Conséquence possible** — L’utilisateur peut croire qu’un lien existe malgré le message.

**Modification** — Distinguer non lié confirmé, statut inconnu, lien actif, droit résiduel. Quand aucune autorisation n’existe, remplacer le bouton principal par Actualiser. Prévoir une révocation de secours si statut incertain.  
**Composition cible** — Source et dernier import, état lisible, une action adaptée. Révocation distincte des archives.  
**À conserver ou déplacer** — Garder la révocation même si l’intégration est fermée avec un droit existant. Ne pas confondre autorisation et import effectif.  
**Dépendances** — Contrat serveur, lien distant, droits révoqués, archivage.

**Impact attendu** — Fort · compréhension des autorisations.  
**Acceptation** — Matrice des quatre états, y compris fonctionnalités fermées. Ne jamais déclarer une séance importée sur le seul statut autorisé.

## M12

**Haptique des commandes** · Android et iOS · P2 · Phase 5 · structure · M · 2–5 j

**Problème** — Le toucher léger est activé par défaut sur Tap.  
**Source** — [mobile/src/components/Pressable.tsx](../../mobile/src/components/Pressable.tsx) · Tap, [mobile/src/lib/haptics.ts](../../mobile/src/lib/haptics.ts)  
**Preuve** — Code et risque à confirmer. Code. Tap déclenche par défaut un impact léger sauf option désactivée. Le réglage global existe. Fréquence réelle non mesurée.  
**Conséquence possible** — Une succession de retours indifférenciés peut masquer une confirmation importante.

**Modification** — Cartographier par intention. Navigation simple silencieuse, sélection discrète, succès unique sur validation, avertissement en cas de perte. Préserver le réglage de silence.  
**Composition cible** — État pressé visible même sans vibration. Retour de validation lié à l’état écrit.  
**À conserver ou déplacer** — Retirer le retour automatique des lignes de lecture après audit des appels. Garder ripple Android et opacité iOS.  
**Dépendances** — D01, paramètres, moteur haptique, prise en charge OS.

**Impact attendu** — Modéré · hiérarchie du retour tactile.  
**Acceptation** — Compteur instrumenté à zéro si désactivé. Un seul succès par événement et aucune vibration répétée pendant la saisie des séries.

## M13

**Séance LIVE** · Android et iOS · P1 · Phase 2 · rapide · S · 0,5–2 j

**Problème** — Le chargement de la garde LIVE ne donne aucun signal visuel.  
**Source** — [mobile/src/screens/live/LiveSessionScreen.tsx](../../mobile/src/screens/live/LiveSessionScreen.tsx) · LiveSessionGate lignes 51–60  
**Preuve** — Simulation et code. Code et simulation LiveSession. La garde rend un fond avec libellé accessible tant que l’option est inconnue. La capture n’a livré que l’en-tête. [W5.4](captures/W5.jpg)–5 montre le parcours web ouvert séparément.  
**Conséquence possible** — Le temps de décision peut ressembler à un gel.

**Modification** — Après 400 ms ajouter « Vérification de la séance en direct » puis après 5 s « Revenir à Séance ». Conserver le refus par défaut et la redirection si fermé.  
**Composition cible** — État textuel et sortie simple. Une fois ouvert, commandes sportives avant l’immersion.  
**À conserver ou déplacer** — Ne jamais contourner la garde. Ne pas initialiser de session pendant la vérification.  
**Dépendances** — D02, screens.live, liens profonds et reprise.

**Impact attendu** — Fort · sortie de l’attente.  
**Acceptation** — Tests réponse lente, refus, erreur et autorisation. Aucun écran muet après 400 ms et aucun départ avant accord.

## AN01

**Bannières Android** · Android · P1 · Phase 2 · structure · M · 2–5 j

**Problème** — Réservation de 60 puis hauteur reçue bornée à 50–90 plus 22.  
**Source** — [mobile/src/components/AdBanner.tsx](../../mobile/src/components/AdBanner.tsx) · AndroidBanner, [mobile/src/ads/policy.ts](../../mobile/src/ads/policy.ts)  
**Preuve** — Code et risque à confirmer. Code seul. Réservation de 60 puis hauteur reçue bornée à 50–90 plus 22. Retour null sur échec ou après 6 s. QG, Progrès et Journal ont chacun un emplacement.  
**Conséquence possible** — Une variation en cours de lecture peut déplacer une cible. Amplitude réelle non mesurée.

**Modification** — Choisir un intervalle entre sections, hors zone d’action. Mesurer la création avant insertion et préserver la première ligne visible si la hauteur change. Ne pas monter un emplacement inéligible.  
**Composition cible** — Mention Publicité, création centrée, espace neutre après le contenu prioritaire. Aucune case vide permanente.  
**À conserver ou déplacer** — Garder les règles de consentement et de droits, l’absence pendant le sport et les limites de fréquence. Retirer le fond décoratif supplémentaire.  
**Dépendances** — SDK en mode test, dimensions adaptatives, D01. Traiter séparément l’interstitiel.

**Impact attendu** — Fort · stabilité de lecture.  
**Acceptation** — Essais 50 et 90, échec et délai dépassé. La ligne visible reste à ± 2 dp si le slot est au-dessus. Aucune demande sans droit établi.

## AN02

**Sources et pas Android** · Android · P2 · Phase 3 · structure · M · 2–5 j

**Problème** — Le jeu simulé juxtapose compteur indisponible et Santé Connect non connecté.  
**Source** — [mobile/src/screens/settings/SourcesScreen.tsx](../../mobile/src/screens/settings/SourcesScreen.tsx) · SourceRow, [HealthConnectScreen.tsx](../../mobile/src/screens/settings/HealthConnectScreen.tsx)  
**Preuve** — Simulation Expo. [M6.1](captures/M6.jpg). Le jeu simulé juxtapose compteur indisponible et Santé Connect non connecté. Deux chemins nécessitent de connaître la source avant de choisir.  
**Conséquence possible** — Un débutant veut voir ses pas sans comprendre l’architecture des capteurs.

**Modification** — Ajouter une entrée par besoin « Voir mes pas » indiquant la source retenue, l’heure et le prochain geste. Ouvrir la comparaison des sources sur demande.  
**Composition cible** — Une valeur, un statut, une action. Les activités importées restent dans un groupe séparé.  
**À conserver ou déplacer** — Conserver désactivation, permissions et provenance. Ne jamais additionner naïvement deux compteurs.  
**Dépendances** — M11, capacités appareil, Santé Connect et refus persistant.

**Impact attendu** — Modéré · choix de la source.  
**Acceptation** — Protocole sans capteur, refus, une puis deux sources. Une seule valeur effective et source nommée. Pas de relance système après refus sans geste.

## AN03

**Offres Google Play** · Android · P2 · Phase 4 · structure · M · 2–5 j

**Problème** — La restauration est située après le catalogue du build marchand.  
**Source** — [mobile/src/screens/settings/TitanPlusScreen.tsx](../../mobile/src/screens/settings/TitanPlusScreen.tsx) · plan-free / plan-*, restoreAll  
**Preuve** — Aperçu sans achat et code Play. [M6.3](captures/M6.jpg) montre uniquement la variante sans paiement. Le code de vente enchaîne les offres puis la restauration.  
**Conséquence possible** — Un abonné qui réinstalle doit parcourir le catalogue pour rétablir son droit.

**Modification** — Remonter Restaurer dans la zone de statut quand le build le permet. Présenter l’offre personnelle d’abord, les places Coach dans une section distincte.  
**Composition cible** — Statut de compte, droit actif et gestion, comparaison courte, choix éventuel. Si indisponible, une explication sans grille de commandes inactives.  
**À conserver ou déplacer** — Garder prix Play, avertissements, tests et gestion sans doublon.  
**Dépendances** — P05, profil confirmé, playBilling, abonnement attribué et étranger.

**Impact attendu** — Modéré · restauration rapide.  
**Acceptation** — Sur build test, vérifier non disponible, actif, siège, expiration, achat annulé et restauration. Aucun prix codé en dur.

## IO01

**Achats iPhone** · iOS · P1 · Phase 4 · structure · M · 2–5 j

**Problème** — Le plan gratuit puis la boucle IOS_PLANS précèdent Restaurer.  
**Source** — [mobile/src/screens/settings/TitanPlusIos.tsx](../../mobile/src/screens/settings/TitanPlusIos.tsx) · IOS_PLANS et restore-purchases lignes 164–217  
**Preuve** — Code et risque à confirmer. Code seul. Le plan gratuit puis la boucle IOS_PLANS précèdent Restaurer. Un bloc actif ou découverte peut les précéder.  
**Conséquence possible** — Retrouver un abonnement existant demande de traverser une page de vente.

**Modification** — Créer une ligne Restaurer près du statut en haut et garder l’accès à Gérer pour un achat du store reconnu. Séparer droit attribué et achat personnel.  
**Composition cible** — Statut, restauration, valeur et tarif local, action du plan choisi, modalités et liens toujours accessibles.  
**À conserver ou déplacer** — Garder les états occupé, ailleurs et découverte. Ne pas proposer une nouvelle souscription quand l’état est inconnu.  
**Dépendances** — P05, Apple Billing, garde du build, droits du compte.

**Impact attendu** — Fort · accès aux achats existants.  
**Acceptation** — StoreKit de test avec offre absente, achat annulé, siège et achat existant. Restaurer visible sans parcourir les plans. Un seul flux actif.

## IO02

**Atelier et publicité volontaire iOS** · iOS · P2 · Phase 5 · structure · M · 2–5 j

**Problème** — Si éligible, la carte vidéo s’insère entre le solde et le choix d’objet.  
**Source** — [mobile/src/screens/profile/AtelierScreen.tsx](../../mobile/src/screens/profile/AtelierScreen.tsx) ligne 150, [mobile/src/components/RpgBonusCard.tsx](../../mobile/src/components/RpgBonusCard.tsx)  
**Preuve** — Code et risque à confirmer. Code seul. Si éligible, la carte vidéo s’insère entre le solde et le choix d’objet.  
**Conséquence possible** — La première action commerciale peut prendre la place de l’essayage.

**Modification** — Déplacer l’accès facultatif après la galerie dans « Obtenir des crédits ». Nommer la récompense et la vérification serveur avant lecture.  
**Composition cible** — Solde et aperçu contigus. Ligne vidéo séparée sans lecture automatique ni animation promotionnelle.  
**À conserver ou déplacer** — Garder le choix volontaire, les plafonds et la preuve serveur. Aucun gain local anticipé.  
**Dépendances** — M08, ads.ios.rewarded, SDK test et état d’attribution.

**Impact attendu** — Modéré · autonomie du choix.  
**Acceptation** — Refuser ne retire rien. Fermer tôt ne crédite rien. Confirmation tardive visible une seule fois. La catégorie ne bouge pas.

## IO03

**Publicités temporaires iPhone** · iOS · P2 · Phase 5 · structure · M · 2–5 j

**Problème** — Retrait temporisé susceptible de déplacer la lecture.  
**Source** — [mobile/src/components/IosAdSlot.tsx](../../mobile/src/components/IosAdSlot.tsx) et [mobile/src/ads/iosCadence.ts](../../mobile/src/ads/iosCadence.ts) · claim  
**Preuve** — Code et risque à confirmer. Code seul. La fenêtre active par défaut vaut 210 s et la bannière 25 s. Les demandes non remplies ne comptent pas comme impressions. Le créneau peut disparaître en lecture.  
**Conséquence possible** — Une disparition peut faire remonter le contenu sous le doigt. Aucun incident mesuré.

**Modification** — Ancrer la première ligne visible durant toute transition, et mesurer la compensation au retrait. Maintenir le décompte global et les temporisations.  
**Composition cible** — Création étiquetée hors zone technique, après un groupe complet. Repli sans sauter la ligne active.  
**À conserver ou déplacer** — Conserver le plafond, les refus et les écrans exclus. Aucune publicité de rattrapage.  
**Dépendances** — AN01 pour le contrat de mise en page, horloge iOS séparée et consentement.

**Impact attendu** — Modéré · stabilité du contenu.  
**Acceptation** — Simuler 209 puis 210 s au réglage par défaut. Une seule prise de créneau. Changement de compte, arrière-plan et non-remplissage sans déplacement de la cible.

## IO04

**Pas indisponibles sur iPhone** · iOS · P2 · Phase 3 · rapide · S · 0,5–2 j

**Problème** — En absence de compteur et de disponibilité, un groupe Pas informatif reste avant les sources d’activité.  
**Source** — [mobile/src/screens/settings/SourcesScreen.tsx](../../mobile/src/screens/settings/SourcesScreen.tsx) · noStepsHere lignes 145–147 et 231–239  
**Preuve** — Code et risque à confirmer. Code seul. En absence de compteur et de disponibilité, un groupe Pas informatif reste avant les sources d’activité. Santé Connect est bien exclu.  
**Conséquence possible** — Une explication statique peut repousser la première source exploitable.

**Modification** — Lorsque la non-disponibilité est certaine, afficher les activités d’abord et une seule indication sur les pas dans le détail des capacités. Ne pas confondre refus et absence.  
**Composition cible** — Source utilisable en haut, statut des pas en second. Si supporté, garder le compteur avec accès au réglage.  
**À conserver ou déplacer** — Ne pas introduire Santé Connect ni dépendance Santé supplémentaire. Préserver la transparence sur les capacités.  
**Dépendances** — Requête appareil, autorisation Mouvement et forme, état de chargement.

**Impact attendu** — Modéré · accès aux sources actives.  
**Acceptation** — Tester inconnu, absent, autorisé et refusé, aucun lien Android, pas de raccourci sans issue, mention accessible même sans capteur.

## IO05

**Clavier et pied fixe iOS** · iOS · P1 · Phase 2 · structure · M · 2–5 j

**Problème** — La réserve du pied flottant est constante.  
**Source** — [mobile/src/components/Screen.tsx](../../mobile/src/components/Screen.tsx) · KEYBOARD_BEHAVIOR, SHORT_WINDOW, paddingBottom  
**Preuve** — Code et risque à confirmer. Code seul. La marge de fin flottante ajoute une constante de 84. Sous 520 de hauteur, le pied repasse dans le flux. Un pied multiligne peut dépasser la réserve.  
**Conséquence possible** — Le dernier champ pourrait être recouvert en texte agrandi. Recouvrement non démontré.

**Modification** — Mesurer le pied par onLayout et réserver sa hauteur effective, zone sûre incluse une seule fois. Recalculer après changement de taille du texte, langue et rotation.  
**Composition cible** — Dernier champ défilable jusqu’au-dessus du pied. Quand le clavier est actif, conserver le comportement de repli existant.  
**À conserver ou déplacer** — Remplacer uniquement la constante si le test échoue. Garder ajustement clavier par plateforme.  
**Dépendances** — D01, Screen, formulaires, navigation et zones sûres.

**Impact attendu** — Fort · accès au dernier champ.  
**Acceptation** — iPhone compact et grand, clavier visible puis masqué, texte 100 et 200 %, dernier champ et erreur lisibles. Vérifier aussi Android. Si absence d’écart, test seul.

---

[Sommaire](README.md) · [Registre des corrections](10_INVENTAIRE_DES_CORRECTIONS.md) · [Planches](captures/README.md) · [Recette](12_CRITERES_DE_VALIDATION.md)
