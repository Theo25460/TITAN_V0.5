// Les mots plus longs que la ligne d'un petit téléphone en grand texte (320 px, 200 %), et la place de leur trait d'union : « | ».
// tools/lib/public-template.mjs y pose un trait d'union conditionnel (&shy;) dans le texte affiché, jamais dans le titre, la description
// ni les données structurées. Une forme plus longue du même mot en profite. tests/e2e/public-gabarits.e2e.mjs refuse un mot coupé sans trait d'union.
export const CESURES = {
  fr: ["rembour|sement", "synchro|nisation"],
  de: [
    "Analyse|ansichten", "Auf|bewahrungs|fristen", "Beispiel|formulierungen", "Besuchs|messung", "Datenbank|anbieter", "Datenschutz|behörde",
    "Datenschutz|entscheidungen", "Datenschutz|erklärung", "Daten|übertrag|barkeit", "Einwilligungs|entscheidung", "Einwilligungs|formular", "Fehler|meldungen", "Finger|abdruck",
    "Gesundheits|daten", "Gesundheits|zustand", "Heraus|forderungen", "Kontakt|nachrichten", "Nutzungs|bedingungen", "Nutzungs|statistiken",
    "Orientierungs|punkte", "Reichweiten|messung", "Routen|berechnung", "Selbst|einschätzung", "Server|funktionen", "Sicherungs|kopie", "Sicherheits|garantien", "Sicherheits|gründen",
    "Standard|vertrags|klauseln", "Synchro|nisierungen", "Trainings|tagebuch", "Übermitt|lungen", "Verant|wortlicher", "Verschlüs|selte", "Werbe|einstellungen", "Werbe|entscheidung", "Wochen|obergrenze",
    "Wieder|verwendbar", "Zahlungs|anbieter", "zusammen|gefasst",
  ],
};
