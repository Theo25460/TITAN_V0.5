# Santé Connect — ce que l'application déclare (à reporter dans la Play Console)

Statut : code et tests en branche, **non validé sur un téléphone, non déclaré dans la Play Console** (dépendance externe : essai sur un vrai téléphone, formulaire « Santé Connect » et « Sécurité des données » à remplir par le propriétaire).

## Permissions demandées (lecture seule)
- `android.permission.health.READ_STEPS` — pas quotidiens.
- `android.permission.health.READ_EXERCISE` — séances d'exercice (type, début, fin, titre).
Aucune autre : ni fréquence cardiaque, sommeil, poids, calories, position ni tracé. Aucune lecture en arrière-plan (`READ_HEALTH_DATA_IN_BACKGROUND` absente), aucune écriture. Le contrôle du paquet en CI refuse toute autre permission.

## Quand et comment
- Le joueur ouvre Profil → Santé Connect, lit l'explication, puis touche « Autoriser » : Android affiche son propre écran d'accord. TITAN ne lit rien tant que le joueur n'a pas accepté **et** touché un bouton de lecture.
- Fenêtre de lecture : les 7 derniers jours calendaires du téléphone.
- Pas : agrégat quotidien fourni par Santé Connect (qui fusionne les sources qui se recoupent). Enregistrés comme « activité quotidienne » ; ils ne créent ni séance, ni XP, ni crédit.
- Séances : proposées une par une avec une durée corrigeable ; l'import passe par la même fonction serveur que toute séance (plafonds, risque, retenue des récompenses) ; une séance qui recoupe une séance déjà au journal est rapprochée et comptée une seule fois.

## Données et vie privée
- Envoyé au serveur TITAN : par jour le nombre de pas ; par séance l'identifiant stable de l'enregistrement, le sport reconnu, l'heure de début et la durée. Rien d'autre.
- Jamais envoyé aux statistiques ou à la publicité (l'application n'en contient aucune).
- Retrait : « Arrêter la synchronisation » retire l'accord côté serveur et les autorisations côté Android ; « Archiver les séances importées » les retire du journal sans les supprimer. Suppression du compte : tout est effacé avec le compte.
- Texte de politique de confidentialité à compléter avant publication : section « Santé Connect » (`legal_privacy.html`), à relire par une personne humaine.

## Distance des séances (mission R9) : prête, éteinte
Une course importée de Santé Connect arrive aujourd'hui sans sa distance. Le code sait la lire, mais aucun paquet ne la demande : il faut
d'abord les deux textes ci-dessous. Ils sont des propositions, rien n'est publié.

Ce qui est lu : pour une séance de course, marche, vélo, natation… le total de `Distance` entre son début et sa fin, écrit par
l'application qui a enregistré la séance (`dataOriginFilter`). Le téléphone resté dans la poche ne s'ajoute donc pas à la montre. Pas de
tracé, pas d'allure, pas de lecture en arrière-plan. Envoyé : un nombre de kilomètres avec la séance.

**Ordre à suivre**
1. Publier la politique de confidentialité (`legal_privacy.html`, gabarit `tools/build-public-docs.mjs`), ligne « Santé Connect (Android) » :
   remplacer « le type d’exercice, le début et la fin » par « le type d’exercice, le début, la fin et la distance ». L'essai
   « privacy: the limits… » de `tests/coherence-offers.test.mjs` se met à jour dans la même demande.
2. Play Console, Contenu de l'application, Santé Connect : ajouter `READ_DISTANCE`. Justification proposée : « TITAN est un carnet
   d'entraînement. La distance des séances que la personne choisit d'importer est affichée dans son carnet et sert à ses statistiques
   (distance de la semaine, allure, records). Elle est lue avec la séance, seulement à l'écran, jamais en arrière-plan, et n'est ni
   vendue, ni partagée, ni utilisée pour la publicité. »
3. Play Console, Sécurité des données, « Santé et remise en forme » : ajouter la distance aux données collectées. Facultative, liée au
   compte, supprimable, non partagée.
4. Quand Google a accepté : lancer « Android natif » avec `health_distance` coché. Le contrôle du paquet refuse `READ_DISTANCE` sans cela.
5. Essai réel : une course de montre importée, distance comparée à celle de la montre.

La fréquence cardiaque n'est pas dans ce lot : elle attend l'accord du propriétaire.

## Reste à faire (hors de portée de cette session)
1. Essai réel : un téléphone avec Santé Connect et des données (pas, une séance de course).
2. Déclaration Play Console : formulaire des autorisations Santé Connect (justification ci-dessus) et section « Sécurité des données ».
3. Binaire conforme : compilation signée par la CI Android, publication au test fermé sur décision du propriétaire.
