# C2 — Portage iOS & langues FR/EN/DE (V2.1)

Date : 07/12/2026. Branche : `claude/titan-c2-ios-localization-v2gvhn`. Base : C1 `b3b30a6` + B3 final `8366861` (fusion `e6b7e80`).
Exécution : Claude Code, modèle `claude-opus-5-5`, effort « high » (relevé par `get_session`), coordination + 9 agents de
migration par domaine dans la même session. Rien n'a été fusionné dans `main`, publié, migré en production ni ouvert par drapeau.

## 1. Verdict

**PARTIEL — livré et testé automatiquement, non validé sur iPhone ni par un humain.** Le code iOS + FR/EN/DE est intégré au
candidat et passe toutes les suites automatiques. Il manque, hors de portée de cette session : une compilation iOS (Xcode/macOS),
un test sur iPhone, le serveur de recette, la relecture humaine des traductions EN/DE, et l'accord du propriétaire sur la migration
proposée (signalement de guilde) et sur les arbitrages ci-dessous.

| Étape | État |
|---|---|
| Conçu | oui (§3, §4, `docs/i18n/GUIDE.md`) |
| Codé | oui |
| Intégré au candidat (branche C2) | oui |
| Testé automatiquement | oui (§6) |
| Testé sur appareil / par un humain | **non** (pas de Mac, d'iPhone ni de testeur dans cette session) |
| Fusionné dans `main` | **non** |
| Publié (stores, site) | **non** |
| Migrations / drapeaux en production | **aucun** : 1 migration **proposée** (`supabase/proposed/`), non appliquée ; drapeau `guild_report_v1` inexistant/éteint |

## 2. Périmètre de lancement

iPhone, français / anglais (britannique) / allemand. Réservé à après le lancement (non annoncé dans l'app iOS) : HealthKit,
parité GPS arrière-plan des connecteurs santé, publicités, nouvelles offres Coach, extensions sociales. Les modules propres à
Android (Santé Connect, compteur de pas, achats Google Play, Garmin derrière drapeau, enregistrement de fichier par sélecteur
de dossier, notification de service GPS) sont isolés par `Platform.OS` et ne sont ni proposés ni promis sur iOS.

## 3. Langues — architecture

- Catalogues typés `src/i18n/messages/<domaine>.ts` (`defineMessages({ fr, en, de })`) : le compilateur refuse une clé
  manquante, en trop ou de forme différente. 9 domaines, **6 025 clés** (≈ 40 800 mots FR), 0 traduction manquante.
- Noms des 260 sports en EN/DE **indexés par l'identifiant** (`src/i18n/sports.ts`), recherche dans la langue de l'appareil.
- Formats locaux (`src/i18n/localize.ts`) : nombres, durées, distances, dates, heures, pluriels CLDR (Hermes sans
  `Intl.PluralRules`). Le français reste **la sortie exacte du site** (copies `src/core/web` vérifiées par empreinte, intactes).
- Langue : celle du téléphone si TITAN la parle, sinon anglais ; choix manuel Réglages › Langue (`titan.locale.v1`, appareil
  seulement). Repli explicite : clé absente en EN/DE → français, jamais la clé, enregistrée par `missingKeys()`.
- Natif : `CFBundleLocalizations` fr/en/de, `InfoPlist.strings` localisés (nom + texte de la demande de position), régions
  connues Xcode, `locales_config` Android 13.
- Glossaire imposé `src/i18n/glossary.ts` (séance → session / Einheit, QG → HQ / Basis, objectif → goal / Ziel, allure →
  pace / Pace, gardien → guardian / Wächter…), contrôlé par test.
- Contrôle automatique des clés : `npx tsc --noEmit` + `__tests__/i18nCatalog.test.ts` (doublons, préfixes, parité
  placeholders/pluriels, vides, français oublié, typographie française en EN/DE, glossaire, clés utilisées inexistantes, clés
  inutilisées, textes allemands longs → `docs/i18n/de-long-texts.json`, 30 textes signalés) + `npm run i18n:check`.
- Texte français restant dans le code : **69** littéraux (contre 2 449 avant), tous justifiés : références françaises lues
  par les tests, valeurs stockées (noms d'exercices canoniques, systèmes de cotation), libellés français servant de clé de
  correspondance, offres Google Play (Android seulement, affichées traduites). Détail : `docs/i18n/COVERAGE.md`.

### Statut de relecture

**Toutes les traductions EN et DE sont générées (Claude Code) et non relues par un humain** : registre `src/i18n/review.json`
vide ; exports de relecture `docs/i18n/review-en.csv`, `docs/i18n/review-de.csv` (clé ; FR ; traduction ; statut).

### Texte métier Web non localisé (reste en français en EN/DE)

L'action principale du QG et ses repères (`Progress.nextAction` / `insights`) sont reconstruits en EN/DE depuis leur
identifiant (`src/lib/actionText.ts`, test `i18nQgAction`) ; un repère non reconstructible est masqué en EN/DE.
Phrases fabriquées par les modules du site (`src/core/web/*`, interdits de modification) quand aucun identifiant ne permet de
les reconstruire : récits des arcs de campagne des mondes 2–4 et de la piste « feux-côte » (280 textes ; le monde 1 est
entièrement traduit), détails de `progression.js`, `discipline-analysis.js`,
`training-block.js`, `block-scenario.js`, missions et événements `live-*`, erreurs `Gpx.analyse`, `Training.measureIssues`,
libellés de records `Progress.newRecords`, `Ledger.changeText`, textes serveur (raisons de file, noms/avertissements
d'itinéraire, objets de l'Atelier). Les champs de sport hors sports populaires (≈ 185 champs) s'affichent en français. Carte de
partage : la mise en page est calculée sur le français, un texte EN/DE peut être tronqué (« … »).

## 4. Portage iOS (même identité B3, aucune nouvelle DA)

Transverses : clavier `padding` sur iOS (`KEYBOARD_BEHAVIOR`), opacité de pression 0,7, ombres iOS (Toast, Dialog), safe
areas déjà en place, Dynamic Type (tailles RN suivant le réglage système), libellés VoiceOver traduits, rôle `radio` pour les
choix, animations réduites conservées.

| Sujet | Android | iOS (C2) |
|---|---|---|
| Achats TITAN+ / Coach (A1, règle 3.1.1) | Google Play | aucun prix, aucun achat, aucun lien ; Profil « Accès TITAN+ non actif » ; Atelier sans « TITAN+ · bientôt » ; étape « offres » du guide neutre |
| Connexion Google (4.8) | si drapeau | jamais proposée |
| Pas / Santé Connect | capteur + Santé Connect | QG sans carte de pas si aucune donnée réelle ; pas importés affichés avec leur source ; aucune valeur estimée ; textes « l'iPhone ne compte pas encore les pas » |
| Permissions | textes Android | textes iOS (« iOS va te demander… », chemin Réglages › TITAN › …) |
| GPS | notification de service demandée au 1er départ | pas de demande de notification (indicateur bleu iOS) ; « localisation refusée » nomme Réglages › TITAN › Position |
| Partage d'image | « Enregistrer » (sélecteur de dossier) + Partager | Partager seulement (la feuille iOS propose « Enregistrer l'image ») |
| Chat de guilde (1.2) | inchangé | masqué tant que `guild_report_v1` n'est pas allumé (signalement + blocage par message codés, fonction serveur proposée) |
| Offres Coach | inchangé | masquées |
| Onboarding | touche Retour | bouton « Retour » visible à l'étape 1 |
| Blocage d'un joueur | motif « android » | motif « ios » (texte libre côté serveur) |

Boucle gratuite compte → séance → reçu idempotent → journal → progression : **mêmes contrats** qu'Android/Web, aucune logique
dupliquée, aucune migration pour l'UI. Test `__tests__/iosFreeLoop.test.ts` : en iOS, même charge utile en fr/en/de ;
interruption (fermeture / hors ligne / fermeture) → un seul envoi, même `client_event_id`, reçu ; journal provisoire localisé.
Identifiants de sport, unités, horodatages, paliers et drapeaux inchangés (valeurs stockées jamais traduites).

## 5. Web et stores

Pages publiques EN/DE générées par `tools/build-public-i18n.mjs` (hreflang, sélecteur de langue, sitemap, redirections) :

| FR | EN | DE |
|---|---|---|
| `/` | `/en/` | `/de/` |
| `/debuter-titan` | `/en/getting-started` | `/de/erste-schritte` |
| `/service` | `/en/support` | `/de/hilfe` |
| `/supprimer-mon-compte` | `/en/delete-account` | `/de/konto-loeschen` |
| `/legal_privacy` | `/en/privacy` | `/de/datenschutz` |

L'app ouvre la version traduite de ces pages (`localizedWebUrl`), les autres pages restent en français (CGU, mentions, règles
de la communauté : non traduites, à arbitrer). Fiches stores : `docs/store/app-store.{fr,en,de}.md`, `play-store.{en,de}.md`,
limites de caractères contrôlées par `docs/store/check-store-limits.mjs`. Générées, non relues.

## 6. Tests et commandes (résultats exacts, 07/12/2026)

| Commande | Résultat |
|---|---|
| `cd mobile && npx tsc --noEmit` | 0 erreur |
| `cd mobile && npx jest` | **187/187 suites, 1 639/1 639 tests** (dont i18nCatalog, i18nRuntime, iosFreeLoop, i18nQgAction et 9 tests de domaine) |
| `cd mobile && npm run i18n:check` | 0 traduction manquante |
| `pnpm test` (racine) | **1 360/1 360** |
| `pnpm run typecheck && pnpm run build && pnpm run audit && pnpm run release-check` | OK (audit : 0 erreur, 19 avertissements préexistants, aucun sur `/en`, `/de`) |
| `node tools/seo-guard.mjs check --dist dist --context production` | PASS — P0 0 · P1 0 · P2 30, 203 routes |
| e2e Web ciblés : `PW_CHROMIUM=/opt/pw-browsers/chromium node --test --import ./tests/e2e/_no-consent-banner.mjs --test-concurrency=1` smoke, seo-render, csp-browser, play-store-link, viewports, accessibility-axe | **368/368** |
| `npx expo prebuild --platform ios --clean --no-install` puis `node scripts/ios-preflight.mjs --ios-dir ios` | **30/30** (configuration seulement) |
| `npx expo export:embed --platform android|ios --dev false` | OK, bundles 6,15 Mo / 6,15 Mo |
| `node docs/store/check-store-limits.mjs` | OK (5 fichiers, 33 champs) |

Les e2e Web demandent `PW_CHROMIUM=/opt/pw-browsers/chromium` dans ce conteneur (Playwright du dépôt sans son navigateur).

### 6.1 Compléments

- Balayage du texte affiché des 26 écrans de lancement en EN et DE (aperçu Web, recherche de mots et lettres françaises) :
  restes français uniquement dans des textes listés au §3 — notes de comparaison de `progression.js` (Détail de séance) et
  nom d'étape du parcours des pas fourni par le serveur (« Le refuge des cèdres », carte Sentiers du QG, visible sur iOS
  seulement avec des pas importés). Deux restes trouvés par ce balayage ont été corrigés (bouton « Continuer » et libellé de
  record de l'écran de niveau ; action principale du QG).
- Non rejoué : la suite e2e Web complète (≈ 150 fichiers), le serveur de recette (aucun accès), les e2e Android Maestro
  (émulateur absent).

## 7. Captures et écrans par langue

`docs/c2-captures/` (index `index.json`) : 26 écrans du parcours de lancement × FR/EN/DE à 375×667 pt (iPhone SE, ×2) et 8
écrans × 3 langues à 440×956 pt (iPhone 16 Pro Max). **Aperçu Web (react-native-web + données fictives), pas un build iOS** :
les branches `Platform.OS === "ios"` n'y apparaissent pas (couvertes par Jest). Aucune donnée personnelle réelle.

Écrans : Welcome, Login, Signup, Forgot, Onboarding, QG (plein, vide), Record, SessionForm (course, musculation),
SessionResult (record, niveau), SessionDetail, Pending, Journal, Progress, Records, Adventure, World (Aube), Profile,
Settings, Account, Privacy, Notifications, Help, DeleteAccount.

## 8. Anomalies

| Id | Gravité | Anomalie | Statut |
|---|---|---|---|
| C2-P1-1 | P1 | Aucun build iOS ni test iPhone (VoiceOver, Dynamic Type XXL, clavier, GPS écran verrouillé, demande de position localisée) | ouvert → C3 (TestFlight) |
| C2-P1-2 | P1 | Traductions EN/DE non relues par un humain (6 025 clés + 260 sports + pages Web + fiches stores) | ouvert : relecture via `review-*.csv` |
| C2-P1-3 | P1 | Chat de guilde masqué sur iOS tant que la fonction de signalement (migration proposée) n'est pas appliquée | attente accord propriétaire |
| C2-P2-1 | P2 | Texte métier Web non localisé (§3), dont récits des mondes 2–4 | ouvert |
| C2-P2-2 | P2 | Suppression de compte : sur iOS, la phrase « un abonnement Google Play n'est pas résilié » reste (vraie, sans lien d'achat) — à arbitrer pour la revue Apple | arbitrage |
| C2-P2-3 | P2 | Lien « espace coach sur le site » visible sur iOS (pas d'achat dans l'app ; 3.1.3(b) à confirmer) | arbitrage |
| C2-P2-4 | P2 | Textes allemands longs (30 signalés) : risque de troncature sur iPhone SE, à vérifier sur appareil | ouvert |
| C2-P2-5 | P2 | Carte de partage : texte EN/DE pouvant être tronqué (mise en page calculée sur le français) | ouvert |
| C2-P2-6 | P2 | Une suggestion d'exercice choisie affiche le nom français (valeur stockée canonique) | accepté |
| C2-P2-7 | P2 | Carrière : la ligne des pas cite « compteur TITAN ou Santé Connect » (visible seulement avec un historique de pas) | ouvert |
| C2-P2-8 | P2 | CGU, mentions, règles de la communauté seulement en français | arbitrage |
| C2-P2-9 | P2 | Écran de niveau (SessionResult « levelup ») : la page dépasse de 23 px à 375 pt dans les trois langues (aperçu Web ; existe aussi en français, non lié aux langues) | ouvert |
| C2-P2-10 | P2 | Noms d'étapes du parcours des pas et objets de l'Atelier fournis par le serveur en français | ouvert (données serveur) |

Aucun P0 connu.

## 9. Arbitrages (à valider par le propriétaire)

- **A1 achats iOS** : aucune vente ni mention de prix sur iOS ; accès TITAN+ acheté ailleurs reconnu (3.1.3(b)). StoreKit
  reporté.
- **Migration** `supabase/proposed/20261207110100_guild_message_report.sql` : non appliquée ; condition d'ouverture du chat de
  guilde sur iOS.
- **Langue non prise en charge → anglais** (pas le français) ; **unités métriques** en anglais (impérial reporté).
- **Anglais britannique**, **allemand au tutoiement** (« du »).
- Valeurs stockées en français (exercices, cotations) : affichage traduit seulement.

## 10. Coûts, étapes manuelles, limites

- Coûts : aucune dépense externe (aucun service payant, aucune publication). Calcul de la session Claude Code seul.
- Étapes manuelles : relecture EN/DE (`review-*.csv` → `review.json`) ; build iOS + TestFlight (C3) ; test VoiceOver/Dynamic
  Type/GPS sur iPhone ; accord sur la migration de signalement et le drapeau ; arbitrages §9 ; replay sur le serveur de recette.
- Limites : pas de Mac/Xcode, pas d'iPhone, pas d'accès au serveur de recette dans cette session ; les captures sont l'aperçu
  Web ; la prochaine mission (C3 — TestFlight & sortie iOS) n'a pas été exécutée.
