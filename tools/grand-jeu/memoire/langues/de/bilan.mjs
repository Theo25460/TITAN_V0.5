/* Le bilan du mois en allemand. Mêmes listes, au même rang, que ../../textes-bilan.mjs : le même mois dit la même chose dans toutes les langues.
   Le verbe change de place et l'accusatif de forme. {hilf} « bist » et {part} « gelaufen » entourent la phrase ; {quoi} est un nominatif, {une} et {nom} un accusatif.
   {le} « am 15. », {ce} « der 15. », {fois} « zwölfmal ». */
import { enChiffres, enLettres } from "./mots.mjs";

/** [le sport, l'auxiliaire, le participe]. */
const SPORT = {
  course: ["Laufen", "bist", "gelaufen"], marche: ["Gehen", "warst", "zu Fuß unterwegs"], velo: ["Radfahren", "bist", "Rad gefahren"], natation: ["Schwimmen", "bist", "geschwommen"],
  muscu: ["Krafttraining"], corps: ["Eigengewichtstraining"], yoga: ["Yoga"], danse: ["Tanzen", "hast", "getanzt"], grimpe: ["Klettern", "bist", "geklettert"],
  pilates: ["Pilates"], stretching: ["Dehnen"], football: ["Fußball"], futsal: ["Futsal"], rugby: ["Rugby"], basketball: ["Basketball"], handball: ["Handball"], volleyball: ["Volleyball"],
  tennis: ["Tennis"], padel: ["Padel"], badminton: ["Badminton"], squash: ["Squash"], table_tennis: ["Tischtennis"], boxing: ["Boxen"], judo: ["Judo"], karate: ["Karate"],
  alpine_skiing: ["Skifahren"], cross_country_skiing: ["Skilanglauf"], snowboard: ["Snowboarden"], roller: ["Inlineskaten"], skateboarding: ["Skateboarden"], ice_skating: ["Eislaufen"],
  kayak: ["Kajakfahren"], paddle: ["Stand-up-Paddling"], rowing: ["Rudern"], surfing: ["Surfen"], sailing: ["Segeln"], golf: ["Golf"], petanque: ["Pétanque"], archery: ["Bogenschießen"], triathlon: ["Triathlon"],
  equipe: ["Mannschaftssport"], raquette: ["Rückschlagsport"], combat: ["Kampfsport"], glisse: ["Rollen und Gleiten"], bateau: ["Wassersport"], rameur: ["Rudern an Land"], cardio: ["Cardio"], cheval: ["Reiten"],
};
/** [l'article à l'accusatif, la sortie]. */
const SORTIE = { course: ["einen", "Lauf"], marche: ["einen", "Marsch"], velo: ["eine", "Radtour"], natation: ["ein", "Schwimmen"] };
const PREMIER = { course: "dein erster Lauf", marche: "dein erster Marsch", velo: "deine erste Radtour", natation: "dein erstes Schwimmen" };
const PLUS_LONG = { course: "dein längster Lauf", marche: "dein längster Marsch", velo: "deine längste Radtour", natation: "deine längste Strecke im Wasser" };
const einheiten = (n) => `${enLettres(n)} ${n > 1 ? "Einheiten" : "Einheit"}`;
export const liste = (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} und ${xs.at(-1)}`);
/** « etwas mehr als acht Stunden », « achteinhalb Stunden ». */
export function duree(minutes) {
  if (minutes < 55) return `${enChiffres(minutes, 0)} Minuten`;
  const h = Math.floor((minutes + 5) / 60), reste = minutes - h * 60, heures = (n) => `${enLettres(n)} ${n > 1 ? "Stunden" : "Stunde"}`;
  const demi = h === 1 ? "anderthalb Stunden" : h >= 100 ? heures(h) : `${enLettres(h)}einhalb Stunden`;
  return reste <= 5 ? heures(h) : reste < 25 ? `etwas mehr als ${heures(h)}` : reste < 37 ? demi : reste < 45 ? `etwas mehr als ${demi}` : `fast ${heures(h + 1)}`;
}
export const longueur = (famille, d) => (famille !== "natation" ? `${enChiffres(d, d < 20 ? 1 : 0)} km` : d < 5000 ? `${enChiffres(d, 0)} m` : `${enChiffres(d / 1000)} km`);
/** « am 15.. » : le point de la date suffit. */
export const propre = (t) => t.replace(/(\d)\.\.(?!\.)/g, "$1.");
/** L'ouverture finit par deux points ou une question : la phrase garde sa majuscule. */
export const petit = (t) => t;
export const jour = (j) => { const d = Number(j.slice(8)); return { le: `am ${d}.`, Le: `Am ${d}.`, ce: `der ${d}.` }; };
export const ceJour = { le: "am selben Tag", Le: "Am selben Tag" };
export const mois = (nom) => ({ mois: nom, Mois: nom });
export const compte = (n) => ({ seances: einheiten(n), fois: n < 100 ? `${n === 1 ? "ein" : enLettres(n)}mal` : `${enChiffres(n, 0)} Mal` });
export const sport = (id, n) => { const [nom, hilf, part] = SPORT[id]; return { nom, hilf, part, v: part, seancesde: `${einheiten(n)} ${nom}` }; };
export const une = (id, long, temps) => ({ une: long ? `${SORTIE[id].join(" ")} über ${long}` : temps ? `${temps} ${id ? SPORT[id][0] : "Sport"}` : `eine Einheit${id ? ` ${SPORT[id][0]}` : ""}` });
export const melange = (ids, autres) => ({ liste: liste([...ids.map((x) => SPORT[x][0]), ...(autres ? ["andere Sportarten"] : [])]) });
export const plusDe = (n) => ({ plus: `${enLettres(n)} Einheiten mehr` });
export const plusLong = (id, long) => ({ plus: `${long} mehr`, en: SPORT[id][0], nom: SPORT[id][0] });
export const seuil = (famille, x) => ({ quoi: `${PREMIER[famille]} über ${x} ${famille === "natation" ? "m" : "km"}` });
export const record = (famille) => ({ quoi: PLUS_LONG[famille] });
export const nouveau = (id, neuf) => ({ nom: id ? SPORT[id][0] : neuf ? "einen neuen Sport" : "einen Sport, den du schon kanntest" });
export const RANG = { 10: "zehnte", 25: "fünfundzwanzigste", 50: "fünfzigste", 100: "hundertste", 200: "zweihundertste", 300: "dreihundertste", 400: "vierhundertste", 500: "fünfhundertste", 750: "siebenhundertfünfzigste", 1000: "tausendste" };

/* ---------------------------------------------------------------- le premier paragraphe */
export const SEUL = [
  "Im {mois} {hilf} du {fois} {part}, und das macht zusammen {total}.",
  "Dieser Monat bringt es auf {total} {nom}, in {seances}.",
  "Der {mois} ist vorbei. Du {hilf} {fois} {part}, zusammen {total}.",
  "Ich habe deine Einheiten vom {mois} zusammengezählt: Du {hilf} {fois} {part}, und das ergibt {total}.",
  "Jemand hat mich gefragt, was du im {mois} gemacht hast. Ich habe gesagt, dass du {fois} {part} {hilf} und dass das {total} ergibt.",
  "Vom {mois} bleibt mir, dass du {fois} {part} {hilf}, zusammen {total}.",
  "Auf die Seite vom {mois} habe ich {total} {nom} geschrieben, in {seances}.",
  "Dein {mois} passt in eine Zeile: Du {hilf} {fois} {part}, und das macht {total}.",
  "Wenn ich an den {mois} denke, sehe ich deine {seances}. Aneinandergelegt ergeben sie {total}.",
];
export const SEUL_NOM = [
  "Im {mois} hast du {seancesde} gemacht, und das macht zusammen {duree}.",
  "In diesem Monat warst du {duree} in Bewegung, mit {seancesde}.",
  "Der {mois} ist vorbei. Du hast {seancesde} gemacht, zusammen {duree}.",
  "Ich habe deine Einheiten vom {mois} zusammengezählt: Es waren {seancesde}, und das ergibt {duree}.",
  "Jemand hat mich gefragt, was du im {mois} gemacht hast. Ich habe gesagt: {seancesde}, zusammen {duree}.",
  "Vom {mois} bleiben mir deine {seancesde}, zusammen {duree}.",
  "Auf die Seite vom {mois} habe ich {seancesde} geschrieben, und zusammen {duree}.",
  "Dein {mois} passt in eine Zeile: {seancesde}, zusammen {duree}.",
  "Wenn ich an den {mois} denke, sehe ich deine {seancesde}. Aneinandergelegt ergeben sie {duree}.",
];
export const SURTOUT = [
  "Im {mois} hast du {seances} gemacht, vor allem {nom}. Insgesamt sind das {duree} Sport.",
  ["In diesem Monat hast du dich {fois} bewegt, vor allem beim {nom}, und dabei sind {total} zusammengekommen.", "In diesem Monat hast du dich {fois} bewegt, zusammen {duree}, und zwar vor allem beim {nom}."],
  "Der {mois} ist vorbei. Es gab vor allem {nom}, und mit dem Rest macht das {seances}.",
  ["Ich habe im {mois} {seances} gezählt. Es gab vor allem {nom}, {total} insgesamt.", "Ich habe im {mois} {seances} gezählt, und {duree} Sport. Es gab vor allem {nom}."],
  "Jemand hat mich gefragt, was du im {mois} gemacht hast. Ich habe gesagt: vor allem {nom}, und insgesamt {seances}.",
  ["Vom {mois} bleiben mir deine {total} {nom} und insgesamt {seances}.", "Vom {mois} bleibt mir vor allem {nom}. Mit dem Rest macht das {seances} und {duree}."],
  "Auf die Seite vom {mois} habe ich {seances} geschrieben, {duree} Sport, und vor allem {nom}.",
  "In deinem {mois} gab es vor allem {nom}. Mit dem Rest macht das {seances} und {duree}.",
  "Wenn ich an den {mois} denke, sehe ich vor allem {nom}. Das macht insgesamt {seances} und {duree} Sport.",
];
export const PARTAGE = [
  "Im {mois} hast du {seances} gemacht: {liste}. Insgesamt sind das {duree} Sport.",
  "In diesem Monat warst du {duree} in Bewegung, in {seances}. Dabei waren {liste}.",
  "Der {mois} ist vorbei, und du hast deine Sportarten gemischt. Dabei waren {liste}, insgesamt {seances}.",
  "Ich habe im {mois} {seances} gezählt, und {duree} Sport. Es war eine Mischung: {liste}.",
  "Jemand hat mich gefragt, was du im {mois} gemacht hast. Ich habe gesagt: {liste}, und insgesamt {seances}.",
  "Vom {mois} bleibt mir, wie leicht du von einem Sport zum anderen wechselst. Dabei waren {liste}, und das macht {seances}.",
  "Auf die Seite vom {mois} habe ich {liste} geschrieben. Das macht {seances} und zusammen {duree}.",
  "Dein {mois} hat sich gut aufgeteilt: {liste}. Das macht {seances} und zusammen {duree}.",
  "Wenn ich an den {mois} denke, sehe ich von allem etwas: {liste}. Das macht {seances} und {duree} Sport.",
];
export const SIMPLE = [
  ["Im {mois} hast du {seances} gemacht, und das sind insgesamt {duree} Sport.", "Im {mois} hast du {seances} gemacht, und ich habe sie alle aufgeschrieben."],
  ["In diesem Monat warst du {duree} in Bewegung, in {seances}.", "In diesem Monat hast du {seances} gemacht, und ich habe sie alle aufgeschrieben."],
  ["Der {mois} ist vorbei. Du hast {seances} gemacht, zusammen {duree}.", "Der {mois} ist vorbei, und du hast {seances} gemacht."],
  ["Ich habe im {mois} {seances} gezählt, und {duree} Sport.", "Ich habe im {mois} {seances} gezählt, und ich habe zweimal nachgezählt."],
  ["Jemand hat mich gefragt, was du im {mois} gemacht hast. Ich habe gesagt: {seances}, zusammen {duree}.", "Jemand hat mich gefragt, was du im {mois} gemacht hast. Ich habe gesagt: {seances}."],
  ["Vom {mois} bleiben mir deine {seances}, zusammen {duree}.", "Vom {mois} bleiben mir deine {seances}."],
  ["Auf die Seite vom {mois} habe ich {seances} geschrieben, und {duree} Sport.", "Auf die Seite vom {mois} habe ich {seances} geschrieben, und ich habe es unterstrichen."],
  ["Dein {mois} passt in eine Zeile: {seances}, zusammen {duree}.", "Dein {mois} passt in eine Zeile: {seances}."],
  ["Wenn ich an den {mois} denke, sehe ich deine {seances}. Aneinandergelegt ergeben sie {duree}.", "Wenn ich an den {mois} denke, sehe ich deine {seances}."],
];
export const UNE = [
  "Im {mois} gab es {une}. Das war {le}, und am Abend habe ich ein Holzscheit mehr aufgelegt.",
  "{Le} hast du {une} geschafft. Ich habe es gleich aufgeschrieben, damit ich mich gut daran erinnere.",
  "Auf der Seite vom {mois} steht: {le} gab es {une}. Ich finde, es ist eine schöne Seite.",
  "Ich erinnere mich gut an deinen {mois}: {le} hast du {une} geschafft.",
];
export const ECART = ["Das sind {plus} als im {avant}.", "Das sind {plus} als im {avant}, und du hast kein Wort darüber verloren.", "Im Vergleich zum Monat davor sind das {plus}."];
export const ECART_LOIN = ["Beim {nom} sind das {plus} als im {avant}.", "Beim {nom} sind {plus} zusammengekommen als im {avant}, und du hast kein Wort darüber verloren.", "Beim {nom} sind das {plus} als im Monat davor."];
export const FORT = {
  premiere: ["Es war auch der Monat deiner allerersten Einheit, {le}, und ich bin froh, dass ich da schon geschrieben habe."],
  seuil: ["Der große Tag war {ce}: {quoi}. Ich habe das dickste Holzscheit aufgelegt.", "{Le} kam {quoi}, und wir haben das ganze Abendessen lang darüber geredet.", "Am besten erinnere ich mich an diesen Tag, {ce}: {quoi}."],
  compte: ["{Le} war deine {rang} Einheit, und wir haben sie am Feuer gefeiert.", "Eine davon war deine {rang} Einheit, {le}. Ich hatte für alle Fälle einen Kuchen gebacken.", "Der Tag, an den ich mich am besten erinnere, ist {ce}, denn das war deine {rang} Einheit.", "Deine {rang} Einheit war {le}, und wir haben mit Apfelsaft angestoßen.", "Es war auch der Monat, in dem deine {rang} Einheit kam, {le}, und ich habe es zweimal unterstrichen."],
  retour: ["Du hast {le} wieder angefangen, und dein Platz am Feuer hat auf dich gewartet.", "Meine schönste Erinnerung ist {ce}, der Tag, an dem du wieder angefangen hast."],
  "nouveau-sport": ["{Le} gab es zum ersten Mal {nom}.", "Auch {nom} gab es in diesem Monat zum ersten Mal, und zwar {le}."],
  "sport-retrouve": ["{Le} gab es wieder {nom}, und ich habe mich für dich gefreut.", "Und {le} gab es auch wieder {nom}."],
  "plus-loin": [
    "Der schönste Tag war {ce}: {valeur}, {quoi} bisher.", "{Le} kam {quoi}, {valeur}, und an dem Abend habe ich die Suppe warm gehalten.", "Der Tag, an den ich mich am besten erinnere, ist {ce}, denn das war {quoi}: {valeur}.",
    "Wenn ich nur einen Tag behalten dürfte, wäre es {ce}, mit {valeur}: {quoi} bisher.", "In diesen Monat fällt auch {quoi}: {valeur}, {le}.",
  ],
  "plus-lourd": ["Der große Tag war {ce}: Du hast {valeur} gehoben, dein schwerstes Gewicht bisher.", "{Le} hast du {valeur} gehoben. Das ist dein schwerstes Gewicht, und ich habe es allen erzählt.", "In diesen Monat fällt auch dein schwerstes Gewicht: {valeur}, {le}."],
  "plus-haut": ["Der große Tag war {ce}, mit {valeur} bergauf, so viel wie noch nie.", "{Le} bist du {valeur} bergauf gekommen, und so viel auf einmal war es noch nie."],
  sortie: ["Am weitesten ging es in diesem Monat {le}, mit {valeur} {nom}.", "{Le} kam die längste Tour des Monats: {valeur} {nom}.", "Die längste deiner Touren, {valeur} {nom}, war {le}."],
  seance: ["Deine längste Einheit in diesem Monat war {le} und hat {valeur} gedauert.", "{Le} warst du {valeur} dabei, und das war deine längste Einheit in diesem Monat.", "Die längste deiner Einheiten war {le}, und du hast dir {valeur} dafür genommen."],
};
export const DOUX = [
  "Der {mois} ist sanft vorbeigegangen.", "Ich schreibe dir an einem Abend im {mois}, und allen geht es gut.", "Wir haben den {mois} ohne Eile verbracht.", "Das Feuer hat den ganzen Monat gebrannt, und daneben ist immer ein Platz für dich.",
  "Nun ist der {mois} vorbei, und hier ist alles gut.", "Der {mois} war ein langsamer Monat, und ich mag langsame Monate.", "Im {mois} hatte nichts Eile, also haben wir uns Zeit gelassen.",
];
export const CALME = ["Im {mois} ist fast nichts passiert, und das war erholsam.", "Große Neuigkeiten habe ich diesen Monat nicht, nur kleine Sachen.", "Dieser {mois} war ruhig, und das hat uns gutgetan.", "Der {mois} ist ganz leise vorbeigegangen."];

/* ---------------------------------------------------------------- le second paragraphe */
export const OUVRE = ["Und im Dorf? ", "Unterdessen im Dorf: ", "Und hier? ", "Und bei uns: "];
export const OUVRE_DOUX = ["Und dann noch: ", "Und sonst? ", "Und hier: "];
export const BATI = {
  tour: ["Der Wachturm wurde {le} fertig, und von ganz oben sieht man die Straße bis zum Ende.", "Wir haben den Wachturm vergrößert, er wurde {le} fertig, und jetzt können oben zwei Leute Wache halten.", "Der Wachturm hat {le} seine ganze Höhe erreicht, und man sieht ihn als Erstes, wenn man ankommt."],
  remparts: ["Der erste Wall steht, {le} wurde er fertig. Es sind nur Holzpfähle, aber dahinter schläft es sich besser.", "Der Wall aus Stein wurde {le} fertig, mit einem Tor, breit genug für einen Karren.", "Der Wall hat {le} zwei Türme und ein Fallgitter bekommen, und abends zünden wir ganz oben Feuerschalen an."],
  auberge: ["Das Gasthaus hat {le} aufgemacht, und abends gibt es endlich Tische, Licht und Lärm.", "Wir haben das Gasthaus vergrößert, es wurde {le} fertig, und niemand isst mehr im Stehen.", "Das Gasthaus hat {le} seinen großen Saal bekommen, und das ganze Dorf passt auf einmal hinein."],
  ecurie: ["Der Stall wurde {le} fertig, und jetzt hat auch der Esel ein Dach.", "Der Stall hat {le} eine Scheune bekommen, und einen Flaschenzug, der das Heu für uns hochzieht.", "Der Stall hat {le} einen Taubenschlag bekommen, und ein Pferd aus Eisen, das zeigt, woher der Wind kommt."],
  renard: ["Der Fuchs hat {le} einen richtigen Bau bekommen, mit einer kleinen Tür zwischen den Wurzeln.", "Der Fuchsbau hat {le} eine runde Tür und einen Schornstein bekommen.", "Der Fuchsbau hat {le} ein Türmchen aus Weide bekommen, mit einem Kissen ganz oben."],
  forge: ["Die Schmiede brennt wieder, {le} ging es los, und man hört den Hammer schon am frühen Morgen.", "Die Schmiede hat {le} einen hohen Schornstein bekommen, und der Rauch zieht endlich über unsere Köpfe hinweg.", "Die Schmiede hat {le} einen großen runden Ofen bekommen, und nachts sieht man sein Leuchten vom Brunnen aus."],
  infirmerie: ["Die Krankenstube hat {le} aufgemacht, unter dem alten Bogen, und es riecht nach Minze bis zum See.", "Die Krankenstube hat {le} richtige Wände und eine Glocke bekommen, und unter der Galerie trocknen Kräuter.", "Die Krankenstube hat {le} ein Gewächshaus bekommen, und eine große Wanne für die Bäder."],
  marche: ["Der Markt hat {le} aufgemacht, mit zwei Ständen unter gestreiftem Stoff, die man von Weitem sieht.", "Der Markt hat {le} eine Holzhalle bekommen, und die Leute kommen sogar bei Regen.", "Der Markt hat {le} einen Brunnen und Girlanden bekommen, und man bleibt stehen, auch wenn man nichts kauft."],
  four: ["Lison hat {le} ihren Ofen bekommen, und morgens riecht der ganze Platz nach warmem Brot."], moulin: ["Die Mühle dreht sich, {le} ging es los, und jetzt haben wir unser eigenes Mehl."], scene: ["Auf dem Platz steht eine Bühne, {le} haben wir sie aufgebaut, und fast jeden Abend steigt jemand hinauf."],
};
export const COMPLET = "Wir haben {le} den letzten Stein gesetzt. Das ganze Dorf ist wieder aufgebaut, und ich bin zweimal herumgegangen, um es zu glauben.";
export const ARRIVE = {
  joren: "Joren kam {le} mit seinen zwei Eimern, und seitdem kommen das Wasser und die Neuigkeiten zusammen an.", marthe: "Marthe kam {le}, die Taschen voller Samen, und am nächsten Tag ging es mit dem Gemüsegarten los.", lison: "Lison kam {le}, und weil es keinen Ofen gab, hat sie ihr erstes Brot auf meinem Feuer gebacken.",
  tomaz: "Tomaz kam {le}, einen Balken auf der Schulter, und hat sich an die Arbeit gemacht, bevor er seinen Namen gesagt hat.", ruben: "Ruben kam {le} mit seiner Tochter Nine, die sieben ist und viele Fragen stellt.", thais: "Thaïs kam {le} mit ihrem Amboss, und jetzt haben wir jemanden für die Nägel.",
  odile: "Odile kam {le} mit ihrer Tasche voller Briefe. Sie war nur auf der Durchreise, und sie ist immer noch da.", solene: "Solène kam {le}, und seitdem trocknen überall Kräutersträuße.", cyprien: "Cyprien kam {le} mit seinen Stoffrollen, und das Dorf hat Farbe bekommen.",
  sacha: "Sacha kam {le} zu uns, und seitdem denkt jemand daran, alle Laternen anzuzünden.", basile: "Basile kam {le} mit seinem großen Topf, und er stellt immer einen Stuhl mehr hin, als wir brauchen.", gil: "Gil kam {le} über den See, in seinem Boot. Er redet wenig, aber wir haben ihn schon sehr gern.",
  maia: "Maïa kam {le} mit ihrer Laute, und abends bleiben wir länger am Feuer.", anselme: "Anselme kam {le} mit einem dicken Heft, und er schreibt alles auf, was wir ihm erzählen.",
};
export const ENSEMBLE = ["{noms} haben hier ihre Sachen abgestellt, und wir mussten den Tisch verlängern.", "Wir haben {noms} aufgenommen, und seitdem sitzt immer jemand am Feuer.", "{noms} wohnen jetzt bei uns, und abends rücken wir auf der Bank ein bisschen zusammen.", "Wir haben Platz gemacht für {noms}, und beim Abendessen gibt es viel mehr Geschichten."];
export const FETE = {
  lanternes: ["Wir hatten {le} die Nacht der Laternen, und ich habe eine mehr aufgehängt, für die Straße.", "Wir haben {le} die Nacht der Laternen gefeiert, und es war taghell.", "Die Nacht der Laternen war {le} wieder da, und wir haben sie bis zum Morgen brennen lassen."],
  crepes: ["Wir hatten {le} den Pfannkuchenwettbewerb, und meiner ist wieder in der Pfanne gelandet, was ja der Sinn der Sache war.", "Wir haben {le} den Pfannkuchenwettbewerb wiederholt, und auf einem Dach liegt noch einer.", "Der Pfannkuchenwettbewerb war {le} wieder da, und diesmal haben wir mehr gegessen als geworfen."],
  semis: ["Wir haben {le} alle zusammen gesät, jeder einen Samen, und jetzt warten wir, was da kommt.", "Wir haben {le} gesät, und meinen Samen habe ich an dieselbe Stelle gelegt wie letztes Jahr.", "Wir haben {le} gesät, und im Gemüsegarten war kaum noch Platz."],
  peinture: ["Wir haben {le} die Fensterläden neu gestrichen, und ich habe immer noch Farbe am Ellbogen.", "Die Fensterläden wurden {le} neu gestrichen, und sie haben schon wieder eine andere Farbe.", "Wir haben {le} die Fensterläden gestrichen, und dieses Jahr waren wir vor dem Dunkelwerden fertig."],
  courte: ["Wir haben die kürzeste Nacht {le} draußen am Feuer verbracht, und der Tag war schnell da.", "Wir haben {le} zusammen am See auf den Morgen gewartet.", "Die kürzeste Nacht war {le} wieder da, und diesmal habe ich bis zum Ende durchgehalten."],
  table: ["Wir haben {le} alle an einem Tisch gegessen, und er ging quer über den ganzen Platz.", "Der große Tisch war {le} wieder da, und ich habe bis Mitternacht abgewaschen, in guter Gesellschaft.", "Wir haben {le} den großen Tisch wieder aufgestellt, und wir sind noch lange nach dem Nachtisch sitzen geblieben."],
  pommes: ["Wir haben {le} die Äpfel gepresst, und jetzt haben wir Saft für den Winter.", "Wir haben {le} das Apfelfest gefeiert, und der Platz hat zwei Tage lang nach Zucker gerochen.", "Das Apfelfest war {le} wieder da, und aus dem Rest haben wir Kompott gekocht."],
  courges: ["Wir haben {le} Kürbisse geschnitzt, und am Abend haben sie den ganzen Weg beleuchtet.", "Wir haben {le} Kürbisse geschnitzt, und diesmal haben sie alle gelächelt.", "Die Kürbisse waren {le} wieder da, und mir wurde gesagt, der ernsteste sieht mir ähnlich."],
  soupe: ["Wir haben {le} die lange Suppe gekocht, in die jeder ein Gemüse wirft, und ich habe umgerührt.", "Wir haben {le} die lange Suppe gekocht, und ich habe eine Schale aufgehoben, falls jemand vorbeikommt.", "Die lange Suppe war {le} wieder da, und sie hat drei Tage gereicht."],
};
export const TIENT = ["Eine Schattenwelle kam {le} aus dem Nebel. Wir haben im Unterschlupf gewartet, und nichts ist kaputtgegangen.", "Die Schatten kamen {le}. Wir sind im Unterschlupf zusammengerückt, und als wir herauskamen, war alles an seinem Platz.", "Eine Schattenwelle zog {le} vorbei, und im Unterschlupf haben wir ganz leise gesungen, bis sie weg war."];
export const CASSE = ["Eine Schattenwelle kam {le} aus dem Nebel. Wir waren alle im Unterschlupf, und nur Bretter sind zerbrochen.", "Die Schatten kamen {le}. Sie haben etwas kaputt gemacht, und wir haben alle beim Reparieren geholfen.", "Eine Schattenwelle zog {le} vorbei, und am nächsten Tag haben wir die Hämmer herausgeholt."];
export const GRANDE = ["Der große Schatten kam {le}, mit einer ganzen Welle hinter sich. Im Unterschlupf haben wir uns dreimal gezählt, und wir waren alle da.", "Der große Schatten hat {le} die Welle angeführt. Im Unterschlupf hatten wir eine Decke für zwei, und niemand hat sich beschwert.", "Der große Schatten zog {le} vorbei, und als wir den Unterschlupf wieder aufmachten, ging die Sonne auf."];
export const DETAILS = [
  ["Joren wollte das Eis im Brunnen mit einem Eimer zerschlagen, und nachgegeben hat der Eimer.", "Es hat zwei Tage lang geschneit, und morgens sind wir den Spuren gefolgt, um zu sehen, wer schon wach ist.", "Marthe zeichnet ihren nächsten Gemüsegarten in den Schnee, und wenn neuer fällt, fängt sie von vorn an.", "Die Abende sind lang, also erzählen wir uns Geschichten bis zum letzten Holzscheit.", "Ich habe die große Decke herausgeholt, und plötzlich war allen kalt, direkt neben mir.", "Es wird früh dunkel, und ich zünde das Feuer an, bevor jemand fragt."],
  ["Lison hat ein viel zu salziges Brot gebacken, und wir haben es trotzdem gegessen, mit viel Wasser.", "Ein Tag war so mild, dass alle ohne Mantel hinausgegangen sind.", "Ich habe einen Schlüssel in der Asche gefunden. Wir haben jedes Schloss im Dorf probiert, und er passt nirgends.", "Eine Amsel hat sich in der Jahreszeit geirrt, und ich lege ihr Krümel hin, bis der Frühling kommt.", "Joren ist mitten in seiner eigenen Geschichte eingeschlafen, und wir werden das Ende nie erfahren.", "Die Tage werden ein bisschen länger, und wir haben es alle am selben Abend gemerkt."],
  ["Joren hat im Schlamm einen Stiefel verloren und ist auf dem anderen Fuß nach Hause gehüpft.", "Es hat viel geregnet, und das Gras war auf einmal ganz grün.", "Marthe ist beim ersten Sonnenstrahl hinausgegangen, und wir haben sie erst abends wiedergesehen, voller Erde bis zum Hut.", "Wir haben den ersten Abend ohne Handschuhe draußen verbracht, und niemand wollte hinein.", "Eine Schwalbe hat unsere Dächer besichtigt, eins nach dem anderen, und das schiefste genommen.", "Ich habe alle Winterdecken ausgeschüttelt, und jetzt riechen sie wieder nach Gras."],
  ["An einem Dienstag hat es gehagelt, und am nächsten Tag haben wir draußen gegessen und über die Sonne gejammert.", "Zwischen den Steinen auf dem Platz wächst Gras, und ich lasse es wachsen.", "Marthe hat einen Nachmittag lang mit einer Schnecke geredet, ganz vernünftig, und die Schnecke hat den Salat trotzdem gefressen.", "Ich habe das Feuer einen ganzen Nachmittag ausgehen lassen, weil es auch so warm genug war.", "Lison hat ihr Brot zum Abkühlen hinausgestellt, und als sie wiederkam, war nur noch die Hälfte da.", "Die Vögel fangen vor dem Tageslicht an, und wegen ihnen stehen wir etwas früher auf."],
  ["Joren lernt pfeifen, und das ganze Dorf hofft, dass er schnell lernt.", "Überall sind Blumen, sogar in einem alten Eimer mit Loch, den niemand ausleeren wollte.", "Die Katze isst draußen mit mir, und meistens isst sie von meinem Teller.", "Wir haben fast jeden Abend draußen gegessen, und das Feuer war nur noch zum Sehen da.", "Marthe findet, dass alles zu gut wächst, und das macht ihr Sorgen.", "Die Nächte sind mild, und manchmal schlafen wir unter den Bäumen ein."],
  ["Joren wollte zeigen, dass er drei Eimer tragen kann, und hat den ganzen Platz gegossen.", "Die Tage hören gar nicht mehr auf, und ich gehe schlafen, wenn es noch hell ist.", "Marthe zählt ihre Erdbeeren am Abend, dann am Morgen, und seit Kurzem schaut sie mich komisch an.", "Wir haben einen Abend lang die Füße in den See gehalten und kaum etwas gesagt.", "Lison backt nachts, wegen der Hitze, und das ganze Dorf träumt von Brioche.", "Ich lasse abends ein winziges Feuer brennen, nur wegen des Geräuschs."],
  ["Ich habe trotz der Hitze Suppe gekocht. Alle haben sich beschwert, und alle haben Nachschlag geholt.", "Ein großes Gewitter hat alle Eimer gefüllt, und die Luft hat zwei Tage lang gut gerochen.", "Joren hat sich zum Abkühlen in einen Eimer gesetzt, und es hat gedauert, bis er wieder draußen war.", "An einem Abend habe ich kein Feuer gemacht, und wir haben uns die Sterne angesehen.", "Mittags gibt es auf dem Platz nur einen Fleck Schatten, und wir stehen höflich dafür an.", "Marthe gießt, bevor die Sonne aufgeht, und sie flüstert dabei, um niemanden zu wecken."],
  ["Marthe hat zu viele Zucchini. Eines Morgens lagen zwei neben meinem Feuer, und am nächsten Tag vier.", "Es gab einen ganzen Tag, an dem niemand irgendetwas getan hat, und das war sehr schön.", "Lison tut Rosmarin in ihr Brot, und ich hoffe, sie bleibt dabei.", "Wir haben hinter dem Berg Sternschnuppen gesehen, und jeder hat seinen Wunsch für sich behalten.", "Die Katze hat drei Tage im Wäschekorb geschlafen, und wir haben die Wäsche verschoben.", "Ich habe angefangen, Holz für den Winter hereinzuholen, und alle haben gelacht und dabei Pfirsiche gegessen."],
  ["Joren hat einen Frosch aus dem Brunnen gezogen, und der wollte nicht mehr aus dem Eimer.", "Der Nebel bleibt bis zehn Uhr, dann ist der See auf einmal da.", "Marthe hat einen so dicken Kürbis geerntet, dass wir ihn zum Platz gerollt haben, und beinahe wäre er in meinem Feuer gelandet.", "Wir haben das große Abendfeuer wieder angezündet, und alle sind näher gerückt, ohne ein Wort.", "Ich habe einen ganzen Vormittag meinen Schal gesucht, und ich hatte ihn um den Hals.", "Die Bäume unten am See sind gelb geworden, und abends gehen wir sie anschauen."],
  ["Ich habe alle Blätter vom Platz gefegt, und der Wind hat gewartet, bis ich fertig war, um sie wieder hinzulegen.", "Das ganze Tal ist rot und gelb, und wir gehen langsamer, um etwas davon zu haben.", "Lison hat eine so breite Torte gebacken, dass sie nicht durch die Tür ging, also haben wir sie draußen gegessen.", "Wir zünden die Laternen jetzt vor dem Abendessen an, und man sieht sie vom See aus.", "Joren kündigt Regen an, und meistens steht er dabei schon im Regen.", "Wir haben Kastanien für den ganzen Winter gesammelt, und jeden Abend verbrennen wir uns die Finger."],
  ["Joren hatte drei Tage keine Stimme, und wir mussten die Neuigkeiten aus seinen Gesten raten.", "Der Nebel hat fast jeden Morgen die Straße versteckt, und wir haben uns angewöhnt, auf Schritte zu horchen.", "Marthe hat ihr Gemüse mit alten Laken zugedeckt, und sie wünscht ihm eine gute Nacht.", "Es hat lange geregnet, und wir sind alle auf derselben Seite des Feuers zusammengerückt.", "Wir haben einen wackeligen Stuhl verbrannt, und alle, die je davon gefallen sind, haben zugesehen.", "Der Abend kommt schnell, und die Suppe ist früher fertig."],
  ["Lison hat Kekse für das Fest versteckt, und alle wissen wo, nur sie nicht mehr.", "Der Frost hat den Platz eine Woche lang weiß gemacht, und morgens haben wir uns kaum getraut, daraufzutreten.", "Um fünf wird es dunkel, und um fünf nach fünf fragt jemand, was es zu essen gibt.", "Ich habe das Feuer eine ganze Nacht gehütet, weil ich nicht müde war und es schön warm war.", "Joren hat eine Schleife an seinen ältesten Eimer gebunden, und er fragt jeden nach seiner Meinung.", "Wir haben die alten Schalen wieder herausgeholt, und es waren genau genug für alle."],
];
export const APRES = [
  ["Im Februar wird es noch kalt sein, aber ich habe Holz für alle.", "Im Februar sind die Tage schon ein bisschen länger.", "Der Februar ist kurz, und wir verbringen ihn im Warmen."], ["Im März stecken wir wieder die Nase nach draußen.", "Im März kommen die Schwalben zurück, und morgens wird es lauter.", "Im März gibt es Schlamm und Sonne, oft am selben Tag."],
  ["Im April stellen wir den großen Tisch nach draußen.", "Im April schießt alles auf einmal aus der Erde, wie jedes Jahr.", "Im April essen wir draußen zu Abend, mit den Mänteln."], ["Im Mai blüht es bis zum See hinunter.", "Im Mai lassen wir die Türen offen.", "Im Mai rücke ich die Bank in den Schatten."],
  ["Im Juni gibt es Kirschen, und ich weiß, an welchem Baum.", "Im Juni sind die Abende lang, und davon haben wir dann alle etwas.", "Im Juni schauen wir uns den Sonnenuntergang am See an."], ["Im Juli suchen wir den Schatten, und ich weiß, wo er sich versteckt.", "Im Juli gehen wir abends in den See.", "Im Juli koche ich kalte Suppe."],
  ["Im August leben wir von morgens bis abends draußen.", "Im August gibt es Tomaten für alle.", "Im August setze ich mich etwas öfter hin."], ["Im September hole ich das Holz herein, ganz ohne Eile.", "Im September gibt es Nüsse und Äpfel.", "Im September wird das Licht auf dem See weicher."],
  ["Im Oktober sind die Bäume rot, und meinen habe ich mir schon ausgesucht.", "Im Oktober kommt der große Topf wieder aufs Feuer.", "Im Oktober werden die Abende länger, und es gibt noch Geschichten zu erzählen."], ["Im November wird es grau, und ich mache ein größeres Feuer.", "Im November sieht man die Straße nicht immer, aber sie ist da.", "Im November reparieren wir im Warmen alles, was so herumliegt."],
  ["Im Dezember wird es voll am Feuer, und ich habe Platz gemacht.", "Im Dezember hole ich den guten Honig heraus.", "Im Dezember zünden wir die Laternen früher an."], ["Im Januar fängt ein neues Jahr an, und das Feuer bleibt dasselbe.", "Im Januar ändere ich nichts, denn alles ist gut.", "Im Januar wird es kalt, und wir erzählen uns das Jahr."],
];
