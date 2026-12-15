# Recette Web du 14 décembre 2026

Les résultats ci-dessous datent du 14. Voir aussi la [passe du 15 décembre](reprise-15/README.md) pour les corrections et les mesures sur trois moteurs.

**Décision à ce stade — conserver la branche pour revue.** Les mesures justifient le changement de direction. Elles ne suffisent pas à établir un niveau de 90/100 ni l’absence de toute régression sur les appareils des utilisateurs.

## Comment lire les preuves

La base de comparaison est main au commit cf2710b1. Les scripts servent deux copies locales avec le même navigateur Chromium, fuseau Europe/Paris et profils synthétiques. Les appels externes des captures sont bloqués ou simulés. Les captures illustrent des fenêtres précises, pas des pages entières recomposées. Les hauteurs proviennent du document réel. Le scénario de consentement utilise les distributions compilées. Le profil fictif et les données de l’outil visuel du dépôt ne proviennent d’aucun utilisateur réel.

- [712 paires de mesures](largeurs.csv) sur 89 routes, ancres ou états à 320, 360, 390, 768, 1 024, 1 280, 1 440 et 1 920 px. Certaines URL mènent à un écran de garde. Les chiffres ne signifient donc ni 89 fonctionnalités indépendantes ni 712 inspections visuelles intégrales.
- [Comparaisons](captures/) des vues représentatives à 390 et 1 440, avec des vérifications complémentaires sur téléphone étroit, tablette et ordinateur. Les captures de filtre Coach utilisent en plus le scénario de recherche de coach-workspace. [Tendances](captures/tendances.jpg) et [accès au bilan](captures/raccourcis.jpg) illustrent les interactions après correction.
- Zéro débordement horizontal du document contre sept au départ. Un h1 par mesure sur la branche. Cela ne détecte pas automatiquement une troncature interne ou une superposition. Vérifications additionnelles à 375 et 412 px du texte allemand et de ses trois tables au clavier. Le titre n’élargit plus la fenêtre.
- À 390 px, le chrono de l’accueil s’étend de y 360 à 420 et l’essai de 458 à 502 hors consentement. À 1 280 × 720, le bouton « Voir l’objectif » du QG testé occupe y 548 à 596. Le QG dépend du contexte de l’utilisateur.
- Les [tests de navigation](parcours.csv) consignent le dernier résultat par intitulé, avec consolidation du test 5 km renommé. Les séries se chevauchent et ont accompagné les différents commits. Ce fichier ne constitue pas un passage unique de toute la suite E2E sur la dernière révision.

### Longueur à 390 px

| Écran | Avant | Après | Interprétation |
|---|---:|---:|---|
| Accueil public | 14 913 | 5 339 | −64 %. 1 788 mots visibles deviennent 487. À 1 440 px, 10 130 deviennent 4 411. |
| QG | 3 380 | 3 215 | L’essentiel du changement est dans la hiérarchie. |
| Journal vide | 1 062 | 844 | Première action avant la recherche. |
| Journal rempli | 3 535 | 3 528 | L’historique reste consultable en entier. |
| Course | 1 830 | 1 637 | Le chrono apparaît à la demande ou à la reprise. |
| Semaine | 12 610 | 9 408 | Encore très long. Accès directs aux rapports, tendances dépliables. |
| Communauté | 4 773 | 4 866 | +93 px pour les accès directs. Le flux reste à raccourcir. |
| Profil / paramètres | 1 988 / 3 816 | 1 872 / 3 700 | Le compte garde toutes ses options. |
| Vue Coach | 5 781 | 5 568 | La priorité a été donnée à la bonne sélection d’athlète. |

## Non-régression et contrôles

- Compilation locale réussie, contrôle de types sport-core réussi, **1 448 tests unitaires réussis**, zéro échec ou test ignoré. Les tests de navigation qui attendaient l’ancien ordre ont été adaptés. Les contrôles ajoutés portent notamment sur la position des actions, le retour arrière, le clavier, la recherche, l’envoi et le filtre Coach.
- Dernières séries ciblées de 102 tests transversaux, 49 de séance et synchronisation, 90 de focus et navigation puis 42 de statistiques et accessibilité, toutes réussies. 48 contrôles supplémentaires couvrent Google et le retour OAuth simulés, le client de paiement Web simulé, le consentement, les sessions, Coach et le profil. Les 9 cas de progression et navigation hebdomadaire ont aussi été relancés isolément. Ne pas additionner ces résultats. Les premiers échecs ont notamment révélé des cibles trop petites, des assertions sur l’ancien parcours, une date de fixture périmée et des erreurs de connexion au serveur local pendant une reconstruction. Contre-tests après correction et sur build stable.
- Axe WCAG 2.0 et 2.1 A/AA sur la sélection du dépôt et sur les principaux états à 390 et 1 440. Aucun signalement bloquant relevé dans les reprises finales. Les contrôles automatiques ne remplacent ni un lecteur d’écran ni le test de commande vocale.
- [Contrôle SEO sur main](seo-avant.md) puis [après](seo-apres.md) sur 207 routes. P0 et P1 à zéro dans les deux cas. **24 puis 32 avertissements P2** par rapport à la référence historique du 26 novembre. Les retouches de titres, la réduction des intertitres de l’accueil et les éditions de contenu sont visibles dans le rapport. Le mode production du vérificateur est appliqué au build local. L’empreinte locale 9c15ed5 du rapport correspond au même arbre Git que [6f5b52e sur GitHub](https://github.com/Theo25460/TITAN_V0.5/commit/6f5b52e64864b7924d6c21c95799f7ef0bbb10d8).
- Sitemap inchangé octet pour octet. [Différence des liens et du JSON-LD](seo.csv) sur onze pages modifiées, destinations distinctes des ancres HTML et objets JSON analysés. Aucune destination retirée sur cet échantillon, objets identiques. Les arguments de la page courte se retrouvent dans l’essai, les détails déroulants, les guides par sport, les fonctionnalités et les offres. Le catalogue HTML expose davantage de destinations. Les deux autorisations de scripts ajoutées au manifeste sont limitées au catalogue et à l’apparition des paysages. Pas de modification des seuils. Les impressions, positions, conversions et effets de la nouvelle rédaction ne peuvent pas être évalués hors ligne.

## Délai avant disponibilité de la première commande

[Mesures brutes](performance.csv) et [protocole exécutable](mesures.mjs). Temps médian en ms entre le départ de navigation et une image où la commande cible a une hauteur, est rendue et activée. Cinq cycles alternés par version et par série à 390 × 844. Retour avec le même cache. HTML sans cache, ressources statiques avec cache. Chromium local sans service worker et sans réseau externe. Il ne s’agit ni d’une mesure INP ni du temps d’une vraie action tactile. Le bruit est important sur les petites durées.

| Écran | Froid main → branche | Retour main → branche | Série |
|---|---:|---:|---|
| Accueil | 68 → 57 | 51 → 34 | differe |
| Connexion | 45 → 46 | 24 → 23 | initial |
| QG | 162 → 155 | 94 → 93 | initial |
| Journal | 213 → 213 | 139 → 142 | initial |
| Course | 128 → 133 | 76 → 77 | initial |
| Semaine | 217 → 222,5 | 111,5 → 109 | bilans5 à bilans8 |
| Aventure | 207 → 183 | 119 → 126 | initial |
| Profil | 200 → 171 | 93 → 99 | texture |

Les séries initiales des écrans non retouchés après mesure sont conservées. Pour le profil, le premier essai dépassait +10 % à froid. Une texture plus légère a ramené les images de 162 784 à 110 362 octets, contre 70 246 sur main. Le pire délai à froid atteint encore 334 ms contre 280. L’accueil passe de 86 106 octets sur main à 219 548 sur la première version puis 57 272 après report des paysages. Le compteur image est lu 260 ms après la disponibilité de la commande et ne couvre pas toute la navigation.

Pour les statistiques, les quatre séries après ajout des raccourcis donnent 102,5 → 114,5 ms au retour. Après calcul à l’ouverture des tendances, quatre nouvelles séries complètes de cinq cycles donnent 111,5 → 109 ms. Les vingt cycles de chaque étape sont regroupés sans exclusion des valeurs hautes. Les médianes retenues restent sous la limite de +10 %. Des essais sur réseau contraint et matériel réel restent nécessaires.

## Reproduction locale

Depuis la racine du dépôt, avec les dépendances installées, Chromium Playwright et une copie de la base dans ../avant. Exécuter les contrôles du build après sa construction. PW_CHROMIUM peut préciser le chemin d’un binaire compatible pour les deux scripts de ce dossier.

```sh
npm run typecheck
npm test
node tools/build-public.mjs
node tools/seo-guard.mjs check --dist dist --context production --fail-on p1
node --test --import ./tests/e2e/_no-consent-banner.mjs --test-concurrency=2 tests/e2e/{progression,week-focus,one-seance-progres,coach-workspace,m1-conversion,accessibility-axe}.e2e.mjs
AXE=1 ALL=1 node docs/refonte-web/parcours.mjs ../avant test-results/avant
AXE=1 ALL=1 node docs/refonte-web/parcours.mjs . test-results/apres
AXE=1 node docs/refonte-web/parcours.mjs dist test-results/apres consent
node docs/refonte-web/mesures.mjs ../avant
```

Le script de capture écrit les alertes, erreurs et mesures sur la sortie standard. Contrôler les lignes ERR, ERROR, AXE et OVERFLOW et la présence de chaque scénario. Pour un parcours précis, ajouter ses identifiants en arguments après le dossier de sortie. FRESH=1 recharge les pages à chaque largeur. Les données de démonstration sont relatives à la date courante.

## Barème de l’audit

Dix axes équipondérés. 0 signifie impraticable, 3 une friction majeure, 5 des arbitrages répétés, 7 une tâche lisible avec limites, 9 une référence interne et 10 une maîtrise dans tous les états contrôlés. Les notes ci-dessous sont une **estimation de conception**, sans panel indépendant.

| Axe | Public avant → après | Connecté avant → après | Preuve et réserve |
|---|---:|---:|---|
| Qualité visuelle | 7 → 9 | 6 → 8 | Accueil et passeport mieux composés. Plusieurs formulaires restent denses. |
| Identité | 8 → 9 | 7 → 9 | Chrono, relief, blasons et mondes intégrés à la progression. |
| Simplicité | 4 → 8 | 4 → 7 | Accueil raccourci et première séance mise en avant. Statistiques et communauté encore longues. |
| Navigation | 6 → 8 | 5 → 8 | Liens sportifs conservés, accès fixes et raccourcis vers les bilans. Plusieurs entrées vers la personnalisation. |
| Cohérence | 6 → 8 | 6 → 8 | Hiérarchie partagée. Les gabarits de certaines pages secondaires restent proches de l’existant. |
| Accessibilité | 6 → 8 | 6 → 8 | Recomposition, noms accessibles et focus. Essais vocaux et zoom réel manquants. |
| Interactions | 6 → 8 | 7 → 8 | Essai, recherche, sélection et reprise testés. Services externes simulés. |
| Adaptation au support | 7 → 9 | 6 → 8 | Huit largeurs sans débordement document. Panneau latéral sur grand écran. Autres moteurs à vérifier. |
| Motivation et rétention | 6 → 7 | 7 → 8 | Exemple de record et confirmation explicite. Aucun effet de rétention mesuré. |
| Finition professionnelle | 6 → 8 | 7 → 7 | Moins de répétitions, états distincts. Restent des vues secondaires et alertes SEO à revoir. |
| **Total** | **62 → 82** | **61 → 79** | **Cible 90 non acquise.** |

## Conditions encore ouvertes

- R01 à R05 couverts en partie par les parcours locaux. Compléter le zoom navigateur à 200 %, la commande vocale, les retours multi-filtres et la reprise sur deux appareils avec comptes de test isolés.
- R06 et R07 relèvent des essais natifs ou terrain hors de ce périmètre. Aucun fichier Android ou iOS changé.
- R08 et R09 restent à confirmer sur environnement de recette avec droits réels et révocation, e-mails, OAuth, facturation et diffusion publicitaire. Aucun achat ni changement de données utilisateurs. Aucun appel de migration ou déploiement.
- R10 reste à compléter sur appareils physiques et autres moteurs. R11 nécessite cinq novices et cinq utilisateurs expérimentés. Une simulation ne permet pas de mesurer leur compréhension ni leur envie de revenir.
- Avant une décision de publication, reprendre les longues pages de comparaison et de suivi, contrôler les autres vues conditionnelles et la parité éditoriale des langues, puis refaire la recette intégrale. Aucune conclusion de conformité exhaustive ni de gain SEO sur ces seules mesures.
