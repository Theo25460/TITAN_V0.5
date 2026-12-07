# M1 — Matrice MREC-01 à 18 (automatisé et humain séparés)

**Aucun test humain, aucun test sur appareil réel ou émulateur Android n'a été conduit dans cette mission.** La colonne « Humain / appareil » est donc « non conduit » partout. Un test automatisé ne remplace ni une validation humaine ni une autorisation de publication. Les tests automatisés tournent sur `dist/` (Chromium, réseau externe coupé, fixtures synthétiques).

Fichiers : `tests/e2e/m1-conversion.e2e.mjs` (M1, 11 tests), `tests/e2e/arrivee-b2.e2e.mjs`, `tests/e2e/onboarding-resume.e2e.mjs`, `tests/e2e/one-entree.e2e.mjs`, `tests/e2e/smoke.e2e.mjs`, `tests/e2e/activation.e2e.mjs`, `tests/e2e/ga4-consent.e2e.mjs`, `tests/e2e/accessibility-axe.e2e.mjs`, `tests/e2e/viewports.e2e.mjs`, `tests/e2e/seo-render.e2e.mjs`, `tests/e2e/csp-browser.e2e.mjs`, Bouclier SEO (`tools/seo-guard.mjs`).

| MREC | Exigence (résumé) | Automatisé : ce qui est vérifié | Humain / appareil | Statut |
|---|---|---|---|---|
| 01 | Visiteur froid comprend en 5 s et voit une action utile | Première vue : H1, 2 actions (« Commencer », « Essayer un exemple »), « Essai sans compte », sans défilement horizontal à 320/390/1440 px (`m1-conversion`, `m1-journeys`, `m1-variants`). **La compréhension n'est pas mesurable par machine** | non conduit (protocole : 5 s d'exposition, R/A/C, 5 à 8 personnes) | **Non validé** |
| 02 | Android neuf : découverte ou alternative honnête, connexion directe | Code lu : découverte fermée par flag, Tour + connexion proposés (`WelcomeScreen.tsx`, tests B2 `mobile/__tests__/discovery.test.tsx`) ; **Android non modifié, non relancé en M1** | non conduit | Non validé |
| 03 | Choisir un sport ou passer, aperçu clairement simulé, autre sport | Changement de sport et de ressenti, étiquette « données fictives », clavier (flèches), focus visible, aucune requête, aucun stockage (`m1-conversion` × 3 largeurs) | non conduit | Automatisé OK |
| 04 | Non-RPG : valeur sportive d'abord, pas de gamification imposée | Couche aventure fermée par défaut (aucune XP visible avant l'interrupteur) | non conduit | Automatisé OK, perception non validée |
| 05 | RPG : lien effort → progression sans faux gain | 18 estimations = miroir `titan_effort_v300`, plafond, mention « un exemple ne rapporte rien » | non conduit | Automatisé OK |
| 06 | Personnaliser puis modifier/réinitialiser sans compte | Cap facultatif B2 (`onboarding-resume`, `arrivee-b2`) ; effacement de la découverte (annuler puis confirmer, nouvelle identité) (`m1-conversion`) | non conduit | Automatisé OK |
| 07 | Continuer après avoir décliné, sans relance intrusive | « Plus tard » B2 retenu ; intention conservée pour « Plus tard » (`m1-conversion` « sport intent ») ; aucune relance ajoutée | non conduit | Automatisé OK |
| 08 | Compte depuis une intention, bon écran, vrai brouillon, aucune donnée fictive convertie | Retour `next` après inscription (5 cas, dont rejets externes) ; QG/Profil → `/aujourdhui` ; l'exemple ne préremplit rien ; import B2 explicite inchangé | non conduit | Automatisé OK (inscription simulée par stub, **pas de vrai Supabase**) |
| 09 | Compte existant, OAuth annulé, e-mail expiré, récupération, réseau coupé, doublons | Couvert par B2 (`smoke`, `activation`, `onboarding-resume`) ; **rien de neuf en M1** | non conduit | Partiel (B2) |
| 10 | Deux comptes, déconnexion, effacement local, RLS | Effacement local de la découverte testé ; RLS inchangée (aucune migration) ; isolation B2 | non conduit | Partiel |
| 11 | Campagne, Google, partage, invitation → destination, fallback Play | `?sport` valide/invalide ; CTA des pages sport (`seo-crawl`, `seo-render`) ; canonique sans paramètres | non conduit (navigateurs intégrés Instagram/TikTok) | Partiel |
| 12 | Première séance réelle après inscription, XP serveur, pas de doublon | Aucun changement du contrat ; idempotence `client_event_id` B2 | non conduit | Inchangé (B2) |
| 13 | Visiteur coach comprend les droits réels | `/pour-les-coachs` non modifiée | non conduit | Hors changement M1 |
| 14 | Refus/retrait du consentement, rien de facultatif collecté | Refus et absence de réponse → aucun événement M1 ; accord → nom seul (`m1-conversion`) ; B2 `ga4-consent` | non conduit | Automatisé OK |
| 15 | Réseau lent, appareil modeste, mouvement réduit, clavier/lecteur d'écran, grande police, rien de superposé | axe (`accessibility-axe`), `viewports`, clavier sur l'exemple ; aucune animation ajoutée | non conduit (lecteur d'écran réel, appareil modeste) | Partiel |
| 16 | Prix, gratuité, avis, témoignages, disponibilité, dark patterns | Revue de microcopy (`M1_MICROCOPY.md`) : aucun chiffre, avis, urgence ; aucune case pré-cochée (J6) ; refus GA4 de même poids | non conduit | Revue documentaire OK |
| 17 | Instrumentation et déduplication sur fixtures, pas de fuite | Une fois par page, nom seul, aucune propriété (`m1-conversion`) ; aucune donnée en URL hors sport public | non conduit | Automatisé OK |
| 18 | Ancien client, flag désactivé, rollback, SEO, données | Aucun flag ni migration ; rollback = revert (`M1_HANDOFF_B3.md`) ; Bouclier SEO PASS ; suite e2e complète (voir rapport) | non conduit | Automatisé OK |
