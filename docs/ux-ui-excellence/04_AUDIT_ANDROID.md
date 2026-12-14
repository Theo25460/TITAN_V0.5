# 04  /  Android

**Le départ de séance est la priorité.** Sur l’aperçu à 360 × 740, la barre commence à y 671, le raccourci GPS à 753. À 412 × 915 il commence à apparaître après les répétitions. La simulation montre que le choix du sport mène bien au formulaire, où un second accès GPS existe.

## Lecture en situation

| Moment | Observation sur le rendu partagé | Décision |
|---|---|---|
| Première visite | L’onboarding autorise une séance avant le réglage complet. Aide et visite ont deux formats voisins. | Conserver ce raccourci. N’appeler les permissions qu’au moment du besoin. M10 |
| Retour au QG | L’offre de compter les pas et Rétro sont devant la semaine dans le jeu renseigné. | Remonter la semaine. Respecter le refus des pas. M01 |
| Avant départ | Le bouton de sélection domine les modes d’enregistrement. | Préparer le GPS d’un sport récent compatible ou saisir à la main. M02 |
| Pendant | Le compteur privilégie deux grandes valeurs. En mode mixte, carte et chiffres repoussent l’écart de parcours. | Garder les chiffres. Réserver une bande d’état stable et faire de Pause la première commande. M05 |
| Après | Les reçus confirmé et retenu distinguent correctement les récompenses. La page affiche ensuite de nombreuses surfaces. | Protéger cette distinction dès le titre. Ne présenter qu’un fait marquant avant les détails. M04 |
| Hors entraînement | Les pas, les records et l’aventure sont des portes d’entrée indépendantes. | Donner au Journal la chronologie et au monde la prochaine étape. M07–M09 |

[Écrans du quotidien](captures/M1.jpg) · [Gravel simulé](captures/G1.jpg) · [Réglages et carte](captures/G2.jpg) · [Résultats](captures/M3.jpg)

## Android uniquement

- [GpsRecordScreen](../../mobile/src/screens/session/GpsRecordScreen.tsx) branche le premier départ côté Android et possède des textes distincts pour permission bloquée et localisation coupée. Présenter le bénéfice au départ, garder une saisie sans GPS et un accès explicite aux réglages si la permission est bloquée. Tester écran verrouillé, perte de réseau, arrêt système et reprise depuis la notification.
- [AdBanner](../../mobile/src/components/AdBanner.tsx) possède **trois** emplacements, QG, Journal et Progrès. Le rendu peut s’annuler avant la demande, après six secondes ou en cas d’erreur. Les scénarios sans remplissage n’indiquent rien du revenu. AN01 vise la stabilité au défilement, pas une hausse de fréquence.
- [La politique des interstitiels](../../mobile/src/ads/policy.ts) distingue découverte, espacement de cinq séances, délai de trente minutes et plafond journalier de deux. Dans le bilan, Terminer lance une décision conditionnelle, avec protection des records. Garder la navigation indépendante de l’annonce et ne jamais cumuler demande de notation et publicité.
- Santé Connect et le compteur local sont deux sources différentes. Vérifier les états indisponible, autorisé sans lecture récente et refusé. Ne jamais afficher « connecté » comme synonyme de « importé ». Pour Play, vérifier la gestion d’un accès offert sans le traiter comme un achat.

## Vérification restante

Aucun émulateur Android ni téléphone connecté. L’aperçu Expo à 360 × 740 et 412 × 915 et la simulation gravel à 360 × 780 ne reproduisent pas Android. Essai prioritaire sur Galaxy S23, puis écran compact avec grande police. Choisir la main gauche puis droite, retour système pendant une feuille, clavier chiffré avec virgule, réduction des animations, TalkBack, sortie en arrière-plan et perte de signal. Critères en M02, M03, M05, M06 et AN01–03.

---

[Sommaire](README.md) · [Registre des corrections](10_INVENTAIRE_DES_CORRECTIONS.md) · [Planches](captures/README.md) · [Recette](12_CRITERES_DE_VALIDATION.md)
