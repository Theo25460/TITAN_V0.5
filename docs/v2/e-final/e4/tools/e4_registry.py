"""E4.1 — mise à jour du registre cumulatif (Python standard). Chaque décision ci-dessous vient de la lecture de l'obligation
(docs/v2/e-final/e2/RESIDUAL_CLOSURE_E2.csv, ANOMALIES.csv) et du code du candidat ; aucune n'est déduite d'une recherche textuelle."""
import csv, json, sys, collections
reg_path, e2_anom, sha = sys.argv[1], sys.argv[2], sys.argv[3]
rows = list(csv.DictReader(open(reg_path, newline="")))
fields = list(rows[0].keys())
by = {r["id"]: r for r in rows}
DEV = "Appareil Android réel (S23 ou modeste) ou émulateur : cette session n'a ni téléphone, ni KVM, ni SDK Android."
HUMAN = "Recette humaine / appareil (propriétaire) : non réalisable par un agent."
OWNER = "Décision écrite du propriétaire (porter sur Android ou accepter et annoncer la limite)."
# 1) Obligations E2 : décisions de E4.1
device = """V150-02 V151-02 V152-02 V153-02 V154-02 V155-02 V161-03 V171-02 V172-02 V177-03 V181-03 A3-32 A3-41 CAP-08 V20-06 V20-07
B1-15 B1-16 B1-17 B1-22 B2-01 B2-23 M1-02 B3-07 B3-08 B3-09 B3-10 C2-15 C2-16 C3-07 D1-04 D1-23 REPO-A3-31 REPO-B2-18 REPO-B3-36 REPO-B3-39
REPO-B3-40 REPO-B3-44 REPO-B3-46 REPO-B3-49 REPO-B3-50 REPO-B3-51 REPO-B3-54 REPO-B3-58 REPO-B3-59 REPO-B3-60 REPO-B3-61 REPO-B3-62 REPO-B3-65
REPO-M1-10 REPO-D1-17 REPO-D1-22 REPO-D1-32 REPO-C2-16 REPO-C3-09 M1-22""".split()
owner_decision = """V162-03 V164-05 V165-09 V172-05 V174-02 V174-03 V175-04 V176-04 V184-06 V185-10 V186-04 V191-07 B1-18 B2-12 REPO-B2-36 REPO-B2-38
REPO-A1-05 E1-12""".split()
resolved = {
  "V20-08": ("DÉJÀ RÉSOLU SUR LE CANDIDAT", "E2 536d409 SessionDetailScreen : chargement / indisponible / introuvable distingués (couverture partielle du journal) ; sonde e2/ux 2/2 rejouée par E4.1.", "536d4091"),
  "V192-03": ("DÉJÀ RÉSOLU SUR LE CANDIDAT", "E2 METRO.md : bundle de production contenant l'appel du retour sur séance (exigence de bundle).", "694453e9"),
  "E1-13": ("CORRIGÉ ET RETESTÉ", "E3 1b77e1d6 (formule neutre, aide, renvoi après 60 s) + fusion E4.1 fe5f28c3 avec AUTH-02/03 d'E2 ; forgotPassword 5/5, sonde E2 auth 5/5.", "fe5f28c3 a952804e"),
  "REPO-B2-13": ("DÉJÀ RÉSOLU SUR LE CANDIDAT", "E3 (fileKm conservé) + E2 core/session.ts : l'empreinte GPX lit fileKm avant distanceKm ; Jest 1 767/1 768 puis 5/5 ciblé.", "76345cca 536d4091"),
}
partial_code = {
  "REPO-B3-66": "Partie code corrigée par E4.1 eab68891 (DATA-03 : plafond 32 Mio, libération du cache récupérable) ; reste l'essai sur téléphone presque plein.",
  "B2-04": "Pas de code E4.1 : le service de premier plan est natif ; correction et preuve sur appareil (R-19). Transmis à une reprise Opus avec appareil.",
  "REPO-B2-03": "Même défaut que B2-04 (R-19).",
  "D1-06": "Écriture par segments : changement du format stocké du GPS, exige profilage et recette appareil (REPO-D1-09).",
  "REPO-D1-09": "Voir D1-06.",
}
realisable_open = {
  "V154-08": "Délai Jest « Marées first » : 3 195 ms en suite complète (E2), sous le seuil de 5 s ; à rejouer machine chargée.",
  "V155-07": "Jest se termine encore avec --forceExit (handle ouvert, expo-notifications signalé) : diagnostic à faire.",
  "V162-06": "Badge « À vérifier » dans la liste du journal Android : petit correctif réalisable, non fait faute de temps E4.1.",
  "V165-06": "Libellé « Autorisation expirée » : correctif de texte réalisable.",
  "V165-11": "Information Santé Connect > 30 jours : texte réalisable.",
  "V172-04": "Fusion automatique par occurrence d'une décision de semaine sur conflit : réalisable (module partagé), non fait.",
  "B2-05": "Cap facultatif après première séance sur Android : réalisable.", "REPO-B2-04": "Voir B2-05.",
  "B2-06": "État hors ligne « indisponible » (sync-state.js partagé) : réalisable.",
  "B2-19": "GPS Android : emplacement d'état vide 32 dp et avertissement de permission : réalisable (vérif. visuelle sur appareil).", "REPO-B2-11": "Voir B2-19.",
  "B2-20": "Import de parcours : contrôle du format (RoutesScreen) restant ; empreinte et distance déjà alignées.", "REPO-B2-12": "Voir B2-20.",
  "B2-22": "Message de format GPX identique au Web : réalisable.", "REPO-B2-17": "Voir B2-22.",
  "D1-30": "Pas : garde de 30 min et RPC groupées : réalisable côté code.", "REPO-D1-11": "Voir D1-30.",
  "D1-31": "Analyse GPS incrémentale : exige profilage appareil d'abord.", "REPO-D1-13": "Voir D1-31.",
  "REPO-A3-19": "Mise à jour Expo / npm audit mobile : chantier de dépendances à risque, à planifier.",
  "REPO-B1-18": "Mes parcours, planificateur, lieux depuis l'onglet Séance : à vérifier dans le code.",
  "REPO-B1-19": "EventsTeaser en double et trois entrées Atelier : réalisable.",
  "REPO-B1-20": "« TITAN+ · bientôt » sans issue : réalisable.",
  "REPO-B2-21": "État Android de SIM-06/07/12/15 à établir : lecture de code.",
  "REPO-B2-27": "coachCycles sous charge parallèle : à rejouer.", "REPO-B2-30": "navigationMotion avec screens.nav_b1 : test à ajouter.",
  "REPO-C3-20": "Appel des RPC de signalement club / coach avant ouverture des drapeaux : réalisable.",
}
done_ids = set()
def upd(i, state, evidence, fix="", reason="", action="", linked=""):
    r = by.get(i)
    if r is None: return
    r["state"] = state; r["reconciled_by"] = "E4.1"
    r["evidence"] = (evidence + (" | " + r["evidence"] if r["evidence"] else ""))[:1500]
    if fix: r["fix_sha"] = fix
    if reason: r["blocking_reason"] = reason
    if action: r["action"] = action
    if linked: r["linked_ids"] = " ".join(x for x in (r.get("linked_ids", "") + " " + linked).split() if x)
    done_ids.add(i)
for i in device: upd(i, "BLOCAGE EXTERNE RÉEL", "E4.1 : exigence d'appareil, d'émulateur ou d'humain relue ; aucun test de substitution.", reason=DEV)
for i in owner_decision: upd(i, "BLOCAGE EXTERNE RÉEL", "E4.1 : parité Android ou limite à accepter ; ce n'est pas une correction de défaut.", reason=OWNER)
for i, (s, e, f) in resolved.items(): upd(i, s, "E4.1 : " + e, fix=f)
for i, e in partial_code.items(): upd(i, "EN COURS", "E4.1 : " + e, fix="eab68891" if i == "REPO-B3-66" else "", action="Reprise Opus (code) puis recette appareil")
for i, e in realisable_open.items(): upd(i, "EN COURS", "E4.1 : " + e, action="Reprise Opus E4.1-bis (checkpoint docs/v2/e-final/e4/CHECKPOINT.md)")
e2_ids = [r["id"] for r in rows if r["owner_mission"] == "E2"]
missing = [i for i in e2_ids if i not in done_ids]
# 2) Anomalies E2 (ANOMALIES.csv) et constats E4.1 ajoutés au registre
def add(i, tab, ref, plat, sev, obligation, state, evidence, fix="", reason="", linked=""):
    if i in by: return
    r = {k: "" for k in fields}
    r.update(id=i, source_tab=tab, source_ref=ref, platform=plat, severity=sev, type="anomalie", obligation=obligation, owner_mission="E4",
             state=state, evidence=evidence, fix_sha=fix, blocking_reason=reason, reconciled_by="E4.1", linked_ids=linked)
    rows.append(r); by[i] = r
T2 = "E2 — Audit final Android (t.jnndivd8nz1)"
A = "docs/v2/e-final/e2/ANOMALIES.csv"
add("E2A-AUTH-01", T2, A, "tous", "P1", "Les e-mails « Mot de passe oublié » arrivent (Gmail, Outlook/Hotmail, iCloud) et le lien fonctionne de bout en bout.", "BLOCAGE EXTERNE RÉEL", "Gmail prouvé par E1 ; Outlook, iCloud et application des nouveaux modèles non prouvés.", reason="Boîtes contrôlées et application des modèles Supabase par le propriétaire (EMAIL_AUTH_FINAL.md).")
add("E2A-AUTH-02", T2, A, "android ios", "P2", "Clavier + bouton : une seule demande.", "CORRIGÉ ET RETESTÉ", "Conservé par la fusion E4.1 ; sonde E2 auth 5/5 et forgotPassword 5/5.", fix="536d4091 fe5f28c3")
add("E2A-AUTH-03", T2, A, "android ios", "P2", "La confirmation montre l'adresse réellement demandée.", "CORRIGÉ ET RETESTÉ", "Idem ; le renvoi E3 réutilise cette adresse.", fix="536d4091 fe5f28c3 a952804e")
add("E2A-AUTH-04", T2, A, "tous", "P2", "Aucun texte n'affirme « Lien envoyé ».", "CORRIGÉ ET RETESTÉ", "E3 1b77e1d6 ; forgotPassword : queryByText('Lien envoyé') nul.", fix="1b77e1d6")
add("E2A-AUTH-05", T2, A, "android ios", "P1", "Le délai serveur d'une minute n'est pas présenté comme une erreur de quota.", "CORRIGÉ ET RETESTÉ", "E3 : renvoi bloqué 60 s avec compte à rebours ; test « resend only once the server's minute has passed ».", fix="1b77e1d6")
add("E2A-AUTH-06", T2, A, "mobile", "P2", "Une recette isolée utilise le domaine de l'API de recette.", "BLOCAGE EXTERNE RÉEL", "Il n'existe pas de serveur de recette (CLAUDE.md) : la séparation exige un projet Supabase de recette.", reason="Création d'un projet de recette : décision et coût propriétaire.")
for i, sev, ob, fix in [("DATA-01", "P1", "Brouillon GPS illisible : jamais remplacé silencieusement.", "536d4091"), ("DATA-02", "P1", "Copie du journal jamais mélangée après interruption.", "536d4091"),
                         ("DATA-05", "P2", "Retour chariot échappé dans le CSV mobile.", "536d4091"), ("DATA-06", "P2", "Date ISO impossible refusée à l'import.", "536d4091 694453e9")]:
    add("E2A-" + i, T2, A, "mobile", sev, ob, "CORRIGÉ ET RETESTÉ", "Correctif E2 conservé ; Jest mobile complet rejoué sur le candidat (1 767/1 768 puis l'échec unique corrigé).", fix=fix)
add("E2A-DATA-03", T2, A, "android", "P1", "Un journal de 10 000 séances tient hors ligne et ne prive pas brouillons et file d'attente de place.", "CORRIGÉ ET RETESTÉ",
    "E4.1 : plugin AsyncStorage_db_size_in_MB=32 + libération du cache récupérable sur disque plein ; storageQuota 4/4, 2/4 sans le correctif. Recette téléphone restante (REPO-B3-66).", fix="eab68891", linked="REPO-B3-66")
add("E2A-DATA-04", T2, A, "mobile", "P2", "L'export CSV signale une copie partielle du journal.", "EN COURS", "Réalisable (useLogs().coverage) ; non fait en E4.1.")
add("E2A-R-27", T2, A, "mobile", "P2", "Empreinte GPX stable après correction ; import de parcours borné.", "EN COURS", "Empreinte : corrigée (536d4091). Lecture de fichiers jusqu'à 1 Mo dans RoutesScreen : à borner (voir B2-20).", fix="536d4091")
add("E2A-UX-02", T2, A, "mobile", "P2", "Fiche « introuvable » distinguée d'un chargement.", "CORRIGÉ ET RETESTÉ", "Voir V20-08.", fix="536d4091")
for i, ob in [("R-20", "Cap facultatif après la première confirmation (Web vs Android)."), ("R-21", "Vocabulaire hors ligne."), ("R-26", "Affichage GPS Carte/Mixte en ligne."),
              ("R-29", "Formats annoncés GPX/FIT/TCX alignés sur le Web."), ("R-30", "Puces de filtre du journal sans texte coupé.")]:
    add("E2A-" + i, T2, "docs/v2/e-final/e2/ux/FINDINGS.md", "android", "P2" if i != "R-29" else "P3", ob, "EN COURS", "Réalisable ou à mesurer ; non traité en E4.1.")
add("E2A-GPS-01", T2, A, "android", "P1", "Permission de localisation approximative au premier plan rétablie.", "CORRIGÉ ET RETESTÉ", "app.config.ts du candidat ; essai appareil restant (B3-09).", fix="536d4091")
add("E2A-R-19", T2, A, "android", "P2", "La notification GPS rouvre la bonne séance.", "EN COURS", "Code natif + appareil (B2-04).")
add("E2A-COM-01", T2, A, "android", "P1", "Disponibilité d'achat Play : échec propre sur délai ou débit du fournisseur.", "CORRIGÉ ET RETESTÉ", "tests/play-billing.test.mjs dans pnpm test 1 411/1 411.", fix="536d4091")
add("E2A-COM-02", T2, A, "android", "P2", "Interstitiel : fin de cycle après erreur native.", "CORRIGÉ ET RETESTÉ", "adsInterstitial.test.ts dans Jest complet.", fix="536d4091")
add("E2A-SHORTCUTS", T2, A, "android", "P2", "Raccourcis du lanceur traduits.", "CORRIGÉ ET RETESTÉ", "appShortcuts.test.ts ; rendu lanceur sur appareil restant.", fix="25679766")
T4 = "E4.1 — Opus | Intégration & clôture technique (t.w6843a660adu)"
add("E4-01", T4, "docs/v2/e-final/e4/FINAL_TEST_REPORT.md", "infra", "P2", "Le banc SQL local tourne en UTC comme Supabase.", "CORRIGÉ ET RETESTÉ",
    "Trouvé indépendamment d'E3-09 (300_adventure_quests en échec avec TZ=Europe/Paris) ; test:db rc=0, 163 tests SQL.", fix="8bb09356 fe5f28c3", linked="E3-09")
add("E4-02", T4, "supabase/proposed/tests/e3_content_moderation.sql", "serveur", "P2", "Le test de modération vérifie réellement qu'un signalement classé ne change rien.", "CORRIGÉ ET RETESTÉ",
    "Assertion « … or true » remplacée ; mutant rc=1, test-proposed rc=0.", fix="20a96295")
add("E4-03", T4, "mobile/__tests__/forgotPassword.test.tsx", "mobile", "P2", "Tests E2 et E3 du « mot de passe oublié » cohérents après fusion.", "CORRIGÉ ET RETESTÉ", "5/5 + sonde E2 5/5.", fix="a952804e")
add("E4-04", T4, "mobile/src/data/drafts.ts:29,54", "mobile", "P3", "Un brouillon illisible sur le disque ne bloque pas indéfiniment la sauvegarde des brouillons du compte (lecture stricte E2 sans issue pour l'utilisateur).", "EN COURS",
    "Revue E4.1 du correctif E2 DATA-01 : readJSONStrict rejette tant que la clé reste illisible ; loadDrafts().catch ignore, saveDraft rejette. Protection voulue contre l'écrasement d'une mesure, mais aucune issue (mise de côté de la copie illisible puis reprise) n'existe. Non reproduit sur appareil.")
add("E4-05", T4, "tests/e2e/moment-context-focus.e2e.mjs:132", "web", "P3", "« recap focus » : un second événement ne relance pas la lecture du récapitulatif (compteur attendu 1).", "EN COURS",
    "Intermittent : échec dans les 2 passages complets (a952804e, e9082211 : 2 !== 1) et 1 fois sur 8 en isolé. Cause non établie (double relecture réelle ou course du test).")
add("E4-06", T4, "js/app/semaine.js:435", "web", "P2", "Après un changement de mois ou d'année, le focus reste sur le nouveau titre même si la page se redessine.", "CORRIGÉ ET RETESTÉ",
    "Défaut préexistant (échec aussi sur E1 63cb8e4, 2 fois sur 3). Test qui force le nouveau rendu : rouge avant, vert après ; month-report 4/4 trois fois.", fix="e9082211")
add("E4-07", T4, "tests/e2e/coach-followup.e2e.mjs:185", "web", "P3", "Le test « proposer à nouveau » ne dépend plus de la date du jour.", "CORRIGÉ ET RETESTÉ",
    "Date de la fixture + 2 j hors fenêtre (aujourd'hui − 7 j) le 09/12/2026, échec aussi sur E1. Aujourd'hui + 2 j ; assertions inchangées ; 6/6.", fix="e9082211")
add("E4-08", T4, "tests/e2e/accessibilite-b2.e2e.mjs:92", "web", "P3", "Contraste de la pastille de profil et des plaques de monde : test stable.", "EN COURS",
    "Intermittent : vert au passage complet a952804e, rouge à e9082211 (0 !== 2), puis 1 échec sur 2 en isolé. Cause non établie (moment de lecture des styles calculés).")
add("E4-09", T4, "tests/e2e/week-review.e2e.mjs:62", "web", "P3", "« Deux semaines consécutives » (bilan, essai de mercredi, programme) : test stable.", "EN COURS",
    "Intermittent : vert à a952804e, rouge à e9082211 (valeur vide), vert 2 fois sur 2 en isolé. Cause non établie.")
for i in ("E3-26", "C2-08", "REPO-C2-03"):
    upd(i, "CORRIGÉ ET RETESTÉ", "E4.1 d114b6ec : récit live (802 phrases de live-voies.js) en EN et DE par substitution en place sur mobile, noms des Voies alignés sur E3 ; liveStoryI18n 3/3 (1 échec sans le correctif), Jest 1 771/1 771. Relecture humaine EN/DE restante (action propriétaire, déjà au registre). Phrases propres au moteur : E4-10.", fix="3afad004 d114b6ec")
add("E4-10", T4, "js/core/live-engine.js:232,410,890-912", "mobile", "P2", "Les phrases composées par le moteur live (récapitulatif, seuils, étapes) s'affichent dans la langue de l'app.", "EN COURS",
    "Hors périmètre d'E3-26 (textes du module live-voies) : le récapitulatif de fin de séance et les messages de seuil restent en français en EN/DE. Réalisable par des clés live.engine.* et un test de couverture.")
# 3) Reprise E4.1 (après 455c7be9)
upd("E4-10", "CORRIGÉ ET RETESTÉ", "E4.1 2041834 : phrases du moteur live (récapitulatif, seuils, étapes, rappels de série) passées par engineSentence (32 règles, clés live.engine.*) ; liveEngineText + tests live, Jest complet vert.", fix="2041834")
for i in ("E2A-R-27", "E2A-R-29", "REPO-B2-12", "REPO-B2-17", "B2-20", "B2-22"):
    upd(i, "CORRIGÉ ET RETESTÉ", "E4.1 0e97d3f : lib/gpxFile.ts partagé (saisie et bibliothèque) ; RoutesScreen refuse .fit/.tcx/.xml avant lecture ; message mot pour mot celui du site (FR/EN/DE) ; routeLibrary +4 (3 échecs sans le contrôle), gpxImportB2 ; 39/39, tsc et i18n:check OK. Empreinte et distance déjà alignées (B2).", fix="0e97d3f")
upd("REPO-B1-20", "CORRIGÉ ET RETESTÉ", "E4.1 b1651e6 : la pièce TITAN+ de l'Atelier affiche « Inclus avec TITAN+ » et mène à l'offre (atelier-see-plus) là où l'achat est proposé ; sur iOS sans facturation, rien n'est promis. atelierScreen.test.", fix="b1651e6")
upd("REPO-B1-19", "BLOCAGE EXTERNE RÉEL", "E4.1 14cd916 : QG corrigé (encart OU ligne d'accès, jamais les deux ; events.test +1). Profil : les trois accès à l'Atelier (compteur de crédits, « Mon atelier », « Personnaliser ») sont gardés, trois contextes différents ; les retirer est un choix de produit.", fix="14cd916", reason="Décision écrite du propriétaire pour la partie Profil (garder ou retirer des accès Atelier).")
upd("E2A-DATA-04", "CORRIGÉ ET RETESTÉ", "E4.1 e5393d9 : quand useLogs().coverage.complete est faux, la ligne d'export le dit et l'export demande confirmation (Attendre / Exporter la copie partielle) ; accountExportPartial 3/3 (2 échecs sans le correctif).", fix="e5393d9")
upd("E4-04", "CORRIGÉ ET RETESTÉ", "E4.1 8bcd409 : readJSONOrSetAside — une valeur JSON illisible est déplacée telle quelle sous draft.unreadable puis le compte peut de nouveau enregistrer ; une lecture interrompue bloque toujours (DATA-01). draftUnreadable 2/2 (1 échec sans le correctif), draftIsolation 10/10.", fix="8bcd409")
# 4) Reprise E4.1, suite (après ed715b25)
upd("V162-06", "CORRIGÉ ET RETESTÉ", "E4.1 6dca6d77 + 35dd1dac : la liste du journal Android affiche « À vérifier », « Séparée » ou « N sources » (même règle que js/app/matches.js badge(), un seul appel titan_session_matches_v1 pour la liste, rafraîchi par une décision prise sur la fiche) ; journalMatchBadge 2/2 (1 échec sans le branchement), suites journal 69/69.", fix="6dca6d77 35dd1dac")
for i in ("V165-06", "V165-11"):
    upd(i, "DÉJÀ RÉSOLU SUR LE CANDIDAT", "E4.1 : relu dans le module partagé source-center.js (identique site/Android) : l'état « Autorisation expirée » nomme les deux causes (retrait dans Santé Connect ou remise à zéro après une longue inactivité, l.258-262) ; la borne de reprise suit granted_at du consentement TITAN (replayWindow) ; l'état « À reprendre » annonce « Avant le …, Santé Connect ne peut plus rien donner » (l.287-290). Testé : sourceCenter.test.tsx (états expired et gap, texte à l'écran). En EN/DE ces textes restaient en français : E4-11.")
add("E4-11", T4, "mobile/src/screens/settings/SourcesScreen.tsx:144", "mobile", "P2", "Le centre des sources Android s'affiche en anglais et en allemand (états, diagnostics, champs, exclusions, actions, texte de retrait).", "CORRIGÉ ET RETESTÉ",
    "Trouvé en E4.1 en relisant V165-06 : les textes du module partagé (français) étaient affichés tels quels en EN/DE. i18n/sourceCenterText.ts : textes fixes par leur formulation française, 14 phrases à date ou compte par une règle, dates réécrites dans la langue de l'app ; français inchangé. sourceCenterI18n 5/5 (couverture de chaque texte du module, 31 états sans français en EN et DE), écran en anglais (échoue sans le branchement).", fix="a2e7ad8e", linked="V165-06 V165-11")
upd("V172-04", "CORRIGÉ ET RETESTÉ", "E4.1 c66c94ad : une écriture du planning refusée par PROFILE_VERSION_CONFLICT relit le profil, fusionne avec week-plan.js merge() (décision la plus récente par occurrence) et renvoie une fois ; la copie de l'écriture refusée est retirée ; message « les deux sont gardés » FR/EN/DE. weekDecisionConflict 4/4 (hook : échec sans la fusion), 20 suites planning/préférences 227/227.", fix="c66c94ad")
for i in ("B2-06", "REPO-B2-05", "E2A-R-21"):
    upd(i, "CORRIGÉ ET RETESTÉ", "E4.1 f0adf205 : une séance illisible hors ligne est « Séance impossible à vérifier hors ligne » comme sur le site (js/app/journal.js:206), « indisponible pour l'instant » en ligne ; FR/EN/DE. Le moteur partagé sync-state.js n'a pas d'état « indisponible » (le mot appartient à l'écran du journal) : non modifié. b2SessionDetail +1, 45/45.", fix="f0adf205")
upd("E2A-R-30", "CORRIGÉ ET RETESTÉ", "E4.1 785caaf7 : Chip wrap — les filtres appliqués du journal et « Tout effacer » reviennent à la ligne au lieu d'être coupés ; journalFilters +1 en allemand (échoue sans wrap). Rendu à 200 % sur appareil : recette propriétaire (OWNER_CHECKLIST).", fix="785caaf7")
for i in ("D1-30", "REPO-D1-11"):
    upd(i, "BLOCAGE EXTERNE RÉEL", "E4.1 609b79d4 (partie client faite) : une actualisation automatique dans la garde de 30 min n'appelle plus titan_sources_v1 ; « connecté » reste juste (permission du téléphone lue à l'instant + consentement confirmé par la dernière synchro) ; stepsAccount +1 (échoue sans la garde). Reste : regrouper les 7 RPC journalières, qui exige une nouvelle fonction serveur (migration).", fix="609b79d4", reason="Migration serveur à autoriser par écrit (fonction groupée d'import des pas) ; aucune migration appliquée par E4.1.")
for i in ("B2-19", "REPO-B2-11", "E2A-R-26"):
    upd(i, "BLOCAGE EXTERNE RÉEL", "E4.1 : relu (GpsRecordScreen.tsx:463-475, 549). La rangée d'état de hauteur fixe est le choix B1 § 6.1 (P1-5) qui garde les chiffres immobiles quand le réseau ou le signal change ; la retirer en Carte/Mixte ferait bouger les chiffres à la première coupure. L'avertissement de permission au-dessus des mesures est une alerte voulue. Toute modification exige la mesure sur petit Android à 100 % et 200 % (recommandation E2 R-26).", reason=DEV)
upd("REPO-B1-18", "DÉJÀ RÉSOLU SUR LE CANDIDAT", "E4.1 : l'onglet Séance (RecordScreen.tsx:183, « record-routes ») ouvre Mes parcours, qui mène au planificateur et aux lieux (RoutesScreen.tsx:356-357) ; recordB2.test et routeLibrary.test. Ajouté par 3981afed (B2).", fix="3981afed")
upd("REPO-B2-30", "CORRIGÉ ET RETESTÉ", "E4.1 1f31838b : navigationMotion couvre aussi screens.nav_b1 ouvert (onglets et pile suivent le mouvement réduit) ; 2/2.", fix="1f31838b")
upd("REPO-C3-20", "DÉJÀ RÉSOLU SUR LE CANDIDAT", "E4.1 : clubs — « Signaler » appelle titan_club_report_v1 sur la carte du club et chaque annonce (PlayerSafety.tsx ClubReportButton, b2ff26b3, E3-12). Messages coach — l'app mobile n'affiche pas le fil des messages coach (aucun appel à titan_coach_messages_v1) : rien à signaler sur mobile. Sur le site, le signalement d'un message coach échouait toujours : E4-12.", fix="b2ff26b3", linked="E4-12 E3-12")
add("E4-12", T4, "js/app/coach-tools.js:103", "web", "P1", "« Signaler » un message du suivi coach aboutit sur le site.", "CORRIGÉ ET RETESTÉ",
    "Trouvé en E4.1 en relisant REPO-C3-20 : le site envoyait le motif « Signalé depuis le suivi » alors que titan_coach_message_report_v1 n'accepte que spam | harassment | inappropriate | other (20261121100000) : chaque signalement répondait BAD_REASON. Le site envoie « other ». Test navigateur avec la même règle côté serveur simulé : rouge avant, coach-tools 4/4 après ; pnpm test 1 411/1 411.", fix="3a00fa97", linked="REPO-C3-20")
upd("E4-05", "CORRIGÉ ET RETESTÉ", "E4.1 cf2a5af0 : cause établie — le moteur d'aventure rafraîchit aussi, sans forcer, 150 ms après chaque mise à jour de l'historique (renaissance-engine.js schedule()) et le test comptait ces appels ; reproduit (2 !== 1) avec l'ancien compteur et 400 ms d'attente. Le test ne compte que le rafraîchissement forcé de la fiche ; code du site inchangé ; 15/15 six fois.", fix="cf2a5af0")
upd("E4-08", "EN COURS", "E4.1 8f6aa3ec : le test attend (5 s au plus) que chaque plaque porte son ombre avant de vérifier ; 3/3 en isolé. Cause non établie (non reproduit) : à confirmer au prochain passage complet de la suite navigateur.", fix="8f6aa3ec", action="Rejouer pnpm run test:e2e complet et consigner le résultat")
upd("E4-09", "EN COURS", "E4.1 : non reproduit — 8 passages isolés et 8 passages du fichier sous charge parallèle (4 à la fois), tous verts. Échec unique d'e9082211 sans trace conservée ; à observer au prochain passage complet.", action="Rejouer pnpm run test:e2e complet et consigner le résultat")
# 5) Jest et délais (après bd48661d)
upd("V155-07", "CORRIGÉ ET RETESTÉ", "E4.1 9e54ec8a : handle identifié par async_hooks — minuteries de nettoyage de React Query (gcTime 5 min, query-core removable.ts scheduleGc) ; rendues non bloquantes dans jest.setup.js (timeoutManager.setTimeoutProvider + unref). Suite complète sans --forceExit : 212 suites, 1 802/1 802, code 0, 208 s (avant : adventureQuests seul restait bloqué plus de 150 s).", fix="9e54ec8a")
upd("V154-08", "DÉJÀ RÉSOLU SUR LE CANDIDAT", "E4.1 : « Marées first » (adventureCampaigns.test.tsx) mesuré 3 fois au repos (1 425 à 1 487 ms) et 2 fois avec les deux cœurs saturés par des boucles actives (1 918 et 1 967 ms), sous le délai de 5 s ; suite complète verte.")
# 6) Charge parallèle et état Android des SIM (après b999c6a2)
upd("REPO-B2-27", "DÉJÀ RÉSOLU SUR LE CANDIDAT", "E4.1 : coachCycles rejoué 7 fois en parallèle (jest -w 4) avec adventureQuests, adventureCampaigns, weekPlan, sourceCenter et live, et une fois avec la suite navigateur à côté : toujours vert.")
add("E4-13", T4, "mobile/__tests__/adventureCampaigns.test.tsx:105", "mobile", "P3", "Le test « Forge et Aurores » attend l'écran du gardien assez longtemps sous forte charge.", "CORRIGÉ ET RETESTÉ",
    "Trouvé en E4.1 en rejouant REPO-B2-27 : avec la suite navigateur lancée à côté et 4 travailleurs Jest, findByTestId(« guardian-waiting ») manquait son attente d'une seconde 3 fois (élément affiché plus tard). Attente de 5 s sur cette ligne ; 4/4 en parallèle ensuite, suite complète verte.", fix="7ea3d6a5", linked="REPO-B2-27")
upd("REPO-B2-21", "BLOCAGE EXTERNE RÉEL", "E4.1 : état Android établi par lecture du code. SIM-06 (formulaires) : virgule décimale portée (core/session.ts:123 num(), « 5,2 » → 5,2) ; plage rappelée par session.metrics.range. SIM-07 (Refaire) : porté (SessionDetailScreen.tsx:241 → SessionForm duplicateOf, prefillFrom : séance d'origine en référence, date du jour). SIM-12 (Aventure : règles en 3 étapes, état réel des mondes) et SIM-15 (Profil en huit catégories) : Web seulement, Android inchangé (B2 § 10 « hors lots Android ») ; Atelier Android corrigé à part (REPO-B1-20).", reason=OWNER)
# 7) CI de la PR #169 sur bd48661d
upd("REPO-C3-09", "CORRIGÉ ET RETESTÉ", "E4.1 4c4e005 + 397819b + bd48661 : parcours Maestro remis à jour avec l'app actuelle (visite, écran d'intention B2, langue de l'émulateur). CI GitHub Actions de la PR #169 sur bd48661 (job 148265253044) : 5/5 parcours passés sur l'émulateur Android API 34 (01-first-session, 02-progress-adventure, 03-offline, 04-account-switch, 03b-gps-recording) puis « Server-side checks passed ». Aucun téléphone réel : la recette appareil reste au registre (lignes appareil).", fix="4c4e005 397819b bd48661")
# 8) Suite navigateur complète sur 9e54ec8a
upd("E4-08", "CORRIGÉ ET RETESTÉ", "E4.1 8f6aa3ec : attente de l'ombre de chaque plaque avant lecture ; suite navigateur complète locale sur 9e54ec8a 1 356/1 356 (code 0, 55 min) et Playwright CI vert sur bd48661.", fix="8f6aa3ec")
upd("E4-09", "DÉJÀ RÉSOLU SUR LE CANDIDAT", "E4.1 : non reproduit — 8 passages isolés, 8 du fichier sous charge parallèle, suite complète locale 1 356/1 356 sur 9e54ec8a et Playwright CI vert sur bd48661. L'échec unique d'e9082211 n'a pas laissé de trace ; à rouvrir s'il revient.")
csv_w = csv.DictWriter(open(reg_path, "w", newline=""), fieldnames=fields); csv_w.writeheader(); csv_w.writerows(rows)
c = collections.Counter(r["state"] for r in rows)
co = collections.defaultdict(collections.Counter)
for r in rows: co[r["owner_mission"]][r["state"]] += 1
print(json.dumps({"rows": len(rows), "by_state": c, "by_owner": co, "e2_not_decided": missing}, ensure_ascii=False, indent=0, default=dict))
