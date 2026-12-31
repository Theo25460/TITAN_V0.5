/* TITAN · Le village : les règles et le calcul d'une partie. PRODUIT par tools/build-village.mjs depuis tools/grand-jeu/ : ne pas modifier ici.
   Pur : ni page, ni réseau, ni horloge, ni hasard. Sert au site et à l'application (copie dans mobile/src/core/web/). */
(function (root) {
  "use strict";
  const M = {};
  M["economie/regles.mjs"] = (() => {
/* LE GRAND JEU, l'économie : tous les nombres, et les calculs qui en dépendent. Proposition du 28/12/2026, branchée nulle part.
   Pur : ni page, ni réseau, ni horloge, ni hasard. Les explications sont dans docs/human-design-iii/grand-jeu/economie.md.
   Une pièce vient d'un jour actif, selon la règle de l'Élan (js/core/atlas-moteur.js) : mêmes jours, même plafond, même traitement d'une séance retirée. */
const Atlas = root.TitanAtlas;

/* ---------------------------------------------------------------- les gains */
/** Un Élan gagné vaut vingt pièces, sauf que le premier jour de la semaine prend 40 pièces au deuxième : 160, 40, 40, 20, 20, puis rien.
    Une semaine à deux jours ou plus rapporte autant qu'avec 120 et 80 ; une semaine à un seul jour rapporte un tiers de plus. */
const PIECES_PAR_ELAN = 20;
const PREMIER = 160;
const SANS_CORRECTIF = Atlas.SEMAINE[0] * PIECES_PAR_ELAN; // 120 : gardé pour comparer
const BAREME = Object.freeze([PREMIER, (Atlas.SEMAINE[0] + Atlas.SEMAINE[1]) * PIECES_PAR_ELAN - PREMIER, ...Atlas.SEMAINE.slice(2).map((n) => n * PIECES_PAR_ELAN)]);
const JOURS_MAX = BAREME.length;
/** Les pièces d'une semaine, d'après son Élan. */
const piecesDe = (elan, premier = PREMIER) => (elan === Atlas.SEMAINE[0] ? premier : elan * PIECES_PAR_ELAN);
const semaineDe = (jours) => piecesDe(Atlas.elanDe(jours));
/** Ce qu'un compte neuf a déjà aujourd'hui (profiles.credits, 200 par défaut) : gardé. */
const BIENVENUE = 200;
/** Les petits compléments. Aucun ne dépend de la durée, du sport, de l'intensité, ni d'un sixième jour. */
const PRIME_DEFENSE = 20;
const PRIME_QUETE = 60;
const PRIME_PAGE = 40;

/** Ce qu'Isaure donne à la toute première ouverture, une fois par compte : de quoi relever le puits (3) et ouvrir le premier chemin (1) avant toute
    séance. De l'Élan, jamais des pièces. À garder hors du livre des semaines : Atlas.solder y reprendrait une ligne sans jour actif. */
const CADEAU_ISAURE = 4;

/* ---------------------------------------------------------------- les bâtiments */
/** prix : niveaux 1, 2 et 3. effets : ce que chaque niveau ouvre ; pour la tour, le rempart et la forge, avec les vagues de ../progression/vagues.mjs. Aucun bâtiment ne rapporte de pièces : rien ne s'emballe. */
const BATIMENTS = Object.freeze({
  tour: { prix: [70, 580, 1100], effets: ["sa lumière arrête 4 monstres", "sa lumière arrête 12 monstres", "sa lumière arrête 21 monstres"] },
  remparts: { prix: [110, 650, 1270], effets: ["bois : retient 3 monstres", "pierre : retient 10 monstres", "pierre et fer : retient 16 monstres"] },
  auberge: { prix: [130, 620, 1060], effets: ["l'aventurier passe, une semaine sur deux", "il laisse le choix entre deux quêtes", "ses quêtes mènent à un lieu caché"] },
  forge: { prix: [160, 740, 1300], effets: ["Thaïs vend des lanternes et des clochettes, 10 % plus fortes", "elle vend aussi des braises ; pièges 20 % plus forts", "pièges 30 % plus forts"] },
  ecurie: { prix: [180, 700, 1150], effets: ["un habitant part en expédition", "on choisit où il va", "deux habitants partent à la fois"] },
  infirmerie: { prix: [200, 670, 1080], effets: ["réparer coûte 20 % de moins", "35 % de moins", "50 % de moins"] },
  renard: { prix: [230, 620, 1030], effets: ["un premier tour", "il suit une piste vers un lieu oublié", "un tour à deux avec un habitant"] },
  marche: { prix: [250, 720, 1130], effets: ["deux styles, qui changent chaque semaine", "quatre styles, qui changent chaque semaine", "huit styles"] },
});
const NIVEAU_MAX = 3;
/** Le nombre de travaux déjà finis au village avant d'ouvrir un niveau 1, 2 ou 3. */
const TRAVAUX_AVANT = [0, 5, 14];
const TRAVAUX_TOTAL = Object.keys(BATIMENTS).length * NIVEAU_MAX;
const PRIX_VILLAGE = Object.values(BATIMENTS).flatMap((b) => b.prix).reduce((a, b) => a + b, 0);
/** Tous les niveaux finis. */
const travaux = (batiments) => Object.keys(BATIMENTS).reduce((t, id) => t + (batiments[id] || 0), 0);
/** Le prochain niveau d'un bâtiment : { niveau, prix, avant }, ou null s'il est fini. */
function prochain(batiments, id) {
  const n = batiments[id] || 0;
  return n < NIVEAU_MAX ? { niveau: n + 1, prix: BATIMENTS[id].prix[n], avant: TRAVAUX_AVANT[n] } : null;
}

/* ---------------------------------------------------------------- les attaques : remplacées le 29/12/2026 par les vagues de monstres de ../progression/vagues.mjs. Ce qui suit ne sert plus qu'à ce dossier. */
const FAIBLESSES = Object.freeze(["lumiere", "bruit", "eau", "corde"]);
/** Trois Effacés par région, chacun avec son point faible. Les noms viendront de la mission « histoire ». */
const EFFACES = Object.freeze([{ id: "aube-1", faible: "bruit" }, { id: "aube-2", faible: "lumiere" }, { id: "aube-3", faible: "corde" }]);
const PREMIERE_ATTAQUE = 4; // jours actifs avant la première
const JOURS_ENTRE = 2; // jours actifs entre deux attaques
const ECART_ATTAQUES = 7; // jours du calendrier entre deux attaques : une par semaine au plus
const PREAVIS = [2, 2, 2, 4]; // jours d'annonce, selon le niveau de la tour
const GEANT_TOUTES = 4; // une attaque sur quatre est un géant : une fois par mois au plus
const VIE = [30, 60, 90, 120]; // points de vie, selon les remparts
const VIE_PAR_HABITANT = 4; // devant un géant seulement : chacun aide
const COUP_DEBUT = 40, COUP_PAR_TRAVAIL = 5, COUP_GEANT = 1.5;
const TRACE_GEANT = 1; // un géant abîme toujours une chose, même bien reçu
const ARRETE = [0.5, 0.6, 0.6, 0.7]; // la part du coup qu'arrête la bonne défense, selon la forge
const POSES = [1, 1, 2, 2]; // le nombre de défenses posées, selon la forge

/** La force du coup. Elle suit le village, jamais le sport ni le calendrier : qui n'avance pas n'est jamais dépassé. */
const coup = (fait, geant = false) => Math.round((COUP_DEBUT + COUP_PAR_TRAVAIL * fait) * (geant ? COUP_GEANT : 1));
/** colere : un Effacé qui a de la rancune frappe plus fort.
    Le résultat d'une attaque, sans hasard : { bonne, coup, vie, reste, crans }. crans : 0 repoussée, sinon 1 à 3 choses à réparer. */
function resoudre({ batiments = {}, faible, defenses = [], geant = false, habitants = 0, colere = 1 }) {
  const bonne = defenses.slice(0, POSES[batiments.forge || 0]).includes(faible);
  const force = Math.round(coup(travaux(batiments), geant) * colere), recu = force * (bonne ? 1 - ARRETE[batiments.forge || 0] : 1);
  const vie = VIE[batiments.remparts || 0] + (geant ? VIE_PAR_HABITANT * habitants : 0), manque = Math.max(0, recu - vie) / force;
  return { bonne, coup: Math.round(recu), vie, reste: Math.max(0, Math.round(vie - recu)), crans: manque <= 0 ? (geant ? TRACE_GEANT : 0) : manque <= 0.2 ? 1 : manque <= 0.45 ? 2 : 3 };
}
/** Un tirage rejouable entre 0 et 1, d'après une graine et un rang. */
function tirage(graine, rang) {
  let s = Math.imul((graine | 0) ^ Math.imul(rang + 1, 0x9e3779b1), 0x85ebca6b);
  s = Math.imul(s ^ (s >>> 13), 0xc2b2ae35);
  return ((s ^ (s >>> 16)) >>> 0) / 4294967296;
}
/** Qui vient à la n-ième attaque (à partir de 1). Décidé d'avance : une pause, un rechargement ou une réparation n'y changent rien. Jamais deux fois de suite le même. */
function quiVient(graine, n) {
  const geant = n % GEANT_TOUTES === 0;
  if (geant) return { id: "geant", faible: FAIBLESSES[Math.floor(tirage(graine, n) * FAIBLESSES.length)], geant };
  let i = 0;
  for (let k = 1; k <= n; k++) if (k % GEANT_TOUTES) i = k === 1 ? Math.floor(tirage(graine, 1) * EFFACES.length) : (i + 1 + Math.floor(tirage(graine, k) * (EFFACES.length - 1))) % EFFACES.length;
  return { ...EFFACES[i], geant };
}
/** Les points faibles encore possibles pour la personne, d'après sa tour et son carnet (« connus » : les Effacés déjà rencontrés). */
function indices({ batiments = {}, connus = [], caravane = null }, qui) {
  const tour = batiments.tour || 0;
  if (caravane?.renseigne || tour >= 3 || (!qui.geant && (tour === 2 || (tour === 1 && connus.includes(qui.id))))) return [qui.faible];
  if (tour >= 1) return FAIBLESSES.filter((f, i) => f === qui.faible || i === (FAIBLESSES.indexOf(qui.faible) + 2) % FAIBLESSES.length);
  return [...FAIBLESSES];
}

/* ---------------------------------------------------------------- la réparation */
const CRANS_MAX = 3;
/** Le prix pour réparer une chose, selon le niveau du bâtiment touché. Le premier nombre : la clôture, quand il y a moins de bâtiments que de dégâts. */
const REPARER = [40, 50, 90, 120];
const CLOTURE = "cloture";
/** Sans payer, les habitants réparent une chose à la fois, la plus abîmée d'abord : en semaines actives, selon le niveau (la clôture en prend une). */
const ENTRAIDE = [1, 1, 2, 3];
/** Ce qu'ils réparent ne coûte rien ce jour-là, mais le double plus tard, à payer avant le niveau suivant du bâtiment. Les fois s'ajoutent, trois au plus. */
const PLUS_TARD = 2;
const PLUS_TARD_MAX = 3;
const prixPlusTard = (id, batiments, fois = 1, tarif = REPARER) => prixReparation(id, batiments, tarif) * PLUS_TARD * fois;
const REMISE = [0, 0.2, 0.35, 0.5];
/** tarif : une autre table de prix, pour ../progression. */
const prixReparation = (id, batiments, tarif = REPARER) => Math.round(tarif[batiments[id] || 0] * (1 - REMISE[batiments.infirmerie || 0]));
/** Ce que le n-ième Effacé abîme : des bâtiments déjà bâtis, décidés d'avance. Le niveau n'est jamais perdu. */
function touches(graine, n, crans, batiments) {
  const la = Object.keys(BATIMENTS).filter((id) => batiments[id]).map((id, i) => [tirage(graine ^ 0x2f6e2b1, n * 16 + i), id]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  return Array.from({ length: crans }, (_, i) => la[i] || CLOTURE);
}

/* ---------------------------------------------------------------- l'aventurier et les expéditions */
const QUETE_ECART = 14; // jours entre deux passages
const QUETE_MAX = 3; // jours actifs demandés, au plus
const HABITUDE_SEMAINES = 6;
/** Ce que demande une quête : le nombre habituel de jours actifs par semaine, entre 1 et 3. « comptes » : { lundi: jours comptés }. */
function demande(comptes, semaine) {
  const n = Object.keys(comptes).filter((k) => k < semaine && comptes[k] > 0).sort().slice(-HABITUDE_SEMAINES).map((k) => comptes[k]).sort((a, b) => a - b);
  return n.length ? Math.max(1, Math.min(QUETE_MAX, n[Math.floor((n.length - 1) / 2)])) : 1;
}
const EXPEDITION_JOURS = 3; // jours actifs avant le retour
const PARTIS = [0, 1, 1, 2]; // habitants dehors à la fois, selon l'écurie
const TROUVAILLES_PAR_PAGE = 4;
const PAGES_MAX = 6; // pages payées au total ; ensuite, un retour rapporte un récit
const TROUVAILLES_MAX = TROUVAILLES_PAR_PAGE * PAGES_MAX;

/* ---------------------------------------------------------------- les styles : aucun effet sur le jeu */
/** Les douze objets déjà vendus dans l'Atelier, au prix d'aujourd'hui. Aucun prix ne change ; ce qui est acquis le reste. */
const ATELIER = Object.freeze({
  cos_card_chalk: 400, cos_frame_neon: 450, cos_map_mist: 600, cos_frame_crimson: 700, cos_card_ember: 800, cos_card_obsidian: 800,
  cos_frame_tide: 900, cos_map_night: 1000, cos_map_aurora: 1000, cos_frame_summit: 1400, cos_frame_aegis: 1400, cos_frame_frost: 1400,
});
/** Les styles nouveaux, par genre : [prix, nombre prévu]. Les couleurs sont toujours là ; le reste passe au marché. */
const GENRES = Object.freeze({ couleur: [100, 12], renard: [140, 8], sac: [220, 6], pose: [290, 8], cape: [430, 8], tenue: [720, 6] });
/** Ceux de l'ouverture (décision du 29/12/2026) : les autres attendent leurs dessins. Un style fermé n'existe ni ici ni sur le serveur. */
const OUVERTS = Object.freeze({ couleur: 12, renard: 4, cape: 4 });
const STYLES = Object.freeze({
  ...ATELIER,
  ...Object.fromEntries(Object.entries(OUVERTS).flatMap(([g, n]) => Array.from({ length: n }, (_, i) => [`${g}-${i + 1}`, GENRES[g][0]]))),
});
const PRIX_STYLES = Object.values(STYLES).reduce((a, b) => a + b, 0);
/** Le même total une fois tous les styles prévus dessinés et ouverts. */
const PRIX_STYLES_PREVUS = Object.values(ATELIER).reduce((a, b) => a + b, 0) + Object.values(GENRES).reduce((t, [prix, n]) => t + prix * n, 0);
const ETAL = [0, 2, 4, 8]; // huit styles tournent : deux par semaine, puis quatre, puis tous
const RENDRE_JOURS = 7;
/** Les genres mélangés, pour que chaque étal montre plusieurs prix. */
const TOURNANTS = (() => {
  const files = Object.keys(OUVERTS).filter((g) => g !== "couleur").map((g) => Array.from({ length: OUVERTS[g] }, (_, i) => `${g}-${i + 1}`)), out = [];
  for (let i = 0; files.some((f) => i < f.length); i++) for (const f of files) if (i < f.length) out.push(f[i]);
  return out;
})();
const TOUR_COMPLET = ETAL.map((n) => (n ? Math.ceil(TOURNANTS.length / n) : null));
/** Ce que vend le marché la semaine d'un lundi. Le même étal pour tous ; tout revient au bout de TOUR_COMPLET semaines. */
function etal(semaine, niveau) {
  const n = ETAL[niveau] || 0, tours = TOUR_COMPLET[niveau];
  return n ? TOURNANTS.slice((numero(semaine) % tours) * n, (numero(semaine) % tours) * n + n) : [];
}
const enVente = (style, semaine, niveau) => Object.hasOwn(ATELIER, style) || style.startsWith("couleur-") || etal(semaine, niveau).includes(style);

/* ---------------------------------------------------------------- le calendrier */
const NOMBRES = new Map();
const nombre = (cle) => {
  if (!NOMBRES.has(cle)) NOMBRES.set(cle, Math.floor(Date.parse(`${cle}T00:00:00Z`) / 864e5));
  return NOMBRES.get(cle);
};
const cle = (n) => new Date(n * 864e5).toISOString().slice(0, 10);
const plus = (jour, n) => cle(nombre(jour) + n);
const lundi = Atlas.lundi;
const numero = (semaine) => Math.floor((nombre(semaine) + 3) / 7);
return { Atlas, PIECES_PAR_ELAN, PREMIER, SANS_CORRECTIF, BAREME, JOURS_MAX, piecesDe, semaineDe, BIENVENUE, PRIME_DEFENSE, PRIME_QUETE, PRIME_PAGE, CADEAU_ISAURE, BATIMENTS, NIVEAU_MAX, TRAVAUX_AVANT, TRAVAUX_TOTAL, PRIX_VILLAGE, travaux, prochain, FAIBLESSES, EFFACES, PREMIERE_ATTAQUE, JOURS_ENTRE, ECART_ATTAQUES, PREAVIS, GEANT_TOUTES, VIE, VIE_PAR_HABITANT, COUP_DEBUT, COUP_PAR_TRAVAIL, COUP_GEANT, TRACE_GEANT, ARRETE, POSES, coup, resoudre, tirage, quiVient, indices, CRANS_MAX, REPARER, CLOTURE, ENTRAIDE, PLUS_TARD, PLUS_TARD_MAX, prixPlusTard, REMISE, prixReparation, touches, QUETE_ECART, QUETE_MAX, HABITUDE_SEMAINES, demande, EXPEDITION_JOURS, PARTIS, TROUVAILLES_PAR_PAGE, PAGES_MAX, TROUVAILLES_MAX, ATELIER, GENRES, OUVERTS, STYLES, PRIX_STYLES, PRIX_STYLES_PREVUS, ETAL, RENDRE_JOURS, TOUR_COMPLET, etal, enVente, nombre, cle, plus, lundi };
  })();
  M["economie/caravane.mjs"] = (() => {
/* LE GRAND JEU, la caravane : ce que les pas font avancer. Proposition du 28/12/2026, branchée nulle part.
   Pur : ni page, ni capteur, ni réseau, ni horloge. Le nombre de pas est toujours donné, jamais lu ici.
   Les pas ne donnent ni pièce, ni Élan, ni XP. Rien ne se perd, rien ne recule : la caravane s'arrête et attend. */
const { nombre } = M["economie/regles.mjs"];

const PLAFOND_JOUR = 8000; // au-delà, la caravane est arrivée pour aujourd'hui
const ETAPE = 35000; // une arrivée par semaine environ, à 4 000 ou 5 000 pas par jour
/** Une minute d'activité vaut deux cents pas : 175 minutes font une étape, sans aucun capteur. */
const PAS_PAR_MINUTE = 200;
const RELECTURE = 30; // jours relus. Les sources gardent moins : une semaine pour l'iPhone et Santé Connect
const PAS_MAX = 100000; // au-delà, le nombre est une erreur de capteur

/** Les routes, dans l'ordre, et leur nombre d'étapes. Une route parcourue garde ses couleurs. Noms provisoires. */
const ROUTES = Object.freeze([["aube-1", 3], ["aube-2", 4], ["marees-1", 5], ["marees-2", 6], ["forge-1", 7], ["forge-2", 8], ["aurores-1", 9], ["aurores-2", 10]].map(([id, etapes]) => ({ id, etapes })));
const ETAPES_TOTAL = ROUTES.reduce((t, r) => t + r.etapes, 0);
const TROUVAILLES_PAR_ROUTE = 3;
const VOYAGEURS = 20;
const RUMEUR_TOUS = 3; // un voyageur sur trois indique un lieu caché
const HABITANT_TOUS = 5; // un voyageur sur cinq reste au village
/** Des planches paient une partie d'une réparation, en pièces. Une réparation entière, à chaque fois, finirait le village quatre à six semaines plus tôt : essayé. */
const PLANCHES = 25;
const AIDE_TOUS = 2; // une arrivée sur deux propose une aide au village
const AIDES = Object.freeze(["planches", "renseignement"]); // ce qui touche au village : une seule des deux par arrivée, chacune son tour

/** Ce que vaut une journée : le plus grand des deux, pas ou minutes, jamais la somme. Les pas d'une séance ne comptent donc pas deux fois.
    pas : un nombre, ou un par source (téléphone, montre) : le plus grand. minutes : les séances du jour, et ce que la personne déclare en plus. */
function journee({ pas = 0, minutes = 0 }) {
  const bon = (n, max) => (Number.isFinite(n) && n > 0 && n <= max ? Math.floor(n) : 0);
  const marche = Math.max(0, ...[].concat(pas).map((n) => bon(n, PAS_MAX)));
  return Math.min(PLAFOND_JOUR, Math.max(marche, bon(minutes, 1440) * PAS_PAR_MINUTE));
}

/** Une caravane neuve. mondes : ceux où les « Sentiers du Titan » avaient déjà fait découvrir un lieu ; leur première route est en couleurs dès le départ.
    La caravane y passera quand même : ses rencontres et ses trouvailles restent à vivre. */
const neuve = (mondes = []) => ({ acquises: ROUTES.map((r) => r.id).filter((id) => mondes.some((m) => id === `${m}-1`)), livre: {}, total: 0, choisies: 0, planches: 0, renseigne: false, voyageurs: 0, trouvailles: {} });

/** Compte les jours donnés, [{ jour, pas, minutes }]. Relire le même jour n'ajoute que la différence ; un nombre plus petit ne reprend rien. */
function marcher(caravane, jours, { ouvert, aujourdhui }) {
  const c = { ...caravane, livre: {} }, garde = (j) => j >= ouvert && j <= aujourdhui && nombre(aujourdhui) - nombre(j) < RELECTURE;
  for (const [j, n] of Object.entries(caravane.livre)) if (garde(j)) c.livre[j] = n;
  for (const x of jours) {
    if (!garde(x.jour)) continue;
    const plus = journee(x) - (c.livre[x.jour] || 0);
    if (plus > 0) { c.livre[x.jour] = (c.livre[x.jour] || 0) + plus; c.total += plus; }
  }
  return c;
}

const arrivees = (c) => Math.floor(c.total / ETAPE);
const enAttente = (c) => arrivees(c) - c.choisies;
/** Où mène la n-ième arrivée (à partir de 1) : { route, etape, fin }. Toutes les routes finies, la caravane les refait dans le même ordre. */
function lieu(n) {
  let e = (n - 1) % ETAPES_TOTAL;
  for (const r of ROUTES) { if (e < r.etapes) return { route: r.id, etape: e + 1, fin: e + 1 === r.etapes }; e -= r.etapes; }
}
/** Les routes qui ont repris leurs couleurs, pour toujours. */
function couleurs(c) {
  let reste = arrivees(c);
  return ROUTES.filter((r) => (reste -= r.etapes) >= 0 || c.acquises.includes(r.id)).map((r) => r.id);
}
/** Les trois choses proposées à la prochaine arrivée à ouvrir. Sans hasard. Rien d'inutile : ni planches en double, ni renseignement déjà connu. Un récit prend la place de ce qui est épuisé. */
function offre(c, { devine = false } = {}) {
  if (enAttente(c) <= 0) return [];
  const n = c.choisies + 1, { route } = lieu(n), utile = { planches: !c.planches, renseignement: !c.renseigne && !devine };
  const tour = Math.floor(n / AIDE_TOUS), aides = n % AIDE_TOUS ? [] : [AIDES[tour % 2], AIDES[(tour + 1) % 2]].filter((x) => utile[x]), sort = aides.slice(0, 1);
  if (c.voyageurs < VOYAGEURS) sort.push("voyageur");
  if ((c.trouvailles[route] || 0) < TROUVAILLES_PAR_ROUTE) sort.push("trouvaille");
  if (sort.length < 3) sort.push(...aides.slice(1), "recit");
  return sort.slice(0, 3);
}
/** Prend une des choses proposées. Rend { caravane, evenement }. */
function choisir(c, quoi, o) {
  if (!offre(c, o).includes(quoi)) return null;
  const n = c.choisies + 1, { route, fin } = lieu(n), s = { ...c, choisies: n, trouvailles: { ...c.trouvailles } }, evenement = { type: "arrivee", quoi, route, fin };
  if (quoi === "planches") s.planches = 1;
  if (quoi === "renseignement") s.renseigne = true;
  if (quoi === "trouvaille") s.trouvailles[route] = (s.trouvailles[route] || 0) + 1;
  if (quoi === "voyageur") { s.voyageurs++; evenement.rumeur = s.voyageurs % RUMEUR_TOUS === 0; evenement.habitant = s.voyageurs % HABITANT_TOUS === 0; }
  return { caravane: s, evenement };
}
/** Les habitants venus par la route, et les lieux cachés qu'ils ont indiqués. */
const venus = (c) => Math.floor(c.voyageurs / HABITANT_TOUS);
const rumeurs = (c) => Math.floor(c.voyageurs / RUMEUR_TOUS);
return { PLAFOND_JOUR, ETAPE, PAS_PAR_MINUTE, RELECTURE, PAS_MAX, ROUTES, ETAPES_TOTAL, TROUVAILLES_PAR_ROUTE, VOYAGEURS, RUMEUR_TOUS, HABITANT_TOUS, PLANCHES, AIDE_TOUS, AIDES, journee, neuve, marcher, arrivees, enAttente, lieu, couleurs, offre, choisir, venus, rumeurs };
  })();
  M["economie/malus.mjs"] = (() => {
/* LE GRAND JEU, les malus. Proposition du 28/12/2026, branchée nulle part. Pur : le jour est toujours donné.
   Un malus vient du jeu, jamais du corps ni d'une absence. Un seul à la fois, chacun avec un geste pour le lever, aucun pendant les quatre premières semaines actives.
   Sa fin est une date du calendrier, jamais un nombre de jours actifs : il ne pousse à aucune séance, et une absence le laisse finir seul. */
const { plus } = M["economie/regles.mjs"];

const SEMAINES_SANS = 4;
/** jours : la durée la plus longue. */
const MALUS = Object.freeze({
  arret: { jours: 14 }, // un bâtiment que les habitants font tenir perd l'avantage de son dernier niveau. Lever : le réparer pour de bon
  brume: { jours: 14, balise: 2 }, // un géant a passé une mauvaise défense : chaque chemin coûte un Élan de plus. Lever : rallumer la balise, deux Élan
  rancune: { jours: 28, force: 1.25 }, // un Effacé mal reçu revient une fois, plus fort. Éviter ou lever : rallumer son lieu
  pacte: { jours: 21, ecart: 56 }, // choisi : un rempart de moins pendant trois semaines, contre une page rare. Lever : le rompre, sans page
});
const TOUS = Object.freeze(Object.keys(MALUS));

const semainesActives = (s) => Object.values(s.comptes).filter((n) => n > 0).length;
const peut = (s, quoi) => !s.malus && s.permis.includes(quoi) && semainesActives(s) > SEMAINES_SANS;
/** Pose un malus si la place est libre. Modifie l'état donné : à n'appeler que sur une copie. */
function poser(s, quoi, jour, o = {}) {
  if (!peut(s, quoi)) return false;
  s.malus = { quoi, fin: plus(jour, MALUS[quoi].jours), ...o };
  return true;
}
const actif = (s, quoi) => (s.malus?.quoi === quoi ? s.malus : null);
/** Les niveaux qui comptent aujourd'hui. Aucun niveau n'est perdu : l'avantage revient à la fin. */
function effectifs(s) {
  const id = actif(s, "arret")?.id || (actif(s, "pacte") ? "remparts" : null);
  return id && s.batiments[id] ? { ...s.batiments, [id]: s.batiments[id] - 1 } : s.batiments;
}
return { SEMAINES_SANS, MALUS, TOUS, peut, poser, actif, effectifs };
  })();
  M["economie/partie.mjs"] = (() => {
/* LE GRAND JEU, l'économie : une partie. Deux fonctions pures, branchées nulle part.
     avancer(etat, seances, jour, pas)  relit le journal : paie les jours actifs, fait revenir l'expédition, annonce un Effacé.
     agir(etat, action, o)         un geste du joueur ; lève une erreur avec un code si la règle le refuse.
   Toutes deux rendent { etat, evenements } sans toucher à l'état reçu. Le temps est toujours donné, jamais lu. */
const {
  Atlas, BATIMENTS, BIENVENUE, CADEAU_ISAURE, CLOTURE, ECART_ATTAQUES, ENTRAIDE, EXPEDITION_JOURS, JOURS_ENTRE, JOURS_MAX, PAGES_MAX, PARTIS, PLUS_TARD_MAX, PREAVIS, PREMIER, PREMIERE_ATTAQUE, PRIME_DEFENSE,
  PRIME_PAGE, PRIME_QUETE, QUETE_ECART, RENDRE_JOURS, STYLES, TRAVAUX_TOTAL, TROUVAILLES_MAX, TROUVAILLES_PAR_PAGE, demande, enVente, lundi, piecesDe, plus, prixPlusTard, prixReparation, prochain, quiVient, resoudre, touches, travaux,
} = M["economie/regles.mjs"];
const { PLANCHES, choisir, marcher, neuve, venus } = M["economie/caravane.mjs"];
const { MALUS, TOUS, actif, effectifs, peut, poser } = M["economie/malus.mjs"];

const VERSION = 1;
const copie = (x) => JSON.parse(JSON.stringify(x));
const refus = (code, plusDe = {}) => Object.assign(new Error(code), { code, ...plusDe });

/** Une partie neuve. pieces : le solde de crédits du compte, repris tel quel. ouvert : le jour de la bascule, ou de l'inscription. */
function nouvelle({ ouvert, graine = 1, pieces = BIENVENUE, premier = PREMIER, permis = TOUS, mondes = [], tarif, entraide, dabord, equipe }) {
  return {
    v: VERSION, graine, ouvert, pieces, premier, ...(tarif && { tarif: [...tarif] }), ...(entraide && { entraide: [...entraide] }), ...(dabord && { dabord: [...dabord] }), ...(equipe && { equipe }), // d'autres tables que REPARER et ENTRAIDE de regles.mjs ; dabord : ce qui se répare en premier
    isaure: null, // le jour où Isaure a donné ses quatre Élan : au compte, pas à la région ni à l'appareil
    livre: {}, // { lundi: pièces payées }, tenu par la même fonction que le livre d'Élan
    acquis: {}, // { lundi: pièces déjà dépensées d'une séance retirée } : on ne les redemande jamais
    comptes: {}, // { lundi: jours comptés }, cinq au plus, jamais en baisse
    avance: 0, // jours comptés hors pause et village ouvert : ce qui fait marcher quêtes et expéditions
    batiments: {}, chantier: null, dernier: null,
    degats: null, // { choses, semaine, reste, ferme } : ce qui est à réparer, la dernière semaine comptée, les semaines d'entraide qui restent, le village fermé ou non
    attaque: { faites: 0, depuis: 0, arrive: null, finie: null }, connus: [],
    quete: null, visite: null, // quete : { etat: "offerte" | "prise", but, depuis }
    expeditions: [], trouvailles: 0,
    styles: {}, rendus: [], pause: null,
    rafistoles: {}, // { bâtiment: combien de fois } : réparé par les habitants, à finir pour de bon avant le niveau suivant
    caravane: neuve(mondes),
    permis: [...permis], malus: null, // { quoi, fin, id } : un seul à la fois, voir malus.mjs
    pacte: null, pages: 0, // le jour du dernier pacte, et les pages rares gagnées
  };
}

/** Relit le journal jusqu'à « jour » compris. Une séance : { jour, minutes, cree }, comme pour l'Élan. « pas » : [{ jour, pas, minutes }], voir caravane.mjs. */
function avancer(etat, seances, jour, pas = []) {
  const s = copie(etat), evenements = [], dire = (type, o = {}) => evenements.push({ type, ...o });
  // Une séance enregistrée avant l'ouverture a déjà été payée en crédits : elle ne l'est pas deux fois.
  const neuves = seances.filter((x) => String(x.cree || x.jour).slice(0, 10) >= s.ouvert);
  const actifs = Atlas.semaines(neuves, { ouvert: s.ouvert, aujourdhui: jour });
  const valeurs = Object.fromEntries(Object.entries(Atlas.cibles(actifs, s.ouvert)).map(([k, n]) => [k, piecesDe(n, s.premier)]));
  // Une séance retirée reprend ce qui n'est pas dépensé, une seule fois. Atlas.solder seul le redemanderait à la relecture suivante : « acquis » l'en empêche.
  const compte = Atlas.solder(s.livre, { ...s.acquis, ...Object.fromEntries(Object.entries(valeurs).map(([k, n]) => [k, Math.max(n, s.acquis[k] || 0)])) }, s.pieces, jour);
  s.livre = compte.livre;
  for (const [k, n] of Object.entries(s.livre)) if (n > (valeurs[k] || 0)) s.acquis[k] = n;
  s.pieces = compte.elan;
  for (const m of compte.mouvements) dire("gain", { semaine: m.semaine, n: m.n });

  if (s.malus && jour >= s.malus.fin) {
    // Une absence ne tient pas un pacte : il finit, sans page.
    if (s.malus.quoi === "pacte" && s.malus.vues) { s.pages++; dire("page rare"); }
    dire("fin", { quoi: s.malus.quoi });
    s.malus = null;
  }
  s.caravane = marcher(s.caravane, pas, { ouvert: s.ouvert, aujourdhui: jour });

  // Sans paiement, les habitants réparent une chose à la fois, la plus abîmée d'abord. Le village rouvre dès la première finie : trois semaines actives au plus.
  const semaine = lundi(jour), enPlus = Object.keys(actifs).filter((k) => s.degats && k > s.degats.semaine && actifs[k].some((j) => j >= s.ouvert)).sort();
  for (const k of enPlus) {
    if (!s.degats) break;
    s.degats.semaine = k;
    if (s.pause || --s.degats.reste > 0) continue;
    // equipe : quand beaucoup est abîmé, ils réparent plusieurs choses la même semaine, une pour « equipe » choses abîmées.
    for (let k = Math.ceil(s.degats.choses.length / (s.equipe || Infinity)) || 1; k > 0 && s.degats; k--) {
      const id = dabord(s)[0] || parPrix(s).at(-1);
      // Ce qu'ils réparent tient debout. Il faudra le réparer pour de bon avant de monter ce bâtiment d'un niveau.
      // sansSuite : la première attaque de ../progression, que les habitants remettent à neuf sans rien laisser à payer.
      if (id !== CLOTURE && !s.degats.sansSuite) { s.rafistoles[id] = Math.min(PLUS_TARD_MAX, (s.rafistoles[id] || 0) + 1); poser(s, "arret", jour, { id }); }
      retirer(s, [id]);
      dire("entraide", { id, reste: s.degats?.choses.length || 0 });
    }
  }
  for (const [semaine, jours] of Object.entries(actifs)) {
    const n = Math.min(JOURS_MAX, jours.filter((j) => j >= s.ouvert).length), avant = s.comptes[semaine] || 0;
    if (n <= avant) continue;
    s.comptes[semaine] = n;
    if (s.pause) continue;
    // Un village fermé a tout le monde au travail : quêtes et expéditions attendent. L'Effacé suivant, lui, approche encore : ne pas payer n'est pas une trêve.
    if (s.degats?.ferme) s.attaque.depuis -= n - avant;
    else s.avance += n - avant;
  }
  if (s.pause) return { etat: s, evenements };
  if (s.degats?.ferme) return { etat: s, evenements };

  if (s.quete?.etat === "prise" && s.avance - s.quete.depuis >= s.quete.but) {
    s.pieces += PRIME_QUETE;
    s.quete = null;
    dire("quete", { n: PRIME_QUETE });
  }
  if (!s.quete && s.batiments.auberge && (!s.visite || jour >= s.visite)) {
    s.quete = { etat: "offerte", but: demande(s.comptes, semaine), depuis: s.avance };
    s.visite = plus(jour, QUETE_ECART);
    dire("aventurier", { but: s.quete.but });
  }
  for (const depart of s.expeditions.filter((d) => s.avance - d >= EXPEDITION_JOURS)) {
    s.expeditions.splice(s.expeditions.indexOf(depart), 1);
    const trouve = s.trouvailles < TROUVAILLES_MAX;
    if (trouve) s.trouvailles++;
    dire("retour", { trouve });
    if (trouve && s.trouvailles % TROUVAILLES_PAR_PAGE === 0 && s.trouvailles / TROUVAILLES_PAR_PAGE <= PAGES_MAX) { s.pieces += PRIME_PAGE; dire("page", { n: PRIME_PAGE }); }
  }
  // Un Effacé approche : jamais dans un village fermé, jamais plus d'un à la fois, jamais sans que la personne ait bougé depuis le dernier.
  const a = s.attaque;
  if (!a.arrive && s.avance - a.depuis >= (a.faites ? JOURS_ENTRE : PREMIERE_ATTAQUE)) {
    const tot = plus(jour, PREAVIS[effectifs(s).tour || 0]), ecart = a.finie ? plus(a.finie, ECART_ATTAQUES) : tot;
    a.arrive = tot > ecart ? tot : ecart;
    dire("annonce", { arrive: a.arrive });
  }
  return { etat: s, evenements };
}

/** Les choses à réparer, de la moins chère à la plus chère. */
const parPrix = (s) => [...s.degats.choses].sort((a, b) => prixReparation(a, s.batiments, s.tarif) - prixReparation(b, s.batiments, s.tarif));
const dabord = (s) => (s.dabord || []).filter((id) => s.degats.choses.includes(id));
const attente = (s, choses) => Math.max(...choses.map((id) => (s.entraide || ENTRAIDE)[s.batiments[id] || 0]));
/** Enlève des choses réparées, payées ou non : le village rouvre, et les habitants passent à la suivante. Modifie l'état donné. */
function retirer(s, ids) {
  const enCours = parPrix(s).at(-1), choses = s.degats.choses.filter((id, i, tous) => !ids.includes(id) || (id === CLOTURE && tous.indexOf(id) !== i));
  s.degats = choses.length ? { ...s.degats, choses, ferme: false, reste: ids.includes(enCours) ? attente(s, choses) : s.degats.reste } : null;
}
/** Le village complet : tous les niveaux, et rien qui ne tienne que par les habitants. Une attaque ensuite n'y change rien : l'écran garde la date. */
const complet = (s) => travaux(s.batiments) >= TRAVAUX_TOTAL && !Object.keys(s.rafistoles).length;
/** Tout ce que coûterait la réparation d'aujourd'hui. */
const note = (s) => (s.degats ? s.degats.choses.reduce((t, id) => t + prixReparation(id, s.batiments, s.tarif), 0) : 0);

/** L'Effacé annoncé, ou null. */
const approche = (etat) => (etat.attaque.arrive ? quiVient(etat.graine, etat.attaque.faites + 1) : null);

/** Le prix du prochain niveau, avec la réparation que les habitants ont laissée à finir. */
const prixTravail = (s, id) => prochain(s.batiments, id).prix + prixPlusTard(id, s.batiments, s.rafistoles[id] || 0, s.tarif) + (s.degats?.choses.includes(id) ? prixReparation(id, s.batiments, s.tarif) : 0);

/** Pourquoi un bâtiment ne peut pas monter aujourd'hui : un code, ou null. L'écran le dit avant l'appui. */
function empeche(s, id, jour) {
  const p = Object.hasOwn(BATIMENTS, id) ? prochain(s.batiments, id) : null;
  if (!p) return Object.hasOwn(BATIMENTS, id) ? "FINI" : "INCONNU";
  if (s.pause) return "PAUSE";
  if (s.degats?.ferme) return "ABIME";
  if (s.attaque.arrive && s.attaque.arrive <= jour) return "ATTAQUE";
  if (travaux(s.batiments) < p.avant) return "TROP_TOT";
  if (s.chantier === lundi(jour)) return "UN_PAR_SEMAINE";
  if (!s.comptes[lundi(jour)]) return "BOUGER";
  return s.pieces < prixTravail(s, id) ? "PIECES" : null;
}

/** Un geste. o : { jour, habitants, rallumes }. rallumes : les Effacés dont le lieu a repris ses couleurs dans l'Atlas. */
function agir(etat, action, { jour, habitants = 0, rallumes = [] }) {
  const s = copie(etat), semaine = lundi(jour), dernier = s.dernier;
  let evenement = { type: action.v };
  s.dernier = null; // seul le tout dernier geste s'annule
  switch (action.v) {
    case "accueillir":
      // Revoir la scène, changer de région ou relire une région ne donne rien de plus.
      if (s.isaure) throw refus("DEJA_RECU");
      s.isaure = jour;
      evenement = { ...evenement, elan: CADEAU_ISAURE };
      break;
    case "batir": {
      const non = empeche(s, action.id, jour);
      if (non) throw refus(non);
      const prix = prixTravail(s, action.id), { niveau } = prochain(s.batiments, action.id), rafistole = s.rafistoles[action.id] || 0, degats = copie(s.degats);
      if (degats?.choses.includes(action.id)) retirer(s, [action.id]);
      delete s.rafistoles[action.id];
      if (actif(s, "arret")?.id === action.id) s.malus = null;
      s.pieces -= prix;
      s.batiments[action.id] = niveau;
      s.dernier = { id: action.id, prix, jour, chantier: s.chantier, rafistole, degats };
      s.chantier = semaine;
      evenement = { ...evenement, id: action.id, niveau, prix };
      break;
    }
    case "annuler": {
      if (!dernier || dernier.jour !== jour) throw refus("TROP_TARD");
      s.pieces += dernier.prix;
      s.batiments[dernier.id] -= 1;
      s.chantier = dernier.chantier;
      s.degats = dernier.degats;
      if (dernier.rafistole) s.rafistoles[dernier.id] = dernier.rafistole;
      if (!s.batiments.auberge) s.quete = null;
      break;
    }
    case "regarder": {
      if (s.pause) throw refus("PAUSE");
      if (!s.attaque.arrive || s.attaque.arrive > jour) throw refus("PAS_ENCORE");
      const qui = approche(s), defenses = action.defenses || [], colere = actif(s, "rancune")?.id === qui.id;
      const r = resoudre({ batiments: effectifs(s), faible: qui.faible, defenses, geant: qui.geant, habitants: habitants + venus(s.caravane), colere: colere ? MALUS.rancune.force : 1 });
      s.attaque = { faites: s.attaque.faites + 1, depuis: s.avance, arrive: null, finie: jour };
      if (!s.connus.includes(qui.id)) s.connus.push(qui.id);
      s.caravane.renseigne = false;
      if (r.crans) {
        // Ce qui attendait encore attend toujours : les dégâts s'ajoutent, une fois par bâtiment.
        const la = s.degats?.choses || [], choses = [...la, ...touches(s.graine, s.attaque.faites, r.crans, s.batiments).filter((id) => !la.includes(id))];
        s.degats = { choses, semaine, reste: attente(s, choses), ferme: true };
      }
      if (r.bonne || !r.crans) s.pieces += PRIME_DEFENSE;
      if (colere) s.malus = null; // une fois, pas davantage
      if (actif(s, "pacte")) s.malus.vues = (s.malus.vues || 0) + 1;
      // Une mauvaise défense laisse une suite : la brume d'un géant, ou la rancune d'un Effacé dont le lieu est encore dans la nuit.
      if (!r.bonne && qui.geant) poser(s, "brume", jour);
      if (!r.bonne && !qui.geant && !colere && !rallumes.includes(qui.id)) poser(s, "rancune", jour, { id: qui.id });
      evenement = { ...evenement, colere };
      evenement = { ...evenement, ...r, id: qui.id, geant: qui.geant, note: note(s) };
      break;
    }
    case "reparer": {
      if (!s.degats) throw refus("RIEN_A_REPARER");
      // Une chose choisie, ou toutes, de la moins chère à la plus chère, aussi loin que va la bourse. Les planches de la caravane paient leur part d'abord.
      if (action.planches && !s.caravane.planches) throw refus("PAS_DE_PLANCHES");
      if (action.id && !s.degats.choses.includes(action.id)) throw refus("RIEN_A_REPARER");
      const choses = action.id ? [action.id] : [...new Set([...dabord(s), ...parPrix(s)])], aide = action.planches ? PLANCHES : 0;
      let total = 0, faits = 0;
      for (const id of choses) { const prix = prixReparation(id, s.batiments, s.tarif); if (total + prix <= s.pieces + aide) { total += prix; retirer(s, [id]); faits++; } }
      if (!faits) throw refus("PIECES");
      if (action.planches) s.caravane.planches = 0;
      const prix = Math.max(0, total - aide);
      s.pieces -= prix;
      evenement = { ...evenement, crans: faits, prix };
      break;
    }
    case "finir": {
      // Réparer pour de bon ce que les habitants ont fait tenir.
      if (!s.rafistoles[action.id]) throw refus("RIEN_A_REPARER");
      const prix = prixPlusTard(action.id, s.batiments, s.rafistoles[action.id], s.tarif);
      if (s.pieces < prix) throw refus("PIECES");
      s.pieces -= prix;
      delete s.rafistoles[action.id];
      if (actif(s, "arret")?.id === action.id) s.malus = null;
      evenement = { ...evenement, id: action.id, prix };
      break;
    }
    case "lever": {
      // Le geste qui lève un malus. L'Élan de la balise, et le lieu rallumé d'un Effacé, se jouent dans l'Atlas : c'est lui qui appelle.
      const m = s.malus;
      if (!m || !["brume", "rancune", "pacte"].includes(m.quoi)) throw refus("RIEN_A_LEVER");
      evenement = { ...evenement, quoi: m.quoi, elan: m.quoi === "brume" ? -MALUS.brume.balise : 0 };
      s.malus = null;
      break;
    }
    case "pactiser":
      if (s.pause) throw refus("PAUSE");
      if (!s.batiments.auberge || !s.batiments.remparts || !peut(s, "pacte") || (s.pacte && jour < plus(s.pacte, MALUS.pacte.ecart))) throw refus("PAS_DE_PACTE");
      poser(s, "pacte", jour);
      s.pacte = jour;
      break;
    case "choisir": {
      const r = choisir(s.caravane, action.quoi, { devine: s.batiments.tour >= 3 });
      if (!r) throw refus("PAS_PROPOSE");
      s.caravane = r.caravane;
      evenement = r.evenement;
      break;
    }
    case "pause":
      if (s.pause) throw refus("PAUSE");
      s.pause = jour;
      break;
    case "reprendre":
      if (!s.pause) throw refus("PAS_EN_PAUSE");
      s.pause = null;
      // Le même Effacé attend, et laisse deux jours pour se préparer.
      if (s.attaque.arrive && s.attaque.arrive < plus(jour, PREAVIS[0])) s.attaque.arrive = plus(jour, PREAVIS[0]);
      break;
    case "accepter":
      if (s.pause) throw refus("PAUSE");
      if (s.quete?.etat !== "offerte") throw refus("PAS_DE_QUETE");
      s.quete = { ...s.quete, etat: "prise", depuis: s.avance };
      break;
    case "refuser":
      if (!s.quete) throw refus("PAS_DE_QUETE");
      s.quete = null;
      break;
    case "partir":
      if (s.pause) throw refus("PAUSE");
      if (s.expeditions.length >= PARTIS[s.batiments.ecurie || 0]) throw refus("PERSONNE_DE_LIBRE");
      s.expeditions.push(s.avance);
      break;
    case "acheter": {
      const prix = Object.hasOwn(STYLES, action.style) ? STYLES[action.style] : null;
      if (!prix || !enVente(action.style, semaine, s.batiments.marche || 0)) throw refus("PAS_EN_VENTE");
      if (s.styles[action.style]) throw refus("DEJA_A_TOI");
      if (s.pieces < prix) throw refus("PIECES");
      s.pieces -= prix;
      s.styles[action.style] = { jour, prix };
      evenement = { ...evenement, style: action.style, prix };
      break;
    }
    case "rendre": {
      const x = s.styles[action.style];
      if (!x) throw refus("PAS_A_TOI");
      if (jour > plus(x.jour, RENDRE_JOURS) || s.rendus.includes(action.style)) throw refus("TROP_TARD");
      s.pieces += x.prix;
      delete s.styles[action.style];
      s.rendus.push(action.style);
      break;
    }
    default:
      throw refus("INCONNU");
  }
  return { etat: s, evenements: [evenement] };
}
return { VERSION, nouvelle, avancer, complet, note, approche, prixTravail, empeche, agir };
  })();
  M["progression/regles.mjs"] = (() => {
/* LE GRAND JEU, la progression : ce qui change par rapport à ../economie/regles.mjs, et rien d'autre. Branchée nulle part.
   Pur : ni page, ni réseau, ni horloge, ni hasard. Le pourquoi de chaque nombre est dans docs/human-design-iii/grand-jeu/progression.md. */
const { BATIMENTS: HUIT, PLUS_TARD } = M["economie/regles.mjs"];

/* ---------------------------------------------------------------- bâtir */
/** Un jour où l'on a bougé donne deux étapes de chantier : dix par semaine au plus, cinq jours payés comme les pièces. Elles ne se perdent jamais.
    Deux petites plutôt qu'une grosse : à une séance par semaine, on n'attend plus un mois de quoi payer la suivante. */
const PAR_JOUR = 2;
const ETAPES = [1, 8, 14]; // en combien d'étapes se paie un niveau 1, 2 ou 3
const ETAPES_PETIT = 4;
const PHASES = ["les fondations", "les murs", "le toit"]; // ce que montre un chantier de plusieurs étapes, un tiers chacune

/** Les trois petits bâtiments : un seul niveau. Ils font vivre le village ; ils ne changent ni les pièces, ni les attaques. */
const PETITS = Object.freeze({ four: { prix: [320] }, moulin: { prix: [420] }, scene: { prix: [520] } });
/** Les huit grands : le niveau 1 garde son prix ; les niveaux 2 et 3 coûtent 30 % de plus, à la dizaine (accord de Théo, 29/12/2026), pour que tout bâtir demande plus d'un an. */
const HAUSSE = 1.3;
const BATIMENTS = Object.freeze({ ...Object.fromEntries(Object.entries(HUIT).map(([id, b]) => [id, { prix: b.prix.map((x, i) => (i ? Math.round((x * HAUSSE) / 10) * 10 : x)) }])), ...PETITS });
const NIVEAUX_TOTAL = Object.values(BATIMENTS).reduce((t, b) => t + b.prix.length, 0);
const PRIX_TOTAL = Object.values(BATIMENTS).flatMap((b) => b.prix).reduce((a, b) => a + b, 0);

/** Ce qui ouvre le premier niveau d'un bâtiment : rien (il attend depuis le début), un habitant qui arrive, ou un autre bâtiment. */
const OUVRE = Object.freeze({
  tour: null, remparts: null, auberge: null,
  ecurie: { habitant: "tomaz" }, renard: { batiment: "ecurie" }, forge: { habitant: "thais" }, infirmerie: { habitant: "solene" }, marche: { habitant: "cyprien" },
  four: { habitant: "basile" }, moulin: { batiment: "four" }, scene: { habitant: "maia" },
});
/** Le nombre de niveaux finis avant d'ouvrir un niveau 1, 2 ou 3. */
const NIVEAUX_AVANT = [0, 2, 8];

const niveaux = (batiments) => Object.keys(BATIMENTS).reduce((t, id) => t + (batiments[id] || 0), 0);
const etapesDe = (id, niveau) => (Object.hasOwn(PETITS, id) ? ETAPES_PETIT : ETAPES[niveau - 1]);
/** Après tant de jours sans une étape, le jeu propose le chantier avant les réparations, et « Tout réparer » garde de quoi payer cette étape. */
const CHANTIER_DABORD = 7;
/** Un premier niveau monte d'un coup : il prend les deux étapes du jour. */
const compte = (id, niveau) => (etapesDe(id, niveau) === 1 ? PAR_JOUR : 1);
const phase = (id, niveau, k) => { const n = etapesDe(id, niveau); return n === 1 ? null : PHASES[Math.floor(((k - 1) * PHASES.length) / n)]; };
/** Le prix de la k-ième étape (à partir de 1). Les parts sont rondes ; la dernière prend le reste. */
function prixEtape(id, niveau, k) {
  const prix = BATIMENTS[id].prix[niveau - 1], n = etapesDe(id, niveau), part = Math.round(prix / n / 10) * 10;
  return k < n ? part : prix - part * (n - 1);
}

/* ---------------------------------------------------------------- les vagues de monstres : le calcul est dans vagues.mjs */
/** Une vague par semaine où l'on a bougé, jamais deux dans la même semaine du calendrier. La première vient après PREMIERE_ATTAQUE jours actifs (../economie). */
const PREAVIS = 2; // jours entre l'annonce et l'arrivée
const SOUFFLE = 4; // jours au moins entre une vague regardée et la suivante
const ABSENCE = 7; // au-delà de ce nombre de jours sans bouger, la vague annoncée attend
const REPIT = 2; // jours laissés au retour
/** La taille suit les niveaux finis du village, jamais le sport ni le niveau TITAN : trois monstres jusqu'à trois niveaux, quarante quand tout est bâti.
    courbe : sous 1, les vagues grossissent d'abord vite, puis de moins en moins. */
const OMBRES = Object.freeze({ debut: 3, fin: 40, des: 3, courbe: 0.6 });
const VARIE = 0.25; // une vague ordinaire fait jusqu'à un quart de plus ou de moins
const GRANDE_TOUTES = 4, GRANDE_FORCE = 2.3; // une fois sur quatre, un grand monstre : la vague pèse 2,3 fois plus
const GRANDE_DES = 8; // le premier à la huitième vague : la forge a eu le temps d'être rebâtie
/** À l'écran, les monstres viennent par petits groupes : cinq au plus. Le suivant entre quand il n'en reste qu'un du précédent ; le grand vient seul, à la fin. Le résultat n'en dépend pas. */
const GROUPE_MAX = 5, GROUPE_RESTE = 1;
/** Ce que le village arrête sans piège : le feu de la place, la tour et le rempart selon leur niveau. Finis, ils arrêtent à eux seuls les quarante monstres d'une vague ordinaire. */
const FEU = 3, TOUR = [0, 4, 12, 21], REMPART = [0, 3, 10, 16];
/** Les pièges : un usage. Ils ralentissent les monstres, donc la tour a plus de temps. part : ce que le feu et la tour arrêtent en plus.
    forge : le niveau de forge à partir duquel Thaïs le vend. Un piège par niveau laissait un grand monstre sur six ou sept, ou plus, impossible à arrêter au milieu du jeu. */
const PIEGES = Object.freeze({ lanternes: { prix: 50, part: 0.4, forge: 1 }, clochettes: { prix: 85, part: 0.7, forge: 1 }, braises: { prix: 140, part: 1.1, forge: 2 } });
const PIEGES_MAX = 3; // par vague
const FORGE = [1, 1.1, 1.2, 1.3]; // la forge prépare de meilleurs pièges
const GAGNEE = 10; // pièces pour une vague arrêtée
/** Réparer une clôture, un niveau 1, 2 ou 3. Un monstre qui passe abîme un bâtiment, puis un autre : plus de choses abîmées, donc chacune coûte moins. */
const REPARER = [60, 90, 130, 220];
/** Ce qui se répare en premier, par la personne comme par les habitants. */
const DABORD = ["tour", "remparts"];
/** Quand beaucoup est abîmé, les habitants réparent plus vite : par semaine où l'on a bougé, une chose pour trois abîmées, une au moins. */
const EQUIPE = 3;
/** Les habitants réparent seuls, chaque semaine où l'on a bougé, quel que soit son niveau : une vague par semaine ne doit pas les dépasser. */
const ENTRAIDE = [1, 1, 1, 1];
/** Finir pour de bon ce qu'ils ont réparé, avant le niveau suivant : le prix d'une réparation, une seule fois par bâtiment, quel que soit le nombre de vagues.
    Trois fois ce prix rendrait réparer aussi rapide que laisser faire, mais se reposer exprès ferait alors gagner jusqu'à cinq semaines. */
const DETTE = 1 / PLUS_TARD;
/** La première vague qui abîme : une seule chose, à ce prix au plus. Laissée aux habitants, elle est remise à neuf sans rien à payer plus tard. */
const PREMIERE = 80;
/** Le repos du village : le bouton « pause » et le bouton « blessure » font la même chose, et le village ne sait pas lequel. Ni vague, ni pièce ; les pièces déjà gagnées se dépensent.
    SANS_PIECES : les pièces reviennent le jour du retour, mais jamais moins de cinq jours après l'appui. Avec moins, se reposer entre deux séances ne coûtait rien et faisait gagner jusqu'à
    deux semaines sur soixante-quinze. Un vrai repos de cinq jours ou plus n'en voit rien.
    SUITE : jours au moins entre une vague qui avait reculé et la suivante.
    La vague attendue recule une fois : tant de jours au moins après le retour des pièces, davantage après un repos de plus de LONG jours. */
const SANS_PIECES = 5, REPORT = 3, LONG = 14, REPORT_LONG = 7, SUITE = 5;

/* ---------------------------------------------------------------- les habitants */
/** Quand chacun arrive. jours : jours où l'on a bougé. semaine : la énième semaine où l'on a bougé. Les deux : la première des deux conditions remplie. avec : arrive le même jour. */
const ARRIVEES = Object.freeze([
  ["isaure", { jours: 0 }], ["joren", { jours: 0, avec: "isaure" }], ["marthe", { jours: 2 }], ["lison", { jours: 3 }], ["tomaz", { jours: 6, semaine: 3 }],
  ["ruben", { semaine: 4 }], ["nine", { semaine: 4, avec: "ruben" }], ["thais", { semaine: 6 }], ["odile", { semaine: 11 }], ["solene", { semaine: 15 }], ["cyprien", { semaine: 19 }],
  ["sacha", { semaine: 24 }], ["basile", { semaine: 29 }], ["gil", { semaine: 34 }], ["maia", { semaine: 39 }], ["anselme", { semaine: 44 }],
].map(([id, quand]) => ({ id, ...quand })));

/* ---------------------------------------------------------------- les moments de vie */
const MOMENTS_PAR_HABITANT = 6;
const MOMENT_DEBUT = 9; // jours après l'ouverture : la première semaine a déjà ses arrivées
const MOMENT_ECART = [7, 8]; // jours au moins entre deux, la première année puis ensuite : les 96 tiennent ainsi deux ans entiers
const MOMENT_REPOS = 21; // jours au moins entre deux moments de la même personne, tant que quelqu'un d'autre peut passer
return { PAR_JOUR, ETAPES, ETAPES_PETIT, PHASES, PETITS, HAUSSE, BATIMENTS, NIVEAUX_TOTAL, PRIX_TOTAL, OUVRE, NIVEAUX_AVANT, niveaux, etapesDe, CHANTIER_DABORD, compte, phase, prixEtape, PREAVIS, SOUFFLE, ABSENCE, REPIT, OMBRES, VARIE, GRANDE_TOUTES, GRANDE_FORCE, GRANDE_DES, GROUPE_MAX, GROUPE_RESTE, FEU, TOUR, REMPART, PIEGES, PIEGES_MAX, FORGE, GAGNEE, REPARER, DABORD, EQUIPE, ENTRAIDE, DETTE, PREMIERE, SANS_PIECES, REPORT, LONG, REPORT_LONG, SUITE, ARRIVEES, MOMENTS_PAR_HABITANT, MOMENT_DEBUT, MOMENT_ECART, MOMENT_REPOS };
  })();
  M["progression/vagues.mjs"] = (() => {
/* LE GRAND JEU : les vagues de monstres. Ils sortent du brouillard, les habitants vont au refuge, la tour et le rempart défendent.
   Dans le code, « ombre » et « ombres » restent les noms des champs : ce sont les monstres.
   Pur et sans hasard : ce que la prévision annonce est exactement ce qui arrive. Les nombres sont dans regles.mjs. */
const { CLOTURE, nombre, prixReparation, tirage } = M["economie/regles.mjs"];
const { actif } = M["economie/malus.mjs"];
const { BATIMENTS, FEU, FORGE, GRANDE_DES, GRANDE_FORCE, GRANDE_TOUTES, GROUPE_MAX, NIVEAUX_TOTAL, OMBRES, PIEGES, PIEGES_MAX, PREMIERE, REMPART, REPARER, TOUR, VARIE, niveaux } = M["progression/regles.mjs"];

/** Les monstres d'une vague ordinaire, sans la variation. Au millionième : une puissance n'a pas le même dernier chiffre sur toutes les machines, et
    le téléphone, le site et le serveur doivent partir du même nombre. */
const taille = (batiments) => Math.round((OMBRES.debut + (OMBRES.fin - OMBRES.debut) * (Math.max(0, niveaux(batiments) - OMBRES.des) / (NIVEAUX_TOTAL - OMBRES.des)) ** OMBRES.courbe) * 1e6) / 1e6;
/** La n-ième vague (à partir de 1) : { ombres, grande, force }. force : ce qu'il faut arrêter. */
function vague({ graine, batiments }, n) {
  const grande = n >= GRANDE_DES && n % GRANDE_TOUTES === 0, varie = n === 1 ? 0 : (tirage(graine ^ 0x0b5e, n) * 2 - 1) * VARIE;
  const ombres = n === 1 ? OMBRES.debut : Math.max(OMBRES.debut, Math.min(OMBRES.fin, Math.round(taille(batiments) * (1 + varie))));
  return { ombres, grande, force: Math.round(ombres * (grande ? GRANDE_FORCE : 1)) };
}
/** Ce que le village arrête avec ces pièges. Un pacte retire un niveau de rempart ; un bâtiment abîmé défend toujours. */
function arret(s, pieges = []) {
  const b = s.batiments, tour = FEU + TOUR[b.tour || 0], mur = REMPART[Math.max(0, (b.remparts || 0) - (actif(s, "pacte") ? 1 : 0))];
  return tour + mur + Math.round(tour * pieges.reduce((t, p) => t + PIEGES[p].part, 0) * FORGE[b.forge || 0]);
}
/** Les pièges que Thaïs vend, selon sa forge. Aucun avant qu'elle soit rebâtie. */
const vendus = (s) => Object.keys(PIEGES).filter((p) => (s.batiments.forge || 0) >= PIEGES[p].forge);
/** Les pièges de la prochaine vague : ceux qui sont posés, et les lanternes offertes par la caravane. Offertes avant la forge, elles attendent. */
const poses = (s) => [...(s.caravane.renseigne && vendus(s).includes("lanternes") && s.progres.pieges.length < PIEGES_MAX ? ["lanternes"] : []), ...s.progres.pieges];

/** Dans quel ordre la n-ième vague s'en prend au village : tous les bâtiments bâtis, décidé d'avance, puis la clôture. */
const cibles = (s, n) => [...Object.keys(BATIMENTS).filter((id) => s.batiments[id]).map((id, i) => [tirage(s.graine ^ 0x2f6e2b1, n * 16 + i), id]).sort((a, b) => a[0] - b[0]).map((x) => x[1]), CLOTURE];
/** L'assaut, une fois la place atteinte : { entrent, coups: [{ tour, ombre, chose }], fuient }. Les monstres qui passent sont numérotés à partir de 1 ; dans une grande vague, le 1 est le grand.
    À chaque tour, chaque monstre encore là abîme une chose encore debout ; puis la tour et le feu frappent. Un petit pèse 1 ; le grand pèse tout le reste de la vague, et ne tombe qu'après les petits.
    Cela finit quand il n'y a plus de monstre, ou plus rien debout : ceux qui restent s'enfuient dans la forêt. */
function assaut(s, v, n, passent, max = Infinity) {
  const b = s.batiments, la = s.degats?.choses || [], debout = cibles(s, n).filter((id) => !la.includes(id)).slice(0, max), coups = [];
  const lourde = v.grande ? v.force - v.ombres + 1 : 0, vivantes = (p) => (p <= 0 ? 0 : v.grande ? 1 + Math.max(0, p - lourde) : p);
  let poids = passent;
  for (let tour = 1; vivantes(poids) && coups.length < debout.length; tour++) {
    for (let ombre = 1; ombre <= vivantes(poids) && coups.length < debout.length; ombre++) coups.push({ tour, ombre, chose: debout[coups.length] });
    if (coups.length < debout.length) poids -= FEU + TOUR[b.tour || 0];
  }
  return { entrent: vivantes(passent), coups, fuient: vivantes(poids) };
}
/** Ce qu'il faut montrer, par petits groupes. e : la prévision, ou l'événement de « regarder ». Rend [{ nombre, geant, passent: [{ ombre, choses, fuit }] }], dans l'ordre d'entrée.
    Rien n'est décidé ici : chaque monstre qui passe abîme exactement ce que « coups » dit. nombre - passent.length : ceux que le village arrête avant la place.
    Ceux qui passent sont répartis tout le long, et ceux qui s'enfuient dans la forêt viennent en dernier. Le grand, numéro 1, est seul à la fin. */
function groupes(e) {
  const petits = e.ombres - (e.grande ? 1 : 0), n = Math.ceil(petits / GROUPE_MAX), premier = e.grande ? 2 : 1, dedans = Math.max(0, e.entrent - premier + 1);
  const qui = (ombre) => ({ ombre, choses: e.coups.filter((c) => c.ombre === ombre).map((c) => c.chose), fuit: ombre <= e.fuient });
  const file = Array(petits).fill(null);
  for (let i = 0; i < dedans; i++) file[Math.floor(((i + 1) * petits) / dedans) - 1] = qui(e.entrent - i);
  const L = Array.from({ length: n }, (_, k) => { const g = file.slice(Math.floor((k * petits) / n), Math.floor(((k + 1) * petits) / n)); return { nombre: g.length, geant: false, passent: g.filter(Boolean) }; });
  return e.grande ? [...L, { nombre: 1, geant: true, passent: e.entrent ? [qui(1)] : [] }] : L;
}
/** Ce qui arrivera, tel que le village est aujourd'hui : { ombres, grande, force, arret, passent, choses, premiere, cout }. pieges : pour essayer autre chose que ce qui est posé. */
function prevision(s, pieges = poses(s)) {
  const n = s.attaque.faites + 1, v = vague(s, n), a = arret(s, pieges), passent = Math.max(0, v.force - a), premiere = !s.progres.abime;
  const { entrent, coups, fuient } = assaut(s, v, n, passent, premiere ? 1 : Infinity), choses = coups.map((c) => c.chose);
  const tarif = premiere || s.degats?.sansSuite ? REPARER.map((x) => Math.min(x, PREMIERE)) : REPARER;
  return { ...v, arret: a, passent, entrent, coups, fuient, choses, premiere: premiere && choses.length > 0, cout: choses.reduce((t, id) => t + prixReparation(id, s.batiments, tarif), 0) };
}
/** Combien de bâtiments seront abîmés. La clôture n'en est pas un. */
const batimentsAbimes = (v) => v.choses.filter((id) => id !== CLOTURE).length;
/** Tout ce que l'on peut encore poser : { pieges, prix, passent, reste, casses }. reste : les réparations qui resteraient ; casses : les bâtiments abîmés. */
function essais(s) {
  const la = poses(s), noms = vendus(s), essais = [[]];
  for (let i = 0; i < essais.length; i++) if (essais[i].length + la.length < PIEGES_MAX) for (const p of noms.slice(noms.indexOf(essais[i].at(-1) || noms[0]))) essais.push([...essais[i], p]);
  return essais.map((pieges) => { const v = prevision(s, [...la, ...pieges]); return { pieges, prix: pieges.reduce((t, p) => t + PIEGES[p].prix, 0), passent: v.passent, reste: v.cout, casses: batimentsAbimes(v) }; });
}
/** Ce qui coûte le moins en tout, pièges et réparations ensemble, en plus de ce qui est posé. pieges vide : autant laisser venir. */
const conseil = (s) => essais(s).sort((a, b) => a.prix + a.reste - b.prix - b.reste || a.pieges.length - b.pieges.length)[0];
/** Les pièges les moins chers pour que rien ne passe, en plus de ce qui est posé. null : aucun ne suffirait. */
const parade = (s) => essais(s).filter((x) => !x.passent).sort((a, b) => a.prix - b.prix || a.pieges.length - b.pieges.length)[0] || null;
/** Ce que l'écran propose d'acheter d'un seul appui, et que le serveur recalcule avant d'accepter : le moins cher pour que rien ne passe ; quand rien n'y suffit, ce qui sauve le plus de
    bâtiments, au plus bas prix. Le moins cher n'a jamais un piège de trop. casses : combien de bâtiments seront abîmés quand même. null : rien à craindre, rien en vente, ou rien qui sauve un bâtiment. */
function secours(s) {
  const v = prevision(s), sans = batimentsAbimes(v);
  if (!v.passent) return null;
  return essais(s).filter((x) => x.pieges.length && (!x.passent || x.casses < sans)).sort((a, b) => Number(a.passent > 0) - Number(b.passent > 0) || a.casses - b.casses || a.prix - b.prix || a.pieges.length - b.pieges.length)[0] || null;
}
/** Ce que ce piège de plus change encore : « seul », « avec » (avec un autre, d'une sorte pas encore posée), « plusieurs » (le même deux fois, ou trois à la fois), ou null. On ne compte que les combinaisons encore
    possibles : avec ceux qui sont posés, dans la limite des places et des pièces. Changer quelque chose : moins de monstres aux maisons, ou moins de choses abîmées. */
function utile(s, piege, la = poses(s), pieces = s.pieces) {
  const noms = vendus(s), suites = [[], ...noms.map((a) => [a]), ...noms.flatMap((a, i) => noms.slice(i).map((b) => [a, b]))];
  let reste = null;
  for (const suite of suites) {
    if (la.length + 1 + suite.length > PIEGES_MAX || [piege, ...suite].reduce((t, p) => t + PIEGES[p].prix, 0) > pieces) continue;
    const sans = prevision(s, [...la, ...suite]), avec = prevision(s, [...la, piege, ...suite]);
    if (avec.entrent >= sans.entrent && avec.choses.length >= sans.choses.length) continue;
    if (!suite.length) return "seul";
    if (suite.length === 1 && suite[0] !== piege && !la.includes(suite[0])) return "avec";
    reste = "plusieurs";
  }
  return reste;
}
/** Ce qu'une vague ordinaire laisserait passer sans piège. id : après avoir fini le prochain niveau de ce bâtiment. */
const debord = (s, id = null) => {
  const b = id ? { ...s.batiments, [id]: (s.batiments[id] || 0) + 1 } : s.batiments;
  return Math.max(0, Math.round(taille(b)) - arret({ ...s, batiments: b }));
};
const jours = (a, b) => nombre(b) - nombre(a);
return { taille, vague, arret, vendus, poses, cibles, assaut, groupes, prevision, conseil, parade, secours, utile, debord, jours };
  })();
  M["progression/partie.mjs"] = (() => {
/* LE GRAND JEU, la progression : une partie. Les deux mêmes fonctions pures que ../economie/partie.mjs, avec les règles de regles.mjs.
     avancer(etat, seances, jour, pas)   agir(etat, action, o)
   L'état est celui de l'économie, plus « progres ». Le temps est toujours donné, jamais lu. */
const Eco = M["economie/partie.mjs"];
const { Atlas, PREMIERE_ATTAQUE, lundi, plus, prixPlusTard, prixReparation } = M["economie/regles.mjs"];
const { actif } = M["economie/malus.mjs"];
const { ABSENCE, ARRIVEES, BATIMENTS, CHANTIER_DABORD, DABORD, DETTE, ENTRAIDE, EQUIPE, GAGNEE, LONG, NIVEAUX_AVANT, NIVEAUX_TOTAL, OUVRE, PIEGES, PIEGES_MAX, PREAVIS, PREMIERE, REPARER, REPIT, REPORT, REPORT_LONG, PAR_JOUR, SANS_PIECES, SOUFFLE, SUITE, compte, etapesDe, niveaux, phase, prixEtape } = M["progression/regles.mjs"];
const { jours, poses, prevision, utile, vendus } = M["progression/vagues.mjs"];

const refus = (code) => Object.assign(new Error(code), { code });
const copie = (x) => JSON.parse(JSON.stringify(x));

/** La brume et la rancune venaient d'une mauvaise défense choisie : il n'y a plus de choix. Le bâtiment à l'arrêt ne retirait plus rien depuis les vagues, et sa phrase aurait fait payer pour rien. Reste le pacte, que l'on choisit. */
const PERMIS = Object.freeze(["pacte"]);
/** Pendant un repos, on ne gagne rien, mais ce qui est déjà gagné se dépense : bâtir, réparer, s'habiller. */
const DEPENSER = ["reparer", "finir", "acheter", "rendre"];

function nouvelle(o) {
  return { ...Eco.nouvelle({ tarif: REPARER, entraide: ENTRAIDE, dabord: DABORD, equipe: EQUIPE, permis: PERMIS, ...o }), progres: {
    poses: {}, // { bâtiment: étapes déjà posées du niveau en cours }
    etapes: 0, // toutes les étapes prises depuis le début : un premier niveau en prend deux
    pose: null, // le jour de la dernière étape posée
    habitants: {}, // { habitant: jour d'arrivée }
    semaine: null, // la dernière semaine active qui a fait venir une vague
    dit: null, // le jour où la vague qui approche a été annoncée
    pieges: [], // les pièges posés pour elle
    abime: false, // une vague a-t-elle déjà abîmé quelque chose ?
    bouge: null, // le dernier jour payé où l'on a bougé
    repos: [], // les repos du village : [{ le, du, au }]. le : l'appui. Sans pièces de du à la veille de au ; au : null tant qu'il dure. La raison ne s'écrit nulle part
    calme: null, // aucune vague avant ce jour
    long: false, // le dernier repos a-t-il été long ? Alors une seule vague ensuite, sans rien rattraper
    normale: null, // la date qu'aurait eue la vague attendue, si un repos l'a fait reculer : elle ne recule qu'une fois
    suite: null, // la date normale de la vague d'avant, si elle avait reculé : la suivante se compte à partir d'elle
    pacte: null, // un pacte signé attend la fin de l'arrêt
    moments: {}, moment: null, // { habitant: moments vus }, et le jour du dernier vu : voir habitants.mjs
  } };
}

/** Les jours où l'on a bougé, cinq par semaine au plus. */
const joursComptes = (s) => Object.values(s.comptes).reduce((a, b) => a + b, 0);
const semainesActives = (s) => Object.values(s.comptes).filter((n) => n > 0).length;
/** Les étapes gagnées et pas encore posées. */
const etapesEnMain = (s) => Math.max(0, joursComptes(s) * PAR_JOUR - s.progres.etapes);

/** Ce jour-là ne donne aucune pièce, ni au village ni ailleurs dans TITAN (niveau, semaine tenue, pub) : le village se repose. Le jour de l'appui compte encore si l'on avait déjà bougé ; celui du retour compte toujours. */
const sansPieces = (s, jour) => s.progres.repos.some((a) => jour >= a.du && (!a.au || jour < a.au));

/** Le prix doux de la première attaque ne vaut que pour elle. Modifie l'état donné. */
const tarif = (s) => { if (!s.degats?.sansSuite) s.tarif = [...REPARER]; return s; };

/** Prévoit la vague suivante : une par semaine active, jamais deux la même semaine du calendrier. Modifie l'état donné.
    Après une vague qui avait reculé, la suivante garde sa date normale : sinon, se reposer à chaque vague en ferait sauter une sur deux. */
function guetter(s, jour) {
  const a = s.attaque, p = s.progres, actives = Object.keys(s.comptes).filter((k) => s.comptes[k] > 0 && k > (p.semaine || "")).sort(), semaine = p.suite ? actives[0] : actives.at(-1);
  if (s.pause || a.arrive || !semaine || (!a.faites && s.avance < PREMIERE_ATTAQUE)) return;
  const d = p.suite || a.finie, apres = (le) => (d && le < plus(d, SOUFFLE) ? plus(d, SOUFFLE) : le), autre = (le) => (d && lundi(le) === lundi(d) ? plus(lundi(le), 7) : le);
  let le = autre(apres(plus(jour, PREAVIS)));
  const normale = p.suite && le > plus(d, 7) ? plus(d, 7) : le;
  if (p.suite && le < plus(a.finie, SUITE)) le = plus(a.finie, SUITE);
  const recule = p.calme && le < p.calme;
  if (recule) le = p.calme;
  a.arrive = le;
  p.normale = recule && p.long ? le : le > normale ? normale : null;
  p.suite = null;
  p.semaine = recule && p.long && lundi(le) > semaine ? lundi(le) : semaine;
}

/** Relit le journal, comme l'économie, puis fait venir les habitants et prévoit la vague suivante. */
function avancer(etat, toutes, jour, tousPas = []) {
  const seances = toutes.filter((x) => !sansPieces(etat, x.jour)), pas = tousPas.filter((x) => !sansPieces(etat, x.jour)), { etat: s, evenements } = Eco.avancer(etat, seances, jour, pas), p = tarif(s).progres;
  const bouges = Object.values(Atlas.semaines(seances, { ouvert: s.ouvert, aujourdhui: jour })).flat().sort();
  p.bouge = bouges.at(-1) || null;
  // Une partie commencée avant peut encore porter un bâtiment à l'arrêt : il s'efface.
  if (actif(s, "arret")) s.malus = null;
  // Ce que les habitants ont réparé se finit une seule fois, même après dix vagues : la dette ne monte pas.
  for (const id of Object.keys(s.rafistoles)) s.rafistoles[id] = DETTE;
  for (const a of ARRIVEES) {
    if (p.habitants[a.id]) continue;
    if (joursComptes(s) < (a.jours ?? Infinity) && semainesActives(s) < (a.semaine ?? Infinity)) break; // toujours dans l'ordre
    if (p.habitants[a.avec] !== jour && Object.values(p.habitants).includes(jour)) break; // un seul par jour, sauf ceux qui viennent ensemble
    p.habitants[a.id] = jour;
    evenements.push({ type: "habitant", id: a.id });
  }
  // L'économie prévoit ses propres attaques : on garde son compte des jours, pas ses dates.
  const i = evenements.findIndex((e) => e.type === "annonce");
  if (i >= 0) { evenements.splice(i, 1); s.attaque.arrive = null; }
  guetter(s, jour);
  if (s.attaque.arrive && !s.pause) {
    // Une absence n'attire personne : la vague attend dans le brouillard, puis laisse deux jours au retour. Le jour même ne compte pas : on regarde la dernière fois d'avant.
    const avant = [bouges.filter((j) => j < jour).at(-1), p.repos.at(-1)?.au].filter(Boolean).sort().at(-1); // un repos a déjà sa règle : il ne compte pas deux fois
    // Sans aucune séance d'avant, l'absence dépasse les 120 jours que le serveur relit.
    if ((!avant || jours(avant, jour) > ABSENCE) && s.attaque.arrive < plus(jour, REPIT)) {
      s.attaque.arrive = plus(jour, REPIT);
      p.dit = null;
      if (s.comptes[lundi(jour)] > 0) p.semaine = lundi(jour); // c'est la vague de cette semaine : pas une de plus
    }
    if (!p.dit && jour >= plus(s.attaque.arrive, -PREAVIS)) { p.dit = jour; evenements.push({ type: "annonce", arrive: s.attaque.arrive }); }
  }
  return { etat: s, evenements };
}

/** Le prochain niveau d'un bâtiment, et l'étape où l'on en est ; null s'il est fini. */
function prochain(s, id) {
  const n = s.batiments[id] || 0;
  if (n >= BATIMENTS[id].prix.length) return null;
  const niveau = n + 1, sur = etapesDe(id, niveau), etape = (s.progres.poses[id] || 0) + 1;
  // Une réparation laissée à finir se paie avec la première étape.
  const reste = (etape === 1 ? prixPlusTard(id, s.batiments, s.rafistoles[id] || 0, s.tarif) : 0) + (s.degats?.choses.includes(id) ? prixReparation(id, s.batiments, s.tarif) : 0);
  return { niveau, etape, sur, phase: phase(id, niveau, etape), prix: prixEtape(id, niveau, etape) + reste, total: BATIMENTS[id].prix[n] };
}
/** Ouvert : la personne peut le choisir, même sans avoir encore les pièces. */
function ouvert(s, id) {
  const n = s.batiments[id] || 0, o = OUVRE[id];
  if (n >= BATIMENTS[id].prix.length) return false;
  if (n === 0) return !o || (o.habitant ? Boolean(s.progres.habitants[o.habitant]) : Boolean(s.batiments[o.batiment]));
  return niveaux(s.batiments) >= NIVEAUX_AVANT[n];
}
const choix = (s) => Object.keys(BATIMENTS).filter((id) => ouvert(s, id));

/** Pourquoi une étape ne peut pas être posée aujourd'hui : un code, ou null. */
function empeche(s, id, jour) {
  if (!Object.hasOwn(BATIMENTS, id)) return "INCONNU";
  const p = prochain(s, id);
  if (!p) return "FINI";
  if (s.degats?.ferme) return "ABIME";
  if (!s.pause && s.attaque.arrive && s.attaque.arrive <= jour) return "ATTAQUE"; // pendant un repos, la vague attend, et l'on peut bâtir
  if (!ouvert(s, id)) return "TROP_TOT";
  if (etapesEnMain(s) < compte(id, p.niveau)) return "BOUGER";
  return s.pieces < p.prix ? "PIECES" : null;
}
/** Faut-il proposer ce chantier avant de payer les réparations ? Oui si la dernière étape date d'une semaine et que tout payer empêcherait la suivante. Une proposition : la personne choisit. */
const chantierDabord = (s, id, jour) => Boolean(s.degats && s.progres.pose && prochain(s, id) && jours(s.progres.pose, jour) >= CHANTIER_DABORD && s.pieces >= prochain(s, id).prix && s.pieces - Eco.note(s) < prochain(s, id).prix);
/** Ce que « Tout réparer » garde pour le chantier : le prix de la prochaine étape, celle du chantier en cours sinon la moins chère, si la dernière date d'une semaine et que tout payer l'empêcherait. 0 : rien. */
function aGarder(s, jour) {
  if (!s.degats || !s.progres.pose || jours(s.progres.pose, jour) < CHANTIER_DABORD) return 0;
  const [etape] = choix(s).map((id) => ({ prix: prochain(s, id).prix, neuf: s.progres.poses[id] ? 0 : 1 })).sort((a, b) => a.neuf - b.neuf || a.prix - b.prix);
  return etape && s.pieces - Eco.note(s) < etape.prix ? Math.min(etape.prix, s.pieces) : 0;
}
const complet = (s) => niveaux(s.batiments) >= NIVEAUX_TOTAL && !Object.keys(s.rafistoles).length;

function agir(etat, action, o) {
  const { jour } = o;
  if (action.v === "batir") {
    const non = empeche(etat, action.id, jour);
    if (non) throw refus(non);
    const s = copie(etat), { id } = action, p = prochain(s, id), avant = copie({ pose: s.progres.pose, poses: s.progres.poses, batiments: s.batiments, rafistoles: s.rafistoles, degats: s.degats, malus: s.malus });
    s.dernier = null;
    s.pieces -= p.prix;
    if (p.etape === 1) delete s.rafistoles[id];
    if (s.degats?.choses.includes(id)) { const choses = s.degats.choses.filter((x) => x !== id); s.degats = choses.length ? { ...s.degats, choses } : null; }
    s.progres.etapes += compte(id, p.niveau);
    s.progres.pose = jour;
    const fini = p.etape === p.sur;
    if (fini) { s.batiments[id] = p.niveau; delete s.progres.poses[id]; } else s.progres.poses[id] = p.etape;
    s.dernier = { jour, prix: p.prix, etapes: compte(id, p.niveau), avant };
    return { etat: s, evenements: [{ type: "batir", id, niveau: p.niveau, etape: p.etape, sur: p.sur, phase: p.phase, prix: p.prix, fini }] };
  }
  if (action.v === "annuler") {
    if (!etat.dernier || etat.dernier.jour !== jour) throw refus("TROP_TARD");
    const s = copie(etat), { avant, prix, etapes } = s.dernier;
    Object.assign(s, { batiments: avant.batiments, rafistoles: avant.rafistoles, degats: avant.degats, malus: avant.malus, dernier: null });
    s.progres.poses = avant.poses;
    s.progres.pose = avant.pose;
    s.progres.etapes -= etapes;
    s.pieces += prix;
    if (!s.batiments.auberge) s.quete = null;
    return { etat: s, evenements: [{ type: "annuler" }] };
  }
  if (action.v === "poser" || action.v === "retirer") return pieger(etat, action, jour);
  if (action.v === "regarder") return regarder(etat, jour);
  if (action.v === "pause" && !etat.pause && etat.attaque.arrive && etat.attaque.arrive <= jour) { // les monstres sont déjà là : cette vague se termine d'abord
    const la = regarder(etat, jour), r = agir(la.etat, action, o);
    return { etat: r.etat, evenements: [...la.evenements, ...r.evenements] };
  }
  const depense = etat.pause && DEPENSER.includes(action.v), garde = action.v === "reparer" && !action.id ? aGarder(etat, jour) : 0;
  let r;
  try { r = Eco.agir(depense || garde ? { ...etat, pause: depense ? null : etat.pause, pieces: etat.pieces - garde } : etat, action, o); } catch (e) {
    throw garde && e.code === "PIECES" ? refus("RESERVE") : e; // il faut choisir une chose précise, ou laisser faire
  }
  if (garde) { r.etat.pieces += garde; r.evenements[0].garde = garde; }
  if (depense) r.etat.pause = etat.pause;
  tarif(r.etat);
  if (action.v === "pause") reposer(r.etat, jour);
  if (action.v === "reprendre") Object.assign(r.evenements[0], rouvrir(r.etat, etat, jour));
  return r;
}

/** Le village se repose : ni pièce, ni vague, ni réparation qui avance, ni pacte qui s'use. Modifie l'état donné, comme rouvrir. */
function reposer(s, jour) {
  const p = s.progres;
  p.repos.push({ le: jour, du: p.bouge === jour ? plus(jour, 1) : jour, au: null });
  if (actif(s, "pacte")) { p.pacte = s.malus; s.malus = null; }
}
/** Rend ce qu'il faut dire : le jour où les pièces reviennent, et le jour de la vague ou, si elle n'est pas encore prévue, le premier où elle peut venir. */
function rouvrir(s, avant, jour) {
  const p = s.progres, r = p.repos.at(-1), duree = jours(r.le, jour), a = s.attaque;
  if (p.pacte) { s.malus = { ...p.pacte, fin: plus(p.pacte.fin, duree) }; p.pacte = null; }
  a.arrive = avant.attaque.arrive; // l'économie laissait toujours deux jours
  if (!duree) { p.repos.pop(); return { pieces: jour }; } // le même jour : rien ne s'est passé
  const tot = plus(r.le, SANS_PIECES);
  r.au = jour > tot ? jour : tot;
  p.dit = null;
  const long = duree > LONG, calme = plus(r.au, long ? REPORT_LONG : REPORT);
  if (!a.arrive) { p.calme = calme; p.long = long; return { pieces: r.au, vague: calme }; }
  if (p.normale) { if (a.arrive < r.au) a.arrive = r.au; } // elle a déjà reculé une fois : elle est là dès que les pièces reviennent
  else if (a.arrive < calme) {
    p.normale = long ? calme : a.arrive; a.arrive = calme;
    if (long) p.semaine = lundi(calme); // après un long repos, une seule vague : celle de la semaine où elle vient
  }
  return { pieces: r.au, vague: a.arrive };
}

/** Un piège : de l'annonce, deux jours avant, jusqu'à ce qu'on lance l'attaque, quand `regarder` calcule le résultat. Jamais après. */
function pieger(etat, { v, piege }, jour) {
  const s = copie(etat), p = s.progres;
  if (!Object.hasOwn(PIEGES, piege)) throw refus("INCONNU");
  const { prix } = PIEGES[piege];
  if (v === "retirer") {
    if (!p.pieges.includes(piege)) throw refus("PAS_POSE");
    p.pieges.splice(p.pieges.indexOf(piege), 1);
    s.pieces += prix;
    return { etat: s, evenements: [{ type: v, piege, prix }] };
  }
  if (s.pause) throw refus("PAUSE");
  if (!s.attaque.arrive || s.attaque.arrive > plus(jour, PREAVIS)) throw refus("PAS_ENCORE");
  if (!vendus(s).includes(piege)) throw refus("FORGE"); // Thaïs ne le vend pas encore
  if (!prevision(s).passent) throw refus("INUTILE"); // jamais une pièce pour rien
  if (poses(s).length >= PIEGES_MAX) throw refus("COMPLET");
  if (s.pieces < prix) throw refus("PIECES");
  if (!utile(s, piege)) throw refus("INUTILE"); // ni seul, ni avec un autre que l'on peut encore payer
  p.pieges.push(piege);
  s.pieces -= prix;
  s.dernier = null;
  return { etat: s, evenements: [{ type: v, piege, prix }] };
}

/** La vague sort du brouillard. Rien à choisir : ce que la prévision disait arrive. */
function regarder(etat, jour) {
  const s = copie(etat), a = s.attaque, p = s.progres;
  if (s.pause) throw refus("PAUSE");
  if (!a.arrive || a.arrive > jour) throw refus("PAS_ENCORE");
  const v = prevision(s), offert = poses(s).length > p.pieges.length && prevision(s, p.pieges).passent > 0, pieges = offert ? poses(s) : p.pieges, la = s.degats?.choses || [], id = v.grande ? "grande" : "ombre";
  // Les lanternes de la caravane ne brûlent que si elles servent.
  if (offert) s.caravane.renseigne = false;
  s.attaque = { faites: a.faites + 1, depuis: s.avance, arrive: null, finie: jour };
  Object.assign(p, { dit: null, pieges: [], suite: p.normale, normale: null });
  s.dernier = null;
  if (!s.connus.includes(id)) s.connus.push(id);
  if (actif(s, "pacte")) s.malus.vues = (s.malus.vues || 0) + 1;
  if (!v.passent) s.pieces += GAGNEE;
  if (v.choses.length) {
    p.abime = true;
    const doux = v.premiere || s.degats?.sansSuite; // tant que la première n'est pas réparée, son prix doux vaut pour tout
    // Le village reste ouvert : avec une vague par semaine, fermer bloquerait les travaux.
    s.degats = { choses: [...la, ...v.choses], semaine: lundi(jour), reste: 1, ferme: false, ...(doux && { sansSuite: true }) };
    if (doux) s.tarif = REPARER.map((x) => Math.min(x, PREMIERE));
  }
  guetter(s, jour);
  // geant : l'ancien nom de « grande », que lit encore la mémoire du village.
  return { etat: s, evenements: [{ type: "regarder", id, ombres: v.ombres, grande: v.grande, geant: v.grande, arretees: v.force - v.passent, force: v.force, passent: v.passent, entrent: v.entrent, coups: v.coups, fuient: v.fuient, pieges, choses: v.choses, crans: v.choses.length, note: Eco.note(s), n: v.passent ? 0 : GAGNEE, premiere: v.premiere }] };
}
return { PERMIS, nouvelle, joursComptes, semainesActives, etapesEnMain, sansPieces, avancer, prochain, ouvert, choix, empeche, chantierDabord, aGarder, complet, agir };
  })();
  M["progression/habitants.mjs"] = (() => {
/* Les seize habitants : qui ils sont, comment ils arrivent, à qui ils tiennent, et leurs six moments de vie.
   Un moment se vit une fois, dans l'ordre, et attend la personne : rien ne se perd si elle ne vient pas. Il ne donne aucune pièce.
   reste : ce qui se voit ensuite pour toujours. dessin : ce que le prototype ne sait pas encore montrer. Pur. */
const { nombre } = M["economie/regles.mjs"];
const { MOMENT_DEBUT, MOMENT_ECART, MOMENT_REPOS } = M["progression/regles.mjs"];

/** m("texte", ["avec"], "gestes", "objets", { reste, dessin }) */
const m = (texte, avec = [], gestes = "", objets = "", o = {}) => ({ texte, avec, gestes: gestes.split(" ").filter(Boolean), objets: objets.split(" ").filter(Boolean), ...o });

const HABITANTS = Object.freeze({
  isaure: { nom: "Isaure", metier: "éclaireuse, garde le feu", manie: "remet une bûche dès qu’on la regarde", manque: "son frère, parti par la route", arrive: "Elle est là depuis toujours. Elle garde le feu, seule.",
    liens: { joren: "il remplit son bol sans rien demander", nine: "elle lui confie le feu" }, fil: ["seule près du feu", "laisse sa porte ouverte le jour", "partage la garde du feu avec Nine"],
    moments: [
      m("Isaure pose deux bols près du feu. Personne ne prend le deuxième.", [], "pencher assis", "", { reste: "un deuxième bol près du feu", dessin: "bol" }),
      m("Isaure regarde la route, longtemps. Elle dit qu’elle surveille le temps.", [], "guette debout", "baton"),
      m("Joren remplit le deuxième bol d’Isaure. Il ne pose pas de question.", ["joren"], "seau pencher assis", "seau"),
      m("Isaure confie une lettre à Odile. Elle ne dit pas pour qui.", ["odile"], "parler debout", "", { dessin: "lettre" }),
      m("Tomaz répare la porte d’Isaure. Pour une fois, elle reste ouverte.", ["tomaz"], "marteau debout", "marteau", { reste: "sa porte ouverte le jour", dessin: "porte ouverte" }),
      m("Isaure apprend à Nine à garder le feu.", ["nine"], "parler pencher", "", { reste: "Nine garde parfois le feu" }),
    ] },
  joren: { nom: "Joren", metier: "porteur d’eau et de nouvelles", manie: "arrive toujours un peu en retard", manque: "un seau, perdu il y a longtemps", arrive: "Le puits marche. Il pose ses seaux et ne repart plus.",
    liens: { isaure: "il s’inquiète pour elle en silence", gil: "ils parlent d’eau pendant des heures" }, fil: ["compte ses seaux", "ses nouvelles arrivent un peu plus tôt", "ses nouvelles sont écrites, avec la date"],
    moments: [
      m("Joren compte ses seaux. Il en manque un, comme toujours.", [], "pencher debout", "seau"),
      m("Joren arrose un rang pour Marthe. C’était le mauvais rang.", ["marthe"], "seau pencher parler", "seau"),
      m("Joren annonce à Lison que son pain est cuit. Elle le mange déjà.", ["lison"], "parler outil", "pain"),
      m("Odile donne une nouvelle à Joren. Pour une fois, elle est toute fraîche.", ["odile"], "parler saluer", "baton"),
      m("Sacha retrouve le seau perdu de Joren. Il servait de tambour.", ["sacha"], "ouvrage joie", "seau", { reste: "un tambour près du feu", dessin: "tambour posé" }),
      m("Anselme écrit les nouvelles de Joren, avec la bonne date.", ["anselme"], "parler ouvrage", "cahier", { reste: "un panneau de nouvelles au puits", dessin: "panneau" }),
    ] },
  marthe: { nom: "Marthe", metier: "jardinière", manie: "fait la leçon aux mauvaises herbes", manque: "quelqu’un à qui apprendre", arrive: "Elle a vu de l’eau. Elle a sorti ses graines.",
    liens: { lison: "des pommes contre du pain", nine: "elle lui donne un rang" }, fil: ["jardine seule, tôt le matin", "échange ses récoltes", "apprend à Nine"],
    moments: [
      m("Un rouge-gorge suit Marthe partout. Elle fait semblant de ne rien voir.", [], "outil_marche pencher", "beche", { reste: "le rouge-gorge de Marthe", dessin: "rouge-gorge" }),
      m("Marthe apporte des pommes à Lison. Elle repart avec du pain.", ["lison"], "seau parler", "pommes pain"),
      m("Marthe sème une rangée de plus. Elle ne dit pas pour qui.", [], "pencher outil", "beche", { reste: "une rangée de plus au potager", dessin: "rangée de semis" }),
      m("Marthe et Solène veulent la même menthe. Elles coupent le pied en deux.", ["solene"], "pencher parler", ""),
      m("Nine marche sur les semis. Marthe lui donne un rang à elle.", ["nine"], "pencher parler", "beche", { reste: "le rang de Nine", dessin: "petit rang" }),
      m("Marthe pose un banc au bord du potager. Le rouge-gorge arrive avant elle.", [], "tirer assis", "", { reste: "un banc au potager", dessin: "banc, rouge-gorge" }),
    ] },
  lison: { nom: "Lison", metier: "boulangère", manie: "fait goûter tout le monde", manque: "un vrai four", arrive: "Elle sent le feu et demande si on peut y cuire.",
    liens: { marthe: "du pain contre des pommes", basile: "il commande, elle rit" }, fil: ["cuit au bord du feu", "nourrit tout le village", "apprend le pain à Nine"],
    moments: [
      m("Lison fait goûter son premier pain. Il est noir d’un côté.", [], "outil parler", "pain"),
      m("Lison garde un pain chaud pour Joren. Il arrive quand il est froid.", ["joren"], "outil parler debout", "pain"),
      m("Lison demande un vrai four à Tomaz. Il mesure la place sans répondre.", ["tomaz"], "parler ouvrage", "poutre"),
      m("Lison cuit un pain en forme de village. Personne n’ose le couper.", [], "outil joie", "pain", { dessin: "pain en forme de village" }),
      m("Basile commande vingt pains. Lison recompte trois fois, puis elle rit.", ["basile"], "parler joie", "pain"),
      m("Nine pétrit son premier pain. Lison le pose au milieu des autres.", ["nine"], "ouvrage outil", "pain", { reste: "le pain de Nine, plus petit, dans la corbeille" }),
    ] },
  tomaz: { nom: "Tomaz", metier: "charpentier", manie: "tape le bois pour l’écouter", manque: "le dire, quand il est content", arrive: "Il descend de la forêt, une poutre sur l’épaule.",
    liens: { thais: "son bois, son fer", nine: "elle lit ses marques" }, fil: ["parle à ses poutres", "travaille avec Thaïs", "explique enfin ses marques"],
    moments: [
      m("Tomaz tape sur une poutre et l’écoute. Celle-là lui plaît.", [], "marteau debout", "marteau poutre"),
      m("Marthe trouve une marque sous une poutre. Tomaz regarde ailleurs.", ["marthe"], "guette debout", "", { reste: "une marque sous chaque toit", dessin: "marque gravée" }),
      m("Tomaz apporte un clou tordu à Thaïs. Elle le redresse d’un coup.", ["thais"], "parler marteau", "marteau"),
      m("Sacha grimpe sur un toit neuf. Tomaz reste dessous, les bras ouverts.", ["sacha"], "guette debout", "", { dessin: "quelqu’un sur un toit" }),
      m("Nine demande ce que veut dire la marque. Tomaz répond : « Merci. »", ["nine"], "parler debout", ""),
      m("Tomaz et Thaïs finissent un banc : son bois, son fer.", ["thais"], "marteau assis", "marteau poutre", { reste: "leur banc sur la place", dessin: "banc de bois et de fer" }),
    ] },
  thais: { nom: "Thaïs", metier: "forgeronne", manie: "donne un prénom à ses marteaux", manque: "un air à suivre en travaillant", arrive: "On l’entend avant de la voir : elle traîne une enclume.",
    liens: { tomaz: "ils travaillent sans un mot", maia: "elles battent la mesure ensemble" }, fil: ["parle fort, travaille seule", "forge pour les autres", "ses coups de marteau suivent la musique"],
    moments: [
      m("Thaïs pose son enclume avant son sac. Le sol tremble un peu.", [], "tirer debout", "", { dessin: "enclume" }),
      m("Thaïs refait l’anse d’un seau de Joren. Elle y grave un poisson.", ["joren"], "marteau parler", "marteau seau"),
      m("Tomaz et Thaïs travaillent côte à côte. Ils n’ont pas dit un mot.", ["tomaz"], "marteau ouvrage", "marteau"),
      m("Thaïs forge une louche pour Solène. Elle voulait une petite cuillère.", ["solene"], "marteau parler", "marteau louche"),
      m("Cyprien veut vendre une clé de Thaïs. Elle n’ouvre rien, dit-elle.", ["cyprien"], "parler debout", "", { dessin: "clé" }),
      m("Maïa joue près de la forge. Les coups de marteau tombent en mesure.", ["maia"], "marteau joie", "marteau", { reste: "le marteau suit la musique", dessin: "flûte" }),
    ] },
  odile: { nom: "Odile", metier: "messagère", manie: "une pomme dans chaque poche", manque: "un endroit où poser son sac", arrive: "Elle passait. Elle a demandé s’il restait de la soupe.",
    liens: { basile: "il lui garde une chambre", gil: "ils attendent bien ensemble" }, fil: ["repart chaque matin", "laisse des choses derrière elle", "pose son sac pour de bon"],
    moments: [
      m("Odile vide ses poches : trois pommes, deux lettres, un caillou.", [], "pencher debout", "pommes", { dessin: "lettre" }),
      m("Odile rapporte des graines d’un autre hameau. Marthe ne les connaît pas.", ["marthe"], "parler pencher", "panier", { reste: "des fleurs inconnues au potager", dessin: "fleurs bleues" }),
      m("Odile part à l’aube. Joren lui souhaite bon voyage à midi.", ["joren"], "outil_marche saluer", "baton"),
      m("Basile garde une chambre pour Odile. Elle y laisse son bâton.", ["basile"], "parler debout", "baton", { reste: "son bâton contre le mur" }),
      m("Odile et Gil attendent la fin de la pluie. Il fait beau depuis longtemps.", ["gil"], "assis parler", ""),
      m("Odile pose son sac pour de bon. Elle garde une pomme en poche.", [], "pencher assis", "pommes", { reste: "son sac pendu à un clou", dessin: "sac pendu" }),
    ] },
  solene: { nom: "Solène", metier: "guérisseuse", manie: "sent tout avant d’y toucher", manque: "une tisane que quelqu’un finirait", arrive: "Elle suit une odeur de menthe jusqu’au potager.",
    liens: { marthe: "la moitié d’un pied de menthe", isaure: "elles se taisent bien ensemble" }, fil: ["fait boire tout le monde", "connaît le goût de chacun", "laisse Nine soigner les branches"],
    moments: [
      m("Solène étend ses herbes au soleil. Tout le village sent la menthe.", [], "etendre", "gerbe", { reste: "des herbes qui sèchent" }),
      m("Solène fait boire une tisane à Tomaz. Il finit le bol par politesse.", ["tomaz"], "parler assis", "", { dessin: "bol" }),
      m("Solène s’assoit près d’Isaure. Elles se taisent, et c’est très bien.", ["isaure"], "assis", ""),
      m("Sacha goûte toutes les tisanes. Solène note chaque grimace.", ["sacha"], "ouvrage joie", "cahier", { dessin: "bol" }),
      m("Solène sert de l’eau chaude à Basile. Il la trouve très réussie.", ["basile"], "parler assis", "", { dessin: "bol" }),
      m("Nine soigne une branche cassée. Solène lui prête son fil.", ["nine"], "ouvrage pencher", "", { reste: "une branche avec un fil rouge", dessin: "branche et fil" }),
    ] },
  cyprien: { nom: "Cyprien", metier: "marchand", manie: "marchande même quand c’est offert", manque: "des gens qui le connaissent par son nom", arrive: "Sa charrette grince. Il dit que c’est un modèle rare.",
    liens: { lison: "il paie toujours le double", nine: "elle vend mieux que lui" }, fil: ["vend des choses inutiles", "perd ses paris et reste", "laisse son étal à Nine"],
    moments: [
      m("Cyprien déballe son étal. Il garde le plus beau pour lui.", [], "pencher ouvrage", "panier", { dessin: "étal" }),
      m("Cyprien marchande un pain avec Lison. Il finit par payer le double.", ["lison"], "parler outil", "pain"),
      m("Cyprien perd un pari contre Sacha. Il balaie la place jusqu’à midi.", ["sacha"], "balayer joie", "balai"),
      m("Odile regarde la carte de Cyprien. Elle est fausse, et il le savait.", ["odile"], "parler guette", "", { dessin: "carte" }),
      m("Cyprien offre à Thaïs une enclume de poche. Elle la porte en collier.", ["thais"], "parler joie", "", { reste: "l’enclume en collier de Thaïs", dessin: "collier" }),
      m("Nine tient l’étal de Cyprien. Elle vend tout contre des cailloux.", ["nine"], "parler joie", "panier", { reste: "un tas de cailloux sur l’étal", dessin: "étal" }),
    ] },
  sacha: { nom: "Sacha", metier: "invente des jeux, pend les lanternes", manie: "tout de travers, exprès", manque: "un jeu où l’on gagne tous ensemble", arrive: "Une lanterne avance toute seule dans le noir. C’est Sacha.",
    liens: { isaure: "elle redresse ses lanternes", gil: "une minute de silence" }, fil: ["joue à tout, tout le temps", "invente des jeux pour les autres", "laisse Nine gagner"],
    moments: [
      m("Sacha pend une lanterne de travers. Exprès.", [], "outil etendre", "lanterne", { reste: "une lanterne penchée sur la place", dessin: "lanterne pendue" }),
      m("Isaure redresse la lanterne de Sacha. Le lendemain, elle penche encore.", ["isaure"], "etendre debout", "lanterne"),
      m("Sacha invente un jeu. Personne ne connaît les règles, et Joren gagne.", ["joren"], "joie parler", "pierre"),
      m("Sacha imite la cloche de Ruben. Tout le monde sort pour rien.", ["ruben"], "course saluer joie", "casserole"),
      m("Gil apprend à Sacha à se taire. Cela dure presque une minute.", ["gil"], "assis debout", "canne"),
      m("Sacha laisse Nine gagner. Nine l’a vu, et ne dit rien.", ["nine"], "joie parler", "pierre", { reste: "un jeu tracé sur la place", dessin: "tracé au sol" }),
    ] },
  basile: { nom: "Basile", metier: "aubergiste", manie: "ajoute une chaise, au cas où", manque: "une salle pleine", arrive: "Il demande combien on est, et sort une marmite de plus.",
    liens: { ruben: "un bol chaud, chaque soir", odile: "une chambre toujours prête" }, fil: ["compte les chaises vides", "connaît le plat préféré de chacun", "n’a plus de chaise libre"],
    moments: [
      m("Basile compte les chaises. Il en ajoute une, au cas où.", [], "tirer debout", "", { reste: "une chaise de plus devant l’auberge", dessin: "chaise" }),
      m("Basile et Lison comparent leurs soupes. Isaure gagne sans avoir joué.", ["lison", "isaure"], "ouvrage parler", "louche casserole"),
      m("Basile reconnaît une assiette sur l’étal de Cyprien. C’était la sienne.", ["cyprien"], "parler guette", "", { dessin: "assiette" }),
      m("Basile porte un bol à Ruben. Il redescend avec une histoire d’étoiles.", ["ruben"], "porte raconte", "", { dessin: "bol" }),
      m("Basile demande un air à Maïa. Il s’essuie les yeux avec son torchon.", ["maia"], "assis debout", "linge", { dessin: "flûte" }),
      m("Anselme lit à Basile ses premiers menus. Il se souvient de chaque plat.", ["anselme"], "raconte assis", "cahier"),
    ] },
  ruben: { nom: "Ruben", metier: "guetteur", manie: "voit très loin, trébuche de près", manque: "une nuit entière de sommeil", arrive: "Il choisit le point le plus haut. Sa fille choisit un caillou.",
    liens: { nine: "c’est sa fille", basile: "un bol chaud contre une histoire" }, fil: ["reste là-haut", "descend quand on l’appelle", "descend tout seul pour la soupe"],
    moments: [
      m("Ruben voit une barque à l’autre bout du lac. Il rate la marche.", [], "guette pencher", ""),
      m("Isaure et Ruben guettent ensemble. Elle voit le nuage avant lui.", ["isaure"], "guette parler", "baton"),
      m("Ruben s’endort debout. Solène pose un drap sur ses épaules.", ["solene"], "debout etendre", "linge"),
      m("Nine prête un caillou à son père. Il le garde avec lui là-haut.", ["nine"], "parler saluer", "", { reste: "un caillou sur le rebord de la tour", dessin: "caillou" }),
      m("Ruben annonce la pluie. Gil l’avait entendue une heure plus tôt.", ["gil"], "saluer guette", ""),
      m("Ruben descend pour la soupe. Personne ne l’avait appelé.", [], "marche assis", "", { reste: "sa place au coin du feu" }),
    ] },
  nine: { nom: "Nine", metier: "sept ans", manie: "donne un nom à ses cailloux", manque: "savoir écrire le sien", arrive: "Elle descend des épaules de son père. Elle compte les gens.",
    liens: { ruben: "c’est son père", tomaz: "il grave sa taille" }, fil: ["cache ses cailloux partout", "aide à tout, surtout à goûter", "a grandi, et sait écrire son nom"],
    moments: [
      m("Nine trie ses cailloux. « Ruben m’a trouvée en guettant. C’est sa meilleure trouvaille, il dit. »", ["ruben"], "pencher parler", "", { dessin: "cailloux" }),
      m("Nine a planté un caillou. Marthe l’arrose sans rien dire.", ["marthe"], "seau pencher", "seau", { reste: "un caillou planté au potager", dessin: "caillou planté" }),
      m("Tomaz grave la taille de Nine sur un poteau.", ["tomaz"], "ouvrage debout", "", { reste: "une première marque sur le poteau", dessin: "poteau marqué" }),
      m("Thaïs forge un marteau à la taille de Nine. Il tient dans une poche.", ["thais"], "marteau joie", "marteau"),
      m("Anselme apprend à Nine à écrire son nom. Elle l’écrit partout.", ["anselme"], "assis ouvrage", "cahier", { reste: "« Nine » écrit un peu partout", dessin: "lettres à la craie" }),
      m("Tomaz fait une marque plus haute. Nine vérifie deux fois.", ["tomaz"], "ouvrage joie", "", { reste: "une deuxième marque, plus haute", dessin: "poteau marqué" }),
    ] },
  gil: { nom: "Gil", metier: "pêcheur", manie: "relâche presque tout", manque: "quelqu’un qui écoute le lac avec lui", arrive: "Un matin, une barque est là. Il dort dedans.",
    liens: { joren: "l’eau du puits contre l’eau du lac", isaure: "une seule sortie en barque" }, fil: ["pêche seul au ponton", "emmène Nine écouter", "emmène Isaure sur le lac"],
    moments: [
      m("Gil relâche un poisson. Il lui dit à demain.", [], "pecher pencher", "canne", { dessin: "poisson" }),
      m("Gil et Joren parlent d’eau pendant une heure. Pas de la même.", ["joren"], "assis parler", "seau"),
      m("Gil apprend à Nine à écouter le lac. Elle entend surtout son ventre.", ["nine"], "assis guette", ""),
      m("Cyprien achète un poisson que Gil n’a pas encore pêché.", ["cyprien"], "parler pecher", "canne"),
      m("Gil apporte des algues au potager. Marthe les renifle, puis dit oui.", ["marthe"], "seau pencher", "panier"),
      m("Gil emmène Isaure sur le lac. Elle rame, il écoute.", ["isaure"], "assis outil", "rame", { reste: "deux places dans la barque", dessin: "barque sur l’eau" }),
    ] },
  maia: { nom: "Maïa", metier: "musicienne", manie: "cherche une note dans chaque objet", manque: "un air qui parle d’ici", arrive: "On entend un air sur la route, puis on la voit.",
    liens: { thais: "le marteau donne la mesure", ruben: "il siffle, elle répond" }, fil: ["joue les airs des autres", "joue avec chacun", "a écrit l’air du village"],
    moments: [
      m("Maïa cherche une note. Elle la trouve dans un seau de Joren.", ["joren"], "pencher joie", "seau"),
      m("Maïa joue vite. Sacha danse lentement, exprès.", ["sacha"], "joie debout", "", { dessin: "flûte" }),
      m("Maïa joue pour le lac. Gil affirme que les poissons ont aimé.", ["gil"], "debout assis", "", { dessin: "flûte" }),
      m("Ruben siffle un air de là-haut. Maïa le reprend d’en bas.", ["ruben"], "guette saluer", "", { dessin: "flûte" }),
      m("Maïa joue un air ancien. Isaure connaît les paroles, et se tait.", ["isaure"], "assis debout", "", { dessin: "flûte" }),
      m("Maïa a écrit l’air du village. Chacun y reconnaît son bruit.", [], "debout joie", "", { reste: "l’air du village, certains soirs", dessin: "flûte, et une musique" }),
    ] },
  anselme: { nom: "Anselme", metier: "écrit ce que le village oublierait", manie: "cherche ses lunettes, sur son front", manque: "une histoire qui finit bien", arrive: "Il s’arrête devant le puits et demande qui l’a réparé.",
    liens: { isaure: "il lui lit un nom", nine: "il lui apprend à écrire" }, fil: ["pose des questions à tous", "connaît les secrets, n’en dit aucun", "lit l’histoire du village à voix haute"],
    moments: [
      m("Anselme cherche ses lunettes. Elles sont sur son front.", [], "guette ouvrage", "cahier"),
      m("Anselme demande à Joren son premier souvenir d’ici. Il en a deux.", ["joren"], "parler ouvrage", "cahier"),
      m("Lison trouve les lunettes d’Anselme dans la farine.", ["lison"], "parler joie", ""),
      m("Anselme lit à Isaure un nom gravé sur le vieux mur. Elle écoute.", ["isaure"], "raconte debout", "cahier"),
      m("Anselme a trouvé toutes les marques de Tomaz. Il garde le secret.", ["tomaz"], "guette ouvrage", "cahier"),
      m("Anselme lit l’histoire du village, depuis le puits. Tout le monde est là.", [], "raconte assis joie", "cahier", { reste: "un livre sur la table de l’auberge", dessin: "livre", dernier: true }),
    ] },
});
const MOMENTS = Object.freeze(Object.entries(HABITANTS).flatMap(([qui, h]) => h.moments.map((x, i) => ({ id: `${qui}-${i + 1}`, rang: i, ...x, qui: [qui, ...x.avec] }))));

/** Le moment de vie qui attend aujourd'hui, ou null. Il reste là jusqu'à ce qu'on le voie. s : l'état d'une partie, voir partie.mjs. */
function momentPret(s, jour) {
  const p = s.progres, la = Object.keys(p.habitants), n = nombre(jour);
  const age = n - nombre(s.ouvert);
  if (age < MOMENT_DEBUT || (p.moment && n - nombre(p.moment) < MOMENT_ECART[age < 365 ? 0 : 1])) return null;
  const restants = MOMENTS.length - Object.values(p.moments).reduce((t, x) => t + x.vus, 0);
  const prets = la.map((id) => ({ id, vus: p.moments[id]?.vus || 0, dernier: p.moments[id]?.jour || null })).filter((h) => h.vus < HABITANTS[h.id].moments.length)
    .map((h) => ({ ...h, m: MOMENTS.find((x) => x.id === `${h.id}-${h.vus + 1}`) })).filter((h) => h.m.avec.every((a) => p.habitants[a]) && (!h.m.dernier || restants === 1));
  const reposes = prets.filter((h) => !h.dernier || n - nombre(h.dernier) >= MOMENT_REPOS), liste = reposes.length ? reposes : prets;
  // La personne à qui il reste le plus à vivre d'abord ; à égalité, celle qu'on n'a pas vue depuis longtemps, puis la première arrivée.
  liste.sort((a, b) => a.vus - b.vus || (a.dernier || "").localeCompare(b.dernier || "") || la.indexOf(a.id) - la.indexOf(b.id));
  return liste[0]?.m || null;
}
/** On l'a regardé : il est vécu. Rend un nouvel état. */
function vivre(etat, moment, jour) {
  const s = JSON.parse(JSON.stringify(etat)), [qui] = moment.qui, vus = s.progres.moments[qui]?.vus || 0;
  if (moment.rang !== vus) throw Object.assign(new Error("DANS_L_ORDRE"), { code: "DANS_L_ORDRE" });
  s.progres.moments[qui] = { vus: vus + 1, jour };
  s.progres.moment = jour;
  return s;
}
return { HABITANTS, MOMENTS, momentPret, vivre };
  })();
  M["partage/partie.mjs"] = (() => {
/* LE VILLAGE, branché : les règles de ../progression telles que TITAN les joue, avec un compte, deux appareils et du hors ligne.
   Aucun nombre ici. Quatre choses seulement :
     - les gestes permis et leur forme exacte : tout le reste est refusé, ici comme sur le serveur ;
     - deux gestes de plus : « laisser » (laisser faire les habitants, gratuit) et « vivre » (un moment de vie, à son tour) ;
     - « paye » : le jour, n'importe lequel, où les jours actifs commencent à donner des pièces. Tant qu'il est null, une séance donne une étape et des crédits, comme avant ;
       ce qui est enregistré avant ce jour a déjà donné ses crédits. La semaine coupée paie les autres jours, cinq en tout avec les anciens, et toujours le premier depuis l'ouverture ;
     - les primes (une vague arrêtée, une quête, une page) suivent la même date : avant elle, le geste réussit et rien n'est versé.
   Source de js/core/village-moteur.js (node tools/build-village.mjs). Le serveur en est le jumeau : supabase/migrations/20270105370100_village.sql. */
const { PERMIS, sansPieces, nouvelle: neuve, avancer: relire, agir: faire } = M["progression/partie.mjs"];
const { ARRIVEES, BATIMENTS, PIEGES, PIEGES_MAX, PREAVIS } = M["progression/regles.mjs"];
const { poses, prevision, secours, vendus } = M["progression/vagues.mjs"];
const { MOMENTS, momentPret, vivre } = M["progression/habitants.mjs"];
const { ATELIER, Atlas, CLOTURE, JOURS_MAX, STYLES, lundi, piecesDe, plus } = M["economie/regles.mjs"];

const REGLES = 1; // le numéro de ces règles, gardé dans chaque partie : une règle nouvelle saura relire une partie ancienne
/** Les gestes, et ce que chacun porte. */
const GESTES = Object.freeze({
  visite: [], batir: ["id"], annuler: [], regarder: [], poser: ["piege"], parer: ["pieges"], retirer: ["piege"], reparer: ["id"], laisser: [], finir: ["id"], vivre: ["id"],
  accepter: [], refuser: [], partir: [], acheter: ["style"], rendre: ["style"], lever: [], pactiser: [], pause: [], reprendre: [],
});
/** Écrits dans les règles, pas encore ouverts : la caravane, et le cadeau d'Isaure, qui se compte en Élan. */
const FERMES = Object.freeze(["choisir", "accueillir"]);

const copie = (x) => JSON.parse(JSON.stringify(x));
const refus = (code) => Object.assign(new Error(code), { code });

/** ouvert : le jour de la première ouverture. graine : un nombre fixe par personne. pieces : le solde du compte. paye : un jour, ou null. */
const nouvelle = ({ ouvert, graine, pieces, paye = null }) => ({ ...neuve({ ouvert, graine, pieces, permis: PERMIS }), regles: REGLES, paye, jour: ouvert });

/** Une partie lue du serveur a perdu l'ordre de ses clés. Celui des arrivées compte : c'est lui qui départage deux moments de vie. */
function ranger(etat) {
  const la = etat.progres.habitants;
  return { ...etat, progres: { ...etat.progres, habitants: Object.fromEntries(ARRIVEES.filter((a) => la[a.id]).map((a) => [a.id, la[a.id]])) } };
}

/** Les primes sont-elles versées, le jour du dernier passage ? */
const verse = (s) => Boolean(s.paye) && s.jour >= s.paye;
const cree = (x) => String(x.cree || x.jour).slice(0, 10), parSemaine = (elans, s) => Object.fromEntries(Object.entries(elans).map(([k, n]) => [k, piecesDe(n, s.premier)]));
/** Une séance déjà payée en crédits. Le serveur le sait (« avant ») ; sinon, c'est le jour où elle a été enregistrée qui le dit. */
const ancienne = (s, x) => x.avant ?? cree(x) < s.paye;
/** Les pièces des jours actifs. « debut » : l'ouverture du village, ou le jour des pièces s'il vient après. Un jour d'avant, enregistré depuis, entre dans l'accueil.
    Une semaine d'avant « debut » est réglée : ni payée, ni reprise. */
function regler(s, seances, le) {
  if (!s.paye) return { livre: s.livre, acquis: s.acquis, pieces: s.pieces, gains: [] };
  const debut = s.ouvert > s.paye ? s.ouvert : s.paye, actifs = (l) => Atlas.semaines(l, { ouvert: debut, aujourdhui: le }), elans = {}, coupee = {}, accueil = Atlas.semaineAccueil(debut);
  const vieux = actifs(seances.filter((x) => ancienne(s, x))), neufs = actifs(seances.filter((x) => !ancienne(s, x) && cree(x) >= s.ouvert));
  let bienvenue = 0;
  for (const [k, jours] of Object.entries(neufs)) {
    const deja = vieux[k] || [], la = jours.filter((j) => !deja.includes(j)), place = Math.max(0, JOURS_MAX - deja.length), elan = (n) => Atlas.elanDe(Math.min(place, n)), avant = la.filter((j) => j < debut).length, tot = elan(avant);
    // La semaine coupée : le premier jour où l'on bouge depuis l'ouverture vaut toujours un premier jour, même après cinq jours payés en crédits. Les suivants reprennent leur rang.
    if (k === lundi(s.paye) && la.length > avant && (avant || !place)) coupee[k] = s.premier + piecesDe(elan(la.length) - elan(avant + 1));
    bienvenue += tot;
    if (elan(la.length) > tot) elans[k] = elan(la.length) - tot;
  }
  if (bienvenue) elans[accueil] = Math.min(Atlas.ACCUEIL, bienvenue);
  const ouverte = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => k >= lundi(debut) || k === accueil)), valeurs = { ...parSemaine(elans, s), ...coupee }, acquis = ouverte(s.acquis);
  // Une séance retirée reprend ce qui n'est pas dépensé, une seule fois : « acquis » empêche de le redemander.
  const compte = Atlas.solder(ouverte(s.livre), { ...acquis, ...Object.fromEntries(Object.entries(valeurs).map(([k, n]) => [k, Math.max(n, acquis[k] || 0)])) }, s.pieces, le);
  for (const [k, n] of Object.entries(compte.livre)) if (n > (valeurs[k] || 0)) acquis[k] = n;
  return { livre: { ...s.livre, ...compte.livre }, acquis: { ...s.acquis, ...acquis }, pieces: compte.elan, gains: compte.mouvements.map((m) => ({ type: "gain", semaine: m.semaine, n: m.n })) };
}
/** Relit le journal jusqu'à « jour ». Un jour plus ancien que le dernier vu est lu comme ce dernier : le temps du village ne recule pas. */
function avancer(etat, toutes, jour) {
  const s = copie(etat), le = jour > s.jour ? jour : s.jour, seances = toutes.filter((x) => !sansPieces(etat, x.jour)); // un jour de repos ne se paie pas, donc ne se reprend pas non plus
  // Les pièces se règlent ici. Les règles du jeu reçoivent ensuite un livre déjà d'accord avec le journal : elles n'y ajoutent rien.
  const { gains, pieces, ...livres } = regler(s, seances, le), neuves = seances.filter((x) => cree(x) >= s.ouvert);
  const r = relire({ ...s, pieces, acquis: {}, livre: parSemaine(Atlas.cibles(Atlas.semaines(neuves, { ouvert: s.ouvert, aujourdhui: le }), s.ouvert), s) }, seances, le);
  Object.assign(r.etat, livres, { jour: le });
  r.evenements.unshift(...gains);
  if (!verse(r.etat)) for (const e of r.evenements) if (e.type === "quete" || e.type === "page") { r.etat.pieces -= e.n; e.n = 0; }
  return r;
}

/** La forme exacte d'un geste, ou une erreur : ni clé de trop, ni nom inconnu. */
function forme(action) {
  const cles = action && typeof action === "object" && !Array.isArray(action) && typeof action.v === "string" ? Object.keys(action).filter((k) => k !== "v") : null;
  if (cles && FERMES.includes(action.v)) throw refus("FERME");
  if (!cles || !Object.hasOwn(GESTES, action.v) || cles.some((k) => !GESTES[action.v].includes(k))) throw refus("INCONNU");
  const { v, id, piege, pieges, style } = action;
  if (["batir", "finir"].includes(v) && !(typeof id === "string" && Object.hasOwn(BATIMENTS, id))) throw refus("INCONNU");
  if (v === "reparer" && "id" in action && !(typeof id === "string" && (id === CLOTURE || Object.hasOwn(BATIMENTS, id)))) throw refus("INCONNU");
  if (v === "vivre" && !MOMENTS.some((m) => m.id === id)) throw refus("INCONNU");
  if (["poser", "retirer"].includes(v) && !(typeof piege === "string" && Object.hasOwn(PIEGES, piege))) throw refus("INCONNU");
  if (v === "parer" && !(Array.isArray(pieges) && pieges.length > 0 && pieges.length <= PIEGES_MAX && pieges.every((p) => typeof p === "string" && Object.hasOwn(PIEGES, p)))) throw refus("INCONNU");
  // Les objets de l'Atelier s'y achètent toujours, avec la même bourse.
  if (["acheter", "rendre"].includes(v) && !(typeof style === "string" && Object.hasOwn(STYLES, style) && !Object.hasOwn(ATELIER, style))) throw refus("INCONNU");
  return action;
}

/** « Pour que rien ne passe », ou ce qui sauve le plus : plusieurs pièges d'un seul appui, tous ou aucun. La liste est celle que la personne a vue ; on la recalcule ici (secours), et
    l'on refuse tout autre liste : si le village a changé depuis, rien n'est payé. casses : les bâtiments qui seront abîmés quand même. */
function parer(etat, pieges, jour) {
  const s = copie(etat), la = poses(s), prix = pieges.reduce((t, p) => t + PIEGES[p].prix, 0);
  if (s.pause) throw refus("PAUSE");
  if (!s.attaque.arrive || s.attaque.arrive > plus(jour, PREAVIS)) throw refus("PAS_ENCORE");
  if (pieges.some((p) => !vendus(s).includes(p))) throw refus("FORGE");
  if (!prevision(s).passent) throw refus("INUTILE");
  if (la.length + pieges.length > PIEGES_MAX) throw refus("COMPLET");
  if (s.pieces < prix) throw refus("PIECES");
  const x = secours(s);
  if (!x || [...x.pieges].sort().join() !== [...pieges].sort().join()) throw refus("INUTILE");
  s.progres.pieges.push(...x.pieges);
  s.pieces -= x.prix;
  s.dernier = null;
  return { etat: s, evenements: [{ type: "parer", pieges: x.pieges, prix: x.prix, casses: x.casses }] };
}

/** Un geste, le jour du dernier passage. À appeler après avancer(). */
function agir(etat, action) {
  forme(action);
  const { jour } = etat;
  switch (action.v) {
    case "visite": return { etat: copie(etat), evenements: [] };
    case "laisser": {
      const s = copie(etat);
      if (!s.degats) throw refus("RIEN_A_REPARER");
      s.degats.laisse = true; // rien à payer : l'écran ne repose plus la question
      return { etat: s, evenements: [{ type: "laisser" }] };
    }
    case "vivre": {
      const m = momentPret(etat, jour);
      if (m?.id !== action.id) throw refus("PAS_ENCORE");
      return { etat: vivre(etat, m, jour), evenements: [{ type: "vivre", id: m.id }] };
    }
    case "parer": return parer(etat, action.pieges, jour);
    case "lever":
      if (etat.malus?.quoi !== "pacte") throw refus("RIEN_A_LEVER");
      break;
    default:
  }
  const r = faire(etat, action, { jour });
  for (const e of r.evenements) if (e.type === "batir") delete e.phase; // un mot français : l'écran le tire de prochain(), dans sa langue
  // Une vague se regarde aussi en se mettant au repos, quand les ombres sont déjà là.
  if (!verse(etat)) for (const e of r.evenements) if (e.type === "regarder") { r.etat.pieces -= e.n; e.n = 0; }
  return r;
}

/** Ce qui a changé entre deux états, à raconter : { arrivees, gain, annonce, quete, reparees }. */
function nouvelles(avant, apres) {
  const somme = (l) => Object.values(l).reduce((a, b) => a + b, 0);
  return {
    arrivees: Object.keys(apres.progres.habitants).filter((id) => !avant.progres.habitants[id]),
    gain: Math.max(0, somme(apres.livre) - somme(avant.livre)),
    annonce: apres.progres.dit && apres.progres.dit !== avant.progres.dit ? apres.attaque.arrive : null,
    quete: Boolean(apres.quete?.etat === "offerte" && avant.quete?.etat !== "offerte"),
    reparees: (avant.degats?.choses || []).filter((id) => !(apres.degats?.choses || []).includes(id)),
  };
}

/** Le lundi de la semaine d'un jour. */
return { lundi, REGLES, GESTES, FERMES, nouvelle, ranger, verse, avancer, forme, agir, nouvelles };
  })();
  M["economie/phrases.mjs"] = (() => {
/* LE GRAND JEU : ce que coûte chaque choix, dit en une phrase. Proposition du 28/12/2026, branchée nulle part.
   Pur. Chaque nombre vient des règles : une phrase ne peut pas mentir après un réglage. Les noms des bâtiments sont provisoires. */
const { ARRETE, BATIMENTS, CLOTURE, PLUS_TARD_MAX, TRAVAUX_AVANT, VIE, coup, prixPlusTard, prixReparation, prochain, travaux } = M["economie/regles.mjs"];
const { PLANCHES } = M["economie/caravane.mjs"];
const { MALUS } = M["economie/malus.mjs"];
const { note, prixTravail } = M["economie/partie.mjs"];

const NOMS = Object.freeze({ tour: "la tour de guet", remparts: "le rempart", auberge: "l'auberge", forge: "la forge", ecurie: "l'écurie", infirmerie: "l'infirmerie", renard: "la tanière du renard", marche: "le marché", [CLOTURE]: "la clôture" });
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const fr = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, " "), date = (j) => `${j.endsWith("-01") ? "1er" : Number(j.slice(8))} ${MOIS[Number(j.slice(5, 7)) - 1]}`;
const pieces = (n) => `${fr(n)} pièce${n > 1 ? "s" : ""}`, semaines = (n) => `${n} semaine${n > 1 ? "s" : ""} où tu bouges`, grand = (t) => t[0].toUpperCase() + t.slice(1);

/** Ce que coûtera plus tard ce que les habitants répareraient aujourd'hui. */
const plusTard = (s) => (s.degats?.sansSuite ? [] : s.degats?.choses || []).filter((id) => id !== CLOTURE && (s.rafistoles[id] || 0) < PLUS_TARD_MAX).reduce((t, id) => t + prixPlusTard(id, s.batiments, 1, s.tarif), 0);

/* ---------------------------------------------------------------- réparer */
/* Les trois choix se montrent ensemble dès que le village est abîmé, avant tout appui : le délai et le prix à venir ne surprennent jamais. */
const reparerTout = (s) => `Tout réparer : ${pieces(Math.max(0, note(s) - (s.caravane.planches ? PLANCHES : 0)))}${s.caravane.planches ? ", planches comprises" : ""}${s.degats.ferme ? ", et le village rouvre tout de suite" : ""}.`;
const reparerUne = (s, id) => `Réparer ${NOMS[id]} seulement : ${pieces(prixReparation(id, s.batiments, s.tarif))}${s.degats.ferme ? ", et le village rouvre tout de suite" : ""}${s.degats.choses.length > 1 ? " ; les habitants s'occupent du reste" : ""}.`;
/* ---------------------------------------------------------------- bâtir */
function batir(s, id) {
  const p = prochain(s.batiments, id), total = prixTravail(s, id), enPlus = total - p.prix;
  return `${grand(NOMS[id])}, niveau ${p.niveau} : ${pieces(total)}${enPlus ? `, dont ${fr(enPlus)} pour finir ses réparations` : ""}.`;
}
/** Une vague ordinaire passerait-elle quand même ? id : le bâtiment que la personne s'apprête à monter. */
function rempartFaible(s, id = null) {
  const b = id ? { ...s.batiments, [id]: (s.batiments[id] || 0) + 1 } : s.batiments;
  return coup(travaux(b)) * (1 - ARRETE[b.forge || 0]) > VIE[b.remparts || 0];
}
/** L'avertissement, à montrer sur la page du village et avant de bâtir autre chose. null : rien à dire. */
function rempart(s, id = null) {
  if (!rempartFaible(s, id)) return null;
  const p = prochain(s.batiments, "remparts"), quoi = id && !rempartFaible(s) ? `Si tu bâtis ${NOMS[id]} d'abord, ton rempart deviendra trop faible` : "Ton rempart est trop faible";
  const suite = !p ? "" : travaux(s.batiments) < TRAVAUX_AVANT[p.niveau - 1] ? ` ; il pourra monter après ${TRAVAUX_AVANT[p.niveau - 1] - travaux(s.batiments)} travaux de plus` : ` ; le monter au niveau ${p.niveau} coûte ${pieces(prixTravail(s, "remparts"))}`;
  return `${quoi} : une vague de monstres laissera un dégât${suite}.`;
}
/* ---------------------------------------------------------------- les malus */
/* ---------------------------------------------------------------- la caravane */
const CARAVANE = Object.freeze({
  planches: `Des planches : ${PLANCHES} pièces de moins sur ta prochaine réparation.`,
  renseignement: "Un renseignement : par où viendra la vague, donc des lanternes déjà posées.",
  voyageur: "Un voyageur : une rencontre, parfois un lieu caché ou un nouvel habitant.",
  trouvaille: "Une trouvaille de cette route, à garder dans ton carnet.",
  recit: "Un récit de la route.",
});
return { NOMS, plusTard, reparerTout, reparerUne, batir, rempartFaible, rempart, CARAVANE };
  })();
  M["progression/phrases.mjs"] = (() => {
/* Les phrases des étapes, des vagues et de l'arrêt, avec les vrais nombres. Tout réparer et réparer une chose restent dans ../economie/phrases.mjs ; laisserFaire, signerPacte et malus sont ici. */
const { NOMS: HUIT } = M["economie/phrases.mjs"];
const { note } = M["economie/partie.mjs"];
const { CLOTURE, prixPlusTard } = M["economie/regles.mjs"];
const { MALUS } = M["economie/malus.mjs"];
const { aGarder, empeche, etapesEnMain, ouvert, prochain } = M["progression/partie.mjs"];
const { DETTE, EQUIPE, GROUPE_MAX, NIVEAUX_AVANT, OUVRE, PIEGES, SANS_PIECES, niveaux } = M["progression/regles.mjs"];
const { conseil, debord, parade, poses, prevision, vendus } = M["progression/vagues.mjs"];
const { HABITANTS } = M["progression/habitants.mjs"];

const NOMS = Object.freeze({ ...HUIT, four: "le four", moulin: "le moulin", scene: "la petite scène" });
const fr = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, " "), grand = (t) => t[0].toUpperCase() + t.slice(1), pieces = (n) => `${fr(n)} pièce${n > 1 ? "s" : ""}`;

/** « Tu as bougé : 2 étapes à poser. » Rien à dire quand il n'y en a pas. */
const enMain = (s) => { const n = etapesEnMain(s); return n ? `Tu as bougé : ${n > 1 ? `${n} étapes` : "une étape"} à poser.` : ""; };
/** Le prix de la prochaine étape, avant l'appui. */
function etape(s, id) {
  const p = prochain(s, id);
  return p && `${grand(NOMS[id])}, niveau ${p.niveau} : ${p.sur > 1 ? `${p.phase}, étape ${p.etape} sur ${p.sur}, ` : "les 2 étapes du jour, "}${pieces(p.prix)}.`;
}
/** Quand `chantierDabord` le dit, à la place de « tout réparer ». */
const etapeDabord = () => "Une étape d’abord ? Les habitants réparent gratuitement pendant ce temps.";
/** Pourquoi l'étape attend, ou "" si elle peut se poser. Jamais un reproche. */
function attend(s, id, jour) {
  const non = empeche(s, id, jour), o = OUVRE[id];
  if (non === "PIECES") return `Il manque ${pieces(prochain(s, id).prix - s.pieces)}. Ça attendra.`;
  if (non === "TROP_TOT" && !(s.batiments[id] || ouvert(s, id))) return o.habitant ? `${grand(NOMS[id])} attend l’arrivée de quelqu’un : ${HABITANTS[o.habitant].metier}.` : `${grand(NOMS[id])} viendra après ${NOMS[o.batiment]}.`;
  if (non === "TROP_TOT") { const n = NIVEAUX_AVANT[s.batiments[id]] - niveaux(s.batiments); return `Encore ${n} niveau${n > 1 ? "x" : ""} à finir ailleurs, et ce sera possible.`; }
  return { FINI: "C’est fini, et c’est beau.", PAUSE: "Le village est en pause.", ABIME: "On répare d’abord.", ATTAQUE: "Les monstres sont là. On va d’abord au refuge.", BOUGER: "La prochaine étape viendra un jour où tu bouges." }[non] || "";
}

/* ---------------------------------------------------------------- les vagues de monstres */
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"], LETTRES = ["", "Une chose", "Deux choses", "Trois choses", "Quatre choses", "Cinq choses", "Six choses", "Sept choses", "Huit choses", "Neuf choses", "Dix choses", "Onze choses", "Douze choses"];
const date = (j) => `${j.endsWith("-01") ? "1er" : Number(j.slice(8))} ${MOIS[Number(j.slice(5, 7)) - 1]}`, monstres = (n) => `${n} monstre${n > 1 ? "s" : ""}`, liste = (L) => (L.length > 1 ? `${L.slice(0, -1).join(", ")} et ${L.at(-1)}` : L[0]);
const NOMS_PIEGES = Object.freeze({ lanternes: "des lanternes", clochettes: "des clochettes", braises: "des braises" });
/** La vague annoncée. */
const approche = (s) => { const v = prevision(s); return `${grand(monstres(v.ombres))} sortiront du brouillard${v.ombres > GROUPE_MAX ? ", par petits groupes," : ""} le ${date(s.attaque.arrive)}.${v.grande ? " Un grand monstre viendra le dernier." : ""}`; };
/** La prévision, à montrer dès l'annonce. Elle dit toujours vrai, avec les pièges déjà posés. */
function prevue(s) {
  const v = prevision(s), n = v.choses.length, avec = poses(s).length > 0;
  if (!v.passent) return avec ? "La lumière de la tour et tes pièges suffiront." : "La tour et le rempart suffiront, sans piège.";
  if (v.fuient && !v.premiere && n > 1) return `La vague est trop forte pour le village. Tout sera à réparer, pour ${pieces(v.cout)}.`;
  return `La vague est trop forte pour le village.${n ? ` ${LETTRES[n]} ser${n > 1 ? "ont" : "a"} à réparer, pour ${pieces(v.cout)}.` : ""}`;
}
/** Un piège et son prix, avant l'appui. */
const piege = (id) => `${grand(NOMS_PIEGES[id])} : ${pieces(PIEGES[id].prix)}. Les monstres ralentissent, et la tour a plus de temps.`;
const enListe = (pieges) => liste(Object.entries(pieges.reduce((o, p) => ({ ...o, [p]: (o[p] || 0) + 1 }), {})).map(([p, n]) => `${["", "", "deux fois ", "trois fois "][n]}${NOMS_PIEGES[p]}`));
/** Ce qui coûte le moins, ou null quand il n'y a rien à acheter. Jamais un ordre. */
function conseiller(s) {
  const c = conseil(s);
  return c.pieges.length ? `Le moins cher : ${enListe(c.pieges)}, pour ${pieces(c.prix)}. ${c.reste ? "Il restera un peu à réparer." : "Rien ne passerait."}` : null;
}
/** Ce qu'il faut pour que rien ne passe, quand le moins cher laisse passer quelque chose. null : rien à dire. À montrer dès l'annonce, pour savoir ce que l'on garde. */
function parer(s) {
  const p = parade(s);
  return p?.prix && conseil(s).passent ? `Pour que rien ne passe : ${enListe(p.pieges)}. Cela coûte ${pieces(p.prix)}.` : null;
}
/** Avant la forge, ou quand un piège demande un niveau de plus. null : il est en vente. */
const pasEnVente = (s, id) => (vendus(s).includes(id) ? null : (s.batiments.forge || 0) ? `Thaïs vendra ${NOMS_PIEGES[id]} avec la forge au niveau ${PIEGES[id].forge}.` : "Thaïs vendra des pièges quand sa forge sera debout.");
/** L'avertissement, sur la page du village et avant de bâtir autre chose. null : rien à dire. id : ce que la personne s'apprête à monter. */
function fragile(s, id = null) {
  const n = debord(s, id);
  if (!n) return null;
  return `${id && !debord(s) ? `Après ${NOMS[id]}, une vague ordinaire passera.` : "Une vague ordinaire passe déjà."} La tour ou le rempart l’arrêteraient.`;
}
/** Après la vague. e : l'événement de « regarder ». */
function apres(e) {
  if (!e.passent) return `Les monstres sont repartis dans le brouillard. Rien n’est cassé. ${grand(pieces(e.n))} pour le village.`;
  return `${e.fuient ? "Les monstres se sont enfuis dans la forêt. " : ""}Tout le monde est sorti du refuge.${e.crans ? ` ${LETTRES[e.crans]} ${e.crans > 1 ? "sont" : "est"} à réparer.` : " Rien de plus n’est cassé."}`;
}
/** Sous « Tout réparer », quand le jeu garde de quoi bâtir. null : rien à dire. */
const onGarde = (s, jour) => { const n = aGarder(s, jour); return n ? `On garde ${pieces(n)} pour ton prochain chantier.` : null; };
/** Laisser faire : gratuit. Finir plus tard coûte le prix d'une réparation, une seule fois par bâtiment. */
function laisserFaire(s) {
  const n = s.degats.sansSuite ? 0 : s.degats.choses.filter((id) => id !== CLOTURE && !s.rafistoles[id]).reduce((t, id) => t + prixPlusTard(id, s.batiments, DETTE, s.tarif), 0), k = s.degats.choses.length, equipe = Math.ceil(k / EQUIPE);
  return `Laisser faire les habitants : gratuit. ${k > 1 ? `Ils réparent ${equipe > 1 ? `${LETTRES[equipe].toLowerCase()} la prochaine semaine où tu bouges` : "une chose par semaine où tu bouges"}.` : "Ce sera fait la prochaine semaine où tu bouges."}${n ? ` Avant le niveau suivant, il restera ${pieces(n)} à payer.` : ""}`;
}
const signerPacte = () => `Signer le pacte : un niveau de rempart en moins pendant ${MALUS.pacte.jours / 7} semaines. En échange, une page rare si une vague vient.`;
function malus(s) {
  const m = s.malus, fin = m && date(m.fin);
  if (!m) return null;
  return `Le pacte tient jusqu’au ${fin}. Un niveau de rempart en moins, puis une page rare. Tu peux le rompre, sans la page.`;
}
const RENSEIGNEMENT = "Un renseignement, et des lanternes offertes. Elles servent dès que la forge est debout.";

/* ---------------------------------------------------------------- l'arrêt : pause ou blessure */
/** Avant l'appui, toujours en entier : ce qui s'arrête, et pour combien de temps. */
const avantArret = () => `Le village se repose avec toi. Aucun monstre ne vient, et rien ne se perd. Aucune pièce ne rentre non plus, pendant ${SANS_PIECES} jours au moins. Celles que tu as se dépensent toujours.`;
const arrete = () => "Le village t’attend. Prends le temps qu’il faut.";
/** Au retour. e : l'événement de « reprendre ». jour : aujourd'hui. Une vague qui a déjà reculé une fois attend dans le brouillard. */
const rouvert = (e, jour) => (!e.vague ? "Le village reprend. Rien n’a changé."
  : `Le village reprend. ${e.pieces > jour ? `Les pièces reviennent le ${date(e.pieces)}. ` : ""}${e.vague > jour ? `Aucun monstre avant le ${date(e.vague)}.` : "Les monstres attendaient dans le brouillard. Ils sont là."}`);
return { NOMS, enMain, etape, etapeDabord, attend, NOMS_PIEGES, approche, prevue, piege, conseiller, parer, pasEnVente, fragile, apres, onGarde, laisserFaire, signerPacte, malus, RENSEIGNEMENT, avantArret, arrete, rouvert };
  })();
  const api = Object.assign({ M }, M["economie/partie.mjs"], M["economie/phrases.mjs"], M["economie/regles.mjs"], M["progression/phrases.mjs"], M["progression/vagues.mjs"], M["progression/regles.mjs"], M["progression/partie.mjs"], M["partage/partie.mjs"]);
  root.TitanVillageMoteur = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
