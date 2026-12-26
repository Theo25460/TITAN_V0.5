# Coaching, communauté, monétisation
Joué le 26/12 sur la version commune, serveur simulé, drapeaux de la production. Captures dans `ffa/coach/`. « Vu » = vu à l'écran ; « lu » = lu dans le code.

## Gestes comptés (téléphone, hors frappe du texte)
| Tâche | 5 athlètes | 30 athlètes |
|---|---|---|
| Lundi : voir tout le monde | 0 geste, 1 écran | 3 à 5 chargements, 6 athlètes silencieux mal classés |
| Proposer une séance depuis un modèle | 6 gestes par personne, soit 30 | 180, sans envoi groupé |
| Semaine de 3 séances | 90 | 540 |
| Relire 5 séances d'un athlète | environ 11 (ouvrir, fermer) | même chose, par personne |
| Répondre | 2 | 2, sans aperçu ni date dans Messages |
| Bilan | 2 pour le lire, aucun envoi : seulement un CSV | idem |

L'écriture d'un programme sur plusieurs semaines n'existe pas en production : `coach_programs` et `coach_groups` sont codés et fermés. Déjà prévu dans N9.

## 1. Notes
**Coaching : 10/20.** Pour : tableau clair, partage choisi par l'athlète, messages et brouillons sûrs. Contre : l'ordre du lundi est faux à 30, l'effort ressenti n'arrive jamais, le planning de l'athlète déforme la séance. Pour 18 : corriger D1 à D6, livrer N9, puis un vrai coach pendant plusieurs semaines.

**Communauté : 9/20.** Pour : écrans vides honnêtes, objectifs automatiques à la bonne taille (quête de 1 000 à 1 500 minutes, soit environ 2 h chacun à dix ; lu, `20261117100000_event_calendar_autofill.sql`). Contre : le Fil ne vit que si quelqu'un publie, on ne peut que dire « Bravo », on ne peut pas fixer une sortie. Réponse et sortie : déjà prévu dans N8. Pour 18 : un groupe réel actif quatre semaines.

**Monétisation : 9/20.** Pour : aucun avantage de jeu, limites calmes, rien n'est supprimé à l'arrêt. Contre : verrou impersonnel, résiliation vers les CGU, achat seulement sur Android et jamais prouvé (audit 07). Essai sur ses données : déjà prévu dans N10.

### À dix personnes, écran par écran
- **Fil** : une carte, puis du vide (`dix-fil.png`). Le plus faible.
- **Défis, « Avec tout TITAN »** : trois objectifs communs empilés pour 4 à 6 personnes (`dix-communs.png`). Un seul suffirait.
- **Clubs** : pour dix proches, un club double « Ton équipe », et ses membres ne se voient pas (`dix-clubs.png`, `dix-rejoindre.png`).
- **Cordée** : utile dès deux personnes, mais cachée sous Lancer un défi > Ensemble > « Ou à votre rythme » (`dix-ensemble.png`). Fusion : N8.
- **Amis, « Cette semaine »** : le seul écran vivant sans publication, et il est hors du Fil (`dix-amis.png`).

### Ce qu'un abonné perd en arrêtant (lu dans la FAQ)
Comparaisons, bilans, places de coach au-delà de 3, absence de publicité. Il garde journal, records et pièces acquises. L'écran où il résilie ne le dit pas.

## 2. Défauts
**D1. À 30 athlètes, « à voir d'abord en haut » est faux.** L'ordre est calculé avant de lire les séances, et seules celles des 5 premiers sont lues. Omar, 22 jours sans séance, arrive 9e ; Xavier 12e ; Yanis 28e, derrière des gens actifs. *Vu* : `c30-tout.png`. *Lu* : `coach-espace.js:322`, `coach-lectures.js:8`. L'application mobile ne regarde pas du tout le silence (`CoachScreen.tsx:60`). Correction : une lecture serveur légère donnant la dernière séance de chaque suivi, puis trier. **M.**

**D2. Le planning de l'athlète attribue au coach une autre séance.** Hélène a prévu « Fractionné court 10 × 300 m » lundi. Le Planning affiche « Footing en endurance, 45 min », avec le visage d'Hélène. Le toucher ouvre la modification de la ligne personnelle, sans le titre ni les consignes. *Vu* : `ath-semaine-apres.png`, `planning-coach-feuille.png`. Cause : même sport, même jour, donc « déjà prévu » (`coach-mon-coach.js`, `poserAuPlanning`, et `coach-memoire.js`). Correction : montrer le titre du coach, ouvrir sa fiche, demander « remplacer ou garder les deux ». **M.**

**D3. Le coach ne peut jamais recevoir l'effort ressenti.** L'athlète lit « Note d'effort : Jamais envoyée », sans choix possible. Le serveur ne l'envoie pas (`20261121100000_coach_capacity_enforced.sql`, action sessions), alors que l'écran du coach sait l'afficher (`coach-bilan.js:21`). Le coach voit « 57 min », pas si c'était dur. *Vu* : `ath-partage.png`. Le compte simulé, lui, la montre au coach : les captures trompent. Correction : troisième interrupteur, fermé par défaut. **M.** Accord de le propriétaire : texte de confidentialité.

**D4. Lundi matin, le tableau est vide.** À 8 h, « Cette semaine » dit « Repos » et rien ne résume la semaine finie. Les séances acceptées et non faites disparaissent, car la lecture part de ce lundi (`coach-lectures.js:92`). *Vu* : `lundi-1440.png`. Correction : jusqu'au mardi soir, montrer la semaine passée, « prévu 3, fait 2 ». **S.**

**D5. Une séance du coach n'est « faite » que si l'athlète va la relier à la main.** Avatar > Mon coach > séance > « Je l'ai faite » > choisir > confirmer. L'enregistrement n'en parle jamais (*lu* : rien dans `seance.js`). Le « 1 sur 2 » du coach dépend de ce geste. Voir A1. **M.**

**D6. Un nouveau message n'avertit pas le coach.** Inès a écrit : ni l'Accueil ni la cloche ne le disent (*vu* : `coach-notif.png`). La cloche ne lit que les suivis où l'on est l'athlète (`notifications.js:82`). Correction : une ligne « 3 athlètes t'ont écrit ». **S.** Les notifications sur le téléphone sont dans N8.

**D7. L'espace coach manque dans le Profil d'un appareil neuf.** Il n'y paraît qu'après l'ouverture de la cloche ou du coaching. Sinon il faut passer par « Mon coach ». *Vu* : `coach-profil.png`. Correction : lire l'instantané au Profil. **S.**

**D8. « Résilier ou être remboursé » ouvre 9,6 écrans de CGU.** *Vu* : `resilier.png` ; `titan-plus.js:219`. Correction : une feuille avec la date de fin, ce qui s'arrête, ce qui reste, puis le lien Google Play. **S.**

**D9. Le verrou et l'offre ne prouvent rien.** « TITAN+ compare tes périodes », sans un chiffre à soi (`grat-comparer.png`). Avec six mois d'historique, la moitié « 26 semaines d'avant » du dessin est blanche (`plus-gratuit.png`). Correction immédiate : période du dessin selon l'historique. **S.** Le reste : N10.

**D10. Petits blocages du coach.** Un modèle se supprime mais ne se corrige pas. Places pleines : un message passager sans bouton. Aucun repère de réponse refusée dans le tableau (Clémence a refusé, sa ligne dit « Proposer »). *Vu.* **S.**

## 3. Améliorations nouvelles
**A1. « C'est la séance d'Hélène ? »** *Est-ce que mon coach saura que je l'ai faite ?* Après l'enregistrement, si le sport correspond à une séance acceptée à un jour près, une question : Oui / Non. Jamais de liaison automatique. Réutilise l'action `assignment_status`. **S à M.** Risque : deux séances proches ; montrer alors les deux.

**A2. « Reprendre sa semaine ».** *Comment préparer lundi sans tout retaper ?* Chez un athlète, les séances de la semaine passée sont recopiées à +7 jours, chacune modifiable ou retirée, puis un envoi. Environ 4 gestes au lieu de 18. Individuel : ce n'est pas l'envoi en série de N9. Réutilise `assign`. **M.** Risque : doublon après une coupure ; un identifiant par envoi.

**A3. « Écrire à partir du bilan ».** *Que dire à mon athlète ?* Un bouton place trois faits dans le message : « 3 séances sur 4, 4 h 10 contre 3 h 30, sortie longue tenue ». Le coach complète et envoie. Aucun conseil automatique. Réutilise `coach-bilan.js` et les brouillons. **S.** Le PDF reste dans N9.

**A4. « La semaine des amis » en tête du Fil.** *Qui a bougé, même sans publication ?* La liste de la page Amis passe en haut : visage, jours actifs, « Encourager ». Seulement si la personne partage déjà cette donnée. **S.** Risque : comparaison ; ordre alphabétique, aucun rang. À placer sous la ligne d'ouvrage de N8.

**A5. Un seul objectif commun sous 50 participants.** Afficher le plus proche de la fin et replier les autres. **S.**

## Décision du propriétaire
- Ajouter le partage volontaire de l'effort ressenti (D3).
- Ouvrir ou non `coach_followup` et `coach_programs` à un seul coach pilote.

## 5. Non vérifié
- Aucun vrai serveur, achat, coach ni groupe.
- Le cas à 30 dépasse la capacité actuelle d'Ultra (15), mais TITAN+ en permet 20 et N9 vise 40.
- Les outils fermés (programmes, groupes, suivi) sont lus, pas joués.
- Application mobile : code et anciennes captures seulement.
- La page « Réglages, Abonnement : Gratuit » vue chez un abonné vient probablement du compte simulé ; non comptée.
