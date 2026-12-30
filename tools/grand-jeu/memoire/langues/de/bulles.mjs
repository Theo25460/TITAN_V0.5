/* Les bulles de l'arbre en allemand. Mêmes clés que ../../textes-bulles.mjs. */
import { enChiffres } from "./mots.mjs";

export const PREMIER = {
  course: ["Erster Lauf", "Der allererste Lauf in deinem Tagebuch."],
  trail: ["Erster Traillauf", "Das erste Mal, dass du die Straße verlässt."],
  tapis: ["Erster Lauf auf dem Laufband", "Das erste Mal, dass du läufst, ohne vom Fleck zu kommen."],
  marche: ["Erster Spaziergang", "Der erste Spaziergang in deinem Tagebuch."],
  rando: ["Erste Wanderung", "Das erste Mal, dass du richtig wandern gehst."],
  velo: ["Erste Radtour", "Die ersten Radumdrehungen in deinem Tagebuch."],
  "velo-salle": ["Erstes Indoor-Radfahren", "Viele Umdrehungen, keine einzige Kurve."],
  natation: ["Erstes Schwimmen", "Die ersten Bahnen in deinem Tagebuch."],
  "eau-libre": ["Erstes Freiwasserschwimmen", "Das erste Mal ohne Linie am Boden."],
  muscu: ["Erstes Krafttraining", "Die ersten Sätze in deinem Tagebuch."],
  corps: ["Erstes Training ohne Geräte", "Du, der Boden und sonst nichts."],
  danse: ["Erster Tanz", "Der erste Tanz in deinem Tagebuch."],
  grimpe: ["Erstes Klettern", "Das erste Mal, dass du vor dem Start nach oben schaust."],
  cardio: ["Erstes Cardiotraining", "Kurz, und man vergisst es nicht."],
  rameur: ["Erstes Rudergerät", "Die ersten Ruderschläge in deinem Tagebuch."],
  autre: ["Erste Einheit: {sport}", "Ein ganz neuer Sport in deinem Tagebuch."],
};
export const ARTICLE_YOGA = ["Erstes Yoga", "Das erste Yoga in deinem Tagebuch."];
export const TOUTE_PREMIERE = "Hier fängt alles an.";
export const DISTANCE = {
  course: { 5: ["Erste 5 km", "Das erste Mal, dass du in deinem Tagebuch 5 km läufst."], 10: ["Erste 10 km", "Zehn Kilometer gelaufen, zum ersten Mal."], 21.1: ["Erster Halbmarathon", "21,1 km. Das erste Mal."], 42.2: ["Erster Marathon", "42,195 km. Mehr muss man nicht sagen."] },
  marche: { 10: ["Erste 10 km zu Fuß", "Zehn Kilometer gegangen, zum ersten Mal."], 20: ["Erste 20 km zu Fuß", "Zwanzig Kilometer gegangen, zum ersten Mal."], 30: ["Erste 30 km zu Fuß", "Dreißig Kilometer gegangen, zum ersten Mal."] },
  velo: { 30: ["Erste 30 km mit dem Rad", "Dreißig Kilometer in einer einzigen Tour, zum ersten Mal."], 50: ["Erste 50 km mit dem Rad", "Fünfzig Kilometer in einer einzigen Tour, zum ersten Mal."], 100: ["Erste 100 km mit dem Rad", "Hundert Kilometer in einer einzigen Tour. Der Zähler hat eine Stelle mehr."], 200: ["Erste 200 km mit dem Rad", "Zweihundert Kilometer in einer einzigen Tour."] },
  natation: { 0.5: ["Erste 500 m geschwommen", "Fünfhundert Meter, zum ersten Mal."], 1: ["Erster Kilometer im Wasser", "Tausend Meter geschwommen, zum ersten Mal."], 2: ["Erste 2 km geschwommen", "Zwei Kilometer im Wasser, zum ersten Mal."], 3: ["Erste 3 km geschwommen", "Drei Kilometer im Wasser, zum ersten Mal."] },
};
export const QUOI = { course: { 5: "5 km", 10: "10 km", 21.1: "Halbmarathon", 42.2: "Marathon" }, natation: { 1: "1 km Schwimmen" } };
export const SOUS = "{quoi} unter {temps}";
export const SOUS_PHRASE = "Das erste Mal, dass du unter {temps} bleibst, Pausen mitgezählt.";
export const SOUS_DEDANS = "Von deiner Uhr gemessen, mitten in einer Einheit über {km}. Pausen mitgezählt.";
export const RECORD = {
  "plus-loin": { course: ["{valeur} gelaufen", "Dein bis dahin längster Lauf."], marche: ["{valeur} gegangen", "Dein bis dahin längster Weg zu Fuß."], velo: ["{valeur} mit dem Rad", "Deine bis dahin längste Radtour."], natation: ["{valeur} geschwommen", "Dein bis dahin längstes Schwimmen."] },
  "plus-haut": ["{valeur} bergauf", "Dein bis dahin größter Anstieg."],
  "plus-lourd": ["{valeur} gehoben", "Dein bis dahin schwerstes Gewicht."],
};
export const COMPTE = ["{n} Einheit", "Vor dieser gab es schon {avant}."];
export const TON_RECORD = "{nom}, dein Rekord";
export const CUMUL = { pied: ["Insgesamt {valeur} zu Fuß", "Gelaufen und gegangen, alles zusammengezählt."], velo: ["Insgesamt {valeur} mit dem Rad", "Alle deine Touren, zusammengezählt."], natation: ["Insgesamt {valeur} geschwommen", "Alle deine Bahnen, zusammengezählt."] };
export const AUSSI = "Am selben Tag: {liste}.";

export const ORDINAL = (n) => `${enChiffres(n)}.`;
export const duree = (min) => { const s = Math.round(min * 60), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60; return h ? `${h} h ${String(m).padStart(2, "0")} min` : r ? `${m} min ${String(r).padStart(2, "0")} s` : `${m} min`; };
/** Après « unter » : le datif. */
export const palier = (m) => (m < 60 ? `${m} Minuten` : m % 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : m === 60 ? "einer Stunde" : `${m / 60} Stunden`);
export const montee = (m) => `${enChiffres(m, 0)} Höhenmeter`;
export const series = (n) => `${n} ${n > 1 ? "Sätze" : "Satz"}`;
/** « erster Lauf », mais « 5 km unter 30 Minuten », « Halbmarathon ». */
export const petit = (t) => t.replace(/^(?:Erste[rs]?|Insgesamt)(?= )/, (x) => x.toLowerCase());
export const sport = (nom) => ({ sport: nom });

export const ECRAN = {
  titre: "Deine Erinnerungen", sortir: "Den Baum verlassen", enListe: "Als Liste zeigen", enBulles: "Die Blasen zeigen", bulles: "Erinnerungen, von neu nach alt", trier: "Erinnerungen ordnen",
  tris: { tout: "Alle", premieres: "Erste Male", records: "Rekorde", sports: "Sport", village: "Dorf" },
  fermer: "Erinnerung schließen", seance: "Einheit ansehen", page: "Albumseite", masquer: "Ausblenden", masque: "Erinnerung ausgeblendet.", annuler: "Rückgängig",
  remettre: "Ausgeblendete Erinnerung zurückholen", remettreTous: "{n} ausgeblendete Erinnerungen zurückholen",
  zero: "Deine erste Erinnerung wird sich hier niederlassen.", seul: "Die nächste Erinnerung wird sich hier niederlassen.", attend: "Deine Einheiten kommen noch an. Deine Erinnerungen folgen ihnen.",
  vide: { records: "Dein erster Rekord wird sich hier niederlassen.", village: "Auch das Dorf wird sich erinnern.", autre: "Hier ist noch nichts." },
};
export const GROUPES = { course: "Laufen", velo: "Radfahren", natation: "Schwimmen", marche: "Gehen", muscu: "Krafttraining", yoga: "Yoga", grimpe: "Klettern", danse: "Tanz", multi: "Mehrere Sportarten", village: "Dorf" };
