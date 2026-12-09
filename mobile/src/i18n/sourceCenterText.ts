/* E4.1 (E4-11) — Centre des sources in English and German. The diagnosis comes from the website's pure module
   (src/core/web/source-center.js, byte-identical copy checked by hash), which writes French: the app does not fork it. Outside French,
   each text it returns is translated here, by its exact French wording for fixed texts and by one rule per sentence for the texts
   that carry dates and counts. Dates are written again in the app's language. French keeps the module's output untouched; a text
   with no translation stays as the module wrote it, and the coverage test lists every text of the module to catch a new one. */
import type { SourceDiagnosis } from "../core";
import { getLocale, getLocaleTag } from "./index";

type L = "en" | "de";
type Pair = Record<L, string>;
const p = (en: string, de: string): Pair => ({ en, de });

/** Fixed texts of the module, keyed by their French wording. */
export const FIXED: Record<string, Pair> = {
  // names
  "Santé Connect": p("Health Connect", "Health Connect"),
  "Fichier GPX": p("GPX file", "GPX-Datei"),
  "Historique importé": p("Imported history", "Importierter Verlauf"),
  // field labels
  "Sport": p("Sport", "Sportart"),
  "Début": p("Start", "Beginn"),
  "Durée": p("Duration", "Dauer"),
  "Distance": p("Distance", "Distanz"),
  "Dénivelé": p("Elevation gain", "Höhenmeter"),
  "Fréquence cardiaque": p("Heart rate", "Herzfrequenz"),
  "Tracé": p("Track", "Strecke"),
  "Note et ressenti": p("Note and feeling", "Notiz und Empfinden"),
  "Pas par jour": p("Steps per day", "Schritte pro Tag"),
  // contracts
  "Lue sur ton téléphone quand tu ouvres TITAN ou que tu le demandes. Rien en arrière-plan.":
    p("Read on your phone when you open TITAN or ask for it. Nothing in the background.", "Wird auf deinem Telefon gelesen, wenn du TITAN öffnest oder es anforderst. Nichts im Hintergrund."),
  "Une reprise relit au plus les 30 derniers jours, et Santé Connect ne donne pas les séances de plus de 30 jours avant ta première autorisation.":
    p("A resume reads at most the last 30 days, and Health Connect does not give sessions from more than 30 days before your first authorisation.", "Eine Wiederaufnahme liest höchstens die letzten 30 Tage, und Health Connect liefert keine Einheiten, die mehr als 30 Tage vor deiner ersten Erlaubnis liegen."),
  "Santé Connect ne transmet pas encore de distance à TITAN.": p("Health Connect does not send distance to TITAN yet.", "Health Connect übermittelt TITAN noch keine Distanz."),
  "Jamais lue.": p("Never read.", "Wird nie gelesen."),
  "Jamais lu.": p("Never read.", "Wird nie gelesen."),
  "Les types d’exercice sans ambiguïté (course, vélo, marche, natation, musculation…). Arts martiaux, ski, pagaie, frisbee et « autre » sont exclus.":
    p("Unambiguous exercise types (running, cycling, walking, swimming, strength…). Martial arts, skiing, paddling, frisbee and “other” are excluded.", "Eindeutige Trainingsarten (Laufen, Radfahren, Gehen, Schwimmen, Krafttraining…). Kampfsport, Ski, Paddeln, Frisbee und „Sonstiges“ sind ausgeschlossen."),
  "TITAN ne lit plus rien dans Santé Connect et le serveur refuse tout nouvel import de cette source.":
    p("TITAN no longer reads anything in Health Connect and the server refuses any new import from this source.", "TITAN liest nichts mehr in Health Connect, und der Server lehnt jeden neuen Import aus dieser Quelle ab."),
  "Garmin envoie chaque activité une seule fois, quand ta montre se synchronise avec Garmin Connect.":
    p("Garmin sends each activity once, when your watch syncs with Garmin Connect.", "Garmin sendet jede Aktivität genau einmal, wenn sich deine Uhr mit Garmin Connect synchronisiert."),
  "Garmin ne renvoie pas une période passée : une activité faite pendant une interruption de la liaison ne revient pas. Saisis-la ou importe son GPX.":
    p("Garmin does not send a past period again: an activity done while the link was down does not come back. Enter it or import its GPX.", "Garmin sendet keinen vergangenen Zeitraum erneut: Eine Aktivität aus einer Unterbrechung der Verbindung kommt nicht zurück. Trage sie ein oder importiere ihre GPX-Datei."),
  "Jamais conservée.": p("Never kept.", "Wird nie gespeichert."),
  "Aucune trace GPS récupérée.": p("No GPS track is retrieved.", "Es wird keine GPS-Spur übernommen."),
  "Les types d’activité Garmin reconnus par TITAN ; un type inconnu est ignoré, jamais deviné.":
    p("The Garmin activity types TITAN recognises; an unknown type is ignored, never guessed.", "Die Garmin-Aktivitätsarten, die TITAN erkennt; eine unbekannte Art wird ignoriert, nie erraten."),
  "Garmin ne peut plus rien envoyer à ton compte : TITAN se retire aussi chez Garmin quand Garmin le confirme.":
    p("Garmin can no longer send anything to your account: TITAN also withdraws at Garmin once Garmin confirms it.", "Garmin kann nichts mehr an dein Konto senden: TITAN zieht sich auch bei Garmin zurück, sobald Garmin das bestätigt."),
  "Lu quand tu choisis un fichier, sur le site ou dans l’application.": p("Read when you choose a file, on the website or in the app.", "Wird gelesen, wenn du eine Datei auswählst, auf der Website oder in der App."),
  "Réimporter le même fichier est reconnu par son empreinte : le choix déjà fait est gardé.":
    p("Importing the same file again is recognised by its fingerprint: the choice already made is kept.", "Ein erneuter Import derselben Datei wird an ihrem Fingerabdruck erkannt: Die bereits getroffene Wahl bleibt."),
  "Seules les statistiques du tracé sont gardées.": p("Only the track’s statistics are kept.", "Nur die Statistiken der Strecke werden gespeichert."),
  "Le sport que tu choisis.": p("The sport you choose.", "Die Sportart, die du wählst."),
  "Un fichier d’historique (export TITAN, profil CSV, Strava) lu ligne par ligne, en lots reprenables.":
    p("A history file (TITAN export, CSV profile, Strava) read line by line, in batches that can be resumed.", "Eine Verlaufsdatei (TITAN-Export, CSV-Profil, Strava), Zeile für Zeile in fortsetzbaren Paketen gelesen."),
  "Un lot interrompu reprend à la ligne attendue par le serveur, sur n’importe quel appareil.":
    p("An interrupted batch resumes at the line the server expects, on any device.", "Ein unterbrochenes Paket wird an der vom Server erwarteten Zeile fortgesetzt, auf jedem Gerät."),
  "Ceux que tu classes à l’aperçu.": p("The ones you classify in the preview.", "Die, die du in der Vorschau zuordnest."),
  // exclusions
  "type d’exercice ambigu ou non reconnu": p("ambiguous or unrecognised exercise type", "mehrdeutige oder unbekannte Trainingsart"),
  "sport inconnu de TITAN": p("sport unknown to TITAN", "TITAN unbekannte Sportart"),
  "séance sans identifiant": p("session without an identifier", "Einheit ohne Kennung"),
  "moins d’une minute": p("less than a minute", "weniger als eine Minute"),
  "plus de 24 heures": p("more than 24 hours", "mehr als 24 Stunden"),
  "durée ou distance hors limites": p("duration or distance out of bounds", "Dauer oder Distanz außerhalb der Grenzen"),
  "date invalide ou future": p("invalid or future date", "ungültiges oder zukünftiges Datum"),
  "données illisibles": p("unreadable data", "unlesbare Daten"),
  "refusée par le serveur": p("refused by the server", "vom Server abgelehnt"),
  "exclue": p("excluded", "ausgeschlossen"),
  // errors
  "Connexion indisponible pendant la lecture.": p("No connection during the reading.", "Während des Lesens keine Verbindung."),
  "Android n’accorde plus la lecture à TITAN.": p("Android no longer lets TITAN read.", "Android erlaubt TITAN das Lesen nicht mehr."),
  "Santé Connect n’a pas répondu.": p("Health Connect did not answer.", "Health Connect hat nicht geantwortet."),
  "Santé Connect a refusé la lecture.": p("Health Connect refused the reading.", "Health Connect hat das Lesen abgelehnt."),
  "La source a été retirée : la lecture a été bloquée.": p("The source was withdrawn: the reading was blocked.", "Die Quelle wurde entfernt: Das Lesen wurde blockiert."),
  "Trop d’imports en une heure : reprends un peu plus tard.": p("Too many imports in one hour: try again a little later.", "Zu viele Importe in einer Stunde: Versuche es etwas später erneut."),
  "Le serveur n’a pas confirmé les imports.": p("The server did not confirm the imports.", "Der Server hat die Importe nicht bestätigt."),
  "La lecture s’est arrêtée avant la fin (application fermée ou réseau coupé).": p("The reading stopped before the end (app closed or network lost).", "Das Lesen wurde vor dem Ende abgebrochen (App geschlossen oder Netz unterbrochen)."),
  "La lecture n’a pas abouti.": p("The reading did not succeed.", "Das Lesen ist nicht gelungen."),
  // actions
  "Autoriser": p("Authorise", "Erlauben"),
  "Redonner l’accès": p("Give access again", "Zugriff erneut erlauben"),
  "Ouvrir Santé Connect": p("Open Health Connect", "Health Connect öffnen"),
  "Mettre à jour Santé Connect": p("Update Health Connect", "Health Connect aktualisieren"),
  "Reprendre la période manquante": p("Resume the missing period", "Fehlenden Zeitraum nachholen"),
  "Réessayer": p("Try again", "Erneut versuchen"),
  "Connecter Garmin": p("Connect Garmin", "Garmin verbinden"),
  "Terminer la liaison": p("Finish the link", "Verbindung abschließen"),
  "Vérifier dans le journal": p("Check in the journal", "Im Journal prüfen"),
  "Reprendre l’import": p("Resume the import", "Import fortsetzen"),
  "Importer un historique": p("Import a history", "Verlauf importieren"),
  "Relire maintenant": p("Read again now", "Jetzt neu lesen"),
  // state labels
  "À la demande": p("On request", "Auf Anfrage"),
  "Aucun import": p("No import", "Kein Import"),
  "Import en pause": p("Import paused", "Import pausiert"),
  "Lot retiré": p("Batch withdrawn", "Paket entfernt"),
  "Terminé": p("Finished", "Abgeschlossen"),
  "Indisponible": p("Unavailable", "Nicht verfügbar"),
  "Mise à jour requise": p("Update required", "Aktualisierung nötig"),
  "Non connecté": p("Not connected", "Nicht verbunden"),
  "Retirée chez Garmin": p("Withdrawn at Garmin", "Bei Garmin entfernt"),
  "Retirée": p("Withdrawn", "Entfernt"),
  "Autorisation expirée": p("Authorisation expired", "Erlaubnis abgelaufen"),
  "Liaison expirée": p("Link expired", "Verbindung abgelaufen"),
  "À terminer": p("To finish", "Abzuschließen"),
  "Synchronisation en échec": p("Sync failed", "Synchronisierung fehlgeschlagen"),
  "Interrompue": p("Interrupted", "Unterbrochen"),
  "À reprendre": p("To resume", "Nachzuholen"),
  "Aucune nouvelle séance": p("No new session", "Keine neue Einheit"),
  "Aucune nouvelle activité": p("No new activity", "Keine neue Aktivität"),
  "Connecté": p("Connected", "Verbunden"),
  // fixed details
  "Aucun fichier d’historique importé pour l’instant.": p("No history file imported yet.", "Bisher wurde keine Verlaufsdatei importiert."),
  "Santé Connect n’est pas disponible sur ce téléphone (Android 9 ou plus avec l’application Santé Connect).":
    p("Health Connect is not available on this phone (Android 9 or later with the Health Connect app).", "Health Connect ist auf diesem Telefon nicht verfügbar (Android 9 oder neuer mit der Health-Connect-App)."),
  "TITAN a besoin d’une version plus récente de Santé Connect.": p("TITAN needs a more recent version of Health Connect.", "TITAN braucht eine neuere Version von Health Connect."),
  "Tes activités Garmin peuvent rejoindre ton journal après ton autorisation.": p("Your Garmin activities can join your journal once you authorise it.", "Deine Garmin-Aktivitäten können nach deiner Erlaubnis in dein Journal kommen."),
  "Facultatif : tes séances et tes pas enregistrés par ta montre ou une autre application.":
    p("Optional: your sessions and steps recorded by your watch or another app.", "Optional: deine Einheiten und Schritte, die deine Uhr oder eine andere App aufzeichnet."),
  "Se connecte depuis l’application Android.": p("Connects from the Android app.", "Wird in der Android-App verbunden."),
  "Ton accord dans TITAN est toujours là, mais Android n’accorde plus la lecture à TITAN : l’accès a été retiré dans Santé Connect, ou remis à zéro par Android après une longue inactivité. Rien n’est lu tant qu’il n’est pas rétabli.":
    p("Your consent in TITAN is still there, but Android no longer lets TITAN read: access was removed in Health Connect, or reset by Android after a long period of inactivity. Nothing is read until it is restored.",
      "Deine Zustimmung in TITAN besteht weiter, aber Android erlaubt TITAN das Lesen nicht mehr: Der Zugriff wurde in Health Connect entfernt oder von Android nach längerer Inaktivität zurückgesetzt. Bis er wiederhergestellt ist, wird nichts gelesen."),
  "Tu as autorisé l’import, mais la liaison avec Garmin n’est pas terminée.": p("You authorised the import, but the link with Garmin is not finished.", "Du hast den Import erlaubt, aber die Verbindung mit Garmin ist nicht abgeschlossen."),
  "Compte relié : Garmin n’a encore rien envoyé. Une activité arrive quand ta montre se synchronise avec Garmin Connect.":
    p("Account linked: Garmin has not sent anything yet. An activity arrives when your watch syncs with Garmin Connect.", "Konto verbunden: Garmin hat noch nichts gesendet. Eine Aktivität kommt an, wenn sich deine Uhr mit Garmin Connect synchronisiert."),
  "Aucune lecture réussie pour l’instant.": p("No successful reading yet.", "Bisher kein erfolgreiches Lesen."),
  // withdrawal lines
  "Aucune séance de cette source n’est dans ton journal.": p("No session from this source is in your journal.", "Keine Einheit aus dieser Quelle ist in deinem Journal."),
  "Tu peux autoriser de nouveau plus tard : rien de ce qui est déjà importé ne sera importé deux fois.":
    p("You can authorise again later: nothing already imported will be imported twice.", "Du kannst später erneut erlauben: Nichts bereits Importiertes wird doppelt importiert."),
};

const MONTHS: Record<string, number> = {
  "janv.": 0, janvier: 0, "févr.": 1, février: 1, mars: 2, "avr.": 3, avril: 3, mai: 4, juin: 5, "juil.": 6, juillet: 6,
  août: 7, "sept.": 8, septembre: 8, "oct.": 9, octobre: 9, "nov.": 10, novembre: 10, "déc.": 11, décembre: 11,
};
const MONTH = Object.keys(MONTHS).map((m) => m.replace(".", "\\.")).join("|");
/** A date as the module writes it: « 4 octobre » (day) or « 12 oct., 14:05 » (when). */
const DATE = `(\\d{1,2} (?:${MONTH})(?:,? (?:à )?\\d{1,2}:\\d{2})?)`;

/** The same moment in the app's language. The module gives no year: a leap year keeps 29 February. */
function date(fr: string): string {
  const m = new RegExp(`^(\\d{1,2}) (${MONTH})(?:,? (?:à )?(\\d{1,2}):(\\d{2}))?$`).exec(fr.trim());
  if (!m) return fr;
  const d = new Date(Date.UTC(2024, MONTHS[m[2]], Number(m[1]), m[3] ? Number(m[3]) : 12, m[4] ? Number(m[4]) : 0));
  const tag = getLocaleTag();
  return m[3]
    ? d.toLocaleString(tag, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" })
    : d.toLocaleDateString(tag, { day: "numeric", month: "long", timeZone: "UTC" });
}
const n = (v: string) => Number(v);
const count = (l: L, k: number, en: [string, string], de: [string, string]) => `${k} ${(l === "en" ? en : de)[k > 1 ? 1 : 0]}`;
const fixed = (l: L, fr: string) => FIXED[fr]?.[l] ?? fr;
/** « 2 séances déjà importées restent dans ton journal » and its singular, kept apart for withdrawal texts. */
const kept = (l: L, k: number) => l === "en"
  ? `${k} ${k > 1 ? "sessions already imported stay" : "session already imported stays"} in your journal`
  : `${k} ${k > 1 ? "bereits importierte Einheiten bleiben" : "bereits importierte Einheit bleibt"} in deinem Journal`;

type Rule = [RegExp, (l: L, m: RegExpExecArray) => string];
/** One rule per sentence of the module that carries a date or a count (source-center.js diagnose(), withdrawText()). */
const RULES: Rule[] = [
  [new RegExp(`^Le lot « (.+) » s’est arrêté à la ligne (\\d+) sur (\\d+)\\. Rouvre le même fichier : l’import reprend à cette ligne, sans rien importer deux fois\\.$`),
    (l, m) => l === "en" ? `The batch “${m[1]}” stopped at line ${m[2]} of ${m[3]}. Open the same file again: the import resumes at that line, without importing anything twice.`
      : `Das Paket „${m[1]}“ wurde bei Zeile ${m[2]} von ${m[3]} angehalten. Öffne dieselbe Datei erneut: Der Import wird an dieser Zeile fortgesetzt, ohne etwas doppelt zu importieren.`],
  [new RegExp(`^Le dernier lot a été retiré le ${DATE}\\.$`), (l, m) => l === "en" ? `The last batch was withdrawn on ${date(m[1])}.` : `Das letzte Paket wurde am ${date(m[1])} entfernt.`],
  [new RegExp(`^Dernier lot terminé le ${DATE} : (\\d+) séances? ajoutées?\\.$`),
    (l, m) => l === "en" ? `Last batch finished on ${date(m[1])}: ${count(l, n(m[2]), ["session added", "sessions added"], ["", ""])}.` : `Letztes Paket am ${date(m[1])} abgeschlossen: ${count(l, n(m[2]), ["", ""], ["Einheit hinzugefügt", "Einheiten hinzugefügt"])}.`],
  [new RegExp(`^Garmin a signalé(?: le ${DATE})? que TITAN n’a plus accès à tes activités \\(retrait dans Garmin Connect ou permission changée\\)\\. Plus rien n’est importé\\.(?: (\\d+) séances? déjà importées? rest(?:e|ent) dans ton journal : tu peux les archiver\\.)?$`),
    (l, m) => (l === "en" ? `Garmin reported${m[1] ? ` on ${date(m[1])}` : ""} that TITAN no longer has access to your activities (removed in Garmin Connect or permission changed). Nothing is imported any more.`
      : `Garmin hat${m[1] ? ` am ${date(m[1])}` : ""} gemeldet, dass TITAN keinen Zugriff mehr auf deine Aktivitäten hat (in Garmin Connect entfernt oder Berechtigung geändert). Es wird nichts mehr importiert.`)
      + (m[2] ? ` ${kept(l, n(m[2]))}${l === "en" ? ": you can archive them." : ": Du kannst sie archivieren."}` : "")],
  [new RegExp(`^Tu as retiré cette source(?: le ${DATE})?\\. Plus aucune séance n’est lue ni importée\\.(?: (\\d+) séances? déjà importées? rest(?:e|ent) dans ton journal : tu peux les archiver\\.)?$`),
    (l, m) => (l === "en" ? `You withdrew this source${m[1] ? ` on ${date(m[1])}` : ""}. No session is read or imported any more.` : `Du hast diese Quelle${m[1] ? ` am ${date(m[1])}` : ""} entfernt. Es wird keine Einheit mehr gelesen oder importiert.`)
      + (m[2] ? ` ${kept(l, n(m[2]))}${l === "en" ? ": you can archive them." : ": Du kannst sie archivieren."}` : "")],
  [new RegExp(`^La liaison avec Garmin s’est terminée le ${DATE} sans retrait de ton accord : relie Garmin de nouveau pour recevoir tes activités\\.$`),
    (l, m) => l === "en" ? `The link with Garmin ended on ${date(m[1])} without your consent being withdrawn: link Garmin again to receive your activities.` : `Die Verbindung mit Garmin endete am ${date(m[1])}, ohne dass deine Zustimmung entfernt wurde: Verbinde Garmin erneut, um deine Aktivitäten zu erhalten.`],
  [new RegExp(`^Dernière tentative le ${DATE} : (.+?)(?: Dernière réussite : ${DATE}\\.)?$`),
    (l, m) => (l === "en" ? `Last attempt on ${date(m[1])}: ${fixed(l, m[2])}` : `Letzter Versuch am ${date(m[1])}: ${fixed(l, m[2])}`)
      + (m[3] ? (l === "en" ? ` Last success: ${date(m[3])}.` : ` Letzter Erfolg: ${date(m[3])}.`) : "")],
  [new RegExp(`^La lecture du ${DATE} s’est arrêtée avant la fin : (\\d+) séances? confirmées?, (\\d+) non confirmées?\\. (?:(.+?) )?Reprends la même période : ce qui est déjà importé ne l’est pas deux fois\\.$`),
    (l, m) => l === "en"
      ? `The reading of ${date(m[1])} stopped before the end: ${count(l, n(m[2]), ["session confirmed", "sessions confirmed"], ["", ""])}, ${n(m[3])} not confirmed. ${m[4] ? `${fixed(l, m[4])} ` : ""}Resume the same period: what is already imported is not imported twice.`
      : `Das Lesen vom ${date(m[1])} wurde vor dem Ende abgebrochen: ${count(l, n(m[2]), ["", ""], ["Einheit bestätigt", "Einheiten bestätigt"])}, ${n(m[3])} nicht bestätigt. ${m[4] ? `${fixed(l, m[4])} ` : ""}Hole denselben Zeitraum nach: Bereits Importiertes wird nicht doppelt importiert.`],
  [new RegExp(`^(?:(Aucune lecture réussie pour l’instant\\.)|Dernière lecture réussie : ${DATE}\\.) La période du ${DATE} à aujourd’hui n’a pas été relue\\.(?: Avant le ${DATE}, Santé Connect ne peut plus rien donner : saisis ces séances ou importe leur fichier\\.)?$`),
    (l, m) => [
      m[1] ? fixed(l, m[1]) : l === "en" ? `Last successful reading: ${date(m[2])}.` : `Letztes erfolgreiches Lesen: ${date(m[2])}.`,
      l === "en" ? `The period from ${date(m[3])} to today has not been read again.` : `Der Zeitraum vom ${date(m[3])} bis heute wurde nicht erneut gelesen.`,
      m[4] ? (l === "en" ? `Before ${date(m[4])}, Health Connect can no longer give anything: enter these sessions or import their file.` : `Vor dem ${date(m[4])} kann Health Connect nichts mehr liefern: Gib diese Einheiten ein oder importiere ihre Datei.`) : "",
    ].filter(Boolean).join(" ")],
  [new RegExp(`^Lecture réussie le ${DATE} : rien de nouveau dans Santé Connect entre le ${DATE} et le ${DATE}\\.$`),
    (l, m) => l === "en" ? `Reading succeeded on ${date(m[1])}: nothing new in Health Connect between ${date(m[2])} and ${date(m[3])}.` : `Lesen am ${date(m[1])} erfolgreich: nichts Neues in Health Connect zwischen dem ${date(m[2])} und dem ${date(m[3])}.`],
  [new RegExp(`^Lecture réussie le ${DATE} : (\\d+) séances? reçues? entre le ${DATE} et le ${DATE}\\.$`),
    (l, m) => l === "en" ? `Reading succeeded on ${date(m[1])}: ${count(l, n(m[2]), ["session received", "sessions received"], ["", ""])} between ${date(m[3])} and ${date(m[4])}.`
      : `Lesen am ${date(m[1])} erfolgreich: ${count(l, n(m[2]), ["", ""], ["Einheit erhalten", "Einheiten erhalten"])} zwischen dem ${date(m[3])} und dem ${date(m[4])}.`],
  [new RegExp(`^Garmin n’a rien envoyé depuis le ${DATE} : soit aucune activité, soit ta montre ne s’est pas synchronisée avec Garmin Connect\\.$`),
    (l, m) => l === "en" ? `Garmin has sent nothing since ${date(m[1])}: either no activity, or your watch has not synced with Garmin Connect.` : `Garmin hat seit dem ${date(m[1])} nichts gesendet: Entweder gab es keine Aktivität, oder deine Uhr hat sich nicht mit Garmin Connect synchronisiert.`],
  [new RegExp(`^Dernière activité reçue : ${DATE}\\. (\\d+) activités? dans ton journal(?:, (\\d+) rattachées? à une séance déjà saisie)?\\.$`),
    (l, m) => l === "en"
      ? `Last activity received: ${date(m[1])}. ${count(l, n(m[2]), ["activity", "activities"], ["", ""])} in your journal${m[3] ? `, ${m[3]} linked to a session already entered` : ""}.`
      : `Letzte empfangene Aktivität: ${date(m[1])}. ${count(l, n(m[2]), ["", ""], ["Aktivität", "Aktivitäten"])} in deinem Journal${m[3] ? `, ${m[3]} mit einer bereits eingetragenen Einheit verknüpft` : ""}.`],
  [new RegExp(`^(\\d+) séances? déjà importées? rest(?:e|ent) dans ton journal, avec tes corrections et tes récompenses\\. « Archiver » les retire du journal sans les supprimer\\.$`),
    (l, m) => l === "en" ? `${kept(l, n(m[1]))}, with your corrections and rewards. “Archive” removes them from the journal without deleting them.`
      : `${kept(l, n(m[1]))}, mit deinen Korrekturen und Belohnungen. „Archivieren“ nimmt sie aus dem Journal, ohne sie zu löschen.`],
];

/** One text of the module in the app's language (French: unchanged). */
export function sourceText(fr: string | null | undefined): string {
  if (fr == null) return "";
  const l = getLocale();
  if (l === "fr") return fr;
  const lang = l as L;
  const known = FIXED[fr];
  if (known) return known[lang];
  for (const [re, make] of RULES) {
    const m = re.exec(fr);
    if (m) return make(lang, m);
  }
  return fr;
}

/** A date the module wrote (« 12 oct., 14:05 ») in the app's language. */
export const sourceDate = (fr: string | null | undefined) => (fr == null ? fr : getLocale() === "fr" ? fr : date(fr));

/** The diagnosis of one source with every text the screen shows in the app's language. `frLabel` keeps the module's own words of an
    action, which the screen compares (« Relire maintenant » reads, the other one resumes). */
export function localizeDiagnosis<D extends SourceDiagnosis>(d: D): D {
  if (getLocale() === "fr") return d;
  const x = d as D & Record<string, unknown>;
  return {
    ...d,
    name: sourceText(d.name),
    label: sourceText(d.label),
    detail: sourceText(d.detail),
    collect: sourceText(x.collect as string),
    replayNote: sourceText(x.replayNote as string),
    withdraw: x.withdraw == null ? x.withdraw : sourceText(x.withdraw as string),
    lastSuccessText: sourceDate(x.lastSuccessText as string | null),
    lastAttemptText: sourceDate(x.lastAttemptText as string | null),
    coverage: { ...d.coverage, rule: sourceText(d.coverage.rule), fields: d.coverage.fields.map((f) => ({ ...f, label: sourceText(f.label), note: f.note == null ? f.note : sourceText(f.note) })) },
    exclusions: d.exclusions.map((e) => ({ ...e, label: sourceText(e.label) })),
    actions: d.actions.map((a) => ({ ...a, frLabel: a.label, label: sourceText(a.label) })),
  };
}
