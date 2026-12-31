// German texts of the translated public pages (tools/build-public-i18n.mjs). MACHINE TRANSLATION of the French pages, not reviewed by a
// person. Same sources and rules as en.mjs: keep the meaning, figures and data categories of the French text; never add a fact.
// Glossary (mobile/src/i18n/glossary.ts): Einheit (Trainingseinheit), Trainingstagebuch, Basis, XP, Level, Credits, Abenteuer, Welt,
// Wächter, Quest, Chronik, Gilde, Seilschaft, Rekord, Ziel, offline, Synchronisierung, Kontolöschung, Werkstatt, Rückblick, Konto,
// Passwort, Datenschutz, Einwilligung, Berechtigung. Informal « du ».
import { ecran } from "../../lib/public-images.mjs";
import { ETAT } from "../../lib/etat-commercial.mjs";
import { prixPlus } from "../../lib/prix.mjs";

const PLUS_PRICE = prixPlus("de");

export default function de({ icon, cards, faq, E, C, typical, monthsTo, R, SUPPORT, layouts, table, frLink }) {
  const nb = (n) => n.toLocaleString("de-DE");
  const months = (m) => (m < 1.5 ? "wenigen Wochen" : m < 12 ? `${Math.round(m)} Monaten` : ((y) => (y === 1 ? "einem Jahr" : `${String(y).replace(".", ",")} Jahren`))(Math.round((m / 12) * 2) / 2));
  const chrome = {
    skip: "Zum Inhalt springen",
    brandHome: "TITAN, Startseite",
    mainNav: "Hauptnavigation",
    menu: "Menü",
    login: "Anmelden",
    open: "TITAN öffnen",
    start: "Loslegen",
    nav: { start: "Erste Schritte", support: "Hilfe", privacy: "Datenschutz", deletion: "Konto löschen" },
    foot: { help: "Hilfe", trust: "Vertrauen", terms: "Nutzungsbedingungen (auf Französisch)", notice: "Impressum (auf Französisch)", rules: "Community-Regeln (auf Französisch)", hub: "Vertrauenszentrum (auf Französisch)", french: "Auf Französisch", features: "Funktionen", levels: "Level und XP", changelog: "Neuigkeiten" },
    play: "Bei Google Play herunterladen",
    machine: "Die deutschen Seiten dieser Website sind eine maschinelle Übersetzung der französischen Seiten und wurden noch nicht von einem Menschen geprüft. Maßgeblich ist die französische Fassung.",
    copyright: "© 2026 TITAN. Website ohne Werbung. Screenshots mit Beispieldaten.",
    settingsLink: "Meine Datenschutz-Einstellungen (auf Französisch)",
    onThisPage: "Auf dieser Seite",
    inFrench: "auf Französisch",
    final: { h2: "Ohne Konto ausprobieren.", lead: "Wähle deine Sportart und trag deine erste Einheit ein, ohne Kreditkarte.", start: "Loslegen", login: "Ich habe ein Konto" },
  };
  const t = { ...chrome, chrome };
  const { docLayout, guideLayout, homeLayout } = layouts(t);
  const inFrench = "Die TITAN-Web-App und die übrigen Seiten dieser Website sind vorerst auf Französisch.";
  const legalNotice = (fr) => `<p class="pub-note" data-i18n-notice><strong>Hinweis zur Übersetzung.</strong> Diese Seite ist eine maschinelle Übersetzung des <a href="${fr}" hreflang="fr" lang="fr">französischen Originals</a> und wurde noch nicht von einem Menschen geprüft. Bei Abweichungen ist die französische Fassung maßgeblich.</p>`;
  const legalNav = `<nav class="pub-toc" aria-label="Dokumente"><a href="${R["/legal_privacy"]}">Datenschutz</a><a href="/legal_cgu" hreflang="fr">Nutzungsbedingungen (auf Französisch)</a><a href="/legal_mentions" hreflang="fr">Impressum (auf Französisch)</a><a href="/legal_hub" hreflang="fr">Vertrauenszentrum (auf Französisch)</a><a href="/regles-communaute" hreflang="fr">Community-Regeln (auf Französisch)</a><a href="${R["/supprimer-mon-compte"]}">Konto löschen</a></nav>`;
  const mail = `<a href="mailto:${SUPPORT}">${SUPPORT}</a>`;

  /* ------------------------------------------------------------------ Landing */
  const RANKS = { "Éclaireur": "Späher", "Légende": "Legende", "Sentinelle": "Wachposten", "Gardien": "Wächter", "Titan": "Titan" };
  const WORLDS = {
    aube: ["Das Tal der Morgenröte", "Neuen Schwung finden", "Der Steinerne Wächter"],
    marees: ["Der Archipel der Gezeiten", "Auf eigene Art erkunden", "Die Wächterin der Strömungen"],
    forge: ["Die Obsidian-Schmieden", "Deine Orientierung schärfen", "Der Glutschmied"],
    aurores: ["Die Zitadelle der Polarlichter", "Auf Dauer aufbauen", "Die Himmelswächterin"],
  };
  const homeFaq = faq([
    ["Ist das ein Trainingstagebuch oder ein Spiel?", "Zuerst ein Trainingstagebuch: deine Einheiten, deine Messwerte, deine Rekorde, mit ihrer Quelle. Der Fortschritt (Rang, Meisterschaft, Abenteuer) speist sich aus diesen echten Einheiten. Das Spiel gibt dir einen roten Faden; es ersetzt nie die Daten."],
    ["Wie werden XP berechnet?", `Aus der Anstrengung: die Minuten der Einheit, bis 90 voll gezählt, danach zur Hälfte, multipliziert mit der gefühlten Intensität. Eine typische Einheit von 45 Minuten bringt etwa ${typical.xp} XP. Die Obergrenzen sind für alle gleich: ${nb(E.DAILY_XP_CAP)} XP pro Tag und ${nb(E.WEEKLY_XP_CAP)} pro Woche. ${frLink("/niveaux-et-xp", "Alle Regeln", t)}.`],
    ["Was passiert, wenn ich eine Pause mache?", "Nichts geht verloren: weder Level noch Meisterschaft noch Abzeichen. Du wählst deinen Rhythmus (1 bis 7 aktive Tage pro Woche) und kannst eine Woche als Pause markieren. Keine Serie, die zusammenbricht, kein schlechtes Gewissen."],
    ["Sind meine Daten öffentlich?", "Nein. Alles ist standardmäßig privat. Freunde fragen nach deiner Einwilligung, Momente werden einzeln geteilt, und das öffentliche Profil bleibt aus, bis du es einschaltest. Niemals Gesundheitsdaten, Gewicht, GPS oder Notizen in der Community oder im öffentlichen Profil."],
    ["Funktioniert es offline?", "Ja. Eine ohne Netz gespeicherte Einheit bleibt auf deinem Handy und wird von selbst gesendet, sobald die Verbindung zurück ist. Die App lässt sich auf dem Startbildschirm installieren."],
    ["Kann man schummeln?", "Es bringt nichts. Belohnungen werden vom Server berechnet und gedeckelt, und eine Einheit, die mehr als 30 Tage nach ihrem Datum eingetragen wird, kommt ohne XP in deinen Verlauf. Dein Trainingstagebuch bleibt deins; der Fortschritt bleibt fair."],
  ], "Die Fragen, die man uns stellt");
  const FREE = [
    "Vollständiges Multisport-Trainingstagebuch: 260 Sportarten, Liste, Kalender, Bearbeitung, Export als CSV und JSON",
    "Rekorde mit ihrer Quelleinheit, datierte Ziele, Wochenrückblick",
    "Einfacher Monats- und Jahresrückblick mit einem Bild zum Teilen",
    "Deine letzten 4 Wochen im Vergleich mit den 4 davor, alle Sportarten oder eine Sportart",
    "Ränge, Level je Sportart, angepeilte aktive Tage, Sammlung",
    "Vier vollständige Kampagnen: 36 Kapitel, 4 Wächter",
    "Community: Freunde mit Einwilligung, Feed, Herausforderungen ohne Einsatz, gemeinsame Herausforderungen, Team",
    "Personalisierung: Rahmen, Kartenstile und Karten, verdient mit deinen Credits",
    "5 Routinen, Begleitung durch einen Coach, öffentliches Profil (optional)",
  ];
  const PLUS = [
    "Alles aus Klassisch, mit genau denselben Regeln für XP und Credits",
    "Vergleiche über 12 oder 26 Wochen, alle Sportarten oder eine Sportart",
    "Ausführliche Monats- und Jahresrückblicke je Sportart, mit Kalender und zusammengefasster CSV",
    "10 Vergleiche oder Rückblicke mit ihren Einstellungen gespeichert; nur du siehst sie",
    "20 benannte Routinen statt 5",
    "Vier weitere Stile für dein Profil und deine Bilder, solange das Abo läuft; du kannst sie auch kostenlos mit Sport verdienen",
    "Keine Werbung in der Android-App",
  ];
  const check = (items) => `<ul>${items.map((x) => `<li>${icon("check")}<span>${x}</span></li>`).join("")}</ul>`;
  const offers = `<div class="pub-grid cols-2">
  <article class="pub-card" data-availability="now"><h3>Gleich loslegen</h3><p>Probier es ohne Konto aus: dein Multisport-Trainingstagebuch und deine ersten Orientierungspunkte bleiben auf diesem Gerät. Leg danach kostenlos ein Konto an, um deine Einheiten auch anderswo wiederzufinden. Das Trainingstagebuch und seine Exporte brauchen kein TITAN+.</p></article>
  <article class="pub-card" data-availability="android"><h3>Die Abos</h3><p>TITAN+ und die Coach-Angebote kann man nur in der Android-App kaufen, über Google Play: Die Website verkauft nichts und zeigt keine Werbung. Alles unter „Klassisch“ ist jetzt verfügbar.</p></article>
</div><div class="pub-grid cols-2">
  <article class="pub-card" data-plan="coach"><p class="pub-eyebrow">Coach</p><h3>Begleite 5 Sportler.</h3><p class="pub-price">Preis wird von Google Play angezeigt</p>${check(["Du + 5 Sportler mit TITAN+ inklusive, solange sie mit dir verbunden sind", "Die ganze Coach-Suite: begleitete Sportler, Kalender, vorgeschlagene Einheiten, Nachrichten, Check-ins, Rückblicke", "TITAN+ für dich"])}</article>
  <article class="pub-card" data-plan="coach"><p class="pub-eyebrow">Coach Ultra</p><h3>Begleite 15 Sportler.</h3><p class="pub-price">Preis wird von Google Play angezeigt</p>${check(["Du + 15 Sportler mit TITAN+ inklusive, solange sie mit dir verbunden sind", "Genau dieselbe Suite wie Coach: Du bezahlst die Kapazität, nicht die Funktionen", "TITAN+ für dich"])}</article>
</div><p class="pub-fine">Ein TITAN+-Platz ist nur aktiv, solange der Sportler die Begleitung annimmt und das Angebot des Coachs aktiv ist; danach erhält der Sportler seine persönlichen Rechte zurück, ohne etwas von seinem Verlauf zu verlieren. Um Sportler zu begleiten, brauchst du ein Coach-Angebot: 5 mit Coach, 15 mit Coach Ultra; TITAN+ allein reicht nicht. Von einem Coach begleitet zu werden bleibt kostenlos. Ein Coach sieht keine privaten Daten ohne die Einwilligung des Sportlers, für jede geteilte Angabe. Der für dein Konto geltende Preis wird von Google Play vor jedem Kauf angezeigt.</p><div class="pub-grid cols-2">
  <article class="pub-card"><p class="pub-eyebrow">Klassisch</p><h3>Alles, was dich weiterbringt.</h3><p class="pub-price">0 € <small>ohne zeitliche Begrenzung</small></p>${check(FREE)}<a class="asc-btn asc-btn-secondary" href="/onboarding">Kostenlos loslegen</a></article>
  <article class="pub-card is-plus"><p class="pub-eyebrow">TITAN+</p><h3>Mehr Überblick über dein Training.</h3><p class="pub-price">${PLUS_PRICE.prix}</p>${check(PLUS)}<p class="pub-fine">${PLUS_PRICE.regle} Das Abo wird nur in der Android-App über Google Play abgeschlossen, das den Preis vor jedem Kauf anzeigt.</p></article>
</div>
<div class="pub-card"><p class="pub-eyebrow">Was TITAN+ nie ändert</p><p>Keine zusätzlichen XP, keine zusätzlichen Credits, keine angehobene Obergrenze, kein Vorsprung bei Wächtern, Ranglisten oder gemeinsamen Herausforderungen. Wir verkaufen keinen Fortschritt.</p></div>`;
  const home = {
    title: "TITAN — Kostenloses Trainingstagebuch für alle Sportarten",
    description: "Kostenlose Sport-App: ein Trainingstagebuch für 260 Sportarten, deine Statistiken, deine Rekorde und Fortschritt wie in einem Rollenspiel. Standardmäßig privat.",
    schema: [homeFaq.schema],
    gabarit: "vitrine accueil",
    body: homeLayout({
      h1: "Dein Sport.<br>Dein Aufstieg.",
      lead: "TITAN Ascent ist ein kostenloses Trainingstagebuch für alle Sportarten. Trag einen Lauf, eine Kletter- oder Krafteinheit in Sekunden ein. Sieh, was besser wird.",
      cta: "Meine erste Einheit eintragen",
      free: `Kostenlos, ohne Konto zum Ausprobieren. ${inFrench}`,
      atouts: ["260 Sportarten, jede mit ihren Messwerten", "Funktioniert offline", "Standardmäßig privat", "Kein Fortschritt zu kaufen"],
      sports: { id: "sports", h2: "Jede Sportart behält<br>ihre eigenen Messwerte.", lead: "Ein fehlender Wert bleibt fehlend: TITAN erfindet nichts, um ein Diagramm zu füllen.", body: cards([
      ["weight", "Krafttraining", "Übungen, Sätze, Gewichte, Wiederholungen, RIR. Wiederverwendbare Routinen, Fortschritt pro Übung und pro Variante."],
      ["run", "Laufen", "Distanz, Dauer auf die Sekunde, Pace und GPX-Import. Rekorde über 1, 5, 10, 21,1 und 42,2 km mit der Quelleinheit."],
      ["mountain", "Klettern", "Bouldern oder Route, französische Grade, Fontainebleau und V-Skala getrennt geführt. Versuche und Durchstiege."],
      ["wave", "Und 250 weitere", "Schwimmen, Padel, Yoga, Kampfsport, Ski… Jede Sportart hat ihre Familie, ihre Felder und ihre Messwerte."],
    ], 4) },
      adventure: { h2: "Vier Welten.<br>Dein Sport bringt sie wieder zum Leuchten.", lead: "Starte eine Kampagne vor deiner nächsten Einheit: Deine aktiven Tage können dann ihre Leuchtfeuer voranbringen. Neue Kapitel folgen deinen letzten aktiven Tagen. Der Wächter verlangt mindestens zwei verschiedene Tage und die zu Beginn festgelegte Anstrengung, höchstens 90 Minuten pro Tag." },
      faq: homeFaq,
      details: [
        { id: "angebote", summary: "Kostenlos und TITAN+: Angebote vergleichen", body: `<h3>Der Kern ist kostenlos. Für immer.</h3><p>TITAN+ unterstützt das Projekt mit mehr Routinen, ausführlichen Rückblicken und mehr Personalisierung. Die vier Welten gehören zum kostenlosen Angebot; kein Abo kauft Fortschritt.</p>${offers}` },
        { id: "kreislauf", summary: "Alles, was TITAN kann", body: `<h3>Planen. Bewegen. Verstehen. Und mit Lust wiederkommen.</h3><p>Jede Einheit dreht denselben Kreislauf, ohne überflüssigen Bildschirm zwischen dir und deinem Training.</p><ol class="pub-loop"><li><div><strong>Ich plane</strong><span>Deine Woche, Sportart für Sportart. Der Start zeigt dir, was heute geplant ist.</span></div></li><li><div><strong>Ich bewege mich</strong><span>Der Sport, den du liebst, in deinem Rhythmus. TITAN schreibt dir weder Pace noch Belastung vor.</span></div></li><li><div><strong>Ich trage ein</strong><span>In wenigen Sekunden, auch ohne Netz. Die Felder passen sich der Sportart an.</span></div></li><li><div><strong>Ich verstehe</strong><span>Der Wochenrückblick beantwortet echte Fragen, mit den Quelleinheiten.</span></div></li><li><div><strong>Ich komme voran</strong><span>Ränge, Level je Sportart, datierte Rekorde. Ein langer Fortschritt, nie gekauft.</span></div></li><li><div><strong>Die Welt reagiert</strong><span>Ein Leuchtfeuer geht an, ein Wächter weicht zurück, eine gemeinsame Herausforderung kommt voran.</span></div></li></ol>
    <h3>Keine Diagramme. Antworten.</h3><p>Jede Woche beantwortet TITAN die Fragen, die du dir wirklich stellst, und sagt, worauf die Antwort beruht.</p><div class="pub-grid cols-2">${[
      ["Komme ich voran?", "„5 h 20 in den letzten 4 Wochen, 40 Min. mehr als in den 4 davor.“"],
      ["Wohin geht meine Zeit?", "„Ausdauer macht über 12 Wochen 62 % deiner Zeit aus, danach Kraft (24 %).“"],
      ["Ist meine Woche anstrengend?", "„Belastung vergleichbar mit deinem Durchschnitt: nichts Ungewöhnliches.“"],
      ["Wird meine Pace besser?", "„Bei deinen Läufen von 8 bis 12 km 5:02 /km gegenüber 5:14 vor zwei Monaten.“"],
      ["Wird meine Kraft besser?", "„Kniebeuge mit Langhantel: bester Satz mit 85 kg × 5, gegenüber 80 kg × 5 im August.“"],
      ["Halte ich meine Sporttage ein?", "„3 aktive Tage von 3 geplanten, 6 gehaltene Wochen von den letzten 8.“"],
    ].map(([q, a]) => `<div class="pub-q"><strong>${q}</strong><span>${a}</span></div>`).join("")}</div><p class="pub-fine">Beispielformulierungen mit erfundenen Werten.</p>
    <h3>Fünf Ebenen. Keine ist käuflich.</h3>${cards([
      ["crown", "Die Ränge", `Sieben Ränge, vom ${RANKS["Éclaireur"]} bis zur ${RANKS["Légende"]}. Mit drei Einheiten von 45 Minuten pro Woche: ${RANKS.Sentinelle} in ${months(monthsTo(6))}, ${RANKS.Gardien} in ${months(monthsTo(10))}, ${RANKS.Titan} in ${months(monthsTo(25))}.`],
      ["target", "Das Level je Sportart", "Zehn Stufen pro Sportart, die Stunden <strong>und</strong> Wochen an Übung verlangen. Referenz: 160 Stunden über 90 Wochen."],
      ["calendar", "Die aktiven Tage", "Du wählst, wie viele aktive Tage du anpeilst. Eine Pausenwoche zählt weder für noch gegen dich. Keine toxische Serie."],
      ["compass", "Das Abenteuer", "Vier Welten, sechsunddreißig Leuchtfeuer, vier Wächter, die eher Beständigkeit als eine Heldentat verlangen."],
      ["star", "Die Sammlung", "Abzeichen, Meilensteine, Rekorde, Saisontitel, Rangrahmen: dein Weg, erzählt, ohne etwas aufzublasen."],
      ["shield", "Die Fairness", "Dieselben Obergrenzen für alle, Abonnenten eingeschlossen. Eine Einheit, die mehr als 30 Tage nach ihrem Datum eingetragen wird, kommt ohne XP ins Trainingstagebuch."],
    ], 2)}
    <h3>Das Abenteuer</h3><div class="pub-mondes">${ecran("/de/#aventure")}<div>${C.worlds.map((w) => `<article class="pub-world"><span class="pub-tier${w.tier === "plus" ? " plus" : ""}">${w.tier === "plus" ? "TITAN+" : "Kostenlos"}</span><h3>${WORLDS[w.id][0]}</h3><p>${WORLDS[w.id][1]}</p><p class="pub-fine">${WORLDS[w.id][2]}</p></article>`).join("")}</div></div>
    <h3>Mit anderen vorankommen. Ohne alles zu zeigen.</h3>${cards([
      ["send", "Der Feed", "Ein Rekord, ein Leuchtfeuer, eine starke Woche: Du entscheidest, was deine Freunde sehen, Beitrag für Beitrag. Sie können dich anfeuern."],
      ["flag", "Herausforderungen ohne Einsatz", "Unter Freunden, in Minuten Anstrengung oder in aktiven Tagen. Keine Credits im Spiel, höchstens 90 Minuten pro Tag gezählt."],
      ["mountain", "Gemeinsame Herausforderungen", "Eine Saison, ein Wächter, die ganze Community. Jede Minute Anstrengung zählt gleich, egal bei welcher Sportart."],
      ["group", "Team", "Ein gemeinsames wöchentliches Ziel an Anstrengung und ein Gesprächsfaden, ohne Eintrittskosten."],
      ["shield", "Mein Coach", "Der Sportler wählt den Zeitraum, die Sportart und die geteilten Details. Der Coach schlägt vor, er ändert nie das Trainingstagebuch."],
      ["lock", "Standardmäßig privat", "Freunde nur auf angenommene Anfrage, öffentliches Profil aus, Nutzungsstatistiken nur mit deiner Einwilligung mit deinem Konto verknüpft."],
    ], 2)}` },
      ],
    }),
  };

  /* ------------------------------------------------------------------ Erste Schritte */
  const start = guideLayout("/debuter-titan", {
    h1: "Dein erster Tag,<br>in zwei Minuten",
    lead: "Du musst nicht alles einstellen. Eine Sportart, eine Einheit, und TITAN kann dir schon helfen.",
    note: `<p class="pub-note">${inFrench} Auf titan-app.fr heißt der Start „Accueil“, Fortschritt „Progrès“ und Profil „Profil“.</p>`,
    sections: [
      ["willkommen", "1. Zwei Schritte", "<p>Deine Sportart, dann deine erste Einheit. Mehr fragt TITAN am Anfang nicht. Deine anderen Sportarten, deine Sporttage pro Woche und deinen Datenschutz stellst du später ein, wann du willst, in den Einstellungen. Du kannst ohne Konto ausprobieren: Alles bleibt auf deinem Gerät, klar als Entdeckung gekennzeichnet.</p>"],
      ["einheit", "2. Eintragen, was du wirklich gemacht hast", `<p>Wähle die Sportart, das Datum, dann die nützlichen Felder: Distanz und Dauer für einen Lauf, Übungen und Sätze beim Krafttraining, Grade beim Klettern. Eine echte Dauer ist mehr wert als eine erfundene Distanz.</p><p class="pub-note">Kein Netz? Speichere trotzdem: Die Einheit wird von selbst gesendet, sobald die Verbindung zurück ist.</p>`],
      ["basis", "3. Deinen Start lesen", "<p>Der Start zeigt immer nur eine wichtige Sache: die nächste sinnvolle Aktion, deine Woche im Vergleich zu deinen angepeilten Tagen und was sich seit deinem letzten Besuch verändert hat. Jede Empfehlung sagt, warum sie dir vorgeschlagen wird.</p>"],
      ["woche", "4. Deine Woche verstehen", "<p>Unter Fortschritt beantwortet der Rückblick konkrete Fragen: Komme ich voran, wohin geht meine Zeit, ist meine Woche anstrengend. Jede Antwort nennt die Einheiten, auf denen sie beruht.</p>"],
      ["konto", "5. Deine Einheiten behalten", "<p>Leg ein Konto an, wann du willst: Deine Entdeckungs-Einheiten können übernommen werden. Das Konto synchronisiert deine Geräte und macht deinen Fortschritt offiziell. Du kannst deine Daten jederzeit unter Profil exportieren oder löschen.</p>"],
    ],
    faqTitle: "Häufige Fragen",
    faqItems: [
      ["Was kostet das erste Ausprobieren?", "Nichts. Das Ausprobieren, das Trainingstagebuch, die Analysen, der Fortschritt und vier vollständige Kampagnen sind kostenlos, ohne Kreditkarte."],
      ["Kann ich TITAN auf meinem Handy installieren?", "Ja. Auf Android gibt es die App TITAN Ascent bei Google Play. Auf dem iPhone öffnest du die Website in Safari, dann „Teilen“ und „Zum Home-Bildschirm“. Beide funktionieren offline."],
    ],
  });

  /* ------------------------------------------------------------------ Hilfe (help centre, without the support form) */
  const subject = (topic) => `mailto:${SUPPORT}?subject=${encodeURIComponent(`TITAN — Hilfe — ${topic}`)}`;
  const topic = (id, title, lead, items, extra, actions) => `<section class="pub-section help-topic" aria-labelledby="help-${id}"><div class="pub-wrap">
        <div class="pub-head"><h2 id="help-${id}" tabindex="-1">${title}</h2><p class="pub-lead">${lead}</p></div>
        ${items.length ? `<div class="pub-faq">${items.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join("")}</div>` : ""}${extra}
        ${actions ? `<div class="pub-cta">${actions}</div>` : ""}
        <div class="pub-cta help-contact-row"><a class="asc-btn asc-btn-secondary" href="${subject(title)}">E-Mail an das Team</a><a class="asc-btn asc-btn-ghost" href="#help-categories">Zurück zu den Kategorien</a></div>
      </div></section>`;
  const HELP = {
    bug: ["Fehler oder technisches Problem", "Eine Einheit, die auf Übertragung wartet, Installation oder ein zu korrigierender Messwert.", [
      ["Meine Einheit zeigt „wartet auf Übertragung“: Ist sie verloren?", "Nein. Sie ist auf deinem Gerät gespeichert und wird von selbst gesendet, sobald das Netz zurück ist. Du findest sie oben unter Fortschritt. Trag sie nicht ein zweites Mal ein."],
      ["Warum hat diese Einheit keine XP gebracht?", "Drei mögliche Gründe: Die Tages- oder Wochenobergrenze war erreicht, die Einheit wurde mehr als 30 Tage nach ihrem Datum eingetragen (sie zählt dann als Verlauf), oder sie wartet noch auf die Bestätigung durch den Server."],
      ["Wie korrigiere oder lösche ich eine Einheit?", "Fortschritt, dann die Einheit: „Bearbeiten“ oder „Archivieren“. Analysen und Rekorde werden aktualisiert; die XP werden nicht erneut vergeben."],
      ["Wie installiere ich TITAN auf meinem Handy?", "Android: Installiere die App TITAN Ascent bei Google Play. Lieber die Website? In Chrome: Menü ⋮, dann „App installieren“. iPhone (Safari): Teilen-Taste, dann „Zum Home-Bildschirm“."],
    ]],
    account: ["Konto und Anmeldung", "Bestätigung, Passwort oder Zugang zu deinem Konto.", [
      ["Ich habe die Bestätigungs-E-Mail nicht bekommen.", "Sieh im Spam-Ordner nach und nutze dann „E-Mail erneut senden“ auf dem Anmeldebildschirm. Der Link führt dich direkt zum Rest der Registrierung."],
      ["Ich habe mein Passwort vergessen.", "Auf dem Anmeldebildschirm schickt dir „Passwort vergessen“ einen Link zum Zurücksetzen."],
    ]],
    plus: ["TITAN+ und Erstattung", "Abo, Zahlung oder Antrag auf Erstattung.", [
      ["Wie beende ich TITAN+?", "Das Abo wird in Google Play verwaltet, mit dem Google-Konto, das beim Kauf verwendet wurde: Beende die Verlängerung in deinen Google-Play-Abos; der Zugang bleibt bis zum Ende des bezahlten Zeitraums aktiv."],
    ]],
    data: ["Daten und Datenschutz", "Export, Löschung und persönliche Angaben.", [
      ["Wie exportiere oder lösche ich meine Daten?", "Einstellungen, Meine Daten: vollständiger JSON-Export, CSV-Export des Trainingstagebuchs, endgültige Löschung des Kontos."],
    ]],
    community: ["Community und Meldungen", "Blockieren, problematisches Verhalten oder Meldung.", [
      ["Jemand belästigt mich.", "Blockiere die Person in der Community (Menü des Freundes) und schreib uns dann mit dem angezeigten Namen und dem, was passiert ist."],
      ["Eine meiner Einheiten wurde ausgeschlossen oder mein Konto gesperrt, zu Unrecht.", `Du kannst widersprechen: Melde dich an und öffne dann die Seite ${frLink("/recours", "Widerspruch", t)}. Erkläre, was passiert ist; eine Person aus dem Team liest deine Anfrage und antwortet dir mit einer Notiz.`],
    ]],
  };
  const helpItems = Object.values(HELP).flatMap(([, , items]) => items);
  const helpSchema = faq(helpItems.map(([q, a]) => [q, a]), "").schema;
  const support = {
    title: "TITAN-Hilfe: Anmeldung, Hilfe und Kontakt zur Sport-App",
    description: "Hilfe zu TITAN, der App für dein Sporttraining: Anmeldung, wartende Einheiten, XP, TITAN+, Daten, Meldungen. Finde deine Antwort oder schreib dem Team.",
    schema: [helpSchema],
    body: `<header class="pub-page-head"><div class="pub-wrap"><h1>Hilfe</h1><p class="pub-lead">Die Hilfe zu TITAN, der App für dein Sporttraining. Wähle das Thema, das dich betrifft: Du findest dort die Antworten und die verfügbaren Aktionen und kannst danach dem Team schreiben, wenn du noch Hilfe brauchst.</p>
      <div class="pub-cta"><a class="asc-btn asc-btn-primary" href="#help-categories">Kategorie wählen</a><a class="asc-btn asc-btn-secondary" href="#help-contact">Kontakt</a></div><p class="pub-fine">${inFrench}</p></div></header>
      <section class="pub-section" aria-labelledby="help-categories"><div class="pub-wrap"><div class="pub-head"><h2 id="help-categories" tabindex="-1">Was brauchst du?</h2></div><nav class="pub-grid cols-3 help-topics" aria-label="Kategorie wählen">${Object.entries(HELP).map(([id, [title, lead]]) => `<a class="pub-card" href="#help-${id}"><h3>${title}</h3><p>${lead}</p></a>`).join("")}<a class="pub-card" href="#help-other"><h3>Andere Frage</h3><p>Eine Funktion verstehen oder eine andere Frage stellen.</p></a></nav></div></section>
      ${topic("bug", ...HELP.bug, "", `<a class="asc-btn asc-btn-secondary" href="${R["/debuter-titan"]}">Installation und erste Schritte</a>`)}
      ${topic("account", ...HELP.account, "", `<a class="asc-btn asc-btn-secondary" href="/login" hreflang="fr">Anmeldung öffnen</a>`)}
      ${topic("plus", ...HELP.plus, `<p class="pub-lead">Bei einem Kauf über Google Play folgt ein Antrag auf Erstattung zuerst dem Verfahren von Google Play (siehe die ${frLink("/legal_cgu", "Nutzungsbedingungen", t)}, § 4.4). Bei einem bezahlten, aber nicht freigeschalteten Zugang oder einem anderen Zahlungsproblem schreib dem Team. Eine Erstattung erfolgt nicht automatisch: Jeder Antrag wird geprüft.</p>`, "")}
      ${topic("data", ...HELP.data, "", `<a class="asc-btn asc-btn-secondary" href="${R["/supprimer-mon-compte"]}">Konto löschen</a><a class="asc-btn asc-btn-secondary" href="${R["/legal_privacy"]}">Datenschutzerklärung lesen</a>`)}
      ${topic("community", ...HELP.community, "", "")}
      ${topic("other", "Andere Frage", "Eine Funktion verstehen oder eine andere Frage stellen.", [], `<p class="pub-lead">Die Anleitungen können dir helfen, eine Funktion wiederzufinden. Wenn deine Frage offen bleibt, beschreib sie dem Team per E-Mail.</p>`, `<a class="asc-btn asc-btn-secondary" href="${R["/debuter-titan"]}">Erste Schritte</a>`)}
      <section class="pub-section" aria-labelledby="help-contact"><div class="pub-wrap"><div class="pub-head"><h2 id="help-contact" tabindex="-1">Dem Team schreiben</h2></div><div class="help-contact-copy">
        <p class="pub-lead">Der Link öffnet deine E-Mail-App mit dem gewählten Betreff. Nichts wird gesendet, bevor du die E-Mail selbst abschickst. Wenn sich keine App öffnet, kopiere die Adresse unten in dein E-Mail-Programm.</p>
        <p>${mail}</p>
        <p class="pub-fine">Beschreibe das Problem und was du tun wolltest. Schick niemals eine Kartennummer, ein Passwort, ein Token oder einen geheimen Schlüssel. Wenn du einen Screenshot anhängst, verdecke persönliche Angaben.</p>
      </div></div></section>`,
  };

  /* ------------------------------------------------------------------ Kontolöschung */
  const deletion = {
    gabarit: "legal",
    title: "TITAN-Konto und Daten löschen | TITAN",
    description: "So löschst du dein TITAN-Konto und deine Daten in der App oder per E-Mail: was sofort gelöscht wird, was aufbewahrt wird und wie lange.",
    body: docLayout("/supprimer-mon-compte", {
      nav: legalNav,
      h1: "Dein TITAN-Konto löschen",
      ref: "Version 15 des französischen Textes · aktualisiert am 29. Dezember 2026",
      body: `${legalNotice("/supprimer-mon-compte")}
<h2>In der App oder auf der Website</h2>
<ol><li>Melde dich bei TITAN an (Android-App oder <a href="/login" hreflang="fr">titan-app.fr</a>).</li><li>Öffne <strong>Profil</strong> und dann den Bereich <strong>Konto und Daten</strong> („Profil“, „Compte et données“ auf Französisch).</li><li>Wenn du eine Kopie behalten willst, wähle zuerst <strong>Alle meine Daten exportieren</strong>.</li><li>Wähle <strong>Mein Konto löschen</strong>, gib zur Bestätigung das auf dem Bildschirm angezeigte Wort ein (<strong>SUPPRIMER</strong> in der französischen Version) und bestätige.</li></ol>
<p>Die Löschung erfolgt sofort und endgültig: Sie kann nicht rückgängig gemacht werden.</p>
<h2>Wenn du dich nicht mehr anmelden kannst</h2>
<p>Schreib an ${mail} <strong>von der E-Mail-Adresse des Kontos</strong>, mit dem Betreff „Suppression de compte“ (Kontolöschung). Wir löschen das Konto und bestätigen es dir per E-Mail, spätestens innerhalb eines Monats.</p>
<h2>Wenn du TITAN+ abonniert hast</h2>
<p>Das Löschen des Kontos kündigt das Abo nicht. Wenn du in der Android-App abonniert hast, kündige es zuerst in <a href="https://play.google.com/store/account/subscriptions" rel="noopener">deinen Google-Play-Abos</a>, damit dir nichts mehr berechnet wird. Ein älteres, auf der Website abgeschlossenes Abo kündigst du bei dem auf deinem Beleg genannten Anbieter. Wenn du Coach bist, enden die TITAN+-Plätze deiner Sportler mit deinem Konto.</p>
<h2>Was sofort gelöscht wird</h2>
<ul><li>Dein Profil, deine Einheiten, deine Trainingsvorlagen und die Übungen, die du erstellt hast, deine Einstellungen des Labors und die Kennzahlen aus deinen Aufzeichnungen, deine Ziele, dein Fortschritt, deine Werkstatt-Stücke und deine Sammlung.</li><li>Deine Briefe an dich selbst, deine Lebenskapitel, deine beanspruchten gehaltenen Wochen, deine angesehenen freiwilligen Anzeigen und deine TITAN-LIVE-Welt (Ressourcen, Gebäude, Funde).</li><li>Dein Atlas-Spiel: deine Figur, deine Entscheidungen, deine Gegenstände, deine Zeichen, dein Schwung und das Protokoll deiner Züge.</li><li>Deine GPS-Strecken, deine persönlichen Orte, deine privaten Zonen und deine verfolgten Abschnitte, der technische Schlüssel deiner geteilten Strecken, deine auf dem Server gespeicherten Schritte, deine Verbindungen zu Health Connect und Garmin (die Garmin-Tokens werden gelöscht) und das Protokoll ihrer Synchronisierungen, deine Verlaufsimporte und ihre Berichte, die Nummer deiner Hefte.</li><li>Deine Freundschaften, deine Einladungslinks, deine Herausforderungen, deine Seilschaften und deine Wegtitel, deine Antworten auf Vorschläge, wieder gemeinsam aufzubrechen, deine Teilnahmen an privaten Club-Saisons und ihre Pausen, deine Teilnahmen an Begegnungen zwischen Clubs und deine Bewertungen, deine Antworten auf Club-Treffen, deine angegebene Anwesenheit und die Einheiten, die du ihnen zugeordnet hast, deine Nachrichten, deine Coaching-Verbindungen und deine Mitgliedschaft in einer Gilde (wenn du ihr Anführer warst, geht sie an das älteste Mitglied über).</li><li>Dein Platz in einer Seilschaft und deine Einladungen zu einer Seilschaft, deine vorgeschlagenen Ausflüge, deine Antworten auf Ausflüge und die Einheiten, die du damit verbunden hast, deine Antworten unter geteilten Einheiten, deine vorgeschlagenen Einheiten, deine Ergebnisse gemeinsamer Herausforderungen und dein Sportprofil.</li><li>Deine für einen Steinmann gewählten Messwerte, die Tage, an denen du sie notiert hast, und die Personen, denen du deine Zahl gezeigt hast.</li><li>Die Strecken, die du deinen Freunden mit deinen Beiträgen gezeigt hast.</li><li>Die Sendekennung deines Handys, deine Hinweis-Einstellungen und die vorbereiteten Hinweise.</li><li>Deine Hilfeanfragen, deine Widersprüche, deine Fehlermeldungen und deine Kontaktnachrichten.</li><li>Die technischen Kopien deiner Nachrichten im Audit-Protokoll.</li><li>Die auf deinem Gerät gespeicherten Daten deines Kontos.</li></ul>
<h2>Was ohne deine Identität aufbewahrt wird, und wie lange</h2>
${table("Tabelle", ["Daten", "Was bleibt", "Dauer"], [
  ["Nutzungsstatistiken", "anonyme Ereignisse", "13 Monate"],
  ["Technische Kopie der Abrechnungsereignisse", "technische Kennungen; der Inhalt des Ereignisses wird geleert, wenn das Konto gelöscht wird", "13 Monate"],
  ["Moderationsentscheidungen", "Art und Datum der Entscheidung und die vom Administrator geschriebene Begründung, ohne deine Identität", "24 Monate"],
  ["Administrationsprotokolle, Anti-Cheat-Signale, bearbeitete Meldungen", "Spuren ohne Identität", "12 Monate"],
  ["Merkzeichen des gelöschten Kontos", "ein Fingerabdruck seiner Kennung, das Datum und die Art der Löschung, ohne Namen und ohne E-Mail, damit eine Sicherung es nicht zurückbringt", "45 Tage"],
  ["Texte für einen Club oder eine Gilde (Name, Beschreibung, Treffen, Saisons, Trophäen)", "der Text, ohne Verbindung zu deinem Konto. Deine Ankündigungen werden gelöscht", "bleiben bei der Gruppe"],
  ["Empfehlungen und Verlosungen", "ein Code, ein Datum und Zahlen", "bleiben, ohne deine Identität"],
  ["Steine am Bau einer Seilschaft", "eine Summe, ohne Namen, ohne Datum und ohne Inschrift", "solange der Bau besteht"],
  ["Protokoll des Spielgleichgewichts (Beträge, Arten von Vorgängen)", "ohne Identität und ohne Text", "aufbewahrt: Es sichert die Fairness des Spiels für die anderen Spieler"],
])}
<p>Diese Fristen werden jeden Tag automatisch angewendet. Verschlüsselte Sicherungskopien, die jede Nacht erstellt und in der Europäischen Union aufbewahrt werden, enthalten dein Konto noch eine Zeit lang: Sie werden nach etwa 31 Tagen gelöscht. Sie dienen nur dazu, eine Störung oder einen Datenverlust zu beheben. Die technischen Sicherungen des Datenbankanbieters laufen nach dessen eigenem Zeitplan ab. Die Zahlung eines Abos liegt bei Google Play (oder, bei einem älteren Abo, bei dem auf deinem Beleg genannten Anbieter), das seine Daten nach seinen eigenen gesetzlichen Pflichten aufbewahrt. In der kostenlosen Version der Android-App liegen deine Werbeentscheidung und die Werbe-ID bei Google und in den Android-Einstellungen: Das Löschen des TITAN-Kontos löscht sie nicht. Du kannst diese ID in den Android-Einstellungen zurücksetzen oder löschen.</p>
<h2>Deine weiteren Rechte</h2>
<p>Auskunft, Export, Berichtigung, Widerspruch: siehe die <a href="${R["/legal_privacy"]}">Datenschutzerklärung</a>. Du kannst auch eine Beschwerde bei der CNIL (cnil.fr), der französischen Datenschutzbehörde, einreichen.</p>`,
    }),
  };

  /* ------------------------------------------------------------------ Datenschutzerklärung */
  const privacy = {
    gabarit: "legal",
    title: "Datenschutzerklärung | TITAN",
    description: "Welche Daten TITAN verarbeitet, warum, wie lange, wer sie sehen kann und wie du deine Rechte ausübst: standardmäßig privat, keine Werbung auf der Website.",
    body: docLayout("/legal_privacy", {
      nav: legalNav,
      h1: "Datenschutzerklärung",
      ref: "Version 35 des französischen Textes · aktualisiert am 29. Dezember 2026",
      body: `${legalNotice("/legal_privacy")}
<h2>1. Kurz gesagt</h2>
<ul><li>TITAN ist <strong>standardmäßig privat</strong>: Dein Trainingstagebuch, deine Notizen und deine Statistiken sind nur für dich sichtbar, solange du nichts anderes entscheidest.</li><li>Wir verkaufen keine Daten. <strong>Auf der Website wird keine Werbung geladen</strong>, aber die kostenlose Version der Android-App zeigt Werbung von Google AdMob: nur nachdem du das Einwilligungsformular von Google beantwortet hast, nie während einer Einheit und nie mit TITAN+ oder einem Coach-Angebot.</li><li>Nutzungsstatistiken werden nur mit deiner Einwilligung mit deinem Konto verknüpft; du kannst sie ganz ablehnen.</li><li>Du kannst alle deine Daten jederzeit unter Profil <strong>exportieren</strong> oder <strong>löschen</strong>.</li></ul>
<h2>2. Verantwortlicher</h2>
<p>Das TITAN-Team, ein unabhängiges Projekt von Théo und seinem Mitgründer. Kontakt für alle Fragen oder Anfragen zu deinen Daten: ${mail}.</p>
<h2>3. Verarbeitete Daten und Zwecke</h2>
${table("Tabelle", ["Kategorie", "Daten", "Wozu", "Rechtsgrundlage"], [
  ["Konto", "E-Mail, Kennung, angezeigter Name, gewählte Figur; wenn du dich mit Google anmeldest, der Name und die E-Mail-Adresse, die Google übermittelt; die Altersgruppe, die du angibst (13 oder 14 Jahre, oder 15 Jahre oder älter), die Version der Bedingungen, die du annimmst, und ihre Daten", "Konto anlegen, dich anmelden, dich anzeigen, das Mindestalter einhalten", "Erbringung des Dienstes"],
  ["Sport-Trainingstagebuch", "Sportart, Datum, Messwerte (Distanz, Dauer, Sätze, Gewichte, Grade), Empfinden, Notizen, Statistiken einer importierten Uhrendatei, GPX, TCX oder FIT (ihre Strecke wird nur gespeichert, wenn du es verlangst). Wenn du deinen Verlauf in der Android-App aus der Datei activities.csv eines Strava-Exports importierst: für jede frühere Einheit Datum, Sportart, Dauer, Distanz und die Kennung der Aktivität, die verhindert, dass sie zweimal importiert wird (die Datei wird auf deinem Handy gelesen und nicht gesendet)", "Trainingstagebuch, Rekorde, Analysen, Fortschritt", "Erbringung des Dienstes, auf deine Veranlassung"],
  ["Gesundheitsdaten (freiwillig)", "Die Herzfrequenz, als Durchschnitt einer Einheit oder für jeden Punkt einer aufbewahrten Strecke, die vorher und nachher notierten Beschwerden, der wöchentliche Check-in (Müdigkeit, Energie, Schlaf, Motivation); deine Einwilligung oder Ablehnung mit ihrem Datum", "Sie dir in deinem Trainingstagebuch zeigen; deinem Coach den Check-in zeigen, den du wählst", "Ausdrückliche Einwilligung, gesondert erfragt, jederzeit widerrufbar"],
  ["Schritte des Handys (Android, iPhone)", "Der TITAN-Schrittzähler liest den Sensor deines Handys (Android: Berechtigung „Körperliche Aktivität“; iPhone: Zugriff auf „Bewegung & Fitness“, ohne Apple Health). Die Schrittzahlen pro Tag bleiben auf deinem Handy; kein Schritt des TITAN-Zählers wird an unsere Server gesendet", "Deine Schritte und deinen Verlauf auf deinem Handy anzeigen", "Einwilligung (du schaltest den Zähler ein, du kannst ihn ausschalten)"],
  ["Health Connect (Android)", "Wenn du es verbindest: eine Schrittzahl pro Tag und, für die Trainingseinheiten, die du importieren möchtest (einzeln aus den letzten sieben Tagen, oder alle eines Zeitraums von höchstens 30 Tagen, wenn du eine Nachholung anforderst und bestätigst), die Art der Übung, Beginn und Ende; der Titel wird auf deinem Handy angezeigt, ohne gesendet zu werden. TITAN liest weder Herzfrequenz noch Schlaf, Kalorien, Gewicht oder Standort und schreibt nichts in Health Connect", "Deine Schritte auf allen deinen Geräten anzeigen (sie bringen weder XP noch Credits) und die von dir gewählten Einheiten in dein Trainingstagebuch übernehmen", "Einwilligung, jederzeit widerrufbar"],
  ["Garmin", "Wenn du Garmin verbindest: die mit deinem Konto verknüpfte Garmin-Kennung, verschlüsselte Zugriffstokens, Zusammenfassungen deiner Aktivitäten (Sportart, Datum, Dauer, Distanz). Wenn du die Garmin-Schritte, sofern verfügbar, gesondert erlaubst, erhält TITAN auch die Tagessumme und den Zeitraum der Messung. Keine Herzfrequenz, keine Schlafdaten und keine fortlaufenden Gesundheitsdaten werden gespeichert", "Deine Garmin-Aktivitäten nur einmal in dein Trainingstagebuch übernehmen und, wenn du es wählst, die Titan-Pfade mit deinen geprüften Schritten voranbringen", "Einwilligung, jederzeit widerrufbar (TITAN meldet sich auch bei Garmin ab)"],
  ["Standort (GPS)", "Während einer GPS-Einheit, die du startest: in der Android-App genauer Standort im Vordergrund, mit einer sichtbaren Benachrichtigung; auf der Website (Seite GPS-Ausflug) der Standort des Browsers, nur solange die Seite geöffnet ist, in diesem Browser aufbewahrt, bis du die Einheit speicherst. Die aufgezeichnete Strecke wird in deiner Streckenbibliothek aufbewahrt, streng privat: nie geteilt, Strecke für Strecke löschbar, mit deinem Konto exportiert und gelöscht (höchstens 3.000 Punkte und 200 Strecken). Eine Strecke kann den Namen tragen, den du ihr gibst, ihre Herkunft (aufgezeichnet, importiert oder geplant) und die Zahlen-Zusammenfassung des Ausflugs. Wenn die Funktion aktiviert ist, bewahrt eine Strecke auch deine Pausen auf, und du kannst die Strecke einer Uhrendatei aufbewahren lassen, mit dem, was sie für jeden Punkt enthält: Höhe, Trittfrequenz, Leistung, Runden und, nur mit deiner Einwilligung für Gesundheitsdaten, Herzfrequenz. Persönliche Orte: Name, Kategorie, Position und Notiz, die du eingibst, um einen Ort wiederzufinden (Wasserstelle, Unterstand, Fahrradwerkstatt…), höchstens 300 persönliche Orte, streng privat: nie geteilt, einzeln löschbar, mit deinem Konto exportiert und gelöscht. Wenn die Ausflugskarte aktiviert ist. Private Zonen: Name, Position und Radius der Orte, die du verbergen willst, höchstens fünf; TITAN entfernt sie aus jeder Strecke, die du teilst, und nimmt die Strecke zurück, die du schon in einem vorgeschlagenen Ausflug oder einer Herausforderung hinterlegt hattest, wenn eine neue Zone sie kreuzt. Ein technischer Schlüssel deines Kontos dient dazu, die Strecken, die du teilst, immer auf die gleiche Weise vorzubereiten. Verfolgte Abschnitte: Name, Sportart und Linie, höchstens dreißig, um deine Durchgänge zu vergleichen. Nur du siehst sie; sie lassen sich einzeln löschen und werden mit deinem Konto exportiert und gelöscht", "Distanz, Dauer und Höhenmeter der Einheit, und deine Strecke auf der Karte wiedersehen", "Einwilligung (Standortberechtigung), auf deine Veranlassung"],
  ["Fortschritt", "XP, Level, Credits, Meisterschaft, Rhythmus, Kampagnen, Abzeichen, Sammlung, angelegtes Aussehen", "Den Fortschritt betreiben und fair halten", "Erbringung des Dienstes; berechtigtes Interesse (Schutz vor Schummeln)"],
  ["Gedächtnis deiner Praxis (Android-App)", "Briefe an dich selbst: die Nachricht (höchstens 500 Zeichen), die gewählte Frist (3, 6 oder 12 Monate), das Zustelldatum und eine Momentaufnahme deiner Praxis beim Schreiben (Minuten Anstrengung und aktive Tage über 30 Tage). Lebenskapitel: der Titel, den du einem Zeitraum gibst (höchstens 60 Zeichen), und seine Daten. Beanspruchte gehaltene Wochen: die Woche, deine aktiven Tage, dein Rhythmus und die erhaltenen Credits", "Deinen Brief am gewählten Datum zustellen, deine Zeiträume in Zahlen erzählen, eine gehaltene Woche nur einmal gutschreiben", "Erbringung des Dienstes, auf deine Veranlassung"],
  ["Trainingsvorlagen und eigene Übungen (wenn die Funktion eingeschaltet ist)", "Trainingsvorlagen, die du behältst: ihr Name, ihre Sportarten, ihre Übungen und was du planst (Sätze, Wiederholungen, Gewichte, Dauer, Distanzen, Pausen). Was du geplant hattest, bleibt auch in der eingetragenen Einheit. Übungen, die du erstellst: ihr Name, der Muskel, das Gerät und deine Notiz (höchstens 200 Zeichen)", "Deine Einheiten vorbereiten und auf jedem deiner Geräte wiederfinden", "Erbringung des Dienstes, auf deine Veranlassung"],
  ["Leistungslabor (wenn die Funktion eingeschaltet ist)", "Einstellungen des Labors: die Reihenfolge deiner Analysen, die Analysen, die du zusammenstellst, und deine Worte für deinen Bericht (höchstens 600 Zeichen). Kennzahlen aus deinen Aufzeichnungen: Distanzen, Dauer, Steigungen, Leistung und, nur mit deiner Einwilligung zu Gesundheitsdaten, Herzfrequenz; keine Position. Der PDF-Bericht wird auf deinem Gerät geschrieben und nicht gesendet", "Deine Fragen zu deinem Training beantworten und deine Einstellungen auf jedem deiner Geräte wiederfinden", "Erbringung des Dienstes, auf deine Veranlassung; ausdrückliche Einwilligung für die Herzfrequenz"],
  ["Freiwillige Anzeige in der Werkstatt (iPhone-App, wenn die Funktion eingeschaltet ist)", "Für jedes bis zum Ende angesehene Video: die Kennung der Ansicht und der Platz, die Google übermittelt, das Datum, das Ergebnis und die erhaltenen Credits", "Eine Ansicht nur einmal gutschreiben, höchstens drei am Tag", "Erbringung des Dienstes, auf deine Veranlassung"],
  ["Nachverfolgung der Synchronisierungen", "Für Health Connect und Garmin: das Datum jedes Lesevorgangs oder jeder empfangenen Sendung, der gelesene Zeitraum, sein Ergebnis (erfolgreich, ohne neue Einheit, unterbrochen, fehlgeschlagen oder abgelehnt, mit seinem Code), die Zahl der gelesenen, importierten, zugeordneten, bereits vorhandenen oder mit ihrem Grund ausgeschlossenen Einheiten, und wer den Zugang entzogen hat (du oder der Anbieter). Keine Werte von Einheiten über die des Trainingstagebuchs hinaus. Die letzten 60 Lesevorgänge jeder Quelle werden aufbewahrt", "Dir im Quellen-Center zeigen, wo eine Quelle stehen geblieben ist, den fehlenden Zeitraum nachholen, ohne etwas zweimal zu importieren", "Erbringung des Dienstes, auf deine Veranlassung"],
  ["Fehlerbericht (App, nur wenn du auf „Bericht senden“ tippst)", "Das System (Android oder iPhone), die TITAN-Version, der Name des Bildschirms und die Art des Fehlers. TITAN zählt, wie oft am Tag derselbe Fehler gemeldet wird. Weder Konto noch Nachricht noch Einheit werden darin gespeichert", "Einen Bildschirm finden und reparieren, der nicht angezeigt wird", "Einwilligung (du tippst auf die Schaltfläche)"],
  ["Verlaufsimporte", "Verlaufsimporte: Name und Fingerabdruck der importierten Datei, ihr Format, ihre Zeilenzahl, das Ergebnis jeder Zeile (hinzugefügt, einer bereits im Trainingstagebuch vorhandenen Einheit zugeordnet, bereits importiert oder mit ihrem Grund ignoriert), das Enddatum und, wenn du ihn zurückziehst, was das Zurückziehen bewirkt hat. Die Datei selbst wird nicht aufbewahrt", "Einen unterbrochenen Import fortsetzen, dir seinen Bericht auf jedem Gerät zeigen, einen Stapel zurückziehen, ohne deine anderen Einheiten oder deine Korrekturen anzutasten", "Erbringung des Dienstes, auf deine Veranlassung"],
  ["Mein Heft (sobald die Funktion offen ist)", "Mein Heft: eine zufällige Nummer deines Kontos und ihr Datum, eingetragen in die Hefte, die TITAN für dich versiegelt. Um eines zu versiegeln, liest TITAN deine Einheiten und ihre Korrekturen, deine Notizen, deinen Anzeigenamen, dein Level und dein Abenteuer, schreibt die Datei, signiert sie und behält keine Kopie. Deine Gesundheitswerte kommen nur hinein, wenn du es verlangst", "Dir eine Datei geben, die ohne TITAN lesbar ist, zeigen, ob sie geändert wurde, ein Heft deines Kontos beim erneuten Import erkennen", "Erbringung des Dienstes, auf deine Veranlassung"],
  ["Live-Einheit (TITAN LIVE, nur wenn sie für dein Konto freigeschaltet ist)", "Das Protokoll der live erlebten Einheit, an die Einheit angehängt: Sportart und Weg, gewählte Absicht, aktive Minuten, während der Einheit eingegebene Orientierungspunkte (sportartspezifische Zähler; Beschwerden vorher und nachher, wenn du sie angibst), erledigte Missionen, Distanz und Höhenmeter, wenn die Einheit per GPS verfolgt wird. Deine Welt: Ressourcen, Gebäude des Basislagers und Funde", "Eine kosmetische Welt mit deinen Einheiten voranbringen, ohne XP und Credits", "Erbringung des Dienstes, auf deine Veranlassung"],
  ["Atlas (wenn die Funktion eingeschaltet ist)", "Dein Spiel: das Aussehen deiner Figur (Umhang, gezeichnete Gehhilfe, Name, wenn du einen schreibst), deine Entscheidungen, die geöffneten Orte, die gefundenen Gegenstände, die Zeichen, die du hinterlässt, und das Protokoll deiner Züge. Dein Schwung: die aktiven Tage jeder Woche, aus deinen Einheiten gezählt. Die Gehhilfe ist eine Wahl der Zeichnung: TITAN schließt daraus nichts über dich", "Dich das Abenteuer spielen und es auf jedem deiner Geräte wiederfinden lassen", "Erbringung des Dienstes, auf deine Veranlassung"],
  ["Community", "Freundescode, Anfragen, Freundschaften, Blockierungen, geteilte Momente, Anfeuerungen, Herausforderungen (einschließlich einer Herausforderung, die über einen von dir gesendeten Link geöffnet wird: Die Person, die sie annimmt, nimmt teil, ohne dein Freund zu werden), TITAN Duo und sein Ergebnis, persönliche Einladungslinks, die du erstellst (Daten und Status, nie der Link selbst), Seilschaften der Großen Seilschaft und erhaltene Wegtitel, Vorschläge, nach einer Seilschaft wieder gemeinsam aufzubrechen, und deine Antworten (annehmen oder ablehnen), Teilnahmen an Expeditionen, Saisons und gemeinsamen Quests, Gilde und Nachrichten, Clubs und Ankündigungen, private Club-Saisons (deine gewählte Teilnahme, deine Pausen, dein Austritt und deine gezählten aktiven Tage; die Saisons, die du organisierst, wenn du den Club verwaltest; die anderen Mitglieder sehen nur Summen, ab 3 Teilnehmenden), Begegnungen zwischen Clubs (deine gewählte Teilnahme, dein Austritt, deine bis zu deinem Anteil gezählten aktiven Tage und deine Meinung zum Ergebnis; die Begegnungen, die du vorschlägst, annimmst oder ablehnst, wenn du den Club verwaltest; dein Club sieht nur seine Summen und der andere Club nur den Namen deines Clubs, seine Teilnehmerzahl und seine Quote, ab 3 Teilnehmenden und jede Nacht festgeschrieben), Club-Treffen (deine Antworten, der Platz, auf den du wartest, wenn es voll ist, deine Erinnerungen, wenn du sie anforderst, deine angegebene Anwesenheit und, nur wenn du es wählst, die Einheit aus deinem Trainingstagebuch, die du der Bilanz zuordnest; die Treffen, die du organisierst, wenn du den Club verwaltest; die Mitglieder sehen nur die Zahl der Antworten, nur Administratoren sehen, wer was geantwortet hat, der genaue Ort wird nur denen gezeigt, die kommen, zögern oder auf einen Platz warten, und die Bilanz gibt Summen erst ab 3 zugeordneten Einheiten), Fraktion, Tagesziel, Abstimmungen", "Soziale Funktionen und Moderation", "Erbringung des Dienstes; berechtigtes Interesse (Sicherheit)"],
  ["Seilschaft (wenn die Funktion eingeschaltet ist)", "Dein Platz in einer Seilschaft von 2 bis 10 Personen: deine aktiven Tage der Woche, deine gelegten Steine am gemeinsamen Bau, deine Pausenwochen, die Inschrift oder der Schmuck, den du wählst, die Einladungen zu einer Seilschaft, die du sendest oder erhältst. Die Mitglieder sehen deine Tage, nie deine Dauer oder deine Distanzen. Während einer Pause lesen sie „In der Hütte“: Nur du siehst, bis wann. Das Wort, das du deinen Kontakten auf einem Steinmann des Atlas hinterlassen willst", "Zusammen etwas bauen", "Erbringung des Dienstes, auf deine Initiative"],
  ["Steinmann und gewählter Messwert (wenn die Funktion eingeschaltet ist)", "Die Sportart und der Messwert, die du vier Wochen lang notieren willst, die Tage, an denen du ihn notiert hast, und ein Wort: notiert, erreicht oder verbessert. Die Mitglieder deiner Seilschaft lesen deine Sportart, deinen Messwert und dieses Wort. Deine Zahl wird hier nur für die Personen gespeichert und gezeigt, die du einzeln auswählst; sie wird gelöscht, sobald du sie zurücknimmst. Kein Gewicht, keine Kalorien, kein Körpermaß", "Gemeinsam in verschiedenen Sportarten vorankommen", "Erbringung des Dienstes, auf deine Initiative"],
  ["Strecke, die du deinen Freunden zeigst (wenn die Funktion eingeschaltet ist)", "Nur wenn du „Montrer le tracé“ (Strecke zeigen) einschaltest, das bei jedem neuen Teilen ausgeschaltet ist und Konten vorbehalten bleibt, die 15 Jahre oder älter angeben: eine Zeichnung, die unser Server aus der aufgezeichneten Strecke erstellt. Sie enthält weder Ort noch Maßstab, weder Uhrzeit noch Höhe, und deine privaten Zonen sind immer daraus entfernt. „Cacher le point de départ“ (Startpunkt verbergen) ist vorab angehakt: Auch mindestens 300 m rund um Start, Ziel und jeden Halt von fünf Minuten oder mehr sind entfernt, und deine Beiträge zu diesem Ausflug nennen Distanz, Dauer und Pace des sichtbaren Teils. Dein Start ist auf der Zeichnung verborgen, aber nicht unauffindbar: Deine Gruppe und deine Herausforderungen lesen deine echten Distanzen und Zeiten, dein öffentliches Profil auch, wenn du dort deine Summen zeigst, und mit der Zeit könnte ein sehr aufmerksamer Mensch erraten, wo du startest. Nimmst du den Haken weg, sehen deine Freunde die Strecke mit Start und Ziel. Die aufgezeichnete Strecke wird nie an deine Freunde gesendet. Du kannst die Zeichnung jederzeit zurücknehmen. Wer die Gegend gut kennt, kann einen Weg an seiner Form erkennen", "Deinen Freunden einen Ausflug zeigen", "Erbringung des Dienstes, auf deine Initiative"],
  ["Ausflüge (wenn die Funktion eingeschaltet ist)", "Ausflüge, die du vorschlägst: Sportart, Gegend, Tag, Uhrzeit, Dauer, Tempo und Zahl der Plätze, von den eingeladenen Personen gelesen. Der genaue Ort, deine Notiz und die Strecke werden nur denen gezeigt, die mitkommen. Deine Antwort auf einen Ausflug und die Einheit, die du damit verbinden willst", "Einen Ausflug unter Bekannten organisieren", "Erbringung des Dienstes, auf deine Initiative"],
  ["Antworten und gemeinsame Herausforderungen (wenn die Funktion eingeschaltet ist)", "Antworten, die du unter eine geteilte Einheit schreibst (höchstens 280 Zeichen), Einheiten, die du einem Kontakt vorschlägst, und die Antwort darauf, gemeinsame Herausforderungen: Sportart, Dauer, dein Ergebnis und die Einheit, aus der es stammt. Bei einer Herausforderung auf derselben Strecke wird deine Zeit nur gezeigt, wenn du es verlangst", "Einander anfeuern und herausfordern", "Erbringung des Dienstes, auf deine Initiative"],
  ["Sportprofil (freiwillig, wenn die Funktion eingeschaltet ist)", "Sportprofil: bis zu sechs Sportarten, dein Rhythmus, was du suchst und eine Region, die du schreibst, nie eine Position. Es ist am Anfang privat: Du entscheidest, ob deine Kontakte es sehen. Eine weitere Wahl, am Anfang ebenfalls aus, vergleicht deine Regelmäßigkeit mit ihrer, mit höchstens fünf Tagen pro Woche", "Unter deinen Kontakten Leute finden, mit denen du dich bewegst", "Einwilligung, jederzeit widerrufbar"],
  ["Hinweise auf dem Handy (App, wenn du sie erlaubst)", "Eine Sendekennung für dein Handy, sein System und deine Sprache; die gewählten Anlässe und die Zahl der Hinweise pro Tag; für jeden Hinweis Anlass und Datum. Der Hinweis enthält weder Namen noch Nachricht noch Einheit", "Dir eine Antwort, eine Einladung oder einen Ausflug melden", "Einwilligung, widerrufbar in TITAN oder auf deinem Handy"],
  ["Coaching", "Einladungen (Fingerabdruck des Codes), Verbindungen, gewählter Umfang, Vorschläge und ihr Status, Nachrichten der Begleitung, Einheitsvorlagen des Coachs, wöchentliche Check-ins des Sportlers (Müdigkeit, Energie, Schlaf und Motivation von 1 bis 5 bewertet, kurze Notiz), die nur an den Coach übermittelt werden, wenn der Sportler es wählt", "Begleitung zwischen einem Sportler und seinem Coach", "Erbringung des Dienstes, mit der ausdrücklichen Einwilligung des Sportlers"],
  ["Öffentliches Profil", "Nur die Blöcke, die du einschaltest (Name, Level, Summen, Sportarten, Auszeichnungen)", "Sportlerkarte, über einen Link erreichbar", "Einwilligung (standardmäßig aus)"],
  ["TITAN+", "Abo-Kennungen und Kauf-Token (Google Play; früherer Anbieter für bestehende Rechte), Produkt, Status, Test oder geprüfter Kauf, Verlängerungs- oder Enddaten", "Den Kauf serverseitig prüfen, Zugangsrechte aktivieren, wiederherstellen und verwalten", "Vertragserfüllung"],
  ["Hilfe", "Kategorie, Nachricht, Antwort-E-Mail-Adresse und, wenn du sie beifügst, technische Angaben (System, Browser, Geräteart, Netzzustand)", "Deine Anfrage beantworten und ihre Bearbeitung verfolgen", "Erbringung des Dienstes; rechtliche Verpflichtung für die Ausübung deiner Rechte"],
  ["Werbung (Android-App, kostenlose Version, seit Version 2.0)", "Deine Auswahl im Einwilligungsformular von Google und, je nach dieser Auswahl, die Werbe-ID des Handys, die IP-Adresse (aus der Google einen ungefähren Standort ableiten kann), technische Daten des Geräts und deine Interaktionen mit der Werbung, verarbeitet von Google AdMob. TITAN liest diese Kennung nicht und fragt keine Werbung für ein Konto an, das nicht 15 Jahre oder älter angegeben hat", "Die Werbung des kostenlosen Angebots anzeigen und ihre Anzahl begrenzen", "Einwilligung, eingeholt über das Formular von Google"],
  ["Nutzungsstatistiken", "Produktereignisse (Liste in §6), Seite, Datum", "TITAN verbessern", "Einwilligung oder anonyme Messung ohne Kennung"],
  ["Sicherheit", "Technische Protokolle, IP-Adresse bei unseren Dienstleistern, Meldungen (Grund, deine Erläuterung, Kopie des gemeldeten Inhalts)", "Konten schützen, Betrug verhindern", "Berechtigtes Interesse"],
])}
<h2>4. Wer was sieht</h2>
${table("Tabelle", ["Daten", "Du", "Deine angenommenen Freunde", "Coach (wenn du es erlaubst)", "Öffentliches Profil (wenn eingeschaltet)"], [
  ["Einheiten und Messwerte", "Ja", "Nein", "Je nach deinem Umfang", "Nein (nur Summen, wenn gewählt)"],
  ["Notizen zu Einheiten", "Ja", "Nein", "Nur wenn du es erlaubst", "Nie"],
  ["Level, Aktivität der Woche", "Ja", "Je nach deinen Datenschutzeinstellungen", "—", "Wenn du es einschaltest"],
  ["Momente", "Ja", "Die, die du teilst", "—", "Nein"],
  ["Belastungsnote (von 1 bis 10)", "Ja", "Nein", "Nur wenn du es erlaubst, für jeden Coach einzeln", "Nie"],
  ["Wöchentlicher Check-in (Müdigkeit, Energie, Schlaf, Motivation)", "Ja", "Nein", "Nur der Check-in, den du teilen willst", "Nie"],
  ["Herzfrequenz, Beschwerden, Gewicht, GPS", "Ja (wenn eingegeben)", "Nie", "Nie", "Nie"],
  ["Trainingsvorlagen und eigene Übungen", "Ja", "Nie", "Nie", "Nie"],
  ["Leistungslabor", "Ja", "Nie", "Nie", "Nie"],
  ["Aktive Tage und Steine deiner Seilschaft", "Ja", "Nur die Mitglieder deiner Seilschaft", "Nein", "Nie"],
  ["Zahl des für den Steinmann gewählten Messwerts", "Ja", "Nur die Personen, die du einzeln auswählst", "Nein", "Nie"],
  ["Zeichnung eines Ausflugs, ohne Ort und Maßstab", "Ja", "Nur mit einem Beitrag, bei dem du es gewählt hast", "Nein", "Nie"],
  ["Genauer Ort und Strecke eines Ausflugs, den du vorschlägst", "Ja", "Nur die, die mitkommen", "Nein", "Nie"],
  ["Sportprofil, Regelmäßigkeit", "Ja", "Wenn du es einschaltest", "Nein", "Nie"],
  ["Briefe an dich selbst, Lebenskapitel, TITAN-LIVE-Welt, Atlas", "Ja", "Nie", "Nie", "Nie"],
])}
<p>Die Einstellungen findest du unter Profil &gt; Einstellungen und Profil &gt; Öffentliches Profil. Eine geänderte Einstellung gilt für die folgenden Abrufe; sie kann nicht löschen, was eine Person bereits gesehen hat.</p>
<h2 id="sante">5. Sport- und Gesundheitsdaten</h2>
<p>Dein Trainingstagebuch kann Informationen über deine körperliche Verfassung verraten. Sie dienen nur deinem Trainingstagebuch, deinen Analysen und deinem Fortschritt. Sie werden nie für Werbung verwendet, nie verkauft und nie in den sozialen Bereichen angezeigt. Vermeide es, Diagnosen, Behandlungen oder medizinische Dokumente in die Notizen einzutragen. TITAN ist kein Medizinprodukt.</p>
<p><strong>Drei freiwillige Angaben sind Gesundheitsdaten</strong>: die Herzfrequenz, von dir notiert oder aus einer Uhrendatei gelesen, die vor und nach einer Einheit notierten Beschwerden und der wöchentliche Check-in. TITAN fragt gesondert nach deiner Einwilligung, vor der ersten Angabe. Wenn du ablehnst, werden sie nicht gesendet und alles andere funktioniert. Du kannst deine Meinung unter Einstellungen &gt; Datenschutz ändern und dabei die bereits notierten Werte in deinen Einheiten und Strecken löschen. Wenn eine Einheit korrigiert wird, bewahrt TITAN auch ihre vorherige Fassung auf: Um dort einen Wert oder einen früheren Check-in zu löschen, schreib uns. Eine ältere Version der Android-App stellt diese Frage noch nicht: Aktualisiere sie.</p>
<p>Der wöchentliche Check-in einer Begleitung (Müdigkeit, Energie, Schlaf und Motivation, von 1 bis 5 bewertet, mit einer kurzen Notiz) ist eine freiwillige Selbsteinschätzung. Er wird nur an deinen Coach übermittelt, wenn du es wählst, Check-in für Check-in, und du kannst dieses Teilen widerrufen.</p>
<p>Die Belastung, die du nach einer Einheit von 1 bis 10 bewertest, wird nicht an deinen Coach übermittelt. Sobald die Funktion offen ist, kannst du sie teilen, für jeden Coach einzeln: Diese Wahl ist am Anfang ausgeschaltet. Sie umfasst auch die Einheiten, die du seit dem Beginn deines Teilens schon bewertet hast. Du kannst sie jederzeit widerrufen, dann wird die Belastung nicht mehr übermittelt.</p>
<p>„Meine Sportkarriere“ wird aus deinem eigenen Trainingstagebuch berechnet: Sie sendet nichts weiter. TITAN erfasst und schätzt deine Kalorien nicht. Schritte sind nie Einheiten oder Kilometer einer Einheit, und eine Einheit wird nur einmal gezählt, unabhängig von ihrer Quelle.</p>
<h2>6. Nutzungsstatistiken</h2>
<p>Diese Statistiken betreffen die Website und die Web-App; die Android-App sendet keine. Drei Fälle. Die Registrierung per E-Mail beginnt mit der Ablehnung; du änderst diese Wahl jederzeit unter Profil &gt; Einstellungen:</p>
<ul><li><strong>Einwilligung</strong>: Die Ereignisse werden mit deinem Konto verknüpft, um Abläufe zu verstehen (zum Beispiel, wie viele Personen eine zweite Einheit eintragen), mit der Quelle, die in dem von dir geöffneten Link steht (utm_source), falls er eine enthält.</li><li><strong>Noch keine Antwort</strong>: anonyme Zählung, ohne Konto- oder Gerätekennung, ohne Referrer.</li><li><strong>Ablehnung</strong>: Es wird nichts gesendet.</li></ul>
<p>Mögliche Ereignisse: Registrierung, Onboarding abgeschlossen, erste und zweite Einheit, Ziel erstellt, Rekord gebrochen, Kampagne gestartet oder vorangebracht, Herausforderung beigetreten, Wochenrückblick angesehen, Zahlung für TITAN+ geöffnet, TITAN+ aktiviert, Suche oder Filter im Sportarten-Katalog, Vergleich oder Rückblick angesehen, Rückblick exportiert, Analyseansicht erstellt, umbenannt, geöffnet oder gelöscht, Informationsseite geöffnet, Hilfe geöffnet, Hilfekategorie gewählt und Ergebnis des Sendens, Fortschrittsseite geöffnet (höchstens einmal am Tag), erste Einheit ohne Konto, Teilen-Vorschau geöffnet, Teilen-Bild erstellt oder nicht, Teilen-Menü geöffnet. Die einzigen akzeptierten Eigenschaften sind Kategorien (Sportfamilie, Sportart-Kennung, Schritt, Quelle, Angebot, Welt, Kapitel, Art der Ansicht oder des Teilens, Anzahl, Kategorie und Ergebnis einer Hilfeanfrage). Nie Gesundheit, Gewicht, GPS, Notizen oder Freitext. Wenn du die freiwillige Frage „Comment as-tu connu TITAN&nbsp;?“ (Wie hast du von TITAN erfahren?) beantwortest, wird deine Antwort, eine von sechs, mit dem Ereignis „Onboarding abgeschlossen“ gesendet; sie wird weder auf deinem Gerät gespeichert noch deinem Profil hinzugefügt. Nach einer Ablehnung wird die Frage nicht gestellt. Aufbewahrung: höchstens 13 Monate.</p>
<p><strong>Google Analytics 4 (GA4)</strong>: freiwillige Reichweitenmessung, getrennt von den internen Statistiken von TITAN, nur nach ausdrücklicher Einwilligung über das Banner oder die Schaltfläche „Gérer la mesure d’audience“ (Reichweitenmessung verwalten). Öffentliche Mess-ID: G-WYXQPP00H2. Vor der Einwilligung oder bei Ablehnung wird kein Google-Analytics-Tag geladen. Wenn du zustimmst, erhält Google einen Besuch und die Adresse der Seite ohne URL-Parameter oder Fragment. Google erhält auch, woher der Besuch kommt: auf öffentlichen Seiten nur die Domain der Website, von der du kommst, ohne Suchbegriffe oder die vollständige Adresse; und, falls der von dir geöffnete Link sie enthält, den Namen der Kampagne, ihre Quelle und ihr Medium (utm_campaign, utm_source, utm_medium), jeweils höchstens 40 Zeichen. Eine Einwilligung vor Version 24 dieses Textes umfasst diese Herkunft nicht: Die Frage wird dir erneut gestellt. Wir senden weder deine TITAN-Kennung noch deine Trainings, deine Garmin-Daten, deinen Gesundheitszustand oder deine Notizen an GA4. Du kannst deine Einwilligung jederzeit mit „Gérer la mesure d’audience“ widerrufen; der Browser löscht die identifizierbaren GA-Cookies und lädt die Seite neu, um das Tag zu stoppen. Mit deiner Einwilligung messen wir auch Klicks zum Start oder zur Registrierung, den Beginn der Eingabe im Anmeldeformular sowie die Nutzung von Beispielen und Rechnern, ohne eingegebene Werte zu senden. Eine lokale Zeitmarke ermöglicht es bis zu 24 Stunden lang, die Bestätigung der Registrierung zu erkennen. Drei Ereignisse ohne zugehörige Daten können außerdem gesendet werden, nur einmal pro Browser: Registrierung, erste bestätigte Einheit, zweite bestätigte Einheit. Google kann die Daten nach seinen eigenen Bedingungen außerhalb der EU verarbeiten. Daten, die mit einer Cookie-Kennung verknüpft sind, werden dort so lange aufbewahrt, wie der Herausgeber es in Google Analytics 4 eingestellt hat, und dann von Google gelöscht; die zusammengefassten Berichte enthalten diese Kennung nicht.</p>
<h2>7. Dienstleister und Übermittlungen</h2>
<ul><li><strong>Supabase</strong>: Datenbank, Authentifizierung und Serverfunktionen.</li><li><strong>Netlify</strong>: Hosting der Website und der Funktionen.</li><li><strong>Resend</strong>: Versand der Antwort-E-Mails der Hilfe.</li><li><strong>GitHub (USA)</strong>: Jede Nacht und vor einer Änderung der Datenbank liest eine temporäre Maschine von GitHub die Datenbank, erstellt eine Sicherungskopie, prüft, ob sie sich wiederherstellen lässt, und verschlüsselt sie dann. Die Maschine wird danach gelöscht und GitHub behält die Kopie nicht.</li><li><strong>Cloudflare (Sicherungen)</strong>: bewahrt diese verschlüsselten Kopien in der Europäischen Union auf. Cloudflare hat den Schlüssel nicht und kann sie nicht lesen. Sie dienen nur dazu, eine Störung oder einen Datenverlust zu beheben.</li><li><strong>Google (Anmeldung mit Google)</strong>: nur wenn du diese Art der Anmeldung wählst; Google übermittelt TITAN deinen Namen und deine E-Mail-Adresse.</li><li><strong>Google Analytics 4</strong>: freiwillige Besuchsmessung nach gesonderter Einwilligung; Google-Skripte werden erst nach der Annahme geladen, Cookies werden über die Schaltfläche „Gérer la mesure d’audience“ verwaltet.</li><li><strong>Google Play</strong>: Zahlung für TITAN+ in der Android-App; TITAN sieht deine Bankdaten nie. Ein Test-, Geschenk- oder manueller Zugang beweist keine Zahlung.</li><li><strong>Früherer Zahlungsanbieter</strong>: Verarbeitung der Ereignisse und Rechte früherer Abos; derzeit wird kein neuer Kauf im Web angeboten.</li><li><strong>Routenberechnung</strong> (wenn die Funktion aktiviert ist): Die Start-, Ziel- und Zwischenpunkte, die du eingibst, oder der Start und die Länge einer Runde, werden von unseren Servern an den auf dem Bildschirm genannten Anbieter der Routenberechnung übermittelt, ohne deine Identität: weder dein Konto noch deine E-Mail-Adresse noch die Adresse deines Geräts. TITAN speichert diese Punkte nicht; du entscheidest danach, ob du die erhaltene Strecke speicherst oder nicht.</li><li><strong>Nützliche Orte</strong> (wenn die Funktion aktiviert ist): Das angefragte Gebiet (ein Ort und ein Radius oder die Umgebung einer Strecke) wird von unseren Servern an den auf dem Bildschirm genannten OpenStreetMap-Datendienst übermittelt, ohne deine Identität. Die angezeigten Orte (Wasser, Toiletten, Unterstände, Fahrradreparatur…) stammen aus OpenStreetMap, mit dem Datum ihrer letzten Änderung; TITAN speichert deine Suche nicht.</li><li><strong>Grundkarte</strong> (wenn die Ausflugskarte aktiviert ist): TITAN erstellt seine Karte selbst und hostet sie bei Cloudflare. Dein Gerät fragt dort die anzuzeigenden Kartenteile an: Cloudflare erhält die Adresse deines Geräts und die angefragten Teile, die eine Vorstellung vom angezeigten Ort geben. Deine Strecke, dein Konto und deine privaten Zonen werden nie dorthin übermittelt.</li><li><strong>Expo</strong> (650 Industries, USA; App, nur wenn du Hinweise erlaubst): leitet den Hinweis an Google oder Apple weiter, die ihn auf deinem Handy anzeigen. Expo erhält die Sendekennung und einen allgemeinen Text, ohne deine Identität und ohne deine Aktivität.</li><li><strong>Google AdMob</strong> (Android-App, kostenlose Version): zeigt die Werbung an. Mit deiner Einwilligung (europäisches Formular von Google) können Google und die in diesem Formular genannten Werbepartner die Werbe-ID deines Handys und technische Daten (IP-Adresse, Gerätemodell) verwenden. Wenn du ablehnst, funktioniert die App genauso, und die angezeigte Werbung, falls es welche gibt, ist nicht personalisiert. TITAN sendet Google weder dein Trainingstagebuch noch deine Einheiten noch deinen Standort. Du kannst deine Auswahl jederzeit unter Profil &gt; Datenschutz ändern oder die Werbe-ID in den Android-Einstellungen zurücksetzen oder löschen.</li></ul>
<p>Einige Dienstleister können Daten außerhalb der Europäischen Union verarbeiten, im Rahmen ihrer vertraglichen Verpflichtungen (Standardvertragsklauseln) und ihrer Sicherheitsgarantien. Es werden keine Daten an Datenhändler oder soziale Netzwerke übermittelt. Das einzige genutzte Werbenetzwerk ist Google AdMob, in der kostenlosen Version der Android-App, wie oben beschrieben.</p>
<p>Health Connect und Garmin sind keine Dienstleister von TITAN: Es sind Quellen, die du verbinden willst. TITAN liest dort, was du erlaubt hast, und sendet ihnen keine Daten aus deinem Trainingstagebuch. Wenn die Android-App dir eine Hintergrundkarte unter deinen Strecken anbietet (standardmäßig aus), übermittelt ihr Einschalten den angezeigten Bereich und deine IP-Adresse an den auf dem Bildschirm genannten Kartenanbieter.</p>
<h2>8. Aufbewahrungsfristen</h2>
${table("Tabelle", ["Daten", "Dauer"], [
  ["Konto, Trainingstagebuch, Fortschritt", "Solange das Konto besteht. Sofortige Löschung auf deinen Wunsch; bereits erstellte verschlüsselte Sicherungen laufen nach etwa 31 Tagen ab."],
  ["Angegebenes Alter, angenommene Bedingungen, Einwilligung oder Ablehnung für Gesundheitsdaten", "Solange das Konto besteht"],
  ["Nie bestätigte und leere Registrierung", "30 Tage"],
  ["Konto ohne jede Aktivität (Anmeldung, Nutzung der App, Einheit)", "3 Jahre, außer bei einem laufenden TITAN+-Abo"],
  ["Diskussionsnachrichten", "48 bis 72 Stunden, je nach Bereich"],
  ["Nachrichten einer Begleitung zwischen einem Coach und einem Sportler, Check-ins, Einheitsvorlagen", "Solange das Konto besteht (höchstens 500 Nachrichten pro Begleitung); ein Verlauf ist nicht mehr lesbar, sobald die Begleitung endet"],
  ["Nutzungsstatistiken", "13 Monate"],
  ["Hilfeanfragen", "6 Monate; 13 Monate bei einer Zahlung oder Erstattung; 12 Monate für die Ausübung deiner Rechte"],
  ["Technische Kopie der Abrechnungsereignisse (die Zahlung selbst liegt bei Google Play oder dem früheren Anbieter)", "13 Monate; der Inhalt des Ereignisses wird geleert, wenn du dein Konto löschst"],
  ["Administrations- und Audit-Protokolle, Anti-Cheat-Signale, bearbeitete Meldungen", "12 Monate"],
  ["Moderationsentscheidungen und entschiedene Widersprüche", "24 Monate; wenn du dein Konto gelöscht hast, werden deine Identität und die Einzelheiten der Meldungen entfernt (die vom Team geschriebene Begründung bleibt)"],
  ["Prüfanfragen und deine Antworten", "12 Monate"],
  ["Abgeschlossene Zurückhaltungen von Belohnungen", "3 Monate"],
  ["GPS-Strecken, persönliche Orte, Schritte, Garmin-Verbindung und -Aktivitäten", "Solange das Konto besteht; eine Strecke oder ein persönlicher Ort lässt sich einzeln löschen, eine Quelle lässt sich unter Profil trennen"],
  ["Private Zonen und verfolgte Abschnitte", "Solange das Konto besteht; jede und jeder lässt sich einzeln löschen"],
  ["Trainingsvorlagen und eigene Übungen", "Solange das Konto besteht; jede lässt sich einzeln löschen. Von einer gelöschten Vorlage oder Übung bleiben 90 Tage lang die Kennung und das Datum, ohne den Inhalt, damit ein anderes Gerät sie nicht zurückbringt"],
  ["Leistungslabor", "Solange das Konto besteht; die Kennzahlen einer Aufzeichnung werden mit ihr gelöscht, ihre Herzfrequenz, sobald du deine Einwilligung widerrufst"],
  ["Briefe an dich selbst, Lebenskapitel, beanspruchte gehaltene Wochen, angesehene freiwillige Anzeigen, TITAN-LIVE-Welt, Atlas", "Solange das Konto besteht; ein Lebenskapitel lässt sich einzeln löschen"],
  ["Seilschaft, Ausflüge, Antworten, vorgeschlagene Einheiten, gemeinsame Herausforderungen und Sportprofil", "Solange das Konto besteht. Du kannst jederzeit eine Antwort löschen, einen Ausflug absagen und dein Sportprofil leeren. Nach der Löschung des Kontos bleibt nur die Gesamtzahl der Steine eines Baus, ohne etwas, das auf dich hinweist"],
  ["Steinmann: gewählter Messwert, notierte Tage, Wort und gezeigte Zahl", "Vier Monate nach deiner Wahl. Danach, oder sobald du dein Konto löschst, bleibt nur eine Zahl von Steinen, ohne etwas, das auf dich hinweist"],
  ["Strecke, die du deinen Freunden mit einem Beitrag zeigst", "Höchstens 90 Tage. Vorher verschwindet sie, sobald du sie zurücknimmst, den Beitrag oder dein Konto löschst oder eine private Zone hinzufügst, die sie verändert. Sie wird nicht mehr gezeigt, wenn du angibst, 13 oder 14 Jahre alt zu sein, und sie kommt nie von selbst zurück: Du zeigst sie erneut, Einheit für Einheit"],
  ["Hinweise auf dem Handy: Anlass und Datum", "Höchstens 30 Tage"],
  ["Sendekennung deines Handys", "Bis zur Abmeldung oder zur Löschung des Kontos"],
  ["Protokoll des Spielgleichgewichts (Beträge, Arten von Vorgängen)", "Nach der Löschung des Kontos ohne Identität und ohne Text aufbewahrt"],
  ["Protokoll der sozialen Aktionen (Freundschaften, Blockierungen)", "90 Tage"],
  ["Technische Berichte der Synchronisierung zwischen deinem Gerät und deinem Konto", "90 Tage"],
  ["Fehlerberichte der App (Zählung ohne Konto)", "90 Tage"],
  ["Merkzeichen eines gelöschten Kontos", "45 Tage, danach automatisch gelöscht: ein Fingerabdruck seiner Kennung, das Datum und die Art der Löschung, ohne Namen und ohne E-Mail, damit eine Sicherung es nicht zurückbringt"],
  ["Texte für einen Club oder eine Gilde (Name, Beschreibung, Treffen, Saisons, Trophäen)", "Bleiben bei der Gruppe. Wenn du dein Konto löschst, sind sie nicht mehr mit dir verbunden"],
  ["Empfehlungen und Verlosungen", "Bleiben. Wenn du dein Konto löschst, bleiben ein Code, ein Datum und Zahlen, ohne deine Identität"],
  ["Verschlüsselte Sicherungskopien", "Etwa 31 Tage. Was du löschst, auch dein Konto, verschwindet in dieser Zeit daraus"],
  ["Technische Sicherungen", "Beim Datenbankanbieter, nach dessen eigenem Zeitplan"],
])}
<p>Diese Fristen werden jeden Tag automatisch angewendet. Wenn du dein Konto löschst, wird gelöscht, was du erstellt hast (Einheiten, Ziele, Nachrichten, Fehlermeldungen, Anfragen), und was aus Sicherheitsgründen bleiben muss, behält deine Identität nicht mehr. Einzelheiten und Vorgehen: <a href="${R["/supprimer-mon-compte"]}">Konto löschen</a>.</p>
<h2>9. Speicherung auf deinem Gerät</h2>
<p>TITAN speichert auf deinem Gerät: deinen Anmeldestatus, die Einheiten, die auf Übertragung warten (für den Offline-Modus), deine Entwürfe, dein Atlas-Spiel, deine Einstellungen, deine Datenschutzentscheidungen (darunter deine Einwilligung für Gesundheitsdaten), die Seite oder Einladung, die du vor der Erstellung deines Kontos geöffnet hast (höchstens 7 Tage, gelöscht, sobald sie benutzt wurde) und, wenn du den TITAN-Schrittzähler einschaltest, deinen Schrittverlauf. In der Android-App laufen die Sprachansagen (GPS-Ausflug, Live-Einheit) über die Sprachausgabe des Handys, ohne etwas aufzuzeichnen; das Bild einer Einheit zum Teilen wird auf deinem Handy erstellt und TITAN sendet es nirgendwohin, du wählst die App, die es erhält; ein laufender Verlaufsimport behält die noch zu sendenden Einheiten auf dem Handy. Die Website und die Web-App verwenden keinen Werbe-Tracker; mit deiner Einwilligung setzt Google Analytics seine Mess-Cookies (§6). In der kostenlosen Version der Android-App speichert das Google-AdMob-Kit deine Einwilligungsentscheidung und kann, je nach dieser Entscheidung, die Werbe-ID des Handys verwenden (§7). Das Löschen der Website-Daten entfernt diese lokale Kopie, nicht die Daten deines Kontos; noch nicht gesendete Einheiten gingen verloren.</p>
<h2>10. Deine Rechte</h2>
<ul><li><strong>Auskunft und Datenübertragbarkeit</strong>: Profil &gt; Alle meine Daten exportieren (JSON) und Mein Trainingstagebuch exportieren (CSV).</li><li><strong>Berichtigung</strong>: Ändere eine Einheit, deinen Namen oder deine Einstellungen in der App.</li><li><strong>Löschung</strong>: Profil &gt; Mein Konto löschen. Endgültige Löschung der Kontodaten.</li><li><strong>Widerspruch, Einschränkung, Widerruf der Einwilligung</strong>: in den Einstellungen (Gesundheitsdaten, Nutzungsstatistiken, Schaltfläche „Gérer la mesure d’audience“ für Google Analytics, „Meine Werbeeinstellungen verwalten“ unter Profil &gt; Datenschutz der Android-App, Trennen von Health Connect oder Garmin) oder per E-Mail an ${mail}.</li></ul>
<p>Wir antworten innerhalb eines Monats. Du kannst eine Beschwerde bei der CNIL (cnil.fr), der französischen Datenschutzbehörde, einreichen.</p>
<h2>11. Minderjährige</h2>
<p>TITAN steht ab ${ETAT.age.minimum} Jahren offen. Beim Erstellen des Kontos gibst du deine Altersgruppe an: 13 oder 14 Jahre, oder 15 Jahre oder älter. Wenn du jünger bist, kannst du kein Konto erstellen. Unter 15 brauchst du das Einverständnis eines Elternteils. Minderjährige nutzen TITAN mit dem Einverständnis eines Erwachsenen, ihres gesetzlichen Vertreters, insbesondere für die sozialen Funktionen. Die Profile bleiben für alle standardmäßig privat.</p>
<p>Für ein Konto, das nicht 15 Jahre oder älter angegeben hat, wird keine Werbung angefragt. Eine ältere Version der Android-App fragt noch nicht nach dem Alter: Aktualisiere sie.</p>
<h2>12. Sicherheit</h2>
<p>Die Daten jedes Kontos sind durch Zugriffsregeln in der Datenbank getrennt. Belohnungen, Käufe und Freigaben werden vom Server geprüft. In der App ist kein geheimer Schlüssel enthalten. Wenn du eine Sicherheitslücke vermutest, schreib uns sofort.</p>
<h2>13. Änderungen</h2>
<p>Diese Erklärung entwickelt sich mit dem Produkt weiter. Wichtige Änderungen werden in der App und auf der Seite ${frLink("/changelog", "Neuigkeiten", t)} angekündigt.</p>`,
    }),
  };

  return {
    chrome,
    ogImageAlt: "TITAN — Dein echter Sport. Ein Fortschritt, der bleibt.",
    pages: {
      "/": { ...home },
      "/debuter-titan": { title: "Erste Schritte mit TITAN: 2 Minuten und eine erste Einheit", description: "Sportarten und Rhythmus wählen, eine erste Einheit eintragen, deine Basis und deine Woche lesen: die Anleitung für den ersten Tag mit TITAN.", ...start },
      "/service": { ...support },
      "/supprimer-mon-compte": { ...deletion },
      "/legal_privacy": { ...privacy },
    },
  };
}
