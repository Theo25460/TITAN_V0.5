/* Les souvenirs en anglais. Mêmes clés et mêmes rangs que ../../textes-souvenirs.mjs, ../../../progression/habitants.mjs et annee.mjs. */
import { grand, moisDe, nomDuJour } from "./mots.mjs";

export const PREMIER_JOUR = ["The first day", "A fire, a well, and Isaure making room on the bench."];
export const ARRIVE = {
  isaure: PREMIER_JOUR, joren: ["Joren puts down his buckets", "He came to say hello. He never left."],
  marthe: ["Marthe gets out her seeds", "She looked at the soil before she looked at the people."],
  lison: ["Lison arrives", "She asked if you could bake on the fire. You could."],
  tomaz: ["Tomaz arrives", "He said hello, then he put down a beam. It was all his luggage."],
  ruben: ["Ruben and Nine arrive", "He chose the highest spot. She chose a pebble."], nine: ["Nine arrives", "She chose a pebble."],
  thais: ["Thaïs arrives", "We heard her from far away: she was dragging an anvil."],
  odile: ["Odile arrives", "She was only passing through. She asked if there was any soup left."],
  solene: ["Solène arrives", "She was following a smell of mint."],
  cyprien: ["Cyprien arrives", "A creaking cart, and someone on top of it greeting everybody."],
  sacha: ["Sacha arrives", "We saw a lantern coming along all by itself in the dark."],
  basile: ["Basile arrives", "He asked how many of us there were. He got out a bigger pot."],
  gil: ["Gil arrives", "One morning, there was a boat at the water’s edge, and someone asleep in it."],
  maia: ["Maïa arrives", "We heard the tune first. She came after it."],
  anselme: ["Anselme arrives", "He asked who had mended the well, and he opened a notebook."],
};
export const BATI = {
  tour: [["The watchtower is up", "We climb up to see the road. We come down for the soup."], ["The watchtower gets another floor", "From up there, we count the chimneys."], ["The watchtower is finished", "You can see the rain coming, and friends too."]],
  remparts: [["The first rampart", "Good straight stakes and a gate made of planks. This side of it is home."], ["The rampart turns to stone", "At two corners, we kept the old stakes. We’d run out of stone."], ["The rampart is finished", "Someone has already put a flowerpot on it."]],
  auberge: [["The inn opens", "A thatched roof, two tables outside, and already someone asking what’s for dinner."], ["The inn gets bigger", "We pushed back the wall. The stories have spread out too."], ["The inn is finished", "The light stays on until late."]],
  ecurie: [["The stable is up", "The donkey looked at the door for a long time before going in."], ["The stable gets bigger", "There’s room for whoever might come."], ["The stable is finished", "In the morning, it smells of straw and bread."]],
  renard: [["A den for the fox", "He pretended not to see it. The next day, he was asleep inside."], ["The den has grown", "The fox walked all round it, as if it were perfectly normal."], ["The den is finished", "Some evenings, you can see two ears sticking out right at the top."]],
  forge: [["The forge is up", "Thaïs has already given the anvil a name."], ["The forge gets bigger", "You can hear it from the far end of the meadow."], ["The forge is finished", "In the evening, it glows red for a long time."]],
  infirmerie: [["The infirmary opens", "Three beds, some jars, and mint everywhere."], ["The infirmary gets bigger", "There are more cups than jars now."], ["The infirmary is finished", "People mostly come for a chat."]],
  marche: [["The market opens", "Nobody could find the salt until evening."], ["The market gets bigger", "There’s one more aisle, and people are happy to get lost in it."], ["The market is finished", "You come for some thread. You leave two hours later."]],
  four: [["The oven is ready", "Six loaves, golden on every side."]],
  moulin: [["The mill is turning", "It turns even when nobody’s looking."]],
  scene: [["The stage is up", "Nobody dared to be the first to climb onto it."]],
};
export const HUITIEME = "It’s the {rang} building. You could almost get lost here now.";
export const RANGS = { 6: "sixth", 7: "seventh", 8: "eighth", 9: "ninth", 10: "tenth", 11: "eleventh" };
export const COMPLET = ["Everything is built", "Someone was sweeping up wood shavings. Someone else was asking what was for dinner."];
export const ATTAQUE = {
  tient: ["The first wave of shadows", "It came out of the fog. We waited in the shelter, and the rampart held."], tientSans: ["The first wave of shadows", "It came out of the fog. We waited in the shelter, and nothing broke."],
  casse: ["The first wave of shadows", "It came out of the fog. We waited in the shelter, then everyone picked up a hammer."],
  geant: ["The great shadow", "A whole wave was following it. In the shelter, we counted ourselves three times. We were all there."],
};
export const AN = [["One year", "A year ago, there was nothing here but a broken well. Today, {n} people come to drink from it."], ["Two years", "Nobody remembers the silence."], ["Three years", "The children of the first seeds are giving shade."], ["Four years", "We no longer say “the village”. We say “home”."]];
export const SAISON = { hiver: "It’s winter", printemps: "It’s spring", ete: "It’s summer", automne: "It’s autumn" };
export const TEMPS = {
  sentier: "A path", mousse: "Moss on the well", "arbre-1": "One more branch", nid: "A nest", lierre: "Ivy", "arbre-2": "Some shade", volets: "The colour of the doors", "taille-1": "One finger short", verger: "A little orchard",
  banc: "Two hollows in the bench", abeilles: "Bees", "arbre-3": "The first fruit", "taille-2": "Nine touches the rope", "famille-renard": "More foxes", "chemin-lac": "A real road",
};
export const MOMENT = {
  isaure: ["Two bowls", "The road", "The second bowl", "A letter", "The open door", "Tending the fire"], joren: ["The buckets", "The wrong row", "Lison’s bread", "Some very fresh news", "The lost bucket", "The right date"],
  marthe: ["The robin", "Apples for bread", "One more row", "The shared mint", "Nine’s row", "A bench by the vegetables"], lison: ["The first loaf", "A loaf kept warm", "A real oven", "The village-shaped loaf", "Twenty loaves", "Nine’s loaf"],
  tomaz: ["A good beam", "A mark", "The bent nail", "Open arms", "“Thank you.”", "His wood, her iron"], thais: ["The anvil", "The bucket with the fish", "Without a word", "The ladle", "The key", "In time"],
  odile: ["The bottom of her pockets", "Seeds from elsewhere", "Safe journey, at noon", "A room", "After the rain", "Odile’s bag"], solene: ["The smell of mint", "Out of politeness", "Quiet together", "The faces Sacha pulls", "Hot water", "The red thread"],
  cyprien: ["The finest one", "The price of bread", "A lost bet", "The wrong map", "The pocket anvil", "In exchange for pebbles"], sacha: ["Crooked", "The lantern", "A game with no rules", "For nothing", "Almost a minute", "Letting someone win"],
  basile: ["One more chair", "Two soups", "The plate", "A story about stars", "The tea towel", "The first menus"], ruben: ["The boat far away", "The cloud", "Asleep on his feet", "A pebble up there", "The rain", "Coming down for the soup"],
  nine: ["Pebbles", "The planted pebble", "How tall Nine is", "A pocket hammer", "Writing her name", "A higher mark"], gil: ["See you tomorrow", "Talking about water", "Listening to the lake", "Tomorrow’s fish", "Waterweed", "Room for two in the boat"],
  maia: ["The note in the bucket", "Dancing slowly", "For the lake", "From above and below", "An old tune", "The village tune"], anselme: ["The glasses", "Two memories", "In the flour", "A name on the wall", "Tomaz’s secret", "Ever since the well"],
};
export const MOMENT_TEXTE = {
  "isaure-1": "Isaure puts two bowls by the fire. Nobody takes the second one.", "isaure-2": "Isaure watches the road for a long time. She says she’s keeping an eye on the weather.", "isaure-3": "Joren fills Isaure’s second bowl. He doesn’t ask any questions.",
  "isaure-4": "Isaure gives Odile a letter. She doesn’t say who it’s for.", "isaure-5": "Tomaz mends Isaure’s door. For once, it stays open.", "isaure-6": "Isaure teaches Nine to tend the fire.",
  "joren-1": "Joren counts his buckets. There’s one missing, as always.", "joren-2": "Joren waters a row for Marthe. It was the wrong row.", "joren-3": "Joren announces to Lison that her bread is ready. She’s already eating it.",
  "joren-4": "Odile gives Joren some news. For once, it’s completely fresh.", "joren-5": "Sacha finds Joren’s lost bucket. It was being used as a drum.", "joren-6": "Anselme writes down Joren’s news, with the right date.",
  "marthe-1": "A robin follows Marthe everywhere. She pretends not to notice.", "marthe-2": "Marthe takes Lison some apples. She leaves with bread.", "marthe-3": "Marthe sows one more row. She doesn’t say who it’s for.",
  "marthe-4": "Marthe and Solène want the same mint. They cut the plant in two.", "marthe-5": "Nine walks on the seedlings. Marthe gives her a row of her own.", "marthe-6": "Marthe puts a bench by the vegetable garden. The robin gets there first.",
  "lison-1": "Lison has everyone taste her first loaf. It’s black on one side.", "lison-2": "Lison keeps a loaf warm for Joren. He arrives once it’s cold.", "lison-3": "Lison asks Tomaz for a real oven. He measures the spot without answering.",
  "lison-4": "Lison bakes a loaf in the shape of the village. Nobody dares to cut it.", "lison-5": "Basile orders twenty loaves. Lison counts again three times, then she laughs.", "lison-6": "Nine kneads her first loaf. Lison puts it in the middle of the others.",
  "tomaz-1": "Tomaz taps a beam and listens to it. He likes this one.", "tomaz-2": "Marthe finds a mark under a beam. Tomaz looks the other way.", "tomaz-3": "Tomaz takes Thaïs a bent nail. She straightens it with one blow.",
  "tomaz-4": "Sacha climbs onto a brand-new roof. Tomaz stays underneath, arms open.", "tomaz-5": "Nine asks what the mark means. Tomaz answers: “Thank you.”", "tomaz-6": "Tomaz and Thaïs finish a bench: his wood, her iron.",
  "thais-1": "Thaïs puts down her anvil before her bag. The ground shakes a little.", "thais-2": "Thaïs mends the handle of one of Joren’s buckets. She engraves a fish on it.", "thais-3": "Tomaz and Thaïs work side by side. They haven’t said a word.",
  "thais-4": "Thaïs forges a ladle for Solène. She wanted a teaspoon.", "thais-5": "Cyprien wants to sell one of Thaïs’s keys. It doesn’t open anything, she says.", "thais-6": "Maïa plays near the forge. The hammer blows fall in time.",
  "odile-1": "Odile empties her pockets: three apples, two letters, a pebble.", "odile-2": "Odile brings back seeds from another hamlet. Marthe doesn’t know them.", "odile-3": "Odile leaves at dawn. Joren wishes her a safe journey at noon.",
  "odile-4": "Basile keeps a room for Odile. She leaves her walking stick there.", "odile-5": "Odile and Gil wait for the rain to stop. It stopped long ago.", "odile-6": "Odile puts her bag down for good. She keeps one apple in her pocket.",
  "solene-1": "Solène spreads her herbs in the sun. The whole village smells of mint.", "solene-2": "Solène gets Tomaz to drink a herbal tea. He finishes the bowl out of politeness.", "solene-3": "Solène sits down next to Isaure. They say nothing, and it’s lovely.",
  "solene-4": "Sacha tastes all the herbal teas. Solène makes a note of every face.", "solene-5": "Solène serves Basile some hot water. He finds it very well made.", "solene-6": "Nine looks after a broken branch. Solène lends her some thread.",
  "cyprien-1": "Cyprien unpacks his stall. He keeps the finest thing for himself.", "cyprien-2": "Cyprien haggles with Lison over a loaf. He ends up paying double.", "cyprien-3": "Cyprien loses a bet against Sacha. He sweeps the square until noon.",
  "cyprien-4": "Odile looks at Cyprien’s map. It’s wrong, and he knew it.", "cyprien-5": "Cyprien gives Thaïs a pocket anvil. She wears it as a necklace.", "cyprien-6": "Nine minds Cyprien’s stall. She sells everything for pebbles.",
  "sacha-1": "Sacha hangs up a lantern crooked. On purpose.", "sacha-2": "Isaure straightens Sacha’s lantern. The next day, it’s crooked again.", "sacha-3": "Sacha invents a game. Nobody knows the rules, and Joren wins.",
  "sacha-4": "Sacha imitates Ruben’s bell. Everyone comes out for nothing.", "sacha-5": "Gil teaches Sacha to keep quiet. It lasts almost a minute.", "sacha-6": "Sacha lets Nine win. Nine noticed, and says nothing.",
  "basile-1": "Basile counts the chairs. He adds one, just in case.", "basile-2": "Basile and Lison compare their soups. Isaure wins without taking part.", "basile-3": "Basile recognises a plate on Cyprien’s stall. It was his.",
  "basile-4": "Basile takes Ruben a bowl. He comes back down with a story about stars.", "basile-5": "Basile asks Maïa for a tune. He wipes his eyes with his tea towel.", "basile-6": "Anselme reads Basile his very first menus. He remembers every dish.",
  "ruben-1": "Ruben sees a boat at the far end of the lake. He misses the step.", "ruben-2": "Isaure and Ruben keep watch together. She sees the cloud before he does.", "ruben-3": "Ruben falls asleep on his feet. Solène puts a sheet round his shoulders.",
  "ruben-4": "Nine lends her father a pebble. He keeps it with him up there.", "ruben-5": "Ruben announces rain. Gil had heard it an hour earlier.", "ruben-6": "Ruben comes down for the soup. Nobody had called him.",
  "nine-1": "Nine sorts her pebbles. “Ruben found me while he was keeping watch. Best find he ever made, he says.”", "nine-2": "Nine has planted a pebble. Marthe waters it without a word.", "nine-3": "Tomaz carves Nine’s height into a post.",
  "nine-4": "Thaïs forges a hammer just Nine’s size. It fits in a pocket.", "nine-5": "Anselme teaches Nine to write her name. She writes it everywhere.", "nine-6": "Tomaz makes a higher mark. Nine checks twice.",
  "gil-1": "Gil lets a fish go. He tells it: see you tomorrow.", "gil-2": "Gil and Joren talk about water for an hour. Not the same water.", "gil-3": "Gil teaches Nine to listen to the lake. Mostly, she hears her tummy.",
  "gil-4": "Cyprien buys a fish that Gil hasn’t caught yet.", "gil-5": "Gil brings waterweed for the vegetable garden. Marthe sniffs it, then says yes.", "gil-6": "Gil takes Isaure out on the lake. She rows, he listens.",
  "maia-1": "Maïa is looking for a note. She finds it in one of Joren’s buckets.", "maia-2": "Maïa plays fast. Sacha dances slowly, on purpose.", "maia-3": "Maïa plays for the lake. Gil insists that the fish liked it.",
  "maia-4": "Ruben whistles a tune from up there. Maïa picks it up from below.", "maia-5": "Maïa plays an old tune. Isaure knows the words, and says nothing.", "maia-6": "Maïa has written the village tune. Everyone can hear their own noise in it.",
  "anselme-1": "Anselme is looking for his glasses. They’re on his forehead.", "anselme-2": "Anselme asks Joren for his first memory of this place. He has two.", "anselme-3": "Lison finds Anselme’s glasses in the flour.",
  "anselme-4": "Anselme reads Isaure a name carved on the old wall. She listens.", "anselme-5": "Anselme has found all of Tomaz’s marks. He keeps the secret.", "anselme-6": "Anselme reads out the story of the village, ever since the well. Everyone is there.",
};
export const FETES = {
  lanternes: ["The night of lanterns", ["A lantern at every door. Nobody goes to bed early.", "This year, the lanterns go all the way down to the lake.", "Everyone hangs up a lantern for someone else."]],
  crepes: ["The pancake contest", ["Everyone tosses a pancake. The roof keeps one.", "Isaure wins the contest. She asks us not to mention it.", "We found the pancake from the roof. It’s frozen."]],
  semis: ["The first sowing", ["Everyone plants a seed without saying which.", "Last year’s seeds are in flower. Marthe recognises them all.", "We sow a big circle in the middle of the meadow."]],
  peinture: ["Shutter day", ["We’re repainting the shutters. There’s more paint on the people.", "The shutters change colour. Tomaz asks for just one shade.", "Everyone paints their neighbour’s shutter. In secret."]],
  courte: ["The shortest night", ["We wait for daybreak round the fire. It comes quickly.", "We wait for daybreak by the lake, with our feet in the water.", "This time, everyone falls asleep before daybreak."]],
  table: ["The big table", ["A single table right across the square. It’s three chairs short.", "The table is longer than the square. We eat in the meadow.", "Every chair has a name on it. Yours too."]],
  pommes: ["The apple festival", ["We press the apples. The bees invite themselves.", "The biggest apple is wearing a hat.", "We plant a pip from the first harvest."]],
  courges: ["The funny faces", ["We carve pumpkins. One of them looks like Joren.", "This year, the pumpkins are all smiling.", "The pumpkins are wearing hats. Nobody knows who did it."]],
  soupe: ["The long soup", ["Everyone puts a vegetable in the pot. It overflows.", "The soup cooked for three days. It almost has a name.", "We keep a bowl for whoever comes down the road."]],
};
export const SAISONS = {
  hiver: ["It has snowed on the roofs. The village speaks more quietly.", "A frosty winter: the edge of the lake cracks in the morning.", "A mild winter: mist rises from the lake every morning."],
  printemps: ["The meadow is yellow from one side to the other.", "The stream overflowed a little. There are reflections everywhere.", "The trees are in blossom before anyone else."],
  ete: ["The grass is tall. We lose a bucket in it, then Joren.", "A dry summer: the lake lets us see a little beach.", "A summer of storms: everything is very green."],
  automne: ["The trees have turned red, all on the same day.", "A windy autumn: leaves are flying right into the well.", "A golden autumn that goes on and on."],
};
export const TEMPS_TEXTE = {
  sentier: "A path is taking shape where everyone walks.", mousse: "Moss is growing on the rim of the well.", "arbre-1": "The little tree in the square has gained a branch.", nid: "A nest has appeared under the highest roof.", lierre: "Ivy is climbing the old wall.", "arbre-2": "The tree in the square is finally giving someone some shade.",
  anniversaire: "A year ago, there was nothing here but a broken well.", volets: "The wood of the doors has taken on the colour of our hands.", "taille-1": "Nine still can’t reach the rope. She’s one finger short.", verger: "Odile’s pips have grown into little trees.", banc: "The bench by the well has two hollows, right where people sit.", abeilles: "A swarm has moved into the wall, on the sunny side.",
  "arbre-3": "The tree in the square has its first fruit.", "taille-2": "Nine touches the rope of the well. The whole village heard about it.", "famille-renard": "We count more foxes than before. They’re counting too.", "chemin-lac": "The path to the lake has become a real road.", "deux-ans": "Two years. Nobody remembers the silence.",
};
export const AUSSI = {
  marthe: "Marthe arrived. She looked at the soil before she looked at the people.", lison: "Lison arrived. She asked if you could bake on the fire.", tomaz: "Tomaz arrived. He put down a beam.",
  ruben: "Ruben and Nine arrived. He chose the highest spot, she chose a pebble.", nine: "Nine arrived. She chose a pebble.", thais: "Thaïs arrived. She was dragging an anvil.",
  odile: "Odile arrived. She asked if there was any soup left.", solene: "Solène arrived. She was following a smell of mint.", cyprien: "Cyprien arrived, on a creaking cart.",
  sacha: "a lantern came along all by itself in the dark. It was Sacha.", basile: "Basile arrived. He got out a bigger pot.", gil: "Gil arrived. He was asleep in his boat.",
  maia: "Maïa arrived. We’d heard her music first.", anselme: "Anselme arrived. He asked who had mended the well.",
};

/* ---------------------------------------------------------------- le sport */
const SORTIE = { course: "run", marche: "walk", velo: "bike ride", natation: "swim" };
const EN = { course: "running", marche: "walking", velo: "by bike", natation: "swimming" };
const PREMIERE = { course: "A first run", marche: "A first walk", velo: "A first bike ride", natation: "A first swim", muscu: "A first strength session", yoga: "A first yoga session", danse: "A first dance session", grimpe: "A first climbing session" };
const min = (t) => t[0].toLowerCase() + t.slice(1), tour = (k, ...l) => l[k % l.length];
export const CAP = { pied: "on foot", velo: "by bike" };
export const SPORT = {
  premiere: () => ["Your first session", "The fire was already lit.", "your first session."],
  compte: ({ nombre, date, k }) => [`${nombre} sessions`, tour(k, `The very first one was on ${date}.`, `It all began on ${date}, without a sound.`, `There was ${date}. And then all the others.`, `Since ${date}, every one of them has left something here.`, `The first dates from ${date}. This one takes after it a little.`), null],
  retour: ({ k }) => ["Here you are again", tour(k, "Someone moved the bench to make room for you.", "There was some soup left, as if by chance.", "Your chair hadn’t moved."), "you started again. We’d kept your place."],
  "nouveau-sport": ({ famille, jour, k }) => [PREMIERE[famille] || "A brand-new sport", tour(k, `It was a ${jour}. We opened a page specially.`, `A ${jour}. We didn’t know yet how it would turn out.`, `A ${jour}, just to see.`), PREMIERE[famille] ? `${min(PREMIERE[famille])}.` : "a brand-new sport."],
  seuil: ({ famille, seuil, valeur, jour }) => { const x = `your first ${seuil} ${famille === "natation" ? "m" : "km"} ${SORTIE[famille]}`; return [grand(x), `${valeur} exactly, on a ${jour}.`, `${x}.`]; },
  "plus-loin": ({ famille, valeur, jour, k }) => [`${valeur} ${EN[famille]}`, `A ${jour}, your longest ${SORTIE[famille]} so far. ${tour(k, "We’d left a lantern lit.", "We talked about it right through to dessert.", "There was some bread left, and we’d saved it.", "The road seemed shorter on the way back.", "Someone wanted to see that on a map.", "The bench had never felt so good.", "Everyone asked what it was like out there.", "Nobody said a word, but we got out the cheese.", "That evening, you got the best end of the bench.", "We wanted to know what there was at the far end.", "The soup had been waiting in the warm.", "Someone had counted the bends. It wasn’t you.")}`, `your longest ${SORTIE[famille]}: ${valeur}.`, `Your longest ${SORTIE[famille]} so far.`],
  "plus-lourd": ({ valeur, jour, k }) => [`${valeur} lifted`, `A ${jour}, your heaviest weight so far. ${tour(k, "The floor didn’t say a word.", "A beam suddenly felt light.", "Put back down ever so gently.", "Even the anvil was watching.", "Two people tried to lift the same. They sat down.", "We weighed Joren and his two buckets, to compare.", "A soft little thud, then calm.")}`, `your heaviest weight: ${valeur}.`, "Your heaviest weight so far."],
  "plus-haut": ({ valeur, jour, k }) => [`${valeur} of climbing`, `A ${jour}, your biggest climb so far. ${tour(k, "And then the way down.", "You must have seen everything from up there.", "The wind came along for the trip.")}`, `your biggest climb: ${valeur}.`, "Your biggest climb so far."],
  cap: ({ quoi, valeur, mois, k }) => [`${valeur} ${quoi}`, tour(k, `In all, since ${mois}. No rush.`, `Since ${mois}, one stretch of road after another.`, `All that since ${mois}. End to end, it would make a fine road.`, `Since ${mois}. We looked on a map: it goes off the edge.`, `Since ${mois}. Nobody saw it go by, except the road.`), `${valeur} ${quoi} in all, since ${mois}.`],
  semaines: ({ nombre, k }) => [`${nombre} weeks`, tour(k, "That’s how many weeks you’ve been moving. Not necessarily in a row.", "That many weeks when you moved, and that many Sundays to talk about it.", "Weeks when you moved, one by one, each in its own way.", "Full ones, little ones: every week when you moved counts the same.", "Weeks when you moved. The ones before and the ones after are waiting their turn."), null],
  annee: ({ famille, an, jour, k }) => [`The first ${SORTIE[famille]} of ${an}`, tour(k, `A ${jour}. We hadn’t forgotten a thing.`, `A ${jour}. The year could begin.`, `A ${jour}. It smelled brand new.`), null],
};
const petite = (t) => t.replace(/^(A|An|The|It|We|You|He|She|There|This|Last|Someone|Everyone|Every|Nobody|Moss|Ivy)\b/, (x) => x.toLowerCase());
export const memeJour = (texte) => `The same day, ${texte}`;
export const suite = (titre, phrase, avecTitre) => memeJour(avecTitre ? `${petite(titre)}. ${phrase}` : petite(phrase));
export const jourDe = (jour) => `A ${nomDuJour(jour)} in ${moisDe(jour)}`;
export const ORDINAIRE = [
  ["Pawprints in the snow went all the way round the big pot.", "It got dark early. There was light everywhere.", "The well was wearing a hat of snow, or something like it.", "We found a glove. Nobody claimed it.", "The bread was still warm. That was the day sorted.", "You could hear the snow falling off the roof, in lumps."],
  ["A smell of butter, and no one knew where from.", "The sky stayed white until evening. We played cards.", "The boots were drying in a row by the fire.", "A robin came in, had a look round, and went out again.", "It stayed light a little longer. Everyone noticed.", "We told the same story three times. It’s always different."],
  ["We put the bench back out in the sun. There was a queue.", "It rained, then it didn’t, then it did. We left the washing out.", "A bucket forgotten outside filled up all by itself.", "The mud kept everyone’s footprints.", "We put our noses outside, and that’s where we stayed.", "A sudden shower. Five of us squeezed under the same roof."],
  ["The meadow changed its shade of green during the week.", "We ate outside, with our coats on.", "Someone was whistling. We never found out who.", "There were petals everywhere, even in the soup.", "We looked for the cuckoo. It was singing right above us.", "A blackbird discovered the vegetable garden. It invited friends."],
  ["We slept with everything open. The air smelled of grass.", "A chair spent the day following the sun.", "There were maybugs, and plenty of opinions about maybugs.", "It smelled of cut grass from one end to the other.", "We forgot to light the lanterns. The evening was too lovely.", "Someone slept against the wall, then on the other side of the wall, for the shade."],
  ["At ten in the evening, it was still light.", "There were cherry stones everywhere.", "We spoke softly, because someone was already asleep outside.", "Someone said it would be hot. It was hot.", "We put our feet in the water. Nobody went any further.", "Fireflies, five or six. We put out the lights to see them."],
  ["The well was the coolest spot. Everyone had something to do there.", "A storm passed close by. We brought the chairs in anyway.", "The dust on the path kept our footprints.", "We ate tomatoes like apples.", "The nap lasted until evening. We didn’t apologise.", "There were crickets. Whenever we came closer, there weren’t."],
  ["Nobody hurried. Not even the donkey.", "We counted shooting stars, with a few mistakes.", "The bench stayed warm until nightfall.", "We picked blackberries. Half of them made it home.", "The lake was so flat you could see two villages.", "A wasp wanted to taste everything. We let it."],
  ["The light turned a little more golden.", "We brought in some wood, laughing at doing it so early.", "There was a spider on the door. We used the other one.", "The swallows lined up, and then they left.", "We made jam. One jar didn’t set.", "In the morning, the grass got our shoes wet."],
  ["The leaves were falling faster than we could sweep.", "We got the blankets out again. They still smelled of last winter.", "Soup was back. Nobody complained.", "We found a hedgehog in the pile of leaves. We kept the pile.", "Some chestnuts jumped out of the fire. So did we.", "The wind took a hat. We saw it go by twice."],
  ["The fog swallowed the road, then gave it back.", "We knew one another by our lanterns.", "It rained all day. We mended baskets.", "Someone coughed in the dark. It was the donkey.", "We stayed at the table long after we’d finished.", "There was only one leaf left on the tree. We placed bets on it."],
  ["The fire burned from morning till night.", "People were talking about a celebration, in whispers.", "There was frost on the rope of the well.", "We counted the blankets. There was one too many, and that was just fine.", "It got dark at five. We ate at six.", "A very low star. It was the lantern across the way."],
];
