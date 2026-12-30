/* Le bilan du mois en anglais. Mêmes listes, au même rang, que ../../textes-bilan.mjs : le même mois dit la même chose dans toutes les langues.
   {le} « on the 15th », {ce} « the 15th » ; {nom} « running » ; {v} « went running » ; {fois} « thirteen times » ; {seancesde} « thirteen sessions of yoga ». */
import { enChiffres, enLettres, grand, rang } from "./mots.mjs";

/** [le sport, ce qu'on en a fait]. */
const SPORT = {
  course: ["running", "went running"], marche: ["walking", "went walking"], velo: ["cycling", "went cycling"], natation: ["swimming", "went swimming"],
  muscu: ["strength training"], corps: ["bodyweight training"], yoga: ["yoga"], danse: ["dancing", "danced"], grimpe: ["climbing", "went climbing"],
  pilates: ["Pilates"], stretching: ["stretching"], football: ["football"], futsal: ["futsal"], rugby: ["rugby"], basketball: ["basketball"], handball: ["handball"], volleyball: ["volleyball"],
  tennis: ["tennis"], padel: ["padel"], badminton: ["badminton"], squash: ["squash"], table_tennis: ["table tennis"], boxing: ["boxing"], judo: ["judo"], karate: ["karate"],
  alpine_skiing: ["skiing"], cross_country_skiing: ["cross-country skiing"], snowboard: ["snowboarding"], roller: ["inline skating"], skateboarding: ["skateboarding"], ice_skating: ["ice skating"],
  kayak: ["kayaking"], paddle: ["paddleboarding"], rowing: ["rowing"], surfing: ["surfing"], sailing: ["sailing"], golf: ["golf"], petanque: ["pétanque"], archery: ["archery"], triathlon: ["triathlon"],
  equipe: ["team sports"], raquette: ["racket sports"], combat: ["combat sports"], glisse: ["skating and boarding"], bateau: ["water sports"], rameur: ["indoor rowing"], cardio: ["cardio"], cheval: ["horse riding"],
};
const SORTIE = { course: "run", marche: "walk", velo: "bike ride", natation: "swim" };
const seancesDe = (n) => `${enLettres(n)} ${n > 1 ? "sessions" : "session"}`;
export const liste = (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
/** « a little over eight hours », « eight and a half hours ». */
export function duree(minutes) {
  if (minutes < 55) return `${enChiffres(minutes, 0)} minutes`;
  const h = Math.floor((minutes + 5) / 60), reste = minutes - h * 60, heures = (n) => (n === 1 ? "an hour" : `${enLettres(n)} hours`);
  const demi = h === 1 ? "an hour and a half" : h > 100 ? heures(h) : `${enLettres(h)} and a half hours`;
  return reste <= 5 ? heures(h) : reste < 25 ? `a little over ${heures(h)}` : reste < 37 ? demi : reste < 45 ? `a little over ${demi}` : `almost ${heures(h + 1)}`;
}
export const longueur = (famille, d) => (famille !== "natation" ? `${enChiffres(d, d < 20 ? 1 : 0)} km` : d < 5000 ? `${enChiffres(d, 0)} m` : `${enChiffres(d / 1000)} km`);
/** Après « In the village, » : une minuscule, sauf pour un prénom, un mois ou « I ». */
export const petit = (t) => t.replace(/^(?:In|The|We|It|There)\b/, (x) => x.toLowerCase());
export const jour = (j) => { const ce = `the ${rang(Number(j.slice(8)))}`; return { le: `on ${ce}`, Le: `On ${ce}`, ce }; };
export const ceJour = { le: "that same day", Le: "That same day" };
export const mois = (nom) => ({ mois: nom, Mois: nom });
export const compte = (n) => ({ seances: seancesDe(n), fois: n === 1 ? "once" : n === 2 ? "twice" : `${enLettres(n)} times` });
export const sport = (id, n) => ({ nom: SPORT[id][0], v: SPORT[id][1], seancesde: `${seancesDe(n)} of ${SPORT[id][0]}` });
export const une = (id, long, temps) => ({ une: long ? `a ${SORTIE[id]} of ${long}` : temps ? `${temps} of ${id ? SPORT[id][0] : "sport"}` : `a session${id ? ` of ${SPORT[id][0]}` : ""}` });
export const melange = (ids, autres) => ({ liste: liste([...ids.map((x) => SPORT[x][0]), ...(autres ? ["other sports"] : [])]) });
export const plusDe = (n) => ({ plus: `${enLettres(n)} more sessions` });
export const plusLong = (id, long) => ({ plus: `${long} more`, en: SPORT[id][0] });
export const seuil = (famille, x) => ({ quoi: `your first ${x} ${famille === "natation" ? "m" : "km"} ${SORTIE[famille]}` });
export const record = (famille) => ({ quoi: SORTIE[famille] });
export const nouveau = (id, neuf) => ({ nom: id ? SPORT[id][0] : neuf ? "a new sport" : "a sport you already knew" });
export const RANG = { 10: "tenth", 25: "twenty-fifth", 50: "fiftieth", 100: "hundredth", 200: "two hundredth", 300: "three hundredth", 400: "four hundredth", 500: "five hundredth", 750: "seven hundred and fiftieth", 1000: "thousandth" };
export { grand };

/* ---------------------------------------------------------------- le premier paragraphe */
export const SEUL = [
  "In {mois}, you {v} {fois}, and that makes {total} in all.",
  "This month comes to {total} of {nom}, in {seances}.",
  "{Mois} is over. You {v} {fois}, {total} in all.",
  "I’ve added up your {mois} sessions: you {v} {fois}, and it comes to {total}.",
  "Someone asked me what you’d been up to in {mois}. I said you {v} {fois}, and that it came to {total}.",
  "What I’ll remember about {mois} is that you {v} {fois}, for {total} in all.",
  "On the {mois} page, I wrote {total} of {nom}, in {seances}.",
  "Your {mois} fits on one line: you {v} {fois}, and that makes {total}.",
  "When I think back to {mois}, I see your {seances}. End to end, they make {total}.",
];
export const SEUL_NOM = [
  "In {mois}, you did {seancesde}, and that makes {duree} in all.",
  "This month, you spent {duree} on the move, in {seancesde}.",
  "{Mois} is over. You did {seancesde}, {duree} in all.",
  "I’ve added up your {mois} sessions: there were {seancesde}, and it comes to {duree}.",
  "Someone asked me what you’d been up to in {mois}. I said: {seancesde}, {duree} in all.",
  "What I’ll remember about {mois} is your {seancesde}, {duree} in all.",
  "On the {mois} page, I wrote {seancesde}, and {duree} in all.",
  "Your {mois} fits on one line: {seancesde}, {duree} in all.",
  "When I think back to {mois}, I see your {seancesde}. End to end, they make {duree}.",
];
export const SURTOUT = [
  "In {mois}, you did {seances}, mostly {nom}. In all, that makes {duree} of sport.",
  ["This month, you got moving {fois}, mostly {nom}, and you covered {total} that way.", "This month, you got moving {fois}, {duree} in all, and it was mostly {nom}."],
  "{Mois} is over. It was mostly {nom}, and with the rest, that makes {seances}.",
  ["I’ve counted {seances} in {mois}. It was mostly {nom}, with {total}.", "I’ve counted {seances} in {mois}, and {duree} of sport. It was mostly {nom}."],
  "Someone asked me what you’d been up to in {mois}. I said: mostly {nom}, and {seances} in all.",
  ["What I’ll remember about {mois} is your {total} of {nom}, and {seances} in all.", "What I’ll remember about {mois} is mostly the {nom}. With the rest, that makes {seances} and {duree}."],
  "On the {mois} page, I wrote {seances}, {duree} of sport, and mostly {nom}.",
  "Your {mois} was mostly {nom}. With the rest, that makes {seances} and {duree}.",
  "When I think back to {mois}, I mostly see {nom}. That makes {seances} in all, and {duree} of sport.",
];
export const PARTAGE = [
  "In {mois}, you did {seances}: {liste}. In all, that makes {duree} of sport.",
  "This month, you spent {duree} on the move, in {seances}. There was {liste}.",
  "{Mois} is over, and you mixed your sports. There was {liste}, {seances} in all.",
  "I’ve counted {seances} in {mois}, and {duree} of sport. It was a mix of {liste}.",
  "Someone asked me what you’d been up to in {mois}. I said: {liste}, and {seances} in all.",
  "What I’ll remember about {mois} is how easily you go from one sport to another. There was {liste}, and that makes {seances}.",
  "On the {mois} page, I wrote {liste}. That makes {seances}, and {duree} in all.",
  "Your {mois} was shared between {liste}. That makes {seances}, and {duree} in all.",
  "When I think back to {mois}, I see a bit of everything: {liste}. That makes {seances}, and {duree} of sport.",
];
export const SIMPLE = [
  ["In {mois}, you did {seances}, and that makes {duree} of sport in all.", "In {mois}, you did {seances}, and I wrote every one of them down."],
  ["This month, you spent {duree} on the move, in {seances}.", "This month, you did {seances}, and I wrote every one of them down."],
  ["{Mois} is over. You did {seances}, {duree} in all.", "{Mois} is over, and you did {seances}."],
  ["I’ve counted {seances} in {mois}, and {duree} of sport.", "I’ve counted {seances} in {mois}, and I checked twice."],
  ["Someone asked me what you’d been up to in {mois}. I said: {seances}, {duree} in all.", "Someone asked me what you’d been up to in {mois}. I said: {seances}."],
  ["What I’ll remember about {mois} is your {seances}, {duree} in all.", "What I’ll remember about {mois} is your {seances}."],
  ["On the {mois} page, I wrote {seances}, and {duree} of sport.", "On the {mois} page, I wrote {seances}, and I underlined it."],
  ["Your {mois} fits on one line: {seances}, {duree} in all.", "Your {mois} fits on one line: {seances}."],
  ["When I think back to {mois}, I see your {seances}. End to end, they make {duree}.", "When I think back to {mois}, I see your {seances}."],
];
export const UNE = [
  "There was {une} in {mois}. It was {le}, and that evening, I put an extra log on.",
  "{Le} of {mois}, you did {une}. I noted it down straight away, so as to remember it well.",
  "The {mois} page tells of {une}, {le}. I think it’s a lovely page.",
  "I remember your {mois} well: you did {une}, {le}.",
];
export const ECART = ["That’s {plus} than in {avant}.", "That’s {plus} than in {avant}, without making a fuss about it.", "Compared with the month before, that’s {plus}."];
export const ECART_LOIN = ["That’s {plus} {en} than in {avant}.", "You did {plus} {en} than in {avant}, without making a fuss about it.", "That’s {plus} {en} than the month before."];
export const FORT = {
  premiere: ["It was also the month of your very first session, {le}, and I’m glad I’d started writing by then."],
  seuil: ["The big day was {ce}: {quoi}. I put the biggest log on.", "{Le}, there was {quoi}, and we talked about it all through dinner.", "The day I remember best is {ce}, because it was {quoi}."],
  compte: ["{Le}, it was your {rang} session, and we celebrated it round the fire.", "One of them was your {rang} session, {le}. I’d baked a cake, just in case.", "The day I remember best is {ce}, because it was your {rang} session.", "Your {rang} session was {le}, and we raised a glass of apple juice.", "It was also the month of your {rang} session, {le}, and I underlined it twice."],
  retour: ["You started again {le}, and your place by the fire was waiting for you.", "My best memory is {ce}, the day you started again."],
  "nouveau-sport": ["{Le}, you tried {nom} for the first time.", "It was also the month you discovered {nom}, {le}."],
  "sport-retrouve": ["{Le}, you went back to {nom}, and I was happy for you.", "You also went back to {nom}, {le}."],
  "plus-loin": [
    "The best day was {ce}: {valeur}, your longest {quoi} so far.", "{Le}, you did your longest {quoi}, {valeur}, and that evening I kept the soup warm.", "The day I remember best is {ce}, because it was your longest {quoi}: {valeur}.",
    "If I had to keep just one day, it would be {ce}, with {valeur}, your longest {quoi} so far.", "It was also the month of your longest {quoi}: {valeur}, {le}.",
  ],
  "plus-lourd": ["The big day was {ce}: you lifted {valeur}, your heaviest weight so far.", "{Le}, you lifted {valeur}. It’s your heaviest weight, and I told everyone.", "It was also the month of your heaviest weight: {valeur}, {le}."],
  "plus-haut": ["The big day was {ce}, with {valeur} of climbing, your most so far.", "{Le}, you climbed {valeur}, and you’d never climbed that much in one go."],
  sortie: ["Your longest outing this month was {le}, with {valeur} of {nom}.", "{Le}, you had your longest outing this month: {valeur} of {nom}.", "The longest of your outings, {valeur} of {nom}, was {le}."],
  seance: ["Your longest session this month lasted {valeur}, {le}.", "{Le}, you spent {valeur} on it, and it was your longest session this month.", "The longest of your sessions was {le}, and it took {valeur}."],
};
export const DOUX = [
  "{Mois} went by gently.", "I’m writing to you one {mois} evening, and everyone is well.", "We lived through {mois} without rushing.", "The fire burned all month, and there’s always a place for you beside it.",
  "So {mois} is over, and all is well here.", "{Mois} was a slow month, and I’m fond of slow months.", "Nothing was pressing in {mois}, so we took our time.",
];
export const CALME = ["Almost nothing happened in {mois}, and it was restful.", "I have no big news this month, only little bits.", "This {mois} was quiet, and it did us good.", "{Mois} went by without a sound."];

/* ---------------------------------------------------------------- le second paragraphe */
export const OUVRE = ["In the village, ", "Meanwhile, in the village, ", "Here, ", "On our side, "];
export const OUVRE_DOUX = ["And then, ", "Otherwise, ", "And here, "];
export const BATI = {
  tour: ["the watchtower was finished {le}, and from the very top, you can see all the way down the road.", "we made the watchtower bigger, it was finished {le}, and two people can keep watch up there now.", "the watchtower reached its full height {le}, and it’s the first thing you see when you arrive."],
  remparts: ["the first rampart went up {le}. It’s only wooden stakes, but we sleep better behind them.", "the stone rampart was finished {le}, with a gate wide enough for a cart.", "the rampart got two towers and a portcullis {le}, and in the evening, we light braziers right at the top."],
  auberge: ["the inn opened {le}, and in the evening, there are tables, light and noise at last.", "we made the inn bigger, it was finished {le}, and nobody eats standing up any more.", "the inn got its great hall {le}, and the whole village fits inside at once."],
  ecurie: ["the stable was finished {le}, and now the donkey has a roof too.", "the stable got a barn {le}, and a pulley that hauls up the hay for us.", "the stable got a dovecote {le}, and an iron horse that shows where the wind is coming from."],
  renard: ["the fox got a proper den {le}, with a little door among the roots.", "the fox’s den got a round door and a chimney {le}.", "the fox’s den got a wicker turret {le}, with a cushion right at the top."],
  forge: ["the forge was lit again {le}, and you can hear the hammer from early morning.", "the forge got a tall chimney {le}, and the smoke goes over our heads at last.", "the forge got a big round furnace {le}, and at night, you can see its glow from the well."],
  infirmerie: ["the infirmary opened {le}, under the old arch, and it smells of mint all the way to the lake.", "the infirmary got proper walls and a bell {le}, and herbs are drying under the gallery.", "the infirmary got a greenhouse {le}, and a big tub for the baths."],
  marche: ["the market opened {le}, with two stalls under striped canvas that you can see from far away.", "the market got a wooden hall {le}, and people go there even when it rains.", "the market got a fountain and garlands {le}, and people stop by even when they’re not buying anything."],
  four: ["Lison got her oven {le}, and in the morning, the whole square smells of warm bread."], moulin: ["the mill started turning {le}, and now we have our own flour."], scene: ["a stage went up in the square {le}, and almost every evening, someone climbs onto it."],
};
export const COMPLET = "we laid the last stone {le}. The whole village is rebuilt, and I walked round it twice to believe it.";
export const ARRIVE = {
  joren: "Joren arrived {le} with his two buckets, and ever since, the water and the news have come together.", marthe: "Marthe arrived {le} with her pockets full of seeds, and the vegetable garden began the next day.", lison: "Lison arrived {le}, and since there was no oven, she baked her first loaf on my fire.",
  tomaz: "Tomaz arrived {le}, a beam on his shoulder, and got to work before telling us his name.", ruben: "Ruben arrived {le} with his daughter Nine, who is seven and asks a lot of questions.", thais: "Thaïs arrived {le} with her anvil, and now we have someone for the nails.",
  odile: "Odile arrived {le} with her bag of letters. She was only passing through, and she’s still here.", solene: "Solène arrived {le}, and ever since, bunches of herbs have been drying all over the place.", cyprien: "Cyprien arrived {le} with his rolls of cloth, and the village took on some colour.",
  sacha: "Sacha joined us {le}, and ever since, someone remembers to light all the lanterns.", basile: "Basile arrived {le} with his big pot, and he always puts out one chair more than we need.", gil: "Gil arrived {le} by the lake, in his boat. He says little, but we’re already very fond of him.",
  maia: "Maïa arrived {le} with her lute, and in the evening, we stay longer round the fire.", anselme: "Anselme arrived {le} with a big notebook, and he writes down everything we tell him.",
};
export const ENSEMBLE = ["{noms} put down their things here, and we had to make the table longer.", "we welcomed {noms}, and ever since, there’s always someone by the fire.", "{noms} live with us now, and in the evening, we squeeze up a bit on the bench.", "we made room for {noms}, and there are many more stories at dinner."];
export const FETE = {
  lanternes: ["we had the night of lanterns {le}, and I hung up one more for the road.", "we celebrated the night of lanterns {le}, and it was as bright as day.", "the night of lanterns came round again {le}, and we let them burn until morning."],
  crepes: ["we had the pancake contest {le}, and mine landed back in the pan, which was the idea.", "we held the pancake contest again {le}, and there’s still one on a roof.", "the pancake contest came round again {le}, and this time, we ate more than we tossed."],
  semis: ["we all sowed together {le}, one seed each, and we’re waiting to see what comes up.", "we sowed {le}, and I put my seed in the same spot as last year.", "we sowed {le}, and there was hardly any room left in the vegetable garden."],
  peinture: ["we repainted the shutters {le}, and I still have paint on my elbow.", "the shutters were repainted {le}, and they’ve changed colour yet again.", "we repainted the shutters {le}, and this year, we finished before dark."],
  courte: ["we spent the shortest night outdoors {le}, round the fire, and daylight came quickly.", "we waited for daybreak together {le}, by the lake.", "the shortest night came round again {le}, and I made it to the end, this time."],
  table: ["we all had dinner at the same table {le}, and it stretched right across the square.", "the big table came back {le}, and I washed plates until midnight, in good company.", "we put out the big table again {le}, and we stayed sitting long after dessert."],
  pommes: ["we pressed the apples {le}, and we have juice for the winter.", "we had the apple festival {le}, and the square smelled of sugar for two days.", "the apple festival came round again {le}, and we stewed everything that was left."],
  courges: ["we carved pumpkins {le}, and in the evening, they lit up the whole path.", "we carved pumpkins {le}, and this time, they were all smiling.", "the pumpkins came back {le}, and I was told the most serious one looked like me."],
  soupe: ["we made the long soup {le}, where everyone puts in a vegetable, and I did the stirring.", "we made the long soup {le}, and I kept a bowl of it, in case someone came by.", "the long soup came round again {le}, and it lasted three days."],
};
export const TIENT = ["a wave of monsters came out of the fog {le}. We waited in the shelter, and nothing broke.", "the monsters came {le}. We huddled in the shelter, and when we came out, everything was in its place.", "a wave of monsters went by {le}, and in the shelter, we sang very softly until it had gone."];
export const CASSE = ["a wave of monsters came out of the fog {le}. We were all in the shelter, and only planks were broken.", "the monsters came {le}. They did some damage, and we all set about mending it.", "a wave of monsters went by {le}, and the next day, we got out the hammers."];
export const GRANDE = ["the big monster came {le}, after all the others. In the shelter, we counted ourselves three times, and we were all there.", "the big monster arrived {le}, the last of the wave. In the shelter, we had one blanket between two, and nobody complained.", "the big monster went by {le}, and when we opened the shelter again, the sun was rising."];
export const DETAILS = [
  ["Joren tried to break the ice in the well with a bucket, and it was the bucket that gave way.", "it snowed for two days, and in the morning, we followed the tracks to see who was already up.", "Marthe draws her next vegetable garden in the snow, and she starts again every time more falls.", "the evenings are long, so we tell each other stories until the last log.", "I got out the big blanket, and everyone felt cold right next to me.", "it gets dark early, and I light the fire before anyone asks."],
  ["Lison made a loaf that was far too salty, and we ate it all the same, with plenty of water.", "there was one day so mild that everyone went out without a coat.", "I found a key in the ashes. We tried every lock in the village, and it doesn’t open anything.", "a blackbird got its seasons mixed up, and I leave it crumbs while it waits for spring.", "Joren fell asleep in the middle of his own story, and we’ll never know how it ends.", "the days are getting a little longer, and we all noticed it on the same evening."],
  ["Joren lost a boot in the mud, and he came home hopping on the other foot.", "it rained a lot, and the grass went very green all at once.", "Marthe went out at the first break in the clouds, and we didn’t see her again until dark, muddy right up to her hat.", "we spent our first evening outdoors without gloves, and nobody wanted to go in.", "a swallow inspected all our roofs, one after another, and chose the most crooked.", "I shook out all the winter blankets, and they smell of grass again."],
  ["it hailed on a Tuesday, and the next day, we had lunch outside and complained about the sun.", "grass is growing between the stones of the square, and I’m letting it.", "Marthe spent an afternoon reasoning with a slug, and the slug ate the lettuce all the same.", "I let the fire go out for a whole afternoon, because it was warm enough without it.", "Lison put her bread outside to cool, and when she came back, only half of it was left.", "the birds start before daylight, and we get up a little earlier because of them."],
  ["Joren is learning to whistle, and the whole village hopes he learns quickly.", "there are flowers everywhere, even in an old bucket with a hole in it that nobody had the heart to empty.", "the cat eats outside with me, and most of the time, it eats off my plate.", "we ate outdoors almost every evening, and the fire was only there to see by.", "Marthe thinks everything is growing too well, and it worries her.", "the nights are mild, and sometimes we fall asleep under the trees."],
  ["Joren wanted to show that he could carry three buckets, and he watered the whole square.", "the days never end, and I go to bed while it’s still light.", "Marthe counts her strawberries at night, then in the morning, and lately she’s been giving me funny looks.", "we spent an evening with our feet in the lake, hardly saying a word.", "Lison bakes at night, because of the heat, and the whole village dreams of brioche.", "I keep a tiny fire going in the evening, just for the sound."],
  ["I made soup in spite of the heat. Everyone complained, and everyone had seconds.", "a big storm filled all the buckets, and the air smelled good for two days.", "Joren sat down in a bucket to cool off, and it took us a while to get him out.", "one night, I didn’t light the fire, and we watched the stars.", "at noon, there’s only one patch of shade in the square, and we queue for it politely.", "Marthe waters before sunrise, and she whispers so as not to wake anyone."],
  ["Marthe has too many courgettes. I found two by my fire one morning, and four the next.", "there was a whole day when nobody did anything, and it was very nice.", "Lison puts rosemary in her bread, and I hope she goes on doing it.", "we saw shooting stars behind the mountain, and everyone kept their wish to themselves.", "the cat slept in the laundry basket for three days, and we put off the washing.", "I’ve started bringing in wood for the winter, and everyone made fun of me while eating peaches."],
  ["Joren pulled a frog up from the well, and it refused to leave the bucket.", "the fog stays until ten o’clock, then the lake appears all at once.", "Marthe picked a pumpkin so big that we rolled it to the square, and it nearly ended up in my fire.", "we lit the big evening fire again, and we all moved closer without a word.", "I spent a whole morning looking for my scarf, and it was round my neck.", "the trees have turned yellow down by the lake, and we go and look at them in the evening."],
  ["I swept every leaf off the square, and the wind waited until I’d finished to put them back.", "the whole valley is red and yellow, and we walk more slowly to enjoy it.", "Lison made a tart so wide it wouldn’t go through the door, so we ate it outside.", "we light the lanterns before dinner now, and you can see them from the lake.", "Joren announces that it’s going to rain, and he generally does it in the rain.", "we’ve gathered chestnuts for the whole winter, and we burn our fingers every evening."],
  ["Joren lost his voice for three days, and we had to guess the news from his gestures.", "the mist hid the road almost every morning, and we got used to listening for footsteps.", "Marthe covered her vegetables with old sheets, and she wishes them good night.", "it rained for a long time, and we all huddled on the same side of the fire.", "we burned a wobbly chair, and everyone who had ever fallen off it came to see it go.", "evening comes quickly, and the soup is ready earlier."],
  ["Lison has hidden some biscuits for the holidays, and everyone knows where, except her.", "frost turned the square white for a whole week, and in the morning, we hardly dared to walk on it.", "it gets dark at five, and at five past five, someone asks what’s for dinner.", "I kept the fire going one whole night, because I wasn’t sleepy and it was warm.", "Joren tied a ribbon round his oldest bucket, and he asks everyone what they think.", "we got out the old bowls again, and there were just enough for everyone."],
];
export const APRES = [
  ["In February, it will still be cold, but I have wood for everyone.", "In February, the days will already be a little longer.", "February is short, and we’ll spend it in the warm."], ["In March, we’ll put our noses outside again.", "In March, the swallows will come back, and it’ll be noisier in the mornings.", "In March, there will be mud and sunshine, often on the same day."],
  ["In April, we’ll bring out the big table.", "In April, everything will shoot up at once, as it does every year.", "In April, we’ll have dinner outdoors, with our coats on."], ["In May, there will be flowers right down to the lake.", "In May, we’ll leave the doors open.", "In May, I’ll move the bench into the shade."],
  ["In June, there will be cherries, and I know on which tree.", "In June, the evenings will be long, and we’ll make the most of them.", "In June, we’ll go and watch the sun set over the lake."], ["In July, we’ll be looking for shade, and I know where it hides.", "In July, we’ll go for a dip in the evening.", "In July, I’ll make cold soup."],
  ["In August, we’ll live outdoors from morning till night.", "In August, there will be tomatoes for everyone.", "In August, I’ll sit down a little more often."], ["In September, I’ll bring in the wood, without rushing.", "In September, there will be walnuts and apples.", "In September, the light on the lake will be softer."],
  ["In October, the trees will be red, and I’ve already chosen mine.", "In October, we’ll put the big pot back on the fire.", "In October, the evenings will be longer, and there are still stories to tell."], ["In November, it will be grey, and I’ll build a bigger fire.", "In November, we won’t always see the road, but it will be there.", "In November, we’ll mend everything that’s lying about, nice and warm."],
  ["In December, there will be a crowd round the fire, and I’ve made room.", "In December, I’ll bring out the good honey.", "In December, we’ll light the lanterns earlier."], ["In January, a new year will begin, and the fire will be the same.", "In January, I won’t change a thing, because all is well.", "In January, it will be cold, and we’ll tell each other about the year."],
];
