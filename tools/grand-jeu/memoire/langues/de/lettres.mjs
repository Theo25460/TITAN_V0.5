/* Les lettres en allemand, au tutoiement, comme l'application. Une adaptation, pas un mot à mot : mêmes identifiants, mêmes données entre accolades, même personnage.
   Une lettre avec une question : [texte, { réponse: [ce qu'on touche, ce que l'habitant en dit plus tard] }]. MOTS : le mot que chacun laisse en arrivant. */
export const LETTRES = {
  /* ---------------------------------------------------------------- Isaure : sobre et tendre, des phrases courtes */
  "isaure/barriere": `Du hast am {jour} wieder angefangen. Ich habe es am Klappern des Gatters gehört.

Dein Platz ist auf der Seite, wo der Rauch nicht hinzieht. Komm, wann du magst.`,

  "isaure/couvercle": `Vor einem Jahr gab es hier nur einen kaputten Brunnen und mich.

Ich redete mit dem Feuer. Es antwortete wenig. Aus Gewohnheit kochte ich Suppe für zwei, und die andere Schale aß ich am nächsten Tag.

Gestern gab es nicht genug Schalen. Ich habe aus dem Deckel gegessen, im Stehen, an der Wand. Jemand erzählte eine Geschichte, die ich schon kannte. Ich habe sie bis zum Ende gehört.`,

  "isaure/trois-pas": `Die Schatten sind am {date} vorbeigezogen. Sie haben etwas kaputt gemacht, und so etwas lässt sich reparieren.

Im Unterschlupf stand ich nah an der Tür. Durch den Spalt sah ich mein Feuer. Die ganze Welle zog daran vorbei, bis auf einen Schatten, der kleiner war. Drei Schritte davor blieb er stehen. Er hat nichts angerührt.

Ich glaube, ihm war kalt. Nächstes Mal lege ich ein Scheit mehr auf, bevor ich gehe.`,

  "isaure/chaise-route": `{km} km zu Fuß, am {date}. Das ist dein längster Marsch.

Ich war früher Kundschafterin. Wer von weit her kommt, hat noch das Geräusch der Schritte im Ohr und keine Lust, Fragen zu beantworten. Also stelle ich keine.

Ich habe Wasser aufgesetzt und einen Stuhl zur Straße gedreht. Von dort sieht man gut, woher man kommt.`,

  "isaure/poireaux": `Seit der langen Suppe fragen mich alle nach meinem Rezept. Hier ist es, nur für dich.

Zwei Stangen Lauch, drei Kartoffeln, eine Möhre. Den Lauch in Butter weich werden lassen, zehn Minuten, ganz sanft. Den Rest in Stücken dazu, dann Wasser, zwei Finger breit darüber. Salz. Fünfundzwanzig Minuten. Mit der Gabel zerdrücken, nicht zu fein.

Ich hatte es noch nie aufgeschrieben. Es gehört dir.`,

  "isaure/tour-du-village": `Eine Einheit pro Woche, und das seit zwei Monaten.

Ich gehe einmal pro Woche ums Dorf. Ich sehe nach den Türen, nach dem Holz, nach dem Brunnen. Das dauert eine Stunde.

Den Rest der Woche schlafe ich gut.`,

  "isaure/la-lumiere": `{N} Einheiten, seit der Brunnen wieder Wasser gibt.

Wenn jemand einen neuen Weg geht, fragt man nicht, bis wohin. Man lässt ein Licht an und hält die Suppe warm.

Das Licht ist an. Die Suppe ist warm. Lass dir Zeit.`,

  "isaure/samedi": `Deine Einheiten sind meistens am Samstag und am Sonntag.

Die ganze Woche über legen die Leute ihre Sachen auf den Baumstamm am Feuer. Körbe, einen Mantel, einmal einen Kohlkopf. Am Freitagabend ist alles weg, und ein Platz ist frei.

Darum gebeten habe ich nie. Ich glaube, sie haben sich abgesprochen.`,

  "isaure/qui-s-en-souvient": `Vor zwei Jahren, am {date}, hast du hier deine erste Einheit gemacht.

Gestern bei Tisch habe ich gefragt, wer sich daran erinnert. Alle haben die Hand gehoben.

Die meisten waren damals noch gar nicht da. Ich habe ihnen so oft von diesem Tag erzählt, dass sie glauben, sie hätten ihn erlebt. Ich lasse sie. Sie erzählen ihn besser als ich.`,

  "isaure/la-louche": `Der große Schatten ist am {date} vorbeigezogen. Als wir den Unterschlupf wieder aufmachten, wollte niemand nach Hause.

Wir haben uns ums Feuer gesetzt, dicht beieinander, ohne viel zu reden. Jemand nahm noch einmal Suppe. Dann noch jemand. Am Ende war nur noch der Rest im Topf, und wir haben uns um die Kelle gestritten.

Da wusste ich, dass es vorbei war.`,

  "isaure/la-carotte": `Der Stall ist seit dem {date} fertig. Vorher schlief der Esel an meiner Wand. Ich hörte ihn durch die Bretter atmen.

Jetzt ist es sehr still. Zwei Nächte habe ich gebraucht, bis ich wusste, was mir fehlte.

Gestern spät am Abend habe ich ihm eine Möhre gebracht. Ich bin eine Weile geblieben. Joren habe ich nichts davon gesagt.`,

  /* ---------------------------------------------------------------- Joren : il annonce tout, un peu tard, un peu à côté */
  "joren/annonce": `Fünfzig Einheiten, und ich habe es als Erster ausgerufen!

Ruben wird etwas anderes sagen. Er behauptet, er habe vor mir ins Horn geblasen. Mag sein, aber ein Hornstoß kann „fünfzig Einheiten“ heißen oder „es regnet“, das weiß man nie. Ich war an jeder Tür, mit Worten.

Falls dich jemand fragt: Ich war es.`,

  "joren/haricots": `Du bist seit {mois} insgesamt mehr als {n} km geschwommen!

Ich wollte wissen, wie viele Eimer das sind. Beim ersten Versuch kamen neuntausend heraus. Beim zweiten vierzig. Marthe hat es mit Bohnen nachgerechnet, und jetzt liegen überall Bohnen.

Die richtige Zahl habe ich immer noch nicht, aber es gab die ganze Woche Bohnen.`,

  "joren/alors": `{N} Wochen. In so vielen Wochen hast du dich seit dem Anfang bewegt.

Ich rufe sie sonntags aus, beim ersten Eimer. Anfangs hat niemand zugehört. Der Esel, ein bisschen.

Wenn ich jetzt spät dran bin, wartet immer jemand am Brunnen und fragt: „Und?“ Ich wusste nicht, dass ihnen das Freude macht. Ich dachte mir, du weißt es vielleicht auch nicht.`,

  "joren/paille": `Der Stall ist seit dem {date} fertig, und der Esel wollte nicht hinein.

Ich habe es mit Hafer versucht, mit der Laterne und mit guten Worten. Gestern Abend fing es an zu regnen. Da bin ich als Erster hinein, um es ihm zu zeigen. Ich habe mich ins Stroh gesetzt und bin eingeschlafen.

Heute früh lag er neben mir. Wir haben nicht mehr darüber gesprochen.`,

  "joren/six-voyages": `{N} Einheiten von zwanzig Minuten oder weniger in den letzten zwei Monaten.

Zwanzig Minuten, so lange brauche ich zum Brunnen und zurück. Ich gehe sechsmal am Tag. Noch nie hat mir jemand gesagt, das sei kurz. Am Ende haben alle Wasser.`,

  "joren/matin-ou-soir": [`{N} Einheiten, seit der Brunnen wieder Wasser gibt! Ich habe eine Frage.

Soll ich sie morgens oder abends ausrufen? Morgens schlafen alle. Abends wissen es alle schon.`, {
    matin: ["Morgens", "Morgens, hast du gesagt. Mache ich. Es heißt, ich ersetze den Hahn."],
    soir: ["Abends", "Abends, hast du gesagt. Alle hören mir zu, den Mund voll Suppe."],
  }],

  "joren/premier-au-courant": `Vor sechs Monaten, am {date}, hast du deine erste Einheit gemacht. Ich bin losgerannt, um es auszurufen.

Vor lauter Eile habe ich mich in der Tür geirrt und es dem Esel gesagt. Er hat es also als Erster erfahren.

Als ich heute früh mit meinen Eimern vorbeikam, hat er mich angesehen. Ich glaube, er erinnert sich auch.`,

  "joren/la-tete-haute": `Du hast {n} Einheiten auf dem Pferd gemacht! Ich habe es dem Esel erzählt. Ich dachte, das freut ihn.

Er hat sich aufgerichtet. Seitdem trägt er den Kopf hoch, hebt schön die Füße und will meine Eimer nicht mehr tragen.

Ich habe ihm gesagt, dass auch die größten Pferde Wasser getragen haben. Er hat mich angesehen, als hätte ich mir das gerade ausgedacht. Ich hatte es mir gerade ausgedacht.`,

  "joren/un-pied-puis-l-autre": `Du warst seit {mois} {n} Mal schwimmen! Ich trage das Wasser den ganzen Tag, aber drin war ich noch nie.

Gestern habe ich meine Eimer am See abgestellt. Erst kam der eine Fuß hinein. Dann der andere. Ich habe gewartet. Das Wasser auch.

Also bin ich wieder heraus, habe die Schuhe angezogen und überall ausgerufen, ich sei geschwommen. Dir sage ich die Wahrheit.`,

  /* ---------------------------------------------------------------- Marthe : la terre, les gens, une pointe de sévérité */
  "marthe/ici": `Ein Jahr gärtnere ich jetzt hier. Ich bin am {date} gekommen, um mir das Wasser anzusehen, und wollte vor der Nacht zurück sein.

Drei Reihen hatte ich gesät, nur um die Erde zu probieren. Diese Woche habe ich die Samen sortiert, die sie mir geschenkt haben. Eine ganze Schachtel voll.

Auf meine anderen Schachteln schreibe ich, woher sie kommen. Auf diese habe ich „hier“ geschrieben.`,

  "marthe/deuxieme-seau": `Du ruhst dich gerade aus. Auch im Gemüsegarten ist jetzt die Zeit, in der ich nichts anfasse.

Die Erde ist nass und schön schwarz. Wenn ich jetzt darin kratze, mache ich alles kaputt. Die Leute denken, gärtnern heißt schuften. Die halbe Zeit sitze ich auf einem umgedrehten Eimer und schaue.

Es gibt einen zweiten Eimer.`,

  "marthe/cannelle": [`Das Apfelfest ist vorbei, und Lison hat Zimt in mein Apfelmus getan.

An Äpfel, die ich habe blühen sehen! Ein Apfel schmeckt schon nach etwas. Das ist ja der Sinn von einem Apfel. Vor den anderen habe ich nichts gesagt. Ich habe meine Portion gegessen, sehr langsam, und sie dabei angesehen.

Sag mir ehrlich: mit oder ohne?`, {
    avec: ["Mit Zimt", "Mit Zimt, hast du gesagt. Ich habe noch eine Prise dazugetan. Sag Lison nichts davon."],
    sans: ["Ohne Zimt", "Ohne Zimt, hast du gesagt. Daran denke ich bei jedem Apfelmus, und es tut mir gut."],
  }],

  "marthe/ficelle": `Im {mois} letzten Jahres waren deine Märsche ungefähr {a} km lang. Dieses Jahr sind es {b}.

Um den jungen Apfelbaum habe ich eine Schnur gebunden, mit einem Knoten da, wo sie sich letztes Jahr schloss. Diese Woche reicht sie nicht mehr herum. Jeden Morgen gehe ich daran vorbei und hatte nichts gemerkt.

Ich dachte mir, du vielleicht auch nicht.`,

  "marthe/salade": `Am {date} kam eine Schattenwelle aus dem Nebel. Als wir den Unterschlupf wieder aufmachten, war nichts kaputt.

In meinem Gemüsegarten lag das Gras flach, von einem Ende bis zum anderen. Und weiter hinten, ganz für sich, war eine kleine Spur. Sie lief geradewegs auf einen Salat zu und dann einmal um ihn herum.

Man hat mir gesagt, vor den Schatten soll man Angst haben. Ich habe es den ganzen Tag versucht. Bei dem da gelingt es mir nicht.`,

  "marthe/fraise": `Es ist Sommer. Ich habe die erste Erdbeere gefunden und sie dir aufgehoben.

Das Rotkehlchen sagt danke.`,

  "marthe/mains-poches": `{N} Einheiten, seit der Brunnen wieder Wasser gibt, und das sieht man von hier aus.

Wenn ein Keimling aus der Erde kommt, möchte man daran ziehen, um ihm zu helfen. Ich habe gelernt, die Hände in den Taschen zu lassen. Also gebe ich dir keinen Rat. Ich komme vorbei, ich schaue, ich freue mich.

Bis morgen, oder bis irgendwann.`,

  "marthe/un-pied": `Du hast {n} Einheiten Yoga gemacht. Man hat mir gesagt, eine Haltung heißt der Baum.

Ich bin zu meinen Bäumen gegangen. Kein einziger steht auf einem Fuß und streckt die Arme in die Luft, und alle sahen aus, als fragten sie sich, was ich von ihnen will.`,

  "marthe/les-pois": `Du hast {n} Einheiten zum Dehnen und Durchatmen gemacht.

Im Sommer klettern meine Erbsen an einer Schnur hoch. Wenn ich daran ziehe, reißen sie. Wenn ich sie lasse, drehen sie jeden Tag eine Runde mehr. Man sieht nie, wie sie sich bewegen. Man sieht nur, dass sie angekommen sind.

Wenn sie über die Schnur hinauswachsen, knote ich ein Stück an und entschuldige mich für die Verspätung.`,

  "marthe/le-merle": `Deine Einheiten sind oft draußen. Ich bin auch von morgens bis abends draußen.

Irgendwann weiß man Dinge, die man nie gelernt hat. Wenn die Blätter sich umdrehen, gibt es Regen. Wenn die Amsel verstummt, kommt jemand.

Ich habe versucht, das denen zu erklären, die am Feuer bleiben. Sie haben höflich genickt. Bei dir ist es wohl nicht nötig.`,

  /* ---------------------------------------------------------------- Lison : l'enthousiasme, la farine, les aveux */
  "lison/four": `Es ist so weit, ich habe einen Ofen! Einen echten, mit Tür!

Du hast ihn am {date} fertig gebaut, und noch am selben Abend lagen sechs Brote darin. Vorher habe ich am Rand des Feuers gebacken, und jedes Brot hatte eine schwarze Seite. Die habe ich zur Wand gedreht, wenn jemand hereinkam. Diesmal kamen sie rundherum golden heraus. Ich habe eins umgedreht, um nachzusehen, und dann die anderen fünf.

Tomaz hat als Erster probiert. Er hat nichts gesagt. Er hat sich zweimal nachgenommen.`,

  "lison/papier-gras": `Beim Aufräumen in der Vorratskammer habe ich einen fettigen Zettel gefunden. Darauf, in meiner Schrift: „{km} km!!!“ Drei Ausrufezeichen und ein Butterfleck.

Das war am {date}, dein erster Lauf über {km} km. Ich hatte es aufgeschrieben, um es nicht zu vergessen, und dann habe ich den Zettel vergessen. Sechs Monate unter einem Sack Roggen!

Ich habe ihn über den Backtrog gehängt. Marthe hielt ihn für ein Rezept. Sie hat gefragt, wie lange das in den Ofen muss.`,

  "lison/pot-vide": `Marthe hat dir wegen des Zimts geschrieben. Ich weiß es, sie hat es mir gesagt.

Eine Prise habe ich hineingetan. Eine! Sie fand ihre Äpfel dieses Jahr ein bisschen traurig, da wollte ich helfen. Zu spät habe ich verstanden: Einem Apfel von Marthe hilft man nicht.

Heute früh habe ich ihr ein Glas Apfelmus vor die Tür gestellt, mit nichts darin als Äpfeln. Es kam leer zurück, und gespült. Ich glaube, es ist vorbei. Wir werden nie wieder darüber sprechen.`,

  "lison/crepes": `War das ein Pfannkuchen-Wettbewerb! Hier ist mein Teig.

250 g Mehl, vier Eier, eine Prise Salz. Verrühren, dann einen halben Liter Milch dazugießen, nach und nach: So gibt es keine Klümpchen. 50 g geschmolzene Butter dazu und eine Stunde ruhen lassen.

Der erste misslingt immer. Iss ihn im Stehen, ohne Zeugen. Das ist Tradition.`,

  "lison/seigle": `Seit zwei Monaten eine Einheit pro Woche! Da musste ich an mein Roggenbrot denken.

Das backe ich nur einmal pro Woche. An den anderen Tagen redet niemand davon. Aber am Abend vorher steckt immer jemand den Kopf herein und fragt, ob es auch wirklich morgen so weit ist.

Wenn ich ein Brot weglassen würde, dann kämen sie wegen dem da und würden sich beschweren.`,

  "lison/un-qui-reste": `Seit einem Jahr backe ich hier Brot! Ich bin am {date} gekommen, und jetzt kann ich es dir ja gestehen.

Im ersten Monat hatte ich Angst, dass niemand wiederkommt. Abends habe ich die Brote gezählt, die übrig waren, und sie schnell weggeräumt, damit sie keiner sieht.

Gestern war eins übrig. Ich habe es auf dem Tisch liegen lassen, für alle sichtbar, und bin schlafen gegangen.`,

  "lison/attends": `{N} Einheiten mit anderen in den letzten zwei Monaten! Angeblich kann man sich dabei unterhalten.

Wenn ich mit jemandem laufe, bringe ich nur „warte“ heraus. Auf der Bank erzähle ich dann alles, was ich nicht sagen konnte. Das dauert eine Stunde.`,

  "lison/main-libre": `Schon {n} Einheiten, seit der Brunnen wieder Wasser gibt! Ich wollte dir nach der ersten schreiben, aber da steckte ich bis zu den Ellbogen im Teig. Danach auch.

Endlich habe ich eine Hand frei. Also hallo, und willkommen.`,

  "lison/farine": `Du hast {n} Einheiten gemacht, bei denen man so richtig schnauft! Es gibt ein Wort dafür, aber Joren hat es mir mit einem Eimer in jeder Hand gesagt.

Bei der Brioche ist es genauso. Man knetet schnell, man hört auf. Man knetet schnell, man hört auf. Wer die Pause auslässt, beleidigt den Teig.

Gestern wollte ich dabei singen. Ich habe immer noch Mehl im Ohr.`,

  "lison/douze-pas": `Du warst seit {mois} {n} Mal laufen! Ich laufe jeden Tag, aber immer denselben Weg: vom Tisch zum Feuer, wenn es nach fertigem Brot riecht.

Das sind zwölf Schritte. Einmal habe ich es mit Gehen versucht. Wir haben dann nur das Innere gegessen.

Beim siebten Schritt denke ich an dich. Beim zwölften denke ich an das Brot.`,

  "lison/aux-noix": `Du hast am {date} einen neuen Sport ausprobiert! Da bekam ich auch Lust.

Also habe ich Nüsse in den Teig getan. Das erste Brot war hart wie eine Treppenstufe. Das zweite ist in der Mitte aufgeplatzt und hat mich dabei angesehen. Gegessen habe ich sie trotzdem, im Stehen, mit Käse.

Das dritte ist gerade im Ofen. Ich habe keine Ahnung, was dabei herauskommt. Ich liebe diesen Moment.`,

  /* ---------------------------------------------------------------- Tomaz : peu de mots, bien posés */
  "tomaz/valise": `Hallo.

Ein Jahr bin ich hier. Am {date} kam ich mit einem Balken. Einbauen und weiterziehen, das war der Plan.

Er ist im Stall. Der dritte von der Tür aus.

Diese Woche habe ich meinen Koffer repariert. Ich brauche ihn nicht. Das Schloss hat mich gestört.`,

  "tomaz/encoches": `Am {date} habe ich für deinen ersten Lauf über {km} km eine Kerbe in den Balken geschnitten. Eine große.

Seitdem hast du es {n} Mal wieder geschafft. Ich habe weitergemacht. Die Kerben werden immer kleiner. Nimm es nicht persönlich, der Balken geht zu Ende.

Ich habe einen zweiten ausgesucht. Eiche.`,

  "tomaz/meme-poids": `{N} Einheiten Krafttraining seit {mois}.

Beim ersten Balken hier mussten wir zu dritt anpacken. Den letzten habe ich mit Joren hochgehoben, und wir haben über etwas anderes geredet.

Sie wiegen gleich viel. Ich habe nachgeprüft.`,

  "tomaz/ma-marque": [`Der Wall ist seit dem {date} aus Stein. Ich habe eine Frage.

Unter jedes Dach ritze ich ein kleines Zeichen. Ich sage es niemandem. Aber ein Wall hat kein Dach.

Nahe am Tor ist ein glatter Stein. Seit drei Tagen habe ich einen Meißel in der Tasche. Ruben sieht mich vorbeigehen.

Soll ich mein Zeichen einritzen, oder lasse ich den Stein, wie er ist?`, {
    graver: ["Ritz es ein", "Mein Zeichen ist im Wall, wie du gesagt hast. Es ist klein. Es ist gerade."],
    laisser: ["Lass den Stein", "Der Stein ist glatt geblieben, wie du gesagt hast. Ich weiß, dass ich es war. Das reicht mir."],
  }],

  "tomaz/cent": `Hundert Einheiten.

Ich hatte eine ganze Seite geschrieben. Ich habe sie abgehobelt. Das hier ist übrig.`,

  "tomaz/ca-tourne": `Die Mühle ist seit dem {date} fertig. Ich schlafe nicht.

Ein Dach, das kenne ich. Eine Mauer, das kenne ich. Aber das hier dreht sich. Ich hatte noch nie etwas gebaut, das sich noch bewegt, wenn ich weg bin.

Nachts stehe ich auf und gehe horchen. Bis jetzt ist alles gut. Heute Abend gehe ich wieder hin.`,

  "tomaz/deux-roues": `{km} km mit dem Rad, am {date}. Deine längste Tour.

Ich habe früher Räder gebaut. Man probiert sie im Hof aus, zehn Schritte weit. Man weiß nie, wie weit sie kommen.`,

  "tomaz/sous-le-banc": `{N} Einheiten, bei denen du genau gezielt hast, seit {mois}.

Mit der Säge ist es genauso. Man schaut auf die Linie. Man atmet. Man setzt einmal an.

In diesem Dorf habe ich ein einziges Brett verschnitten. Ich habe es unter eine Bank gelegt. Niemand hat es gesehen. Jetzt weißt du es.`,

  "tomaz/je-verifiais": `Du hast seit {mois} {n} Mal getanzt.

Ich tanze nicht. Aber wenn ich einen Boden lege, gehe ich kreuz und quer darüber, bis ich das Brett finde, das knarrt.

Ein Schritt. Ein Schritt. Eine halbe Drehung.

Lison kam vorbei. Sie sagte, ich tanze. Ich sagte, ich prüfe. Ich habe bis zum Abend geprüft.`,

  "tomaz/les-poutres": `Es ist Frühling. Das Holz arbeitet.

Nachts hört man die Balken. Ein Knacken, dann noch eins. Nine sagt, sie reden miteinander. Sie strecken sich. Den ganzen Winter haben sie gehalten, ohne sich zu rühren.

Ich habe Nine recht gegeben. Das war kürzer als erklären.`,

  /* ---------------------------------------------------------------- Ruben : le guetteur, solennel, qui trébuche */
  "ruben/les-faits": `Ich möchte etwas richtigstellen. Deine fünfzig Einheiten habe ich vor Joren gemeldet.

Ich war oben, ich habe geblasen. Er hörte mein Horn und rannte los. Er war vor dem Ton an den Türen, weil ich den Wind gegen mich hatte.

Wir haben lange darüber gesprochen und uns dann einen Käse geteilt. Die nächste große Nachricht melden wir gemeinsam: er mit Worten, ich mit dem Horn.`,

  "ruben/ma-tour": `Ich melde: mehr als {n} m bergauf seit {mois}.

Ich habe nur einen Turm. Ich wollte ihn so oft hinaufsteigen, wie es nötig wäre, um es mir vorzustellen. Beim vierten Mal fragte Nine, was ich suche.

Ich sagte: mein Fernrohr. Sie hatte es. Sie sah sich eine Ameise an.`,

  "ruben/ronfler": `Die Welle vom {date} hat Dinge kaputt gemacht, und der Wächter war ich.

Ich hatte sie aus dem Nebel kommen sehen. Ich hatte geblasen, das Licht im Turm angezündet und an der Tür zum Unterschlupf alle gezählt. Ich hatte alles getan, und trotzdem sind Bretter gebrochen.

In der Nacht danach bin ich wieder hinauf. Der Nebel war weg. Ich habe dem Dorf beim Schnarchen zugehört. Alle waren da, und genau darüber wache ich.`,

  "ruben/la-notre": `Vor einem Jahr sind wir angekommen, Nine und ich. Das war am {date}.

Sie hatte die Taschen voller Kieselsteine. Die hat sie immer noch. Sonst ist sie gewachsen: Ihre Ärmel hören vor den Händen auf.

Den Turm habe ich gewählt, um weit zu sehen. Seit einiger Zeit schaue ich abends vor allem nach unten. Dort brennt eine Laterne, und es ist unsere.`,

  "ruben/a-l-ouest": `Ich melde: {km} km, am {date}. Dein längster Lauf.

Ich habe es nach Norden, nach Süden und nach Osten gerufen. Auf der Westseite schlief Nine. Da habe ich geflüstert.`,

  "ruben/sur-la-chaise": `Im {mois} letzten Jahres bist du bei jeder Radtour ungefähr {a} km gefahren. Dieses Jahr {b}.

Für einen Wächter ist das ein echtes Problem. Ich habe Tomaz gebeten, den Turm um ein Stockwerk zu erhöhen. Er hat Nein gesagt. Ich habe um ein halbes Stockwerk gebeten. Er hat mir einen Stuhl gebracht.

Ich stehe also auf dem Stuhl.`,

  "ruben/quoi-guetter": `Ich melde: {n} Einheiten, seit der Brunnen wieder Wasser gibt.

Als ich hier ankam, habe ich mich gefragt, was es wohl zu sehen gibt. Die Straße ist leer und der See ist ruhig. Jetzt weiß ich, wohin ich schauen muss.`,

  "ruben/l-echo": `Ich melde: hundertfünfzig Einheiten.

Ich habe ins Horn geblasen, zum Berg hin, und auf das Echo gewartet. Es braucht eine Weile. Nine zählt an den Fingern mit.

An diesem Abend kam es zweimal zurück. Ich halte schon lange Wache und habe keine Erklärung. Ich habe dem Berg zugewinkt, für alle Fälle.`,

  "ruben/le-lit": `Die Krankenstube ist seit dem {date} fertig. Solène bat mich, ein Bett zu testen, ob es knarrt.

Es knarrt nicht. Ich habe es von zehn bis zwölf Uhr getestet. Danach habe ich das daneben getestet, der Gerechtigkeit halber.

Ich empfehle beide. Was die Wache angeht: Ich habe den ganzen Vormittag nichts kommen sehen.`,

  /* ---------------------------------------------------------------- Nine : sept ans, tout est important */
  "nine/cinquante-cailloux": `Hier ist Nine. Papa schreibt, weil meine Ns immer verkehrt herum sind.

Du hast fünfzig Einheiten gemacht. Ich wollte für jede einen Stein hinlegen. Ich hatte zweiunddreißig. Also hab ich auch Knöpfe genommen, zwei Nüsse und einen Zahn. Der Zahn gehört mir, den gibst du mir zurück.

Papa sagt, einer fehlt. Das ist, weil er draufgetreten ist.

So, fertig. Nein, das schreibst du nicht hin.`,

  "nine/semelle": `Hallo hier ist Nine und ich schreibe ALLEIN.

Anselme sagt, man fängt mit dem Datum an. Ich hab vergessen zu fragen, wann das ist.

Du hast dich in {n} Wochen bewegt seit dem Anfang. Ich hab das Wort Woche {n} Mal geschrieben, um zu sehen, ob das viel ist. Es ist viel. Am Ende stand da Wolke.

Ich hab keinen Platz mehr also tschü`,

  "nine/bernard": `Hier ist Nine, und Papa schreibt. Der Baum auf dem Platz hat einen neuen Ast!

Ich hab ihn zuerst gesehen. Ich hab ihm einen Namen gegeben: Bernard. Tomaz wollte wissen, wer Bernard heißt, der Baum oder der Ast.

Der Ast. Der Baum hat schon einen Namen, aber den verrät er nicht.`,

  "nine/une-botte": [`Hier ist Nine. Du bist {km} m geschwommen, so weit wie noch nie!

Machst du unter Wasser die Augen auf? Ich schon. Ich hab einen Stiefel gesehen.

Das ist wichtig, weil Papa sagt, es war ein Fisch.`, {
    ouverts: ["Auf", "Du machst unter Wasser die Augen auf! Wenn du den Stiefel siehst, das ist meiner."],
    fermes: ["Zu", "Du machst unter Wasser die Augen zu. Nicht schlimm, ich sag dir, was da ist."],
  }],

  "nine/courage": `Hier ist Nine. Der große Schatten ist weg. Ich hatte keine Angst.

Im Unterschlupf ist es dunkel, und alle flüstern. Marthe hat meine Hand gehalten, ganz fest. Ihre Hand hat gezittert. Da hab ich ihr meinen Stein geliehen, den, der Mut heißt.

Sie hat ihn immer noch. Ich frag nicht nach ihm.`,

  "nine/une-vache": `Hier ist Nine. Du hast {n} Mal Krafttraining gemacht.

Ich hab aufgeschrieben, was du tragen kannst, glaub ich. Ein Huhn, leicht. Ein Kalb. Papa. Und eine Kuh, aber nicht lange.

Marthe sagt, bei der Kuh muss man erst die Kuh fragen.`,

  "nine/un-chapeau": `Hier ist Nine. Papa hält den Stift.

Er sagt, du hast {n} Einheiten gemacht, seit der Brunnen wieder Wasser gibt. Ich hab gefragt, ob das viel ist. Er hat gesagt, das ist ein Anfang. Ich hab gefragt, wie lange ein Anfang dauert. Er überlegt noch.

Ich hab dich mit einem Stock in die Erde gemalt. Bei den Haaren wusste ich nicht, also hast du einen Hut.`,

  "nine/les-plumes": `Hier ist Nine. Du hast {n} Mal Badminton gespielt, und Papa sagt, der Ball hat Federn.

Ich hab gefragt, wem die gehören. Er weiß es nicht. Da hab ich einen Vogel gesucht, um ihn zu fragen. Er ist weggeflogen, bevor die Frage fertig war.

Das ist verdächtig.`,

  "nine/ma-pierre": `Hier ist Nine. Der Wall ist jetzt aus Stein!

Ich hab mir meinen ausgesucht. Er ist ganz unten, neben dem Tor, er sieht aus wie ein Brot. Lison sagt nein, aber sie hat nicht richtig hingeguckt.

Deiner ist gleich daneben. Er ist flach. Wenn du was in den Händen hast, kannst du es da hinlegen.`,

  "nine/des-cheveux": `Hier ist Nine. Ich bin jetzt ein Jahr im Dorf, da durfte ich mit Papa ganz oben auf den Turm!

Von da oben haben die Leute keine Beine. Die haben nur Haare. Marthe ist ein Hut. Ich hab hallo gerufen, und alle haben auf dem Boden gesucht.

Jetzt weiß ich, warum Papa stolpert. Hier unten ist alles voller Füße.`,

  /* ---------------------------------------------------------------- Thaïs : elle parle fort, elle frappe, elle s'attendrit */
  "thais/crochet": `Die Schmiede ist seit dem {date} fertig! Ich habe eine richtige Esse.

Vorher habe ich draußen gearbeitet, und wenn es regnete, war Schluss. Am ersten Tag habe ich einen Haken gemacht, nur zum Ausprobieren. Er ist krumm. Ich habe ihn trotzdem am Eingang eingeschlagen.

Seitdem habe ich viel schönere geschmiedet. Alle hängen ihre Jacke an den ersten.`,

  "thais/gertrude": `Beim Krafttraining hast du vor ein paar Monaten {a} kg gehoben. Jetzt sind es {b}!

Mein größter Hammer heißt Gertrude. Sie ist die Schwerste in der Schmiede, und das weiß sie. Ich habe ihr deine Zahl sehr schonend beigebracht.

Sie ist vom Regal gefallen. Ich bin fast sicher, dass das Zufall war.`,

  "thais/deux-creux": `Seit einem Jahr steht mein Amboss hier. Das war am {date}.

Als ich klein war, zogen wir jeden Winter in eine andere Stadt. Die Schmiede wurde abgebaut und anderswo wieder aufgebaut. Ich hatte nie Zeit, einen Boden abzunutzen.

Schau mal vor den Amboss: Da sind zwei Mulden. Das sind meine Füße.`,

  "thais/bonjour-clou": `Du hast {n} Einheiten Kampfsport gemacht! Man hat mir erklärt, dass man sich vorher begrüßt, und nachher auch.

Und ich haue einfach ohne Vorwarnung auf meine Nägel. Das war mir unangenehm. Seit heute früh sage ich ihnen guten Tag.

Hundertzwölf muss ich schaffen. Weit bin ich nicht gekommen.`,

  "thais/un-clou": `Beim Laufen bist du in ein paar Monaten um {n} Sekunden pro Kilometer schneller geworden!

Die Leute werden sagen, ein paar Sekunden, das ist doch nichts. Ich warte mein Leben lang auf sie. Holt man einen Nagel zu früh aus dem Feuer, reißt er. Zu spät, und er verbrennt. Dazwischen liegen nur die paar.

Wenn jemand irgendwo {n} davon findet, lege ich den Hammer hin.`,

  "thais/la-porte": `Der große Schatten ist am {date} vorbeigezogen, und mir zittern immer noch die Arme.

Im Unterschlupf halte ich die Tür. Ich habe die Schulter dagegengestemmt und gedrückt, so fest ich konnte, ohne zu wissen, ob auf der anderen Seite jemand war. Niemand sprach.

Nach einer Weile spürte ich zwei kleine Hände im Rücken. Es war Nine. Sie drückte mit. So haben wir gestanden, bis es vorbei war.`,

  "thais/marteau-prete": `Fünfundzwanzig Einheiten! Ich wollte dir etwas aus Eisen schenken, aber alles, was ich mache, wiegt eine Tonne.

Also habe ich einen kleinen Strich in meinen Lieblingshammer geritzt. Er trägt ihn für dich.`,

  "thais/un-maillon": `Du bist seit {mois} {n} Mal Rad gefahren! Man hat mir erklärt, wie das vorwärtskommt: eine Kette, ein paar Zähne, und alles dreht sich.

Ich wollte ein Kettenglied schmieden, nur so. Eins. Es hat den ganzen Vormittag gedauert, und ich habe es allen gezeigt.

Dann hat man mir gesagt, dass man über hundert braucht. Ich musste mich hinsetzen.`,

  "thais/le-sol": `Du hast {n} Krafteinheiten gemacht und dabei nur dich selbst getragen! Ich weiß ohne Hammer gar nicht, wohin mit den Händen.

Ich habe es trotzdem versucht. Ich habe den Boden weggedrückt, wie man es mir gezeigt hat. Er hat sich nicht gerührt. Ich habe nicht lockergelassen. Irgendwann lag ich.

Der ist stabil, der Boden. Glaub mir, das ist mein Beruf.`,

  /* ---------------------------------------------------------------- Odile : la route, les poches pleines, toujours de passage */
  "odile/pommiers": `Du bist seit {mois} mehr als {n} km Rad gefahren. Das ist mehr als meine Runde.

Ich mache sie zu Fuß, mit der Tasche. Ich kenne jede Bank und jeden Hund. Du bist wohl zu schnell vorbei, als dass sie Zeit zum Bellen hätten.

Wenn du mal anhältst, schau hinter die Mauern, auf der Sonnenseite. Oft steht dort ein Apfelbaum. Vom Rad aus sieht man bestimmt darüber.`,

  "odile/la-pluie": `Vor einem Jahr, am {date}, war ich auf der Durchreise.

Man bot mir einen Teller an, dann ein Bett. Am nächsten Tag regnete es. Wenn man mich seitdem fragt, sage ich, ich warte, bis es nachlässt.

Den ganzen Monat schien die Sonne. Niemand hat mich darauf hingewiesen. Sie sind nett hier.`,

  "odile/bonne-porte": `Du bist am {jour} wieder Rad gefahren, nach mehreren Monaten.

Wir Boten heben die Briefe auf, die wir nicht zustellen konnten. Einen hatte ich schon lange, das Haus stand leer. Heute früh habe ich ihn aus der Tasche geholt und es noch einmal versucht.

Es brannte Licht. Die Frau hat ihn noch in der Tür gelesen. Sie sagte: „Er kommt genau richtig.“`,

  "odile/volets": `Deine Einheiten sind oft nach acht Uhr abends.

Um diese Zeit komme ich von meiner Runde zurück, von einem Dorf zum nächsten. Ein Fensterladen nach dem anderen geht zu, und an jeder Tür riecht es nach Suppe, nie nach derselben.

Es freut mich, dass ich nicht die Letzte auf dem Heimweg bin.`,

  "odile/flaques": `Du warst seit {mois} {n} Mal zu Fuß unterwegs. Ich habe an den Türen gefragt, was man davon hält.

Marthe sagt, es ist gut für die Gedanken. Joren sagt, es ist schlecht für die Eimer. Nine fragt, ob du durch Pfützen gelaufen bist.

Ich finde, das ist die einzig wichtige Frage. Ich habe gesagt: ja, bestimmt, und sie sah erleichtert aus.`,

  "odile/pommes-four": `Es ist Herbst, und ich habe elf Äpfel in den Taschen. Das mache ich damit.

Das Kerngehäuse ausstechen. Dafür ein Stück Butter hinein, einen Löffel Honig, ein paar Haselnüsse. In den Ofen, vierzig Minuten bei 180 °C. Die Schale platzt, das gehört so. Iss sie lauwarm.

Heb die Kerne auf. Ich säe meine an den Straßenrand. Drei Bäume habe ich schon wiedergesehen.`,

  "odile/ah-oui": `Am {date} war deine erste Radtour über {km} km eine große Nachricht. Seitdem kamen {n} weitere dazu.

Bei einer großen Nachricht legen alle ihr Werkzeug hin. Gestern habe ich am Brunnen gesagt, dass du wieder weit gefahren bist. „Ach ja, natürlich“, hieß es, ohne dass jemand aufsah.

Darauf war ich den ganzen Tag stolz.`,

  "odile/la-mousse": `Du hast seit {mois} {n} Wanderungen gemacht. Auf meiner Runde nehme ich die Straße. Aber wenn in der Tasche nichts eilt, nehme ich den Pfad.

Neulich fand ich ein Stück Moos, auf dem jemand gesessen hatte. Es war noch ganz platt gedrückt.

Ich habe getan, als wärst du das gewesen. Ich habe mich danebengesetzt.`,

  /* ---------------------------------------------------------------- Solène : les odeurs, le calme, un humour discret */
  "solene/renard-assis": `Du hast {n} Einheiten Yoga gemacht, da habe ich es auch versucht. Ich habe ein Tuch zwischen meinen Kräutern ausgebreitet und die Augen geschlossen.

Nach einer Minute roch ich links den Thymian, rechts die Minze und dann etwas, das ich nicht kannte. Ich machte die Augen auf. Es war der Fuchs. Er saß mir gegenüber, mit geschlossenen Lidern.

Er kann es viel besser als ich.`,

  "solene/des-tasses": `Die Krankenstube ist seit dem {date} fertig. Niemand ist gekommen.

Ich hatte drei Betten vorbereitet, Gläser und einen kleinen Vorhang. Am ersten Tag machte ich mir Sorgen. Am zweiten verstand ich, dass das eine gute Nachricht ist.

Also habe ich den Vorhang abgenommen und Tassen hingestellt. Jetzt ist jeden Nachmittag etwas los. Sie setzen sich, und sie reden.`,

  "solene/avant-soleil": `Deine Einheiten sind oft vor acht Uhr morgens.

Um diese Zeit schneide ich die Kräuter. Vor der Sonne duften sie stärker. Es ist ganz still, man hört nur meine Schere.

Ich dachte, außer mir sei um diese Zeit niemand wach. Schön, dass ich mich geirrt habe.`,

  "solene/thym-orange": `Es ist Winter, und endlich habe ich einen Kräutertee, den alle austrinken. Du bekommst das Rezept.

Ein Zweig Thymian, ein Stück Orangenschale, ein Löffel Honig. Sehr heißes Wasser darüber, zudecken, fünf Minuten warten. Den Thymian vor dem Trinken herausnehmen, sonst hat man ihn überall zwischen den Zähnen.

Er heilt überhaupt nichts. Er schmeckt nur gut.`,

  "solene/bocal-feuilles": `Seit ich im Dorf bin, hast du {n} Einheiten gemacht. Für jede habe ich ein Blatt in ein Glas gelegt.

Ich habe genommen, was gerade da war: Lorbeer, Salbei, ein Eichenblatt, das von allein hineingefallen ist. Man kann es nicht trinken, und es nützt zu nichts.

Aber wenn ich aufmache, riecht es nach allen Tagen auf einmal.`,

  "solene/les-pierres": `Am {date} waren {km} km zu Fuß für dich noch neu. Seitdem hast du sie {n} weitere Male geschafft.

Zum Salbei nehme ich einen Pfad, der mir am Anfang lang vorkam. Ich zählte die Steine, damit die Zeit verging. Es waren zweihundertsechs.

Letzte Woche stand ich vor dem Salbei und hatte gar nichts gezählt.`,

  "solene/sous-la-neige": `{N} Mal im Schnee unterwegs seit {mois}.

Wenn es hier schneit, glaubt man, in meinen Beeten sei alles vorbei. Ich knie mich hin und kratze ein wenig. Darunter ist der Thymian immer noch grün. Sogar seinen Duft hat er behalten.

Ich habe einen Zweig in der Tasche. Ab und zu zerreibe ich ihn ein bisschen und denke an dich da oben.`,

  "solene/la-menthe": `Ein Jahr bin ich im Dorf, seit dem {date}.

Am Anfang stand meine Tasche gepackt neben der Tür. Irgendwo braucht man immer jemanden wie mich. Dann musste ich eine Minze umpflanzen und hatte keinen Topf.

Sie hat die ganze Tasche in Beschlag genommen. Jetzt kann ich nicht mehr weg. Ich müsste sie stören.`,

  /* ---------------------------------------------------------------- Cyprien : le marchand, beau parleur, mauvais en affaires avec ses amis */
  "cyprien/deux-mules": `Erlaube mir eine Schätzung. Das ist mein Beruf.

Ich habe alles zusammengerechnet, was du seit {mois} zu Fuß geschafft hast: mehr als {n} km. Ich wollte es auf meiner Waage nachprüfen. Sie hat sich nicht gerührt, aber ich hole sie so gern heraus.

Ein gewöhnlicher Händler böte dir dafür zwei Maultiere und einen Teppich. Ich biete dir nichts, aus Respekt. Das ist das erste Mal in meiner Laufbahn.

Falls jemand auf drei Maultiere erhöht, komm zu mir, bevor du Ja sagst.`,

  "cyprien/une-adresse": `Ich habe eine Adresse! Der Markt ist fertig.

Dreißig Jahre lang habe ich von einem Karren verkauft, der quietscht. Seit dem {date} habe ich ein gestreiftes Tuch über dem Kopf, eine Theke und einen Nagel für meinen Hut.

Am ersten Tag habe ich alles nach Preis geordnet. Am nächsten nach Farbe. Dann wollte Lison Salz, und wir haben es zu zweit bis zum Abend gesucht.

Der Karren steht dahinter. Er quietscht natürlich nicht mehr. An manchen Abenden schiebe ich ihn ein Stück, um ihn zu hören.`,

  "cyprien/l-etalage": [`{N} verschiedene Sportarten: Ich habe in deinen Einheiten Inventur gemacht. Eine schöne Auslage.

Ich habe Teppiche verkauft, Töpfe, falsche Karten und einmal einen Brunnen, der mir nicht gehörte. Oft sollte ich mich für eines entscheiden. Ich wusste nie eine Antwort.

Und du, wenn du nur eine behalten dürftest, wüsstest du, welche? Ich denke seit dreißig Jahren darüber nach.`, {
    un: ["Ja, ich weiß welche", "Du wüsstest, welche Sportart du behältst. Ich habe es mit Teppichen versucht. Es blieben neun."],
    tous: ["Nein, ich behalte alle", "Du würdest alle Sportarten behalten. Seitdem sortiere ich keine Teppiche mehr. Wie erholsam."],
  }],

  "cyprien/demain": `Seit einem Jahr sage ich, dass ich morgen weiterziehe. Ich bin am {date} gekommen.

Ich habe abgerechnet. Nirgends habe ich so wenig verkauft wie hier. Ich habe viel verschenkt und, was schlimmer ist, vergessen zu kassieren. Ein seriöser Händler würde gehen.

Ich habe mich hingesetzt, um darüber nachzudenken. Jemand hat mir eine Schale gebracht, ohne zu fragen, ob ich Hunger habe. Ich hatte Hunger.`,

  "cyprien/la-fenetre": `Der {jour} ist dein Tag. Fast jede Woche, seit drei Monaten.

Ich beobachte, das ist die halbe Arbeit. Ich kannte einen Laden, der nur an einem von sieben Tagen offen hatte. Die Leute machten einen Umweg, weil sie wussten, an welchem.

Am {jour} stelle ich meinen Stuhl jetzt auf die Straßenseite. In diesen Stunden verkaufe ich nichts. Es geht mir ausgezeichnet.`,

  "cyprien/la-balle": `{N} Einheiten mit einem Schläger! Ich wollte das Geschäft verstehen.

Man wirft dir einen Ball zu. Du schickst ihn sofort zurück. Die andere Seite auch. Und am Ende behält ihn niemand. Dreißig Jahre im Handel, und ich habe immer behalten, was man mir zuwarf.

Gestern habe ich es gegen eine Wand versucht, mit einer Kelle. Ich habe verloren. Die Wand lässt nicht mit sich handeln.`,

  "cyprien/trois-cents-tapis": `{N} Einheiten auf dem Laufband seit {mois}! Man hat es mir erklärt: eine Art Teppich, der einem unter den Füßen davonläuft. Ich verkaufe Teppiche. Ich habe Fragen.

Dreihundert Läufer habe ich verkauft, die langen, schmalen, für den Flur. Ich habe geschworen, sie seien weich und robust, und einer könne sogar fliegen. Gelaufen ist kein einziger.

Gestern habe ich einen ausgerollt und mich daraufgestellt. Ich habe eine Stunde gewartet. Ich hätte fragen sollen, wer von uns beiden anfängt.`,

  "cyprien/au-milieu": `Fünfundsiebzig Einheiten. Fünfzig wird gefeiert, hundert wird gefeiert, und dazwischen sagt niemand etwas. Wie schade.

An einem Stand liegt vorn, was glänzt. Hinten versteckt man, was keiner will. In der Mitte liegen die soliden Dinge, die man ein Leben lang behält. Die sieht sich niemand an.

Ich schon. Fünfundsiebzig. Das ist gute Ware.`,

  /* ---------------------------------------------------------------- Sacha : le jeu. Jamais de « er » ni de « sie » */
  "sacha/contre-personne": `{N} Einheiten im Team! Wir haben hier auch ein Team: Nine, Joren, der Esel und ich.

Wir haben einen Ball, zwei Eimer als Tor und vierzehn Regeln. Die vierzehnte sagt, dass man die anderen dreizehn ändern darf.

Gestern haben wir gegen niemanden gewonnen. Es war knapp. Der Esel hat das Tor geschossen.`,

  "sacha/la-lanterne": `Ein Jahr bin ich im Dorf, seit dem {date}. Für mich ist das lang.

Sonst spiele ich, alle lachen, und ich bin weg, bevor man meine Tricks kennt. Hier kennt man sie. Isaure hängt meine Laterne gerade, ich hänge sie wieder schief, wir sagen nichts dazu.

Vorgestern habe ich vergessen, sie schief zu hängen. Am Morgen hing sie schief. Ich war es nicht.`,

  "sacha/le-trac": `Die Bühne ist seit dem {date} fertig, und ich habe Lampenfieber. Ich!

Ich schneide schon immer allen Leuten Grimassen. Aber das hier ist erhöht, und wenn ich hinaufsteige, werden alle still. Ich wusste nicht, dass sich das so anfühlt.

Gestern Abend habe ich vor niemandem gespielt, zum Eingewöhnen. Morgen versuche ich es mit Nine. Sie lacht schon, bevor es zu Ende ist.`,

  "sacha/la-feuille": `Du warst {n} Mal klettern! Ich frage mich immer, was man macht, wenn man oben ist.

Auf dem Dach bleibe ich einfach und schaue mir die Leute von oben an. Tomaz hat seit drei Tagen ein Blatt in den Haaren.

Von da oben sieht man nichts anderes. Ich kann den vierten Tag kaum erwarten.`,

  "sacha/galets": `Seit ich da bin, hast du {n} Einheiten gemacht. Für jede habe ich einen Kiesel in den See geworfen.

Es gab Ringe, und dann nichts mehr. Falls du vorbeikommst: Zu sehen ist nichts. Aber es war {n} Mal hübsch.`,

  "sacha/les-ombres": `Die Nacht der Laternen ist vorbei! Hier ist ein Spiel, damit du sie zu Hause nachmachen kannst.

Mach alles aus, bis auf ein kleines Licht. Jemand formt mit den Händen einen Schatten an der Wand, die anderen raten. Keine Punkte. Wer es errät, ist als Nächstes dran.

Im Dorf hatten wir einen Hasen, eine Teekanne und einen Schatten von Joren, den niemand erraten hat. Es war ein Eimer.`,

  "sacha/quatre-jeux": `{N} Einheiten von zwanzig Minuten oder weniger in zwei Monaten. Genau die richtige Länge!

Meine besten Spiele dauern fünf Minuten. Danach bekommt jemand Hunger. Zwanzig Minuten sind also vier Spiele. Ich hoffe, du wechselst dazwischen den Hut.`,

  "sacha/le-public": `{N} Einheiten auf Rollen, Kufen oder Brettern seit {mois}! Ich habe auch ein Brett. Dazu habe ich einen Hang und ein Kissen gefunden.

Das Brett fuhr zuerst los. Das Kissen kam hinterher. Ich stand noch oben und verbeugte mich vor dem Publikum.

Das Publikum war der Esel. Er hat dem Brett bis ganz unten nachgesehen. Ich glaube, es gefiel ihm besser.`,

  /* ---------------------------------------------------------------- Basile : il nourrit, il exagère, il ajoute une chaise */
  "basile/debout": `Seit einem Jahr führe ich das Gasthaus. Am ersten Abend, am {date}, hatte ich drei Gedecke und zwanzig Stühle.

Ich habe mit den Töpfen geklappert, damit es nach vollem Haus klang.

Gestern war alles besetzt. Ich habe im Stehen gegessen, an der Küchentür, den Teller in der Hand. Was darauf war, weiß ich nicht mehr. Hoffentlich war es gut.`,

  "basile/la-riviere": `{km} km mit dem Rad, deine längste Tour! Gestern Abend habe ich im Gasthaus davon erzählt.

Ich gebe zu, ich habe ein wenig dazugedichtet. Beim Nachtisch bist du durch einen Fluss geschwommen, mit dem Rad auf dem Rücken. Ruben wollte wissen, durch welchen. Ich habe Suppe nachgeschenkt.

Die echte Zahl gefällt mir auch sehr. Die hebe ich mir für ernsthafte Leute auf.`,

  "basile/pommes-de-terre": `Die große Tafel ist weggeräumt. Dreimal hat man mich nach dem Kartoffelsalat gefragt, also bitte.

Ein Kilo Kartoffeln, mit Schale in Salzwasser gekocht. Heiß pellen, schneiden und sofort drei Löffel Essig darübergießen. Darauf kommt es an: Kalt trinken sie ihn nicht mehr. Dann Öl, Senf, eine Schalotte, Petersilie.

Man isst ihn lauwarm. Am nächsten Tag ist er noch besser.`,

  "basile/l-ardoise": `Auf meiner Tafel stehen {n} Striche: einer für jede Woche, in der du dich seit dem Anfang bewegt hast. Man hat mir die Zahl genannt, ich habe sie übertragen.

Sonst steht auf der Tafel, was die Leute mir schulden. Ist es bezahlt, wische ich es weg.

Bei der hier weiß ich nicht, wann ich wischen soll. Ich habe sie ganz nach oben gehängt, wo der Lappen nicht hinkommt.`,

  "basile/ta-place": [`Jetzt sind wir sechzehn im Dorf. Ich habe sechzehn Schalen und sechzehn Stühle gezählt, und ausnahmsweise ging es genau auf.

Also habe ich den Stuhl weggeräumt, den ich immer dazustelle, für alle Fälle. Bis zur Vorratskammer bin ich gekommen. Dann habe ich ihn wieder hingestellt.

Sag mal: Sitzt du lieber an der Tür oder am Topf?`, {
    porte: ["An der Tür", "Dein Platz ist an der Tür, wie du gesagt hast. Ich habe die Zugluft abgedichtet."],
    marmite: ["Am Topf", "Dein Platz ist am Topf, wie du gesagt hast. Meiner auch, wir rücken zusammen."],
  }],

  "basile/un-couvert": `Ich habe von deiner Einheit am {jour} gehört. Ich habe ein Gedeck mehr aufgelegt.

Es gibt Suppe und Käse. Niemand wird dir Fragen stellen. Ich schon, aber erst beim Nachtisch.`,

  "basile/la-nappe": `{N} Einheiten mit anderen in zwei Monaten.

Im Gasthaus merke ich, wenn ein Tisch sich gut kennt. Am Anfang reichen sie sich das Salz und sagen bitte. Später nehmen sie es vom Teller nebenan.

Ich höre nicht zu, was geredet wird. Ich sehe mir das Tischtuch an, wenn sie weg sind. Nach einem schönen Abend muss es in die Wäsche.`,

  "basile/le-tour-de-la-salle": `{N} Einheiten mit mehreren Sportarten hintereinander! Im Gasthaus heißt das Vorspeise, Hauptgang und Nachtisch.

Also habe ich gestern die Suppe gegessen, bin aufgestanden, einmal um den Saal gerannt und zum Käse zurückgekommen.

Bei der dritten Runde hat man mir die Rechnung gebracht. Mir. In meinem eigenen Gasthaus.`,

  "basile/la-soupe-de-deux-heures": `Deine Einheiten sind oft zur Mittagszeit. Ich bin Wirt. Ich musste mich setzen.

Um zwölf bindet man sich bei mir die Serviette um und redet nicht mehr. Also habe ich nachgedacht und die Zwei-Uhr-Suppe erfunden. Das ist die von zwölf Uhr, nur hat sie gewartet. Sie ist besser.

Eine Schale davon steht immer unter einem Teller. Alle wissen, dass es deine ist.`,

  "basile/jour-de-fermeture": `Du ruhst dich gerade aus. Das wollte ich auch. Ich habe das Gasthaus zugemacht.

Um zehn hatte ich die Löffel zweimal gezählt. Um elf habe ich die Schürze umgebunden, nur mal so. Um zwölf gab es Omelett für neun.

Ich hoffe, du kannst das besser als ich.`,

  /* ---------------------------------------------------------------- Gil : le lac, l'écoute, presque rien */
  "gil/pas-merci": `Am {jour} war ich auf dem Wasser. Ich hörte etwas und legte das Ruder hin. Das warst du, du hast wieder angefangen.

Ich erkenne alle am Geräusch. Joren, das sind zwei Eimer, die aneinanderstoßen. Lison hört man, bevor man sie sieht. Bei dir kann ich es nicht erklären, aber ich irre mich nie.

Ich hatte einen Fisch an der Leine. Den habe ich zur Feier des Tages freigelassen. Er hat nicht danke gesagt.`,

  "gil/canards": `Im {mois} letzten Jahres bist du jedes Mal ungefähr {a} m geschwommen. Dieses Jahr sind es {b}.

Ich bin die Strecke mit dem Boot gefahren. Die erste Zahl brachte mich zur Insel mit den Tannen. Die zweite weit darüber hinaus. Dorthin fahre ich nie, wegen der Enten. Sie haben einen schlechten Charakter.

Ich bin trotzdem hin. Sie haben sich nicht geändert.`,

  "gil/sous-l-eau": `Du warst seit {mois} {n} Mal schwimmen. Dann kann ich dir etwas erzählen.

Die Leute sagen, Wasser sei stumm. Das stimmt nicht, es ist voller kleiner Geräusche. Man muss nur die Ohren drin haben.

Ich habe versucht, mit Joren darüber zu reden. Er kennt das Wasser aus dem Eimer. Schön, dass noch jemand Bescheid weiß.`,

  "gil/trois-fois": `Seit einem Jahr liegt mein Boot hier. Ich bin am {date} gekommen. Man fragte mich, wie lange ich bleibe, und ich sagte: bis etwas anbeißt.

Es hat dreimal angebissen. Ich habe es niemandem erzählt.

Behalt es für dich.`,

  "gil/moitie-de-banc": `Du ruhst dich gerade aus. Der See auch, er ist ganz glatt.

Ich habe mein Brot halbiert, und eine halbe Bank ist frei.`,

  "gil/a-quoi": [`Mehr als {n} Stunden Sport seit {mois}. So viele habe ich wohl auch am Ende des Stegs verbracht.

Oft fragt man mich, woran ich die ganze Zeit denke. Anfangs dachte ich an das, was zu tun war. Dann an Menschen. Jetzt gibt es Morgen, da denke ich an nichts und höre die Tropfen von der Leine fallen.

Und du, woran denkst du, wenn du dich bewegst?`, {
    tout: ["An alles Mögliche", "Du denkst beim Bewegen an alles Mögliche. Hier ist noch etwas: Der See ist schön."],
    rien: ["An gar nichts", "Du denkst beim Bewegen an gar nichts. Dann sind wir zwei. Das ist schon viel."],
  }],

  "gil/plus-petit": `{km} m. So weit bist du noch nie geschwommen.

Ich habe danach eine ganze Weile auf den See geschaut. Er kam mir kleiner vor.`,

  "gil/le-chemin-long": `{N} Mal auf dem Wasser seit {mois}. Dann kennst du das auch.

Man setzt den Fuß an Land, und das Land schaukelt noch ein bisschen. Das hält an, bis man zu Hause ist. Die Leute denken, man läuft schief.

Ich nehme den längsten Weg, damit es länger dauert.`,

  "gil/la-barque-seche": `Du schwimmst seit {jour} wieder, nach mehreren Monaten.

Wenn ich das Boot im Frühling ins Wasser setze, ist es undicht. Das Holz ist trocken, zwischen den Brettern scheint das Licht durch. Ich repariere nichts. Ich lasse es schwimmen. Nach einer Weile quillt das Holz, und alles schließt sich.

Oft fragt man mich nach meinem Geheimnis. Es ist das Wasser.`,

  /* ---------------------------------------------------------------- Maïa : elle entend la musique partout */
  "maia/la-musique-te-suivra": `Du hast seit {mois} {n} Mal getanzt.

Ich spiele, aber ich tanze nicht. Wer das Instrument hält, schaut den anderen auf die Füße. Manche kommen kurz vor dem Ton an, manche kurz danach. Auf die einen warte ich, die anderen hole ich ein.

Wenn du hier einmal tanzt, kümmere dich nicht um die Musik. Ich folge dir.`,

  "maia/onze-couplets": `Ein Jahr hier, seit dem {date}, und mein Lied ist immer noch nicht fertig.

Wenn jemand dazukommt, schreibe ich eine Strophe. Wenn jemand sich verändert, ändere ich eine. Mit deiner habe ich viermal neu angefangen. In der ersten habe ich beschrieben, wie du dich bewegst, ohne es je gesehen zu haben.

Jetzt sind nur noch zwei Zeilen übrig. Ich singe sie oft.`,

  "maia/l-air-de-rien": `Du ruhst dich aus, also habe ich es auch getan. Ich habe die Laute auf einen Stuhl gelegt.

Nach einer Stunde spielte immer noch etwas. Ein Tuch im Wind, ein Eimer, der abgestellt wird, jemand, der hustet. Ich habe alles aufgeschrieben.

Es ist mein bestes Stück, und ich kann nichts dafür.`,

  "maia/grenouille": `Du hast {n} Einheiten gemacht, seit ich hier bin, und das möchte ich in ein Lied packen.

Den ganzen Nachmittag habe ich nach einem Reim gesucht. Gefunden habe ich „Frosch“. Das reimt sich nicht, aber er kam vorbei, während ich suchte, also darf er bleiben.

Im Refrain geht es jetzt um dich und einen Frosch. Das ganze Dorf singt ihn schon.`,

  "maia/le-la": `Die Mühle dreht sich, und sie ist verstimmt. Sie quietscht auf einem einzigen Ton: einem A, ein bisschen zu tief.

Tomaz wollte sie schmieren. Ich habe ihn angefleht, zu warten. Das ganze Dorf hat sich nach ihr gestimmt, ohne es zu wissen: Lison singt in dieser Tonart, Thaïs hämmert in dieser Tonart.

Wenn er sie repariert, klingen wir alle falsch.`,

  "maia/la-berceuse": `Du warst seit {mois} {n} Mal laufen. Ich wollte eine Laufmusik schreiben.

Ich habe überall Noten hingesetzt, ganz schnell, und es klang nach nichts. Da habe ich mich an den Weg gesetzt und jemandem beim Laufen zugehört.

Ein Schritt, ein Schritt, ein Atemzug. Ein Schritt, ein Schritt, ein Atemzug. Abends habe ich es gespielt, ganz leise. Nine ist eingeschlafen.`,

  "maia/le-soufflet": `{N} Einheiten am Rudergerät seit {mois}. Ich habe es mir erklären lassen: Man zieht, man kommt zurück, man zieht, man kommt zurück.

Eines Abends hörte ich in einer Stadt ein Akkordeon. Das war genauso. Alle schauten auf die Finger. Ich schaute auf den Balg. Wenn er zurückkommt, atmet die Musik.

Seitdem warte ich in jedem Lied auf das Zurückkommen.`,

  "maia/la-corde": `{N} Einheiten im Team seit {mois}. Ich habe einmal in einem Orchester gespielt. Wir waren zu sechst.

Am Anfang spielten alle lauter, um gehört zu werden. Es war furchtbar. Dann riss jemandem eine Saite. Alle spielten leise, bis die neue aufgezogen war.

Das war der schönste Moment des Abends. An den Rest erinnere ich mich nicht.`,

  /* ---------------------------------------------------------------- Anselme : il écrit tout, avec scrupule et des lunettes */
  "anselme/la-tache": `Vor einem Jahr, am {date}, hast du hier deine erste Einheit gemacht.

Ich war nicht dabei. Jemand hatte es auf einem Zettel notiert, mit einem Rechtschreibfehler und einem Suppenfleck. Ich wollte es sauber auf die erste Seite des Hefts übertragen.

Ich habe es zweimal versucht. Mit Fleck war es besser. Ich habe den Zettel eingeklebt.`,

  "anselme/du-doigt": `Dein erster Lauf über {km} km ist ein Jahr her. Das war am {date}.

Ich habe die Zeile noch einmal gelesen, dann die danach. Seitdem hast du es {n} Mal wieder geschafft.

Hinzugefügt habe ich nichts. Ich bin nur mit dem Finger darübergefahren. Die Tinte ist trocken, sie hält gut.`,

  "anselme/une-page": [`Du hast am {date} einen neuen Sport ausprobiert. Ich habe eine Seite aufgeschlagen.

Oben steht der Name. Darunter schreibe ich sonst, wie es der Person gefallen hat, aber ich weiß es nicht und will nichts erfinden.

Also sag es mir, und ich schreibe: Hat es dir gefallen, oder weißt du es noch nicht?`, {
    plu: ["Es hat mir gefallen", "Auf der Seite deines neuen Sports steht „hat mir gefallen“. Ich mag kurze Seiten."],
    encore: ["Ich weiß es noch nicht", "Auf der Seite deines neuen Sports steht „mal sehen“. Darunter habe ich Platz gelassen."],
  }],

  "anselme/le-crayon": `Die letzte Baustelle ist seit dem {date} fertig. Alles steht.

Für diesen Tag hatte ich einen großen Satz geplant. Ich bin hinausgegangen, um ihn zu suchen. Draußen fegte Tomaz Späne zusammen, Marthe stritt mit einer Schubkarre, und jemand fragte, was es zu essen gibt.

Ich bin wieder hinein und habe das aufgeschrieben.`,

  "anselme/les-blancs": `Seit einem Jahr führe ich dieses Heft, seit dem {date}. Man glaubt, ich schreibe alles hinein.

Das stimmt nicht. Ich schreibe nicht, wer geweint hat und warum. Ich lasse eine Lücke, und ich weiß, was sie bedeutet.

Auf deinen Seiten gibt es auch ein paar. Ich habe nicht nachgefragt. Sie sind genau richtig, wo sie sind.`,

  "anselme/la-mouche": `Zweihundert Einheiten. Ich hatte zweihunderteins gezählt.

Ich habe alles noch einmal gelesen, Seite für Seite, mit Brille, dann ohne. Die überzählige Einheit war eine zerdrückte Fliege.

Die Summe habe ich berichtigt. Die Fliege habe ich behalten. Sie sieht aus, als ob sie läuft.`,

  "anselme/la-marge": `Im {mois} letzten Jahres waren deine Läufe ungefähr {a} km lang. Dieses Jahr {b}.

Ich habe die zwei Seiten nebeneinandergelegt. Auf der alten schrieb ich groß, damit sie voll wurde. Auf der neuen habe ich die Zeilen eng gesetzt und bin am Rand gelandet.

Ich schreibe nicht gern auf den Rand. Diesmal hat es mich gefreut.`,

  "anselme/une-ligne": `Du warst seit {mois} {n} Mal zu Fuß unterwegs. Im Heft passt ein Spaziergang in eine Zeile.

Ich wollte wissen, was darin steckt. Ich habe meinen Stock genommen, bin einmal um die Wiese gegangen und habe alles notiert. Ein flacher Stein. Zwei Stimmen. Der Geruch von Brot. Ein Moment, in dem ich an nichts dachte.

Vier Seiten sind es geworden. Wenn ich seitdem „ein Spaziergang“ schreibe, lasse ich ringsum etwas Weiß.`,
};

export const MOTS = {
  isaure: `Es gibt einen Brunnen, ein Feuer und Suppe.

Der Rest muss neu gemacht werden. Wir haben es nicht eilig.`,
  joren: `Der Brunnen gibt wieder Wasser! Also stelle ich meine Eimer hier ab.

Wenn es etwas Neues gibt, erfährst du es von mir. Kurz nach allen anderen.`,
  marthe: `Ich habe gesehen, dass es Wasser gibt. Da habe ich meine Samen ausgepackt.

Geh, wo du willst, nur nicht da, wo eine Schnur ist.`,
  lison: `Es roch nach Feuer, also bin ich hereingekommen! Man sagt, darauf kann man backen.

Das erste Brot ist für dich. Die schwarze Seite nehme ich.`,
  tomaz: `Hallo. Ich habe Mauern gesehen, halb hoch.

Ich habe einen Balken mitgebracht.`,
  ruben: `Ich melde: ein Wächter, ein Horn, ein Fernrohr.

Und Nine, sieben Jahre alt. Sie hat gefragt, ob sie einen Stein von eurem Weg behalten darf. Sie hat ihn schon.`,
  nine: `Ich bin Nine, und das ist mein Papa. Er schreibt.

Ich hab mir hier einen Stein ausgesucht. Er heißt Hier.`,
  thais: `GUTEN TAG! Verzeihung. Guten Tag.

Das kommt vom Amboss, ich höre nicht immer, ob ich schreie. Ich habe ihn da hingestellt, er rührt sich nicht mehr weg.`,
  odile: `Ich bin nur auf der Durchreise. Ich habe einen Apfel, einen Brief für jemand anderen, und nichts tut mir weh.

Falls noch Suppe da ist, kann ich langsam durchreisen.`,
  solene: `Ich bin dem Duft von Minze gefolgt und hier gelandet.

Ich suche ein Regal, ein wenig Sonne und jemanden, der meinen Kräutertee austrinkt.`,
  cyprien: `Cyprien, Händler. Stoffe, Töpfe, beinahe genaue Karten.

Ich richte mich bis morgen ein. Danach sehen wir weiter.`,
  sacha: `Regel Nummer eins: Die Laternen hänge ich auf.

Regel Nummer zwei: Regel Nummer eins darf man ändern, aber dafür muss man schneller laufen als ich.`,
  basile: `Wie viele seid ihr? Gut. Ich hole den großen Topf.

Und einen Stuhl mehr. Man weiß ja nie.`,
  gil: `Das Boot gehört mir. Ich hoffe, es stört nicht.

Der See macht ein Geräusch, das ich nicht kannte. Ich bleibe ein wenig und höre zu.`,
  maia: `Ich bin spielend der Straße gefolgt, und sie hörte bei euch auf.

Mir fehlt das Ende eines Liedes. Vielleicht ist es hier irgendwo.`,
  anselme: `Ich heiße Anselme. Ich schreibe auf, was man sonst vergisst.

Wer hat diesen Brunnen repariert? Damit würde ich gern anfangen.`,
};
