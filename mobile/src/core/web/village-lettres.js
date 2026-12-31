/* TITAN · Le village : les lettres, le bilan du mois, l'album, le registre et le temps d'un chantier, en français. PRODUIT par tools/build-village.mjs depuis tools/grand-jeu/ : ne pas modifier ici.
   Pur : ni page, ni réseau, ni horloge, ni hasard. Sert au site et à l'application (copie dans mobile/src/core/web/). */
(function (root) {
  "use strict";
  const M = root.TitanVillageSouvenirs.M;
  M["memoire/textes-bilan.mjs"] = (() => {
/* Ce qu'Isaure écrit à la fin du mois : une vraie lettre, en deux petits paragraphes. D'abord ce que la personne a fait, puis ce qui a changé au village.
   Des phrases entières et liées, claires pour quelqu'un qui n'a rien suivi. Une seule touche d'humour : la petite chose du mois (DETAILS).
   Isaure est sobre et tendre : jamais « bravo », jamais « ! », jamais un conseil. Une baisse, une absence : elle n'en parle pas.
   Chaque liste se lit dans l'ordre et recommence quand elle est finie. Un texte s'écrit "…" ou ["…", "habitant", …] quand quelqu'un doit être là.
   Les textes du village commencent par une minuscule : bilan.mjs pose le début (« Au village, … ») ou la majuscule. */

/* ---------------------------------------------------------------- les sports */
/** [article, nom, ce qu'on en a fait, comment]. L'article donne « de la course », « du vélo », « de l'escalade », « des sports d'équipe ». */
const SPORT = {
  course: ["la", "course", "couru", "en courant"], marche: ["la", "marche", "marché", "en marchant"], velo: ["le", "vélo", "roulé", "à vélo"], natation: ["la", "natation", "nagé", "à la nage"],
  muscu: ["la", "musculation"], corps: ["le", "renforcement"], yoga: ["le", "yoga"], danse: ["la", "danse", "dansé"], grimpe: ["l’", "escalade", "grimpé"],
  pilates: ["le", "pilates"], stretching: ["les", "étirements"], football: ["le", "football"], futsal: ["le", "futsal"], rugby: ["le", "rugby"], basketball: ["le", "basket"], handball: ["le", "handball"], volleyball: ["le", "volley"],
  tennis: ["le", "tennis"], padel: ["le", "padel"], badminton: ["le", "badminton"], squash: ["le", "squash"], table_tennis: ["le", "tennis de table"], boxing: ["la", "boxe"], judo: ["le", "judo"], karate: ["le", "karaté"],
  alpine_skiing: ["le", "ski"], cross_country_skiing: ["le", "ski de fond"], snowboard: ["le", "snowboard"], roller: ["le", "roller"], skateboarding: ["le", "skate"], ice_skating: ["le", "patinage"],
  kayak: ["le", "kayak"], paddle: ["le", "paddle"], rowing: ["l’", "aviron"], surfing: ["le", "surf"], sailing: ["la", "voile"], golf: ["le", "golf"], petanque: ["la", "pétanque"], archery: ["le", "tir à l’arc"], triathlon: ["le", "triathlon"],
};
/** Quand le sport n'a pas son nom ici : son genre, ou rien. */
const GENRE = { equipe: ["les", "sports d’équipe"], raquette: ["les", "sports de raquette"], combat: ["les", "sports de combat"], glisse: ["la", "glisse"], bateau: ["les", "sports d’eau"], rameur: ["le", "rameur"], cardio: ["le", "cardio"], cheval: ["l’", "équitation"] };
const PLUS_LONGUE = { course: "course", marche: "marche", velo: "sortie à vélo", natation: "nage" };

/* ---------------------------------------------------------------- le premier paragraphe */
/* {seances} « treize séances » ; {fois} « treize fois » ; {duree} « un peu plus de huit heures » ; {total} « 62 km » ; {en} « en courant » ; {du} « de la course » ; {demois} « d’avril ».
   Un texte dont une valeur manque ne sort pas. */
/* Les cinq listes vont ensemble : au même rang, le même début. Le rang suit les mois, donc deux bilans de suite ne commencent jamais pareil, quel que soit le sport.
   Un texte double [avec, sans] : le second sort quand une valeur du premier manque. */
/** Un seul sport dans le mois, et un verbe pour le dire. */
const SEUL = [
  "En {mois}, tu as {v} {fois}, et ça fait {total} en tout.",
  "Tu as {v} {total} ce mois-ci, en {seances}.",
  "{Mois} est fini. Tu as {v} {fois}, pour {total} en tout.",
  "J’ai additionné tes séances {demois} : tu as {v} {fois}, et ça donne {total}.",
  "On m’a demandé ce que tu avais fait en {mois}. J’ai répondu que tu avais {v} {fois}, et que ça faisait {total}.",
  "Ce que je retiens {demois}, c’est que tu as {v} {fois}, pour {total} en tout.",
  "À la page {demois}, j’ai écrit que tu avais {v} {total}, en {seances}.",
  "Ton mois {demois} tient en une ligne : tu as {v} {fois}, et ça fait {total}.",
  "Quand je repense à {mois}, je revois tes {seances}. Mises bout à bout, elles font {total}.",
];
/** Un seul sport, sans verbe : la musculation, le yoga, le tennis. */
const SEUL_NOM = [
  "En {mois}, tu as fait {seancesde}, et ça fait {duree} en tout.",
  "Tu as passé {duree} à bouger ce mois-ci, en {seancesde}.",
  "{Mois} est fini. Tu as fait {seancesde}, pour {duree} en tout.",
  "J’ai additionné tes séances {demois} : il y a eu {seancesde}, et ça donne {duree}.",
  "On m’a demandé ce que tu avais fait en {mois}. J’ai répondu : {seancesde}, {duree} en tout.",
  "Ce que je retiens {demois}, c’est tes {seancesde}, {duree} en tout.",
  "À la page {demois}, j’ai écrit {seancesde}, et {duree} en tout.",
  "Ton mois {demois} tient en une ligne : {seancesde}, {duree} en tout.",
  "Quand je repense à {mois}, je revois tes {seancesde}. Mises bout à bout, elles font {duree}.",
];
/** Un sport qui revient plus que les autres. */
const SURTOUT = [
  "En {mois}, tu as fait {seances}, surtout {du}. En tout, ça fait {duree} de sport.",
  ["Tu as bougé {fois} ce mois-ci, le plus souvent {en}, et tu as fait {total} comme ça.", "Tu as bougé {fois} ce mois-ci, {duree} en tout, et tu as surtout fait {du}."],
  "{Mois} est fini. Il y a eu surtout {du}, et en comptant le reste, ça fait {seances}.",
  ["J’ai compté {seances} en {mois}. Il y a eu surtout {du}, avec {total}.", "J’ai compté {seances} en {mois}, et {duree} de sport. Il y a eu surtout {du}."],
  "On m’a demandé ce que tu avais fait en {mois}. J’ai répondu : surtout {du}, et {seances} en tout.",
  ["Ce que je retiens {demois}, c’est tes {total} {en}, et {seances} en tout.", "Ce que je retiens {demois}, c’est surtout {du}. En comptant le reste, ça fait {seances} et {duree}."],
  "À la page {demois}, j’ai écrit {seances}, {duree} de sport, et surtout {du}.",
  "Ton mois {demois}, c’était surtout {du}. Avec le reste, ça fait {seances} et {duree}.",
  "Quand je repense à {mois}, je vois surtout {du}. Ça fait {seances} en tout, et {duree} de sport.",
];
/** Plusieurs sports, à peu près autant. {liste} « du vélo et de la course » ; {entre} « le vélo et la course ». */
const PARTAGE = [
  "En {mois}, tu as fait {seances} : {liste}. En tout, ça fait {duree} de sport.",
  "Tu as passé {duree} à bouger ce mois-ci, en {seances}. Il y a eu {liste}.",
  "{Mois} est fini, et tu as mélangé les sports. Il y a eu {liste}, {seances} en tout.",
  "J’ai compté {seances} en {mois}, et {duree} de sport. Tu as fait {liste}.",
  "On m’a demandé ce que tu avais fait en {mois}. J’ai répondu : {liste}, et {seances} en tout.",
  "Ce que je retiens {demois}, c’est que tu passes facilement d’un sport à l’autre. Il y a eu {liste}, et ça fait {seances}.",
  "À la page {demois}, j’ai écrit {liste}. Ça fait {seances}, et {duree} en tout.",
  "Ton mois {demois} s’est partagé entre {entre}. Ça fait {seances}, et {duree} en tout.",
  "Quand je repense à {mois}, je vois un peu de tout : {liste}. Ça fait {seances}, et {duree} de sport.",
];
/** Quand on ne sait pas nommer le sport, ou qu'il manque une mesure. */
const SIMPLE = [
  ["En {mois}, tu as fait {seances}, et ça fait {duree} de sport en tout.", "En {mois}, tu as fait {seances}, et je les ai toutes notées."],
  ["Tu as passé {duree} à bouger ce mois-ci, en {seances}.", "Tu as fait {seances} ce mois-ci, et je les ai toutes notées."],
  ["{Mois} est fini. Tu as fait {seances}, {duree} en tout.", "{Mois} est fini, et tu as fait {seances}."],
  ["J’ai compté {seances} en {mois}, et {duree} de sport.", "J’ai compté {seances} en {mois}, et j’ai vérifié deux fois."],
  ["On m’a demandé ce que tu avais fait en {mois}. J’ai répondu : {seances}, {duree} en tout.", "On m’a demandé ce que tu avais fait en {mois}. J’ai répondu : {seances}."],
  ["Ce que je retiens {demois}, c’est tes {seances}, {duree} en tout.", "Ce que je retiens {demois}, c’est tes {seances}."],
  ["À la page {demois}, j’ai écrit {seances}, et {duree} de sport.", "À la page {demois}, j’ai écrit {seances}, et j’ai souligné."],
  ["Ton mois {demois} tient en une ligne : {seances}, {duree} en tout.", "Ton mois {demois} tient en une ligne : {seances}."],
  ["Quand je repense à {mois}, je revois tes {seances}. Mises bout à bout, elles font {duree}.", "Quand je repense à {mois}, je revois tes {seances}."],
];
/** Une seule séance. {une} « une marche de 8 km », « une séance de yoga ». Ni « seulement », ni « quand même ». */
const UNE = [
  "Il y a eu {une} en {mois}. C’était {le}, et ce soir-là, j’ai mis une bûche de plus.",
  "{Le} {mois}, tu as fait {une}. Je l’ai noté tout de suite, pour bien m’en souvenir.",
  "La page {demois} raconte {une}, {le}. Je la trouve belle, cette page.",
  "Je me souviens bien de ton mois {demois} : tu as fait {une}, {le}.",
];
/** Un écart avec le mois d'avant : seulement une hausse nette, et jamais deux mois de suite. {plus} « 14 km », « quatre séances » ; {En} « À vélo ». */
const ECART = ["C’est {plus} de plus qu’en {avant}.", "Ça fait {plus} de plus qu’en {avant}, l’air de rien.", "Par rapport au mois d’avant, ça fait {plus} de plus."];
const ECART_LOIN = ["{En}, ça fait {plus} de plus qu’en {avant}.", "Tu as fait {plus} de plus qu’en {avant} {en}, l’air de rien.", "{En}, c’est {plus} de plus que le mois d’avant."];
/** Le moment fort. {le} « le 15 ». */
const FORT = {
  premiere: ["C’est aussi le mois de ta toute première séance, {le}, et je suis contente d’avoir commencé à écrire à ce moment-là."],
  seuil: ["Le grand jour, c’était {le}, avec {quoi}. J’ai mis la plus grosse bûche.", "{Le}, il y a eu {quoi}, et on en a parlé pendant tout le repas.", "Je retiens surtout {le}, parce que c’était {quoi}."],
  compte: ["{Le}, c’était ta {rang} séance, et on l’a fêtée autour du feu.", "Dans le lot, il y a ta {rang} séance, {le}. J’avais préparé un gâteau, au cas où.", "Je retiens surtout {le}, parce que c’était ta {rang} séance.", "Ta {rang} séance, c’était {le}, et on a trinqué avec du jus de pomme.", "C’est aussi le mois de ta {rang} séance, {le}, et je l’ai soulignée deux fois."],
  retour: ["Tu as repris {le}, et ta place près du feu t’attendait.", "Mon meilleur souvenir, c’est {le}, le jour où tu as repris."],
  "nouveau-sport": ["{Le}, tu as essayé {nom} pour la première fois.", "C’est aussi le mois où tu as découvert {nom}, {le}."],
  "sport-retrouve": ["{Le}, tu as retrouvé {nom}, et ça m’a fait plaisir pour toi.", "Tu as aussi retrouvé {nom}, {le}."],
  "plus-loin": [
    "Le plus beau jour, c’était {le} : {valeur}, ta plus longue {quoi} jusqu’ici.", "{Le}, tu as fait ta plus longue {quoi}, {valeur}, et ce soir-là j’ai gardé la soupe au chaud.", "Je retiens surtout {le}, parce que c’était ta plus longue {quoi} : {valeur}.",
    "Si je devais garder un seul jour, ce serait {le}, avec {valeur}, ta plus longue {quoi} jusqu’ici.", "C’est aussi le mois de ta plus longue {quoi} : {valeur}, {le}."
  ],
  "plus-lourd": ["Le grand jour, c’était {le} : tu as soulevé {valeur}, ta plus grosse charge jusqu’ici.", "{Le}, tu as soulevé {valeur}. C’est ta plus grosse charge, et je l’ai dit à tout le monde.", "C’est aussi le mois de ta plus grosse charge : {valeur}, {le}."],
  "plus-haut": ["Le grand jour, c’était {le}, avec {valeur} de montée, ta plus grande jusqu’ici.", "{Le}, tu as monté {valeur}, et tu n’avais jamais grimpé autant en une fois."],
  /* Pas de grand jour : la plus longue sortie du mois, ou la plus longue séance. */
  sortie: ["Ta plus longue sortie du mois, c’était {le}, avec {valeur} {en}.", "{Le}, tu as fait {valeur} {en}, et c’était ta plus longue sortie du mois.", "La plus longue de tes sorties, {valeur} {en}, c’était {le}."],
  seance: ["Ta plus longue séance du mois a duré {valeur}, {le}.", "{Le}, tu y as passé {valeur}, et c’était ta plus longue séance du mois.", "La plus longue de tes séances, c’était {le}, avec {valeur}."],
};
const SEUIL = { course: "ton premier {x} km", marche: "ta première marche de {x} km", velo: "ta première sortie de {x} km à vélo", natation: "tes premiers {x} m à la nage" };
const RANG = { 10: "dixième", 25: "vingt-cinquième", 50: "cinquantième", 100: "centième", 200: "deux centième", 300: "trois centième", 400: "quatre centième", 500: "cinq centième", 750: "sept cent cinquantième", 1000: "millième" };
/** Un mois sans séance. Isaure ne compte rien et ne relève rien : elle raconte. Le second lot ne sort que si le village n'a pas bougé non plus. */
const DOUX = [
  "{Mois} a passé doucement.", "Je t’écris un soir {demois}, et tout le monde va bien.", "On a vécu {mois} sans se presser.", "Le feu a brûlé tout le mois, et il y a toujours ta place à côté.",
  "Voilà {mois} fini, et tout va bien ici.", "{Mois} a été un mois lent, et j’aime bien les mois lents.", "Rien ne pressait en {mois}, alors on a pris le temps.",
];
const CALME = ["Il ne s’est presque rien passé en {mois}, et c’était reposant.", "Je n’ai pas de grande nouvelle ce mois-ci, seulement des petites.", "Le mois {demois} a été calme, et ça nous a fait du bien.", "{Mois} est passé sans faire de bruit."];

/* ---------------------------------------------------------------- le second paragraphe */
const OUVRE = ["Au village, ", "Pendant ce temps, au village, ", "Ici, ", "De notre côté, "];
/** Après un premier paragraphe qui parlait déjà du village. */
const OUVRE_DOUX = ["Et puis, ", "Sinon, ", "Et ici, "];
/** Un bâtiment fini, niveau par niveau. */
const BATI = {
  tour: ["la tour de guet est finie depuis {le}, et tout en haut, on voit la route jusqu’au bout.", "on a agrandi la tour de guet, c’est fini depuis {le}, et on peut y veiller à deux.", "la tour de guet a sa taille définitive depuis {le}, et c’est elle qu’on voit en premier en arrivant."],
  remparts: ["le premier rempart est debout depuis {le}. Ce ne sont que des pieux, mais on dort mieux derrière.", "le rempart est en pierre depuis {le}, avec une porte assez large pour une charrette.", "le rempart a deux tours et une herse depuis {le}, et le soir, on allume des braises tout en haut."],
  auberge: ["l’auberge a ouvert {le}, et le soir, il y a enfin des tables, de la lumière et du bruit.", "on a agrandi l’auberge, c’est fini depuis {le}, et plus personne ne mange debout.", "l’auberge a sa grande salle depuis {le}, et tout le village y tient en même temps."],
  ecurie: ["l’écurie est finie depuis {le}, et l’âne a un toit, lui aussi.", "l’écurie a une grange depuis {le}, et une poulie qui monte le foin à notre place.", "l’écurie a un pigeonnier depuis {le}, et un cheval de fer qui montre d’où vient le vent."],
  renard: ["le renard a une vraie tanière depuis {le}, avec une petite porte entre les racines.", "la tanière du renard a une porte ronde et une cheminée depuis {le}.", "la tanière du renard a une tourelle en osier depuis {le}, avec un coussin tout en haut."],
  forge: ["la forge est rallumée depuis {le}, et on entend le marteau dès le matin.", "la forge a une haute cheminée depuis {le}, et la fumée passe enfin au-dessus de nos têtes.", "la forge a un grand fourneau rond depuis {le}, et la nuit, on voit sa lumière depuis le puits."],
  infirmerie: ["l’infirmerie a ouvert {le}, sous la vieille arche, et ça sent la menthe jusqu’au lac.", "l’infirmerie a de vrais murs et une cloche depuis {le}, et des herbes sèchent sous la galerie.", "l’infirmerie a une serre depuis {le}, et une grande cuve pour les bains."],
  marche: ["le marché a ouvert {le}, avec deux étals sous des toiles rayées qu’on voit de loin.", "le marché a une halle en bois depuis {le}, et on y va même quand il pleut.", "le marché a une fontaine et des guirlandes depuis {le}, et on s’y arrête même sans rien acheter."],
  four: ["Lison a son four depuis {le}, et le matin, toute la place sent le pain chaud."], moulin: ["le moulin tourne depuis {le}, et on a maintenant notre propre farine."], scene: ["il y a une scène sur la place depuis {le}, et presque chaque soir, quelqu’un monte dessus."],
};
const COMPLET = "on a posé la dernière pierre {le}. Tout le village est rebâti, et j’en ai fait le tour deux fois pour y croire.";
const ARRIVE = {
  joren: "Joren est arrivé {le} avec ses deux seaux, et depuis, l’eau et les nouvelles viennent ensemble.", marthe: "Marthe est arrivée {le} avec des graines plein les poches, et le potager a commencé le lendemain.", lison: "Lison est arrivée {le}, et comme il n’y avait pas de four, elle a cuit son premier pain sur mon feu.",
  tomaz: "Tomaz est arrivé {le}, une poutre sur l’épaule, et il s’est mis au travail avant de dire son nom.", ruben: "Ruben est arrivé {le} avec sa fille Nine, qui a sept ans et qui pose beaucoup de questions.", thais: "Thaïs est arrivée {le} avec son enclume, et maintenant, on a quelqu’un pour les clous.",
  odile: "Odile est arrivée {le} avec son sac de lettres. Elle ne faisait que passer, et elle est encore là.", solene: "Solène est arrivée {le}, et depuis, des bouquets d’herbes sèchent un peu partout.", cyprien: "Cyprien est arrivé {le} avec ses rouleaux de tissu, et le village a pris des couleurs.",
  sacha: "Sacha nous a rejoints {le}, et depuis, quelqu’un pense à allumer toutes les lanternes.", basile: "Basile est arrivé {le} avec sa grande marmite, et il met toujours une chaise de plus que le compte.", gil: "Gil est arrivé {le} par le lac, dans sa barque. Il parle peu, mais on l’aime déjà beaucoup.",
  maia: "Maïa est arrivée {le} avec son luth, et le soir, on reste plus longtemps autour du feu.", anselme: "Anselme est arrivé {le} avec un grand cahier, et il y écrit tout ce qu’on lui raconte.",
};
/** Plusieurs arrivées dans le mois. {noms} « Marthe, Lison et Tomaz ». */
const ENSEMBLE = ["{noms} ont posé leurs affaires ici, et il a fallu rallonger la table.", "on a accueilli {noms}, et depuis, il y a toujours quelqu’un près du feu.", "{noms} vivent maintenant avec nous, et le soir, on se serre un peu sur le banc.", "on a fait de la place pour {noms}, et il y a beaucoup plus d’histoires au dîner."];
const FETE = {
  lanternes: ["il y a eu la nuit des lanternes, {le}, et j’en ai accroché une de plus pour la route.", "on a fêté la nuit des lanternes {le}, et on y voyait comme en plein jour.", "la nuit des lanternes est revenue {le}, et on les a laissées brûler jusqu’au matin."],
  crepes: ["il y a eu le concours de crêpes {le}, et la mienne est retombée dans la poêle, ce qui était le but.", "on a refait le concours de crêpes {le}, et il en reste une sur un toit.", "le concours de crêpes est revenu {le}, et cette fois, on en a mangé plus qu’on n’en a lancé."],
  semis: ["on a semé tous ensemble {le}, une graine chacun, et on attend de voir ce qui sort.", "on a semé {le}, et j’ai mis ma graine au même endroit que l’an dernier.", "on a semé {le}, et il ne restait presque plus de place dans le potager."],
  peinture: ["on a repeint les volets {le}, et j’ai encore de la peinture au coude.", "les volets ont été repeints {le}, et ils ont encore changé de couleur.", "on a repeint les volets {le}, et cette année, on a fini avant la nuit."],
  courte: ["on a passé la nuit la plus courte dehors, {le}, autour du feu, et le jour est arrivé vite.", "on a attendu le lever du jour ensemble, {le}, au bord du lac.", "la nuit la plus courte est revenue {le}, et j’ai tenu jusqu’au bout, cette fois."],
  table: ["on a dîné tous à la même table {le}, et elle traversait la place entière.", "la grande table est revenue {le}, et j’ai lavé des assiettes jusqu’à minuit, en bonne compagnie.", "on a remis la grande table {le}, et on est restés assis longtemps après le dessert."],
  pommes: ["on a pressé les pommes {le}, et on a du jus pour l’hiver.", "il y a eu la fête des pommes {le}, et la place a senti le sucre pendant deux jours.", "la fête des pommes est revenue {le}, et on a fait des compotes avec tout ce qui restait."],
  courges: ["on a creusé des courges {le}, et le soir, elles éclairaient tout le chemin.", "on a creusé des courges {le}, et cette fois, elles souriaient toutes.", "les courges sont revenues {le}, et on m’a dit que la plus sérieuse me ressemblait."],
  soupe: ["on a fait la longue soupe {le}, où chacun met un légume, et c’est moi qui remuais.", "on a fait la longue soupe {le}, et j’en ai gardé un bol, au cas où quelqu’un passerait.", "la longue soupe est revenue {le}, et elle a duré trois jours."],
};
/** Une vague de monstres : seulement les marquantes. Tout le monde est au refuge. */
const TIENT = ["une vague de monstres est sortie du brouillard {le}. On a attendu au refuge, et rien n’a cassé.", "les monstres sont venus {le}. On s’est serrés au refuge, et en ressortant, tout était à sa place.", "une vague de monstres est passée {le}, et au refuge, on a chanté tout bas jusqu’à son départ."];
const CASSE = ["une vague de monstres est sortie du brouillard {le}. On était tous au refuge, et il n’y a eu que des planches cassées.", "les monstres sont venus {le}. Ils ont fait de la casse, et on s’est tous mis à réparer.", "une vague de monstres est passée {le}, et le lendemain, on a sorti les marteaux."];
const GRANDE = ["un grand monstre est venu {le}, après tous les autres. Au refuge, on s’est comptés trois fois, et on était tous là.", "un grand monstre est arrivé {le}, le dernier de la vague. Au refuge, on avait une couverture pour deux, et personne ne s’en est plaint.", "un grand monstre est passé {le}, et quand on a rouvert le refuge, le soleil se levait."];
/** De petites choses du mois. Six par mois, deux au plus à la fois : trois ans sans reprise. Dans chaque paire, l'une fait sourire, l'autre non. */
const DETAILS = [
  [["Joren a voulu casser la glace du puits avec un seau, et c’est le seau qui a cédé.", "joren"], "il a neigé deux jours, et le matin, on suivait les traces pour savoir qui était déjà debout.",
    ["Marthe dessine son futur potager dans la neige, et elle recommence chaque fois qu’il en tombe.", "marthe"], "les soirées sont longues, alors on se raconte des histoires jusqu’à la dernière bûche.",
    "j’ai sorti la grosse couverture, et tout le monde a eu froid juste à côté de moi.", "il fait nuit tôt, et j’allume le feu avant qu’on me le demande."],
  [["Lison a fait un pain beaucoup trop salé, et on l’a mangé quand même, avec beaucoup d’eau.", "lison"], "il y a eu un jour si doux que tout le monde est sorti sans manteau.",
    "j’ai trouvé une clé dans la cendre. On a essayé toutes les serrures du village, et elle n’ouvre rien.", "un merle s’est trompé de saison, et je lui laisse des miettes en attendant le printemps.",
    ["Joren s’est endormi au milieu de sa propre histoire, et on ne connaîtra jamais la fin.", "joren"], "les jours rallongent un peu, et on l’a tous remarqué le même soir."],
  [["Joren a perdu une botte dans la boue, et il est rentré en sautant sur l’autre pied.", "joren"], "il a beaucoup plu, et l’herbe est devenue très verte d’un seul coup.",
    ["Marthe est sortie à la première éclaircie, et on ne l’a revue qu’à la nuit, avec de la terre jusqu’au chapeau.", "marthe"], "on a passé la première soirée dehors sans gants, et personne ne voulait rentrer.",
    "une hirondelle a visité tous nos toits, l’un après l’autre, et elle a choisi le plus tordu.", "j’ai secoué toutes les couvertures de l’hiver, et elles sentent de nouveau l’herbe."],
  ["il a grêlé un mardi, et le lendemain, on déjeunait dehors en se plaignant du soleil.", "l’herbe pousse entre les pierres de la place, et je la laisse faire.",
    ["Marthe a passé un après-midi à raisonner une limace, et la limace a mangé la salade quand même.", "marthe"], "j’ai laissé le feu s’éteindre tout un après-midi, parce qu’il faisait assez chaud sans lui.",
    ["Lison a mis son pain à refroidir dehors, et quand elle est revenue, il n’en restait que la moitié.", "lison"], "les oiseaux commencent avant le jour, et on se lève un peu plus tôt à cause d’eux."],
  [["Joren apprend à siffler, et tout le village espère qu’il apprendra vite.", "joren"], "il y a des fleurs partout, même dans un vieux seau percé que personne n’a eu le cœur de vider.",
    ["le chat mange dehors avec moi, et la plupart du temps, il mange dans mon assiette.", "nine"], "on a mangé dehors presque tous les soirs, et le feu ne servait plus qu’à voir clair.",
    ["Marthe trouve que tout pousse trop bien, et ça l’inquiète.", "marthe"], "les nuits sont douces, et on s’endort parfois sous les arbres."],
  [["Joren a voulu montrer qu’il pouvait porter trois seaux, et il a arrosé toute la place.", "joren"], "les jours ne finissent plus, et je me couche alors qu’il fait encore clair.",
    ["Marthe compte ses fraises le soir, puis le matin, et depuis, elle me regarde d’un drôle d’air.", "marthe"], "on a passé une soirée les pieds dans le lac, sans presque parler.",
    ["Lison cuit son pain la nuit, à cause de la chaleur, et tout le village rêve de brioche.", "lison"], "je garde un tout petit feu le soir, juste pour le bruit."],
  ["j’ai fait de la soupe malgré la chaleur. Tout le monde s’est plaint, et tout le monde en a repris.", "un gros orage a rempli tous les seaux, et l’air a senti bon pendant deux jours.",
    ["Joren s’est assis dans un seau pour avoir frais, et on a mis un moment à l’en sortir.", "joren"], "une nuit, je n’ai pas allumé de feu, et on a regardé les étoiles.",
    "à midi, il n’y a qu’un coin d’ombre sur la place, et on y fait la queue poliment.", ["Marthe arrose avant le lever du soleil, et elle parle tout bas pour ne réveiller personne.", "marthe"]],
  [["Marthe a trop de courgettes. J’en ai trouvé deux près de mon feu un matin, et quatre le lendemain.", "marthe"], "il y a eu une journée entière où personne n’a rien fait, et c’était très bien.",
    ["Lison met du romarin dans son pain, et j’espère qu’elle continuera.", "lison"], "on a vu tomber des étoiles derrière la montagne, et chacun a gardé son vœu pour soi.",
    ["le chat a dormi trois jours dans le panier à linge, et on a attendu pour la lessive.", "nine"], "j’ai commencé à rentrer du bois pour l’hiver, et tout le monde s’est moqué de moi en mangeant des pêches."],
  [["Joren a remonté une grenouille du puits, et elle n’a plus voulu quitter le seau.", "joren"], "le brouillard reste jusqu’à dix heures, puis le lac apparaît d’un seul coup.",
    ["Marthe a récolté une citrouille si grosse qu’on l’a fait rouler jusqu’à la place, et elle a failli finir dans mon feu.", "marthe"], "on a rallumé le grand feu du soir, et on s’est rapprochés sans se donner le mot.",
    "j’ai cherché mon écharpe toute une matinée, et je l’avais autour du cou.", "les arbres ont jauni du côté du lac, et on va les voir le soir."],
  ["j’ai balayé toutes les feuilles de la place, et le vent a attendu que j’aie fini pour les remettre.", "toute la vallée est rouge et jaune, et on marche plus lentement pour en profiter.",
    ["Lison a fait une tarte si large qu’elle ne passait pas la porte, alors on l’a mangée dehors.", "lison"], "on allume maintenant les lanternes avant de dîner, et on les voit depuis le lac.",
    ["Joren annonce qu’il va pleuvoir, et en général, il l’annonce sous la pluie.", "joren"], "on a ramassé des châtaignes pour tout l’hiver, et on se brûle les doigts chaque soir."],
  [["Joren a perdu sa voix pendant trois jours, et il a fallu deviner les nouvelles à ses gestes.", "joren"], "la brume a caché la route presque tous les matins, et on s’est habitués à écouter les pas.",
    ["Marthe a recouvert ses légumes avec de vieux draps, et elle leur souhaite bonne nuit.", "marthe"], "il a plu longtemps, et on s’est tous serrés du même côté du feu.",
    "on a brûlé une chaise bancale, et tous ceux qui en étaient tombés sont venus la voir partir.", "le soir tombe vite, et la soupe est prête plus tôt."],
  [["Lison a caché des biscuits pour les fêtes, et tout le monde sait où, sauf elle.", "lison"], "le givre a blanchi la place toute une semaine, et le matin, on hésitait à marcher dessus.",
    "la nuit tombe à cinq heures, et à cinq heures cinq, quelqu’un demande ce qu’on mange.", "j’ai gardé le feu toute une nuit, parce que je n’avais pas sommeil et qu’il faisait bon.",
    ["Joren a noué un ruban à son plus vieux seau, et il demande son avis à tout le monde.", "joren"], "on a ressorti les vieux bols, et il y en avait juste assez pour chacun."],
];
/** La dernière phrase d'un mois léger : le mois qui vient. Jamais une demande. */
const APRES = [
  ["En février, il fera encore froid, mais j’ai du bois pour tout le monde.", "En février, les jours seront déjà un peu plus longs.", "Février est court, et on le passera au chaud."], ["En mars, on remettra le nez dehors.", "En mars, les hirondelles reviendront, et il y aura plus de bruit le matin.", "En mars, il y aura de la boue et du soleil, souvent le même jour."],
  ["En avril, on sortira la grande table.", "En avril, tout va repousser d’un coup, comme chaque année.", "En avril, on dînera dehors, avec un manteau."], ["En mai, il y aura des fleurs jusqu’au bord du lac.", "En mai, on laissera les portes ouvertes.", "En mai, je mettrai le banc à l’ombre."],
  ["En juin, il y aura des cerises, et je sais sur quel arbre.", "En juin, les soirées seront longues, et on en profitera.", "En juin, on ira voir le soleil se coucher sur le lac."], ["En juillet, on cherchera l’ombre, et je sais où elle se cache.", "En juillet, on se baignera le soir.", "En juillet, je ferai de la soupe froide."],
  ["En août, on vivra dehors du matin au soir.", "En août, il y aura des tomates pour tout le monde.", "En août, je m’assiérai un peu plus souvent."], ["En septembre, je rentrerai le bois, sans me presser.", "En septembre, il y aura des noix et des pommes.", "En septembre, la lumière sera plus douce sur le lac."],
  ["En octobre, les arbres seront rouges, et j’ai déjà choisi le mien.", "En octobre, on remettra la grande marmite sur le feu.", "En octobre, les soirées seront plus longues, et il reste des histoires à raconter."], ["En novembre, il fera gris, et je ferai un feu plus haut.", "En novembre, on ne verra pas toujours la route, mais elle sera là.", "En novembre, on réparera tout ce qui traîne, bien au chaud."],
  ["En décembre, il y aura du monde autour du feu, et j’ai fait de la place.", "En décembre, je sortirai le bon miel.", "En décembre, on allumera les lanternes plus tôt."], ["En janvier, une nouvelle année commencera, et le feu sera le même.", "En janvier, je ne changerai rien, parce que tout va bien.", "En janvier, il fera froid, et on se racontera l’année."],
];
return { SPORT, GENRE, PLUS_LONGUE, SEUL, SEUL_NOM, SURTOUT, PARTAGE, SIMPLE, UNE, ECART, ECART_LOIN, FORT, SEUIL, RANG, DOUX, CALME, OUVRE, OUVRE_DOUX, BATI, COMPLET, ARRIVE, ENSEMBLE, FETE, TIENT, CASSE, GRANDE, DETAILS, APRES };
  })();
  M["memoire/textes-longs.mjs"] = (() => {
/* Les souvenirs longs : seize voix, quatre faits. Les données sont entre accolades ; longs.mjs les calcule. */
const PREMIERE = { course: (x) => `ton premier ${x} km`, marche: (x) => `ta première marche de ${x} km`, velo: (x) => `ta première sortie de ${x} km à vélo`, natation: (x) => `tes premiers ${x} m à la nage` };
const EN = { course: "en courant", marche: "en marchant", velo: "à vélo", nage: "à la nage" };

const VOIX = Object.freeze({
  isaure: { mois: "En {mois} l’an dernier, {a}. Maintenant, {b}. J’ai gardé la même chaise.", "six-mois": "Il y a six mois, {quoi}. La bûche de ce soir-là a tenu longtemps.", habitude: "{km}, maintenant, tu le fais sans m’en parler. Je le sais quand même.", repris: "Un mois que tu as repris. Ta tasse ne quitte plus la table." },
  joren: { mois: "L’an dernier, en {mois}, j’annonçais {a}. Là, {b} ! Il me faut plus de souffle.", "six-mois": "Il y a six mois, j’annonçais {quoi}. Je l’annonce encore, parfois.", habitude: "{km}, je ne l’annonce même plus. Les gens disent : « On sait, Joren. »", repris: "Ça fait un mois que tu as repris ! Je l’ai redit à tout le monde." },
  marthe: { mois: "En {mois} l’an dernier, {a}. Ce mois-ci, {b}. Ça pousse tout seul.", "six-mois": "Il y a six mois, {quoi}. J’avais des semis. Ce sont des arbustes.", habitude: "{km}, ça a pris racine. Je connais ça.", repris: "Un mois que tu as repris. La terre s’était seulement reposée." },
  lison: { mois: "{a} en {mois} l’an dernier, {b} maintenant ! Il va falloir de plus gros pains.", "six-mois": "Six mois depuis {quoi} ! De joie, j’avais brûlé la fournée.", habitude: "{km}, pour toi, c’est comme moi avec la pâte : les mains savent.", repris: "Un mois que tu as repris ! Ça me met de bonne humeur dès le matin." },
  tomaz: { mois: "En {mois} l’an dernier : {a}. Là : {b}. J’ai mesuré deux fois.", "six-mois": "Il y a six mois, {quoi}. Le bois a séché, depuis. Il tient.", habitude: "{km}. C’est monté, c’est chevillé.", repris: "Un mois que tu as repris. Rien n’avait bougé, j’ai vérifié." },
  thais: { mois: "{a} en {mois} l’an dernier. {b} cette année. J’ai BIEN entendu ?", "six-mois": "Six mois, déjà, {quoi} ! Mon marteau s’en souvient.", habitude: "{km}, avant, ça faisait des étincelles. Maintenant, ça ronronne.", repris: "Un mois que tu as repris. Le métal se réchauffe toujours." },
  odile: { mois: "En {mois} l’an dernier, {a}. Là, {b}. Tu croises d’autres gens, alors ?", "six-mois": "Il y a six mois, je portais une nouvelle : {quoi}. Elle était légère.", habitude: "{km}, tu connais le chemin. Moi, c’est là que je commence à voir les fleurs.", repris: "Un mois que je te recroise. C’est mieux, les routes, avec du monde." },
  solene: { mois: "L’an dernier, en {mois}, {a}. Aujourd’hui, {b}. L’air sentait pareil, pourtant.", "six-mois": "Six mois depuis {quoi}. J’avais mis une feuille à sécher, ce jour-là.", habitude: "{km}, c’est devenu un sentier que tu connais. On y pense à autre chose.", repris: "Un mois que tu as repris. J’ai refait de la tisane." },
  cyprien: { mois: "{a} en {mois} l’an passé, {b} cette année. Je n’ai jamais vu un cours pareil.", "six-mois": "Il y a six mois, {quoi}. Je m’en souviens mieux que de mes prix.", habitude: "{km}, pour toi, c’est devenu courant. Chez un marchand, c’est un compliment.", repris: "Un mois que tu as repris. J’avais gardé ta place. Gratuitement, note-le." },
  sacha: { mois: "En {mois} l’an dernier : {a}. Ce mois-ci : {b}. On change les règles ?", "six-mois": "Il y a six mois, {quoi}. J’avais fait la roue. J’ai encore de l’herbe.", habitude: "{km}, tu connais le niveau par cœur. Essaie à cloche-pied. Non, je blague.", repris: "Un mois que tu as repris ! Viens jouer un soir, on a changé trois règles." },
  basile: { mois: "{a} en {mois} l’an dernier, {b} maintenant. Je n’ai même pas besoin d’exagérer.", "six-mois": "{quoi}, il y a six mois ! J’en parle encore, en plus grand.", habitude: "{km}, c’est ton plat habituel. Je ne te demande même plus.", repris: "Un mois que tu es de retour. Ta chaise n’a plus le temps de refroidir." },
  gil: { mois: "En {mois} l’an dernier, {a}. Cette année, {b}. J’ai entendu la différence.", "six-mois": "Il y a six mois, {quoi}. Le lac était tout plat. Je m’en souviens.", habitude: "{km}. Je reconnais ton pas de loin, maintenant.", repris: "Un mois que je te réentends passer. Ça me manquait un peu." },
  ruben: { mois: "J’annonce : {a} en {mois} l’an dernier, {b} cette année. Je répète : {b}.", "six-mois": "Il y a six mois : {quoi}. C’est dans mon carnet.", habitude: "{km}. Je ne sonne plus, sinon je sonnerais tout le temps.", repris: "J’annonce : un mois que tu as repris. Rien d’autre à signaler. C’est bien assez." },
  nine: { mois: "L’an dernier c’était {a}, et maintenant {b}. Moi aussi j’ai grandi, regarde.", "six-mois": "Il y a six mois, {quoi} ! Moi, j’avais encore ma dent.", habitude: "Tu fais {km} tout le temps. Moi, je fais le tour du puits tout le temps.", repris: "Ça fait un mois que tu as repris. J’ai compté avec des cailloux." },
  maia: { mois: "{a} en {mois} l’an dernier, {b} cette année. Le morceau s’allonge.", "six-mois": "Six mois depuis {quoi}. J’avais trouvé deux notes. Je les ai toujours.", habitude: "{km}, tu le joues sans partition, maintenant.", repris: "Un mois que tu as repris. Le silence avant faisait partie de l’air." },
  anselme: { mois: "En {mois} l’an dernier, j’ai écrit {a}. Cette année, {b}. J’ai relu.", "six-mois": "J’ai relu une page d’il y a six mois : {quoi}. L’encre est belle.", habitude: "{km} : je n’écris plus « encore ». J’écris « comme d’habitude ».", repris: "Un mois que tu as repris. J’avais laissé la page ouverte." },
});
return { PREMIERE, EN, VOIX };
  })();
  M["memoire/lettres/isaure.mjs"] = (() => {
// Isaure : sèche et tendre. Elle constate. Ni « bravo », ni « il faut », ni point d’exclamation. C’est elle aussi qui écrit le bilan du mois.
const defaut = {
  id: "isaure",
  mot: `Il y a un puits, un feu et de la soupe.

Le reste est à refaire. On n’est pas pressés.`,
  lettres: [
    ["barriere", "retour", "tendre", false, `Tu as repris {jour}. Je l’ai su au bruit de la barrière.

Ta place est du côté où la fumée ne va pas. Viens quand tu veux.`],
    ["couvercle", "an-village", "tendre", false, `Il y a un an, il n’y avait ici qu’un puits cassé et moi.

Je parlais au feu. Il répondait peu. Je faisais de la soupe pour deux, par habitude, et je finissais l’autre bol le lendemain.

Hier, il n’y avait plus assez de bols. J’ai mangé dans le couvercle, debout, contre le mur. Quelqu’un racontait une histoire que je connaissais déjà. Je l’ai écoutée jusqu’au bout.`],
    ["trois-pas", "vague-casse", "inquiet", false, `Les monstres sont passés le {date}. Ils ont cassé des choses, et ça se répare.

Au refuge, j’étais près de la porte. Par la fente, je voyais mon feu. Toute la vague est passée à côté, sauf un monstre, plus petit. Il s’est arrêté à trois pas. Il n’a rien touché.

Je crois qu’il avait froid. La prochaine fois, je mettrai une bûche de plus avant de partir.`],
    ["chaise-route", "longue-marche", "fier", false, `{km} km à pied, le {date}. C’est ta plus longue marche.

J’ai été éclaireuse. Quand on rentre de loin, on a encore le bruit des pas dans les oreilles et aucune envie de répondre aux questions. Alors je n’en pose pas.

J’ai mis de l’eau à chauffer et une chaise face à la route. De là, on voit bien d’où on vient.`],
    ["poireaux", "fete-soupe", "recette", false, `Depuis la longue soupe, on me demande ma recette. La voici, pour toi seulement.

Deux poireaux, trois pommes de terre, une carotte. Fais fondre les poireaux dans du beurre, dix minutes, doucement. Ajoute le reste en morceaux, puis de l’eau, deux doigts au-dessus. Du sel. Vingt-cinq minutes. Écrase à la fourchette, pas trop.

Je ne l’ai jamais écrite avant. Elle est à toi.`, { attendre: 1 }],
    ["tour-du-village", "une-par-semaine", "fier", false, `Une séance par semaine, et ça fait deux mois.

Moi, une fois par semaine, je fais le tour du village. Je regarde les portes, le bois, le puits. Ça prend une heure.

Le reste de la semaine, je dors bien.`],
    ["la-lumiere", "debut", "tendre", false, `{N} séances depuis que le puits marche.

Quand quelqu’un prend une nouvelle route, on ne lui demande pas jusqu’où. On laisse une lumière allumée, et on garde la soupe au chaud.

La lumière est là. La soupe aussi. Prends ton temps.`],
    ["samedi", "weekend", "tendre", false, `Tes séances, c’est surtout le samedi et le dimanche.

Toute la semaine, les gens posent leurs affaires sur le tronc près du feu. Des paniers, un manteau, une fois un chou. Le vendredi soir, tout disparaît, et il y a une place.

Je ne l’ai jamais demandé. Je crois qu’ils se sont mis d’accord.`],
    ["qui-s-en-souvient", "premiere-deux-ans", "tendre", false, `Il y a deux ans, le {date}, tu faisais ta première séance ici.

Hier, à table, j’ai demandé qui s’en souvenait. Tout le monde a levé la main.

La plupart n’étaient pas encore arrivés. Je leur ai tant raconté ce jour-là qu’ils croient l’avoir vu. Je les ai laissés faire. Ils le racontent mieux que moi.`],
    ["la-louche", "grande-ombre", "tendre", false, `Le grand monstre est passé le {date}. Quand on a rouvert le refuge, personne n’avait envie de rentrer chez soi.

On s’est assis autour du feu, serrés, sans beaucoup parler. Quelqu’un a repris de la soupe. Puis quelqu’un d’autre. À la fin, il ne restait que le fond de la marmite, et on se disputait la louche.

C’est là que j’ai su que c’était fini.`],
    ["la-carotte", "bati-ecurie", "tendre", false, `L’écurie est finie depuis le {date}. Avant, l’âne dormait contre mon mur. Je l’entendais respirer à travers les planches.

Maintenant, c’est très silencieux. J’ai mis deux nuits à comprendre ce qui me manquait.

Hier soir, tard, je lui ai porté une carotte. Je suis restée un moment. Je n’en ai pas parlé à Joren.`, { attendre: 4 }],
  ],
};
return { default: defaut };
  })();
  M["memoire/lettres/joren.mjs"] = (() => {
// Joren : porteur d’eau et de nouvelles, toujours un peu en retard. Il s’étonne de tout, et il fait attention aux gens sans le dire.
const defaut = {
  id: "joren",
  mot: `Le puits marche ! Alors je pose mes seaux ici.

S’il y a une nouvelle, tu l’apprendras par moi. Un peu après tout le monde.`,
  lettres: [
    ["annonce", "compte-50", "desaccord", true, `Cinquante séances, et c’est moi qui l’ai annoncé le premier !

Ruben dira le contraire. Il prétend qu’il a sonné du cor avant moi. Peut-être, mais un coup de cor, ça veut dire « cinquante séances » ou « il pleut », on ne sait jamais. Moi, j’ai fait toutes les portes, avec des mots.

Si on te demande, c’était moi.`, { avec: ["ruben"] }],
    ["haricots", "cumul-nage", "drole", true, `Tu as nagé plus de {n} km en tout depuis {mois} !

J’ai voulu savoir combien ça fait de seaux. Au premier essai, j’ai trouvé neuf mille. Au deuxième, quarante. Marthe a refait le calcul avec des haricots, et maintenant il y a des haricots partout.

Je n’ai toujours pas le bon chiffre, mais on a mangé des haricots toute la semaine.`, { avec: ["marthe"] }],
    ["alors", "semaines", "tendre", false, `{N} semaines. C’est le nombre de semaines où tu as bougé depuis le début.

Je les annonce le dimanche, en tirant le premier seau. Au début, personne n’écoutait. L’âne, un peu.

Maintenant, quand je suis en retard, il y a toujours quelqu’un qui m’attend au puits pour me demander : « Alors ? » Je ne savais pas que ça leur faisait plaisir. J’ai pensé que toi non plus, tu ne le savais pas.`],
    ["paille", "bati-ecurie", "tendre", false, `L’écurie est finie depuis le {date}, et l’âne n’a pas voulu y entrer.

J’ai essayé l’avoine, la lanterne et la conversation. Hier soir, il s’est mis à pleuvoir. Alors j’y suis allé le premier, pour lui montrer. Je me suis assis dans la paille et je me suis endormi.

Ce matin, il était couché à côté de moi. On n’en a pas reparlé.`, { attendre: 4 }],
    ["six-voyages", "courtes", "fier", false, `{N} séances de vingt minutes ou moins, ces deux derniers mois.

Vingt minutes, c’est le temps d’aller au puits et de revenir. J’y vais six fois par jour. Personne ne m’a jamais dit que c’était court. Au bout, il y a de l’eau pour tout le monde.`],
    ["matin-ou-soir", "debut", "question", true, `{N} séances depuis que le puits marche ! J’ai une question.

Je les annonce le matin ou le soir ? Le matin, tout le monde dort. Le soir, tout le monde est déjà au courant.`, { choix: [
      ["matin", "Le matin", "Tu m’avais dit d’annoncer le matin. Je le fais. Il paraît que je remplace le coq."],
      ["soir", "Le soir", "Tu m’avais dit d’annoncer le soir. Tout le monde m’écoute, la bouche pleine de soupe."],
    ] }],
    ["premier-au-courant", "premiere-six-mois", "drole", true, `Il y a six mois, le {date}, tu faisais ta première séance. J’étais parti l’annoncer en courant.

Dans la précipitation, je me suis trompé de porte et je l’ai dite à l’âne. C’est donc lui qui l’a su en premier.

Ce matin, quand je suis passé avec mes seaux, il m’a regardé. Je crois qu’il s’en souvient aussi.`],
    ["la-tete-haute", "fois-cheval", "drole", true, `Tu as fait {n} séances à cheval ! Je l’ai raconté à l’âne. Je pensais que ça lui ferait plaisir.

Il s’est redressé. Depuis, il marche la tête haute, il lève bien les pieds, et il ne veut plus porter mes seaux.

Je lui ai dit que les plus grands chevaux portaient de l’eau, eux aussi. Il m’a regardé comme si je venais de l’inventer. Je venais de l’inventer.`],
    ["un-pied-puis-l-autre", "fois-nage", "drole", true, `Tu as nagé {n} fois depuis {mois} ! Moi, l’eau, je la porte toute la journée, et je n’étais jamais entré dedans.

Hier, j’ai posé mes seaux au bord du lac. J’ai mis un pied. Puis l’autre. J’ai attendu. L’eau aussi.

Alors je suis ressorti, j’ai remis mes chaussures, et j’ai annoncé partout que j’avais nagé. À toi, je dis la vérité.`],
  ],
};
return { default: defaut };
  })();
  M["memoire/lettres/marthe.mjs"] = (() => {
// Marthe : jardinière. Elle regarde pousser, elle ne tire sur rien. Râle contre les limaces, jamais contre les gens.
const defaut = {
  id: "marthe",
  mot: `J’ai vu qu’il y avait de l’eau. J’ai sorti mes graines.

Marche où tu veux, sauf là où il y a une ficelle.`,
  lettres: [
    ["ici", "an-marthe", "tendre", false, `Un an que je jardine ici. Je suis arrivée le {date}, pour voir l’eau, et je devais rentrer avant la nuit.

J’avais semé trois rangs, juste pour essayer la terre. Cette semaine, j’ai trié les graines qu’ils m’ont données. Il y en a une pleine boîte.

Sur mes autres boîtes, j’écris d’où ça vient. Sur celle-là, j’ai écrit « ici ».`],
    ["deuxieme-seau", "repos", "tendre", false, `Ces jours-ci, tu te reposes. Au potager aussi, c’est le moment où je ne touche à rien.

La terre est mouillée, bien noire. Si je gratte maintenant, je casse tout. Les gens croient que jardiner, c’est s’agiter. La moitié du temps, je suis assise sur un seau retourné et je regarde.

Il y a un deuxième seau.`],
    ["cannelle", "fete-pommes", "desaccord", false, `La fête des pommes est finie, et Lison a mis de la cannelle dans ma compote.

Des pommes que j’ai vues fleurir ! Une pomme, ça a déjà un goût. C’est tout l’intérêt d’une pomme. Je n’ai rien dit devant les autres. J’ai mangé ma part, très lentement, en la regardant.

Dis-moi franchement : avec, ou sans ?`, { attendre: 1, avec: ["lison"], choix: [
      ["avec", "Avec cannelle", "Avec cannelle, tu m’avais dit. J’en ai remis une pincée. Ne le répète pas à Lison."],
      ["sans", "Sans cannelle", "Sans cannelle, tu m’avais dit. J’y pense à chaque compote, et ça me fait du bien."],
    ] }],
    ["ficelle", "mois-marche", "fier", false, `En {mois} l’an dernier, tes marches faisaient environ {a} km. Cette année, c’est {b}.

J’ai une ficelle autour du jeune pommier, avec un nœud là où elle fermait l’an dernier. Cette semaine, elle ne fait plus le tour. Je passe devant tous les matins et je n’avais rien vu.

J’ai pensé que toi non plus, peut-être.`],
    ["salade", "vague-tenue", "tendre", false, `Une vague de monstres est sortie du brouillard le {date}. Quand on a rouvert le refuge, rien n’était cassé.

Dans mon potager, l’herbe était couchée d’un bout à l’autre. Et plus loin, toute seule, il y avait une petite trace. Elle arrivait droit sur une salade, et elle en faisait le tour.

On m’a dit d’avoir peur des monstres. J’ai essayé toute la journée. De celui-là, je n’y arrive pas.`],
    ["fraise", "ete", "court", true, `C’est l’été. J’ai trouvé la première fraise et je te l’ai gardée.

Le rouge-gorge te dit merci.`],
    ["mains-poches", "debut", "tendre", false, `{N} séances depuis que le puits marche, et ça se voit d’ici.

Quand un semis sort de terre, on a envie de tirer dessus pour l’aider. J’ai appris à garder les mains dans mes poches. Alors je ne te donne aucun conseil. Je passe, je regarde, je suis contente.

À demain, ou à un autre jour.`],
    ["un-pied", "fois-yoga", "drole", true, `Tu as fait {n} séances de yoga. On m’a dit qu’il y a une posture qui s’appelle l’arbre.

Je suis allée regarder mes arbres. Aucun ne tient sur un pied avec les bras en l’air, et ils avaient tous l’air de se demander ce que je voulais.`],
    ["les-pois", "fois-etire", "tendre", false, `Tu as fait {n} séances pour t’étirer et respirer.

L’été, mes pois grimpent à une ficelle. Si je tire dessus, ils cassent. Si je les laisse, ils font un tour de plus chaque jour. On ne les voit jamais bouger. On les voit seulement arrivés.

Quand ils dépassent la ficelle, je leur en remets un bout, et je m’excuse du retard.`],
    ["le-merle", "dehors", "tendre", false, `Tes séances, c’est souvent dehors. Moi aussi, je suis dehors du matin au soir.

On finit par savoir des choses sans les avoir apprises. Quand les feuilles se retournent, il va pleuvoir. Quand le merle se tait, quelqu’un arrive.

J’ai essayé de l’expliquer à ceux qui restent près du feu. Ils ont hoché la tête poliment. Avec toi, je crois que ce n’est pas la peine.`],
  ],
};
return { default: defaut };
  })();
  M["memoire/lettres/lison.mjs"] = (() => {
// Lison : boulangère. Elle rit et s’exclame, et de temps en temps elle avoue quelque chose.
const defaut = {
  id: "lison",
  mot: `Ça sentait le feu, alors je suis entrée ! Il paraît qu’on peut cuire dessus.

Le premier pain est pour toi. Le côté noir, c’est le mien.`,
  lettres: [
    ["four", "bati-four", "drole", true, `Ça y est, j’ai un four ! Un vrai, avec une porte !

Tu l’as fini le {date} et le soir même, j’ai mis six pains dedans. Avant, je cuisais au bord du feu et chaque pain avait un côté noir. Je tournais ce côté-là vers le mur quand quelqu’un entrait. Là, ils sont sortis dorés partout. J’en ai retourné un pour vérifier, puis les cinq autres.

Tomaz a goûté le premier. Il n’a rien dit. Il en a repris deux fois.`, { attendre: 2, avec: ["tomaz"] }],
    ["papier-gras", "seuil-six-mois", "drole", true, `En rangeant la réserve, j’ai retrouvé un papier gras. Dessus, de ma main : « {km} km !!! » Trois points d’exclamation et une trace de beurre.

C’était le {date}, ton premier {km} km. Je l’avais noté pour ne pas l’oublier, et après j’ai oublié le papier. Six mois sous un sac de seigle !

Je l’ai accroché au-dessus du pétrin. Marthe a cru que c’était une recette. Elle m’a demandé combien de temps au four.`, { avec: ["marthe"] }],
    ["pot-vide", "fete-pommes", "desaccord", false, `Marthe t’a écrit pour la cannelle. Je le sais, elle me l’a dit.

J’en ai mis une pincée. Une ! Elle trouvait ses pommes un peu tristes cette année, j’ai voulu aider. J’ai compris trop tard qu’on n’aide pas une pomme de Marthe.

Ce matin, j’ai laissé devant sa porte un pot de compote sans rien dedans que des pommes. Il est revenu vide, et lavé. Je crois que c’est fini. On n’en parlera jamais.`, { avec: ["marthe"], apres: "marthe/cannelle" }],
    ["crepes", "fete-crepes", "recette", true, `C’était le concours de crêpes ! Voici ma pâte.

250 g de farine, quatre œufs, une pincée de sel. Mélange, puis verse un demi-litre de lait, petit à petit : c’est comme ça qu’on évite les grumeaux. Ajoute 50 g de beurre fondu et laisse reposer une heure.

La première est toujours ratée. Mange-la debout, sans témoin. C’est la tradition.`],
    ["seigle", "une-par-semaine", "tendre", false, `Une séance par semaine depuis deux mois ! Ça m’a fait penser à mon pain de seigle.

Je n’en fais qu’une fois par semaine. Les autres jours, personne n’en parle. Mais la veille au soir, il y a toujours quelqu’un qui passe la tête et qui demande si c’est bien pour demain.

Si j’arrêtais un pain, c’est celui-là qu’on viendrait me réclamer.`],
    ["un-qui-reste", "an-lison", "tendre", false, `Un an que je fais du pain ici ! Je suis arrivée le {date}, et je peux bien te l’avouer maintenant.

Le premier mois, j’avais peur que personne ne revienne. Le soir, je comptais les pains qui restaient et je les rangeais vite, pour qu’on ne les voie pas.

Hier, il en restait un. Je l’ai laissé sur la table, bien en vue, et je suis allée me coucher.`],
    ["attends", "ensemble", "drole", true, `{N} séances à plusieurs ces deux derniers mois ! Il paraît qu’on peut discuter en même temps.

Moi, quand je cours avec quelqu’un, je n’arrive à dire que « attends ». Une fois sur le banc, je raconte tout ce que je n’ai pas pu dire. Il y en a pour une heure.`],
    ["main-libre", "debut", "court", false, `Déjà {n} séances depuis que le puits marche ! Je voulais t’écrire à la première, mais j’avais de la pâte jusqu’aux coudes. Après aussi.

J’ai enfin une main libre. Alors bonjour, et bienvenue.`],
    ["farine", "fois-cardio", "drole", true, `Tu as fait {n} séances où on souffle fort ! Il y a un nom exact, mais Joren me l’a répété avec un seau dans chaque main.

La brioche, c’est pareil. On pétrit vite, on s’arrête. On pétrit vite, on s’arrête. Si on saute la pause, la pâte se vexe.

Hier, j’ai voulu le faire en chantant. J’ai encore de la farine dans l’oreille.`],
    ["douze-pas", "fois-course", "drole", true, `Tu as couru {n} fois depuis {mois} ! Moi, je cours tous les jours, mais toujours le même chemin : de la table au feu, quand ça sent le pain cuit.

Ça fait douze pas. Une fois, j’ai essayé de marcher. On a mangé la mie.

Au septième pas, je pense à toi. Au douzième, je pense au pain.`],
    ["aux-noix", "nouveau-sport", "fier", false, `Tu as essayé un nouveau sport le {date} ! Ça m’a donné envie.

Alors j’ai mis des noix dans la pâte. Le premier pain était dur comme une marche. Le deuxième s’est ouvert en deux en me regardant. Je les ai mangés quand même, debout, avec du fromage.

Le troisième est en train de cuire. Je n’ai aucune idée de ce que ça va donner. J’adore ce moment.`],
  ],
};
return { default: defaut };
  })();
  M["memoire/lettres/tomaz.mjs"] = (() => {
// Tomaz : charpentier. Des phrases très courtes. Ce qu’il ressent, il le dit en parlant du bois.
const defaut = {
  id: "tomaz",
  mot: `Bonjour. J’ai vu des murs à moitié debout.

J’ai apporté une poutre.`,
  lettres: [
    ["valise", "an-tomaz", "tendre", true, `Bonjour.

Un an que je suis ici. Je suis arrivé le {date} avec une poutre. Je devais la poser et repartir.

Elle est dans l’écurie. La troisième en partant de la porte.

Cette semaine, j’ai réparé ma valise. Je n’en ai pas besoin. C’est la serrure qui m’agaçait.`, { si: "ecurie" }],
    ["encoches", "habitude-course", "drole", true, `Le {date}, j’ai fait une encoche dans la poutre pour ton premier {km} km. Une grande.

Depuis, tu l’as refait {n} fois. J’ai continué. Les encoches sont de plus en plus petites. Ne le prends pas mal, c’est la poutre qui finit.

J’en ai choisi une deuxième. Du chêne.`],
    ["meme-poids", "fois-muscu", "fier", false, `{N} séances de musculation depuis {mois}.

La première poutre que j’ai posée ici, on s’y est mis à trois. La dernière, je l’ai montée avec Joren, en parlant d’autre chose.

Elles font le même poids. J’ai vérifié.`],
    ["ma-marque", "rempart-pierre", "question", false, `Le rempart est en pierre depuis le {date}. J’ai une question.

Sous chaque toit, je grave une petite marque. Je ne le dis à personne. Mais un rempart n’a pas de toit.

Il y a une pierre lisse, près de la porte. J’ai un ciseau dans la poche depuis trois jours. Ruben me regarde passer.

Je la grave, ma marque, ou je laisse la pierre comme elle est ?`, { attendre: 5, avec: ["ruben"], choix: [
      ["graver", "Grave-la", "J’ai gravé ma marque au rempart, comme tu me l’as dit. Elle est petite. Elle est droite."],
      ["laisser", "Laisse la pierre", "J’ai laissé la pierre lisse, comme tu me l’as dit. Je sais que c’est moi. Ça me va."],
    ] }],
    ["cent", "compte-100", "court", true, `Cent séances.

J’avais écrit une page. Je l’ai rabotée. Il reste ça.`],
    ["ca-tourne", "bati-moulin", "inquiet", false, `Le moulin est fini depuis le {date}. Je ne dors pas.

Un toit, je connais. Un mur, je connais. Mais ça, ça tourne. Je n’avais jamais rien fait qui bouge encore quand je suis parti.

La nuit, je me lève et je vais écouter. Pour l’instant, tout va bien. J’y retourne ce soir.`, { attendre: 5 }],
    ["deux-roues", "longue-velo", "court", false, `{km} km à vélo, le {date}. Ta plus longue sortie.

J’ai fait des roues, avant. On les essaie dans la cour, sur dix pas. On ne sait jamais jusqu’où elles iront.`],
    ["sous-le-banc", "fois-precision", "court", true, `{N} séances à viser juste, depuis {mois}.

Une scie, c’est pareil. On regarde la ligne. On respire. On y va une fois.

J’ai raté une seule planche dans ce village. Je l’ai mise sous un banc. Personne ne l’a vue. Maintenant, tu sais.`],
    ["je-verifiais", "fois-danse", "drole", true, `Tu as dansé {n} fois depuis {mois}.

Je ne danse pas. Mais quand je pose un plancher, je marche dessus dans tous les sens, pour trouver la planche qui grince.

Un pas. Un pas. Un demi-tour.

Lison passait. Elle a dit que je dansais. J’ai dit que je vérifiais. J’ai vérifié jusqu’au soir.`],
    ["les-poutres", "printemps", "court", false, `C’est le printemps. Le bois travaille.

La nuit, on entend les poutres. Un craquement, puis un autre. Nine dit qu’elles se parlent. Elles s’étirent. Elles ont tenu tout l’hiver sans bouger.

J’ai dit à Nine qu’elle avait raison. C’était plus court à expliquer.`, { avec: ["nine"] }],
  ],
};
return { default: defaut };
  })();
  M["memoire/lettres/ruben.mjs"] = (() => {
// Ruben : guetteur. Il annonce tout avec un grand sérieux. Il voit loin, et surtout sa fille.
const defaut = {
  id: "ruben",
  mot: `J’annonce : un guetteur, un cor, une longue-vue.

Et Nine, sept ans. Elle a demandé si elle pouvait garder un caillou de votre chemin. C’est déjà fait.`,
  lettres: [
    ["les-faits", "compte-50", "desaccord", false, `Je tiens à rétablir les faits. Tes cinquante séances, je les ai annoncées avant Joren.

J’étais en haut, j’ai sonné. Il a entendu mon cor et il est parti en courant. Il est arrivé aux portes avant le son, parce que le vent était contre moi.

Nous en avons parlé longtemps, puis nous avons partagé un fromage. La prochaine grande nouvelle, nous l’annoncerons ensemble : lui les mots, moi le cor.`, { apres: "joren/annonce" }],
    ["ma-tour", "cumul-montee", "drole", true, `J’annonce : plus de {n} m de montée depuis {mois}.

Je n’ai qu’une tour. J’ai voulu la monter autant de fois qu’il faudrait, pour me rendre compte. À la quatrième, Nine m’a demandé ce que je cherchais.

J’ai répondu : ma longue-vue. C’était elle qui l’avait. Elle regardait une fourmi.`, { si: "tour" }],
    ["ronfler", "vague-casse", "inquiet", false, `La vague du {date} a cassé des choses, et c’était moi le guetteur.

Je l’avais vue sortir du brouillard. J’avais sonné, allumé la lumière de la tour, et compté tout le monde à la porte du refuge. J’avais tout fait, et des planches ont cassé quand même.

La nuit d’après, je suis remonté. Il n’y avait plus de brouillard. J’ai écouté le village ronfler. Ils étaient tous là, et c’est ce que je guette.`, { si: "tour" }],
    ["la-notre", "an-ruben", "tendre", false, `Un an que nous sommes arrivés, Nine et moi. C’était le {date}.

Elle avait des cailloux plein les poches. Elle en a toujours. Pour le reste, elle a grandi : ses manches s’arrêtent avant ses mains.

J’ai choisi la tour pour voir loin. Depuis quelque temps, le soir, je regarde surtout en bas. Il y a une lanterne allumée, et c’est la nôtre.`],
    ["a-l-ouest", "longue-course", "fier", false, `J’annonce : {km} km, le {date}. C’est ta plus longue course.

Je l’ai crié au nord, au sud et à l’est. Du côté ouest, Nine dormait. Je l’ai dit tout bas.`],
    ["sur-la-chaise", "mois-velo", "drole", true, `En {mois} l’an dernier, tu faisais environ {a} km à chaque sortie à vélo. Cette année, {b}.

Pour un guetteur, c’est un vrai problème. J’ai demandé à Tomaz d’ajouter un étage à la tour. Il a dit non. J’ai demandé un demi-étage. Il a apporté une chaise.

Je monte donc sur la chaise.`, { si: "tour" }],
    ["quoi-guetter", "debut", "fier", false, `J’annonce : {n} séances depuis que le puits marche.

En arrivant ici, je me suis demandé ce qu’il y aurait à guetter. La route est vide et le lac est calme. Maintenant, je sais de quel côté regarder.`],
    ["l-echo", "compte-150", "fier", false, `J’annonce : cent cinquante séances.

J’ai sonné du cor, face à la montagne, et j’ai attendu l’écho. Il met un moment à revenir. Nine compte sur ses doigts.

Ce soir-là, il est revenu deux fois. Je guette depuis longtemps et je n’ai pas d’explication. J’ai salué la montagne, à tout hasard.`],
    ["le-lit", "bati-infirmerie", "drole", true, `L’infirmerie est finie depuis le {date}. Solène m’a demandé d’essayer un lit, pour savoir s’il grinçait.

Il ne grince pas. Je l’ai essayé de dix heures à midi. Ensuite, j’ai essayé celui d’à côté, par honnêteté.

Je recommande les deux. Pour ce qui est de guetter, je n’ai rien vu venir de toute la matinée.`, { avec: ["solene"], attendre: 3 }],
  ],
};
return { default: defaut };
  })();
  M["memoire/lettres/nine.mjs"] = (() => {
// Nine, sept ans. Elle dicte à son père, puis elle écrit seule quand Anselme lui a appris (moment nine-5). Drôle et sérieuse, jamais mièvre.
const defaut = {
  id: "nine",
  mot: `Moi c’est Nine, et ça c’est mon papa. C’est lui qui écrit.

J’ai choisi un caillou ici. Il s’appelle Ici.`,
  lettres: [
    ["cinquante-cailloux", "compte-50", "drole", true, `C’est Nine. C’est papa qui écrit parce que moi, je fais les N à l’envers.

Tu as fait cinquante séances. J’ai voulu mettre un caillou pour chaque. J’en avais trente-deux. Alors j’ai mis aussi des boutons, deux noix et une dent. La dent est à moi, tu me la rendras.

Papa dit qu’il en manque un. C’est parce qu’il a marché dessus.

Voilà, c’est fini. Non, ça, tu l’écris pas.`],
    ["semelle", "semaines", "drole", true, `Bonjour c’est Nine et j’écris SEULE.

Anselme dit qu’on commence par la date. J’ai oublié de demander c’est quand.

Toi tu as bougé {n} semaines depuis le début. J’ai écrit le mot semaine {n} fois pour voir si c’était long. C’est long. À la fin j’écrivais semelle.

J’ai plus de place alors au rev`, { avec: ["anselme"], si: "nine-ecrit" }],
    ["bernard", "arbre", "drole", true, `C’est Nine, et papa écrit. L’arbre de la place a une nouvelle branche !

C’est moi qui l’ai vue la première. Je lui ai donné un nom : Bernard. Tomaz a demandé qui s’appelait Bernard, l’arbre ou la branche.

C’est la branche. L’arbre, il a déjà un nom, mais il ne veut pas le dire.`, { attendre: 2 }],
    ["une-botte", "longue-nage", "question", true, `C’est Nine. Tu as nagé {km} m, c’est ton plus loin !

Est-ce que tu ouvres les yeux sous l’eau ? Moi oui. J’ai vu une botte.

C’est important, parce que Papa dit que c’était un poisson.`, { choix: [
      ["ouverts", "Ouverts", "Tu ouvres les yeux sous l’eau, tu l’as dit ! Si tu vois la botte, elle est à moi."],
      ["fermes", "Fermés", "Tu fermes les yeux sous l’eau, tu l’as dit. C’est pas grave, je te dirai ce qu’il y a."],
    ] }],
    ["courage", "grande-ombre", "tendre", false, `C’est Nine. Le grand monstre est parti. Moi j’ai pas eu peur.

Dans le refuge, il fait noir et tout le monde chuchote. Marthe me tenait la main, très fort. Sa main tremblait. Alors je lui ai prêté mon caillou, celui qui s’appelle Courage.

Elle l’a encore. Je vais pas lui redemander.`, { avec: ["marthe"] }],
    ["une-vache", "fois-muscu", "drole", true, `C’est Nine. Tu as fait {n} fois de la musculation.

J’ai fait la liste de ce que tu peux porter, je crois. Une poule, facile. Un veau. Papa. Et une vache, mais pas longtemps.

Marthe dit que pour la vache, on demande d’abord à la vache.`, { avec: ["marthe"] }],
    ["un-chapeau", "debut", "drole", true, `C’est Nine. C’est papa qui tient la plume.

Il dit que tu as fait {n} séances depuis que le puits marche. J’ai demandé si c’était beaucoup. Il a dit que c’était un début. J’ai demandé combien ça dure, un début. Il réfléchit encore.

Moi, j’ai fait ton portrait dans la terre, avec un bâton. J’ai pas su pour les cheveux, alors tu as un chapeau.`, { si: "peu-de-seances" }],
    ["les-plumes", "fois-badminton", "drole", true, `C’est Nine. Tu as joué {n} fois au badminton, et papa dit que la balle a des plumes.

J’ai demandé à qui elles étaient. Il ne sait pas. Alors j’ai cherché un oiseau pour lui demander. Il est parti avant la fin de la question.

C’est louche.`],
    ["ma-pierre", "rempart-pierre", "tendre", false, `C’est Nine. Le rempart est en pierre, maintenant !

J’ai choisi la mienne. Elle est tout en bas, près de la porte, elle ressemble à un pain. Lison dit que non, mais elle a pas bien regardé.

La tienne est juste à côté. Elle est plate. Comme ça, si tu as quelque chose dans les mains, tu peux le poser.`, { avec: ["lison"] }],
    ["des-cheveux", "an-nine", "drole", true, `C’est Nine. Ça fait un an que je suis au village, alors papa m’a laissée monter tout en haut de la tour !

De là-haut, les gens ont pas de jambes. Ils ont juste des cheveux. Marthe, c’est un chapeau. J’ai crié bonjour, et tout le monde a cherché par terre.

Maintenant, je sais pourquoi papa trébuche. En bas, c’est plein de pieds.`, { si: "tour" }],
  ],
};
return { default: defaut };
  })();
  M["memoire/lettres/thais.mjs"] = (() => {
// Thaïs : forgeronne. Elle parle fort et entend de travers. Elle dit ce qu’elle pense, y compris quand elle a eu peur.
const defaut = {
  id: "thais",
  mot: `BONJOUR ! Pardon. Bonjour.

C’est l’enclume, je n’entends pas toujours si je crie. Je l’ai posée là, elle ne bougera plus.`,
  lettres: [
    ["crochet", "bati-forge", "tendre", false, `La forge est finie depuis le {date} ! J’ai un vrai foyer.

Avant, je travaillais dehors, et quand il pleuvait, je m’arrêtais. Le premier jour, j’ai fait un crochet, pour voir. Il est tordu. Je l’ai planté à l’entrée quand même.

J’en ai forgé de bien plus beaux depuis. Tout le monde pend sa veste au premier.`, { attendre: 8 }],
    ["gertrude", "charge", "drole", true, `En musculation, tu soulevais {a} kg il y a quelques mois. Maintenant, c’est {b} !

Mon plus gros marteau s’appelle Gertrude. C’est la plus lourde de la forge, et elle le sait. Je lui ai annoncé ton chiffre avec beaucoup de précautions.

Elle est tombée de l’étagère. Je suis presque sûre que c’est un hasard.`],
    ["deux-creux", "an-thais", "tendre", false, `Un an que mon enclume est posée ici. C’était le {date}.

Quand j’étais petite, on changeait de ville chaque hiver. On démontait la forge, on la remontait ailleurs. Je n’avais jamais eu le temps d’user un sol.

Regarde devant l’enclume : il y a deux creux. Ce sont mes pieds.`],
    ["bonjour-clou", "fois-combat", "drole", true, `Tu as fait {n} séances de sport de combat ! On m’a expliqué qu’on se salue avant, et après aussi.

Moi, mes clous, je leur tape dessus sans prévenir. Ça m’a gênée. Depuis ce matin, je leur dis bonjour.

J’en ai cent douze à faire. Je n’ai pas beaucoup avancé.`],
    ["un-clou", "allure", "fier", false, `En courant, tu as gagné {n} secondes par kilomètre en quelques mois !

Les gens vont te dire que ce n’est rien, quelques secondes. Moi, je passe ma vie à les attendre. Un clou qu’on sort du feu trop tôt se fend. Trop tard, il brûle. Entre les deux, il y a juste ça.

Quand quelqu’un en trouve {n} quelque part, je pose mon marteau.`],
    ["la-porte", "grande-ombre", "inquiet", false, `Le grand monstre est passé le {date}, et j’ai encore les bras qui tremblent.

Au refuge, c’est moi qui tiens la porte. J’ai mis l’épaule et j’ai poussé de toutes mes forces, sans savoir s’il y avait quelqu’un de l’autre côté. Personne ne parlait.

Au bout d’un moment, j’ai senti deux petites mains contre mon dos. C’était Nine. Elle poussait aussi. On a tenu comme ça jusqu’au bout.`],
    ["marteau-prete", "compte-25", "court", false, `Vingt-cinq séances ! Je voulais t’offrir quelque chose en fer, mais tout ce que je fais pèse une tonne.

Alors j’ai gravé un petit trait sur mon marteau préféré. Il le portera pour toi.`],
    ["un-maillon", "fois-velo", "drole", true, `Tu as fait du vélo {n} fois depuis {mois} ! On m’a expliqué comment ça avance : une chaîne, des dents, et ça tourne.

J’ai voulu forger un maillon, pour voir. Un seul. J’y ai passé la matinée et je l’ai montré à tout le monde.

Ensuite, on m’a dit qu’il en fallait plus de cent. Je suis allée m’asseoir.`],
    ["le-sol", "fois-corps", "drole", true, `Tu as fait {n} séances de renforcement sans rien porter d’autre que toi ! Moi, sans mon marteau, je ne sais pas quoi faire de mes mains.

J’ai essayé quand même. J’ai poussé le sol, comme on m’a montré. Il n’a pas bougé. J’ai insisté. Au bout d’un moment, c’est moi qui étais couchée.

Il est solide, ce sol. Tu peux me croire, c’est mon métier.`],
  ],
};
return { default: defaut };
  })();
  M["memoire/lettres/odile.mjs"] = (() => {
// Odile : messagère. Elle marche beaucoup et s’intéresse aux gens plus qu’aux chiffres. Des pommes dans les poches.
const defaut = {
  id: "odile",
  mot: `Je ne fais que passer. J’ai une pomme, une lettre pour quelqu’un d’autre, et mal nulle part.

S’il reste de la soupe, je peux passer lentement.`,
  lettres: [
    ["pommiers", "cumul-velo", "tendre", false, `Tu as fait plus de {n} km à vélo depuis {mois}. C’est plus que ma tournée.

Moi, je la fais à pied, avec le sac. Je connais chaque banc et chaque chien. Toi, tu dois passer trop vite pour qu’ils aient le temps d’aboyer.

Si un jour tu t’arrêtes, regarde derrière les murs, du côté du soleil. Il y a souvent un pommier. À vélo, on doit voir par-dessus.`],
    ["la-pluie", "an-odile", "tendre", false, `Il y a un an, le {date}, j’étais de passage.

On m’a proposé une assiette, puis un lit. Le lendemain, il pleuvait. Depuis, quand on me demande, je dis que j’attends que ça se calme.

Il a fait beau tout le mois. Personne ne me l’a fait remarquer. Ils sont gentils, ici.`],
    ["bonne-porte", "velo-retrouve", "tendre", false, `Tu as repris le vélo {jour}, après plusieurs mois.

Chez les messagers, on garde les lettres qu’on n’a pas pu remettre. J’en avais une depuis longtemps, la maison était vide. Je l’ai ressortie du sac ce matin et j’ai retenté ma chance.

Il y avait de la lumière. La dame l’a lue sur le pas de la porte. Elle a dit : « Elle arrive très bien. »`],
    ["volets", "soir", "tendre", false, `Tes séances, c’est souvent après vingt heures.

C’est l’heure où je rentre de tournée, d’un village à l’autre. Les volets se ferment les uns après les autres, et il y a une odeur de soupe à chaque porte, jamais la même.

Ça me fait plaisir de savoir que je ne suis pas la dernière à rentrer.`],
    ["flaques", "fois-marche", "drole", true, `Tu as marché {n} fois depuis {mois}. J’ai demandé aux portes ce qu’on en pensait.

Marthe dit que c’est bon pour les idées. Joren dit que c’est mauvais pour les seaux. Nine demande si tu as marché dans des flaques.

C’est la seule vraie question, je trouve. J’ai répondu que oui, sûrement, et elle a eu l’air soulagée.`, { avec: ["nine"] }],
    ["pommes-four", "automne", "recette", false, `C’est l’automne et j’ai onze pommes dans les poches. Voilà ce que j’en fais.

Creuse le cœur. Mets à la place une noix de beurre, une cuillère de miel, quelques noisettes. Au four, quarante minutes, à 180 °C. La peau se fend, c’est normal. Mange-les tièdes.

Garde les pépins. Moi, je les sème au bord des routes. J’ai déjà revu trois arbres.`],
    ["ah-oui", "habitude-velo", "fier", false, `Le {date}, ta première sortie de {km} km à vélo, c’était une grande nouvelle. Depuis, il y en a eu {n} autres.

Une grande nouvelle, on pose ses outils pour l’entendre. Hier, j’ai dit au puits que tu avais encore roulé loin. On m’a répondu : « Ah oui, bien sûr », sans lever la tête.

J’en étais fière tout le reste de la journée.`],
    ["la-mousse", "fois-rando", "tendre", false, `Tu as fait {n} randonnées depuis {mois}. Moi, en tournée, je prends la route. Mais quand rien ne presse dans le sac, je prends le sentier.

L’autre jour, j’ai trouvé un coin de mousse où quelqu’un s’était assis. Elle n’était pas encore relevée.

J’ai fait comme si c’était toi. Je me suis assise à côté.`],
  ],
};
return { default: defaut };
  })();
  M["memoire/lettres/solene.mjs"] = (() => {
// Solène : guérisseuse, tête en l’air. Elle parle d’odeurs et de tisanes ratées. Jamais un mot sur la santé, jamais un conseil.
const defaut = {
  id: "solene",
  mot: `J’ai suivi une odeur de menthe et je suis arrivée ici.

Je cherche une étagère, un peu de soleil, et quelqu’un qui finirait mes tisanes.`,
  lettres: [
    ["renard-assis", "fois-yoga", "drole", true, `Tu as fait {n} séances de yoga, alors j’ai essayé. J’ai étalé un drap au milieu de mes herbes et j’ai fermé les yeux.

Au bout d’une minute, j’ai senti le thym à gauche, la menthe à droite, et quelque chose que je ne connaissais pas. J’ai rouvert les yeux. C’était le renard, assis en face de moi, les paupières closes.

Il est bien meilleur que moi.`],
    ["des-tasses", "bati-infirmerie", "tendre", false, `L’infirmerie est finie depuis le {date}. Personne n’est venu.

J’avais préparé trois lits, des bocaux et un petit rideau. Le premier jour, je me suis inquiétée. Le deuxième, j’ai compris que c’était une bonne nouvelle.

Alors j’ai enlevé le rideau et j’ai sorti des tasses. Maintenant, il y a du monde tous les après-midi. Ils viennent s’asseoir, et ils parlent.`, { attendre: 8 }],
    ["avant-soleil", "matin", "tendre", false, `Tes séances, c’est souvent avant huit heures.

C’est le moment où je coupe les herbes. Elles sentent plus fort avant le soleil. Il n’y a pas un bruit, juste mes ciseaux.

Je pensais être seule debout à cette heure-là. Je suis contente de m’être trompée.`],
    ["thym-orange", "hiver", "recette", false, `C’est l’hiver, et j’ai enfin une tisane que tout le monde finit. Je te la donne.

Une branche de thym, un morceau d’écorce d’orange, une cuillère de miel. Verse de l’eau très chaude, couvre, attends cinq minutes. Retire le thym avant de boire, sinon on en a plein les dents.

Ça ne soigne rien du tout. C’est juste bon.`],
    ["bocal-feuilles", "depuis-moi", "tendre", false, `Tu as fait {n} séances depuis que je suis au village. Pour chacune, j’ai mis une feuille dans un bocal.

J’ai pris ce que j’avais sous la main : du laurier, de la sauge, une feuille de chêne tombée dedans toute seule. Ça ne se boit pas et ça ne sert à rien.

Mais quand j’ouvre, ça sent tous les jours à la fois.`],
    ["les-pierres", "habitude-marche", "fier", false, `Le {date}, {km} km de marche, c’était nouveau pour toi. Depuis, tu l’as fait {n} autres fois.

Pour aller chercher la sauge, je prends un sentier qui m’a paru long, au début. Je comptais les pierres pour passer le temps. Il y en avait deux cent six.

La semaine dernière, je suis arrivée à la sauge et je n’avais rien compté.`],
    ["sous-la-neige", "fois-neige", "tendre", false, `{N} sorties dans la neige depuis {mois}.

Quand il neige ici, on croit que tout est fini dans mes plates-bandes. Je m’agenouille et je gratte un peu. Dessous, le thym est toujours vert. Il a même gardé son odeur.

J’en ai un brin dans ma poche. De temps en temps, je le froisse, et je pense à toi là-haut.`],
    ["la-menthe", "an-solene", "tendre", false, `Un an que je suis au village, depuis le {date}.

Au début, je gardais mon sac prêt, près de la porte. On a toujours besoin de quelqu’un comme moi quelque part. Puis j’ai eu un pied de menthe à replanter, et pas de pot.

Elle a pris tout le sac. Je ne peux plus partir. Il faudrait la déranger.`],
  ],
};
return { default: defaut };
  })();
  M["memoire/lettres/cyprien.mjs"] = (() => {
// Cyprien : marchand, beau parleur. Il estime tout, ne propose jamais rien à acheter, et s’attache sans l’avouer.
const defaut = {
  id: "cyprien",
  mot: `Cyprien, marchand. Étoffes, casseroles, cartes presque exactes.

Je m’installe jusqu’à demain. Après, on verra bien.`,
  lettres: [
    ["deux-mules", "cumul-pied", "drole", true, `Permets-moi une estimation. C’est mon métier.

J’ai additionné tout ce que tu as fait à pied depuis {mois} : plus de {n} km. J’ai voulu vérifier sur ma balance. Elle n’a pas bougé, mais j’aime bien la sortir.

Un marchand ordinaire t’en offrirait deux mules et un tapis. Moi, je ne t’en offre rien, par respect. C’est la première fois de ma carrière.

Si quelqu’un monte à trois mules, viens me voir avant de dire oui.`],
    ["une-adresse", "bati-marche", "tendre", false, `J’ai une adresse ! Le marché est fini.

Pendant trente ans, j’ai vendu sur une charrette qui grince. Depuis le {date}, j’ai une toile rayée au-dessus de la tête, un comptoir et un clou pour mon chapeau.

Le premier jour, j’ai tout rangé par prix. Le lendemain, par couleur. Puis Lison a demandé le sel et on l’a cherché à deux jusqu’au soir.

La charrette est garée derrière. Elle ne grince plus, forcément. Certains soirs, je vais la pousser un peu, pour l’entendre.`, { attendre: 8, avec: ["lison"] }],
    ["l-etalage", "sports", "question", false, `{N} sports différents : j’ai fait l’inventaire de tes séances. C’est un bel étalage.

Moi, j’ai vendu des tapis, des casseroles, des cartes fausses et, une fois, un puits qui n’était pas à moi. On m’a souvent demandé de choisir. Je n’ai jamais su répondre.

Et toi, s’il fallait n’en garder qu’un, tu saurais lequel ? Moi, ça fait trente ans que j’y réfléchis.`, { choix: [
      ["un", "Oui, je sais lequel", "Tu saurais quel sport garder, m’as-tu dit. Moi, j’ai essayé avec les tapis. J’en ai gardé neuf."],
      ["tous", "Non, je garde tout", "Tu garderais tous tes sports, m’as-tu dit. Depuis, je ne trie plus mes tapis. C’est reposant."],
    ] }],
    ["demain", "an-cyprien", "tendre", false, `Un an que je dis que je repars demain. Je suis arrivé le {date}.

J’ai fait mes comptes. J’ai vendu moins ici que partout ailleurs. J’ai beaucoup donné et, plus grave, j’ai oublié de me faire payer. Un marchand sérieux s’en irait.

Je me suis assis pour y réfléchir. Quelqu’un m’a apporté un bol sans me demander si j’avais faim. J’avais faim.`],
    ["la-fenetre", "jour-fixe", "tendre", false, `Le {jour}, c’est ton jour. Presque toutes les semaines, depuis trois mois.

J’observe, c’est la moitié du métier. J’ai connu une boutique qui n’ouvrait qu’un jour sur sept. Les gens faisaient le détour, parce qu’ils savaient lequel.

Le {jour}, maintenant, je mets ma chaise du côté de la route. Je ne vends rien ces heures-là. Je suis très bien.`],
    ["la-balle", "fois-raquette", "drole", true, `{N} séances avec une raquette ! J’ai voulu comprendre l’affaire.

On te lance une balle. Tu la renvoies aussitôt. L’autre aussi. Et à la fin, personne ne la garde. Trente ans de commerce, et j’ai toujours gardé ce qu’on me lançait.

Hier, j’ai essayé contre un mur, avec une louche. J’ai perdu. Le mur ne négocie pas.`],
    ["trois-cents-tapis", "fois-tapis", "drole", true, `{N} séances sur un tapis de course depuis {mois} ! Je suis marchand de tapis. J’ai des questions.

J’en ai vendu trois cents. J’ai juré qu’ils étaient souples, solides, et même que l’un d’eux volait. Aucun n’a jamais avancé.

Hier, j’en ai déroulé un et je suis monté dessus. J’ai attendu une heure. J’aurais dû demander qui, des deux, devait commencer.`],
    ["au-milieu", "compte-75", "fier", false, `Soixante-quinze séances. On fête cinquante, on fêtera cent, et entre les deux, personne ne dit rien. C’est dommage.

Sur un étal, on met devant ce qui brille. Au fond, on cache ce qui ne part pas. Au milieu, il y a les choses solides, celles qu’on garde toute la vie. Personne ne les regarde.

Moi, si. Soixante-quinze. C’est de la belle marchandise.`],
  ],
};
return { default: defaut };
  })();
  M["memoire/lettres/sacha.mjs"] = (() => {
// Sacha : tout est un jeu. Aucun genre quand Sacha parle de soi, ni quand on parle de Sacha.
const defaut = {
  id: "sacha",
  mot: `Règle numéro un : c’est moi qui pends les lanternes.

Règle numéro deux : on peut changer la règle numéro un, mais il faut courir plus vite que moi.`,
  lettres: [
    ["contre-personne", "fois-equipe", "drole", true, `{N} séances en équipe ! Ici aussi, on a une équipe : Nine, Joren, l’âne et moi.

On a un ballon, deux seaux pour faire le but et quatorze règles. La quatorzième dit qu’on peut changer les treize autres.

Hier, on a gagné contre personne. C’était serré. L’âne a marqué.`],
    ["la-lanterne", "an-sacha", "tendre", false, `Un an que je suis au village, depuis le {date}. C’est long, pour moi.

D’habitude, je joue, on rit, et je repars avant qu’on connaisse tous mes tours. Ici, on les connaît. Isaure redresse ma lanterne, je la repenche, on ne se dit rien.

Avant-hier, j’ai oublié de la pencher. Au matin, elle était de travers. Ce n’était pas moi.`],
    ["le-trac", "bati-scene", "inquiet", false, `La scène est finie depuis le {date}, et j’ai le trac. Moi !

Je fais des grimaces à tout le monde depuis toujours. Mais là, c’est en hauteur, et quand je monte, les gens se taisent. Je ne savais pas que ça ferait ça.

Hier soir, j’y ai joué devant personne, pour m’habituer. Demain, j’essaie avec Nine. Elle rit même quand ce n’est pas fini.`, { attendre: 3 }],
    ["la-feuille", "fois-grimpe", "drole", true, `Tu as grimpé {n} fois ! Je me demande toujours ce qu’on fait, une fois là-haut.

Moi, sur le toit, je reste et je regarde les gens par-dessus. Tomaz a une feuille coincée dans les cheveux depuis trois jours.

De là-haut, on ne voit qu’elle. J’attends le quatrième jour avec impatience.`],
    ["galets", "depuis-moi", "tendre", false, `Depuis que je suis là, tu as fait {n} séances. J’ai lancé un galet dans le lac pour chacune.

Ça a fait des ronds, et puis plus rien. Il n’y a rien à voir, si tu passes. Mais c’était joli {n} fois.`],
    ["les-ombres", "fete-lanternes", "recette", true, `La nuit des lanternes est passée ! Voici un jeu pour la refaire chez toi.

Éteins tout, sauf une petite lumière. Quelqu’un fait une ombre avec ses mains sur le mur, les autres devinent. Pas de points. Qui trouve fait la suivante.

Au village, on a eu un lapin, une théière et une ombre de Joren que personne n’a trouvée. C’était un seau.`],
    ["quatre-jeux", "courtes", "drole", true, `{N} séances de vingt minutes ou moins en deux mois. C’est la bonne durée !

Mes meilleurs jeux durent cinq minutes. Après, quelqu’un a faim. Vingt minutes, c’est donc quatre jeux. J’espère que tu changes de chapeau entre chaque.`],
    ["le-public", "fois-glisse", "drole", true, `{N} séances de glisse depuis {mois} ! Moi aussi, j’ai une planche. J’ai trouvé une pente et un coussin.

La planche est partie la première. Le coussin a suivi. Moi, j’étais encore en haut, à saluer le public.

Le public, c’était l’âne. Il a regardé la planche jusqu’en bas. Je crois qu’il l’a préférée.`],
  ],
};
return { default: defaut };
  })();
  M["memoire/lettres/basile.mjs"] = (() => {
// Basile : aubergiste, grosse voix. Ses histoires grossissent, ses silences aussi. Jamais d’alcool.
const defaut = {
  id: "basile",
  mot: `Vous êtes combien ? Bon. Je sors la grande marmite.

Et une chaise de plus. On ne sait jamais.`,
  lettres: [
    ["debout", "an-basile", "tendre", false, `Un an que je tiens l’auberge. Le premier soir, le {date}, j’avais trois couverts et vingt chaises.

J’ai fait du bruit avec les casseroles, pour qu’on croie qu’il y avait du monde.

Hier, tout était pris. J’ai mangé debout, contre la porte de la cuisine, avec une assiette que je tenais à la main. Je ne sais plus ce qu’il y avait dedans. J’espère que c’était bon.`],
    ["la-riviere", "longue-velo", "drole", true, `{km} km à vélo, ta plus longue sortie ! Je l’ai racontée hier soir à l’auberge.

J’avoue que j’en ai ajouté un peu. Au dessert, tu traversais une rivière à la nage en portant ton vélo. Ruben a voulu savoir laquelle. J’ai resservi de la soupe.

Le vrai chiffre me plaît beaucoup aussi. Je le garde pour les gens sérieux.`],
    ["pommes-de-terre", "fete-table", "recette", false, `La grande table est rangée. On m’a demandé trois fois la salade de pommes de terre, alors voilà.

Un kilo de pommes de terre, cuites avec la peau dans l’eau salée. Épluche-les chaudes, coupe-les, et verse tout de suite trois cuillères de vinaigre. C’est là que tout se joue : froides, elles ne le boivent plus. Ensuite de l’huile, de la moutarde, une échalote, du persil.

On la mange tiède. Le lendemain, elle est encore meilleure.`, { attendre: 2 }],
    ["l-ardoise", "semaines", "fier", false, `Sur mon ardoise, j’ai tracé {n} barres : une pour chaque semaine où tu as bougé depuis le début. On m’a donné le compte, je l’ai recopié.

D’habitude, une ardoise, c’est ce que les gens me doivent. Je l’efface quand c’est réglé.

Celle-là, je ne sais pas quand je suis censé l’effacer. Je l’ai mise en haut, là où le torchon ne va pas.`],
    ["ta-place", "seize", "question", false, `Nous voilà seize au village. J’ai compté seize bols et seize chaises, et pour une fois, ça tombait juste.

J’ai donc rangé celle que j’ajoute toujours, au cas où. Je suis allé jusqu’à la réserve. Puis je suis revenu la remettre.

Dis-moi : tu t’assieds plutôt près de la porte, ou près de la marmite ?`, { choix: [
      ["porte", "Près de la porte", "Ta place est près de la porte, comme tu m’as dit. J’ai bouché le courant d’air."],
      ["marmite", "Près de la marmite", "Ta place est près de la marmite, comme tu m’as dit. C’est aussi la mienne, on se serrera."],
    ] }],
    ["un-couvert", "retour", "court", true, `J’ai su pour ta séance de {jour}. J’ai mis un couvert de plus.

Il y a de la soupe et du fromage. Personne ne te posera de questions. Moi si, mais au dessert.`],
    ["la-nappe", "ensemble", "tendre", false, `{N} séances à plusieurs en deux mois.

À l’auberge, je sais quand une table se connaît bien. Au début, ils se passent le sel en disant s’il te plaît. Plus tard, ils le prennent dans l’assiette du voisin.

Je n’écoute pas ce qu’on se dit. Je regarde la nappe, quand ils sont partis. Les belles soirées, elle est bonne à laver.`],
    ["le-tour-de-la-salle", "fois-multi", "drole", true, `{N} séances avec plusieurs sports à la suite ! À l’auberge, ça s’appelle une entrée, un plat et un dessert.

Alors hier, j’ai mangé la soupe, je me suis levé, j’ai fait le tour de la salle en courant, et je suis revenu pour le fromage.

Au troisième tour, on m’a apporté l’addition. À moi. Dans mon auberge.`],
    ["la-soupe-de-deux-heures", "midi", "tendre", false, `Tes séances, c’est souvent à l’heure du déjeuner. Je suis aubergiste, j’ai dû m’asseoir.

À midi, chez moi, on noue sa serviette et on ne parle plus. Alors j’ai réfléchi, et j’ai inventé la soupe de deux heures. C’est celle de midi, qui a attendu. Elle est meilleure.

Il y en a toujours un bol sous une assiette. On sait que c’est le tien.`],
    ["jour-de-fermeture", "repos", "drole", true, `Tu te reposes, ces jours-ci. J’ai voulu faire pareil. J’ai fermé l’auberge.

À dix heures, j’avais recompté les cuillères. À onze heures, j’ai mis mon tablier, juste pour voir. À midi, il y avait une omelette pour neuf.

J’espère que tu t’y prends mieux que moi.`],
  ],
};
return { default: defaut };
  })();
  M["memoire/lettres/gil.mjs"] = (() => {
// Gil : pêcheur. Il parle bas, il écoute, il reconnaît les gens à leur bruit.
const defaut = {
  id: "gil",
  mot: `La barque est à moi. J’espère qu’elle ne gêne pas.

Le lac fait un bruit que je ne connaissais pas. Je reste un peu pour l’écouter.`,
  lettres: [
    ["pas-merci", "retour", "drole", true, `{Jour}, j’étais sur l’eau. J’ai entendu quelque chose et j’ai posé la rame. C’était toi, qui reprenais.

Je reconnais tout le monde au bruit. Joren, c’est deux seaux qui se cognent. Lison, on l’entend avant de la voir. Toi, je ne sais pas l’expliquer, mais je ne me trompe jamais.

J’avais un poisson au bout de la ligne. Je l’ai relâché, pour marquer le coup. Il n’a pas dit merci.`, { avec: ["joren", "lison"] }],
    ["canards", "mois-nage", "drole", true, `En {mois} l’an dernier, tu nageais environ {a} m à chaque fois. Cette année, c’est {b}.

J’ai fait le trajet en barque. Le premier chiffre m’a mené à l’île aux sapins. Le deuxième, bien après. Je n’y vais jamais, à cause des canards. Ils ont mauvais caractère.

J’y suis allé quand même. Ils n’ont pas changé.`],
    ["sous-l-eau", "fois-nage", "tendre", false, `Tu as nagé {n} fois depuis {mois}. Je peux donc te parler de quelque chose.

Les gens disent que l’eau est silencieuse. C’est faux, elle est pleine de petits bruits. Seulement, il faut avoir les oreilles dedans.

J’ai essayé d’en parler à Joren. Lui, il connaît l’eau des seaux. Ça me fait plaisir que quelqu’un d’autre sache.`],
    ["trois-fois", "an-gil", "drole", true, `Un an que ma barque est là. Je suis arrivé le {date}. On m’avait demandé combien de temps je restais, et j’avais dit : jusqu’à ce que ça morde.

Ça a mordu trois fois. Je n’en ai parlé à personne.

Garde-le pour toi.`],
    ["moitie-de-banc", "repos", "court", false, `Tu te reposes, ces jours-ci. Le lac aussi, il est tout plat.

J’ai coupé mon pain en deux, et j’ai une moitié de banc.`],
    ["a-quoi", "cumul-heures", "question", false, `Plus de {n} heures de sport depuis {mois}. J’ai dû en passer autant au bout du ponton.

On me demande souvent à quoi je pense, tout ce temps. Au début, je pensais à ce que j’avais à faire. Puis à des gens. Maintenant, il y a des matins où je ne pense à rien, et j’entends les gouttes tomber de la ligne.

Et toi, en bougeant, tu penses à quoi ?`, { choix: [
      ["tout", "À plein de choses", "Tu penses à plein de choses en bougeant, m’as-tu dit. Je t’en donne une de plus : le lac est beau."],
      ["rien", "À rien du tout", "Tu ne penses à rien en bougeant, m’as-tu dit. On est deux. C’est déjà beaucoup."],
    ] }],
    ["plus-petit", "longue-nage", "court", false, `{km} m. Tu n’avais jamais nagé aussi loin.

J’ai regardé le lac un bon moment, après. Il m’a paru plus petit.`],
    ["le-chemin-long", "fois-bateau", "tendre", false, `{N} sorties sur l’eau depuis {mois}. Alors tu connais ça, toi aussi.

On pose le pied par terre, et la terre bouge encore un peu. Ça dure le temps de rentrer. Les gens croient qu’on marche de travers.

Moi, je prends le chemin le plus long, pour que ça dure.`],
    ["la-barque-seche", "nage-retrouvee", "tendre", false, `Tu as repris la natation {jour}, après plusieurs mois.

Quand je remets la barque à l’eau au printemps, elle fuit. Le bois a séché, il y a du jour entre les planches. Je ne répare rien. Je la laisse flotter. Au bout d’un moment, le bois gonfle et tout se referme.

On me demande souvent mon secret. C’est l’eau.`],
  ],
};
return { default: defaut };
  })();
  M["memoire/lettres/maia.mjs"] = (() => {
// Maïa : musicienne, vingt ans. Elle entend du rythme partout et ne finit pas ses chansons.
const defaut = {
  id: "maia",
  mot: `J’ai suivi la route en jouant, et elle s’arrêtait chez vous.

Il me manque la fin d’une chanson. Elle est peut-être par ici.`,
  lettres: [
    ["la-musique-te-suivra", "fois-danse", "tendre", false, `Tu as dansé {n} fois depuis {mois}.

Moi, je joue, mais je ne danse pas. Quand on tient l’instrument, on regarde les pieds des autres. Il y a des gens qui arrivent un peu avant la note, et des gens un peu après. J’attends les uns, je rattrape les autres.

Si tu danses ici un jour, ne t’occupe pas de la musique. C’est moi qui te suivrai.`],
    ["onze-couplets", "an-maia", "tendre", false, `Un an ici, depuis le {date}, et je n’ai toujours pas fini ma chanson.

J’ajoute un couplet quand quelqu’un arrive. J’en change un quand quelqu’un change. Le tien, je l’ai recommencé quatre fois. Dans le premier, je décrivais ton allure sans l’avoir jamais vue.

Maintenant, il n’y a plus que deux lignes. Je les chante souvent.`],
    ["l-air-de-rien", "repos", "drole", true, `Tu te reposes, alors j’ai fait pareil. J’ai posé le luth sur une chaise.

Au bout d’une heure, quelque chose jouait encore. Une toile dans le vent, un seau qu’on pose, quelqu’un qui tousse. J’ai tout noté.

C’est mon meilleur morceau, et je n’y suis pour rien.`],
    ["grenouille", "depuis-moi", "drole", true, `Tu as fait {n} séances depuis que je suis là, et je voudrais le mettre dans une chanson.

J’ai cherché une rime tout l’après-midi. J’ai trouvé « grenouille ». Ça ne rime pas, mais elle est arrivée pendant que je cherchais, alors je la garde.

Le refrain parle donc de toi et d’une grenouille. Tout le village le chante déjà.`],
    ["le-la", "moulin-tourne", "drole", true, `Le moulin tourne, et il joue faux. Il grince sur une seule note : un la, un peu trop bas.

Tomaz voulait mettre de la graisse. Je l’ai supplié d’attendre. Tout le village s’est accordé dessus sans le savoir : Lison chante dans ce ton-là, Thaïs tape dans ce ton-là.

S’il le répare, on sonnera tous faux.`, { avec: ["tomaz", "lison", "thais"] }],
    ["la-berceuse", "fois-course", "tendre", false, `Tu as couru {n} fois depuis {mois}. J’ai voulu écrire une musique de course.

J’ai mis des notes partout, très vite, et ça ne ressemblait à rien. Alors je me suis assise au bord du chemin pour écouter quelqu’un courir.

Un pas, un pas, un souffle. Un pas, un pas, un souffle. Je l’ai joué le soir, doucement. Nine s’est endormie.`, { avec: ["nine"] }],
    ["le-soufflet", "fois-rameur", "tendre", false, `{N} séances de rameur depuis {mois}. Je me suis fait expliquer : on tire, on revient, on tire, on revient.

Un soir, dans une ville, j’ai entendu un accordéon. C’était pareil. Tout le monde regardait les doigts. Moi, je regardais le soufflet. C’est quand il revient que la musique respire.

Depuis, dans une chanson, c’est toujours le retour que j’attends.`],
    ["la-corde", "fois-equipe", "tendre", false, `{N} séances en équipe depuis {mois}. Moi, j’ai joué dans un orchestre, une fois. On était six.

Au début, chacun jouait plus fort pour qu’on l’entende. C’était affreux. Puis quelqu’un a cassé une corde. Tout le monde a joué doucement, le temps qu’il la remplace.

C’est le plus beau moment de la soirée. Je ne me souviens pas du reste.`],
  ],
};
return { default: defaut };
  })();
  M["memoire/lettres/anselme.mjs"] = (() => {
// Anselme : le plus âgé, tient le cahier du village. Précis et tendre. Il peut parler de ce qui est écrit avant lui (archives).
const defaut = {
  id: "anselme",
  mot: `Je m’appelle Anselme. J’écris ce qu’on oublierait.

Qui a réparé ce puits ? Je voudrais commencer par là.`,
  lettres: [
    ["la-tache", "premiere-un-an", "tendre", false, `Il y a un an, le {date}, tu faisais ta première séance ici.

Je n’étais pas là. Quelqu’un l’avait notée sur un bout de papier, avec une faute et une tache de soupe. J’ai voulu la recopier au propre, à la première page du cahier.

J’ai essayé deux fois. C’était mieux avec la tache. J’ai collé le papier.`, { archives: true }],
    ["du-doigt", "seuil-un-an", "fier", false, `Ton premier {km} km a un an. C’était le {date}.

J’ai relu la ligne, puis celles d’après. Depuis, tu l’as refait {n} fois.

Je n’ai rien ajouté. J’ai seulement passé le doigt dessus. L’encre est sèche, elle tient bien.`, { archives: true }],
    ["une-page", "nouveau-sport", "question", false, `Tu as essayé un nouveau sport le {date}. J’ai ouvert une page.

En haut, j’ai mis le nom. Dessous, j’écris d’habitude ce que la personne en a pensé, mais je ne sais pas et je ne veux rien inventer.

Alors dis-moi, et j’écris : ça t’a plu, ou tu ne sais pas encore ?`, { choix: [
      ["plu", "Ça m’a plu", "À la page de ton nouveau sport, j’ai écrit « ça m’a plu ». J’aime bien les pages courtes."],
      ["encore", "Je ne sais pas encore", "À la page de ton nouveau sport, j’ai écrit « à voir ». J’ai laissé de la place dessous."],
    ] }],
    ["le-crayon", "complet", "tendre", false, `Le dernier chantier est fini depuis le {date}. Tout est bâti.

J’avais prévu une grande phrase pour ce jour-là. Je suis sorti la chercher. Dehors, Tomaz balayait des copeaux, Marthe se disputait avec une brouette, et quelqu’un demandait ce qu’on mangeait.

Je suis rentré et j’ai écrit ça.`, { attendre: 2 }],
    ["les-blancs", "an-anselme", "tendre", false, `Un an que je tiens ce cahier, depuis le {date}. On croit que j’y écris tout.

Ce n’est pas vrai. Je n’écris pas qui a pleuré, ni pourquoi. Je laisse un blanc, et je sais ce qu’il veut dire.

Il y en a quelques-uns dans tes pages aussi. Je n’ai rien demandé. Ils sont très bien où ils sont.`],
    ["la-mouche", "compte-200", "drole", true, `Deux cents séances. J’en avais compté deux cent une.

J’ai tout relu, page par page, avec mes lunettes, puis sans. La séance en trop était une mouche écrasée.

J’ai corrigé le total. J’ai gardé la mouche. Elle a l’air de courir.`],
    ["la-marge", "mois-course", "fier", false, `En {mois} l’an dernier, tes courses faisaient environ {a} km. Cette année, {b}.

J’ai posé les deux pages côte à côte. Sur l’ancienne, j’écrivais gros, pour que ça remplisse. Sur la nouvelle, j’ai serré les lignes et j’ai fini dans la marge.

Je n’aime pas écrire dans la marge. Cette fois, ça m’a fait plaisir.`],
    ["une-ligne", "fois-marche", "tendre", false, `Tu as marché {n} fois depuis {mois}. Dans le cahier, une marche tient sur une ligne.

J’ai voulu savoir ce qu’il y avait dedans. J’ai pris ma canne et j’ai fait le tour du pré, en notant tout. Une pierre plate. Deux voix. L’odeur du pain. Un moment où je ne pensais à rien.

J’ai rempli quatre pages. Depuis, quand j’écris « une marche », je laisse un peu de blanc autour.`],
  ],
};
return { default: defaut };
  })();
  M["memoire/lettres/index.mjs"] = (() => {
/* Toutes les lettres, et le mot que chacun laisse en arrivant. Une lettre : [nom, situation, ton, chute, texte, options].
   ton : drole, tendre, fier, inquiet, question, recette, desaccord, court. chute : elle finit sur une blague (la moitié au plus, jamais deux de suite).
   options : avec (des habitants qui doivent être là), si (une condition de CONDITIONS), apres (la lettre à laquelle elle répond), archives (il a pu le lire),
   attendre (jours au moins depuis ce qu’elle raconte, quand elle parle du lendemain ou des jours d’après),
   choix (elle pose une question : deux réponses, [id, ce qu’on touche, ce que l’habitant en dit plus tard]). Une lettre sans choix n’attend jamais de réponse. */
const { CADENCE } = M["memoire/regles.mjs"];
const isaure = M["memoire/lettres/isaure.mjs"].default;
const joren = M["memoire/lettres/joren.mjs"].default;
const marthe = M["memoire/lettres/marthe.mjs"].default;
const lison = M["memoire/lettres/lison.mjs"].default;
const tomaz = M["memoire/lettres/tomaz.mjs"].default;
const ruben = M["memoire/lettres/ruben.mjs"].default;
const nine = M["memoire/lettres/nine.mjs"].default;
const thais = M["memoire/lettres/thais.mjs"].default;
const odile = M["memoire/lettres/odile.mjs"].default;
const solene = M["memoire/lettres/solene.mjs"].default;
const cyprien = M["memoire/lettres/cyprien.mjs"].default;
const sacha = M["memoire/lettres/sacha.mjs"].default;
const basile = M["memoire/lettres/basile.mjs"].default;
const gil = M["memoire/lettres/gil.mjs"].default;
const maia = M["memoire/lettres/maia.mjs"].default;
const anselme = M["memoire/lettres/anselme.mjs"].default;

const TOUS = [isaure, joren, marthe, lison, tomaz, ruben, nine, thais, odile, solene, cyprien, sacha, basile, gil, maia, anselme];
const CONDITIONS = Object.freeze({ ecurie: (v) => Boolean(v.batiments.ecurie), tour: (v) => Boolean(v.batiments.tour), "nine-ecrit": (v) => v.moments.some((m) => m.id === "nine-5"), "peu-de-seances": (v, c) => c.ici.length <= 12 });
const MOTS = Object.freeze(Object.fromEntries(TOUS.map((h) => [h.id, h.mot])));
const LETTRES = Object.freeze(TOUS.flatMap((h) => h.lettres.map(([nom, situation, ton, chute, texte, o = {}]) => ({ id: `${h.id}/${nom}`, qui: h.id, situation, ton, chute, texte, avec: o.avec || [], si: o.si || null, apres: o.apres || null, archives: Boolean(o.archives), attendre: o.attendre ?? CADENCE.attendre, choix: (o.choix || []).map(([c, reponse, souvenir]) => ({ id: c, reponse, souvenir })) }))));
/** Ce que la personne a répondu : { id, reponse, souvenir }, ou null si la lettre ou la réponse n’existe pas. */
const reponse = (lettre, choix) => LETTRE[lettre]?.choix.find((c) => c.id === choix) || null;
const LETTRE = Object.freeze(Object.fromEntries(LETTRES.map((l) => [l.id, l])));
return { CONDITIONS, MOTS, LETTRES, reponse, LETTRE };
  })();
  M["memoire/langues/fr.mjs"] = (() => {
/* Le français : la langue d'origine. Les textes sont dans ../lettres, ../textes-bilan.mjs, ../textes-souvenirs.mjs et ../textes-longs.mjs ; ici, ce qui les accorde.
   Chaque langue rend le même paquet : voir en/index.mjs et de/index.mjs. Pur. */
const { HABITANTS } = M["progression/habitants.mjs"];
const { ACCES } = M["memoire/acces.mjs"];
const { LETTRES, MOTS } = M["memoire/lettres/index.mjs"];
const mots = M["memoire/mots.mjs"];
const B = M["memoire/textes-bilan.mjs"];
const L = M["memoire/textes-longs.mjs"];
const { souvenirs } = M["memoire/langues/fr-souvenirs.mjs"];

const { deMois, enChiffres, enLettres, grand } = mots;
const parId = (l, f) => Object.fromEntries(l.map((x) => [x.id, f(x)]));

/* ---------------------------------------------------------------- le bilan */
const compteDe = (n) => `${enLettres(n)} ${n > 1 ? "séances" : "séance"}`;
const liste = (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} et ${xs.at(-1)}`);
const le = (jour) => (jour.endsWith("-01") ? "le 1er" : `le ${Number(jour.slice(8))}`);
/** « un peu plus de huit heures » : juste, sans donner l'air d'un chronomètre. */
function duree(minutes) {
  if (minutes < 55) return `${enChiffres(minutes, 0)} minutes`;
  const h = Math.floor((minutes + 5) / 60), reste = minutes - h * 60, heures = (n) => `${enLettres(n)} ${n > 1 ? "heures" : "heure"}`;
  const plus = `un peu plus ${h === 1 ? "d’" : "de "}${heures(h)}`;
  return reste <= 5 ? heures(h) : reste < 25 ? plus : reste < 37 ? `${heures(h)} et demie` : reste < 45 ? `${plus} et demie` : `presque ${heures(h + 1)}`;
}
const fiche = (x) => B.SPORT[x] || B.GENRE[x];
const avec = ([a, nom]) => (a === "l’" ? `l’${nom}` : `${a} ${nom}`);
const du = ([a, nom]) => ({ la: "de la ", le: "du ", "l’": "de l’", les: "des " })[a] + nom;
const de = ([, nom]) => (/^[aeiouéâ]/.test(nom) ? `d’${nom}` : `de ${nom}`);

const bilan = {
  ...B, duree, liste,
  petit: (t) => t[0].toLowerCase() + t.slice(1),
  longueur: (famille, d) => (famille !== "natation" ? `${enChiffres(d, d < 20 ? 1 : 0)} km` : d < 5000 ? `${enChiffres(d, 0)} m` : `${enChiffres(d / 1000)} km`),
  jour: (jour) => ({ le: le(jour), Le: grand(le(jour)) }),
  ceJour: { le: "ce jour-là" },
  mois: (mois) => ({ mois, Mois: grand(mois), demois: deMois(mois) }),
  compte: (n) => ({ seances: compteDe(n), fois: `${enLettres(n)} fois` }),
  sport: (id, n) => { const f = fiche(id); return { v: f[2], en: f[3], du: du(f), seancesde: `${compteDe(n)} ${de(f)}` }; },
  /** La seule séance du mois. id : le sport, ou null. long : sa distance, écrite. temps : sa durée, écrite. */
  une: (id, long, temps) => ({ une: long ? `une ${B.PLUS_LONGUE[id]} de ${long}` : `une séance${id ? ` ${de(fiche(id))}` : ""}${temps ? ` de ${temps}`.replace("de une", "d’une").replace("de un ", "d’un ") : ""}` }),
  melange: (ids, autres) => ({ liste: liste([...ids.map((x) => du(fiche(x))), ...(autres ? ["d’autres sports"] : [])]), entre: liste([...ids.map((x) => avec(fiche(x))), ...(autres ? ["d’autres sports"] : [])]) }),
  plusDe: (n) => ({ plus: compteDe(n) }),
  plusLong: (id, long) => ({ plus: long, en: fiche(id)[3], En: grand(fiche(id)[3]) }),
  seuil: (famille, x) => ({ quoi: B.SEUIL[famille].replace("{x}", x) }),
  record: (famille) => ({ quoi: B.PLUS_LONGUE[famille] }),
  /** Un sport essayé (neuf) ou retrouvé. id : null quand on ne sait pas le nommer. */
  nouveau: (id, neuf) => ({ nom: id ? avec(fiche(id)) : neuf ? "un nouveau sport" : "un sport que tu connaissais déjà" }),
};

/* ---------------------------------------------------------------- le temps de construction */
/** a et b : la fourchette, en semaines ou en mois. */
function temps({ a, b, mois }) {
  const lettres = (n) => (mois && n === 1 ? "un" : enLettres(n)), nom = (n) => (mois ? "mois" : n > 1 ? "semaines" : "semaine");
  return a === b ? `Environ ${lettres(a)} ${nom(a)} à ton rythme` : `${grand(lettres(a))} à ${lettres(b)} ${nom(b)} à ton rythme`;
}

const defaut = {
  code: "fr", mots, bilan, souvenirs, temps,
  lettres: parId(LETTRES, ({ texte, choix }) => ({ texte, choix })), arrivee: MOTS,
  longs: { VOIX: L.VOIX, premiere: L.PREMIERE, en: L.EN },
  registre: { metier: Object.fromEntries(Object.entries(HABITANTS).map(([id, h]) => [id, h.metier])), caractere: Object.fromEntries(Object.entries(HABITANTS).map(([id, h]) => [id, h.manie])), nine: "Nine arrive", depuis: (date) => `Au village depuis le ${date}` },
  acces: Object.fromEntries(Object.entries(ACCES).map(([id, a]) => [id, a.nom])),
};
return { default: defaut };
  })();
  M["memoire/langues/index.mjs"] = (() => {
/* Une langue : ses nombres et ses dates, ses textes, et les tournures que chaque phrase demande. Les règles, elles, sont les mêmes pour tout le monde :
   la langue ne choisit jamais quelle lettre part ni quel jour devient un souvenir. On garde les identifiants, on écrit la phrase à l'affichage. Pur. */
const fr = M["memoire/langues/fr.mjs"].default;

const LANGUES = { fr, get en() { return M["memoire/langues/en/index.mjs"].default; }, get de() { return M["memoire/langues/de/index.mjs"].default; } };
/** @param {"fr"|"en"|"de"} [code] */
function langue(code = "fr") {
  if (!Object.hasOwn(LANGUES, code)) throw new TypeError(`langue inconnue : ${code}`);
  return LANGUES[code];
}
return { LANGUES, langue };
  })();
  M["memoire/situations.mjs"] = (() => {
/* Quand une lettre a quelque chose de vrai à dire. Chaque situation rend null, ou { v, temoin } :
     v        les valeurs du texte, calculées ici et nulle part ailleurs ;
     temoin   le jour dont la lettre parle : celui qui écrit devait déjà être au village. null : tout le monde peut le savoir.
   v est écrit dans la langue de la personne ; ce qui est vrai ne dépend jamais d'elle.
   rang 1 : cela vient d'arriver. 2 : un anniversaire. 3 : ce qui dure. sport : la lettre part de ce que la personne a fait. Pur. */
const { COMPARER } = M["phrases/faits.mjs"];
const { Atlas, cle, nombre } = M["economie/regles.mjs"];
const { HABITANTS } = M["progression/habitants.mjs"];
const { ARRIVEES } = M["progression/regles.mjs"];
const { chronique, distance } = M["memoire/chronique.mjs"];
const { villageAu } = M["memoire/journal.mjs"];
const { JOURS, nomDuJour } = M["memoire/mots.mjs"];
const { langue: parler } = M["memoire/langues/index.mjs"];

const milieu = (xs) => { const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
/** Tout ce qui est vrai ce jour-là, calculé une fois. relire : on vérifie une lettre déjà reçue. Un fait qui est arrivé plus tôt qu’on ne croyait, parce que d’anciennes
    séances ont été ajoutées, reste un fait : elle n’est pas reprise pour cela. accueil : la personne n’a encore reçu aucune lettre, c’est la première. */
function contexte({ village, seances, complet, jour, relire = false, accueil = false, langue }) {
  const L = parler(langue), v = villageAu(village, jour), c = chronique(seances, { jour, complet }), n = nombre(jour);
  const ici = c.seances.filter((s) => s.jour >= v.ouvert);
  return { parler: L, mots: L.mots, jour, n, v, c, ici, relire, accueil, age: n - nombre(v.ouvert), depuis: L.mots.depuisMois(v.ouvert, jour), jalons: c.jalons.filter((j) => relire || j.jour >= v.ouvert) };
}
const nb = (c, n) => ({ n: c.mots.enLettres(n), N: c.mots.grand(c.mots.enLettres(n)) });
const il = (c, jour) => c.n - nombre(jour);
const recent = (c, jour, jours) => c.relire || il(c, jour) <= jours;
const dernierJalon = (c, test, jours) => c.jalons.findLast((j) => test(j) && il(c, j.jour) <= jours);
const entre = (c, de, a, test = () => true) => c.ici.filter((s) => c.n - s.n >= de && c.n - s.n <= a && test(s));

/* ---------------------------------------------------------------- le sport */
const compte = (combien) => (c) => { const j = c.jalons.findLast((x) => x.type === "compte" && x.combien === combien && recent(c, x.jour, 10)); return j && { v: {}, temoin: j.jour }; };
/** Tant de séances d'un genre depuis l'ouverture, dont une récente. */
const fois = (test, min) => (c) => { const l = c.ici.filter(test); return l.length >= min && (c.relire || l.length <= 100) && il(c, l.at(-1).jour) <= 21 && { v: { ...nb(c, l.length), mois: c.depuis }, temoin: null }; };
const genre = (...g) => (s) => g.includes(s.genre) && !s.plusieurs;
const famille = (f) => (s) => s.famille === f;
/** Un total qui vient de passer un cap : « plus de 500 km ». */
const cap = (mesure, caps, unite) => (c) => {
  let total = 0, passe = null;
  for (const s of c.ici) { const avant = total; total += mesure(s) || 0; for (const x of caps) if (avant <= x * unite && total > x * unite) passe = { x, jour: s.jour }; }
  return passe && recent(c, passe.jour, 14) && { v: { n: c.mots.enChiffres(passe.x), mois: c.depuis }, temoin: null };
};
const TAILLE = { natation: (m) => Math.round(m / 50) * 50 };
const arrondi = (f, x) => (TAILLE[f] || ((k) => Math.round(k)))(x);
/** Le même mois l'an dernier : trois séances de chaque côté, et un cinquième de plus. Une baisse ne rend rien. */
const memeMois = (f) => (c) => {
  if (Number(c.jour.slice(8)) < 15) return null;
  const m = c.jour.slice(0, 7), avant = `${Number(m.slice(0, 4)) - 1}${m.slice(4)}`, du = (k) => c.ici.filter((s) => s.jour.startsWith(k) && s.famille === f && !["tapis", "velo-salle"].includes(s.genre) && distance(s));
  const a = du(avant), b = du(m);
  if (a.length < 3 || b.length < 3) return null;
  const x = arrondi(f, milieu(a.map(distance))), y = arrondi(f, milieu(b.map(distance)));
  return x > 0 && y >= x * 1.2 && { v: { mois: c.mots.moisDe(c.jour), a: c.mots.enChiffres(x, 0), b: c.mots.enChiffres(y, 0) }, temoin: `${avant}-01` };
};
/** Une distance qui était une première, et qui revient : la date de la première, et le nombre depuis. */
const habitude = (f) => (c) => {
  const j = c.jalons.findLast((x) => x.type === "seuil" && x.famille === f && il(c, x.jour) >= 60);
  if (!j || il(c, j.jour) > 330) return null;
  const l = c.ici.filter((s) => s.famille === f && s.debut > j.seance.debut && distance(s) >= j.seuil);
  return l.length >= 6 && l.length <= 60 && il(c, l.at(-1).jour) <= 30 && { v: { date: c.mots.dateDe(j.jour), km: c.mots.enChiffres(j.seuil), ...nb(c, l.length) }, temoin: j.jour };
};
const anciens = (type, de, a, f = null) => (c) => {
  const j = c.jalons.find((x) => x.type === type && (!f || x.famille === f) && il(c, x.jour) >= de && il(c, x.jour) <= a);
  if (!j) return null;
  const l = c.ici.filter((s) => s.famille === j.seance.famille && s.debut > j.seance.debut && distance(s) >= j.seuil);
  return { v: { date: c.mots.dateDe(j.jour), km: j.seuil && c.mots.enChiffres(j.seuil), ...nb(c, l.length) }, temoin: j.jour, depuis: l.length };
};
/** Rien d'aussi long depuis : quelques mètres de plus le surlendemain ne font pas un jalon, mais « ta plus longue » serait faux. */
const plusLoin = (f) => (c) => { const j = dernierJalon(c, (x) => x.type === "plus-loin" && x.famille === f, 10); return j && !c.c.seances.some((s) => s.famille === f && s.debut > j.seance.debut && distance(s) >= j.distance) && { v: { km: c.mots.enChiffres(j.distance, f === "natation" ? 0 : 1), date: c.mots.dateDe(j.jour) }, temoin: j.jour }; };
const retrouve = (f) => (c) => { const j = dernierJalon(c, (x) => x.type === "sport-retrouve" && x.famille === f && x.pause >= 90, 6); return j && { v: { jour: c.mots.nomDuJour(j.jour), Jour: c.mots.grand(c.mots.nomDuJour(j.jour)) }, temoin: j.jour }; };
const heure = (test) => (c) => { const l = entre(c, 0, 60, (s) => typeof s.minute === "number"), bons = l.filter(test); return l.length >= 6 && bons.length >= l.length * 0.7 && { v: {}, temoin: null }; };
const jours = (seances) => new Set(seances.map((s) => s.jour));
/** Les semaines entières d'avant celle-ci : le nombre de jours actifs de chacune. */
function semainesPleines(c, combien) {
  const lundi = nombre(Atlas.lundi(c.jour)), la = jours(c.ici);
  return Array.from({ length: combien }, (_, i) => { const l = lundi - 7 * (i + 1); return { lundi: cle(l), entiere: cle(l) >= c.v.ouvert, jours: Array.from({ length: 7 }, (_, d) => d).filter((d) => la.has(cle(l + d))) }; });
}

/* ---------------------------------------------------------------- le village */
const bati = (id, { niveau = 1, jours: j = 30, vu = true } = {}) => (c) => { const b = c.v.finis.find((x) => x.id === id && x.niveau === niveau); return b && recent(c, b.jour, j) && { v: { date: c.mots.dateDe(b.jour) }, temoin: vu ? b.jour : null }; };
const anniversaire = (qui) => (c) => { const le = c.v.arrivees[qui]; return le && il(c, le) >= 365 && il(c, le) <= 400 && { v: { date: c.mots.dateDe(le) }, temoin: null }; };
/** Une vague de monstres. Il en vient une par semaine : seules les marquantes (journal.mjs) valent une lettre. */
const vague = (test) => (c) => { const a = c.v.attaques.findLast((x) => x.marquante); return a && il(c, a.jour) <= 12 && test(a) && { v: { date: c.mots.dateDe(a.jour) }, temoin: a.jour }; };
const vu = (motif, j) => (c) => { const x = Object.entries(c.v.changes).findLast(([id, le]) => motif.test(id) && recent(c, le, j)); return x && { v: { date: c.mots.dateDe(x[1]) }, temoin: x[1] }; };

const SPORT = [
  ["debut", 1, "Les premières séances depuis l’ouverture", (c) => { const n = c.ici.length; return n >= 2 && n <= 999 && (c.relire || c.accueil || (n <= 12 && il(c, c.ici[0].jour) <= 45)) && { v: nb(c, n), temoin: null }; }],
  ["compte-25", 1, "Vingt-cinq séances", compte(25)], ["compte-50", 1, "Cinquante séances", compte(50)], ["compte-75", 1, "Soixante-quinze séances", compte(75)], ["compte-100", 1, "Cent séances", compte(100)], ["compte-150", 1, "Cent cinquante séances", compte(150)], ["compte-200", 1, "Deux cents séances", compte(200)],
  ["retour", 1, "Une séance après trois semaines ou plus", (c) => { const j = dernierJalon(c, (x) => x.type === "retour" && x.pause >= 21, 6); return j && { v: { jour: c.mots.nomDuJour(j.jour), Jour: c.mots.grand(c.mots.nomDuJour(j.jour)) }, temoin: j.jour }; }],
  ["velo-retrouve", 1, "Le vélo, après trois mois ou plus", retrouve("velo")], ["nage-retrouvee", 1, "La natation, après trois mois ou plus", retrouve("natation")],
  ["nouveau-sport", 1, "Un sport essayé pour la première fois", (c) => { const j = dernierJalon(c, (x) => x.type === "nouveau-sport", 12); return j && { v: { date: c.mots.dateDe(j.jour) }, temoin: j.jour }; }],
  ["longue-marche", 1, "Plus longue marche", plusLoin("marche")], ["longue-course", 1, "Plus longue course", plusLoin("course")], ["longue-velo", 1, "Plus longue sortie à vélo", plusLoin("velo")], ["longue-nage", 1, "Plus longue nage", plusLoin("natation")],
  ["cumul-pied", 1, "Un cap de distance à pied", cap((s) => (["course", "marche"].includes(s.famille) ? s.km : 0), [100, 250, 500, 1000, 1500, 2000, 3000], 1)],
  ["cumul-velo", 1, "Un cap de distance à vélo", cap((s) => (s.famille === "velo" ? s.km : 0), [250, 500, 1000, 2000, 3000, 5000, 7500, 10000], 1)],
  ["cumul-nage", 1, "Un cap de distance à la nage", cap((s) => (s.famille === "natation" ? s.metres : 0), [10, 25, 50, 100, 150, 200], 1000)],
  ["cumul-heures", 1, "Un cap d’heures de sport", cap((s) => s.minutes, [25, 50, 100, 200, 300, 500], 60)],
  ["cumul-montee", 1, "Un cap de montée", cap((s) => s.denivele, [2000, 5000, 10000, 20000, 30000], 1)],
  ["premiere-six-mois", 2, "La première séance, six mois après", anciens("premiere", 178, 200)], ["premiere-un-an", 2, "La première séance, un an après", anciens("premiere", 365, 395)], ["premiere-deux-ans", 2, "La première séance, deux ans après", anciens("premiere", 730, 760)],
  ["seuil-six-mois", 2, "Une première distance en courant, six mois après", anciens("seuil", 178, 200, "course")],
  ["seuil-un-an", 2, "Une première distance en courant, un an après", (c) => { const r = anciens("seuil", 365, 395, "course")(c); return r && r.depuis >= 5 && r; }],
  ["habitude-course", 3, "Une distance de course devenue habituelle", habitude("course")], ["habitude-marche", 3, "Une distance de marche devenue habituelle", habitude("marche")], ["habitude-velo", 3, "Une distance de vélo devenue habituelle", habitude("velo")],
  ["mois-course", 3, "Courir plus loin que le même mois l’an dernier", memeMois("course")], ["mois-marche", 3, "Marcher plus loin que le même mois l’an dernier", memeMois("marche")],
  ["mois-velo", 3, "Rouler plus loin que le même mois l’an dernier", memeMois("velo")], ["mois-nage", 3, "Nager plus loin que le même mois l’an dernier", memeMois("natation")],
  ["fois-muscu", 3, "Des séances de musculation", fois(genre("muscu"), 10)], ["fois-yoga", 3, "Des séances de yoga", fois((s) => ["yoga", "yoga_mobility"].includes(s.sport), 8)], ["fois-marche", 3, "Des marches", fois(famille("marche"), 12)],
  ["fois-course", 3, "Des courses", fois(famille("course"), 15)], ["fois-nage", 3, "Des séances de natation", fois(famille("natation"), 8)], ["fois-danse", 3, "Des séances de danse", fois(genre("danse"), 6)], ["fois-grimpe", 3, "Des séances d’escalade", fois(genre("grimpe"), 6)],
  ["fois-equipe", 3, "Des séances en équipe", fois(genre("equipe"), 6)], ["fois-raquette", 3, "Des séances de raquette", fois((s) => s.genre === "raquette" && s.sport !== "badminton", 6)], ["fois-combat", 3, "Des séances de sport de combat", fois(genre("combat"), 6)],
  ["fois-velo", 3, "Des séances de vélo", fois((s) => s.famille === "velo" && !s.plusieurs, 10)], ["fois-rando", 3, "Des randonnées", fois(genre("rando"), 5)], ["fois-tapis", 3, "Des séances sur un tapis de course", fois(genre("tapis"), 6)], ["fois-corps", 3, "Du renforcement sans matériel", fois(genre("corps"), 8)],
  ["fois-etire", 3, "Des séances pour s’étirer et respirer", fois((s) => ["pilates", "stretching", "taichi", "qigong"].includes(s.sport) && !s.plusieurs, 6)], ["fois-neige", 3, "Des sorties dans la neige", fois(genre("neige"), 3)], ["fois-glisse", 3, "Des séances de patin, de roller ou de planche", fois(genre("glisse"), 5)],
  ["fois-bateau", 3, "Des sorties sur l’eau", fois(genre("bateau"), 5)], ["fois-rameur", 3, "Des séances de rameur", fois(genre("rameur"), 6)], ["fois-cardio", 3, "Des séances de cardio", fois(genre("cardio"), 8)], ["fois-precision", 3, "Des séances où l’on vise", fois(genre("precision"), 5)],
  ["fois-cheval", 3, "Des séances à cheval", fois(genre("cheval"), 5)], ["fois-badminton", 3, "Des séances de badminton", fois((s) => s.sport === "badminton" && !s.plusieurs, 6)], ["fois-multi", 3, "Plusieurs sports à la suite", fois((s) => s.genre === "multi", 3)],
  ["semaines", 3, "Le nombre de semaines où la personne a bougé", (c) => { const n = new Set(c.ici.map((s) => Atlas.lundi(s.jour))).size; return n >= 10 && n <= 100 && c.ici.length && il(c, c.ici.at(-1).jour) <= 10 && { v: nb(c, n), temoin: null }; }],
  ["depuis-moi", 3, "Les séances depuis l’arrivée de celui qui écrit", (c, qui) => { const le = c.v.arrivees[qui], n = le && c.ici.filter((s) => s.jour >= le).length; return n >= 20 && n <= 100 && il(c, c.ici.at(-1).jour) <= 10 && { v: nb(c, n), temoin: null }; }],
  ["une-par-semaine", 3, "Une séance par semaine, depuis deux mois", (c) => { const l = semainesPleines(c, 8), n = l.reduce((t, s) => t + s.jours.length, 0); return l.every((s) => s.entiere) && l.filter((s) => s.jours.length).length >= 7 && n <= 11 && { v: {}, temoin: null }; }],
  ["jour-fixe", 3, "Un jour de la semaine qui revient", (c) => {
    const l = semainesPleines(c, 12), n = l.reduce((t, s) => t + s.jours.length, 0);
    const d = JOURS.map((_, i) => i).sort((a, b) => l.filter((s) => s.jours.includes(b)).length - l.filter((s) => s.jours.includes(a)).length)[0];
    return l.every((s) => s.entiere) && n <= 48 && l.filter((s) => s.jours.includes(d)).length >= 9 && { v: { jour: c.mots.JOURS[d] }, temoin: null };
  }],
  ["matin", 3, "Des séances avant huit heures", heure((s) => s.minute >= 240 && s.minute < 480)], ["soir", 3, "Des séances après vingt heures", heure((s) => s.minute >= 1200)],
  ["midi", 3, "Des séances à l’heure du déjeuner", heure((s) => s.minute >= 690 && s.minute < 840)],
  ["weekend", 3, "Des séances le samedi et le dimanche", (c) => { const l = entre(c, 0, 60), k = l.filter((s) => ["samedi", "dimanche"].includes(nomDuJour(s.jour))).length; return l.length >= 6 && k >= l.length * 0.7 && { v: {}, temoin: null }; }],
  ["dehors", 3, "Des séances dehors", (c) => { const l = entre(c, 0, 60), k = l.filter((s) => s.dehors).length; return k >= 8 && k >= l.length * 0.6 && { v: {}, temoin: null }; }],
  ["ensemble", 3, "Des séances à plusieurs", (c) => { const n = entre(c, 0, 60, (s) => s.ensemble).length; return n >= 3 && n <= 60 && { v: nb(c, n), temoin: null }; }],
  ["courtes", 3, "Des séances de vingt minutes ou moins", (c) => { const n = entre(c, 0, 60, (s) => s.minutes >= 5 && s.minutes <= 20).length; return n >= 5 && n <= 60 && { v: nb(c, n), temoin: null }; }],
  ["sports", 3, "Plusieurs sports essayés", (c) => { const n = new Set(c.ici.map((s) => s.sport)).size; return n >= 5 && n <= 20 && { v: nb(c, n), temoin: null }; }], // « vingt et un sports » : le jeu n'écrit que le féminin
  ["allure", 3, "Une allure qui a changé en quelques mois", (c) => {
    const l = c.ici.filter((s) => s.genre === "course" && !s.plusieurs && s.km >= 2 && s.minutes), neuves = l.filter((s) => c.n - s.n <= 45), taille = neuves.length >= 4 ? milieu(neuves.map((s) => s.km)) : 0;
    const pareilles = (x) => x.filter((s) => Math.abs(s.km - taille) / Math.max(s.km, taille) <= COMPARER.taille && !(s.denivele / s.km > COMPARER.deniveleParKm)).map((s) => (s.minutes * 60) / s.km);
    const a = pareilles(l.filter((s) => c.n - s.n >= 120 && c.n - s.n <= 240)), b = pareilles(neuves);
    if (a.length < 4 || b.length < 4) return null;
    const gain = Math.floor((milieu(a) - milieu(b)) / 5) * 5;
    return gain >= 10 && gain <= 60 && { v: { n: c.mots.enLettres(gain) }, temoin: null };
  }],
  ["charge", 3, "Des charges plus lourdes qu’il y a quelques mois", (c) => {
    const l = c.ici.filter((s) => s.genre === "muscu" && s.charge), a = l.filter((s) => c.n - s.n >= 90 && c.n - s.n <= 210), b = l.filter((s) => c.n - s.n <= 45);
    if (a.length < 4 || b.length < 4) return null;
    const x = Math.round(milieu(a.map((s) => s.charge))), y = Math.round(milieu(b.map((s) => s.charge)));
    return y >= x * 1.1 && { v: { a: c.mots.enChiffres(x, 0), b: c.mots.enChiffres(y, 0) }, temoin: null };
  }],
  ["repos", 3, "Quelques jours sans séance", (c) => { const s = c.ici.at(-1), j = s && il(c, s.jour); return j >= 2 && j <= 5 && entre(c, 2, 14).length >= 2 && { v: {}, temoin: null }; }],
];
const VILLAGE = [
  ...Object.entries({ tour: "La tour", forge: "La forge", ecurie: "L’écurie", infirmerie: "L’infirmerie", renard: "La tanière du renard", marche: "Le marché", four: "Le four", moulin: "Le moulin", scene: "La scène" }).map(([id, nom]) => [`bati-${id}`, 1, `${nom} : le chantier est fini`, bati(id)]),
  ["moulin-tourne", 3, "Le moulin tourne, et Maïa l’entend", (c) => { const b = c.v.finis.find((x) => x.id === "moulin"), le = b && c.v.arrivees.maia && [b.jour, c.v.arrivees.maia].sort()[1]; return le && il(c, le) >= 14 && (c.relire || il(c, le) <= 120) && { v: {}, temoin: null }; }],
  ["rempart-pierre", 1, "Le rempart passe à la pierre", bati("remparts", { niveau: 2 })],
  ["vague-tenue", 1, "Une vague de monstres n’a rien cassé", vague((a) => !a.crans && !a.grande)], ["vague-casse", 1, "Une vague de monstres a cassé quelque chose", vague((a) => a.crans && !a.grande)], ["grande-ombre", 1, "Un grand monstre est venu le dernier", vague((a) => a.grande)],
  ["complet", 1, "Tout est bâti", (c) => c.v.complet && il(c, c.v.complet) <= 30 && { v: { date: c.mots.dateDe(c.v.complet) }, temoin: c.v.complet }],
  ["seize", 1, "Les seize habitants sont là", (c) => { const l = Object.values(c.v.arrivees); return l.length === ARRIVEES.length && il(c, l.sort().at(-1)) <= 30 && { v: {}, temoin: null }; }],
  ["fete-crepes", 1, "Le concours de crêpes", vu(/^fete-crepes-/, 12)], ["fete-table", 1, "La grande table", vu(/^fete-table-/, 12)], ["fete-pommes", 1, "La fête des pommes", vu(/^fete-pommes-/, 12)], ["fete-soupe", 1, "La longue soupe", vu(/^fete-soupe-/, 12)], ["fete-lanternes", 1, "La nuit des lanternes", vu(/^fete-lanternes-/, 12)],
  ["printemps", 2, "Le printemps", vu(/^saison-printemps-/, 20)], ["ete", 2, "L’été", vu(/^saison-ete-/, 20)], ["automne", 2, "L’automne", vu(/^saison-automne-/, 20)], ["hiver", 2, "L’hiver", vu(/^saison-hiver-/, 20)],
  ["arbre", 1, "L’arbre de la place a une branche de plus", vu(/^arbre-1$/, 20)],
  ["an-village", 2, "Un an au village", (c) => c.age >= 365 && c.age <= 400 && { v: {}, temoin: null }],
  ...Object.keys(HABITANTS).filter((id) => id !== "isaure" && id !== "joren").map((id) => [`an-${id}`, 2, `Un an depuis l’arrivée : ${HABITANTS[id].nom}`, anniversaire(id)]),
];
const SITUATIONS = Object.freeze(Object.fromEntries([...SPORT.map((x) => [true, ...x]), ...VILLAGE.map((x) => [false, ...x])].map(([sport, id, rang, titre, vraie]) => [id, { id, rang, titre, sport, vraie }])));

/** Rien ne se dit du sport quand la liste des séances n’est pas entière. */
const vraie = (id, c, qui) => ((!SITUATIONS[id].sport || c.c.sur) && SITUATIONS[id].vraie(c, qui)) || null;
return { contexte, semainesPleines, SITUATIONS, vraie };
  })();
  M["memoire/choisir.mjs"] = (() => {
/* La lettre du jour, ou rien. Une fonction pure : même entrée, même lettre. Elle ne lit ni l'horloge, ni le stockage, ni le réseau, et n'écrit nulle part.
   Une lettre ne part que sur un fait exact (situations.mjs). Sans fait, pas de lettre : il n'y a jamais de lettre de remplissage. Voir README.md. */
const { nombre } = M["economie/regles.mjs"];
const { CADENCE, REGLES_DU_VILLAGE, VERSION } = M["memoire/regles.mjs"];
const { empreinte, remplir } = M["memoire/mots.mjs"];
const { SITUATIONS, contexte, vraie } = M["memoire/situations.mjs"];
const { CONDITIONS, LETTRE, LETTRES } = M["memoire/lettres/index.mjs"];
const { langue: parler } = M["memoire/langues/index.mjs"];

const regles = () => ({ village: REGLES_DU_VILLAGE, memoire: VERSION });
const la = (v, qui, jour) => Boolean(v.arrivees[qui]) && v.arrivees[qui] <= jour;

/** Le fait d'une lettre, s'il est vrai et si celui qui écrit a pu le voir. */
function fait(l, c) {
  const { v } = c, f = vraie(l.situation, c, l.qui);
  if (!f || (l.si && !CONDITIONS[l.si](v, c)) || !l.avec.every((x) => la(v, x, f.temoin || c.jour))) return null;
  return f.temoin && !l.archives && !la(v, l.qui, f.temoin) ? null : f;
}
const ecrire = (l, f, jour, L) => ({ id: l.id, qui: l.qui, situation: l.situation, jour, texte: remplir(L.lettres[l.id].texte, f.v), choix: L.lettres[l.id].choix.map(({ id, reponse }) => ({ id, reponse })), regles: regles() });

/**
 * @param {object} o
 * @param {{ ouvert: string, graine?: number, evenements: object[], changes?: Record<string, string> }} o.village  evenements : lireJournal() de journal.mjs. graine : celle de la partie, un nombre fixe par personne.
 * @param {object[]} o.seances  Lues par ../phrases/depuis-titan.mjs.
 * @param {boolean} o.complet  La liste contient tout le journal. Dans le doute, faux : aucune lettre ne parle de sport.
 * @param {string} o.jour  Le jour de la personne, dans son fuseau.
 * @param {{ id: string, jour: string }[]} [o.recues]  Toutes les lettres déjà reçues, de la plus ancienne à la plus récente.
 * @param {boolean} [o.sansRepos]  Vrai : aucune lettre sur des jours sans séance. L'appelant sait pourquoi ; ici, on ne le demande pas et rien ne le garde.
 * @param {"fr"|"en"|"de"} [o.langue]  La langue du texte. Elle ne change jamais la lettre choisie.
 * @returns {{ id: string, qui: string, situation: string, jour: string, texte: string, choix: { id: string, reponse: string }[], regles: object } | null}  choix : vide, ou deux réponses courtes. On garde l'identifiant de celle qu'on touche, et rien d'autre.
 */
function lettreDuJour({ village, seances, complet, jour, recues = [], sansRepos = false, langue }) {
  const n = nombre(jour), age = (r) => n - nombre(r.jour), derniere = recues.at(-1), depuis = derniere ? age(derniere) : Infinity;
  if (n - nombre(village.ouvert) < CADENCE.debut || depuis < CADENCE.ecart || recues.filter((r) => r.jour.slice(0, 7) === jour.slice(0, 7)).length >= CADENCE.parMois) return null;
  const c = contexte({ village, seances, complet, jour, accueil: !recues.length, langue }), deja = recues.map((r) => ({ ...LETTRE[r.id], age: age(r) })).filter((r) => r.id);
  const relu = deja.at(-1) || null, voisins = deja.slice(-CADENCE.auteur).map((r) => r.qui), prets = [];
  let passe = null;
  for (const l of LETTRES) {
    // La toute première est un accueil. Sans le journal entier, on ne sait rien du sport : c'est alors le village qui parle.
    if (!recues.length && c.c.sur && l.situation !== "debut") continue;
    if (l.situation === "repos" && (sansRepos || recues.length < CADENCE.repos)) continue;
    const reponse = l.apres && deja.findLast((r) => r.id === l.apres);
    if (l.apres && !(reponse?.age <= CADENCE.reponse)) continue;
    if (!c.v.arrivees[l.qui] || n - nombre(c.v.arrivees[l.qui]) < CADENCE.installe || (l.chute && relu?.chute)) continue;
    if (deja.some((r) => r.id === l.id && r.age < CADENCE.relire) || (!reponse && voisins.includes(l.qui)) || relu?.qui === l.qui) continue;
    if (!reponse && deja.some((r) => r.situation === l.situation && r.age < CADENCE.situation)) continue;
    if (l.ton === "recette" && deja.some((r) => r.ton === "recette" && r.age < CADENCE.recette)) continue;
    const s = SITUATIONS[l.situation];
    const apresVillage = relu && !SITUATIONS[relu.situation].sport;
    const ecart = apresVillage && !s.sport ? CADENCE.ecartVillage : s.rang < 3 ? CADENCE.ecart : apresVillage ? CADENCE.ecartSport : CADENCE.ecartOrdinaire;
    if (!reponse && depuis < (n - nombre(village.ouvert) < 365 ? ecart : Math.min(CADENCE.mois, ecart + CADENCE.ensuite))) continue;
    const f = fait(l, reponse ? (passe ??= contexte({ village, seances, complet, jour, relire: true, langue })) : c);
    if (f && (reponse || s.rang > 1 || !f.temoin || n - nombre(f.temoin) >= l.attendre)) prets.push({ l, f, s, reponse: Boolean(reponse) });
  }
  if (!prets.length) return null;
  // Le sport d'abord après une lettre du village, ou tant qu'il fait moins de la moitié ; puis ce qui vient d'arriver ; puis la voix qu'on n'a pas entendue depuis longtemps ; puis la graine, pour que deux personnes au même rythme ne lisent pas les mêmes.
  const sport = (relu && !SITUATIONS[relu.situation].sport) || deja.filter((r) => SITUATIONS[r.situation].sport).length * 2 <= deja.length, silence = (qui) => deja.findLast((r) => r.qui === qui)?.age ?? 9999;
  const ordre = (p) => [p.reponse ? 0 : 1, sport && !p.s.sport ? 1 : 0, p.s.rang, p.l.ton === relu?.ton ? 1 : 0, -Math.min(CADENCE.situation, silence(p.l.qui)), empreinte(`${village.graine ?? village.ouvert} ${p.l.id}`)];
  const [{ l, f }] = prets.map((p) => ({ ...p, o: ordre(p) })).sort((a, b) => { const i = a.o.findIndex((x, k) => x !== b.o[k]); return i < 0 ? 0 : a.o[i] - b.o[i]; });
  return ecrire(l, f, jour, c.parler);
}

/** Toutes les lettres vraies ce jour-là, sans regarder celles qu'on a reçues : pour les essais, et pour relire. */
function possibles({ village, seances, complet, jour, langue }) {
  const c = contexte({ village, seances, complet, jour, langue });
  return LETTRES.filter((l) => c.v.arrivees[l.qui]).map((l) => ({ l, f: fait(l, c) })).filter((x) => x.f).map(({ l, f }) => ecrire(l, f, jour, c.parler));
}

/**
 * Une lettre déjà reçue, relue avec les séances d'aujourd'hui. Une séance supprimée corrige un chiffre, ou retire la lettre : null, sans message.
 * Si la liste des séances n'est pas entière, on ne retire rien : on ne sait pas.
 */
function encoreVraie(recue, { village, seances, complet, langue }) {
  const l = LETTRE[recue.id];
  if (!l || (!complet && SITUATIONS[l.situation].sport)) return recue;
  const f = fait(l, contexte({ village, seances, complet, jour: recue.jour, relire: true, langue }));
  return f && { ...recue, texte: remplir(parler(langue).lettres[l.id].texte, f.v) };
}

/** Le mot que chacun laisse le jour où il arrive. Gratuit, pour tous. */
const motsDuJour = ({ evenements }, jour, langue) => evenements.filter((e) => e.type === "habitant" && e.jour === jour).map((e) => ({ id: `mot/${e.id}`, qui: e.id, jour, texte: remplir(parler(langue).arrivee[e.id], {}), regles: regles() }));
return { lettreDuJour, possibles, encoreVraie, motsDuJour };
  })();
  M["memoire/bilan.mjs"] = (() => {
/* Le bilan du mois : une lettre d'Isaure, en deux petits paragraphes. Le premier dit ce que la personne a fait : le compte, le temps ou la distance, le sport qui
   revient, le moment fort, et une hausse quand elle est nette. Le second dit ce qui a changé au village, puis une petite chose du mois. Un mois sans séance reste
   doux : le premier paragraphe parle du mois, sans rien compter. Une baisse n'est jamais dite, une absence non plus. Pur. */
const { nombre } = M["economie/regles.mjs"];
const { FETES } = M["progression/annee.mjs"];
const { HABITANTS } = M["progression/habitants.mjs"];
const { PRECISIONS, genreDe } = M["phrases/sports.mjs"];
const { REGLES_DU_VILLAGE, VERSION } = M["memoire/regles.mjs"];
const { chronique, distance } = M["memoire/chronique.mjs"];
const { villageAu } = M["memoire/journal.mjs"];
const { grand, remplir: poser, trous } = M["memoire/mots.mjs"];
const { langue: parler } = M["memoire/langues/index.mjs"];
const { DETAILS, GENRE, PLUS_LONGUE, RANG, SPORT } = M["memoire/textes-bilan.mjs"];

const MOTS_AU_PLUS = 105;
const numeroDe = (mois) => Number(mois.slice(0, 4)) * 12 + Number(mois.slice(5, 7)) - 1;
const avantDe = (mois) => { const n = numeroDe(mois) - 1; return `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, "0")}`; };
const FORCE = ["premiere", "retour", "seuil", "compte", "plus-loin", "plus-haut", "plus-lourd", "nouveau-sport", "sport-retrouve"];
const tour = (liste, k) => liste[((k % liste.length) + liste.length) % liste.length];
/** Un texte rempli. propre : ce que la langue retouche ensuite (en allemand, « am 15.. » ne garde qu'un point). */
const remplir = (T, t, v) => (T.propre || String)(poser(t, v));
/** Le k-ième texte. S'il est double et qu'une valeur manque au premier, le second. null : il manque quelque chose. */
const pret = (T, liste, k, v) => { const t = [tour(liste, k)].flat().find((x) => trous(x).every((y) => v[y])); return t ? remplir(T, t, v) : null; };
const duree = (minutes, langue) => parler(langue).bilan.duree(minutes);
/** Un sport par son nom. null : on en parle sans le nommer. */
function nomDe(s) {
  if (s.plusieurs) return null;
  if (["course", "marche", "velo", "natation"].includes(s.famille)) return s.famille;
  if (SPORT[s.sport]) return s.sport;
  const g = genreDe(s.sport);
  return g === "yoga" ? (PRECISIONS.yoga(s.sport) ? "yoga" : null) : ["muscu", "corps", "danse", "grimpe"].includes(g) || GENRE[g] ? g : null;
}
const somme = (l, f) => (l.length && l.every((s) => f(s)) ? l.reduce((t, s) => t + f(s), 0) : null);

/** Un mois de séances, rangé par sport, du plus fréquent au moins fréquent. */
function mesure(faites) {
  const par = new Map();
  for (const s of faites) { const x = nomDe(s) || "autre"; par.set(x, [...(par.get(x) || []), s]); }
  const rang = [...par].sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1)), noms = rang.filter(([x]) => x !== "autre"), [premier] = noms;
  return { n: faites.length, rang, noms, premier: premier && { id: premier[0], n: premier[1].length, distance: PLUS_LONGUE[premier[0]] ? somme(premier[1], distance) : null, seances: premier[1] }, minutes: somme(faites, (s) => s.minutes) };
}

function ouvrir(x, k, mois, T) {
  const p = x.premier, v = { ...T.mois(mois), ...T.compte(x.n), duree: x.minutes && T.duree(x.minutes), ...(p && { ...T.sport(p.id, x.n), total: p.distance && T.longueur(p.id, p.distance) }) };
  if (x.n === 1) {
    const s = x.rang[0][1][0], d = p?.distance;
    return pret(T, T.UNE, k, { ...v, ...T.jour(s.jour), ...T.une(p?.id || null, d && T.longueur(p.id, d), s.minutes && T.duree(s.minutes)) });
  }
  if (x.rang.length === 1 && p) { v.total ||= v.duree; return pret(T, v.v ? T.SEUL : T.SEUL_NOM, k, v) || pret(T, T.SIMPLE, k, v); }
  if (!p) return pret(T, T.SIMPLE, k, v);
  if (p.n * 2 > x.n && p.n > 1) return pret(T, T.SURTOUT, k, v) || pret(T, T.SIMPLE, k, v);
  const noms = x.noms.slice(0, x.rang.length > 5 ? 4 : 5).map(([id]) => id), autres = x.rang.length > noms.length;
  if (noms.length + autres < 2) return pret(T, T.SIMPLE, k, v);
  Object.assign(v, T.melange(noms, autres));
  return pret(T, T.PARTAGE, k, v) || pret(T, T.SIMPLE, k, v);
}

/** Une hausse nette : un quart de plus, avec assez de séances des deux côtés. Sinon null, et rien ne se dit. */
function hausse(x, y, T) {
  if (x.n < 4 || y.n < 4) return null;
  const p = x.premier, q = y.premier;
  if (p?.distance && q?.id === p.id && q.distance && p.n >= 3 && q.n >= 3 && p.distance >= q.distance * 1.25) return T.plusLong(p.id, T.longueur(p.id, Math.round(p.distance) - Math.round(q.distance)));
  return x.n >= y.n * 1.25 && x.n - y.n >= 2 ? T.plusDe(x.n - y.n) : null;
}

function fort(j, k, L) {
  const T = L.bilan, v = T.jour(j.jour), famille = j.famille || j.seance?.famille;
  if (j.type === "seuil") Object.assign(v, T.seuil(famille, L.mots.enChiffres(j.seuil, 0)));
  if (j.type === "compte") v.rang = T.RANG[j.combien];
  if (j.type === "plus-loin") Object.assign(v, T.record(famille), { valeur: T.longueur(famille, j.distance) });
  if (j.type === "plus-lourd") v.valeur = `${L.mots.enChiffres(j.charge)} kg`;
  if (j.type === "plus-haut") v.valeur = `${L.mots.enChiffres(j.denivele, 0)} m`;
  if (j.type === "nouveau-sport" || j.type === "sport-retrouve") Object.assign(v, T.nouveau(nomDe(j.seance), j.type === "nouveau-sport"));
  return pret(T, T.FORT[j.type], k, v);
}
/** Sans grand jour, la plus longue sortie du mois, si elle se détache des autres. */
function plusLongue(x, k, T) {
  const p = x.premier;
  if (x.n < 3 || !p || p.n < 2) return null;
  const loin = Boolean(p.distance), f = loin ? distance : (s) => s.minutes, l = [...p.seances].sort((a, b) => f(b) - f(a));
  if (!f(l[0]) || !l.every(f) || !(f(l[0]) >= f(l[1]) * 1.05) || (!loin && x.rang.length > 1)) return null;
  return remplir(T, tour(loin ? T.FORT.sortie : T.FORT.seance, k), { ...T.sport(p.id, x.n), ...T.jour(l[0].jour), valeur: loin ? T.longueur(p.id, f(l[0])) : T.duree(f(l[0])) });
}

/** Ce qui a changé au village, dans l'ordre où c'est arrivé. Deux choses au plus, les plus grandes d'abord. */
function changements(v, mois, k, an, T) {
  const ici = (x) => x.jour.startsWith(mois), out = [], dire = (poids, jour, texte, o = {}) => out.push({ poids, jour, texte, o });
  if (v.complet?.startsWith(mois)) dire(0, v.complet, T.COMPLET);
  const venus = Object.entries(v.arrivees).filter(([id, d]) => d.startsWith(mois) && T.ARRIVE[id]);
  const noms = Object.entries(v.arrivees).filter(([id, d]) => d.startsWith(mois) && id !== "isaure").map(([id]) => HABITANTS[id].nom);
  if (venus.length > 1) dire(1, venus.at(-1)[1], tour(T.ENSEMBLE, k), { noms: T.liste(noms) }); else if (venus.length) dire(1, venus[0][1], T.ARRIVE[venus[0][0]]);
  const finis = v.finis.filter(ici).sort((a, b) => (a.niveau === 1 ? 0 : 1) - (b.niveau === 1 ? 0 : 1) || (a.jour < b.jour ? 1 : -1)), [b] = finis;
  if (b && !v.complet?.startsWith(mois)) dire(2, b.jour, T.BATI[b.id][b.niveau - 1]);
  const [fete] = Object.entries(v.changes).filter(([id, d]) => id.startsWith("fete-") && d.startsWith(mois)).map(([id, d]) => [id.split("-")[1], d]);
  if (fete && FETES.some((f) => f.id === fete[0])) dire(3, fete[1], tour(T.FETE[fete[0]], an));
  // Une vague de monstres vient chaque semaine : seules les marquantes se racontent.
  const vague = v.attaques.filter((x) => ici(x) && x.marquante).at(-1), sorte = (x) => (x.grande ? "GRANDE" : x.crans ? "CASSE" : "TIENT");
  if (vague) dire(4, vague.jour, tour(T[sorte(vague)], v.attaques.filter((x) => x.marquante && x.jour < vague.jour && sorte(x) === sorte(vague)).length));
  return out.sort((a, c) => a.poids - c.poids).slice(0, 2).sort((a, c) => nombre(a.jour) - nombre(c.jour)).map((x, i, l) => remplir(T, x.texte, { ...(i && l[0].jour === x.jour && /\{le\}/i.test(l[0].texte) ? T.ceJour : T.jour(x.jour)), ...x.o }));
}

/**
 * @param {object} o  village, seances, complet : comme lettreDuJour() de choisir.mjs. mois : « 2027-03 », un mois fini. langue : « fr », « en » ou « de ».
 * @returns {{ id: string, qui: "isaure", mois: string, texte: string, paragraphes: string[], regles: object } | null}  texte : les deux paragraphes, séparés par une ligne vide. null : le village n'existait pas encore.
 */
function bilan({ village, seances, complet, mois, langue }) {
  if (mois < village.ouvert.slice(0, 7)) return null;
  const fin = `${mois}-${new Date(Date.UTC(Number(mois.slice(0, 4)), Number(mois.slice(5, 7)), 0)).getUTCDate()}`, v = villageAu(village, fin), c = chronique(seances, { jour: fin, complet });
  const k = numeroDe(mois) - numeroDe(village.ouvert), an = Math.floor(k / 12), m = Number(mois.slice(5, 7)) - 1, du = (q) => c.sur ? c.seances.filter((s) => s.jour.startsWith(q)) : [], x = mesure(du(mois));
  const la = (l) => (Array.isArray(l) ? l.slice(1).every((q) => v.arrivees[q]) : true), details = [0, 1].map((i) => (an * 2 + i) % 6).filter((i) => la(DETAILS[m][i]));
  /** place : reste-t-il de la place pour la petite chose du mois ? On le mesure en français, pour que la même lettre dise la même chose dans toutes les langues. */
  const composer = (L, place) => {
    const T = L.bilan, nom = L.mots.moisDe(fin), sport = [], ici = [], neuf = changements(v, mois, k, an, T), reserve = [...details], detail = () => [T.DETAILS[m][reserve.shift()]].flat()[0];
    if (x.n) {
      sport.push(ouvrir(x, k, nom, T));
      const avant = avantDe(mois), y = mesure(du(avant)), plus = avant > village.ouvert.slice(0, 7) && hausse(x, y, T);
      if (plus && !hausse(y, mesure(du(avantDe(avant))), T)) sport.push(remplir(T, tour(plus.en && x.rang.length > 1 ? T.ECART_LOIN : T.ECART, k), { ...plus, avant: L.mots.moisDe(`${avant}-01`) }));
      const [j] = c.jalons.filter((q) => q.jour.startsWith(mois) && FORCE.includes(q.type) && (q.type !== "retour" || q.pause >= 21) && (q.type !== "compte" || RANG[q.combien]) && !(x.n === 1 && q.type.startsWith("plus")) && !(q.type === "plus-loin" && c.seances.some((s) => s.famille === q.famille && s.debut > q.seance.debut && distance(s) >= q.distance))).sort((a, b) => FORCE.indexOf(a.type) - FORCE.indexOf(b.type) || b.n - a.n);
      const moment = j ? fort(j, c.jalons.filter((q) => q.type === j.type && q.n < j.n).length, L) : plusLongue(x, k, T);
      if (moment) sport.push(moment);
    } else sport.push(remplir(T, tour(neuf.length ? T.DOUX : [...T.DOUX.slice(0, 5), ...T.CALME, ...T.DOUX.slice(5)], k), T.mois(nom)), grand(detail()));

    ici.push(...neuf);
    const large = place ?? [...sport, ...ici].join(" ").split(/\s+/).length < MOTS_AU_PLUS - 25;
    // La petite chose du mois : la seule touche d'humour. Elle cède la place quand il y a déjà beaucoup à dire.
    if (reserve.length && (ici.length < 2 || (x.n && large))) ici.push(detail());
    if (!neuf.length) ici.push(T.petit(tour(T.APRES[m], an)));
    return { large, paragraphes: [sport.join(" "), `${tour(x.n ? T.OUVRE : T.OUVRE_DOUX, k)}${ici.map((t, i) => (i ? grand(t) : t)).join(" ")}`] };
  };
  const L = parler(langue), { large, paragraphes: francais } = composer(parler("fr")), paragraphes = L.code === "fr" ? francais : composer(L, large).paragraphes;
  return { id: `bilan/${mois}`, qui: "isaure", mois, texte: paragraphes.join("\n\n"), paragraphes, regles: { village: REGLES_DU_VILLAGE, memoire: VERSION } };
}
return { MOTS_AU_PLUS, duree, bilan };
  })();
  M["memoire/longs.mjs"] = (() => {
/* Les souvenirs longs : ce que dit un habitant quand on le touche, en plus des phrases de ../phrases. Une par semaine au plus, pour tout le village.
   Quatre faits, et rien d'autre : le même mois l'an dernier, un jour d'il y a six mois, une distance devenue habituelle, un mois après un retour.
   Et, une seule fois, la réponse qu'on a donnée à sa lettre. Une baisse n'est jamais commentée : la situation est alors fausse. Même format que ../phrases/choisir.mjs : { id, situation, texte }, 90 signes au plus. Pur. */
const { nombre } = M["economie/regles.mjs"];
const { CADENCE, CHOIX_ATTENDRE, LONGS_ECART } = M["memoire/regles.mjs"];
const { remplir } = M["memoire/mots.mjs"];
const { langue: parler } = M["memoire/langues/index.mjs"];
const { contexte, vraie } = M["memoire/situations.mjs"];
const { LETTRE } = M["memoire/lettres/index.mjs"];
const { encoreVraie } = M["memoire/choisir.mjs"];

const premier = (liste) => { for (const f of liste) { const r = f(); if (r) return r; } return null; };
/** Chaque fait rend { v, temoin } ou null, comme dans situations.mjs. */
const FAITS = {
  mois: (c) => premier(["course", "marche", "velo", "nage"].map((s) => () => { const r = vraie(`mois-${s}`, c); const u = s === "nage" ? "m" : "km"; return r && { v: { mois: r.v.mois, a: `${r.v.a} ${u} ${c.parler.longs.en[s]}`, b: `${r.v.b} ${u}` }, temoin: r.temoin }; })),
  "six-mois": (c) => { const j = c.jalons.find((x) => x.type === "seuil" && c.n - x.n >= 178 && c.n - x.n <= 192); return j && { v: { quoi: c.parler.longs.premiere[j.famille](c.parler.mots.enChiffres(j.seuil, 0)) }, temoin: j.jour }; },
  habitude: (c) => premier(["course", "marche", "velo"].map((s) => () => { const r = vraie(`habitude-${s}`, c); return r && { v: { km: `${r.v.km} km ${c.parler.longs.en[s]}` }, temoin: r.temoin }; })),
  repris: (c) => { const j = c.jalons.findLast((x) => x.type === "retour" && x.pause >= 21); return j && c.n - j.n >= 28 && c.n - j.n <= 42 && c.ici.filter((s) => s.n >= j.n).length >= 4 && { v: {}, temoin: j.jour }; },
};
const ORDRE = ["six-mois", "repris", "mois", "habitude"];

const { VOIX } = M["memoire/textes-longs.mjs"];

/**
 * @param {object} o  habitant ; village, seances, complet, jour : comme lettreDuJour() de choisir.mjs.
 * @param {{ id: string, jour: string }[]} [o.dits]  Les souvenirs longs déjà dits, une seule liste pour tout le village.
 * @param {{ id: string, jour: string, choix?: string }[]} [o.recues]  Les lettres reçues, avec l'identifiant de la réponse touchée.
 * @param {"fr"|"en"|"de"} [o.langue]
 * @returns {{ id: string, situation: string, texte: string } | null}  null : l'habitant dit une phrase de ../phrases, comme d'habitude.
 */
function souvenirLong({ habitant, village, seances, complet, jour, dits = [], recues = [], langue }) {
  const L = parler(langue), voix = L.longs.VOIX[habitant], n = nombre(jour);
  if (!voix || (dits.length && n - nombre(dits.at(-1).jour) < LONGS_ECART)) return null;
  for (const r of recues) {
    const dit = r.choix && LETTRE[r.id]?.qui === habitant && n - nombre(r.jour) >= CHOIX_ATTENDRE && !dits.some((d) => d.id === `choix/${r.id}`) && L.lettres[r.id].choix.find((c) => c.id === r.choix);
    if (dit && encoreVraie(r, { village, seances, complet })) return { id: `choix/${r.id}`, situation: "choix", texte: remplir(dit.souvenir, {}) };
  }
  const c = contexte({ village, seances, complet, jour, langue }), arrive = c.v.arrivees[habitant];
  if (!c.c.sur || !arrive) return null;
  for (const s of ORDRE) {
    // Le même fait attend cinq mois, même chez un voisin ; la même phrase, quatre ans.
    if (dits.some((d) => (d.id.endsWith(`/${s}`) && n - nombre(d.jour) < CADENCE.situation) || (d.id === `long/${habitant}/${s}` && n - nombre(d.jour) < CADENCE.relire))) continue;
    const f = FAITS[s](c);
    if (f && arrive <= f.temoin) { const texte = remplir(voix[s], f.v); return { id: `long/${habitant}/${s}`, situation: s, texte: texte[0].toUpperCase() + texte.slice(1) }; }
  }
  return null;
}
return { VOIX, ORDRE, souvenirLong };
  })();
  M["memoire/souvenirs.mjs"] = (() => {
/* Les souvenirs : ce qui mérite d'être gardé, un par jour au plus, deux à six par mois. Le village et le sport du même jour ne font qu'une page.
   On les recalcule à chaque lecture, pour tout le monde. Deux conséquences voulues :
     - une séance supprimée corrige ou retire ce qui en parlait, sans rien à défaire ;
     - le choix d'un jour ne regarde que les jours d'avant : une page ne disparaît jamais parce que le mois a continué. Pur. */
const { lundi, nombre, plus } = M["economie/regles.mjs"];
const { ESPACE, GARDER, MOYENS, PAR_MOIS, RECORD_ECART, REGLES_DU_VILLAGE, VERSION } = M["memoire/regles.mjs"];
const { ENTRE_DEUX, chronique } = M["memoire/chronique.mjs"];
const { duVillage } = M["memoire/vie-du-village.mjs"];
const { remplir } = M["memoire/mots.mjs"];
const { langue: parler } = M["memoire/langues/index.mjs"];

const TAILLES = ["petit", "moyen", "grand"];
const CAPS = [
  { quoi: "pied", de: (s) => (["course", "marche"].includes(s.famille) ? s.km : 0), caps: [100, 250, 500, 1000, 1500, 2000, 3000] },
  { quoi: "velo", de: (s) => (s.famille === "velo" ? s.km : 0), caps: [250, 500, 1000, 2000, 3000, 5000, 7500, 10000] },
];
const SEMAINES = [10, 25, 50, 75, 100, 150, 200, 250];

/** Ce que le sport a de datable, jour par jour : { jour, seance, taille, texte, aussi }. */
function duSport(seances, { ouvert, jour, complet }, { mots: { dateDe, depuisMois, enChiffres, enLettres, grand, nomDuJour }, souvenirs: { CAP, SPORT } }) {
  const c = chronique(seances, { jour, complet }), out = [], dernier = {}, fois = {};
  if (!c.sur) return { c, out };
  const dire = (s, taille, type, v, o = {}) => { const [titre, phrase, aussi, reste] = SPORT[type]({ jour: nomDuJour(s.jour), k: (fois[type] = (fois[type] ?? -1) + 1), ...v }); out.push({ jour: s.jour, seance: s.id, taille, type, titre, phrase, aussi, reste, ...o }); };
  const mesure = (s) => (s.famille === "natation" ? `${enChiffres(s.metres, 0)} m` : `${enChiffres(s.km)} km`), premiere = c.seances.find((s) => s.jour >= ouvert);
  for (const j of c.jalons) {
    const s = j.seance;
    if (j.jour < ouvert) { dernier[`${j.type} ${j.famille || ""}`] = j.n; continue; }
    if (j.type === "premiere") dire(s, 2, "premiere", {});
    if (j.type === "compte" && !ENTRE_DEUX.includes(j.combien)) dire(s, j.combien >= 50 ? 2 : 1, "compte", { nombre: grand(enLettres(j.combien)), date: `${dateDe(c.seances[0].jour)}${nombre(j.jour) - nombre(c.seances[0].jour) > 300 ? ` ${c.seances[0].jour.slice(0, 4)}` : ""}` });
    if (j.type === "retour" && j.pause >= 21) dire(s, 2, "retour", {}, { prive: true });
    if (j.type === "nouveau-sport") dire(s, 1, "nouveau-sport", { famille: j.famille });
    if (j.type === "seuil") dire(s, 2, "seuil", { famille: j.famille, seuil: enChiffres(j.seuil, 0), valeur: mesure(s) });
    if (["plus-loin", "plus-lourd", "plus-haut"].includes(j.type)) {
      const k = `${j.type} ${j.famille || ""}`;
      if (dernier[k] !== undefined && j.n - dernier[k] < RECORD_ECART) continue; // deux records de suite n'en font qu'un
      dernier[k] = j.n;
      dire(s, 1, j.type, { famille: j.famille, valeur: j.type === "plus-lourd" ? `${enChiffres(j.charge)} kg` : j.type === "plus-haut" ? `${enChiffres(j.denivele, 0)} m` : mesure(s) });
    }
  }
  const total = CAPS.map(() => 0), semaines = new Set(), annees = {};
  for (const s of c.seances) {
    const an = s.jour.slice(0, 4), connue = annees[s.famille];
    if (["course", "marche", "velo", "natation"].includes(s.famille) && connue && !connue.has(an) && s.jour >= ouvert) dire(s, 0, "annee", { famille: s.famille, an });
    (annees[s.famille] ??= new Set()).add(an);
    if (s.jour < ouvert) continue;
    CAPS.forEach((x, i) => { const avant = total[i]; total[i] += x.de(s) || 0; const cap = x.caps.findLast((k) => avant < k && total[i] >= k); if (cap) dire(s, 1, "cap", { quoi: CAP[x.quoi], valeur: `${enChiffres(cap)} km`, mois: depuisMois(premiere.jour, s.jour) }); });
    const l = lundi(s.jour);
    if (!semaines.has(l)) { semaines.add(l); if (SEMAINES.includes(semaines.size)) dire(s, 1, "semaines", { nombre: grand(enLettres(semaines.size)) }); }
  }
  return { c, out };
}

/** Le village et le sport du même jour, en une page. Le plus important donne le titre ; à égalité, le sport. */
function fondre(village, sport, T) {
  const s = [...sport].sort((a, b) => b.taille - a.taille)[0] || null, v = [...village].sort((a, b) => b.taille - a.taille || (b.fort || 0) - (a.fort || 0))[0] || null;
  if (!s) return { ...v, sujet: v.type };
  if (!v) return { ...s, sujet: s.type, village: null };
  const seul = { titre: v.titre, phrase: v.phrase };
  if (s.taille >= v.taille) return { ...s, taille: Math.max(s.taille, v.taille), phrase: `${s.reste ? `${s.reste} ` : ""}${suite(v, T)}`, sujet: s.type, village: seul };
  return { ...v, seance: s.seance, prive: s.prive, sujet: v.type, village: seul, phrase: s.aussi ? T.memeJour(s.aussi) : v.phrase };
}
/** Ce que faisait le village ce jour-là, quand le titre est pris par le sport. */
const suite = (v, T) => (v.type.startsWith("arrive-") ? T.memeJour(T.AUSSI[v.qui]) : T.suite(v.titre, v.phrase, /^(bati|vague|grande-ombre|complet)/.test(v.type)));

/**
 * Tous les souvenirs, du plus ancien au plus récent.
 * @param {object} o  village, seances, complet, jour : comme lettreDuJour() de choisir.mjs.
 * @param {string[]} [o.gardes]  Les jours des pages déjà ouvertes : elles restent, même si le choix a changé depuis.
 * @param {"fr"|"en"|"de"} [o.langue]
 * @returns {{ jour: string, titre: string, phrase: string, taille: string, sujet: string, seance: string|null, regles: object, partage: object|null }[]}
 *   regles : la version des règles, pour redessiner ce jour-là avec villageAu(village, jour). partage : ce qu'on peut montrer à d'autres, ou null.
 */
function souvenirs({ village, seances, complet, jour, gardes = [], langue }) {
  const L = parler(langue), T = L.souvenirs, { c, out: sport } = duSport(seances, { ouvert: village.ouvert, jour, complet }, L), { v, out: la } = duVillage(village, jour, L), ouvert = nombre(village.ouvert);
  const vecus = new Set(c.seances.filter((s) => s.jour >= village.ouvert).map((s) => s.jour)), seanceDu = (le) => [...c.seances].filter((s) => s.jour === le).sort((a, b) => (b.minutes || 0) - (a.minutes || 0))[0]?.id || null;
  // Une année de plus : le premier jour où l'on a bougé ensuite, dans les deux semaines.
  T.AN.forEach(([titre, phrase], i) => { const de = plus(village.ouvert, 365 * (i + 1)), le = [...vecus, ...Object.keys(v.changes).filter((k) => ["anniversaire", "deux-ans"].includes(k)).map((k) => v.changes[k])].sort().find((d) => d >= de && nombre(d) - nombre(de) <= 14); if (le) la.push({ jour: le, taille: 3, type: `an-${i + 1}`, titre, phrase: remplir(phrase, { n: L.mots.enLettres(Object.values(v.arrivees).filter((d) => d <= le).length) }) }); });
  const parJour = new Map();
  for (const x of la) (parJour.get(x.jour) || parJour.set(x.jour, [[], []]).get(x.jour))[0].push(x);
  for (const x of sport) (parJour.get(x.jour) || parJour.set(x.jour, [[], []]).get(x.jour))[1].push(x);
  for (const le of vecus) if (!parJour.has(le)) parJour.set(le, [[], []]);

  const pages = [], sujets = {};
  let mois = null, compte = 0, ordinaires = 0, dernier = -Infinity;
  for (const le of [...parJour.keys()].sort()) {
    const n = nombre(le), d = Number(le.slice(8)), [x, y] = parJour.get(le);
    if (le.slice(0, 7) !== mois) { mois = le.slice(0, 7); compte = 0; ordinaires = 0; }
    let p = x.length || y.length ? fondre(x, y, T) : null;
    const garde = gardes.includes(le), manque = compte < 1 ? d >= GARDER[0] : compte < 2 && d >= GARDER[1];
    // La sixième place du mois attend un grand moment de sport jusqu'au 25.
    const place = compte < PAR_MOIS - (d < 25 && !(p && y.some((s) => s.taille === 2)) ? 1 : 0), calme = n - dernier;
    const oui = p && (p.taille >= 2 ? place : p.taille === 1 ? compte < MOYENS && calme >= ESPACE.moyen : compte < 2 && calme >= ESPACE.petit);
    if (!oui && !garde) {
      if (!manque || calme < ESPACE.moyen || compte >= PAR_MOIS) continue;
      p ||= vecus.has(le) && ordinaires < 2 ? { taille: 0, type: "ordinaire", sujet: "ordinaire", titre: T.jourDe(le), phrase: T.ORDINAIRE[Number(le.slice(5, 7)) - 1][((Number(le.slice(0, 4)) - Number(village.ouvert.slice(0, 4))) * 2 + ordinaires++) % 6] } : null;
      if (!p) continue;
    }
    if (!p) continue; // une page gardée qui ne parlait que d'une séance supprimée
    compte++; dernier = n; sujets[p.sujet] = n;
    const montre = p.prive ? p.village : { titre: p.titre, phrase: p.phrase };
    pages.push({ jour: le, titre: remplir(p.titre, {}), phrase: remplir(p.phrase, {}), taille: TAILLES[Math.min(2, p.taille)], poids: p.taille, sujet: p.sujet, seance: p.seance || seanceDu(le), regles: { village: REGLES_DU_VILLAGE, memoire: VERSION }, partage: montre && { titre: remplir(montre.titre, {}), phrase: remplir(montre.phrase, {}) } });
  }
  return pages;
}
return { TAILLES, souvenirs };
  })();
  M["memoire/registre.mjs"] = (() => {
/* Le registre : une page par habitant, gratuite. Son nom, son métier, son caractère, « Au village depuis le 12 mars », et trois événements au plus. Pur. */
const { HABITANTS, MOMENTS } = M["progression/habitants.mjs"];
const { villageAu } = M["memoire/journal.mjs"];
const { langue: parler } = M["memoire/langues/index.mjs"];

const EVENEMENTS = 3;
/** @returns {{ id, nom, metier, caractere, depuis, evenements: { jour, titre, phrase }[] }[]}  Ceux qui sont arrivés, dans l'ordre. */
function registre(village, jour, langue) {
  const { mots: { dateDe }, souvenirs: { ARRIVE, MOMENT, MOMENT_TEXTE }, registre: R } = parler(langue), v = villageAu(village, jour), an = jour.slice(0, 4);
  return Object.entries(v.arrivees).map(([id, le]) => {
    const h = HABITANTS[id], vecus = v.moments.map((m) => ({ ...MOMENTS.find((x) => x.id === m.id), jour: m.jour })).filter((m) => m.qui?.includes(id)).map((m) => ({ jour: m.jour, titre: MOMENT[m.qui[0]][m.rang], phrase: MOMENT_TEXTE[m.id] }));
    // Le jour de son arrivée, puis les deux derniers moments où on l'a vu.
    const premier = { jour: le, titre: id === "nine" ? R.nine : ARRIVE[id][0], phrase: ARRIVE[id][1] };
    return { id, nom: h.nom, metier: R.metier[id], caractere: R.caractere[id], depuis: R.depuis(`${dateDe(le)}${le.startsWith(an) ? "" : ` ${le.slice(0, 4)}`}`), evenements: [premier, ...vecus.slice(-(EVENEMENTS - 1))] };
  });
}
return { EVENEMENTS, registre };
  })();
  M["memoire/temps.mjs"] = (() => {
/* Le temps de construction, à titre d'indication : « Environ deux semaines à ton rythme ». Une fourchette d'après les huit dernières semaines entières.
   Jamais une date, jamais « encore une séance et… ». Rien du tout quand on ne sait pas : rythme trop irrégulier, trop peu d'historique, chantier fermé.
   Gratuit pour tous. Rien ici n'accélère quoi que ce soit. Pur. */
const { Atlas, cle, nombre, piecesDe } = M["economie/regles.mjs"];
const { etapesEnMain, ouvert, prochain } = M["progression/partie.mjs"];
const { prixEtape } = M["progression/regles.mjs"];
const { verse } = M["partage/partie.mjs"];
const { TEMPS } = M["memoire/regles.mjs"];
const { langue: parler } = M["memoire/langues/index.mjs"];

const ETAPES_MAX = 5; // cinq jours comptés par semaine, comme dans les règles
const quart = (xs, p) => { const s = [...xs].sort((a, b) => a - b), i = (s.length - 1) * p, b = Math.floor(i); return s[b] + (s[Math.min(b + 1, s.length - 1)] - s[b]) * (i - b); };

/** Les semaines entières d'avant celle-ci, depuis l'ouverture : { etapes, pieces } chacune, de la plus récente à la plus ancienne. */
function rythme(etat, seances) {
  const lundi = nombre(Atlas.lundi(etat.jour)), premier = nombre(etat.ouvert), out = [], jours = new Set(seances.map((s) => s.jour));
  for (let l = lundi - 7; l >= premier && out.length < TEMPS.semaines; l -= 7) {
    const n = Array.from({ length: 7 }, (_, d) => cle(l + d)).filter((j) => jours.has(j)).length;
    out.push({ etapes: Math.min(ETAPES_MAX, n), pieces: piecesDe(Atlas.elanDe(n)) });
  }
  return out;
}
/** Combien de semaines pour finir le niveau en cours : { min, max }, ou null quand on ne peut pas le dire honnêtement. */
function semainesPour(etat, id, seances) {
  const p = prochain(etat, id);
  if (!p || etat.pause || etat.degats?.ferme || !ouvert(etat, id)) return null;
  const etapes = p.sur - p.etape + 1 - etapesEnMain(etat);
  let prix = p.prix;
  for (let k = p.etape + 1; k <= p.sur; k++) prix += prixEtape(id, p.niveau, k);
  const pieces = prix - etat.pieces;
  if (etapes <= 0 && pieces <= 0) return null; // on peut le finir maintenant : rien à estimer
  if (pieces > 0 && !verse(etat)) return null; // les séances ne donnent pas encore de pièces : on ne sait pas
  const r = rythme(etat, seances), jours = r.map((x) => x.etapes), moyenne = jours.reduce((a, b) => a + b, 0) / jours.length;
  if (r.length < TEMPS.historique || jours.filter((n) => !n).length > TEMPS.vides) return null;
  if (Math.sqrt(jours.reduce((t, n) => t + (n - moyenne) ** 2, 0) / jours.length) / moyenne > TEMPS.irregulier) return null;
  const pour = (q) => Math.max(etapes > 0 ? etapes / quart(jours, q) : 0, pieces > 0 ? pieces / quart(r.map((x) => x.pieces), q) : 0);
  // Une vague de monstres ferme parfois le chantier quelques jours, ou coûte une réparation : la fourchette le compte d'avance.
  const min = Math.max(1, Math.round(pour(0.75) * TEMPS.visites[0])), max = Math.max(min, Math.ceil(pour(0.25) * TEMPS.visites[1]));
  return Number.isFinite(max) && max <= TEMPS.loin ? { min, max } : null;
}
/** La phrase à montrer sous un chantier, ou null. */
function tempsDeConstruction(etat, id, seances, langue) {
  const s = semainesPour(etat, id, seances);
  if (!s) return null;
  const enMois = (n) => Math.max(1, Math.round(n / 4.35));
  return parler(langue).temps(s.max > 8 ? { a: enMois(s.min), b: enMois(s.max), mois: true } : { a: s.min, b: s.max, mois: false });
}
return { rythme, semainesPour, tempsDeConstruction };
  })();
  const api = Object.assign({ M }, M["memoire/journal.mjs"], M["memoire/acces.mjs"], M["memoire/temps.mjs"], M["memoire/registre.mjs"], M["memoire/souvenirs.mjs"], M["memoire/longs.mjs"], M["memoire/bilan.mjs"], M["memoire/choisir.mjs"]);
  root.TitanVillageLettres = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
