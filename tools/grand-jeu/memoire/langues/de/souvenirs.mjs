/* Les souvenirs en allemand. Mêmes clés et mêmes rangs que ../../textes-souvenirs.mjs, ../../../progression/habitants.mjs et annee.mjs. */
import { grand, moisDe, nomDuJour } from "./mots.mjs";

export const PREMIER_JOUR = ["Der erste Tag", "Ein Feuer, ein Brunnen, und Isaure macht Platz auf der Bank."];
export const ARRIVE = {
  isaure: PREMIER_JOUR, joren: ["Joren stellt seine Eimer ab", "Er wollte nur Hallo sagen. Er ist geblieben."],
  marthe: ["Marthe holt ihre Samen heraus", "Sie hat sich die Erde angesehen, bevor sie sich die Leute angesehen hat."],
  lison: ["Lison kommt an", "Sie hat gefragt, ob man auf dem Feuer backen kann. Man konnte."],
  tomaz: ["Tomaz kommt an", "Er hat Hallo gesagt und dann einen Balken abgelegt. Mehr Gepäck hatte er nicht."],
  ruben: ["Ruben und Nine kommen an", "Er hat sich den höchsten Punkt ausgesucht. Sie hat sich einen Kiesel ausgesucht."], nine: ["Nine kommt an", "Sie hat sich einen Kiesel ausgesucht."],
  thais: ["Thaïs kommt an", "Man hat sie von Weitem gehört: Sie zog einen Amboss hinter sich her."],
  odile: ["Odile kommt an", "Sie war nur auf der Durchreise. Sie hat gefragt, ob noch Suppe da ist."],
  solene: ["Solène kommt an", "Sie ist einem Duft von Minze gefolgt."],
  cyprien: ["Cyprien kommt an", "Ein Karren, der quietscht, und obendrauf jemand, der alle grüßt."],
  sacha: ["Sacha kommt an", "Im Dunkeln kam eine Laterne näher, ganz von allein."],
  basile: ["Basile kommt an", "Er hat gefragt, wie viele wir sind. Dann hat er einen größeren Topf herausgeholt."],
  gil: ["Gil kommt an", "Eines Morgens lag ein Boot am Ufer, und jemand schlief darin."],
  maia: ["Maïa kommt an", "Zuerst haben wir die Melodie gehört. Sie kam danach."],
  anselme: ["Anselme kommt an", "Er hat gefragt, wer den Brunnen repariert hat, und ein Heft aufgeschlagen."],
};
export const BATI = {
  tour: [["Der Wachturm steht", "Man steigt hinauf, um die Straße zu sehen. Man steigt hinunter, wenn es Suppe gibt."], ["Der Wachturm bekommt ein Stockwerk", "Von da oben zählen wir die Schornsteine."], ["Der Wachturm ist fertig", "Man sieht den Regen kommen, und auch die Freunde."]],
  remparts: [["Der erste Wall", "Schön gerade Pfähle und ein Tor aus Brettern. Auf dieser Seite sind wir zu Hause."], ["Der Wall wird aus Stein", "An zwei Ecken stehen noch die alten Pfähle. Die Steine haben nicht gereicht."], ["Der Wall ist fertig", "Jemand hat schon einen Blumentopf daraufgestellt."]],
  auberge: [["Das Gasthaus macht auf", "Ein Strohdach, zwei Tische draußen, und schon fragt jemand, was es zu essen gibt."], ["Das Gasthaus wird größer", "Wir haben die Wand versetzt. Auch die Geschichten brauchen jetzt mehr Platz."], ["Das Gasthaus ist fertig", "Dort brennt Licht bis spät."]],
  ecurie: [["Der Stall steht", "Der Esel hat sich die Tür lange angesehen, bevor er hineinging."], ["Der Stall wird größer", "Es ist Platz für alle, die noch kommen."], ["Der Stall ist fertig", "Morgens riecht es nach Stroh und Brot."]],
  renard: [["Ein Bau für den Fuchs", "Er hat so getan, als hätte er ihn nicht gesehen. Am nächsten Tag schlief er darin."], ["Der Fuchsbau ist gewachsen", "Der Fuchs ist einmal herumgegangen, als wäre das ganz normal."], ["Der Fuchsbau ist fertig", "An manchen Abenden schauen ganz oben zwei Ohren heraus."]],
  forge: [["Die Schmiede steht", "Thaïs hat dem Amboss schon einen Namen gegeben."], ["Die Schmiede wird größer", "Man hört sie bis ans Ende der Wiese."], ["Die Schmiede ist fertig", "Abends glüht sie noch lange rot."]],
  infirmerie: [["Die Krankenstube macht auf", "Drei Betten, ein paar Gläser, und überall Minze."], ["Die Krankenstube wird größer", "Inzwischen gibt es dort mehr Tassen als Gläser."], ["Die Krankenstube ist fertig", "Man kommt vor allem zum Reden."]],
  marche: [["Der Markt macht auf", "Das Salz war bis zum Abend nicht zu finden."], ["Der Markt wird größer", "Es gibt einen Gang mehr, und man verläuft sich gern darin."], ["Der Markt ist fertig", "Man kommt, um Garn zu kaufen. Zwei Stunden später geht man wieder."]],
  four: [["Der Backofen ist fertig", "Sechs Brote, goldbraun von allen Seiten."]],
  moulin: [["Die Mühle dreht sich", "Sie dreht sich sogar, wenn niemand hinschaut."]],
  scene: [["Die Bühne steht", "Niemand wollte sich als Erster hinauftrauen."]],
};
export const HUITIEME = "Es ist das {rang} Gebäude. Langsam kann man sich hier verlaufen.";
export const RANGS = { 6: "sechste", 7: "siebte", 8: "achte", 9: "neunte", 10: "zehnte", 11: "elfte" };
export const COMPLET = ["Alles ist gebaut", "Jemand hat Späne zusammengefegt. Jemand anderes hat gefragt, was es zu essen gibt."];
export const ATTAQUE = {
  tient: ["Die erste Schattenwelle", "Sie kam aus dem Nebel. Wir haben im Unterschlupf gewartet, und der Wall hat gehalten."], tientSans: ["Die erste Schattenwelle", "Sie kam aus dem Nebel. Wir haben im Unterschlupf gewartet, und nichts ist kaputtgegangen."],
  casse: ["Die erste Schattenwelle", "Sie kam aus dem Nebel. Wir haben im Unterschlupf gewartet, dann haben alle zum Hammer gegriffen."],
  geant: ["Der große Schatten", "Eine ganze Welle folgte ihm. Im Unterschlupf haben wir uns dreimal gezählt. Wir waren alle da."],
};
export const AN = [["Ein Jahr", "Vor einem Jahr gab es hier nur einen kaputten Brunnen. Heute kommen {n} Leute zum Trinken her."], ["Zwei Jahre", "Niemand erinnert sich an die Stille."], ["Drei Jahre", "Die Kinder der ersten Samen spenden Schatten."], ["Vier Jahre", "Wir sagen nicht mehr „das Dorf“. Wir sagen „bei uns“."]];
export const SAISON = { hiver: "Es ist Winter", printemps: "Es ist Frühling", ete: "Es ist Sommer", automne: "Es ist Herbst" };
export const TEMPS = {
  sentier: "Ein Pfad", mousse: "Moos am Brunnen", "arbre-1": "Ein Ast mehr", nid: "Ein Nest", lierre: "Efeu", "arbre-2": "Etwas Schatten", volets: "Die Farbe der Türen", "taille-1": "Es fehlt ein Fingerbreit", verger: "Ein kleiner Obstgarten",
  banc: "Zwei Mulden in der Bank", abeilles: "Bienen", "arbre-3": "Die ersten Früchte", "taille-2": "Nine berührt das Seil", "famille-renard": "Noch mehr Füchse", "chemin-lac": "Eine richtige Straße",
};
export const MOMENT = {
  isaure: ["Zwei Schalen", "Die Straße", "Die zweite Schale", "Ein Brief", "Die offene Tür", "Das Feuer hüten"], joren: ["Die Eimer", "Das falsche Beet", "Lisons Brot", "Eine ganz frische Neuigkeit", "Der verlorene Eimer", "Das richtige Datum"],
  marthe: ["Das Rotkehlchen", "Äpfel gegen Brot", "Eine Reihe mehr", "Die geteilte Minze", "Nines Reihe", "Eine Bank am Gemüsegarten"], lison: ["Das erste Brot", "Ein warm gehaltenes Brot", "Ein richtiger Backofen", "Das Brot in Dorfform", "Zwanzig Brote", "Nines Brot"],
  tomaz: ["Ein guter Balken", "Ein Zeichen", "Der krumme Nagel", "Offene Arme", "„Danke.“", "Sein Holz, ihr Eisen"], thais: ["Der Amboss", "Der Eimer mit dem Fisch", "Ohne ein Wort", "Die Kelle", "Der Schlüssel", "Im Takt"],
  odile: ["Ganz unten in den Taschen", "Samen von anderswo", "Gute Reise, am Mittag", "Ein Zimmer", "Nach dem Regen", "Odiles Tasche"], solene: ["Der Duft der Minze", "Aus Höflichkeit", "Zu zweit schweigen", "Sachas Grimassen", "Heißes Wasser", "Der rote Faden"],
  cyprien: ["Das schönste Stück", "Der Preis des Brotes", "Eine verlorene Wette", "Die falsche Karte", "Der Taschenamboss", "Gegen Kiesel"], sacha: ["Schief", "Die Laterne", "Ein Spiel ohne Regeln", "Für nichts", "Fast eine Minute", "Gewinnen lassen"],
  basile: ["Ein Stuhl mehr", "Zwei Suppen", "Der Teller", "Eine Geschichte von Sternen", "Das Geschirrtuch", "Die ersten Speisekarten"], ruben: ["Das Boot in der Ferne", "Die Wolke", "Im Stehen eingeschlafen", "Ein Kiesel da oben", "Der Regen", "Herunter zur Suppe"],
  nine: ["Kiesel", "Der gepflanzte Kiesel", "So groß ist Nine", "Ein Hammer für die Hosentasche", "Den eigenen Namen schreiben", "Eine höhere Kerbe"], gil: ["Bis morgen", "Über Wasser reden", "Dem See zuhören", "Der Fisch von morgen", "Algen", "Zwei Plätze im Boot"],
  maia: ["Der Ton im Eimer", "Langsam tanzen", "Für den See", "Von oben und von unten", "Eine alte Melodie", "Die Melodie des Dorfes"], anselme: ["Die Brille", "Zwei Erinnerungen", "Im Mehl", "Ein Name an der Mauer", "Tomaz’ Geheimnis", "Seit dem Brunnen"],
};
export const MOMENT_TEXTE = {
  "isaure-1": "Isaure stellt zwei Schalen ans Feuer. Die zweite nimmt niemand.", "isaure-2": "Isaure schaut lange auf die Straße. Sie sagt, sie behält das Wetter im Auge.", "isaure-3": "Joren füllt Isaures zweite Schale. Er stellt keine Fragen.",
  "isaure-4": "Isaure gibt Odile einen Brief mit. Sie sagt nicht, für wen.", "isaure-5": "Tomaz repariert Isaures Tür. Ausnahmsweise bleibt sie offen.", "isaure-6": "Isaure bringt Nine bei, das Feuer zu hüten.",
  "joren-1": "Joren zählt seine Eimer. Einer fehlt, wie immer.", "joren-2": "Joren gießt für Marthe ein Beet. Es war das falsche Beet.", "joren-3": "Joren sagt Lison, dass ihr Brot fertig ist. Sie isst es schon.",
  "joren-4": "Odile gibt Joren eine Neuigkeit. Ausnahmsweise ist sie ganz frisch.", "joren-5": "Sacha findet Jorens verlorenen Eimer. Er diente als Trommel.", "joren-6": "Anselme schreibt Jorens Neuigkeiten auf, mit dem richtigen Datum.",
  "marthe-1": "Ein Rotkehlchen folgt Marthe überallhin. Sie tut, als merkte sie nichts.", "marthe-2": "Marthe bringt Lison Äpfel. Sie geht mit Brot nach Hause.", "marthe-3": "Marthe sät eine Reihe mehr. Sie sagt nicht, für wen.",
  "marthe-4": "Marthe und Solène wollen dieselbe Minze. Sie teilen die Pflanze.", "marthe-5": "Nine tritt auf die Saat. Marthe schenkt ihr eine eigene Reihe.", "marthe-6": "Marthe stellt eine Bank an den Gemüsegarten. Das Rotkehlchen ist vor ihr da.",
  "lison-1": "Lison lässt alle ihr erstes Brot probieren. Auf einer Seite ist es schwarz.", "lison-2": "Lison hält Joren ein Brot warm. Er kommt, als es kalt ist.", "lison-3": "Lison wünscht sich von Tomaz einen richtigen Ofen. Er misst die Stelle aus und sagt nichts.",
  "lison-4": "Lison backt ein Brot in Form des Dorfes. Niemand traut sich, es anzuschneiden.", "lison-5": "Basile bestellt zwanzig Brote. Lison zählt dreimal nach, dann lacht sie.", "lison-6": "Nine knetet ihr erstes Brot. Lison legt es mitten zwischen die anderen.",
  "tomaz-1": "Tomaz klopft an einen Balken und horcht. Der gefällt ihm.", "tomaz-2": "Marthe findet ein Zeichen unter einem Balken. Tomaz schaut woandershin.", "tomaz-3": "Tomaz bringt Thaïs einen krummen Nagel. Ein Schlag, und er ist gerade.",
  "tomaz-4": "Sacha klettert auf ein neues Dach. Tomaz bleibt mit offenen Armen darunter stehen.", "tomaz-5": "Nine fragt, was das Zeichen bedeutet. Tomaz antwortet: „Danke.“", "tomaz-6": "Tomaz und Thaïs machen eine Bank fertig: sein Holz, ihr Eisen.",
  "thais-1": "Thaïs stellt den Amboss vor ihrer Tasche ab. Der Boden bebt ein wenig.", "thais-2": "Thaïs macht einem von Jorens Eimern einen neuen Henkel. Sie graviert einen Fisch hinein.", "thais-3": "Tomaz und Thaïs arbeiten nebeneinander. Sie haben kein Wort gesagt.",
  "thais-4": "Thaïs schmiedet Solène eine Kelle. Solène wollte einen Teelöffel.", "thais-5": "Cyprien will einen Schlüssel von Thaïs verkaufen. Er öffnet nichts, sagt sie.", "thais-6": "Maïa spielt neben der Schmiede. Die Hammerschläge fallen im Takt.",
  "odile-1": "Odile leert ihre Taschen: drei Äpfel, zwei Briefe, ein Kiesel.", "odile-2": "Odile bringt Samen aus einem anderen Weiler mit. Marthe kennt sie nicht.", "odile-3": "Odile bricht im Morgengrauen auf. Joren wünscht ihr mittags eine gute Reise.",
  "odile-4": "Basile hält ein Zimmer für Odile frei. Sie lässt ihren Wanderstock dort.", "odile-5": "Odile und Gil warten, bis der Regen aufhört. Die Sonne scheint schon lange.", "odile-6": "Odile stellt ihre Tasche endgültig ab. Einen Apfel behält sie bei sich.",
  "solene-1": "Solène breitet ihre Kräuter in der Sonne aus. Das ganze Dorf riecht nach Minze.", "solene-2": "Solène gibt Tomaz einen Kräutertee. Er trinkt ihn aus Höflichkeit aus.", "solene-3": "Solène setzt sich zu Isaure. Sie schweigen, und das ist sehr schön.",
  "solene-4": "Sacha probiert alle Kräutertees. Solène notiert jede Grimasse.", "solene-5": "Solène gibt Basile heißes Wasser. Er findet es sehr gelungen.", "solene-6": "Nine versorgt einen gebrochenen Ast. Solène leiht ihr dafür Garn.",
  "cyprien-1": "Cyprien packt seinen Stand aus. Das schönste Stück behält er selbst.", "cyprien-2": "Cyprien feilscht mit Lison um ein Brot. Am Ende zahlt er das Doppelte.", "cyprien-3": "Cyprien verliert eine Wette gegen Sacha. Er fegt bis mittags den Platz.",
  "cyprien-4": "Odile schaut sich Cypriens Karte an. Sie ist falsch, und er wusste es.", "cyprien-5": "Cyprien schenkt Thaïs einen Taschenamboss. Sie trägt ihn als Kette.", "cyprien-6": "Nine passt auf Cypriens Stand auf. Sie verkauft alles gegen Kiesel.",
  "sacha-1": "Sacha hängt eine Laterne schief auf. Mit Absicht.", "sacha-2": "Isaure rückt Sachas Laterne gerade. Am nächsten Tag hängt sie wieder schief.", "sacha-3": "Sacha erfindet ein Spiel. Niemand kennt die Regeln, und Joren gewinnt.",
  "sacha-4": "Sacha macht Rubens Glocke nach. Alle kommen umsonst heraus.", "sacha-5": "Gil bringt Sacha das Schweigen bei. Es hält fast eine Minute.", "sacha-6": "Sacha lässt Nine gewinnen. Nine hat es gemerkt und sagt nichts.",
  "basile-1": "Basile zählt die Stühle. Er stellt einen dazu, für alle Fälle.", "basile-2": "Basile und Lison vergleichen ihre Suppen. Isaure gewinnt, ohne mitzumachen.", "basile-3": "Basile erkennt an Cypriens Stand einen Teller wieder. Es war seiner.",
  "basile-4": "Basile bringt Ruben eine Schale hinauf. Zurück kommt er mit einer Geschichte von Sternen.", "basile-5": "Basile wünscht sich von Maïa eine Melodie. Er wischt sich mit dem Geschirrtuch die Augen.", "basile-6": "Anselme liest Basile seine ersten Speisekarten vor. Er erinnert sich an jedes Gericht.",
  "ruben-1": "Ruben sieht ein Boot am anderen Ende des Sees. Er verfehlt die Stufe.", "ruben-2": "Isaure und Ruben halten zusammen Wache. Sie sieht die Wolke vor ihm.", "ruben-3": "Ruben schläft im Stehen ein. Solène legt ihm ein Tuch um die Schultern.",
  "ruben-4": "Nine leiht ihrem Vater einen Kiesel. Er hat ihn da oben immer bei sich.", "ruben-5": "Ruben meldet Regen. Gil hatte ihn schon vor einer Stunde gehört.", "ruben-6": "Ruben kommt zur Suppe herunter. Niemand hatte ihn gerufen.",
  "nine-1": "Nine sortiert ihre Kiesel. „Ruben hat mich beim Wachehalten gefunden. Sein bester Fund, sagt er.“", "nine-2": "Nine hat einen Kiesel gepflanzt. Marthe gießt ihn und sagt nichts.", "nine-3": "Tomaz ritzt in einen Pfosten, wie groß Nine ist.",
  "nine-4": "Thaïs schmiedet einen Hammer in Nines Größe. Er passt in die Hosentasche.", "nine-5": "Anselme bringt Nine bei, ihren Namen zu schreiben. Sie schreibt ihn überallhin.", "nine-6": "Tomaz macht eine höhere Kerbe. Nine prüft zweimal nach.",
  "gil-1": "Gil lässt einen Fisch wieder frei. Er sagt ihm: bis morgen.", "gil-2": "Gil und Joren reden eine Stunde lang über Wasser. Nicht über dasselbe.", "gil-3": "Gil bringt Nine bei, dem See zuzuhören. Sie hört vor allem ihren Bauch.",
  "gil-4": "Cyprien kauft einen Fisch, den Gil noch gar nicht gefangen hat.", "gil-5": "Gil bringt Algen für den Gemüsegarten. Marthe schnuppert daran, dann sagt sie Ja.", "gil-6": "Gil nimmt Isaure mit auf den See. Sie rudert, er hört zu.",
  "maia-1": "Maïa sucht einen Ton. Sie findet ihn in einem von Jorens Eimern.", "maia-2": "Maïa spielt schnell. Sacha tanzt langsam, mit Absicht.", "maia-3": "Maïa spielt für den See. Gil versichert, dass es den Fischen gefallen hat.",
  "maia-4": "Ruben pfeift da oben eine Melodie. Maïa spielt sie von unten weiter.", "maia-5": "Maïa spielt eine alte Melodie. Isaure kennt den Text und schweigt.", "maia-6": "Maïa hat die Melodie des Dorfes geschrieben. Alle hören darin ihr eigenes Geräusch.",
  "anselme-1": "Anselme sucht seine Brille. Sie sitzt auf seiner Stirn.", "anselme-2": "Anselme fragt Joren nach seiner ersten Erinnerung an hier. Er hat zwei.", "anselme-3": "Lison findet Anselmes Brille im Mehl.",
  "anselme-4": "Anselme liest Isaure einen Namen vor, der in die alte Mauer geritzt ist. Sie hört zu.", "anselme-5": "Anselme hat alle Zeichen von Tomaz gefunden. Er behält das Geheimnis für sich.", "anselme-6": "Anselme liest die Geschichte des Dorfes vor, vom Brunnen an. Alle sind da.",
};
export const FETES = {
  lanternes: ["Die Nacht der Laternen", ["Vor jeder Tür eine Laterne. Niemand geht früh schlafen.", "Dieses Jahr reichen die Laternen bis hinunter zum See.", "Jeder hängt eine Laterne für jemand anderen auf."]],
  crepes: ["Der Pfannkuchenwettbewerb", ["Alle werfen einen Pfannkuchen hoch. Das Dach behält einen.", "Isaure gewinnt den Wettbewerb. Sie bittet darum, nicht darüber zu reden.", "Der Pfannkuchen vom Dach ist wieder da. Er ist gefroren."]],
  semis: ["Die erste Aussaat", ["Jeder pflanzt einen Samen und sagt nicht, welchen.", "Die Samen vom letzten Jahr blühen. Marthe erkennt alle wieder.", "Wir säen einen großen Kreis mitten auf der Wiese."]],
  peinture: ["Der Tag der Fensterläden", ["Wir streichen die Fensterläden. Auf den Leuten ist mehr Farbe.", "Die Fensterläden wechseln die Farbe. Tomaz bittet um einen einzigen Ton.", "Jeder streicht den Laden von nebenan. Heimlich."]],
  courte: ["Die kürzeste Nacht", ["Wir warten am Feuer auf den Tag. Er ist schnell da.", "Wir warten am See auf den Tag, die Füße im Wasser.", "Diesmal schlafen alle ein, bevor der Tag kommt."]],
  table: ["Der große Tisch", ["Ein einziger Tisch quer über den Platz. Es fehlen drei Stühle.", "Der Tisch ist länger als der Platz. Wir essen auf der Wiese.", "Auf jedem Stuhl steht ein Name. Deiner auch."]],
  pommes: ["Das Apfelfest", ["Wir pressen die Äpfel. Die Bienen laden sich selbst ein.", "Der dickste Apfel trägt einen Hut.", "Wir pflanzen einen Kern aus der ersten Ernte."]],
  courges: ["Die Grimassen", ["Wir schnitzen Kürbisse. Einer sieht aus wie Joren.", "Dieses Jahr lächeln alle Kürbisse.", "Die Kürbisse tragen Hüte. Niemand weiß, wer das war."]],
  soupe: ["Die lange Suppe", ["Jeder wirft ein Gemüse in den Topf. Er läuft über.", "Die Suppe hat drei Tage gekocht. Sie hat schon fast einen Namen.", "Eine Schale bleibt für alle, die auf der Straße vorbeikommen."]],
};
export const SAISONS = {
  hiver: ["Auf den Dächern liegt Schnee. Das Dorf redet leiser.", "Ein frostiger Winter: Morgens knackt es am Ufer.", "Ein milder Winter: Jeden Morgen steigt Nebel aus dem See."],
  printemps: ["Die Wiese ist gelb von einem Ende zum anderen.", "Der Bach ist ein wenig über die Ufer getreten. Überall spiegelt es sich.", "Die Bäume blühen früher als alles andere."],
  ete: ["Das Gras ist hoch. Wir verlieren darin einen Eimer, dann Joren.", "Ein trockener Sommer: Am See kommt ein kleiner Strand zum Vorschein.", "Ein Sommer voller Gewitter: Alles ist sehr grün."],
  automne: ["Die Bäume sind rot, alle am selben Tag.", "Ein windiger Herbst: Die Blätter fliegen bis in den Brunnen.", "Ein goldener Herbst, der gar nicht mehr aufhört."],
};
export const TEMPS_TEXTE = {
  sentier: "Wo alle entlanggehen, entsteht ein Pfad.", mousse: "Am Brunnenrand wächst Moos.", "arbre-1": "Der kleine Baum auf dem Platz hat einen Ast mehr.", nid: "Unter dem höchsten Dach ist ein Nest aufgetaucht.", lierre: "An der alten Mauer klettert Efeu hoch.", "arbre-2": "Der Baum auf dem Platz spendet endlich jemandem Schatten.",
  anniversaire: "Vor einem Jahr gab es hier nur einen kaputten Brunnen.", volets: "Das Holz der Türen hat die Farbe unserer Hände angenommen.", "taille-1": "Nine kommt immer noch nicht an das Seil. Es fehlt ein Fingerbreit.", verger: "Aus Odiles Apfelkernen sind kleine Bäume geworden.", banc: "Die Bank am Brunnen hat zwei Mulden, genau da, wo man sitzt.", abeilles: "Ein Bienenschwarm ist in die Mauer gezogen, auf der Sonnenseite.",
  "arbre-3": "Der Baum auf dem Platz trägt seine ersten Früchte.", "taille-2": "Nine berührt das Seil am Brunnen. Das ganze Dorf hat davon erfahren.", "famille-renard": "Wir zählen mehr Füchse als früher. Sie zählen auch.", "chemin-lac": "Aus dem Weg zum See ist eine richtige Straße geworden.", "deux-ans": "Zwei Jahre. Niemand erinnert sich an die Stille.",
};
export const AUSSI = {
  marthe: "Marthe kam an. Sie hat sich die Erde angesehen, bevor sie sich die Leute angesehen hat.", lison: "Lison kam an. Sie hat gefragt, ob man auf dem Feuer backen kann.", tomaz: "Tomaz kam an. Er hat einen Balken abgelegt.",
  ruben: "Ruben und Nine kamen an. Er hat sich den höchsten Punkt ausgesucht, sie einen Kiesel.", nine: "Nine kam an. Sie hat sich einen Kiesel ausgesucht.", thais: "Thaïs kam an. Sie zog einen Amboss hinter sich her.",
  odile: "Odile kam an. Sie hat gefragt, ob noch Suppe da ist.", solene: "Solène kam an. Sie ist einem Duft von Minze gefolgt.", cyprien: "Cyprien kam an, auf einem Karren, der quietscht.",
  sacha: "Im Dunkeln kam eine Laterne näher, ganz von allein. Es war Sacha.", basile: "Basile kam an. Er hat einen größeren Topf herausgeholt.", gil: "Gil kam an. Er schlief in seinem Boot.",
  maia: "Maïa kam an. Ihre Musik hatten wir schon vorher gehört.", anselme: "Anselme kam an. Er hat gefragt, wer den Brunnen repariert hat.",
};

/* ---------------------------------------------------------------- le sport */
const PREMIER = { course: "dein erster Lauf", marche: "dein erster Marsch", velo: "deine erste Radtour", natation: "dein erstes Schwimmen" };
const PLUS_LONG = { course: "dein längster Lauf", marche: "dein längster Marsch", velo: "deine längste Radtour", natation: "deine längste Strecke im Wasser" };
const EN = { course: "im Laufschritt", marche: "zu Fuß", velo: "mit dem Rad", natation: "im Wasser" };
const NOUVEAU = { course: "Ein erster Lauf", marche: "Ein erster Marsch", velo: "Eine erste Radtour", natation: "Zum ersten Mal schwimmen", muscu: "Eine erste Einheit Krafttraining", yoga: "Eine erste Einheit Yoga", danse: "Eine erste Einheit Tanzen", grimpe: "Eine erste Einheit Klettern" };
const ANNEE = { course: "Der erste Lauf", marche: "Der erste Marsch", velo: "Die erste Radtour", natation: "Das erste Schwimmen" };
const min = (t) => t[0].toLowerCase() + t.slice(1), tour = (k, ...l) => l[k % l.length];
export const CAP = { pied: "zu Fuß", velo: "mit dem Rad" };
export const SPORT = {
  premiere: () => ["Deine erste Einheit", "Das Feuer brannte schon.", "deine erste Einheit."],
  compte: ({ nombre, date, k }) => [`${nombre} Einheiten`, tour(k, `Die allererste war am ${date}.`, `Alles hat am ${date} angefangen, ganz leise.`, `Da war der ${date}. Und dann alle anderen.`, `Seit dem ${date} hat jede etwas hiergelassen.`, `Die erste stammt vom ${date}. Diese hier sieht ihr ein bisschen ähnlich.`), null],
  retour: ({ k }) => ["Da bist du ja wieder", tour(k, "Jemand hat die Bank verrückt, um dir Platz zu machen.", "Es war noch Suppe da, ganz zufällig.", "Dein Stuhl stand noch an derselben Stelle."), "Du hast wieder angefangen. Wir hatten deinen Platz freigehalten."],
  "nouveau-sport": ({ famille, jour, k }) => [NOUVEAU[famille] || "Ein ganz neuer Sport", tour(k, `Es war ein ${jour}. Wir haben extra eine Seite dafür aufgeschlagen.`, `Ein ${jour}. Wir wussten noch nicht, was daraus wird.`, `Ein ${jour}, einfach mal so.`), `${min(NOUVEAU[famille] || "ein ganz neuer Sport")}.`],
  seuil: ({ famille, seuil, valeur, jour }) => { const x = `${PREMIER[famille]} über ${seuil} ${famille === "natation" ? "m" : "km"}`; return [grand(x), `Genau ${valeur}, an einem ${jour}.`, `${x}.`]; },
  "plus-loin": ({ famille, valeur, jour, k }) => [`${valeur} ${EN[famille]}`, `Ein ${jour}, ${PLUS_LONG[famille]} bis dahin. ${tour(k, "Wir hatten eine Laterne brennen lassen.", "Wir haben bis zum Nachtisch darüber geredet.", "Es war noch Brot da, und wir hatten es aufgehoben.", "Der Rückweg kam einem kürzer vor.", "Jemand wollte das auf einer Karte sehen.", "Noch nie war die Bank so bequem.", "Alle haben gefragt, wie es da draußen war.", "Niemand hat etwas gesagt, aber der Käse kam auf den Tisch.", "Am Abend hattest du das beste Ende der Bank.", "Wir wollten wissen, was es am anderen Ende gab.", "Die Suppe hatte im Warmen gewartet.", "Jemand hatte die Kurven gezählt. Du nicht.")}`, `${PLUS_LONG[famille]}: ${valeur}.`, `${grand(PLUS_LONG[famille])} bis dahin.`],
  "plus-lourd": ({ valeur, jour, k }) => [`${valeur} gehoben`, `Ein ${jour}, dein schwerstes Gewicht bis dahin. ${tour(k, "Der Boden hat nichts gesagt.", "Ein Balken fühlte sich plötzlich leicht.", "Ganz sanft wieder abgelegt.", "Sogar der Amboss hat zugeschaut.", "Zwei Leute wollten genauso viel heben. Sie haben sich hingesetzt.", "Zum Vergleich haben wir Joren gewogen, mit beiden Eimern.", "Ein leiser dumpfer Ton, dann Ruhe.")}`, `dein schwerstes Gewicht: ${valeur}.`, "Dein schwerstes Gewicht bis dahin."],
  "plus-haut": ({ valeur, jour, k }) => [`${valeur} bergauf`, `Ein ${jour}, dein höchster Anstieg bis dahin. ${tour(k, "Und dann der Weg hinunter.", "Von da oben muss man alles gesehen haben.", "Der Wind war auch dabei.")}`, `dein höchster Anstieg: ${valeur}.`, "Dein höchster Anstieg bis dahin."],
  cap: ({ quoi, valeur, mois, k }) => [`${valeur} ${quoi}`, tour(k, `Insgesamt, seit ${mois}. Ganz ohne Eile.`, `Seit ${mois}, ein Stück Weg nach dem anderen.`, `Das alles seit ${mois}. Aneinandergelegt wäre das eine schöne Straße.`, `Seit ${mois}. Wir haben auf einer Karte nachgesehen: Es ragt über den Rand.`, `Seit ${mois}. Niemand hat es bemerkt, nur die Straße.`), `insgesamt ${valeur} ${quoi}, seit ${mois}.`],
  semaines: ({ nombre, k }) => [`${nombre} Wochen`, tour(k, "In so vielen Wochen hast du dich bewegt. Nicht unbedingt am Stück.", "So viele Wochen, in denen du dich bewegt hast, und so viele Sonntage, um davon zu erzählen.", "Wochen, in denen du dich bewegt hast, eine nach der anderen, jede auf ihre Art.", "Volle und kleine: Jede Woche, in der du dich bewegt hast, zählt gleich viel.", "Wochen, in denen du dich bewegt hast. Die davor und die danach warten, bis sie dran sind."), null],
  annee: ({ famille, an, jour, k }) => [`${ANNEE[famille]} ${an}`, tour(k, `Ein ${jour}. Wir hatten nichts vergessen.`, `Ein ${jour}. Das Jahr konnte anfangen.`, `Ein ${jour}. Es roch ganz neu.`), null],
};
/** Après deux points, une phrase entière garde sa majuscule : rien à changer. */
export const memeJour = (texte) => `Am selben Tag: ${texte}`;
export const suite = (titre, phrase, avecTitre) => memeJour(avecTitre ? `${titre}. ${phrase}` : phrase);
export const jourDe = (jour) => `Ein ${nomDuJour(jour)} im ${moisDe(jour)}`;
export const ORDINAIRE = [
  ["Pfotenspuren im Schnee führten einmal um den großen Topf herum.", "Es wurde früh dunkel. Überall brannte Licht.", "Der Brunnen trug eine Mütze aus Schnee, jedenfalls beinahe.", "Wir haben einen Handschuh gefunden. Niemand hat sich gemeldet.", "Das Brot war noch warm. Der Tag war gerettet.", "Man hörte den Schnee vom Dach fallen, in dicken Klumpen."],
  ["Ein Duft nach Butter, und niemand wusste, woher.", "Der Himmel blieb bis zum Abend weiß. Wir haben Karten gespielt.", "Die Stiefel trockneten in einer Reihe vor dem Feuer.", "Ein Rotkehlchen kam herein, sah sich um und flog wieder hinaus.", "Es blieb ein bisschen länger hell. Alle haben es bemerkt.", "Wir haben dreimal dieselbe Geschichte erzählt. Sie ist jedes Mal anders."],
  ["Wir haben die Bank wieder in die Sonne gestellt. Es gab eine Schlange.", "Es hat geregnet, dann nicht, dann doch. Wir haben die Wäsche hängen lassen.", "Ein vergessener Eimer ist draußen ganz von allein voll geworden.", "Im Schlamm waren alle Schritte noch zu sehen.", "Wir haben die Nase hinausgesteckt und sind gleich draußen geblieben.", "Ein Regenguss. Wir standen zu fünft unter demselben Dach."],
  ["Die Wiese hat unter der Woche ihr Grün gewechselt.", "Wir haben draußen gegessen, in den Mänteln.", "Jemand hat gepfiffen. Wir wissen bis heute nicht, wer.", "Überall lagen Blütenblätter, sogar in der Suppe.", "Wir haben den Kuckuck gesucht. Er rief direkt über uns.", "Eine Amsel hat den Gemüsegarten entdeckt. Sie hat Freunde eingeladen."],
  ["Wir haben bei offenen Fenstern geschlafen. Die Luft roch nach Gras.", "Ein Stuhl ist den ganzen Tag der Sonne hinterhergewandert.", "Es gab Maikäfer, und viele Meinungen über Maikäfer.", "Überall roch es nach gemähtem Gras.", "Wir haben vergessen, die Laternen anzuzünden. Der Abend war zu schön.", "Jemand hat an der Mauer geschlafen, dann auf der anderen Seite der Mauer, wegen des Schattens."],
  ["Um zehn Uhr abends war es noch hell.", "Überall lagen Kirschkerne.", "Wir haben leise geredet, weil draußen schon jemand schlief.", "Jemand hat gesagt, dass es heiß wird. Es wurde heiß.", "Wir haben die Füße ins Wasser gehalten. Weiter ist niemand gegangen.", "Glühwürmchen, fünf oder sechs. Wir haben das Licht gelöscht, um sie zu sehen."],
  ["Am Brunnen war es am kühlsten. Alle hatten dort etwas zu tun.", "Ein Gewitter ist knapp vorbeigezogen. Die Stühle haben wir trotzdem hereingeholt.", "Im Staub auf dem Weg waren die Schritte noch zu sehen.", "Wir haben Tomaten gegessen wie Äpfel.", "Der Mittagsschlaf hat bis zum Abend gedauert. Entschuldigt hat sich niemand.", "Es gab Grillen. Sobald man näher kam, gab es keine mehr."],
  ["Niemand hatte es eilig. Nicht einmal der Esel.", "Wir haben Sternschnuppen gezählt und uns dabei verzählt.", "Die Bank blieb warm bis in die Nacht.", "Wir haben Brombeeren gepflückt. Die Hälfte ist angekommen.", "Der See lag so glatt da, dass man zwei Dörfer sah.", "Eine Wespe wollte alles probieren. Wir haben sie gelassen."],
  ["Das Licht ist ein wenig goldener geworden.", "Wir haben Holz hereingeholt und darüber gelacht, wie früh wir dran sind.", "An der Tür saß eine Spinne. Wir haben die andere Tür genommen.", "Die Schwalben haben sich in einer Reihe aufgestellt, und dann waren sie weg.", "Wir haben Marmelade gekocht. Ein Glas ist nicht fest geworden.", "Morgens hat das Gras die Schuhe nass gemacht."],
  ["Die Blätter fielen schneller, als wir fegen konnten.", "Wir haben die Decken wieder herausgeholt. Sie rochen noch nach dem letzten Winter.", "Die Suppe war wieder da. Niemand hat sich beschwert.", "Wir haben im Laubhaufen einen Igel gefunden. Den Haufen haben wir behalten.", "Ein paar Kastanien sind aus dem Feuer gesprungen. Wir sind auch gesprungen.", "Der Wind hat einen Hut mitgenommen. Wir haben ihn zweimal vorbeifliegen sehen."],
  ["Der Nebel hat die Straße verschluckt und dann wieder hergegeben.", "Wir haben uns an den Laternen erkannt.", "Es hat den ganzen Tag geregnet. Wir haben Körbe repariert.", "Jemand hat im Dunkeln gehustet. Es war der Esel.", "Wir sind noch lange nach dem Essen am Tisch sitzen geblieben.", "Am Baum hing nur noch ein Blatt. Wir haben Wetten darauf abgeschlossen."],
  ["Das Feuer hat von morgens bis abends gebrannt.", "Es wurde über ein Fest geredet, ganz leise.", "Am Brunnenseil hing Raureif.", "Wir haben die Decken gezählt. Es war eine zu viel, und das war genau richtig.", "Um fünf wurde es dunkel. Um sechs haben wir gegessen.", "Ein Stern, ganz tief unten. Es war die Laterne von gegenüber."],
];
