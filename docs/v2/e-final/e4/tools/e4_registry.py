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
# 9) Reprise E4.1-bis (décisions du propriétaire du 09/12, 13 h 50) — catégories : [DÉFAUT CORRIGÉ], [DÉJÀ RÉSOLU], [VÉRIF. DOCUMENTAIRE], [BLOCAGE PROPRIÉTAIRE]
REAL = "Recette avec un compte réel, en production ou sur appareil physique : le propriétaire la fait lui-même (décision écrite du 09/12/2026)."
PRODUCT = "Fonctionnalité nouvelle de la feuille de route : hors mission (aucune nouvelle fonctionnalité) ; la construire ou la retirer de la liste est une décision du propriétaire."
def fixed(i, e, sha): upd(i, "CORRIGÉ ET RETESTÉ", "[DÉFAUT CORRIGÉ] E4.1 : " + e, fix=sha)
def done(i, e, sha=""): upd(i, "DÉJÀ RÉSOLU SUR LE CANDIDAT", "[DÉJÀ RÉSOLU] E4.1 : " + e, fix=sha)
def doc(i, e): upd(i, "DÉJÀ RÉSOLU SUR LE CANDIDAT", "[VÉRIF. DOCUMENTAIRE] E4.1 : " + e)
def na(i, e): upd(i, "NON APPLICABLE", "[VÉRIF. DOCUMENTAIRE] E4.1 : " + e)
def owner(i, e, reason=REAL): upd(i, "BLOCAGE EXTERNE RÉEL", "[BLOCAGE PROPRIÉTAIRE] E4.1 : " + e, reason=reason)
fixed("REPO-B1-19", "Profil : une seule porte vers l'Atelier (« Mon Atelier ») ; crédits affichés sans lien, ligne « Cadres et cosmétiques » retirée (décision du 09/12) ; QG déjà corrigé (14cd916). profilePassport +1, 9/9.", "14cd916 e0448b5b")
fixed("D1-30", "garde de 30 min (609b79d4) + import groupé : migration proposée supabase/proposed/20261209140000_e4_daily_activity_batch.sql (accord du 09/12, NON appliquée) testée par tools/db/test-proposed.sh (test e4_daily_activity_batch.sql, 163/163 canoniques par-dessus) ; l'app fait un seul appel quand la fonction existe, sinon jour par jour ; stepsAccount 18/18.", "609b79d4 ae8ca2fd")
fixed("REPO-D1-11", "voir D1-30 (garde + import groupé préparé, testé, non appliqué).", "609b79d4 ae8ca2fd")
for i in ("B2-05", "REPO-B2-04", "E2A-R-20"):
    fixed(i, "cap facultatif après une séance confirmée sur Android (CapCard : sport principal, jours 1 à 7, « Garder ce cap » / « Plus tard ») ; « Plus tard » et le cap gardé enregistrent onboardingComplete sur le COMPTE (décision du 09/12 ; champ déjà gardé par le serveur, aucune migration) ; le site fait de même pour un compte. capCard 4/4, arrivee-b2 17/17 (nouveau test rouge sans le changement), suites onboarding/résultat 79/79.", "02fc399c")
fixed("REPO-TODO-02", "revue des 318 innerHTML du site : textes de membres échappés partout ; descriptions fixes de communaute.js:681 échappées par cohérence ; test tests/user-text-escaped.test.mjs (sonde non échappée rouge) + CSP sans script en ligne.", "ec5a6a41")
done("REPO-TODO-01", "les politiques d'écriture du profil par le client sont supprimées (20260603133124 v78 : profiles_insert_own / profiles_update_own) ; XP, crédits, objets, succès et droits ne s'écrivent que par des fonctions serveur (verrou 20261005150000_ascension_security_lockdown.sql) ; aucun appel client .update/.insert sur profiles, user_achievements, combat_logs ou training_logs (recherche dans js/ et mobile/src) ; banc SQL 163 tests.")
done("REPO-TODO-03", "les textes saisis passent par titan_clean_social_text / titan_clean_state_username côté serveur (caractères de contrôle, < >, longueur) et sont échappés à l'affichage (test user-text-escaped) ; l'import GPX est borné (lib/gpxFile, 15 Mio, format vérifié avant lecture).", "ec5a6a41")
done("REPO-TODO-14", "titan_public_partnership_stats est en SECURITY INVOKER depuis 20260604150942 (v86, ligne 72), lecture d'un cache public.")
done("REPO-TODO-21", "pages publiques séparées des vues connectées (racine, en/, de/ produites par tools/build-public-site.mjs) ; tests seo-*.")
done("REPO-TODO-24", "messages d'état et d'erreur sans SQL brut : lib/errors.ts (mobile) et messages par code du site ; B2 SIM-16 « codé, testé auto ».")
done("REPO-TODO-26", "toutes les URL externes sont inventoriées dans docs/third-party-hosts.json et vérifiées par tests/third-party-hosts.test.mjs.")
done("REPO-TODO-27", "une seule stratégie de version : tools/build-public.mjs ajoute rev=<empreinte> à chaque ressource (asset-cache-keys.test.mjs).")
doc("REPO-TODO-28", "état établi : la compression est faite (TODO l.874 cochée : 330 Mio → 122 Mio à l'époque) ; assets/ pèse aujourd'hui 3,6 Mio, images servies en WebP ; AVIF facultatif.")
done("REPO-TODO-31", "audit axe-core dans 39 fichiers de la suite navigateur (dont accessibility-axe.e2e.mjs) ; contrastes et cibles mesurés en B2 (SIM-17).")
done("REPO-TODO-45", "chaque page riche a été reprise en B2 (SIM-04 à SIM-15 : une action principale, détails repliés), voir docs/v2/b2/V20_UX_DESIGN_REVIEW.md § 3.")
done("REPO-TODO-47", "la vérification avant sortie existe : pnpm run release-check + docs/v2/e-final/e4/RELEASE_RUNBOOK.md.")
doc("REPO-TODO-49", "functions/webhook.mjs n'est pas obsolète : c'est le webhook Paddle servi par netlify/functions/webhook.mts et testé (tests/webhook.test.mjs) ; README sans référence de paiement périmée.")
done("REPO-TODO-54", "admin.html n'est qu'une coquille (noindex) : toutes les données passent par des fonctions serveur qui vérifient private.titan_is_admin() (20261005150000_ascension_security_lockdown.sql) ; un visiteur sans rôle n'obtient rien.")
doc("REPO-TODO-42", "état établi dans le code : les mécaniques V6 (métiers de campagne, boss à phases, rôles de guilde, Boss 10) n'existent plus depuis la refonte RPG V1.5 ; les titres évolutifs existent (tests/titles.test.mjs) ; le butin se limite aux récompenses serveur de l'Atelier.")
na("REPO-TODO-44", "le guide de première visite est retiré (js/ui.js:652 titanMaybeShowFirstRunGuide renvoie false) ; l'arrivée B2 le remplace : rien à revoir.")
for i in ("REPO-TODO-04", "REPO-TODO-09", "REPO-TODO-11", "REPO-TODO-12", "REPO-TODO-13", "REPO-TODO-16", "REPO-TODO-17", "REPO-TODO-18", "REPO-TODO-19", "REPO-TODO-20", "REPO-TODO-23", "REPO-TODO-46"):
    owner(i, "exige un compte réel, la production ou deux appareils ; le code et ses tests automatiques sont au registre.")
owner("REPO-TODO-15", "vérifier en production que la révision du 2026-05-05 est en place : tools/db/postflight-production.sql à lancer par le propriétaire (aucun accès production pour l'agent).")
owner("REPO-TODO-25", "largeurs 320/390/1 440 px sans débordement et cibles ≥ 44 px testées automatiquement (arrivee-b2, accessibilite-b2) ; reste le mobile réel.")
owner("REPO-TODO-32", "revue manuelle au clavier : vérification humaine (la navigation au clavier est couverte par les tests axe et de focus).")
owner("REPO-TODO-43", "audit visuel page par page : revue humaine ; contrastes mesurés en B2.")
owner("REPO-TODO-22", "captures réelles du produit sur la page publique : contenu marketing à produire depuis l'app sur appareil (M1).")
for i in ("REPO-TODO-29", "REPO-TODO-30"):
    owner(i, "seuls Paddle (cdn.paddle.com, exigé par Paddle) et Google Tag Manager se chargent depuis un tiers (CSP) ; ils ne peuvent être hébergés ni recevoir de SRI stable (scripts mis à jour par l'éditeur) : à accepter par écrit.", reason="Décision écrite du propriétaire : accepter la dépendance CDN de Paddle et de GTM.")
for i in ("REPO-TODO-51", "REPO-TODO-53"):
    owner(i, "index et politiques : proposition supabase/proposed/20261208090000_d1_index_housekeeping.sql testée (test-proposed.sh) ; à appliquer, puis rejouer l'audit RLS, après accord.", reason="Migration à autoriser par écrit (non appliquée).")
for i in ("REPO-TODO-33", "REPO-TODO-34", "REPO-TODO-35", "REPO-TODO-36", "REPO-TODO-37", "REPO-TODO-38", "REPO-TODO-39", "REPO-TODO-40", "REPO-TODO-41"):
    owner(i, "élément de feuille de route produit, pas un défaut du candidat.", reason=PRODUCT)
# 10) Lot B3 (recette B3 et revue visuelle)
HUMAN = "Essai avec des personnes (protocole U4), recette humaine ou appareil physique : le propriétaire la fait lui-même (décision du 09/12/2026)."
for i in ("B3-17", "REPO-B3-09"): fixed(i, "Communauté invité : le h2 ne répète plus le titre de l'espace et l'étiquette « Communauté » sous le titre est retirée ; smoke communauté vert.", "beae7c33")
for i in ("B3-18", "REPO-B3-10"): fixed(i, "Coaching invité : « Créer un compte » + « Se connecter » (coaching-context vérifie les deux liens).", "beae7c33")
for i in ("B3-21", "REPO-B3-14"): fixed(i, "titres doublés : Progrès (« Mon chapitre » sous « Ta semaine »), Coaching et Communauté invités (h2 distincts, étiquette retirée) ; Atelier connecté non doublé (une seule porte, REPO-B1-19).", "beae7c33")
for i in ("B3-23", "REPO-B3-16"): fixed(i, "chaque chiffre des 30 derniers jours dit sa période (« en 30 jours ») sous le titre « Ta semaine ».", "beae7c33")
for i in ("B3-24", "REPO-B3-17"): fixed(i, "pas d'export de 0 séance (sélection ou journal vide) et un seul « Tout » (période « Depuis le début ») ; b2-journal-progres-compte +2.", "beae7c33 9c431c87")
for i in ("B3-28", "REPO-B3-21"): fixed(i, "à la première visite, « Par famille » saute les sports déjà montrés ; titre « Les plus pratiqués sur TITAN » ; seance-b2 +1 (rouge sans le correctif).", "bd052b1a")
fixed("REPO-B3-25", "Prévoir : une seule action citron (« Créer un bloc » et « Nouvelle comparaison » en secondaire).", "49c21569")
fixed("REPO-B3-27", "à 320 px la pastille « Découverte » tient (13 px, 9,5 em) ; test « narrow » rouge sans le correctif.", "49c21569")
fixed("REPO-B3-31", "Profil en découverte : « ≈ » devant l'XP estimée ; test e2e.", "0ca00773")
fixed("REPO-B3-32", "nextUrl() refuse /login comme cible ; tests/auth-next-url.test.mjs (rouge sans le correctif).", "e0a0b447")
fixed("REPO-B3-33", "la marque « une fois » GA4 est écrite après l'envoi (conversions et entonnoir M1) ; ga4-consent et m1-conversion 17/17.", "e0a0b447")
for i in ("B3-22", "REPO-B3-15"): done(i, "mesuré au navigateur (sonde E4.1) : Progrès vide propose « Enregistrer une séance » en vrai bouton (asc-btn-primary) ; Progrès rempli n'a qu'un lien « Journal » de navigation, les autres liens nomment leur période (semaine, mois, année).")
for i in ("B3-25", "REPO-B3-18"): done(i, "Records sans record : relique en ombre (is-locked) et « Aucun record pour l'instant », aucun élément ambre (js/app/records.js:84-89, sonde E4.1).")
for i in ("B3-27", "REPO-B3-20"): doc(i, "à 1 440 px l'exemple commence sous la ligne de flottaison (y ≈ 1 330 px), le bandeau de consentement ne couvre donc pas son bouton à l'ouverture ; à 390 px l'ordre « 1. Ton sport → exemple → 2. Ton ressenti » est un choix écrit de M1 (css/public.css:1183 : la réponse suit le choix sans défilement).")
done("REPO-B3-34", "aria-live n'est posé que sur le conteneur visible .m1-result des pages publiques (une occurrence par page).")
done("B3-11", "preview Netlify de la PR #169 : https://deploy-preview-169--titano-app.netlify.app (vérifications Netlify vertes) ; attention : elle parle au Supabase de production (CLAUDE.md).")
for i in ("B3-20", "REPO-B3-12"): done(i, "suite navigateur complète verte deux fois (1 356/1 356 en local sur 9e54ec8a, Playwright CI vert sur bd48661) ; les intermittents restants ont été traités (E4-05, E4-08, E4-09).")
done("REPO-B3-02", "le candidat intègre M1 et toute la suite navigateur a été rejouée dessus (1 356/1 356).")
done("B3-29", "chaque écart visuel P2/P3 de la revue B3 a désormais son identifiant au registre (REPO-B3-09 à -34, B3-17 à -28) avec un état.")
owner("REPO-B3-13", "le bouton « Commencer la campagne » est présent dans la dalle (js/app/aventure.js:149) ; la validation par un test de compréhension novice (U4) est humaine.", reason=HUMAN)
for i in ("B3-01", "B3-12", "B3-13", "REPO-B3-35"):
    owner(i, "verdict global : dépend des essais physiques et humains (recette REC, U4, axes notés par des personnes) que le propriétaire mène.", reason=HUMAN)
for i in ("B3-04", "REPO-B3-41", "REPO-B3-42", "REPO-B3-43", "REPO-B3-45", "REPO-B3-52", "REPO-B3-53", "REPO-B3-63", "REPO-B3-64", "REPO-B3-38"):
    owner(i, "mesure avec des personnes réelles ou revue humaine indépendante.", reason=HUMAN)
for i in ("REPO-B3-55", "REPO-B3-57", "REPO-B3-66"):
    owner(i, "exige deux appareils ou un compte de recette réel (et un appareil à stockage faible pour REPO-B3-66) ; les cas sont couverts en tests automatiques (conflits de version, storageQuota).")
for i in ("B3-15", "REPO-B3-05"):
    owner(i, "retirer submit_activity (fermée à l'API depuis v300) est une migration destructive.", reason="Migration à autoriser par écrit (non préparée sans accord : suppression de fonction et de colonnes).")
owner("REPO-B3-48", "instrumenter puis mesurer le p95 du retour visuel sur de vrais navigateurs et appareils.", reason=HUMAN)
fixed("REPO-B3-56", "test SQL sql/tests/300_guild_owner_target.sql : membre et étranger refusés (GUILD_OWNER_REQUIRED), objectif inchangé, valeur du propriétaire bornée ; pnpm run test:db code 0.", "9d937d03")
for i in ("REPO-B3-22", "REPO-B3-23"):
    owner(i, "règle de couleur ou de typographie : choisir entre corriger chaque usage et écrire l'exception dans DESIGN.md.", reason="Décision écrite du propriétaire (charte graphique).")
for i in ("REPO-B3-24", "REPO-B3-26", "REPO-B3-28", "REPO-B3-29", "REPO-B3-30"):
    owner(i, "retouche visuelle P3 qui demande un jugement sur captures (page et élément non identifiés précisément dans le rapport B3).", reason=HUMAN)
# 11) Lot audit E1 du site, D1, A3, B2 (suite)
fixed("E1-R-02", "month-report compte comme TitanTraining.counted (refusées et envois en échec exclus) ; month-report +1 (rouge sans le correctif).", "83a315ee")
fixed("E1-R-03", "questions.paceTrend : sport de vitesse jugé sur 2 à 80 km/h et répondu en km/h (semaine.js) ; ascension-questions +1.", "83a315ee")
fixed("E1-R-04", "questions.load : base = moyenne des semaines couvertes, semaine entamée comparée à la même part d'une semaine ; ascension-questions +1.", "83a315ee")
fixed("E1-R-05", "progression.disciplines : séries en charge et au poids du corps séparées ; progression +1.", "83a315ee")
fixed("E1-R-06", "exercices connus comparés par clé sur tout l'historique utile (live-prepare, live-engine) ; live-intents +1 ; copies Android resynchronisées.", "83a315ee b29313fa")
fixed("E1-R-08", "cache chaud lié à son compte : listes par compte jamais prêtées au suivant ; catalog-cache +2.", "cccfdda4")
fixed("E1-R-09", "une lecture échouée des succès, de la boutique ou des défis garde la liste connue du compte.", "cccfdda4")
fixed("E1-R-12", "renderSports/renderHistory (code mort : aucune page n'a #sports-grid ni #history-list) échappent désormais libellé, valeur et unité ; garde user-text-escaped.", "b6520e07")
fixed("D1-07", "retour d'onglet : instantané d'aventure relu seulement s'il a plus de 5 minutes ; renaissance +1 ; copie Android resynchronisée.", "29d4defe")
done("D1-02", "la consigne est écrite dans CLAUDE.md (§ « Prévisualiser avec un Supabase simulé ») ; toute la reprise E4.1 n'a parlé qu'au serveur simulé (tests navigateur avec route abort, sondes locales) et à la preview Netlify autorisée ; le trafic des sessions passées est historique.")
done("D1-29", "aucun client ne lit public.sports.updated_at pour invalider un cache (recherche dans js/ et mobile/src) ; la version du catalogue (proposition D1) le remplace.")
doc("D1-28", "le compte rendu D1 et son addendum du 08/12 sont repris dans PERFORMANCE_FINOPS.md et au registre (D1-09 : migration hors registre).")
done("REPO-B2-14", "Android calcule l'empreinte GPX sur la distance du fichier (mobile/src/core/session.ts:317, analysed.fileKm), comme le site ; gpxImportB2.")
done("REPO-A3-14", "le site affiche les pas au QG (js/app/pas.js, bloc « Pas du jour ») ; Android lit les pas de Santé Connect sans exiger le compteur TITAN (data/steps.ts).")
done("REPO-A3-18", "accessibilite-b2 « mouse: the public links are at least 24 px high » couvre en-tête, pied de page et contact.")
done("REPO-A3-22", "un seul libellé pour titan03 : « Coach Ultra » (mobile/src/lib/playBilling.ts:26) ; « Coach Pro » n'apparaît plus dans les textes du site ni de l'app (recherche).")
owner("REPO-A3-21", "4 titres dépassent 65 caractères (/carnet-musculation 67, /comprendre-mes-donnees 70, /progression-sportive 68, /service 67) ; les raccourcir déclenche « title-changed » (P1) du bouclier SEO, qui exige une approbation écrite dans tools/seo/approvals.json. Titres courts testés et prêts (voir CHECKPOINT).", reason="Décision écrite du propriétaire : approuver le changement de titres SEO.")
for i in ("D1-06", "D1-31"): owner(i, "optimisation GPS à profiler puis recetter sur appareils Android et iOS.")
for i in ("D1-17", "REPO-A3-05", "REPO-A3-35", "REPO-A3-36", "REPO-A3-38", "REPO-B2-15"): owner(i, "recette ou revue humaine.", reason=HUMAN)
for i in ("D1-21",): owner(i, "mesure en production (compression et octets transférés) : accès production du propriétaire.")
owner("D1-22", "montée en charge : interdite en production (CLAUDE.md) et aucun environnement de recette n'existe.", reason="Créer un projet Supabase de recette (dépense possible) : décision du propriétaire.")
for i in ("D1-09", "D1-14"): owner(i, "migration déjà appliquée hors registre (D1-09) ou purge pg_cron (D1-14, dans la proposition 20261208090000) : à enregistrer ou appliquer après accord.", reason="Migration à autoriser par écrit (non appliquée).")
owner("D1-26", "accepter le coût d'un chargement à froid (11 à 23 requêtes) ou demander sa réduction.", reason="Décision écrite du propriétaire.")
owner("REPO-A3-15", "la navigation secondaire commune Web/Android est la navigation A de B2 (screens.nav_b1), fermée par défaut : l'ouvrir est une décision de produit.", reason="Décision du propriétaire : ouvrir le drapeau screens.nav_b1.")
owner("REPO-A3-17", "ramener toutes les couleurs et polices aux jetons est une refonte CSS (charte) ; le test css-tokens garantit déjà que chaque variable utilisée existe.", reason="Décision écrite du propriétaire (charte graphique).")
owner("REPO-A3-19", "mise à jour d'Expo et des dépendances de build : chantier à risque à planifier (build et recette appareil).", reason="Décision écrite du propriétaire (planifier la mise à jour Expo).")
owner("REPO-A3-37", "comparaison écran par écran Web/Android : revue humaine sur captures.", reason=HUMAN)
# 12) Lot V1.5 – V1.6
for i in ("V15-03", "V15-04", "V15-06", "V150-03", "V151-03", "V152-03", "V153-03", "V154-03", "V155-03", "V16-05", "V161-02", "V165-03", "V165-05"):
    owner(i, "essai avec des testeurs, des comptes réels ou une source réelle (Garmin, Santé Connect sur téléphone).", reason=HUMAN)
for i in ("V15-05", "V152-04", "V153-04", "V154-04", "V155-04", "V16-04"):
    owner(i, "lecture de métriques en production après la période fixée (accès production du propriétaire, consentement).")
for i in ("V152-05", "V154-05", "V155-05"):
    owner(i, "vérification contre une vraie base avec un compte connecté réel : interdite à l'agent (CLAUDE.md), à faire par le propriétaire avec un compte de recette ; les parcours sont couverts contre le serveur simulé.")
for i in ("V150-06", "V150-07", "V151-04", "V153-08", "V150-08", "V151-06", "V162-08", "V163-04", "V163-07", "V166-04", "V150-10", "V165-08"):
    owner(i, "règle ou limite existante à confirmer (ou à faire évoluer) : c'est un choix de produit, pas un défaut.", reason="Décision écrite du propriétaire (accepter la règle ou demander son évolution).")
owner("V152-06", "screens.live doit rester ouvert en production : réglage de production.", reason="Décision et réglage de production du propriétaire.")
owner("V153-07", "coordonner l'application de la migration V1.5.3 avec la publication des clients : opération de mise en production.", reason="Mise en production : décision du propriétaire.")
owner("V150-09", "textes d'aventure V1.5.0–V1.5.5 en EN/DE : le récit live est traduit (E3-26) ; les textes d'aventure restants demandent une traduction relue par une personne.", reason="Relecture humaine EN/DE (décision du propriétaire).")
for i in ("V164-07", "V165-10"):
    owner(i, "défaut réel : export_own_data (dernière définition 20261120090000) ne contient ni les rapports de lot d'import ni private.titan_source_runs ; le corriger demande une migration de la fonction d'export.", reason="Migration à autoriser par écrit (fonction d'export RGPD).")
owner("V163-06", "reporter une modification faite à la source exige une nouvelle fonction serveur ; la limite est dite dans « Sources » (« un import ne change jamais une séance déjà au journal »).", reason="Décision écrite du propriétaire (nouvelle fonction ou limite acceptée).")
owner("V165-12", "numéro de version unique de la politique de confidentialité et de la page de suppression : texte juridique.", reason="Décision écrite du propriétaire (texte juridique).")
done("V150-05", "hors ligne, les actions d'aventure n'envoient rien et le disent (adventureQuests.test « offline … nothing is sent, nothing breaks » ; aventure.js refuse sans réseau).")
done("V153-05", "suite navigateur complète verte (1 356/1 356, dont rpg-multisport) et Playwright CI vert.")
done("V163-03", "suite navigateur complète verte (dont « assistance: Profile gives a direct visible entry »).")
done("V161-06", "CI de la PR #169 sur bd48661 : tests, migrations, APK/AAB (Gradle), iPhone non signé et émulateur Android verts.")
done("V161-07", "la CI GitHub fait tourner la suite avec le Playwright épinglé et son navigateur (job Playwright vert) ; PW_CHROMIUM ne sert qu'aux sessions cloud sans téléchargement.")
done("V166-07", "pnpm test 100 % (1 420/1 420), dont coherence-offers.")
done("V162-07", "même empreinte GPX (distance du fichier) sur le site et Android : voir REPO-B2-14.")
done("V161-05", "le site et Android affichent le même état « Envoi en cours » (module partagé sync-state.js:16).")
done("V165-07", "le centre des sources dit pour Garmin : « une activité faite pendant une interruption de la liaison ne revient pas » (source-center.js, replayNote) ; traduit en EN/DE (E4-11).")
done("V150-04", "la procédure cite les migrations canoniques v2-05 (docs/v2/MIGRATIONS_V2.md, 2 mentions de 20261130103100) ; les paquets release-* ne sont plus la voie de mise en production.")
# 13) Lot V1.6 (suite)
fixed("V166-05", "statistiques, carrière et objectifs affichent la copie partielle (« 500 sur N ») comme le journal et les records ; e2e journal-long-duration étendu (vert).", "27abd676")
fixed("V161-04", "la séance corrigée et le retrait de la séance refusée sont une seule transaction IndexedDB (training-store put {replaces}) ; e2e sync-state étendu (rouge avant, vert après).", "575716af")
fixed("V164-06", "l'aperçu d'import liste ce qui est repris et ce qui ne l'est pas (exercices, trace GPS/GPX, dénivelé, fréquence cardiaque, décisions de rapprochement ; ligne sans durée refusée ; 0 XP) ; e2e history-migration (vert).", "97d066fb")
fixed("V163-05", "le registre history-ledger expose les records de la semaine du récap ; history-reconcile les contrôle à chaque mutation sur le Web (node) et sur Android (jest), mêmes records sur les deux appareils.", "624a613c")
fixed("V166-09", "/sortie et /fonctions classées dans tools/seo/manifest.json : bouclier PASS, P0 0, P1 0, P2 24 (10 contenus modifiés, 10 routes EN/DE nouvelles = information ; 4 titres longs = décision éditoriale, voir OWNER_CHECKLIST).", "61ef5f91")
done("V166-03", "mesuré avec des UUID aléatoires sur réseau faible : manifeste et lignes changées 0,22 Mo compressés ; rafraîchissement à chaud complet 6,1–6,2 s (et non 4,1 s), première ligne 0,8 s (e4/perf/JOURNAL_IDS_ALEATOIRES.md, f51d9efe).")
done("V166-06", "correction du dénivelé d'une séance ancienne sur réseau faible : 444–479 ms jusqu'au journal redessiné (e4/perf/JOURNAL_IDS_ALEATOIRES.md, f51d9efe).")
done("V164-04", "l'aperçu dit « calculé sur le journal de cet appareil … le serveur décide ligne par ligne et le rapport final fait foi » (js/app/migration.js).")
done("V162-05", "le serveur ne fusionne jamais deux séances du journal ; un import qui recouvre les deux séances déclarées distinctes est rattaché une fois et signalé « several_candidates » à vérifier (sql/tests/300_session_match_review.sql cas D) ; distinct_from évite la question en double sur les deux clients (session-match.js declaredDistinct).")
owner("V162-04", "le faux rapprochement résiduel (séance du matin saisie le soir avec « maintenant ») est séparable dans « Sources » (« Ce sont deux séances », 300_session_match_review cas C) ; l'accepter ou demander une autre règle est un choix produit.", reason="Décision écrite du propriétaire (accepter la limite).")
owner("V166-10", "retrouver le prompt du lot V1.6.6 et l'ajouter à son onglet : l'agent n'écrit que dans l'onglet E4.1.", reason="Action du propriétaire dans le Google Doc (autre onglet).")
# 14) Lot V1.7 – V1.9
for i in ("V17-03", "V17-04", "V17-05", "V171-03", "V172-03", "V173-03", "V174-05", "V175-02", "V176-06", "V18-02", "V185-04", "V185-06", "V186-03", "V19-02", "V191-04", "V192-06", "V193-03", "V194-03", "V195-03", "V196-03"):
    owner(i, "pilote ou mesure avec de vrais testeurs, coachs ou clubs (comptes réels, lecture des mesures en production).", reason=HUMAN)
for i in ("V173-02", "V174-04", "V176-05"):
    owner(i, "ajouter des événements d'analyse change le contrat du collecteur (migration) et la liste des mesures citée par la politique de confidentialité (texte juridique).", reason="Décision écrite du propriétaire (contrat de mesure et politique de confidentialité).")
for i in ("V172-07", "V172-10", "V173-04", "V173-06", "V174-07", "V176-07", "V175-03", "V175-07", "V177-11", "V177-12"):
    owner(i, "limite existante à accepter ou évolution à demander : choix de produit, pas un défaut.", reason="Décision écrite du propriétaire (accepter la limite ou demander l'évolution).")
owner("V177-08", "premier essai réel des adaptateurs route-plan et poi-nearby contre les vrais services : clés et quotas du propriétaire.", reason=REAL)
owner("V177-19", "répétition du paquet de migration GPS sur une réplique de production.", reason="Accès à une réplique de production (propriétaire).")
owner("V191-05", "régénérer le paquet de production du suivi coach sur l'état réel de la base.", reason="Accès à la base de production (propriétaire).")
owner("V191-10", "postflight v131 54/54 sur une réplique ou la production.", reason="Accès à une réplique de production (propriétaire).")
owner("V196-04", "la suppression d'un groupe efface ses envois (cascade) et donc ses chiffres de mesure : pendant le pilote, relever private.titan_coach_group_measure() avant toute suppression (procédure dans OWNER_CHECKLIST), ou demander une migration d'archivage.", reason="Procédure de pilote du propriétaire (ou décision d'une migration).")
for i in ("V171-09", "V181-05", "V182-05", "V183-09", "V184-09", "V185-11", "V186-07", "V191-09", "V192-09", "V193-06", "V194-08", "V195-09", "V196-07"):
    done(i, "CI GitHub verte (tests, migrations, Playwright, APK/AAB, iPhone, émulateur) sur bd48661, qui contient les commits du lot (git merge-base --is-ancestor vérifié pour chacun).")
done("V182-04", "le job Playwright de la CI (Chromium épinglé par Playwright) est vert sur bd48661, parcours cordee-reprise compris.")
done("V177-14", "suite navigateur complète verte, dont « public card actions: bearer stays A ».")
done("V177-16", "aucun horodatage de migration en double dans supabase/migrations (ls | cut -c1-14 | uniq -d : vide).")
done("V177-18", "le candidat intègre V1.8 et V1.9 sur la chaîne V1.6 → V1.7.7 : les 13 commits de lot sont ancêtres de bd48661 ; CI verte.")
done("V171-08", "le candidat contient V1.6.5 : centre des sources Web et Android, migration source_center, CI verte (APK compris).")
done("V171-05", "comparaison élargie et signalée sans parcours, dénivelé vérifié seulement des deux côtés : cas « course sans parcours renseigné » et « course sur piste » du jeu partagé tests/fixtures/comparables-v171.json (Web et Android).")
done("V171-06", "le plafond de 500 séances examinées est affiché quand il est atteint (« Seules les 500 dernières séances de ce sport sont examinées. », progression.js).")
done("V172-08", "les semaines antérieures au suivi sont dites « Programme de départ reconstitué » (week-plan-view.js, week-plan.js describe).")
done("V175-05", "la vue le dit : « séances dont c'est la meilleure réussite ou la meilleure tentative » (discipline-analysis-view.js).")
done("V175-06", "tests d'analyse rejoués en Europe/Paris, America/Los_Angeles et Pacific/Auckland (44/44 node) et Android en Europe/Paris et America/Los_Angeles (18/18).")
done("V177-13", "le site prévient avant le départ et pendant la sortie (écran verrouillé, onglet en arrière-plan) et compte ce temps « sans position » (sortie.js LIMITS, l. 507 et 1112).")
done("V177-17", "sql/tests/300_zz_export_sections.sql : l'export du candidat contient toutes les sections V1.5 (adventureBranches … adventureChronicleEvents), V1.6, V1.7.7, V1.8 et V1.9 (3c2f623d).")
done("V192-07", "même test 300_zz_export_sections.sql : sections cordée, clubs et coaching présentes ensemble (3c2f623d).")
done("V164-07", "export_own_data contient importBatches (private.titan_export_extras_v1, migration v2_consolidation) : sql/tests/300_zz_v2_cross_version.sql X3 et J9.")
done("V165-10", "export_own_data contient sourceRuns : sql/tests/300_zz_v2_cross_version.sql X6.")
fixed("V184-08", "test de base ajouté : une saison close avec moins de 3 participants ne publie ni total, ni objectif, ni contributeurs (300_club_season.sql).", "3c2f623d")
fixed("V192-04", "test de base ajouté : en pause de capacité, le coach ne lit aucun retour (liste et lien direct) ; le sportif lit sans répondre (300_coach_feedback.sql).", "3c2f623d")
fixed("V171-07", "les accents ne séparent plus un exercice (clé d'exercice, comparaisons, analyse par discipline ; une vue enregistrée avec accents retrouve son groupe) ; tests progression et discipline-analysis (rouges avant).", "7501ca89")
fixed("V171-04", "évolution par discipline et question d'allure : médiane seulement sur les sorties comparables à la dernière (règle 2026.11-v1), dit dans la source (Web et Android) ; corrige aussi une erreur de la question d'allure quand les mois manquaient.", "cb4f2e6e")
fixed("V172-09", "le bilan d'une semaine passée signale une copie partielle (Web : e2e week-review ; Android : weekPlan.test).", "0e78a76d")
fixed("V173-05", "Progrès › Semaine garde ouvertes les listes ouvertes quand la page se redessine ; e2e week-review (rouge avant, vert après).", "2a63d64a")
fixed("V174-08", "pendant un bloc, l'aperçu dit que le changement de semaine type ne vaut qu'après le bloc (Web, Android FR/EN/DE) ; test training-block.", "a4987957")
fixed("V176-02", "après annulation d'un scénario, la semaine qui porte une décision V1.7.2 retrouve « semaine gardée » (référence comparée au programme rendu) ; attendus V1.7.6 régénérés (cas 4, 5, 11 seulement).", "68182098")
owner("V183-07", "défaut prouvé par test (un membre rejoignait deux suites de la même cordée par l'invitation ordinaire) : migration corrective préparée et testée, non appliquée (supabase/proposed/20261209180000_e4_cordee_suite_respond.sql, 115b4e18).", reason="Appliquer la migration proposée : accord écrit du propriétaire.")
# 15) Lot E1, A1–A3, B1–B3, M1, C2–C3, D1, CAP, V2.0 (fin de la reprise du 09/12)
fixed("REPO-B2-09", "« En direct » trouve une séance LIVE déjà ouverte sur l'appareil et propose de la reprendre, jamais d'en lancer une seconde ; e2e seance-b2.", "ac0b338e")
fixed("REPO-B2-10", "la vue sortie n'affiche plus deux fois un temps (la bande n'ajoute que les temps absents des chiffres choisis) ; e2e SIM-08 corrigé et nouveau test.", "11d5d35a")
fixed("B2-18", "LIVE ouvert détecté (ac0b338e) et aucun temps répété dans la vue sortie (11d5d35a) ; e2e seance-b2 et sortie-gps 19/19.", "11d5d35a")
fixed("M1-28", "« Effacer la découverte » et la déconnexion gardent le choix de cookies du navigateur (titanSafeClearCache) ; test signout-keeps-device-data (rouge avant).", "6f955846")
fixed("REPO-M1-24", "même correction : le choix GA4 de l'appareil n'est plus remis à zéro.", "6f955846")
fixed("E1-17", "cause : une page d'erreur HTML (passerelle, CDN) lue avec response.json() ; les trois appels directs (séance, aventure, coaching) la lisent comme une erreur temporaire.", "c5e79405")
fixed("E1-R-01", "les jalons du pas précédent étaient comptés à l'heure du pas courant : aucun événement en séance au temps ; corrigé, test 70 min de course (rouge avant).", "aab80a4f")
fixed("E1-R-07", "10 constats P3 du lecteur C2 : 9 corrigés avec tests (live-engine 132 et 531, live-voies 845, live-prepare 80, progress 133 et 608, month-report 69, questions 97, reports 80), live-scene 73 écarté (fenêtre de jalons voulue).", "ea16b45b")
fixed("E1-R-10", "file de profil : lecture ratée rend le verrou, hors-ligne et attente de lecture non comptés comme échecs (plus de boucle de 2 s), journal rendu après un échec d'historique ; copies périmées écartées (filet voulu) ; 3 tests (rouges avant).", "c425962e")
fixed("E1-R-11", "magasin de séances : pagination dédoublonnée, ouverture IndexedDB (versionchange, échec non gardé), découverte effacée jamais recréée, ancienne file illisible mise de côté ; nettoyage du jeton, marqueur d'effacement et écriture par blocs écartés (voulus) ; 2 tests (rouges avant).", "32436f3e")
fixed("E1-R-13", "titan-v100.js : langue déclarée gardée, alt « TITAN » pour un logo et vide sinon, observateur limité aux ajouts ; test navigateur titan-v100 (rouge avant).", "0bede445")
fixed("D1-08", "précache par empreinte de contenu : une nouvelle génération ne télécharge que les fichiers modifiés ; test sw-precache ; parcours worker/offline/cache 29/29.", "8b4d5662")
fixed("REPO-D1-12", "même correction (ASSET_HASHES, manifeste par génération).", "8b4d5662")
fixed("D1-32", "job « Fichiers modifiés » : une PR limitée à docs/** saute Playwright (skipped = réussi pour un contrôle requis) ; Android déjà filtré sur mobile/** ; test ci-config.", "344f20e0")
fixed("REPO-D1-15", "même correction.", "344f20e0")
fixed("A3-39", "A2_SECURITY_F2.md annonce 38 nouvelles tables et les liste (annexe) ; contrôle RLS par 300_admin_surface.sql.", "bbf1e861")
fixed("REPO-A3-24", "38 tables partout (A2_SECURITY_F2.md, MIGRATIONS_V2.md §7), recomptées dans les migrations.", "bbf1e861")
done("REPO-B2-35", "Deploy Preview 169 : /seance-live (« Séance live — TITAN ») et /athlete (« Carte d'athlète — TITAN ») répondent par leur page, pas par la 404 (lecture du 09/12).")
done("REPO-B2-32", "sql/tests/300_comparisons.sql (l. 74) et 300_reports.sql (l. 80) : sans TITAN+, available = false, reason = premium_required, aucun agrégat.")
done("B1-14", "« marathon », « badmington », « natatoin » trouvent Course à pied, Badminton, Natation (docs/v2/b1/tools/sport-search-eval.mjs ; module partagé Web et Android).")
done("REPO-B1-15", "évaluation rejouée : 42 requêtes, aucune sans résultat hors « xyzzy » ; « marathon » → Course à pied, Trail.")
done("REPO-A1-02", "_redirects à la racine n'est pas publié (le site sert dist/, routage dans netlify.toml) ; son en-tête le dit et le bouclier SEO lève un P1 s'il arrive dans dist/ (tests redirects-unpublished, seo-guard-defects).")
done("REPO-A3-54", "CI de la PR #169 verte sur bd48661, dont le job « Migrations sur une réplique vide ».")
done("REPO-D1-10", "fraîcheur de 5 min de titan_adventure_snapshot au retour d'onglet (renaissance-engine FRESH_MS, 29d4defe) et copie mobile resynchronisée.")
done("REPO-A2-03", "établi par le code SQL : reprise et suite derrière screens.cordee_reprise / screens.cordee_suite, la règle de départ active dès la migration (e4/A2_CORDEE_FLAGS.md, 72f1152c).")
done("REPO-A2-07", "chaque paquet supabase/release-v2-01 à -09 cite tools/db/v2-migration-map.json dans son README.")
done("B2-07", "suite navigateur complète verte en local (1 356/1 356) et en CI sur bd48661 ; aucun des deux tests instables de B2 n'a échoué depuis.")
done("REPO-B2-26", "« a beacon is a 44 px target » et « public card actions: bearer stays A » verts dans les passes complètes locale et CI.")
for i in ("C2-20",):
    doc(i, "19 avertissements de pnpm run audit examinés un par un : tous acceptés (pages d'application noindex, h1 posés par script, prototype hors dist) — e4/AUDIT_WARNINGS.md (0b3ca244).")
for i in ("C2-19", "M1-31", "REPO-M1-25"):
    doc(i, "bouclier SEO : 6 avertissements corrigés (61ef5f91), 20 informatifs acceptés (contenu modifié, routes EN/DE nouvelles), 4 titres longs remis au propriétaire — e4/AUDIT_WARNINGS.md.")
doc("A2-05", "la table de correspondance est livrée et citée par chaque paquet (README release-v2-*) ; réécrire l'en-tête des migrations changerait leurs empreintes enregistrées (v2-migration-map.json).")
for i in ("REPO-B1-03", "REPO-A3-53", "REPO-A2-09", "REPO-D1-07", "REPO-D1-33", "CAP-05", "REPO-M1-19", "REPO-B2-31", "REPO-B1-17", "B1-21"):
    doc(i, "point d'information pris en compte dans le rapport final E4 (FINAL_GO_NO_GO) : aucune preuve citée sans exécution, aucun chiffre présenté sans mesure datée.")
doc("REPO-D1-34", "les appels set_config du préambule PostgREST viennent de chaque requête (rôle et claims posés par requête) : bruit de plateforme, proportionnel au trafic, rien à corriger côté TITAN.")
owner("AV2SEO-02", "4 titres longs (/comprendre-mes-donnees, /progression-sportive, /carnet-musculation, /service) : les raccourcir change un titre indexé (P1 à approuver).", reason="Décision éditoriale du propriétaire (titres ou exception tracée).")
for i in ("AV2PART-03", "AV2SEO-03", "CAP-03", "V20-02", "V21-01"):
    owner(i, "ligne STATUT ou compte rendu d'un autre onglet du Google Doc : l'agent n'écrit que dans l'onglet E4.1.", reason="Action du propriétaire dans le Google Doc.")
for i in ("A3-03", "V20-04", "B1-11", "REPO-B1-02", "M1-01", "M1-03", "M1-23", "REPO-M1-09", "REPO-M1-11", "REPO-B1-16", "CAP-04", "V20-03", "REPO-M1-15", "B2-13"):
    owner(i, "test avec de vraies personnes (novices, visiteurs, pilotes) ou observation du produit réel.", reason=HUMAN)
for i in ("M1-04", "M1-05", "M1-06", "M1-07", "M1-09", "REPO-M1-12", "C2-07", "REPO-C2-17", "REPO-A2-02", "REPO-A3-29", "REPO-A3-52", "C3-24", "V20-05", "REPO-D1-19", "REPO-D1-20", "REPO-D1-21"):
    owner(i, "parcours à rejouer contre un vrai serveur ou sur appareil réel : il n'existe pas de serveur de recette et l'agent ne touche pas la production (CLAUDE.md) ; les parcours sont couverts contre le serveur simulé.", reason=REAL)
for i in ("M1-08", "M1-24", "REPO-M1-13", "REPO-M1-14", "REPO-B2-39", "B2-04", "REPO-B2-03", "E2A-R-19", "REPO-D1-13", "REPO-D1-09", "REPO-A3-34", "B2-21"):
    owner(i, "vérification ou mesure sur appareil réel (lecteur d'écran, navigateurs intégrés, notification GPS native, profilage) : le propriétaire fait les vérifications sur appareil.", reason=REAL)
for i in ("A3-35", "A3-36", "REPO-A3-50", "REPO-A3-51", "B3-26", "REPO-B3-19", "B1-23", "REPO-B1-14", "B1-20", "M1-25", "REPO-B1-08", "B2-25", "REPO-B2-07", "REPO-B2-25"):
    owner(i, "choix de conception ou de navigation (accès principaux, coquille d'une page publique, éléments de finition, première vue) : à trancher par le propriétaire, comme pour l'Atelier.", reason="Décision écrite du propriétaire (conception).")
for i in ("V20-01", "A3-40", "A3-31", "V20-09", "B1-19", "B2-10", "B2-14", "REPO-B2-29", "B1-12", "B1-24", "A3-37", "E1-11", "E3-13"):
    owner(i, "revue ou validation de publication d'ensemble (grille, constats historiques, relecture complète de fichiers) dépassant la correction de défauts : non menée en entier dans E4.1 ; à confier ou à accepter.", reason="Décision écrite du propriétaire (étendue de la revue).")
owner("A1-05", "vérifier puis fermer la PR #129 : gestion du dépôt réservée au propriétaire.", reason="Action GitHub du propriétaire.")
owner("A1-09", "« Coach Ultra » partout sur le Web, Android et les textes légaux (22 occurrences, aucun « Coach Pro » affiché) ; reste la fiche Google Play.", reason="Vérification de la console Play (propriétaire).")
owner("A1-10", "tools/check-deployment.mjs contrôle un déploiement réel (production ou preview) : le rejouer ou le retirer suppose l'accès au site publié.", reason="Décision du propriétaire (garder ou retirer l'outil).")
owner("REPO-A1-01", "même outil que A1-10.", reason="Décision du propriétaire (garder ou retirer l'outil).")
owner("REPO-A1-03", "www.titan-app.fr n'est pas joignable depuis la session (robots.txt illisible) : redirection DNS et domaine à vérifier.", reason="Configuration DNS et Netlify du propriétaire.")
owner("AV2SITE-02", "intégrer la branche T2 (boutons Google Play) après arbitrage : décision de publication.", reason="Décision écrite du propriétaire.")
owner("AV2SITE-03", "lien Google Play testé depuis un téléphone Android : appareil et fiche publiée.", reason=REAL)
owner("M1-21", "le test smoke « account deletion context » passe dans les suites complètes ; son instabilité sous charge ne se reproduit pas ici.", reason="Rejouer sous charge en CI (propriétaire), ou accepter.")
owner("REPO-M1-16", "même test que M1-21.", reason="Rejouer sous charge en CI (propriétaire), ou accepter.")
owner("M1-27", "fiabiliser m1_example_to_record change le contrat de mesure ; la perte possible à la navigation est à écrire dans les formules de mesure.", reason="Décision écrite du propriétaire (contrat de mesure).")
owner("REPO-M1-21", "auditer /defi comme destination d'acquisition : choix marketing.", reason="Décision du propriétaire (marketing).")
owner("CAP-07", "jalons après une rencontre selon le choix enregistré : règle de jeu à confirmer.", reason="Décision écrite du propriétaire (règle de produit).")
owner("REPO-D1-05", "aligner BACKLOG #6 et FINOPS sur l'état réel de 20261208150000 : dépend de son application en production, à confirmer.", reason="Confirmation de l'état de production (propriétaire).")
owner("REPO-SUPA-01", "inscrire 20261208150000 (appliquée hors registre) au plan canonique et à un paquet : réconciliation du registre de production.", reason="Accès et décision sur le registre de production (propriétaire).")
owner("REPO-D1-31", "limites de calcul et de connexions du plan Supabase : lues dans le tableau de bord du projet.", reason="Accès au tableau de bord Supabase (propriétaire).")
owner("C2-09", "textes métier des modules et du serveur en EN/DE : traduction à relire par une personne.", reason="Relecture humaine EN/DE (propriétaire).")
owner("REPO-C2-12", "noms d'étapes des pas et objets de l'Atelier fournis par le serveur en EN/DE : données serveur et relecture.", reason="Relecture humaine EN/DE et migration de données (propriétaire).")
owner("REPO-C3-05", "relecture humaine de 6 025 clés EN et DE.", reason=HUMAN)
owner("E3-18", "confirmer les choix réversibles pris par délégation (bonus publicitaire, cadence).", reason="Décision écrite du propriétaire.")
owner("E1-16", "lien de confirmation résistant aux scanners : il faut une page de confirmation au clic (comme /update-password) et coller le nouveau modèle dans Supabase Auth ; non fait dans E4.1.", reason="Modèle d'e-mail dans le tableau de bord Supabase (propriétaire) ; la page peut être préparée sur demande.")
owner("E1-25", "analysé : les deux redessins portent le même contenu (seuls les numéros des dégradés SVG changent) ; les éviter cassait le rechargement des panneaux de quêtes (4 parcours rouges), correction retirée.", reason="Accepter (effet invisible) ou demander une refonte des panneaux.")
done("REPO-B2-16", "poids compressé mesuré (journal 658 Ko gzip pour 2 417 Ko bruts, training 557, adventure 566) ; décision : Netlify compresse déjà (Brotli/gzip), et le service worker ne retélécharge plus que les fichiers modifiés (e4/perf/JOURNAL_IDS_ALEATOIRES.md).")
# 16) Décisions du propriétaire du 09/12/2026, 18 h 08
na("E1-25", "défaut accepté temporairement par le propriétaire (décision écrite du 09/12/2026, 18 h 08) : les redessins de l'Aventure portent le même contenu.")
na("E1-11", "relecture exhaustive du code restant abandonnée par le propriétaire (décision écrite du 09/12/2026, 18 h 08).")
na("E3-13", "relecture exhaustive du code restant abandonnée par le propriétaire (décision écrite du 09/12/2026, 18 h 08).")
owner("V183-07", "défaut prouvé ; migration supabase/proposed/20261209180000_e4_cordee_suite_respond.sql validée pour le candidat le 09/12 à 18 h 08, testée, non appliquée.", reason="Application en production : accord écrit séparé (le passage dans la chaîne canonique et un paquet release se fait en E5).")
csv_w = csv.DictWriter(open(reg_path, "w", newline=""), fieldnames=fields); csv_w.writeheader(); csv_w.writerows(rows)
c = collections.Counter(r["state"] for r in rows)
co = collections.defaultdict(collections.Counter)
for r in rows: co[r["owner_mission"]][r["state"]] += 1
print(json.dumps({"rows": len(rows), "by_state": c, "by_owner": co, "e2_not_decided": missing}, ensure_ascii=False, indent=0, default=dict))
