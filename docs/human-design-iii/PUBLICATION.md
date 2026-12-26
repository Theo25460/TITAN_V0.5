# Mettre la nouvelle interface en ligne : guide du propriétaire

Rien de ce guide n'est fait. Chaque action marquée **ACCORD** attend ton accord écrit, une par une : « oui pour la première » ne vaut pas pour
la deuxième. Le détail technique est dans la mission (`09-master-prompt-implementation.md`, section 11), `docs/DEPLOYMENT.md`,
`docs/seo/SEO_GUARD.md` (§ 8) et `mobile/docs/PUBLIER_PLAY_CONSOLE.md`.

## Ce qui change, et ce qui ne change pas

| Sujet | État |
|---|---|
| Base de données | Rien. La nouvelle interface n'ajoute aucune migration et n'en attend aucune. La PR 188, fusionnée dans la même branche, prépare à part un paquet de droits (`supabase/release-v2-10`) : il n'est **pas appliqué**, il ne conditionne pas cette mise en ligne et il a son propre **ACCORD** |
| Drapeaux de production | Rien. Les écrans fermés aujourd'hui restent fermés, sans trace à l'écran |
| Comptes, séances, XP, crédits, abonnements | Rien. Les calculs et les règles sont les mêmes |
| Prix et offres TITAN+ | Rien |
| Publicité | Mêmes emplacements (décision D8) |
| Adresses du site | Quatre adresses changent : `/reglages` et `/notifications` ouvrent leurs écrans, `/carriere` mène aux Statistiques, `/fonctions` mène à l'Aide. Les pages référencées gardent leur adresse, leur titre et leur description |
| Politique de confidentialité | Une seule chose : le nom d'un bouton, « Gérer la mesure d'audience » (version 21). Les textes sur la publicité Android sont ceux de `main`, du 24/12/2026 |

## Avant tout : les essais que personne n'a encore pu faire

Les essais automatiques utilisent des émulateurs et des simulateurs. **Aucun vrai téléphone n'a servi.** À faire sur un Android d'entrée de
gamme, un Android récent, un petit iPhone et un iPhone récent :

- [ ] Une vraie sortie avec le GPS, écran éteint, au moins trente minutes. Le tracé est complet, la voix parle.
- [ ] Enregistrer une séance sans réseau, retrouver le réseau, vérifier qu'elle part une seule fois.
- [ ] Le clavier : il ne cache ni le champ, ni « Enregistrer ».
- [ ] Le geste et le bouton « Retour » ferment la feuille, puis l'écran.
- [ ] Un rappel arrive à l'heure et ouvre le bon écran.
- [ ] La montre envoie une séance (Garmin, Santé Connect).
- [ ] Texte du téléphone au plus grand : les titres en haut des écrans se lisent. L'aperçu coupe « Mot de passe oublié » et « Musculation en salle ».
- [ ] TalkBack et VoiceOver lisent l'Accueil, Progrès, Aventure, Communauté, la saisie et le résultat.
- [ ] Un achat TITAN+ avec un compte testeur, puis son annulation.
- [ ] Une inscription avec un vrai e-mail, puis « mot de passe oublié ».
- [ ] Un coach et un sportif, avec deux vrais comptes : inviter, accepter, proposer une séance, se quitter.

## Le test des cinq personnes

Cinq sportifs qui ne connaissent pas TITAN, un téléphone, aucune aide. Tu lis la tâche, tu te tais, tu notes « réussi » ou « pas réussi ».

| Tâche à lire | Réussi quand |
|---|---|
| « Note une course que tu as faite hier. » | La séance est enregistrée à la date d'hier |
| « Retrouve ta plus longue sortie. » | La personne montre le bon record |
| « Dis-moi si tu progresses. » | Elle répond avec ce qu'elle lit à l'écran |
| « Prévois une séance jeudi. » | La séance est au Planning, jeudi |
| « Invite quelqu'un. » | Le lien ou le code d'invitation est à l'écran |

Il faut **quatre réussites sur cinq pour chaque tâche**. Demande aussi, après trois secondes devant l'Accueil : « Que peux-tu faire ici ? »
Une tâche ratée deux fois se corrige avant la publication. Pour « plus longue sortie », le compte d'essai doit déjà contenir des séances.

## L'ordre conseillé

| Étape | Action | Accord | Ce que ça change | Revenir en arrière |
|---|---|---|---|---|
| 1 | Réunir `main` dans `design/hd3`, contrôles verts. À refaire si `main` a avancé depuis (`git log origin/design/hd3..origin/main`) | Non | Rien en ligne | Sans objet |
| 2 | Regarder la préversion Netlify, sur téléphone et ordinateur | Non | Rien en ligne | Sans objet |
| 3 | Fusionner `design/hd3` dans `main` | **ACCORD** | Le code de référence. Le site en ligne ne bouge pas | Annuler la fusion par une PR inverse |
| 4 | Suivre les cinq gestes de `docs/DEPLOYMENT.md` : tests verts sur ce commit, son numéro dans `TITAN_APPROVED_RELEASE_SHA`, construction, sonde | **ACCORD** | Le site, pour tout le monde | Netlify › Deploys › la version précédente › « Publish deploy ». Immédiat, aucune donnée à restaurer |
| 5 | Contrôler le vrai site avec un compte de recette | Non, mais consigné | Quelques écritures sur ce compte | Sans objet |
| 6 | Construire l'application Android signée | **ACCORD** | Rien pour les utilisateurs | Ne pas l'envoyer |
| 7 | L'envoyer sur le test interne de Google Play | **ACCORD** | Tes testeurs seulement | Arrêter le test |
| 8 | Changer les images et les textes de la fiche | **ACCORD** | La fiche publique | Remettre les anciennes |
| 9 | Ouvrir à 10 %, puis 50 %, puis 100 % | **ACCORD**, à chaque palier | Les utilisateurs Android, peu à peu | Suspendre le déploiement. Une version installée ne se retire pas : il faut en publier une plus récente |
| 10 | iPhone : TestFlight, puis App Store | **ACCORD** | Rien avant ton adhésion Apple | Retirer la version de la vente |

**Le site d'abord, l'application ensuite.** Les deux parlent au même serveur, qui ne change pas : une ancienne application marche avec le nouveau
site, et l'inverse aussi.

**iPhone** : il faut une adhésion au programme Apple Developer. Au 08/12/2026, aucune trace d'adhésion n'existait dans le projet
(`mobile/docs/C3_TESTFLIGHT_SORTIE_IOS.md`). Sans elle, l'étape 10 ne peut pas commencer.

## Le jour de la mise en ligne du site

- [ ] Choisir une heure calme, et rester disponible ensuite.
- [ ] Noter la version Netlify en ligne : c'est elle qu'on remet en cas de problème.
- [ ] Changer `CACHE_NAME` dans `sw.js`, pour que le site installé se mette à jour.
- [ ] Dans `tools/audit-live.mjs` : ajouter `reglages` et `notifications` à la liste `APP`, et attendre une redirection (301) pour `/carriere` et
      `/fonctions`.
      Ce contrôle lit le site en ligne : ces deux changements ne passent qu'une fois la nouvelle version publiée.
- [ ] Après l'envoi, `/build-info.json` annonce le bon commit et le contrôle du référencement est vert.
- [ ] Avec le compte de recette : connexion, une séance, Progrès, Aventure, abonnement affiché, déconnexion.
- [ ] Sur un téléphone où l'ancien site est installé : la nouvelle version se propose, puis s'ouvre.

**On revient en arrière tout de suite** si l'on ne peut plus se connecter, enregistrer une séance ou envoyer les séances en attente. On n'essaie
pas de réparer en ligne.

## Les quatorze jours suivants

| À regarder | Où | On s'inquiète si |
|---|---|---|
| Erreurs du site et de l'application | Journaux d'erreurs clients, Play Console › Android vitals | Elles dépassent les deux semaines d'avant |
| Séances en attente d'envoi | Messages à l'aide, journaux du serveur | Des personnes disent qu'une séance ne part pas |
| Premières séances | Statistiques internes | La part des nouveaux comptes qui enregistrent une séance baisse |
| Pages référencées | Google Search Console | Des pages disparaissent de l'index |
| Avis | Fiche Google Play | Une même gêne revient trois fois |

## Ce qui reste à décider par toi

- **Parcours, Créer un parcours, Mes points** : dans l'application, ces écrans s'ouvrent sans fond de carte, car aucun fournisseur de cartes n'est
  branché. Tu peux les garder ainsi, les fermer, ou choisir un fournisseur. Choisir un fournisseur peut coûter de l'argent.
- **PR 172, 131, 147, 156, 157, 158 et 160** : elles n'ont pas été touchées (décision D7). Celles qui changent l'ancienne interface ne
  s'appliqueront plus telles quelles.
