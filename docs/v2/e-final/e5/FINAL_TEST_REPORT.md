# E5 — Rapport de tests final

- Code du candidat : `89efd93` (branche `integration/e5-release-candidate`, PR brouillon #170).
- Les commits postérieurs ne touchent que `docs/` : rapports, manifeste, registre.
- Poste local : Windows 11, Node 24, Edge (Chromium) pour Playwright.
- CI : runners GitHub Linux et macOS.

Une ligne « local » sous Windows ne remplace jamais la CI Linux ; les deux sont donnés.

## CI GitHub (référence)

| Workflow / job | SHA | Résultat | Exécution |
|---|---|---|---|
| Qualité › Tests et build public : `typecheck`, `pnpm test`, build, audit, release-check | `87ffb89` | **PASS**. C'est la première fois en CI depuis le typage cassé d'E4 | run 48388879824 |
| Qualité › Migrations sur réplique vide (Postgres 17.6), deux variantes | `87ffb89` | **PASS** | run 48388879824 |
| Qualité › Bouclier SEO sur la Deploy Preview | `87ffb89` | **PASS** (P0 0) | run 48388879824 |
| Qualité › Parcours navigateur (Playwright) | `87ffb89` | **ANNULÉ à 45 min**. 1 361 parcours réussis, 3 échecs avant la coupure, dont « QG R-16 a », déjà en échec sur #169 | run 48388879824 |
| Qualité › Playwright, après correctifs (plafond 75 min, QG R-16 a) | `89efd93` | **PASS** (suite complète, dans le nouveau plafond) | run 48404128481 |
| Android natif › types et tests unitaires, APK et AAB release, parcours réel sur émulateur | `87ffb89` | **PASS** (3/3) ; le code mobile est identique sur `89efd93`, le run redondant a été annulé | run 48388879473 |
| iOS natif › iPhone arm64 non signé | `87ffb89` | **PASS** : BUILD SUCCEEDED, pod `TitanPedometer` lié, `NSMotionUsageDescription` présent, aucun secret serveur | run 48388879784 |
| iOS natif › Simulateur : compilation, lancement, captures C3 | `87ffb89` | Compilation PASS (18 min), **lancement PASS** (app vivante à 60 s, aucun rapport de plantage), 7 captures FR/EN/DE produites, puis **annulé par le plafond de 75 min** pendant les captures | run 48388879784 |
| iOS natif › Simulateur, plafond 120 min | `89efd93` | Deux fois **sans machine macOS attribuée** par GitHub (0 étape, annulé après 15 min d’attente) ; 3e passage en cours au moment du rapport. La preuve de lancement reste celle de `87ffb89`, sur un code mobile identique | run 48404128714 |
| Sonde production ; Audit du site publié | — | ÉCHEC **par construction** : ils comparent titan-app.fr (ancien site) au candidat. Ce n'est pas un défaut du candidat | runs 48388879278, 48388879300 |

### Build Android signé et compatibilité serveur

| Job | Résultat |
|---|---|
| « Android natif » en `workflow_dispatch` : `signing=upload`, `version_code=1400`, `version_name=2.0.0`, `ads=live`, `billing=true` | **PASS**, run 48406652709 |
| Parcours réel sur émulateur, réplique au **schéma de production** | **PASS** |
| Parcours réel sur émulateur, réplique au **schéma après migrations** | **PASS** : l’app est compatible avec le serveur migré |
| AAB signé pour Play, produit après les deux parcours | **PASS** : `titan-2.0.0-1400-upload.aab` (voir `RELEASE_ARTIFACTS.json`) |

## Production (09/12/2026, accords de Théo)

| Étape | Résultat |
|---|---|
| Sauvegarde `pg_dump` | 2,7 Mo, **restaurée sans erreur** sur une base jetable |
| Contrôle avant migration | Dérive trouvée : la proposition `d1_sports_catalog_version` était déjà appliquée hors registre. Prouvée sur réplique (empreintes identiques) |
| Répétition sur réplique, avec le même registre que la production | 28 + 8 fichiers appliqués sans erreur ; état final identique au banc validé |
| Migrations en production | 28 canoniques + 8 proposées, registre `20261209180000`. **Empreinte finale identique à la répétition.** Aucun drapeau ouvert |
| Site | Envoi direct refusé par le verrou `TITAN_APPROVED_RELEASE_SHA` (attendu : il n’y a pas de commit Git). `main` avancé en avance rapide à `89efd93` et variable réglée. Netlify en production : en ligne en 2 min |
| Bouclier SEO de production, `--expect-commit 89efd93 --scope full` | **PASS** : P0 0, P1 0, 208 routes ; pages clés en 200 ; pas de `noindex` |

## Causes du retard et des annulations (corrigées)

- **Playwright.** Le job avait un plafond de 45 min. La suite, qui prenait 24 min le 18/11, a grossi avec E4. Sur #169, elle avait aussi **échoué à 39 min sur un vrai défaut** : « QG R-16 a », pli des pas non mémorisé si le QG se redessine avant l'événement `toggle`.
  - Défaut corrigé dans `js/app/pas.js` (`bc622c7`).
  - Plafond porté à 75 min (`a3ec891`) ; aucun test retiré.
- **Simulateur iOS.** Captures C3 plus longues que le plafond de 75 min, après un lancement réussi, déjà sur #169. Plafond porté à 120 min (`89efd93`) ; aucune étape retirée.

## Local (Windows)

| Suite | Résultat |
|---|---|
| `tsc` racine (`tsconfig.sport-core.json`) | 0 erreur, après correction de `JournalLog.syncStatus` |
| `pnpm test` (correctif local de chemins Windows) | 1 394 / 1 421. Les 27 échecs sont tous propres à Windows : fins de ligne CRLF de la copie de travail, liens symboliques interdits (`seo-guard-*`, `public-offer`), séparateur `\`. En CI Linux : PASS |
| Jest mobile | 1 813 / 1 819, puis les suites ajustées sont repassées vertes. Le seul échec restant est un chemin Windows (`iosArchitecture`, séparateur) |
| `tsc` mobile | 0 erreur |
| `audit-public` ; `check-release-safety` | 0 erreur, 19 avertissements ; OK (4 315 fichiers et `dist/`) |
| `test-migrations.sh` ; variante `RELEASE_SQL=release-300` | PASS ; PASS (« migrations and tests passed on a clean replica »). Postgres 17.11 jetable, sans production |
| `test-proposed.sh` | **PASS** : 8 migrations proposées appliquées deux fois, 5 tests, puis 165 / 165 tests canoniques |
| Bouclier SEO `--dist dist --context production` | **PASS** : P0 0, P1 0, P2 24, tous antérieurs à E5 |
| `ios:ads:check --live` | PASS |
| `scroll-rails` (nouveau) | PASS ; ÉCHEC sur le CSS d'avant (preuve du défaut) |
| Playwright complet, fichier par fichier, sous Edge | 151 fichiers : 1 067 parcours réussis. 296 échecs concentrés dans 5 fichiers propres à Edge sans interface : `smoke` et `report-recovery-focus` (Edge se ferme à l'export CSV), `play-billing-client` (Edge expose l'API Digital Goods), `social-friends` (délai de clic), `sortie-gps` (dépassement du délai). Tous ces parcours passent en CI Linux (`87ffb89` : 1 361 réussis) |
| Build `dist` ×2 | **Reproductible** : même empreinte d'arbre `ec233ade…`, 394 fichiers |

## Non exécuté, avec l'action exacte

- **iPhone ou Android physiques**, Safari/WebKit, boîtes Outlook et iCloud, bacs à sable Play et Apple, consoles : voir `OWNER_UPLOAD_CHECKLIST.md` § 1 à 3.
- **Archive iOS signée et IPA** : il n'y a ni Mac ni certificats ici. Le workflow « iOS TestFlight » (manuel, confirmation écrite) ou un Mac sont décrits dans la checklist, § 3.
- **AAB signé avec la clé d'envoi Play** : workflow « Android natif » en `workflow_dispatch`, `signing=upload` (checklist § 2).
- **Note visuelle humaine** : NON MESURÉ HUMAIN.
