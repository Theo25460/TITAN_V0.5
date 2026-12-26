# TITAN ne marche plus : fiche d'urgence

Une page, à suivre seul. Garde-la aussi sur ton téléphone. **Rien ne presse assez pour effacer quoi que ce soit.**

## 1. Trois questions, dans l'ordre (cinq minutes)

Ouvre une fenêtre privée, en 4G plutôt qu'en Wi-Fi.

1. **Le site s'ouvre-t-il ?** Va sur <https://titan-app.fr>.
   - Non : [état de Netlify](https://www.netlifystatus.com), puis [les versions du site](https://app.netlify.com/projects/titano-app/deploys).
   - Il s'ouvre mais il est cassé depuis la dernière mise en ligne : ligne 3 du tableau.
2. **La connexion marche-t-elle ?** Connecte ton compte d'essai.
   - Non : [état de Supabase](https://status.supabase.com), puis [le projet](https://supabase.com/dashboard/project/oubmftfufwwzwpgvrcag). En pause ?
     Ligne 6. Rouge ailleurs ? Ligne 5.
3. **Une séance s'enregistre-t-elle ?** Ajoute une marche d'une minute, puis supprime-la.
   - « En attente » : le réseau ou Supabase, elle partira seule. « Refusée » : un droit manque, ligne 2.

Tout va bien pour toi mais quelqu'un se plaint : demande l'écran, l'heure et une capture. Puis lance
[la sonde](https://github.com/theo25460/titan_v0.5/actions/workflows/probe-prod.yml) (Run workflow) : elle dit en français ce qui ne va pas.

## 2. Les dix pannes les plus probables

| N° | Panne | Le signe | Le geste | Durée estimée |
|---|---|---|---|---|
| 1 | E-mails de confirmation bloqués | Des inscrits n'arrivent pas à entrer ; la sonde dit « personne ne confirme » | [Resend](https://resend.com/emails) : quota du jour. [Supabase › Rate Limits](https://supabase.com/dashboard/project/oubmftfufwwzwpgvrcag/auth/rate-limits) : limite par heure. En attendant, Google marche | 15 min |
| 2 | Droit ou fonction cassé par une migration | Séances « refusées » | Ne rien effacer. Demander à un agent de rendre le droit ; ensuite chacun touche « Réessayer », rien n'est perdu | 1 h |
| 3 | Mauvaise version du site | Le site est cassé depuis la mise en ligne | [Netlify › Deploys](https://app.netlify.com/projects/titano-app/deploys) › la version de production d'avant › **Publish deploy**. Jamais un aperçu | 5 min |
| 4 | Publication refusée par la garde | Le nouveau site n'arrive pas, l'ancien marche | Lire le message rouge dans Netlify : tests rouges, tests en cours ou mauvais numéro ([les cinq gestes](DEPLOYMENT.md)) | 10 min |
| 5 | Supabase en panne | Plus personne ne se connecte | Attendre. Les séances restent en attente sur les téléphones | selon Supabase |
| 6 | Projet Supabase en pause | La sonde dit « projet en pause » ; un e-mail de Supabase | [Le projet](https://supabase.com/dashboard/project/oubmftfufwwzwpgvrcag) › Restore project | 5 à 30 min |
| 7 | Données effacées par erreur | Des comptes ou des séances manquent | Noter l'heure. Ne plus rien lancer. Restaurer une copie **à part**, puis remettre ce qui manque ([TITAN Shield, § 5](TITAN_SHIELD.md)). Sans copie, c'est impossible | 2 h ou plus |
| 8 | Version Android qui plante | [Play Console](https://play.google.com/console) › Android vitals ; les rapports envoyés ([comment les lire](../mobile/docs/RELEASE.md)) | Suspendre le déploiement progressif, puis publier un correctif avec un numéro plus grand | 1 à 7 jours |
| 9 | Achat Play non crédité | Un acheteur écrit, ou la sonde dit « un achat attend depuis plus de deux heures » | Garder son numéro de commande. La reprise automatique repasse chaque heure ; sinon, demander à un agent de comparer Play et la base. Ne jamais créditer à la main | 30 min |
| 10 | Crédits Netlify épuisés | Le site est coupé, un e-mail de Netlify | [Netlify › Billing](https://app.netlify.com) : changer d'offre. Tous les sites du compte sont coupés | 10 min |

**Deux alertes de la sonde qui laissent du temps** (le détail est dans l'administration, « Est-ce que tout tient ? ») :

- « La base a passé un seuil » : à 50 et 70 %, dit pendant deux jours, choisir la suite. À 85 %, dit tant que ça dure,
  [changer d'offre](https://supabase.com/dashboard/project/oubmftfufwwzwpgvrcag/settings/billing), puis faire noter la nouvelle limite par un
  agent. Pleine, la base refuse les séances ; elles attendent sur les téléphones.
- « Les totaux communs ne sont plus recalculés » : personne ne perd rien, le chiffre est seulement ancien. Demander à un agent de lire la tâche
  `titan_refresh_shared_totals`.

## 3. Avant de demander de l'aide

- **Copie les journaux tout de suite** : sur l'offre gratuite, Supabase ne les garde qu'un jour
  ([Logs](https://supabase.com/dashboard/project/oubmftfufwwzwpgvrcag/logs/explorer)).
- Note quatre choses : l'heure du début, ce que tu vois, ce que tu as fait, la version en ligne (<https://titan-app.fr/build-info.json>).
- Donne-les à un agent avec cette fiche. Il lit, il propose. Rien ne change en production sans ton accord écrit.

## 4. Prévenir

« TITAN a un problème depuis [heure]. Tes séances sont gardées sur ton appareil. Je te réponds dès que c'est réglé. » Pas de date promise, pas de
cause devinée. Il n'existe pas de page d'état publique : réponds aux messages et aux e-mails.

## 5. Exercice, vingt minutes, une fois par trimestre

1. Réponds aux trois questions, chronomètre en main.
2. Trouve dans Netlify la version que tu remettrais, sans appuyer sur « Publish deploy ».
3. Lance la sonde et lis son résultat.
4. Retrouve ta dernière copie de la base et sa clé. Quel jour date-t-elle ?
5. Écris ici la date et ce qui t'a bloqué : jamais fait au 26/12/2026.
