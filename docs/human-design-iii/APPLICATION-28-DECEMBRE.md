# L'application, le 28 décembre 2026

Version jouée : le dossier `mobile/` de `design/hd3`, à `d4b7aad0`. C'est la même version que dans `NOTES-28-DECEMBRE.md`, qui jugeait le site. Rien n'a été corrigé pendant cette relecture.

**Depuis, dans la même entrée que ce document** : les défauts 1 à 7, 9 à 12, 14 et 15 sont corrigés par F36 et F38. Le défaut 7 a sa réponse : comparer 4 semaines est gratuit partout, 12 et 26 semaines restent dans TITAN+. Restent le 8 (proposer une séance) et le 13 (créer un club). Les notes ci-dessous sont celles d'avant ces corrections.

- **Aujourd'hui** : base et drapeaux dans l'état de production connu du dépôt.
- **Drapeaux ouverts** : toutes les migrations du dépôt appliquées à une base d'essai, et tous les drapeaux ouverts.

## Comment elle a été jouée

La vraie application (`src/App.tsx`, avec sa connexion, ses données et sa file hors ligne) tourne dans Chromium. Un petit serveur local lui répond avec le SQL du dépôt. Tout hôte externe est coupé. La production n'a reçu aucun appel. Les personnes citées sont fictives.

Cette machine ne peut pas lancer d'émulateur Android. Les contrôles GitHub en lancent un : 39 captures de sa page « Composants » ont servi à vérifier le texte à 200 %.

**Ce que ce moyen ne montre pas** : le clavier, les gestes, les vibrations, les alertes du téléphone, le GPS, Santé Connect, Google Play, les publicités, la vitesse, la batterie, le lecteur d'écran et l'iPhone. L'agrandissement du texte est simulé.

**Le thème clair n'existe pas.** L'application est sombre seulement (`userInterfaceStyle: "dark"` dans `mobile/app.config.ts`). Le site aussi.

## Les notes

| Domaine | Site, aujourd'hui | Application, aujourd'hui | Application, drapeaux ouverts |
|---|---|---|---|
| Expérience | 15 | 14 | 14 |
| Direction artistique | 13 | 13 | 14,5 |
| Enregistrement sportif | 14,5 | 13,5 | 14 |
| Analyse | 12,5 | 12,5 | 14,5 |
| GPS et montres | 12,5 | 11 | 12 |
| RPG | 10 | 10 | 14 |
| Communauté | 9 | 8,5 | 12,5 |
| Coaching | 12 | 10,5 | 12,5 |
| Abonnement | 10,5 | 11,5 | 11,5 |
| Architecture et fiabilité | 14,5 | 14 | 14 |
| **Moyenne** | **12,4** | **11,9** | **13,4** |

L'application est solide. Elle perd des points sur l'import, l'espace coach et la Communauté.

## Pourquoi ces notes

### Expérience : 14
- Preuve : une vingtaine d'écrans, à 360 et 412 px, tiennent à 200 % sans texte coupé ni débordement. Aucune erreur de page pendant les parcours.
- Preuve : la suppression du compte va au bout, avec une dernière confirmation. Le compte a disparu de la base d'essai.
- Plus gros défaut : à 130 %, sur 360 px, le haut de l'Accueil se casse (défaut 5).
- Ce qui rapporterait le plus : corriger ce seuil. 130 % est l'un des crans du réglage d'Android.

### Direction artistique : 13 aujourd'hui, 14,5 drapeaux ouverts
- Preuve : les couleurs, les icônes et les montagnes sont celles du site.
- Preuve : l'Atlas, le hameau et le personnage forment un seul monde, drapeaux ouverts.
- Plus gros défaut : une valeur proposée ressemble à une valeur écrite (défaut 6).
- Ce qui rapporterait le plus : ouvrir ce monde, après correction du défaut 12.

### Enregistrement sportif : 13,5 aujourd'hui, 14 drapeaux ouverts
- Preuve : première séance, tennis avec son résultat, course à la durée seule et musculation s'enregistrent.
- Preuve : une séance non finie est gardée, et l'Accueil propose de la reprendre.
- Plus gros défaut : un fichier de yoga devient une course (défaut 1), puis l'enregistrement est refusé (défaut 2).
- Ce qui rapporterait le plus : demander le sport quand le fichier ne le dit pas.

### Analyse : 12,5 aujourd'hui, 14,5 drapeaux ouverts
- Preuve : Statistiques, Records et Comparer donnent des chiffres lisibles, avec leur période d'avant.
- Preuve : le Laboratoire s'ouvre et répond, drapeaux ouverts.
- Plus gros défaut : deux totaux différents, sans explication, pour trois mois (défaut 11).
- Ce qui rapporterait le plus : ouvrir le Laboratoire.

### GPS et montres : 11 aujourd'hui, 12 drapeaux ouverts
- Preuve : un FIT de course et un triathlon sont lus.
- Preuve : un GPX coupé et un PDF sont refusés avec une phrase claire.
- Plus gros défaut : l'erreur de sport du défaut 1. Un FIT coupé passe aussi sans un mot.
- Ce qui rapporterait le plus : une vraie sortie avec un vrai téléphone et une vraie montre. C'est l'intérêt de l'application, et rien ici ne le prouve.

### RPG : 10 aujourd'hui, 14 drapeaux ouverts
- Preuve : aujourd'hui, l'écran mène à une balise et à « Faire une séance ». Il n'y a pas de vraie décision.
- Preuve : dans l'Atlas, relever le puits coûte 3 Élan et la salle commune 5. Le choix compte.
- Plus gros défaut : le joueur n'a pas accès au vrai jeu.
- Ce qui rapporterait le plus : ouvrir l'Atlas.

### Communauté : 8,5 aujourd'hui, 12,5 drapeaux ouverts
- Preuve : le fil, les défis, les équipes et l'invitation s'ouvrent.
- Preuve : la Cordée commune s'ouvre jusqu'à la feuille d'invitation, drapeaux ouverts.
- Plus gros défaut : la première phrase du fil est fausse dès la deuxième visite (défaut 4).
- Ce qui rapporterait le plus : retenir la date de la dernière visite.

### Coaching : 10,5 aujourd'hui, 12,5 drapeaux ouverts
- Preuve : le sportif accepte une séance, dit « Je l'ai faite », la relie, et lit « Karim Benali le voit ».
- Preuve : drapeaux ouverts, le tableau « À traiter » signale Baptiste, absent depuis 22 jours.
- Plus gros défaut : aujourd'hui, cette absence ne se voit pas (défaut 3).
- Ce qui rapporterait le plus : le même repli que sur le site, puis « Proposer une séance ».

### Abonnement : 11,5
- Preuve : une personne abonnée voit la date de renouvellement et « Résilier » sur la même page.
- Preuve : une personne suivie par un coach lit « Ton TITAN+ est inclus par ton coach ».
- Plus gros défaut : Comparer est gratuit ici et payant sur le site (défaut 7).
- Ce qui rapporterait le plus : une seule règle aux deux endroits. L'achat et les prix de Google Play n'ont pas été vus.

### Architecture et fiabilité : 14
- Preuve : réseau coupé, une séance se note, attend, puis part une seule fois au retour du réseau.
- Preuve : 3 468 essais unitaires de l'application réussis sur 3 468, ici. Sur GitHub, les contrôles Android de cette version sont verts, dont le parcours sur émulateur.
- Plus gros défaut : l'application attend des fonctions absentes de la production, parfois sans repli (défaut 3).
- Ce qui rapporterait le plus : jouer chaque écran contre la base telle qu'elle est en ligne.

## Les défauts, du plus gênant au moins gênant

Chacun a été vu au moins deux fois. Les captures sont sur une page privée du propriétaire.

**1. Un fichier au sport inconnu devient une course à pied.** Un yoga de 19 minutes est annoncé « Course à pied, 19 min ». Le site ouvre la liste des sports. « Changer », puis « yoga » dans la recherche, corrige tout.
Reproduire : Séance, Importer, `tests/fixtures/montres/fenix6-yoga.tcx.gz` décompressé. Vu sur trois comptes.
Cause : `importGpx`, dans `mobile/src/screens/session/SessionFormScreen.tsx:401`, garde le sport déjà affiché (`known(part) || sport`).

**2. L'enregistrement est refusé avec une phrase fausse.** « Indique la distance, ou au moins la durée » s'affiche alors que 19 min 29 est écrit.
Reproduire : suite du défaut 1, « Enregistrer la séance » sans changer le sport. Vu sur trois comptes.
Cause : `mobile/src/core/session.ts:408` n'accepte la durée seule que sans fichier (`!d.gpx`).

**3. Le coach ne voit pas qui s'est arrêté.** Baptiste n'a rien noté depuis 22 jours. L'application affiche « Tous les sports ». Le site affiche « Pas de séance depuis 22 jours » et « Écrire ». Drapeaux ouverts, l'application le dit aussi.
Reproduire : base au niveau de la production, compte de coach, Espace coach.
Cause : `useLastSessions` (`coachReads.ts`) appelle `titan_coach_last_sessions_v1`, absente de la production. Le site a un repli, l'application n'en a pas.

**4. « Nora a bougé depuis ta dernière visite » reste à chaque visite.** L'ouvrir n'y change rien. Juste dessous, on lit « Tes amis apparaîtront ici dès qu'ils auront bougé cette semaine ». Le site n'a pas cette ligne dans Communauté.
Reproduire : compte avec une amie active il y a quelques jours. Ouvrir Communauté, sortir, revenir.
Cause : `saveLastVisit` (`mobile/src/lib/visit.ts`) n'est appelée nulle part. Le serveur compte donc toujours sept jours.

**5. À 130 %, sur 360 px, le haut des écrans se casse.** Sur l'Accueil, « 1 jour sur » et « 4 » sont séparés par un vide. « Communauté » passe seule sur une deuxième ligne. Le titre d'Aventure prend quatre lignes et « 0 balise sur 9 » touche la balise 2. Tout va bien à 115 %, à 200 %, et à 412 px.
Reproduire : texte à 130 %, largeur 360 px, en français.
Cause probable : l'Accueil change de forme au-dessus de 1,3, pas à 1,3 (`fontScale > LARGE`, `mobile/src/screens/home/Semaine.tsx:25`).

**6. Les valeurs de la dernière fois ont l'air déjà écrites.** Un formulaire vide montre 15,8 km et 1 h 22 en gris clair. L'appui sur Enregistrer demande pourtant la distance. Contraste : 9,7 dans l'application, 3,6 sur le site.
Reproduire : Séance, Course à pied, sur un compte qui a déjà couru.
Cause : `placeholderTextColor={colors.tx2}` dans `mobile/src/ui/Controls.tsx`. Le site ajoute une opacité de 0,55.

**7. Comparer est gratuit dans l'application et payant sur le site.** Un compte gratuit compare quatre semaines sans rien voir de TITAN+. Sur le site, le même bouton porte « TITAN+ » et mène à l'offre. Le propriétaire doit choisir la règle.
Reproduire : compte gratuit, Progrès, Statistiques, Comparer. Vu sur deux comptes.

**8. Le coach ne peut pas proposer une séance.** L'application répond « Nouvelles séances, codes et programmes se préparent sur un grand écran ». Le site propose « Proposer une séance » sur un téléphone.
Reproduire : compte de coach, Espace coach, avec ou sans drapeaux.

**9. Ouvrir un sportif mène à des messages vides.** Ses séances sont derrière un œil sans nom, en haut à droite. Le site montre d'abord ses douze semaines et sa dernière séance.
Reproduire : Espace coach, toucher Léa ou Baptiste.

**10. Une phrase reste en français en anglais et en allemand.** C'est celle du défaut 4. Le reste des écrans joués est traduit.
Reproduire : passer l'application en anglais, puis en allemand, ouvrir Communauté.
Cause : le texte vient de `js/core/social-digest.js`, partagé avec le site et écrit en français seulement.

**11. Avec TITAN+, Statistiques et Autres mesures ne comptent pas les mêmes semaines.** On lit 56 séances et 71 h 24, puis 51 séances et 59 h 24 un appui plus loin. Le premier écran écrit « 12 semaines entières ». Le second compte la semaine en cours sans le dire. Le site fait pareil.
Reproduire : compte avec TITAN+, Progrès, Statistiques, 3 mois, puis Autres mesures.

**12. Le hameau se contredit (drapeaux ouverts).** L'Atlas dit « une balise éteinte » et vend « Relever le puits ». « Ton hameau » dit « Un feu brûle en haut de la tour » et montre un puits debout. Le site fait pareil. À corriger avant d'ouvrir ces drapeaux.
Reproduire : compte neuf dans l'Atlas, toucher Le hameau, puis l'icône de maison.

**13. Un club ne se crée pas dans l'application.** On lit « Un club se crée sur le site, puis se rejoint ici ». Le site a « Créer un club ».
Reproduire : Communauté, Clubs.

**14. En anglais, les dates du journal sont à l'envers.** On lit « 25 Friday », « 23 Wednesday ».
Reproduire : application en anglais, Progrès, Séances. Vu à 360 et 412 px.

**15. Deux signes de retour.** Planning, Objectifs, Programmes et le détail d'une séance ont un chevron. Les autres pages ont une flèche.
Reproduire : ouvrir le profil, puis le Planning.

## Les dix défauts déjà confiés à F36

| Défaut du rapport du 28 | Dans l'application |
|---|---|
| 1. L'Accueil ignore la séance du coach | Présent |
| 2. Recherche de sport trop stricte | Présent |
| 3. FIT coupé accepté | Présent |
| 4. « de plus que ta moyenne » | Présent |
| 5. « Quête gagnée » cache un texte | Présent. Le message suit aussi sur l'écran d'après |
| 6. Séance passée encore « Prévue » | Présent, vu côté sportif |
| 7. Date importée sans année | Présent |
| 8. Titre de l'Atlas écrasé | Absent à taille normale |
| 9. Personne abonnée non reconnue sur la page TITAN+ | Absent |
| 10. Sport inconnu sans explication | Autre forme, plus grave : défaut 1 ci-dessus |

## Ce qui diffère du site

**Il manque dans l'application** : créer un club, proposer une séance à un sportif, préparer codes et programmes, le bouton « Bilan » dans Statistiques (il est en bas de Comparer), et la première séance sans compte.

**L'application a en plus** : une page Notifications, le choix de la langue, les retours haptiques, « Actualiser depuis le serveur ».

**Le même réglage, d'autres mots** :

| Réglage | Application | Site |
|---|---|---|
| Mes sports | « Course à pied et 2 de plus » | « 3 sports » |
| Abonnement, compte gratuit | « Aucun » | « Gratuit » |
| Confidentialité | « Profil trouvable » ou « privé » | « Avec mes amis » |
| Sources, sans montre | « Voir l'état » | « Aucune » |
| Mouvement | « Animations : Normales » | « Animations réduites » |

Les textes des Records, du Planning et des Défis sont les mêmes.

## Ce qui n'a pas été vérifié

- Aucun vrai téléphone : ni clavier, ni gestes, ni vitesse, ni batterie, ni lecteur d'écran.
- Aucune sortie avec le GPS. La séance en direct s'ouvre, mais son chrono n'avance pas ici.
- Aucune montre, ni Santé Connect, ni connexion Google, ni achat, ni prix, ni publicité, ni alerte reçue.
- Aucun iPhone.
- La Cordée commune s'arrête à l'invitation : il faudrait plusieurs personnes.
- À 200 %, le titre d'une séance touche « Changer » dans Chromium. L'en-tête vient ici du navigateur : à regarder sur un téléphone.
- Un seul examinateur. L'application n'a été montrée à personne d'autre.
