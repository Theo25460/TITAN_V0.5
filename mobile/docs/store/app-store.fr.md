# Fiche App Store — français (langue de référence)

Source : l'ancienne fiche Google Play (variante `ads=off`, remplacée par `play-store.fr.md` le 26/12/2026), adaptée au lancement iOS **gratuit** :
aucun achat, aucune publicité, aucune connexion Google, aucune donnée Santé (HealthKit). E5 : l'iPhone compte les pas avec son podomètre
(Core Motion, données restant sur le téléphone) ; la fiche n'en fait pas un argument. Un build avec publicité (`EXPO_PUBLIC_TITAN_IOS_ADS=live`)
impose de retirer « sans publicité » des champs avant soumission.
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
Ton sport réel devient une progression qui dure. Enregistre une séance en moins d'une minute, même sans réseau. Gratuit, sans publicité.
```

## Description — `description` (4000 caractères max)

```text
TITAN transforme ton sport réel en progression. Tu fais du sport, TITAN le comprend et le met en valeur.

• Enregistre une séance en moins d'une minute, même sans réseau : course, vélo, natation, musculation, escalade… plus de 260 sports.
• Comprends ta progression : ta semaine, tes records, ton niveau dans chaque sport, et des réponses à de vraies questions (est-ce que je m'entraîne plus qu'avant ? où va mon temps ?).
• Vis une aventure : tes jours de sport allument les balises de quatre mondes illustrés, avec leurs obstacles et leurs gardiens. Aucun effort n'est inventé : l'aventure avance avec tes vraies séances.
• Fixe tes objectifs, remplis ton planning, importe tes traces GPX.
• Personnalise ton personnage avec des cosmétiques gagnés avec tes séances. Rien ne s'achète avec de l'argent.
• Défie tes amis, rejoins une équipe ou un club, partage une séance si tu le veux. Tu choisis ce qui est visible.

Gratuit, sans publicité. Même compte que sur titan-app.fr : tes séances et ta progression te suivent. Tu peux exporter tes données et supprimer ton compte depuis l'application.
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
