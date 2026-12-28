/* TITAN · Les mots de la page qui lit un carnet (lire-mon-carnet.html, mission F21), dans les trois langues. La page n'a ni compte ni réseau :
   elle porte ses textes avec elle. Exactitude : le sceau dit d'où vient le fichier et qu'il n'a pas changé ; jamais que la séance a eu lieu. */
(function (root) {
  "use strict";
  const fr = {
    langue: "Langue", titre: "Lire un carnet TITAN", intro: "Choisis ton fichier. Il s’ouvre sur cet appareil et ne part nulle part.",
    choisir: "Choisir un carnet", autre: "Choisir un autre carnet", deposer: "Tu peux aussi le déposer ici.", lecture: "Lecture du carnet…",
    garderTitre: "Lire sans réseau", garder: "Garder cette page", garderAide: "Garde cette page à côté de ton carnet. Elle s’ouvre même en avion.",
    etat: {
      scelle: ["Carnet intact", "TITAN l’a scellé le {le}. Rien n’a changé depuis."],
      modifie: ["Carnet modifié", "Son contenu a changé après l’enregistrement. TITAN ne garantit plus ce fichier. Il ne peut pas être réimporté."],
      libre: ["Carnet non scellé", "Il se lit normalement. Rien ne prouve qu’il vient de TITAN."],
      cle_inconnue: ["Sceau non reconnu", "Cette page ne connaît pas la clé de ce sceau. Elle ne peut rien affirmer. Essaie avec une page plus récente."],
      cle_retiree: ["Sceau qui n’est plus garanti", "TITAN ne fait plus confiance à la clé de ce sceau. Le carnet se lit normalement."],
    },
    prouve: "Le sceau prouve que ce fichier vient de TITAN et n’a pas changé. Il ne prouve pas que chaque séance a eu lieu.",
    erreur: {
      ABIME: ["Ce carnet est abîmé", "Le fichier est incomplet ou mal écrit. Essaie avec une autre copie."],
      AUTRE_FICHIER: ["Ce n’est pas un carnet TITAN", "Choisis le fichier enregistré depuis « Mon carnet »."],
      VERSION: ["Ce carnet est plus récent que cette page", "Ouvre la page de lecture sur titan-app.fr, puis réessaie."],
      TROP_GROS: ["Ce fichier est trop gros", "Un carnet pèse 30 Mo au plus."],
      TROP_PROFOND: ["Ce carnet est abîmé", "Sa forme n’est pas celle d’un carnet TITAN."],
      TROP_DE_SEANCES: ["Ce carnet a trop de séances", "Cette page en lit 20 000 au plus."],
    },
    carnet: "Carnet", depuis: "Dans TITAN depuis le {le}", niveau: "Niveau {n}", xp: "{n} XP", etabli: "Établi le {le}", appareil: "Fait avec les séances d’un seul appareil.",
    seances: ["{n} séance", "{n} séances"], corrigees: ["{n} corrigée", "{n} corrigées"], archivees: ["{n} archivée", "{n} archivées"], periode: "Du {de} au {a}",
    sante: "Avec des mesures de santé.", sansSante: "Sans mesures de santé.", vide: "Ce carnet ne contient aucune séance.",
    aventure: "Aventure", chronique: ["{n} moment", "{n} moments"], chapitre: "{monde}, chapitre {n}", atlasOuvert: "Atlas ouvert le {le}", balises: ["{n} balise allumée", "{n} balises allumées"],
    historique: "Reprise d’un ancien historique, sans XP", archivee: "Archivée", ecartee: "Mise de côté par TITAN", duree: "Durée", ressenti: "Ressenti", note: "Note", gagne: "XP gagnés",
    exercices: "Exercices", serie: "Série {n}", reps: "{n} répétitions", mesures: "Mesures", corrections: "Corrections", avant: "Le {le}, avant correction",
    champ: { sport: "Sport", debut: "Début", valeur: "Valeur", unite: "Unité", minutes: "Durée", note: "Note", archivee: "Archivée", exercices: "Exercices", mesures: "Mesures", ressenti: "Ressenti" },
    rien: "vide", oui: "oui", non: "non", min: "{n} min", sur10: "{n} sur 10", suite: "Voir la suite", reste: "Le fichier garde aussi des détails techniques. Un éditeur de texte les montre.", parKm: "Par kilomètre", liste: "Séances",
    autre_champ: { elevation: "Dénivelé", summary: "Résumé", tags: "Étiquettes", movingMinutes: "En mouvement", pauseMinutes: "Pauses", ascent: "Montée", descent: "Descente" }, km: "Kilomètre {n}",
  };
  const en = {
    langue: "Language", titre: "Read a TITAN logbook", intro: "Choose your file. It opens on this device and goes nowhere.",
    choisir: "Choose a logbook", autre: "Choose another logbook", deposer: "You can also drop it here.", lecture: "Reading the logbook…",
    garderTitre: "Read it offline", garder: "Keep this page", garderAide: "Keep this page next to your logbook. It opens even on a plane.",
    etat: {
      scelle: ["Logbook intact", "TITAN sealed it on {le}. Nothing has changed since."],
      modifie: ["Logbook modified", "Its content changed after it was saved. TITAN no longer vouches for this file. It cannot be imported again."],
      libre: ["Logbook not sealed", "It reads normally. Nothing proves that it comes from TITAN."],
      cle_inconnue: ["Seal not recognised", "This page does not know the key of this seal. It cannot say anything for sure. Try a more recent page."],
      cle_retiree: ["Seal no longer guaranteed", "TITAN no longer trusts the key of this seal. The logbook reads normally."],
    },
    prouve: "The seal proves that this file comes from TITAN and has not changed. It does not prove that each session took place.",
    erreur: {
      ABIME: ["This logbook is damaged", "The file is incomplete or badly written. Try another copy."],
      AUTRE_FICHIER: ["This is not a TITAN logbook", "Choose the file saved from “My logbook”."],
      VERSION: ["This logbook is more recent than this page", "Open the reading page on titan-app.fr, then try again."],
      TROP_GROS: ["This file is too large", "A logbook is 30 MB at most."],
      TROP_PROFOND: ["This logbook is damaged", "It does not have the shape of a TITAN logbook."],
      TROP_DE_SEANCES: ["This logbook has too many sessions", "This page reads 20,000 at most."],
    },
    carnet: "Logbook", depuis: "In TITAN since {le}", niveau: "Level {n}", xp: "{n} XP", etabli: "Made on {le}", appareil: "Made from the sessions of a single device.",
    seances: ["{n} session", "{n} sessions"], corrigees: ["{n} corrected", "{n} corrected"], archivees: ["{n} archived", "{n} archived"], periode: "From {de} to {a}",
    sante: "With health measures.", sansSante: "Without health measures.", vide: "This logbook contains no session.",
    aventure: "Adventure", chronique: ["{n} moment", "{n} moments"], chapitre: "{monde}, chapter {n}", atlasOuvert: "Atlas opened on {le}", balises: ["{n} beacon lit", "{n} beacons lit"],
    historique: "Brought back from an older history, without XP", archivee: "Archived", ecartee: "Set aside by TITAN", duree: "Duration", ressenti: "Effort felt", note: "Note", gagne: "XP earned",
    exercices: "Exercises", serie: "Set {n}", reps: "{n} reps", mesures: "Measures", corrections: "Corrections", avant: "On {le}, before the correction",
    champ: { sport: "Sport", debut: "Start", valeur: "Value", unite: "Unit", minutes: "Duration", note: "Note", archivee: "Archived", exercices: "Exercises", mesures: "Measures", ressenti: "Effort felt" },
    rien: "empty", oui: "yes", non: "no", min: "{n} min", sur10: "{n} out of 10", suite: "Show more", reste: "The file also keeps technical details. A text editor shows them.", parKm: "Per kilometre", liste: "Sessions",
    autre_champ: { elevation: "Elevation gain", summary: "Summary", tags: "Tags", movingMinutes: "Moving", pauseMinutes: "Pauses", ascent: "Climb", descent: "Descent" }, km: "Kilometre {n}",
  };
  const de = {
    langue: "Sprache", titre: "Ein TITAN-Heft lesen", intro: "Wähle deine Datei. Sie öffnet sich auf diesem Gerät und wird nirgendwohin gesendet.",
    choisir: "Heft auswählen", autre: "Anderes Heft auswählen", deposer: "Du kannst es auch hier ablegen.", lecture: "Heft wird gelesen…",
    garderTitre: "Ohne Netz lesen", garder: "Diese Seite behalten", garderAide: "Bewahre diese Seite neben deinem Heft auf. Sie öffnet sich auch im Flugzeug.",
    etat: {
      scelle: ["Heft unverändert", "TITAN hat es am {le} versiegelt. Seitdem hat sich nichts geändert."],
      modifie: ["Heft verändert", "Der Inhalt wurde nach dem Speichern geändert. TITAN steht nicht mehr für diese Datei ein. Sie kann nicht wieder importiert werden."],
      libre: ["Heft ohne Siegel", "Es lässt sich normal lesen. Nichts beweist, dass es von TITAN stammt."],
      cle_inconnue: ["Siegel nicht erkannt", "Diese Seite kennt den Schlüssel dieses Siegels nicht. Sie kann nichts bestätigen. Versuch es mit einer neueren Seite."],
      cle_retiree: ["Siegel nicht mehr garantiert", "TITAN vertraut dem Schlüssel dieses Siegels nicht mehr. Das Heft lässt sich normal lesen."],
    },
    prouve: "Das Siegel beweist, dass diese Datei von TITAN stammt und nicht geändert wurde. Es beweist nicht, dass jede Einheit stattgefunden hat.",
    erreur: {
      ABIME: ["Dieses Heft ist beschädigt", "Die Datei ist unvollständig oder falsch geschrieben. Versuch es mit einer anderen Kopie."],
      AUTRE_FICHIER: ["Das ist kein TITAN-Heft", "Wähle die Datei, die du unter „Mein Heft“ gespeichert hast."],
      VERSION: ["Dieses Heft ist neuer als diese Seite", "Öffne die Leseseite auf titan-app.fr und versuch es noch einmal."],
      TROP_GROS: ["Diese Datei ist zu groß", "Ein Heft hat höchstens 30 MB."],
      TROP_PROFOND: ["Dieses Heft ist beschädigt", "Es hat nicht die Form eines TITAN-Hefts."],
      TROP_DE_SEANCES: ["Dieses Heft hat zu viele Einheiten", "Diese Seite liest höchstens 20.000."],
    },
    carnet: "Heft", depuis: "Bei TITAN seit {le}", niveau: "Level {n}", xp: "{n} XP", etabli: "Erstellt am {le}", appareil: "Aus den Einheiten eines einzigen Geräts erstellt.",
    seances: ["{n} Einheit", "{n} Einheiten"], corrigees: ["{n} korrigiert", "{n} korrigiert"], archivees: ["{n} archiviert", "{n} archiviert"], periode: "Vom {de} bis {a}",
    sante: "Mit Gesundheitswerten.", sansSante: "Ohne Gesundheitswerte.", vide: "Dieses Heft enthält keine Einheit.",
    aventure: "Abenteuer", chronique: ["{n} Moment", "{n} Momente"], chapitre: "{monde}, Kapitel {n}", atlasOuvert: "Atlas geöffnet am {le}", balises: ["{n} Leuchtfeuer entzündet", "{n} Leuchtfeuer entzündet"],
    historique: "Aus einem älteren Verlauf übernommen, ohne XP", archivee: "Archiviert", ecartee: "Von TITAN zurückgestellt", duree: "Dauer", ressenti: "Empfundene Anstrengung", note: "Notiz", gagne: "Verdiente XP",
    exercices: "Übungen", serie: "Satz {n}", reps: "{n} Wiederholungen", mesures: "Messwerte", corrections: "Korrekturen", avant: "Am {le}, vor der Korrektur",
    champ: { sport: "Sportart", debut: "Beginn", valeur: "Wert", unite: "Einheit", minutes: "Dauer", note: "Notiz", archivee: "Archiviert", exercices: "Übungen", mesures: "Messwerte", ressenti: "Empfundene Anstrengung" },
    rien: "leer", oui: "ja", non: "nein", min: "{n} Min.", sur10: "{n} von 10", suite: "Mehr anzeigen", reste: "Die Datei enthält auch technische Details. Ein Texteditor zeigt sie.", parKm: "Pro Kilometer", liste: "Einheiten",
    autre_champ: { elevation: "Höhenmeter", summary: "Zusammenfassung", tags: "Schlagwörter", movingMinutes: "In Bewegung", pauseMinutes: "Pausen", ascent: "Aufstieg", descent: "Abstieg" }, km: "Kilometer {n}",
  };
  const api = { fr, en, de };
  root.TitanCarnetTextes = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
