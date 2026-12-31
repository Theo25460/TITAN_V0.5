/* TITAN · Le village : les mots de l'arbre à souvenirs en anglais et en allemand. PRODUIT par tools/build-village.mjs depuis tools/grand-jeu/ : ne pas modifier ici.
   Pur : ni page, ni réseau, ni horloge, ni hasard. Sert au site et à l'application (copie dans mobile/src/core/web/). */
(function (root) {
  "use strict";
  const M = root.TitanVillageSouvenirs.M;
  M["memoire/langues/en/mots.mjs"] = (() => {
/* Les nombres et les dates en anglais britannique. Pur. */
const { nombre } = M["economie/regles.mjs"];

const MOIS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const JOURS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const UNITES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const DIZAINES = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
/** « twenty-one ». Au-delà de cent, en chiffres, comme en français. */
function enLettres(n) {
  if (!Number.isInteger(n) || n < 0) throw new TypeError("un entier attendu");
  if (n < 20) return UNITES[n];
  if (n < 100) return DIZAINES[Math.floor(n / 10)] + (n % 10 ? `-${UNITES[n % 10]}` : "");
  return n === 100 ? "a hundred" : n === 200 ? "two hundred" : enChiffres(n);
}
/** « 1,200 », « 12.4 ». */
const enChiffres = (n, d = 1) => { const [a, b] = String(Math.round(n * 10 ** d) / 10 ** d).split("."); return a.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (b ? `.${b}` : ""); };
const grand = (t) => t[0].toUpperCase() + t.slice(1);
const moisDe = (jour) => MOIS[Number(jour.slice(5, 7)) - 1];
/** « 5 March » : la phrase dit « on 5 March », « since 5 March ». */
const dateDe = (jour) => `${Number(jour.slice(8))} ${moisDe(jour)}`;
const depuisMois = (de, jour) => (nombre(jour) - nombre(de) > 300 ? `${moisDe(de)} ${de.slice(0, 4)}` : moisDe(de));
const nomDuJour = (jour) => JOURS[(nombre(jour) + 3) % 7];
/** « the 1st », « the 22nd ». */
const rang = (n) => `${n}${n > 10 && n < 14 ? "th" : { 1: "st", 2: "nd", 3: "rd" }[n % 10] || "th"}`;
/** « a 12 km run », mais « an 8 km run », « an 18 km run ». valeur : le nombre écrit, tel qu'on le lit. */
const un = (valeur) => `${/^(?:8|1[18](?![\d,]))/.test(valeur) ? "an" : "a"} ${valeur}`;
return { MOIS, JOURS, enLettres, enChiffres, grand, moisDe, dateDe, depuisMois, nomDuJour, rang, un };
  })();
  M["memoire/langues/en/bulles.mjs"] = (() => {
/* Les bulles de l'arbre en anglais. Mêmes clés que ../../textes-bulles.mjs. */
const { enChiffres } = M["memoire/langues/en/mots.mjs"];

const PREMIER = {
  course: ["First run", "The very first run in your log."],
  trail: ["First trail run", "The first time you leave the road."],
  tapis: ["First treadmill run", "The first time you run without going anywhere."],
  marche: ["First walk", "The first walk in your log."],
  rando: ["First hike", "The first time you set out for a proper walk."],
  velo: ["First bike ride", "The first turns of the wheel in your log."],
  "velo-salle": ["First indoor ride", "Plenty of pedalling, not one bend."],
  natation: ["First swim", "The first lengths in your log."],
  "eau-libre": ["First open water swim", "The first time with no line on the bottom."],
  muscu: ["First strength session", "The first sets in your log."],
  corps: ["First bodyweight session", "You, the floor, and nothing else."],
  danse: ["First dance", "The first dance in your log."],
  grimpe: ["First climb", "The first time you look up before you start."],
  cardio: ["First cardio session", "Short, and hard to forget."],
  rameur: ["First row", "The first strokes in your log."],
  autre: ["First {sport} session", "A brand new sport in your log."],
};
const ARTICLE_YOGA = ["First yoga", "The first yoga in your log."];
const TOUTE_PREMIERE = "This is where it all starts.";
const DISTANCE = {
  course: { 5: ["First 5 km", "The first time you run 5 km in your log."], 10: ["First 10 km", "Ten kilometres of running, for the first time."], 21.1: ["First half marathon", "21.1 km. The first time."], 42.2: ["First marathon", "42.195 km. There’s nothing to add."] },
  marche: { 10: ["First 10 km on foot", "Ten kilometres of walking, for the first time."], 20: ["First 20 km on foot", "Twenty kilometres of walking, for the first time."], 30: ["First 30 km on foot", "Thirty kilometres of walking, for the first time."] },
  velo: { 30: ["First 30 km by bike", "Thirty kilometres in a single ride, for the first time."], 50: ["First 50 km by bike", "Fifty kilometres in a single ride, for the first time."], 100: ["First 100 km by bike", "A hundred kilometres in a single ride. The counter gained a digit."], 200: ["First 200 km by bike", "Two hundred kilometres in a single ride."] },
  natation: { 0.5: ["First 500 m swim", "Five hundred metres, for the first time."], 1: ["First kilometre swim", "A thousand metres in the water, for the first time."], 2: ["First 2 km swim", "Two kilometres in the water, for the first time."], 3: ["First 3 km swim", "Three kilometres in the water, for the first time."] },
};
const QUOI = { course: { 5: "5 km", 10: "10 km", 21.1: "Half marathon", 42.2: "Marathon" }, natation: { 1: "1 km swim" } };
const SOUS = "{quoi} under {temps}";
const SOUS_PHRASE = "The first time you go under {temps}, stops included.";
const SOUS_DEDANS = "Measured by your watch during a {km} outing. Stops included.";
const RECORD = {
  "plus-loin": { course: ["{valeur} run", "Your longest run up to then."], marche: ["{valeur} walk", "Your longest walk up to then."], velo: ["{valeur} ride", "Your longest ride up to then."], natation: ["{valeur} swim", "Your longest swim up to then."] },
  "plus-haut": ["{valeur} of climbing", "Your biggest climb up to then."],
  "plus-lourd": ["{valeur} lifted", "Your heaviest weight up to then."],
};
const COMPTE = ["{n} session", "There were {avant} before this one."];
const TON_RECORD = "{nom}, your record";
const CUMUL = { pied: ["{valeur} on foot in total", "Running and walking, all added up."], velo: ["{valeur} by bike in total", "All your rides, added up."], natation: ["{valeur} swum in total", "All your lengths, added up."] };
const AUSSI = "That day too: {liste}.";

const ORDINAL = (n) => `${enChiffres(n)}th`; // tous les comptes finissent par 0 ou 5
const duree = (min) => { const s = Math.round(min * 60), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60; return h ? `${h} h ${String(m).padStart(2, "0")} min` : r ? `${m} min ${String(r).padStart(2, "0")} s` : `${m} min`; };
const palier = (m) => (m < 60 ? `${m} minutes` : m % 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : m === 60 ? "one hour" : `${m / 60} hours`);
const montee = (m) => `${enChiffres(m, 0)} m climbed`;
const series = (n) => `${n} ${n > 1 ? "sets" : "set"}`;
const petit = (t) => t[0].toLowerCase() + t.slice(1);
const sport = (nom) => ({ sport: /^.[a-z]/.test(nom) ? petit(nom) : nom });

const ECRAN = {
  titre: "Your memories", sortir: "Leave the tree", enListe: "Show as a list", enBulles: "Show the bubbles", bulles: "Memories, newest to oldest", trier: "Sort memories",
  tris: { tout: "All", premieres: "Firsts", records: "Records", sports: "Sports", village: "Village" },
  fermer: "Close this memory", seance: "See the session", page: "Album page", masquer: "Hide", masque: "Memory hidden.", annuler: "Undo",
  remettre: "Bring back the hidden memory", remettreTous: "Bring back the {n} hidden memories",
  zero: "Your first memory will settle here.", seul: "The next memory will settle here.", attend: "Your sessions are still arriving. Your memories are right behind them.",
  vide: { records: "Your first record will settle here.", village: "The village will remember too.", autre: "Nothing here yet." },
};
const GROUPES = { course: "Running", velo: "Cycling", natation: "Swimming", marche: "Walking", muscu: "Strength training", yoga: "Yoga", grimpe: "Climbing", danse: "Dance", multi: "Several sports", village: "Village" };
return { PREMIER, ARTICLE_YOGA, TOUTE_PREMIERE, DISTANCE, QUOI, SOUS, SOUS_PHRASE, SOUS_DEDANS, RECORD, COMPTE, TON_RECORD, CUMUL, AUSSI, ORDINAL, duree, palier, montee, series, petit, sport, ECRAN, GROUPES };
  })();
  M["memoire/langues/en/souvenirs.mjs"] = (() => {
/* Les souvenirs en anglais. Mêmes clés et mêmes rangs que ../../textes-souvenirs.mjs, ../../../progression/habitants.mjs et annee.mjs. */
const { grand, moisDe, nomDuJour } = M["memoire/langues/en/mots.mjs"];

const PREMIER_JOUR = ["The first day", "A fire, a well, and Isaure making room on the bench."];
const ARRIVE = {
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
  gil: ["Gil arrives", "One morning, there was a boat at the water’s edge. Someone was asleep in it."],
  maia: ["Maïa arrives", "We heard the tune first. She came after it."],
  anselme: ["Anselme arrives", "He asked who had mended the well, and he opened a notebook."],
};
const BATI = {
  tour: [["The watchtower is up", "We climb up to see the road. We come down for the soup."], ["The watchtower gets another floor", "From up there, we count the chimneys."], ["The watchtower is finished", "You can see the rain coming, and friends too."]],
  remparts: [["The first rampart", "Good straight stakes and a gate made of planks. This side of it is home."], ["The rampart turns to stone", "At two corners, we kept the old stakes. We’d run out of stone."], ["The rampart is finished", "Someone has already put a flowerpot on it."]],
  auberge: [["The inn opens", "A thatched roof, two tables outside. Someone is already asking what’s for dinner."], ["The inn gets bigger", "We pushed back the wall. The stories have spread out too."], ["The inn is finished", "The light stays on until late."]],
  ecurie: [["The stable is up", "The donkey looked at the door for ages before going in."], ["The stable gets bigger", "There’s room for whoever might come."], ["The stable is finished", "In the morning, it smells of straw and bread."]],
  renard: [["A den for the fox", "He pretended not to see it. The next day, he was asleep inside."], ["The den has grown", "The fox walked all round it, as if it were perfectly normal."], ["The den is finished", "Some evenings, two ears stick out right at the top."]],
  forge: [["The forge is up", "Thaïs has already given the anvil a name."], ["The forge gets bigger", "You can hear it from the far end of the meadow."], ["The forge is finished", "In the evening, it glows red for a long time."]],
  infirmerie: [["The infirmary opens", "Three beds, some jars, and mint everywhere."], ["The infirmary gets bigger", "There are more cups than jars now."], ["The infirmary is finished", "People mostly come for a chat."]],
  marche: [["The market opens", "Nobody could find the salt until evening."], ["The market gets bigger", "There’s one more aisle. People are happy to get lost in it."], ["The market is finished", "You come for some thread. You leave two hours later."]],
  four: [["The oven is ready", "Six loaves, golden on every side."]],
  moulin: [["The mill is turning", "It turns even when nobody’s looking."]],
  scene: [["The stage is up", "Nobody dared to be the first to climb onto it."]],
};
const HUITIEME = "It’s the {rang} building. You could almost get lost here now.";
const RANGS = { 6: "sixth", 7: "seventh", 8: "eighth", 9: "ninth", 10: "tenth", 11: "eleventh" };
const COMPLET = ["Everything is built", "Someone was sweeping up wood shavings. Someone else was asking what was for dinner."];
const ATTAQUE = {
  tient: ["The first wave of monsters", "It came out of the fog. We waited in the shelter, and the rampart held."], tientSans: ["The first wave of monsters", "It came out of the fog. We waited in the shelter, and nothing broke."],
  casse: ["The first wave of monsters", "It came out of the fog. We waited in the shelter, then everyone picked up a hammer."],
  geant: ["The big monster", "It came last, after all the others. In the shelter, we counted ourselves three times. We were all there."],
};
const AN = [["One year", "A year ago, there was nothing here but a broken well. Today, {n} people come to drink from it."], ["Two years", "Nobody remembers the silence."], ["Three years", "The children of the first seeds are giving shade."], ["Four years", "We no longer say “the village”. We say “home”."]];
const SAISON = { hiver: "It’s winter", printemps: "It’s spring", ete: "It’s summer", automne: "It’s autumn" };
const TEMPS = {
  sentier: "A path", mousse: "Moss on the well", "arbre-1": "One more branch", nid: "A nest", lierre: "Ivy", "arbre-2": "Some shade", volets: "The colour of the doors", "taille-1": "One finger short", verger: "A little orchard",
  banc: "Two hollows in the bench", abeilles: "Bees", "arbre-3": "The first fruit", "taille-2": "Nine touches the rope", "famille-renard": "More foxes", "chemin-lac": "A real road",
};
const MOMENT = {
  isaure: ["Two bowls", "The road", "The second bowl", "A letter", "The open door", "Tending the fire"], joren: ["The buckets", "The wrong row", "Lison’s bread", "Some very fresh news", "The lost bucket", "The right date"],
  marthe: ["The robin", "Apples for bread", "One more row", "The shared mint", "Nine’s row", "A bench by the vegetables"], lison: ["The first loaf", "A loaf kept warm", "A real oven", "The village-shaped loaf", "Twenty loaves", "Nine’s loaf"],
  tomaz: ["A good beam", "A mark", "The bent nail", "Open arms", "“Thank you.”", "His wood, her iron"], thais: ["The anvil", "The bucket with the fish", "Without a word", "The ladle", "The key", "In time"],
  odile: ["The bottom of her pockets", "Seeds from elsewhere", "Safe journey, at noon", "A room", "After the rain", "Odile’s bag"], solene: ["The smell of mint", "Out of politeness", "Quiet together", "The faces Sacha pulls", "Hot water", "The red thread"],
  cyprien: ["The finest one", "The price of bread", "A lost bet", "The wrong map", "The pocket anvil", "In exchange for pebbles"], sacha: ["Crooked", "The lantern", "A game with no rules", "For nothing", "Almost a minute", "Letting someone win"],
  basile: ["One more chair", "Two soups", "The plate", "A story about stars", "The tea towel", "The first menus"], ruben: ["The boat far away", "The cloud", "Asleep on his feet", "A pebble up there", "The rain", "Coming down for the soup"],
  nine: ["Pebbles", "The planted pebble", "How tall Nine is", "A pocket hammer", "Writing her name", "A higher mark"], gil: ["See you tomorrow", "Talking about water", "Listening to the lake", "Tomorrow’s fish", "Waterweed", "Room for two in the boat"],
  maia: ["The note in the bucket", "Dancing slowly", "For the lake", "From above and below", "An old tune", "The village tune"], anselme: ["The glasses", "Two memories", "In the flour", "A name on the wall", "Tomaz’s secret", "Ever since the well"],
};
const MOMENT_TEXTE = {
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
const FETES = {
  lanternes: ["The night of lanterns", ["A lantern at every door. Nobody goes to bed early.", "This year, the lanterns go all the way down to the lake.", "Everyone hangs up a lantern for someone else."]],
  crepes: ["The pancake contest", ["Everyone tosses a pancake. The roof keeps one.", "Isaure wins the contest. She asks us not to mention it.", "We found the pancake from the roof. It’s frozen."]],
  semis: ["The first sowing", ["Everyone plants a seed without saying which.", "Last year’s seeds are in flower. Marthe recognises them all.", "We sow a big circle in the middle of the meadow."]],
  peinture: ["Shutter day", ["We’re repainting the shutters. There’s more paint on the people.", "The shutters change colour. Tomaz asks for just one shade.", "Everyone paints their neighbour’s shutter. In secret."]],
  courte: ["The shortest night", ["We wait for daybreak round the fire. It comes quickly.", "We wait for daybreak by the lake, feet in the water.", "This time, everyone falls asleep before daybreak."]],
  table: ["The big table", ["A single table right across the square. It’s three chairs short.", "The table is longer than the square. We eat in the meadow.", "Every chair has a name on it. Yours too."]],
  pommes: ["The apple festival", ["We press the apples. The bees invite themselves.", "The biggest apple is wearing a hat.", "We plant a pip from the first harvest."]],
  courges: ["The funny faces", ["We carve pumpkins. One of them looks like Joren.", "This year, the pumpkins are all smiling.", "The pumpkins are wearing hats. Nobody knows who did it."]],
  soupe: ["The long soup", ["Everyone puts a vegetable in the pot. It overflows.", "The soup cooked for three days. It almost has a name.", "We keep a bowl for whoever comes down the road."]],
};
const SAISONS = {
  hiver: ["It has snowed on the roofs. The village speaks more quietly.", "A frosty winter: the edge of the lake cracks in the morning.", "A mild winter: mist rises from the lake every morning."],
  printemps: ["The meadow is yellow from one side to the other.", "The stream overflowed a little. There are reflections everywhere.", "The trees are in blossom before anyone else."],
  ete: ["The grass is tall. We lose a bucket in it, then Joren.", "A dry summer: the lake lets us see a little beach.", "A summer of storms: everything is very green."],
  automne: ["The trees have turned red, all on the same day.", "A windy autumn: leaves are flying right into the well.", "A golden autumn that goes on and on."],
};
const TEMPS_TEXTE = {
  sentier: "A path is taking shape where everyone walks.", mousse: "Moss is growing on the rim of the well.", "arbre-1": "The little tree in the square has gained a branch.", nid: "A nest has appeared under the highest roof.", lierre: "Ivy is climbing the old wall.", "arbre-2": "The tree in the square is finally giving someone some shade.",
  anniversaire: "A year ago, there was nothing here but a broken well.", volets: "The doors have taken on the colour of our hands.", "taille-1": "Nine still can’t reach the rope. She’s one finger short.", verger: "Odile’s pips have grown into little trees.", banc: "The bench by the well has two hollows, right where people sit.", abeilles: "A swarm has moved into the wall, on the sunny side.",
  "arbre-3": "The tree in the square has its first fruit.", "taille-2": "Nine touches the rope of the well. The whole village heard about it.", "famille-renard": "We count more foxes than before. They’re counting too.", "chemin-lac": "The path to the lake has become a real road.", "deux-ans": "Two years. Nobody remembers the silence.",
};
const AUSSI = {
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
const CAP = { pied: "on foot", velo: "by bike" };
const SPORT = {
  premiere: () => ["Your first session", "The fire was already lit.", "your first session."],
  compte: ({ nombre, date, k }) => [`${nombre} sessions`, tour(k, `The very first one was on ${date}.`, `It all began on ${date}, without a sound.`, `There was ${date}. And then all the others.`, `Since ${date}, every one of them has left something here.`, `The first dates from ${date}. This one takes after it a little.`), null],
  retour: ({ k }) => ["Here you are again", tour(k, "Someone moved the bench to make room for you.", "There was some soup left, as if by chance.", "Your chair hadn’t moved."), "you started again. We’d kept your place."],
  "nouveau-sport": ({ famille, jour, k }) => [PREMIERE[famille] || "A brand-new sport", tour(k, `It was a ${jour}. We opened a page specially.`, `A ${jour}. We didn’t know yet how it would turn out.`, `A ${jour}, just to see.`), PREMIERE[famille] ? `${min(PREMIERE[famille])}.` : "a brand-new sport."],
  seuil: ({ famille, seuil, valeur, jour }) => { const x = `your first ${seuil} ${famille === "natation" ? "m" : "km"} ${SORTIE[famille]}`; return [grand(x), `${valeur} exactly, on a ${jour}.`, `${x}.`]; },
  "plus-loin": ({ famille, valeur, jour, k }) => [`${valeur} ${EN[famille]}`, `A ${jour}, your longest ${SORTIE[famille]} so far. ${tour(k, "We’d left a lantern lit.", "We talked about it right through to dessert.", "There was some bread left, and we’d saved it.", "The road seemed shorter on the way back.", "Someone wanted to see that on a map.", "The bench had never felt so good.", "Everyone asked what it was like out there.", "Nobody said a word, but we got out the cheese.", "That evening, you got the best end of the bench.", "We wanted to know what there was at the far end.", "The soup had been waiting in the warm.", "Someone had counted the bends. It wasn’t you.")}`, `your longest ${SORTIE[famille]}: ${valeur}.`, `Your longest ${SORTIE[famille]} so far.`],
  "plus-lourd": ({ valeur, jour, k }) => [`${valeur} lifted`, `A ${jour}, your heaviest weight so far. ${tour(k, "The floor didn’t say a word.", "A beam suddenly felt light.", "Put back down ever so gently.", "Even the anvil was watching.", "Two people tried to lift the same. They sat down.", "We weighed Joren and his two buckets, to compare.", "A soft little thud, then calm.")}`, `your heaviest weight: ${valeur}.`, "Your heaviest weight so far."],
  "plus-haut": ({ valeur, jour, k }) => [`${valeur} of climbing`, `A ${jour}, your biggest climb so far. ${tour(k, "And then the way down.", "You must have seen everything from up there.", "The wind came along for the trip.")}`, `your biggest climb: ${valeur}.`, "Your biggest climb so far."],
  cap: ({ quoi, valeur, mois, k }) => [`${valeur} ${quoi} in total`, tour(k, `Since ${mois}, without rushing.`, `Since ${mois}, one stretch of road after another.`, `All that since ${mois}. End to end, it would make a fine road.`, `Since ${mois}. We looked on a map: it goes off the edge.`, `Since ${mois}. Nobody saw it go by, except the road.`), `${valeur} ${quoi} in total, since ${mois}.`],
  semaines: ({ nombre, k }) => [`${nombre} weeks`, tour(k, "That’s how many weeks you’ve been moving. Not necessarily in a row.", "That many weeks when you moved. That many Sundays to talk about it.", "Weeks when you moved, one by one, each in its own way.", "Full ones, little ones: every week when you moved counts the same.", "Weeks when you moved. The ones before and the ones after are waiting their turn."), null],
  annee: ({ famille, an, jour, k }) => [`The first ${SORTIE[famille]} of ${an}`, tour(k, `A ${jour}. We hadn’t forgotten a thing.`, `A ${jour}. The year could begin.`, `A ${jour}. It smelled brand new.`), null],
};
const petite = (t) => t.replace(/^(A|An|The|It|We|You|He|She|There|This|Last|Someone|Everyone|Every|Nobody|Moss|Ivy)\b/, (x) => x.toLowerCase());
const memeJour = (texte) => `The same day, ${texte}`;
const suite = (titre, phrase, avecTitre) => memeJour(avecTitre ? `${petite(titre)}. ${phrase}` : petite(phrase));
const jourDe = (jour) => `A ${nomDuJour(jour)} in ${moisDe(jour)}`;
const ORDINAIRE = [
  ["Pawprints in the snow went all the way round the big pot.", "It got dark early. There was light everywhere.", "The well was wearing a hat of snow, or something like it.", "We found a glove. Nobody claimed it.", "The bread was still warm. That was the day sorted.", "You could hear the snow falling off the roof, in lumps."],
  ["A smell of butter, and no one knew where from.", "The sky stayed white until evening. We played cards.", "The boots were drying in a row by the fire.", "A robin came in, had a look round, and went out again.", "It stayed light a little longer. Everyone noticed.", "We told the same story three times. It’s always different."],
  ["We put the bench back out in the sun. There was a queue.", "It rained, then it didn’t, then it did. We left the washing out.", "A bucket forgotten outside filled up all by itself.", "The mud kept everyone’s footprints.", "We put our noses outside, and that’s where we stayed.", "A sudden shower. Five of us squeezed under the same roof."],
  ["The meadow changed its shade of green during the week.", "We ate outside, with our coats on.", "Someone was whistling. We never found out who.", "There were petals everywhere, even in the soup.", "We looked for the cuckoo. It was singing right above us.", "A blackbird discovered the vegetable garden. It invited friends."],
  ["We slept with everything open. The air smelled of grass.", "A chair spent the day following the sun.", "There were maybugs, and plenty of opinions about maybugs.", "It smelled of cut grass from one end to the other.", "We forgot to light the lanterns. The evening was too lovely.", "Someone slept against the wall, then on the other side, for shade."],
  ["At ten in the evening, it was still light.", "There were cherry stones everywhere.", "We spoke softly, because someone was already asleep outside.", "Someone said it would be hot. It was hot.", "We put our feet in the water. Nobody went any further.", "Fireflies, five or six. We put out the lights to see them."],
  ["The well was the coolest spot. Everyone had something to do there.", "A storm passed close by. We brought the chairs in anyway.", "The dust on the path kept our footprints.", "We ate tomatoes like apples.", "The nap lasted until evening. We didn’t apologise.", "There were crickets. Whenever we came closer, there weren’t."],
  ["Nobody hurried. Not even the donkey.", "We counted shooting stars, with a few mistakes.", "The bench stayed warm until nightfall.", "We picked blackberries. Half of them made it home.", "The lake was so flat you could see two villages.", "A wasp wanted to taste everything. We let it."],
  ["The light turned a little more golden.", "We brought in some wood, laughing at doing it so early.", "There was a spider on the door. We used the other one.", "The swallows lined up, and then they left.", "We made jam. One jar didn’t set.", "In the morning, the grass got our shoes wet."],
  ["The leaves were falling faster than we could sweep.", "We got the blankets out again. They still smelled of last winter.", "Soup was back. Nobody complained.", "We found a hedgehog in the pile of leaves. We kept the pile.", "Some chestnuts jumped out of the fire. So did we.", "The wind took a hat. We saw it go by twice."],
  ["The fog swallowed the road, then gave it back.", "We knew one another by our lanterns.", "It rained all day. We mended baskets.", "Someone coughed in the dark. It was the donkey.", "We stayed at the table long after we’d finished.", "There was only one leaf left on the tree. We placed bets on it."],
  ["The fire burned from morning till night.", "People were talking about a celebration, in whispers.", "There was frost on the rope of the well.", "We counted the blankets. There was one too many, and that was just fine.", "It got dark at five. We ate at six.", "A very low star. It was the lantern across the way."],
];
return { PREMIER_JOUR, ARRIVE, BATI, HUITIEME, RANGS, COMPLET, ATTAQUE, AN, SAISON, TEMPS, MOMENT, MOMENT_TEXTE, FETES, SAISONS, TEMPS_TEXTE, AUSSI, CAP, SPORT, memeJour, suite, jourDe, ORDINAIRE };
  })();
  M["memoire/langues/arbre/en.mjs"] = (() => {
/* Ce que l'arbre à souvenirs demande à cette langue. Même paquet que fr.mjs. */
const mots = M["memoire/langues/en/mots.mjs"];
const bulles = M["memoire/langues/en/bulles.mjs"];
const souvenirs = M["memoire/langues/en/souvenirs.mjs"];

const en = { code: "en", mots, souvenirs, bulles };
return { en };
  })();
  M["memoire/langues/de/mots.mjs"] = (() => {
/* Les nombres et les dates en allemand. Pur. */
const { nombre } = M["economie/regles.mjs"];

const MOIS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const JOURS = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];
const UNITES = ["null", "eine", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf", "zwölf", "dreizehn", "vierzehn", "fünfzehn", "sechzehn", "siebzehn", "achtzehn", "neunzehn"];
const DIZAINES = ["", "", "zwanzig", "dreißig", "vierzig", "fünfzig", "sechzig", "siebzig", "achtzig", "neunzig"];
/** « einundzwanzig ». Seul, un se dit « eine » : on compte des Einheiten, des Wochen. Au-delà de cent, en chiffres, comme en français. */
function enLettres(n) {
  if (!Number.isInteger(n) || n < 0) throw new TypeError("un entier attendu");
  if (n < 20) return UNITES[n];
  if (n < 100) return `${n % 10 ? `${n % 10 === 1 ? "ein" : UNITES[n % 10]}und` : ""}${DIZAINES[Math.floor(n / 10)]}`;
  return n === 100 ? "hundert" : n === 200 ? "zweihundert" : enChiffres(n);
}
/** « 1.200 », « 12,4 ». */
const enChiffres = (n, d = 1) => { const [a, b] = String(Math.round(n * 10 ** d) / 10 ** d).split("."); return a.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + (b ? `,${b}` : ""); };
const grand = (t) => t[0].toUpperCase() + t.slice(1);
const moisDe = (jour) => MOIS[Number(jour.slice(5, 7)) - 1];
/** « 5. März » : la phrase dit « am 5. März », « seit dem 5. März ». */
const dateDe = (jour) => `${Number(jour.slice(8))}. ${moisDe(jour)}`;
const depuisMois = (de, jour) => (nombre(jour) - nombre(de) > 300 ? `${moisDe(de)} ${de.slice(0, 4)}` : moisDe(de));
const nomDuJour = (jour) => JOURS[(nombre(jour) + 3) % 7];
return { MOIS, JOURS, enLettres, enChiffres, grand, moisDe, dateDe, depuisMois, nomDuJour };
  })();
  M["memoire/langues/de/bulles.mjs"] = (() => {
/* Les bulles de l'arbre en allemand. Mêmes clés que ../../textes-bulles.mjs. */
const { enChiffres } = M["memoire/langues/de/mots.mjs"];

const PREMIER = {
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
const ARTICLE_YOGA = ["Erstes Yoga", "Das erste Yoga in deinem Tagebuch."];
const TOUTE_PREMIERE = "Hier fängt alles an.";
const DISTANCE = {
  course: { 5: ["Erste 5 km", "Das erste Mal, dass du in deinem Tagebuch 5 km läufst."], 10: ["Erste 10 km", "Zehn Kilometer gelaufen, zum ersten Mal."], 21.1: ["Erster Halbmarathon", "21,1 km. Das erste Mal."], 42.2: ["Erster Marathon", "42,195 km. Mehr muss man nicht sagen."] },
  marche: { 10: ["Erste 10 km zu Fuß", "Zehn Kilometer gegangen, zum ersten Mal."], 20: ["Erste 20 km zu Fuß", "Zwanzig Kilometer gegangen, zum ersten Mal."], 30: ["Erste 30 km zu Fuß", "Dreißig Kilometer gegangen, zum ersten Mal."] },
  velo: { 30: ["Erste 30 km mit dem Rad", "Dreißig Kilometer in einer einzigen Tour, zum ersten Mal."], 50: ["Erste 50 km mit dem Rad", "Fünfzig Kilometer in einer einzigen Tour, zum ersten Mal."], 100: ["Erste 100 km mit dem Rad", "Hundert Kilometer in einer einzigen Tour. Der Zähler hat eine Stelle mehr."], 200: ["Erste 200 km mit dem Rad", "Zweihundert Kilometer in einer einzigen Tour."] },
  natation: { 0.5: ["Erste 500 m geschwommen", "Fünfhundert Meter, zum ersten Mal."], 1: ["Erster Kilometer im Wasser", "Tausend Meter geschwommen, zum ersten Mal."], 2: ["Erste 2 km geschwommen", "Zwei Kilometer im Wasser, zum ersten Mal."], 3: ["Erste 3 km geschwommen", "Drei Kilometer im Wasser, zum ersten Mal."] },
};
const QUOI = { course: { 5: "5 km", 10: "10 km", 21.1: "Halbmarathon", 42.2: "Marathon" }, natation: { 1: "1 km Schwimmen" } };
const SOUS = "{quoi} unter {temps}";
const SOUS_PHRASE = "Das erste Mal, dass du unter {temps} bleibst, Pausen mitgezählt.";
const SOUS_DEDANS = "Von deiner Uhr gemessen, mitten in einer Einheit über {km}. Pausen mitgezählt.";
const RECORD = {
  "plus-loin": { course: ["{valeur} gelaufen", "Dein bis dahin längster Lauf."], marche: ["{valeur} gegangen", "Dein bis dahin längster Weg zu Fuß."], velo: ["{valeur} mit dem Rad", "Deine bis dahin längste Radtour."], natation: ["{valeur} geschwommen", "Dein bis dahin längstes Schwimmen."] },
  "plus-haut": ["{valeur} bergauf", "Dein bis dahin größter Anstieg."],
  "plus-lourd": ["{valeur} gehoben", "Dein bis dahin schwerstes Gewicht."],
};
const COMPTE = ["{n} Einheit", "Vor dieser gab es schon {avant}."];
const TON_RECORD = "{nom}, dein Rekord";
const CUMUL = { pied: ["Insgesamt {valeur} zu Fuß", "Gelaufen und gegangen, alles zusammengezählt."], velo: ["Insgesamt {valeur} mit dem Rad", "Alle deine Touren, zusammengezählt."], natation: ["Insgesamt {valeur} geschwommen", "Alle deine Bahnen, zusammengezählt."] };
const AUSSI = "Am selben Tag: {liste}.";

const ORDINAL = (n) => `${enChiffres(n)}.`;
const duree = (min) => { const s = Math.round(min * 60), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60; return h ? `${h} h ${String(m).padStart(2, "0")} min` : r ? `${m} min ${String(r).padStart(2, "0")} s` : `${m} min`; };
/** Après « unter » : le datif. */
const palier = (m) => (m < 60 ? `${m} Minuten` : m % 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : m === 60 ? "einer Stunde" : `${m / 60} Stunden`);
const montee = (m) => `${enChiffres(m, 0)} Höhenmeter`;
const series = (n) => `${n} ${n > 1 ? "Sätze" : "Satz"}`;
/** « erster Lauf », mais « 5 km unter 30 Minuten », « Halbmarathon ». */
const petit = (t) => t.replace(/^(?:Erste[rs]?|Insgesamt)(?= )/, (x) => x.toLowerCase());
const sport = (nom) => ({ sport: nom });

const ECRAN = {
  titre: "Deine Erinnerungen", sortir: "Den Baum verlassen", enListe: "Als Liste zeigen", enBulles: "Die Blasen zeigen", bulles: "Erinnerungen, von neu nach alt", trier: "Erinnerungen ordnen",
  tris: { tout: "Alle", premieres: "Erste Male", records: "Rekorde", sports: "Sport", village: "Dorf" },
  fermer: "Erinnerung schließen", seance: "Einheit ansehen", page: "Albumseite", masquer: "Ausblenden", masque: "Erinnerung ausgeblendet.", annuler: "Rückgängig",
  remettre: "Ausgeblendete Erinnerung zurückholen", remettreTous: "{n} ausgeblendete Erinnerungen zurückholen",
  zero: "Deine erste Erinnerung wird sich hier niederlassen.", seul: "Die nächste Erinnerung wird sich hier niederlassen.", attend: "Deine Einheiten kommen noch an. Deine Erinnerungen folgen ihnen.",
  vide: { records: "Dein erster Rekord wird sich hier niederlassen.", village: "Auch das Dorf wird sich erinnern.", autre: "Hier ist noch nichts." },
};
const GROUPES = { course: "Laufen", velo: "Radfahren", natation: "Schwimmen", marche: "Gehen", muscu: "Krafttraining", yoga: "Yoga", grimpe: "Klettern", danse: "Tanz", multi: "Mehrere Sportarten", village: "Dorf" };
return { PREMIER, ARTICLE_YOGA, TOUTE_PREMIERE, DISTANCE, QUOI, SOUS, SOUS_PHRASE, SOUS_DEDANS, RECORD, COMPTE, TON_RECORD, CUMUL, AUSSI, ORDINAL, duree, palier, montee, series, petit, sport, ECRAN, GROUPES };
  })();
  M["memoire/langues/de/souvenirs.mjs"] = (() => {
/* Les souvenirs en allemand. Mêmes clés et mêmes rangs que ../../textes-souvenirs.mjs, ../../../progression/habitants.mjs et annee.mjs. */
const { grand, moisDe, nomDuJour } = M["memoire/langues/de/mots.mjs"];

const PREMIER_JOUR = ["Der erste Tag", "Ein Feuer, ein Brunnen, und Isaure macht Platz auf der Bank."];
const ARRIVE = {
  isaure: PREMIER_JOUR, joren: ["Joren stellt seine Eimer ab", "Er wollte nur Hallo sagen. Er ist geblieben."],
  marthe: ["Marthe holt ihre Samen heraus", "Sie hat sich zuerst die Erde angesehen, dann die Leute."],
  lison: ["Lison kommt an", "Sie hat gefragt, ob man auf dem Feuer backen kann. Man konnte."],
  tomaz: ["Tomaz kommt an", "Er hat Hallo gesagt und dann einen Balken abgelegt. Mehr Gepäck hatte er nicht."],
  ruben: ["Ruben und Nine kommen an", "Er hat sich den höchsten Punkt ausgesucht. Sie hat sich einen Kiesel ausgesucht."], nine: ["Nine kommt an", "Sie hat sich einen Kiesel ausgesucht."],
  thais: ["Thaïs kommt an", "Man hat sie von Weitem gehört. Sie zog einen Amboss hinter sich her."],
  odile: ["Odile kommt an", "Sie war nur auf der Durchreise. Sie hat gefragt, ob noch Suppe da ist."],
  solene: ["Solène kommt an", "Sie ist einem Duft von Minze gefolgt."],
  cyprien: ["Cyprien kommt an", "Ein Karren, der quietscht, und obendrauf jemand, der alle grüßt."],
  sacha: ["Sacha kommt an", "Im Dunkeln kam eine Laterne näher, ganz von allein."],
  basile: ["Basile kommt an", "Er hat gefragt, wie viele wir sind. Dann hat er einen größeren Topf herausgeholt."],
  gil: ["Gil kommt an", "Eines Morgens lag ein Boot am Ufer, und jemand schlief darin."],
  maia: ["Maïa kommt an", "Zuerst haben wir die Melodie gehört. Sie kam danach."],
  anselme: ["Anselme kommt an", "Er hat gefragt, wer den Brunnen repariert hat, und ein Heft aufgeschlagen."],
};
const BATI = {
  tour: [["Der Wachturm steht", "Man steigt hinauf, um die Straße zu sehen. Man steigt hinunter, wenn es Suppe gibt."], ["Der Wachturm bekommt ein Stockwerk", "Von da oben zählen wir die Schornsteine."], ["Der Wachturm ist fertig", "Man sieht den Regen kommen, und auch die Freunde."]],
  remparts: [["Der erste Wall", "Schön gerade Pfähle und ein Tor aus Brettern. Auf dieser Seite sind wir zu Hause."], ["Der Wall wird aus Stein", "An zwei Ecken stehen noch die alten Pfähle. Die Steine haben nicht gereicht."], ["Der Wall ist fertig", "Jemand hat schon einen Blumentopf daraufgestellt."]],
  auberge: [["Das Gasthaus macht auf", "Ein Strohdach, zwei Tische draußen. Schon fragt jemand, was es zu essen gibt."], ["Das Gasthaus wird größer", "Wir haben die Wand versetzt. Auch die Geschichten brauchen jetzt mehr Platz."], ["Das Gasthaus ist fertig", "Dort brennt Licht bis spät."]],
  ecurie: [["Der Stall steht", "Der Esel hat sich die Tür lange angesehen, bevor er hineinging."], ["Der Stall wird größer", "Es ist Platz für alle, die noch kommen."], ["Der Stall ist fertig", "Morgens riecht es nach Stroh und Brot."]],
  renard: [["Ein Bau für den Fuchs", "Er hat so getan, als hätte er ihn nicht gesehen. Am nächsten Tag schlief er darin."], ["Der Fuchsbau ist gewachsen", "Der Fuchs ist einmal herumgegangen, als wäre das ganz normal."], ["Der Fuchsbau ist fertig", "An manchen Abenden schauen ganz oben zwei Ohren heraus."]],
  forge: [["Die Schmiede steht", "Thaïs hat dem Amboss schon einen Namen gegeben."], ["Die Schmiede wird größer", "Man hört sie bis ans Ende der Wiese."], ["Die Schmiede ist fertig", "Abends glüht sie noch lange rot."]],
  infirmerie: [["Die Krankenstube macht auf", "Drei Betten, ein paar Gläser, und überall Minze."], ["Die Krankenstube wird größer", "Inzwischen gibt es dort mehr Tassen als Gläser."], ["Die Krankenstube ist fertig", "Man kommt vor allem zum Reden."]],
  marche: [["Der Markt macht auf", "Das Salz war bis zum Abend nicht zu finden."], ["Der Markt wird größer", "Es gibt einen Gang mehr, und man verläuft sich gern darin."], ["Der Markt ist fertig", "Man kommt, um Garn zu kaufen. Zwei Stunden später geht man wieder."]],
  four: [["Der Backofen ist fertig", "Sechs Brote, goldbraun von allen Seiten."]],
  moulin: [["Die Mühle dreht sich", "Sie dreht sich sogar, wenn niemand hinschaut."]],
  scene: [["Die Bühne steht", "Niemand wollte sich als Erster hinauftrauen."]],
};
const HUITIEME = "Es ist das {rang} Gebäude. Langsam kann man sich hier verlaufen.";
const RANGS = { 6: "sechste", 7: "siebte", 8: "achte", 9: "neunte", 10: "zehnte", 11: "elfte" };
const COMPLET = ["Alles ist gebaut", "Jemand hat Späne zusammengefegt. Jemand anderes hat gefragt, was es zu essen gibt."];
const ATTAQUE = {
  tient: ["Die erste Monsterwelle", "Sie kam aus dem Nebel. Wir haben im Unterschlupf gewartet, und der Wall hat gehalten."], tientSans: ["Die erste Monsterwelle", "Sie kam aus dem Nebel. Wir haben im Unterschlupf gewartet, und nichts ist kaputtgegangen."],
  casse: ["Die erste Monsterwelle", "Sie kam aus dem Nebel. Wir haben im Unterschlupf gewartet, dann haben alle zum Hammer gegriffen."],
  geant: ["Das große Monster", "Es kam zuletzt, nach allen anderen. Im Unterschlupf haben wir uns dreimal gezählt. Wir waren alle da."],
};
const AN = [["Ein Jahr", "Vor einem Jahr gab es hier nur einen kaputten Brunnen. Heute kommen {n} Leute zum Trinken her."], ["Zwei Jahre", "Niemand erinnert sich an die Stille."], ["Drei Jahre", "Die Kinder der ersten Samen spenden Schatten."], ["Vier Jahre", "Wir sagen nicht mehr „das Dorf“. Wir sagen „bei uns“."]];
const SAISON = { hiver: "Es ist Winter", printemps: "Es ist Frühling", ete: "Es ist Sommer", automne: "Es ist Herbst" };
const TEMPS = {
  sentier: "Ein Pfad", mousse: "Moos am Brunnen", "arbre-1": "Ein Ast mehr", nid: "Ein Nest", lierre: "Efeu", "arbre-2": "Etwas Schatten", volets: "Die Farbe der Türen", "taille-1": "Es fehlt ein Fingerbreit", verger: "Ein kleiner Obstgarten",
  banc: "Zwei Mulden in der Bank", abeilles: "Bienen", "arbre-3": "Die ersten Früchte", "taille-2": "Nine berührt das Seil", "famille-renard": "Noch mehr Füchse", "chemin-lac": "Eine richtige Straße",
};
const MOMENT = {
  isaure: ["Zwei Schalen", "Die Straße", "Die zweite Schale", "Ein Brief", "Die offene Tür", "Das Feuer hüten"], joren: ["Die Eimer", "Das falsche Beet", "Lisons Brot", "Eine ganz frische Neuigkeit", "Der verlorene Eimer", "Das richtige Datum"],
  marthe: ["Das Rotkehlchen", "Äpfel gegen Brot", "Eine Reihe mehr", "Die geteilte Minze", "Nines Reihe", "Eine Bank am Gemüsegarten"], lison: ["Das erste Brot", "Ein warm gehaltenes Brot", "Ein richtiger Backofen", "Das Brot in Dorfform", "Zwanzig Brote", "Nines Brot"],
  tomaz: ["Ein guter Balken", "Ein Zeichen", "Der krumme Nagel", "Offene Arme", "„Danke.“", "Sein Holz, ihr Eisen"], thais: ["Der Amboss", "Der Eimer mit dem Fisch", "Ohne ein Wort", "Die Kelle", "Der Schlüssel", "Im Takt"],
  odile: ["Ganz unten in den Taschen", "Samen von anderswo", "Gute Reise, am Mittag", "Ein Zimmer", "Nach dem Regen", "Odiles Tasche"], solene: ["Der Duft der Minze", "Aus Höflichkeit", "Zu zweit schweigen", "Sachas Grimassen", "Heißes Wasser", "Der rote Faden"],
  cyprien: ["Das schönste Stück", "Der Preis des Brotes", "Eine verlorene Wette", "Die falsche Karte", "Der Taschenamboss", "Gegen Kiesel"], sacha: ["Schief", "Die Laterne", "Ein Spiel ohne Regeln", "Für nichts", "Fast eine Minute", "Gewinnen lassen"],
  basile: ["Ein Stuhl mehr", "Zwei Suppen", "Der Teller", "Eine Geschichte von Sternen", "Das Geschirrtuch", "Die ersten Speisekarten"], ruben: ["Das Boot in der Ferne", "Die Wolke", "Im Stehen eingeschlafen", "Ein Kiesel da oben", "Der Regen", "Herunter zur Suppe"],
  nine: ["Kiesel", "Der gepflanzte Kiesel", "So groß ist Nine", "Ein Hammer für die Hosentasche", "Den eigenen Namen schreiben", "Eine höhere Kerbe"], gil: ["Bis morgen", "Über Wasser reden", "Dem See zuhören", "Der Fisch von morgen", "Algen", "Zwei Plätze im Boot"],
  maia: ["Der Ton im Eimer", "Langsam tanzen", "Für den See", "Von oben und von unten", "Eine alte Melodie", "Die Melodie des Dorfes"], anselme: ["Die Brille", "Zwei Erinnerungen", "Im Mehl", "Ein Name an der Mauer", "Tomaz’ Geheimnis", "Seit dem Brunnen"],
};
const MOMENT_TEXTE = {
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
  "anselme-4": "In der alten Mauer steht ein Name. Anselme liest ihn Isaure vor. Sie hört zu.", "anselme-5": "Anselme hat alle Zeichen von Tomaz gefunden. Er behält das Geheimnis für sich.", "anselme-6": "Anselme liest die Geschichte des Dorfes vor, vom Brunnen an. Alle sind da.",
};
const FETES = {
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
const SAISONS = {
  hiver: ["Auf den Dächern liegt Schnee. Das Dorf redet leiser.", "Ein frostiger Winter: Morgens knackt es am Ufer.", "Ein milder Winter: Jeden Morgen steigt Nebel aus dem See."],
  printemps: ["Die Wiese ist gelb von einem Ende zum anderen.", "Der Bach ist ein wenig über die Ufer getreten. Überall spiegelt es sich.", "Die Bäume blühen früher als alles andere."],
  ete: ["Das Gras ist hoch. Wir verlieren darin einen Eimer, dann Joren.", "Ein trockener Sommer: Am See kommt ein kleiner Strand zum Vorschein.", "Ein Sommer voller Gewitter: Alles ist sehr grün."],
  automne: ["Die Bäume sind rot, alle am selben Tag.", "Ein windiger Herbst: Die Blätter fliegen bis in den Brunnen.", "Ein goldener Herbst, der gar nicht mehr aufhört."],
};
const TEMPS_TEXTE = {
  sentier: "Wo alle entlanggehen, entsteht ein Pfad.", mousse: "Am Brunnenrand wächst Moos.", "arbre-1": "Der kleine Baum auf dem Platz hat einen Ast mehr.", nid: "Unter dem höchsten Dach ist ein Nest aufgetaucht.", lierre: "An der alten Mauer klettert Efeu hoch.", "arbre-2": "Der Baum auf dem Platz spendet endlich jemandem Schatten.",
  anniversaire: "Vor einem Jahr gab es hier nur einen kaputten Brunnen.", volets: "Das Holz der Türen hat die Farbe unserer Hände angenommen.", "taille-1": "Nine kommt immer noch nicht an das Seil. Es fehlt ein Fingerbreit.", verger: "Aus Odiles Apfelkernen sind kleine Bäume geworden.", banc: "Die Bank am Brunnen hat zwei Mulden, genau da, wo man sitzt.", abeilles: "Ein Bienenschwarm ist in die Mauer gezogen, auf der Sonnenseite.",
  "arbre-3": "Der Baum auf dem Platz trägt seine ersten Früchte.", "taille-2": "Nine berührt das Seil am Brunnen. Das ganze Dorf hat davon erfahren.", "famille-renard": "Wir zählen mehr Füchse als früher. Sie zählen auch.", "chemin-lac": "Aus dem Weg zum See ist eine richtige Straße geworden.", "deux-ans": "Zwei Jahre. Niemand erinnert sich an die Stille.",
};
const AUSSI = {
  marthe: "Marthe kam an. Sie hat sich zuerst die Erde angesehen, dann die Leute.", lison: "Lison kam an. Sie hat gefragt, ob man auf dem Feuer backen kann.", tomaz: "Tomaz kam an. Er hat einen Balken abgelegt.",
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
const CAP = { pied: "zu Fuß", velo: "mit dem Rad" };
const SPORT = {
  premiere: () => ["Deine erste Einheit", "Das Feuer brannte schon.", "deine erste Einheit."],
  compte: ({ nombre, date, k }) => [`${nombre} Einheiten`, tour(k, `Die allererste war am ${date}.`, `Alles hat am ${date} angefangen, ganz leise.`, `Da war der ${date}. Und dann alle anderen.`, `Seit dem ${date} hat jede etwas hiergelassen.`, `Die erste stammt vom ${date}. Diese hier sieht ihr ein bisschen ähnlich.`), null],
  retour: ({ k }) => ["Da bist du ja wieder", tour(k, "Jemand hat die Bank verrückt, um dir Platz zu machen.", "Es war noch Suppe da, ganz zufällig.", "Dein Stuhl stand noch an derselben Stelle."), "Du hast wieder angefangen. Wir hatten deinen Platz freigehalten."],
  "nouveau-sport": ({ famille, jour, k }) => [NOUVEAU[famille] || "Ein ganz neuer Sport", tour(k, `Es war ein ${jour}. Wir haben extra eine Seite dafür aufgeschlagen.`, `Ein ${jour}. Wir wussten noch nicht, was daraus wird.`, `Ein ${jour}, einfach mal so.`), `${min(NOUVEAU[famille] || "ein ganz neuer Sport")}.`],
  seuil: ({ famille, seuil, valeur, jour }) => { const x = `${PREMIER[famille]} über ${seuil} ${famille === "natation" ? "m" : "km"}`; return [grand(x), `Genau ${valeur}, an einem ${jour}.`, `${x}.`]; },
  "plus-loin": ({ famille, valeur, jour, k }) => [`${valeur} ${EN[famille]}`, `Ein ${jour}, ${PLUS_LONG[famille]} bis dahin. ${tour(k, "Wir hatten eine Laterne brennen lassen.", "Wir haben bis zum Nachtisch darüber geredet.", "Es war noch Brot da, und wir hatten es aufgehoben.", "Der Rückweg kam einem kürzer vor.", "Jemand wollte das auf einer Karte sehen.", "Noch nie war die Bank so bequem.", "Alle haben gefragt, wie es da draußen war.", "Niemand hat etwas gesagt, aber der Käse kam auf den Tisch.", "Am Abend hattest du das beste Ende der Bank.", "Wir wollten wissen, was es am anderen Ende gab.", "Die Suppe hatte im Warmen gewartet.", "Jemand hatte die Kurven gezählt. Du nicht.")}`, `${PLUS_LONG[famille]}: ${valeur}.`, `${grand(PLUS_LONG[famille])} bis dahin.`],
  "plus-lourd": ({ valeur, jour, k }) => [`${valeur} gehoben`, `Ein ${jour}, dein schwerstes Gewicht bis dahin. ${tour(k, "Der Boden hat nichts gesagt.", "Ein Balken fühlte sich plötzlich leicht.", "Ganz sanft wieder abgelegt.", "Sogar der Amboss hat zugeschaut.", "Zwei Leute wollten genauso viel heben. Sie haben sich hingesetzt.", "Zum Vergleich haben wir Joren gewogen, mit beiden Eimern.", "Ein leiser dumpfer Ton, dann Ruhe.")}`, `dein schwerstes Gewicht: ${valeur}.`, "Dein schwerstes Gewicht bis dahin."],
  "plus-haut": ({ valeur, jour, k }) => [`${valeur} bergauf`, `Ein ${jour}, dein höchster Anstieg bis dahin. ${tour(k, "Und dann der Weg hinunter.", "Von da oben muss man alles gesehen haben.", "Der Wind war auch dabei.")}`, `dein höchster Anstieg: ${valeur}.`, "Dein höchster Anstieg bis dahin."],
  cap: ({ quoi, valeur, mois, k }) => [`Insgesamt ${valeur} ${quoi}`, tour(k, `Seit ${mois}, ganz ohne Eile.`, `Seit ${mois}, ein Stück Weg nach dem anderen.`, `Das alles seit ${mois}. Aneinandergelegt wäre das eine schöne Straße.`, `Seit ${mois}. Wir haben auf einer Karte nachgesehen: Es ragt über den Rand.`, `Seit ${mois}. Niemand hat es bemerkt, nur die Straße.`), `insgesamt ${valeur} ${quoi}, seit ${mois}.`],
  semaines: ({ nombre, k }) => [`${nombre} Wochen`, tour(k, "In so vielen Wochen hast du dich bewegt. Nicht unbedingt am Stück.", "So viele Wochen, in denen du dich bewegt hast. So viele Sonntage, um davon zu erzählen.", "Wochen, in denen du dich bewegt hast, jede auf ihre Art.", "Volle und kleine. Jede Woche, in der du dich bewegt hast, zählt gleich viel.", "Wochen, in denen du dich bewegt hast. Die davor und die danach warten, bis sie dran sind."), null],
  annee: ({ famille, an, jour, k }) => [`${ANNEE[famille]} ${an}`, tour(k, `Ein ${jour}. Wir hatten nichts vergessen.`, `Ein ${jour}. Das Jahr konnte anfangen.`, `Ein ${jour}. Es roch ganz neu.`), null],
};
/** Après deux points, une phrase entière garde sa majuscule : rien à changer. */
const memeJour = (texte) => `Am selben Tag: ${texte}`;
const suite = (titre, phrase, avecTitre) => memeJour(avecTitre ? `${titre}. ${phrase}` : phrase);
const jourDe = (jour) => `Ein ${nomDuJour(jour)} im ${moisDe(jour)}`;
const ORDINAIRE = [
  ["Pfotenspuren im Schnee führten einmal um den großen Topf herum.", "Es wurde früh dunkel. Überall brannte Licht.", "Der Brunnen trug eine Mütze aus Schnee, jedenfalls beinahe.", "Wir haben einen Handschuh gefunden. Niemand hat sich gemeldet.", "Das Brot war noch warm. Der Tag war gerettet.", "Man hörte den Schnee vom Dach fallen, in dicken Klumpen."],
  ["Ein Duft nach Butter, und niemand wusste, woher.", "Der Himmel blieb bis zum Abend weiß. Wir haben Karten gespielt.", "Die Stiefel trockneten in einer Reihe vor dem Feuer.", "Ein Rotkehlchen kam herein, sah sich um und flog wieder hinaus.", "Es blieb ein bisschen länger hell. Alle haben es bemerkt.", "Wir haben dreimal dieselbe Geschichte erzählt. Sie ist jedes Mal anders."],
  ["Wir haben die Bank wieder in die Sonne gestellt. Es gab eine Schlange.", "Es hat geregnet, dann nicht, dann doch. Wir haben die Wäsche hängen lassen.", "Ein vergessener Eimer ist draußen ganz von allein voll geworden.", "Im Schlamm waren alle Schritte noch zu sehen.", "Wir haben die Nase hinausgesteckt und sind gleich draußen geblieben.", "Ein Regenguss. Wir standen zu fünft unter demselben Dach."],
  ["Die Wiese hat unter der Woche ihr Grün gewechselt.", "Wir haben draußen gegessen, in den Mänteln.", "Jemand hat gepfiffen. Wir wissen bis heute nicht, wer.", "Überall lagen Blütenblätter, sogar in der Suppe.", "Wir haben den Kuckuck gesucht. Er rief direkt über uns.", "Eine Amsel hat den Gemüsegarten entdeckt. Sie hat Freunde eingeladen."],
  ["Wir haben bei offenen Fenstern geschlafen. Die Luft roch nach Gras.", "Ein Stuhl ist den ganzen Tag der Sonne hinterhergewandert.", "Es gab Maikäfer, und viele Meinungen über Maikäfer.", "Überall roch es nach gemähtem Gras.", "Wir haben vergessen, die Laternen anzuzünden. Der Abend war zu schön.", "Jemand hat an der Mauer geschlafen, dann auf der Schattenseite."],
  ["Um zehn Uhr abends war es noch hell.", "Überall lagen Kirschkerne.", "Wir haben leise geredet, weil draußen schon jemand schlief.", "Jemand hat gesagt, dass es heiß wird. Es wurde heiß.", "Wir haben die Füße ins Wasser gehalten. Weiter ist niemand gegangen.", "Glühwürmchen, fünf oder sechs. Wir haben das Licht gelöscht, um sie zu sehen."],
  ["Am Brunnen war es am kühlsten. Alle hatten dort etwas zu tun.", "Ein Gewitter ist knapp vorbeigezogen. Die Stühle haben wir trotzdem hereingeholt.", "Im Staub auf dem Weg waren die Schritte noch zu sehen.", "Wir haben Tomaten gegessen wie Äpfel.", "Der Mittagsschlaf hat bis zum Abend gedauert. Entschuldigt hat sich niemand.", "Es gab Grillen. Sobald man näher kam, gab es keine mehr."],
  ["Niemand hatte es eilig. Nicht einmal der Esel.", "Wir haben Sternschnuppen gezählt und uns dabei verzählt.", "Die Bank blieb warm bis in die Nacht.", "Wir haben Brombeeren gepflückt. Die Hälfte ist angekommen.", "Der See lag so glatt da, dass man zwei Dörfer sah.", "Eine Wespe wollte alles probieren. Wir haben sie gelassen."],
  ["Das Licht ist ein wenig goldener geworden.", "Wir haben Holz hereingeholt und darüber gelacht, wie früh wir dran sind.", "An der Tür saß eine Spinne. Wir haben die andere Tür genommen.", "Die Schwalben haben sich in einer Reihe aufgestellt. Dann waren sie weg.", "Wir haben Marmelade gekocht. Ein Glas ist nicht fest geworden.", "Morgens hat das Gras die Schuhe nass gemacht."],
  ["Die Blätter fielen schneller, als wir fegen konnten.", "Wir haben die Decken wieder herausgeholt. Sie rochen noch nach dem letzten Winter.", "Die Suppe war wieder da. Niemand hat sich beschwert.", "Wir haben im Laubhaufen einen Igel gefunden. Den Haufen haben wir behalten.", "Ein paar Kastanien sind aus dem Feuer gesprungen. Wir sind auch gesprungen.", "Der Wind hat einen Hut mitgenommen. Wir haben ihn zweimal vorbeifliegen sehen."],
  ["Der Nebel hat die Straße verschluckt und dann wieder hergegeben.", "Wir haben uns an den Laternen erkannt.", "Es hat den ganzen Tag geregnet. Wir haben Körbe repariert.", "Jemand hat im Dunkeln gehustet. Es war der Esel.", "Wir sind noch lange nach dem Essen am Tisch sitzen geblieben.", "Am Baum hing nur noch ein Blatt. Wir haben Wetten darauf abgeschlossen."],
  ["Das Feuer hat von morgens bis abends gebrannt.", "Es wurde über ein Fest geredet, ganz leise.", "Am Brunnenseil hing Raureif.", "Wir haben die Decken gezählt. Es war eine zu viel, und das war genau richtig.", "Um fünf wurde es dunkel. Um sechs haben wir gegessen.", "Ein Stern, ganz tief unten. Es war die Laterne von gegenüber."],
];
return { PREMIER_JOUR, ARRIVE, BATI, HUITIEME, RANGS, COMPLET, ATTAQUE, AN, SAISON, TEMPS, MOMENT, MOMENT_TEXTE, FETES, SAISONS, TEMPS_TEXTE, AUSSI, CAP, SPORT, memeJour, suite, jourDe, ORDINAIRE };
  })();
  M["memoire/langues/arbre/de.mjs"] = (() => {
/* Ce que l'arbre à souvenirs demande à cette langue. Même paquet que fr.mjs. */
const mots = M["memoire/langues/de/mots.mjs"];
const bulles = M["memoire/langues/de/bulles.mjs"];
const souvenirs = M["memoire/langues/de/souvenirs.mjs"];

const de = { code: "de", mots, souvenirs, bulles };
return { de };
  })();
  const api = Object.assign({ M }, M["memoire/langues/arbre/de.mjs"], M["memoire/langues/arbre/en.mjs"]);
  root.TitanVillageSouvenirsLangues = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
