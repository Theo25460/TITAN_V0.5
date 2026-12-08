# D1 — Carte des flux et de leurs coûts

Coût = requêtes API, octets (egress), temps base, travail sur l'appareil. « Mesuré » renvoie à `raw/` ; « estimé » est nommé.

| Parcours | Déclencheur | Appels (avant → après) | Octets | Temps base | Fréquence réelle |
|---|---|---|---|---|---|
| Web, démarrage à froid connecté | ouverture d'une page | 11–23 → inchangé | catalogue 930 Ko brut (dont `sports` 880 Ko) + lectures du compte (~15 Ko estimé) | `sports` 24,6 ms, flags 4,8 ms, aventure 38,9 ms… | par session (> 10 min d'écart) |
| Web, page suivante | navigation | ~13 (catalogue réutilisé 10 min) → inchangé | compte | idem sans catalogue | par page |
| Web, retour d'onglet | `visibilitychange` → `SIGNED_IN` | 6 → 1 | ~6 Ko estimé → ~0,5 Ko | profil + atelier 29 ms + réconciliation 25 ms + historique + progression + aventure 38,9 ms → aventure seule | plusieurs fois par session |
| Web, synchronisation complète | connexion, retour > 5 min | réconciliation à chaque fois → 1 par contenu et 24 h | charge utile ~3,5 Ko par rapport (ligne mesurée) | 25 ms | par synchronisation |
| Web, envoi d'une séance | validation | RPC d'envoi + progression | faible | — | par séance |
| Web, file d'envoi vide | chaque `SIGNED_IN` | annonce `history-updated` → relecture par 8 écrans → aucune annonce | — | — | par événement d'authentification |
| Service worker | nouvelle version | 220 fichiers, 5,42 Mo non compressés, tous rechargés | Netlify | — | par client et par déploiement |
| Mobile, retour dans l'app | `AppState active` | flags LIVE 1 RPC → 0 (cache 10 min) ; pas : RPC sources | faible | 4,8 ms | plusieurs fois par jour |
| Mobile, `syncNow` | reconnexion / manuel | 2 lectures d'itinéraires → 0 si rien envoyé | listes d'itinéraires | — | par synchronisation |
| Mobile, enregistrement GPS | 1 lot toutes les 2 s | relecture trace complète → révision seule | 544 Mo relus (2 h) → 0,06 Mo ; 544 Mo écrits (inchangé) | appareil | par sortie |
| Mobile, pas | ouverture QG / retour | RPC sources + 7 RPC (une par jour) toutes les 30 min | faible | — | par jour |
| Sessions d'agents, site local non simulé | chaque page anonyme | 4 lectures production (inchangé, consigne) | 880 Ko par `sports` | 24,6 ms | ~500 pages le 07/12 |
| Suite e2e du dépôt | — | 0 (hôtes externes coupés) | — | — | — |
| Sonde `probe-prod` / audit / robots headless | planifié | ~1 496 requêtes/jour → inchangé | idem | idem | toutes les 6 h + quotidien + inconnu (AWS) |
| pg_cron | 10 jobs | ~110 lignes/jour dans `cron.job_run_details` → purge à 30 j (proposée) | — | — | horaire/quotidien |
