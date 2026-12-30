/* Ce qu'Isaure écrit à la fin du mois : une vraie lettre, en deux petits paragraphes. D'abord ce que la personne a fait, puis ce qui a changé au village.
   Des phrases entières et liées, claires pour quelqu'un qui n'a rien suivi. Une seule touche d'humour : la petite chose du mois (DETAILS).
   Isaure est sobre et tendre : jamais « bravo », jamais « ! », jamais un conseil. Une baisse, une absence : elle n'en parle pas.
   Chaque liste se lit dans l'ordre et recommence quand elle est finie. Un texte s'écrit "…" ou ["…", "habitant", …] quand quelqu'un doit être là.
   Les textes du village commencent par une minuscule : bilan.mjs pose le début (« Au village, … ») ou la majuscule. */

/* ---------------------------------------------------------------- les sports */
/** [article, nom, ce qu'on en a fait, comment]. L'article donne « de la course », « du vélo », « de l'escalade », « des sports d'équipe ». */
export const SPORT = {
  course: ["la", "course", "couru", "en courant"], marche: ["la", "marche", "marché", "en marchant"], velo: ["le", "vélo", "roulé", "à vélo"], natation: ["la", "natation", "nagé", "à la nage"],
  muscu: ["la", "musculation"], corps: ["le", "renforcement"], yoga: ["le", "yoga"], danse: ["la", "danse", "dansé"], grimpe: ["l’", "escalade", "grimpé"],
  pilates: ["le", "pilates"], stretching: ["les", "étirements"], football: ["le", "football"], futsal: ["le", "futsal"], rugby: ["le", "rugby"], basketball: ["le", "basket"], handball: ["le", "handball"], volleyball: ["le", "volley"],
  tennis: ["le", "tennis"], padel: ["le", "padel"], badminton: ["le", "badminton"], squash: ["le", "squash"], table_tennis: ["le", "tennis de table"], boxing: ["la", "boxe"], judo: ["le", "judo"], karate: ["le", "karaté"],
  alpine_skiing: ["le", "ski"], cross_country_skiing: ["le", "ski de fond"], snowboard: ["le", "snowboard"], roller: ["le", "roller"], skateboarding: ["le", "skate"], ice_skating: ["le", "patinage"],
  kayak: ["le", "kayak"], paddle: ["le", "paddle"], rowing: ["l’", "aviron"], surfing: ["le", "surf"], sailing: ["la", "voile"], golf: ["le", "golf"], petanque: ["la", "pétanque"], archery: ["le", "tir à l’arc"], triathlon: ["le", "triathlon"],
};
/** Quand le sport n'a pas son nom ici : son genre, ou rien. */
export const GENRE = { equipe: ["les", "sports d’équipe"], raquette: ["les", "sports de raquette"], combat: ["les", "sports de combat"], glisse: ["la", "glisse"], bateau: ["les", "sports d’eau"], rameur: ["le", "rameur"], cardio: ["le", "cardio"], cheval: ["l’", "équitation"] };
export const PLUS_LONGUE = { course: "course", marche: "marche", velo: "sortie à vélo", natation: "nage" };

/* ---------------------------------------------------------------- le premier paragraphe */
/* {seances} « treize séances » ; {fois} « treize fois » ; {duree} « un peu plus de huit heures » ; {total} « 62 km » ; {en} « en courant » ; {du} « de la course » ; {demois} « d’avril ».
   Un texte dont une valeur manque ne sort pas. */
/* Les cinq listes vont ensemble : au même rang, le même début. Le rang suit les mois, donc deux bilans de suite ne commencent jamais pareil, quel que soit le sport.
   Un texte double [avec, sans] : le second sort quand une valeur du premier manque. */
/** Un seul sport dans le mois, et un verbe pour le dire. */
export const SEUL = [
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
export const SEUL_NOM = [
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
export const SURTOUT = [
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
export const PARTAGE = [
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
export const SIMPLE = [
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
export const UNE = [
  "Il y a eu {une} en {mois}. C’était {le}, et ce soir-là, j’ai mis une bûche de plus.",
  "{Le} {mois}, tu as fait {une}. Je l’ai noté tout de suite, pour bien m’en souvenir.",
  "La page {demois} raconte {une}, {le}. Je la trouve belle, cette page.",
  "Je me souviens bien de ton mois {demois} : tu as fait {une}, {le}.",
];
/** Un écart avec le mois d'avant : seulement une hausse nette, et jamais deux mois de suite. {plus} « 14 km », « quatre séances » ; {En} « À vélo ». */
export const ECART = ["C’est {plus} de plus qu’en {avant}.", "Ça fait {plus} de plus qu’en {avant}, l’air de rien.", "Par rapport au mois d’avant, ça fait {plus} de plus."];
export const ECART_LOIN = ["{En}, ça fait {plus} de plus qu’en {avant}.", "Tu as fait {plus} de plus qu’en {avant} {en}, l’air de rien.", "{En}, c’est {plus} de plus que le mois d’avant."];
/** Le moment fort. {le} « le 15 ». */
export const FORT = {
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
export const SEUIL = { course: "ton premier {x} km", marche: "ta première marche de {x} km", velo: "ta première sortie de {x} km à vélo", natation: "tes premiers {x} m à la nage" };
export const RANG = { 10: "dixième", 25: "vingt-cinquième", 50: "cinquantième", 100: "centième", 200: "deux centième", 300: "trois centième", 400: "quatre centième", 500: "cinq centième", 750: "sept cent cinquantième", 1000: "millième" };
/** Un mois sans séance. Isaure ne compte rien et ne relève rien : elle raconte. Le second lot ne sort que si le village n'a pas bougé non plus. */
export const DOUX = [
  "{Mois} a passé doucement.", "Je t’écris un soir {demois}, et tout le monde va bien.", "On a vécu {mois} sans se presser.", "Le feu a brûlé tout le mois, et il y a toujours ta place à côté.",
  "Voilà {mois} fini, et tout va bien ici.", "{Mois} a été un mois lent, et j’aime bien les mois lents.", "Rien ne pressait en {mois}, alors on a pris le temps.",
];
export const CALME = ["Il ne s’est presque rien passé en {mois}, et c’était reposant.", "Je n’ai pas de grande nouvelle ce mois-ci, seulement des petites.", "Le mois {demois} a été calme, et ça nous a fait du bien.", "{Mois} est passé sans faire de bruit."];

/* ---------------------------------------------------------------- le second paragraphe */
export const OUVRE = ["Au village, ", "Pendant ce temps, au village, ", "Ici, ", "De notre côté, "];
/** Après un premier paragraphe qui parlait déjà du village. */
export const OUVRE_DOUX = ["Et puis, ", "Sinon, ", "Et ici, "];
/** Un bâtiment fini, niveau par niveau. */
export const BATI = {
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
export const COMPLET = "on a posé la dernière pierre {le}. Tout le village est rebâti, et j’en ai fait le tour deux fois pour y croire.";
export const ARRIVE = {
  joren: "Joren est arrivé {le} avec ses deux seaux, et depuis, l’eau et les nouvelles viennent ensemble.", marthe: "Marthe est arrivée {le} avec des graines plein les poches, et le potager a commencé le lendemain.", lison: "Lison est arrivée {le}, et comme il n’y avait pas de four, elle a cuit son premier pain sur mon feu.",
  tomaz: "Tomaz est arrivé {le}, une poutre sur l’épaule, et il s’est mis au travail avant de dire son nom.", ruben: "Ruben est arrivé {le} avec sa fille Nine, qui a sept ans et qui pose beaucoup de questions.", thais: "Thaïs est arrivée {le} avec son enclume, et maintenant, on a quelqu’un pour les clous.",
  odile: "Odile est arrivée {le} avec son sac de lettres. Elle ne faisait que passer, et elle est encore là.", solene: "Solène est arrivée {le}, et depuis, des bouquets d’herbes sèchent un peu partout.", cyprien: "Cyprien est arrivé {le} avec ses rouleaux de tissu, et le village a pris des couleurs.",
  sacha: "Sacha nous a rejoints {le}, et depuis, quelqu’un pense à allumer toutes les lanternes.", basile: "Basile est arrivé {le} avec sa grande marmite, et il met toujours une chaise de plus que le compte.", gil: "Gil est arrivé {le} par le lac, dans sa barque. Il parle peu, mais on l’aime déjà beaucoup.",
  maia: "Maïa est arrivée {le} avec son luth, et le soir, on reste plus longtemps autour du feu.", anselme: "Anselme est arrivé {le} avec un grand cahier, et il y écrit tout ce qu’on lui raconte.",
};
/** Plusieurs arrivées dans le mois. {noms} « Marthe, Lison et Tomaz ». */
export const ENSEMBLE = ["{noms} ont posé leurs affaires ici, et il a fallu rallonger la table.", "on a accueilli {noms}, et depuis, il y a toujours quelqu’un près du feu.", "{noms} vivent maintenant avec nous, et le soir, on se serre un peu sur le banc.", "on a fait de la place pour {noms}, et il y a beaucoup plus d’histoires au dîner."];
export const FETE = {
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
export const TIENT = ["une vague de monstres est sortie du brouillard {le}. On a attendu au refuge, et rien n’a cassé.", "les monstres sont venus {le}. On s’est serrés au refuge, et en ressortant, tout était à sa place.", "une vague de monstres est passée {le}, et au refuge, on a chanté tout bas jusqu’à son départ."];
export const CASSE = ["une vague de monstres est sortie du brouillard {le}. On était tous au refuge, et il n’y a eu que des planches cassées.", "les monstres sont venus {le}. Ils ont fait de la casse, et on s’est tous mis à réparer.", "une vague de monstres est passée {le}, et le lendemain, on a sorti les marteaux."];
export const GRANDE = ["un grand monstre est venu {le}, après tous les autres. Au refuge, on s’est comptés trois fois, et on était tous là.", "un grand monstre est arrivé {le}, le dernier de la vague. Au refuge, on avait une couverture pour deux, et personne ne s’en est plaint.", "un grand monstre est passé {le}, et quand on a rouvert le refuge, le soleil se levait."];
/** De petites choses du mois. Six par mois, deux au plus à la fois : trois ans sans reprise. Dans chaque paire, l'une fait sourire, l'autre non. */
export const DETAILS = [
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
export const APRES = [
  ["En février, il fera encore froid, mais j’ai du bois pour tout le monde.", "En février, les jours seront déjà un peu plus longs.", "Février est court, et on le passera au chaud."], ["En mars, on remettra le nez dehors.", "En mars, les hirondelles reviendront, et il y aura plus de bruit le matin.", "En mars, il y aura de la boue et du soleil, souvent le même jour."],
  ["En avril, on sortira la grande table.", "En avril, tout va repousser d’un coup, comme chaque année.", "En avril, on dînera dehors, avec un manteau."], ["En mai, il y aura des fleurs jusqu’au bord du lac.", "En mai, on laissera les portes ouvertes.", "En mai, je mettrai le banc à l’ombre."],
  ["En juin, il y aura des cerises, et je sais sur quel arbre.", "En juin, les soirées seront longues, et on en profitera.", "En juin, on ira voir le soleil se coucher sur le lac."], ["En juillet, on cherchera l’ombre, et je sais où elle se cache.", "En juillet, on se baignera le soir.", "En juillet, je ferai de la soupe froide."],
  ["En août, on vivra dehors du matin au soir.", "En août, il y aura des tomates pour tout le monde.", "En août, je m’assiérai un peu plus souvent."], ["En septembre, je rentrerai le bois, sans me presser.", "En septembre, il y aura des noix et des pommes.", "En septembre, la lumière sera plus douce sur le lac."],
  ["En octobre, les arbres seront rouges, et j’ai déjà choisi le mien.", "En octobre, on remettra la grande marmite sur le feu.", "En octobre, les soirées seront plus longues, et il reste des histoires à raconter."], ["En novembre, il fera gris, et je ferai un feu plus haut.", "En novembre, on ne verra pas toujours la route, mais elle sera là.", "En novembre, on réparera tout ce qui traîne, bien au chaud."],
  ["En décembre, il y aura du monde autour du feu, et j’ai fait de la place.", "En décembre, je sortirai le bon miel.", "En décembre, on allumera les lanternes plus tôt."], ["En janvier, une nouvelle année commencera, et le feu sera le même.", "En janvier, je ne changerai rien, parce que tout va bien.", "En janvier, il fera froid, et on se racontera l’année."],
];
