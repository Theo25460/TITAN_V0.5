# Transmission TITAN Android E2 → E4

**Verdict E2 partiel.** Les correctifs et les preuves sont disponibles sur `audit/e2-e4-handoff`. L’arbre de code testé est identifié indépendamment du commit de documentation.

| Repère | Branche ou commit |
|---|---|
| Base E1 finale utilisée pour les tests | `claude/ecstatic-albattani-3drq0m` · `63cb8e4bbf3719f16cb65d3d4d0c2e3a8e5c0dd6` |
| Raccourcis Android d’origine | `audit/e2-android-astra` · `25679766bafffc596f1696905aa83772dec75fd3` |
| Sept propositions intégrées et raccourcis | `536d40913b3ea1c36739fd17133e88e039eb70c6` |
| Candidat de code avec resynchronisation du moteur mobile | `694453e9f2e8c7e9b1ad29162a9a3eb6bff2f91e` |
| Arbre Git du candidat testé, comparé octet pour octet | `f5f9438b20a40b53e7cd42178fdc0f2eb2a6d891` |

Les commits publiés restituent les arbres de la validation locale `bf871ff` puis `2e01d77`. Le manifeste du moteur contient l’empreinte de sa révision source locale `bf871ff`, qui correspond à l’arbre du premier commit publié. `CHANGES.txt` liste les 19 fichiers modifiés.

## Corrections reprises

| Lot | Changement |
|---|---|
| Raccourcis Android | Trois actions du lanceur en FR, EN et DE. Repli anglais. |
| Récupération du compte | Verrou commun au clavier et au bouton. Adresse confirmée identique à l’adresse de la demande. |
| Brouillon et cache du journal | Lecture stricte avant écriture du brouillon, puis mise à jour mémoire après écriture persistante. Écritures du journal sérialisées par compte et cohérence des blocs contrôlée, avec lecture des caches anciens. |
| CSV et dates | Échappement des retours chariot dans le CSV mobile et rejet des dates ISO calendaires impossibles lors des imports. |
| GPS Android | Permission de localisation approximative rétablie au premier plan. La localisation permanente reste exclue. |
| Interstitiels | Fin correcte du cycle d’affichage après une erreur native asynchrone. |
| Achats Play | La vérification de disponibilité de l’achat échoue proprement si le fournisseur répond avec une erreur temporaire de délai ou de débit. |
| Journal et identité GPX | Le détail attend le chargement du journal avant de déclarer une séance absente. La distance d’affichage modifiée ne change plus l’identité du tracé GPX. |
| Moteur partagé | Copie mobile des modules JavaScript resynchronisée, notamment les imports historiques et les clés locales de saisie. |

## Vérifications déjà exécutées

- 190 suites mobiles, 1 655 tests réussis. Exécution UTC et par lots avec arrêt forcé du processus Jest.
- 1 371 tests unitaires Web réussis. Typages Web et mobile, build Web et prébuild Android réussis.
- 54 contrôles applicatifs et de données, 15 contrôles de référence, puis 5 scénarios ciblés de récupération Android et 2 scénarios ciblés du journal et des GPX réussis. Certains groupes se recoupent.
- 8 contrôles ciblés réussis en navigateur. Lors d’une autre passe, 377 sur 379 réussissent. Un échec passe à la relance. Un contrôle d’export du profil après changement de session reste rouge sur E1 seul et sur le candidat intégré.
- AAB compilé deux fois dans le même environnement, avec la même empreinte. Quatre architectures, structure validée avec bundletool 1.18.1 et signature Android de développement vérifiée. Le paquet n’a pas été installé. [Résultats et commandes](TESTS.md) · [Contrôles AAB](AAB.json)

## Reprise par E4

Au départ de la base E4, comparer les 19 fichiers modifiés à E1 et E3, en particulier le formulaire de récupération, le journal, le stockage et le contrôleur publicitaire communs. Vérifier la présence du correctif de raccourcis avant de reprendre le delta. Sur une base E1 exacte, le commit des propositions a deux parents. Pour le rejouer dans un worktree local, sélectionner son premier parent avec `git cherry-pick -m 1 536d40913b3ea1c36739fd17133e88e039eb70c6`, puis appliquer la synchronisation avec `git cherry-pick 694453e9f2e8c7e9b1ad29162a9a3eb6bff2f91e`. Pour reconstruire l’arbre exact de test, extraire directement le commit `694453e9f2e8c7e9b1ad29162a9a3eb6bff2f91e`. La branche de transmission contient aussi les preuves. Les patches de preuve servent de référence et sont déjà appliqués dans le candidat.

Les travaux E1 et E3 restent à rapprocher dans le candidat E4. Identifier les chevauchements avant de rejouer un commit dans l’intégration E4. Aucun changement de référence existante n’est requis pour consulter cette livraison.

## Ce qui reste ouvert

- Le journal hors ligne échoue au scénario synthétique de 10 000 séances avec la limite de 6 Mio. Le passage à 32 Mio a seulement été simulé sur SQLite. Traiter le manque d’espace et la protection des séances et brouillons avant validation.
- Réception et utilisation du courriel demandé depuis Android, GPS écran verrouillé et retour à la bonne séance, installation et mise à jour sur appareil, achats sous licence de test, consentement et affichage publicitaire de test. L’autorisation et l’exécution de la recette restent à coordonner avec le propriétaire.
- Un contrôle Web d’export du profil est à reprendre sur la base E1. Terminaison naturelle de Jest, couverture exhaustive du code, contrôles d’accessibilité et essais sur appareils restent ouverts.
- Les 110 obligations Android et les preuves disponibles figurent dans [le registre de reprise](RESIDUAL_CLOSURE_E2.csv). [Verdict détaillé](FINAL_VERDICT.md) · [Actions sur appareil](OWNER_ACTIONS_E2.md) · [Inventaire de lecture](FILE_REVIEW.csv)

## Publication

La transmission s’effectue par une nouvelle branche et par commits marqués `[skip netlify]` et `[skip ci]`. Les déclencheurs GitHub du dépôt ont été examinés. Le workflow Netlify est manuel, les workflows natifs sur push ciblent d’autres branches, et aucune PR n’est ouverte pour la transmission. Toute nouvelle publication depuis cette branche doit conserver ces protections. Les rapports et jeux synthétiques ont été filtrés avant publication. Les logs bruts, binaires de build et éléments de configuration locale sont restés hors dépôt. Les branches E1, E3 et de production ne sont pas des cibles de cette livraison.
