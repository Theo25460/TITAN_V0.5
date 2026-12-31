# Fiche App Store — français (langue de référence)

Fiche du build iPhone **avec publicité et abonnements** (`ads=live`, `billing` coché dans « iOS TestFlight »), choix de Théo du 29/12/2026.
Un build sans l'un des deux rendrait cette fiche fausse : ne pas l'envoyer avec elle. Aucune connexion Google, aucune donnée lue dans Santé
(HealthKit). L'iPhone compte les pas, et ils restent sur le téléphone : la fiche n'en fait pas un argument.
Apple demande un lien vers les conditions d'utilisation dès qu'il y a un abonnement : il est à la fin de la description.
Chaque champ est le bloc `text` sous son titre ; `node mobile/docs/store/check-store-limits.mjs` vérifie les limites.

## Nom — `name` (30 caractères max)

```text
TITAN — Ton sport réel
```

## Sous-titre — `subtitle` (30 caractères max)

```text
Une progression qui dure
```

## Texte promotionnel — `promotional_text` (170 caractères max, modifiable sans nouvelle version)

```text
Ton sport réel devient une progression qui dure. Enregistre une séance en moins d'une minute, même sans réseau.
```

## Description — `description` (4000 caractères max)

```text
TITAN transforme ton sport réel en progression. Tu fais du sport, TITAN le comprend et le met en valeur.

• Enregistre une séance en moins d'une minute, même sans réseau : course, vélo, natation, musculation, escalade… 260 sports.
• Comprends ta progression : ta semaine, tes records, ton niveau dans chaque sport, et des réponses à de vraies questions (est-ce que je m'entraîne plus qu'avant ? où va mon temps ?).
• Vis une aventure : tes jours de sport allument les balises de quatre mondes illustrés, avec leurs obstacles et leurs gardiens. Aucun effort n'est inventé : l'aventure avance avec tes vraies séances.
• Fixe tes objectifs, remplis ton planning, importe tes traces GPX.
• Personnalise ton profil avec des objets gagnés grâce à tes séances.
• Défie tes amis, rejoins une équipe ou un club, partage une séance si tu le veux. Tu choisis ce qui est visible.

TITAN s'utilise sans abonnement, avec des publicités, jamais pendant une séance. Les abonnements sont facultatifs : TITAN+ retire les publicités et ajoute des analyses détaillées, Coach et Coach Ultra servent à suivre d'autres sportifs. Aucun ne donne d'expérience ni d'avance dans l'aventure.

Même compte que sur titan-app.fr : tes séances et ta progression te suivent. Tu peux exporter tes données et supprimer ton compte depuis l'application.

Conditions d'utilisation : https://titan-app.fr/legal_cgu
```

## Mots-clés — `keywords` (100 octets max, séparés par des virgules sans espace)

```text
entraînement,course,vélo,musculation,natation,séance,carnet,records,objectifs,aventure,rpg,gpx
```

## Nouveautés — `whats_new`

```text
Première version de TITAN pour iPhone.
```

## URL d'assistance — `support_url`

```text
https://titan-app.fr/service
```

## URL de la politique de confidentialité — `privacy_url`

```text
https://titan-app.fr/legal_privacy
```

## URL marketing — `marketing_url`

```text
https://titan-app.fr/
```
