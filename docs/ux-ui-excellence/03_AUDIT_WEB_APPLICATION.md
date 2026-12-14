# 03  /  Application web et comptes connectés

## Ce qui a été parcouru

1. Ouvrir un compte fictif via le mécanisme de session persistant du site, avec réponses réseau simulées. Visiter QG, Profil, Semaine, Journal, puis le formulaire course à 360 et 1280 px. [États connectés](captures/W1.jpg).
2. Saisir 5 km et 30 minutes, enregistrer avec soumission indisponible. Le bilan affiche 6:00/km et la confirmation en attente. Retrouver la ligne dans le Journal avec possibilité de renvoi. [Séquence de sauvegarde](captures/W3.jpg). Le résultat sportif est acquis localement, la confirmation reste distincte.
3. Injecter séparément 34 entrées d’essai sur trois sports. Vérifier la densité de la semaine et l’alignement de la liste. Ces données servent à la mise en page. Elles ne valident pas les calculs physiologiques. [Journal et analyses](captures/W2.jpg).
4. Activer uniquement dans le scénario de test la liste Coach. Avec Émilie sélectionnée, filtrer sur Yoga. Les résultats deviennent Amélie et Malo, le détail indique toujours Émilie, course à pied. [Avant et après filtrage](captures/W4.jpg). **W07 est le premier correctif du bureau.** Cette ambiguïté ne constitue pas la preuve d’une fuite de données.
5. Ouvrir la variante Journal via le cache de test et la séance LIVE de badminton via son option locale. Contrôler le passage de la préparation au score. [Parcours mobiles du web](captures/W5.jpg).

## Règles par largeur disponible

| Fenêtre | Navigation | Espace de travail |
|---|---|---|
| 320–767 | Cinq destinations, accès au profil nommé | Une colonne, filtres sur demande. Prévoir un repli sur deux lignes en grande police. |
| 768–1023 | Barre compacte et menu secondaire | Lecture sur 680 px maximum pour le texte. Les graphiques utilisent la largeur restante. |
| 1024–1179 | Rail 184 et marge 28 | Deux zones uniquement pour la semaine et le QG quand les contenus tiennent. |
| Dès 1180 | Rail 208, marge 32, réunion du contenu sur 1200 maximum | Liste et détail si la largeur utile atteint 944 px, gouttière de 24 comprise. Au-dessous, vue dédiée. |

Pour le Journal, la vue sélectionnée reste dans l’URL. Le panneau complémentaire ne capture pas le clavier. Fermer ramène le focus sur la ligne. Les tableaux larges défilent localement avec un libellé et un repère de position. Réserver les dialogues aux décisions courtes, par exemple abandonner un brouillon. Garder le défilement principal du document pour les autres pages.

![Journal sur ordinateur](maquettes/journal.svg)

## Ce que je garderais

La recherche sportive trouve Gravel directement. Les pages Progrès possèdent de vraies destinations. Le profil dispose déjà d’un passeport différencié. La carte d’aventure est pertinente parce qu’elle représente un espace. Le travail de simplification doit viser le volume de titres, les menus en doublon et les outils affichés avant de disposer de données. Le Journal et l’espace Coach justifient un vrai travail en deux colonnes. Un formulaire court n’en a pas systématiquement besoin.

[QG proposé](maquettes/qg-web.svg) · [Choix du sport et aventure actuels](captures/W6.jpg) · Fiches W01–W10, A01–A02 et N01.

---

[Sommaire](README.md) · [Registre des corrections](10_INVENTAIRE_DES_CORRECTIONS.md) · [Planches](captures/README.md) · [Recette](12_CRITERES_DE_VALIDATION.md)
