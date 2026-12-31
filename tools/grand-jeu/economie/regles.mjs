/* LE GRAND JEU, l'économie : tous les nombres, et les calculs qui en dépendent. Proposition du 28/12/2026, branchée nulle part.
   Pur : ni page, ni réseau, ni horloge, ni hasard. Les explications sont dans docs/human-design-iii/grand-jeu/economie.md.
   Une pièce vient d'un jour actif, selon la règle de l'Élan (js/core/atlas-moteur.js) : mêmes jours, même plafond, même traitement d'une séance retirée. */
import { createRequire } from "node:module";
export const Atlas = createRequire(import.meta.url)("../../../js/core/atlas-moteur.js");

/* ---------------------------------------------------------------- les gains */
/** Un Élan gagné vaut vingt pièces, sauf que le premier jour de la semaine prend 40 pièces au deuxième : 160, 40, 40, 20, 20, puis rien.
    Une semaine à deux jours ou plus rapporte autant qu'avec 120 et 80 ; une semaine à un seul jour rapporte un tiers de plus. */
export const PIECES_PAR_ELAN = 20;
export const PREMIER = 160;
export const SANS_CORRECTIF = Atlas.SEMAINE[0] * PIECES_PAR_ELAN; // 120 : gardé pour comparer
export const BAREME = Object.freeze([PREMIER, (Atlas.SEMAINE[0] + Atlas.SEMAINE[1]) * PIECES_PAR_ELAN - PREMIER, ...Atlas.SEMAINE.slice(2).map((n) => n * PIECES_PAR_ELAN)]);
export const JOURS_MAX = BAREME.length;
/** Les pièces d'une semaine, d'après son Élan. */
export const piecesDe = (elan, premier = PREMIER) => (elan === Atlas.SEMAINE[0] ? premier : elan * PIECES_PAR_ELAN);
export const semaineDe = (jours) => piecesDe(Atlas.elanDe(jours));
/** Ce qu'un compte neuf a déjà aujourd'hui (profiles.credits, 200 par défaut) : gardé. */
export const BIENVENUE = 200;
/** Les petits compléments. Aucun ne dépend de la durée, du sport, de l'intensité, ni d'un sixième jour. */
export const PRIME_DEFENSE = 20;
export const PRIME_QUETE = 60;
export const PRIME_PAGE = 40;

/** Ce qu'Isaure donne à la toute première ouverture, une fois par compte : de quoi relever le puits (3) et ouvrir le premier chemin (1) avant toute
    séance. De l'Élan, jamais des pièces. À garder hors du livre des semaines : Atlas.solder y reprendrait une ligne sans jour actif. */
export const CADEAU_ISAURE = 4;

/* ---------------------------------------------------------------- les bâtiments */
/** prix : niveaux 1, 2 et 3. effets : ce que chaque niveau ouvre ; pour la tour, le rempart et la forge, avec les vagues de ../progression/vagues.mjs. Aucun bâtiment ne rapporte de pièces : rien ne s'emballe. */
export const BATIMENTS = Object.freeze({
  tour: { prix: [70, 580, 1100], effets: ["sa lumière arrête 4 monstres", "sa lumière arrête 12 monstres", "sa lumière arrête 21 monstres"] },
  remparts: { prix: [110, 650, 1270], effets: ["bois : retient 3 monstres", "pierre : retient 10 monstres", "pierre et fer : retient 16 monstres"] },
  auberge: { prix: [130, 620, 1060], effets: ["l'aventurier passe, une semaine sur deux", "il laisse le choix entre deux quêtes", "ses quêtes mènent à un lieu caché"] },
  forge: { prix: [160, 740, 1300], effets: ["Thaïs vend des lanternes et des clochettes, 10 % plus fortes", "elle vend aussi des braises ; pièges 20 % plus forts", "pièges 30 % plus forts"] },
  ecurie: { prix: [180, 700, 1150], effets: ["un habitant part en expédition", "on choisit où il va", "deux habitants partent à la fois"] },
  infirmerie: { prix: [200, 670, 1080], effets: ["réparer coûte 20 % de moins", "35 % de moins", "50 % de moins"] },
  renard: { prix: [230, 620, 1030], effets: ["un premier tour", "il suit une piste vers un lieu oublié", "un tour à deux avec un habitant"] },
  marche: { prix: [250, 720, 1130], effets: ["deux styles, qui changent chaque semaine", "quatre styles, qui changent chaque semaine", "huit styles"] },
});
export const NIVEAU_MAX = 3;
/** Le nombre de travaux déjà finis au village avant d'ouvrir un niveau 1, 2 ou 3. */
export const TRAVAUX_AVANT = [0, 5, 14];
export const TRAVAUX_TOTAL = Object.keys(BATIMENTS).length * NIVEAU_MAX;
export const PRIX_VILLAGE = Object.values(BATIMENTS).flatMap((b) => b.prix).reduce((a, b) => a + b, 0);
/** Tous les niveaux finis. */
export const travaux = (batiments) => Object.keys(BATIMENTS).reduce((t, id) => t + (batiments[id] || 0), 0);
/** Le prochain niveau d'un bâtiment : { niveau, prix, avant }, ou null s'il est fini. */
export function prochain(batiments, id) {
  const n = batiments[id] || 0;
  return n < NIVEAU_MAX ? { niveau: n + 1, prix: BATIMENTS[id].prix[n], avant: TRAVAUX_AVANT[n] } : null;
}

/* ---------------------------------------------------------------- les attaques : remplacées le 29/12/2026 par les vagues de monstres de ../progression/vagues.mjs. Ce qui suit ne sert plus qu'à ce dossier. */
export const FAIBLESSES = Object.freeze(["lumiere", "bruit", "eau", "corde"]);
/** Trois Effacés par région, chacun avec son point faible. Les noms viendront de la mission « histoire ». */
export const EFFACES = Object.freeze([{ id: "aube-1", faible: "bruit" }, { id: "aube-2", faible: "lumiere" }, { id: "aube-3", faible: "corde" }]);
export const PREMIERE_ATTAQUE = 4; // jours actifs avant la première
export const JOURS_ENTRE = 2; // jours actifs entre deux attaques
export const ECART_ATTAQUES = 7; // jours du calendrier entre deux attaques : une par semaine au plus
export const PREAVIS = [2, 2, 2, 4]; // jours d'annonce, selon le niveau de la tour
export const GEANT_TOUTES = 4; // une attaque sur quatre est un géant : une fois par mois au plus
export const VIE = [30, 60, 90, 120]; // points de vie, selon les remparts
export const VIE_PAR_HABITANT = 4; // devant un géant seulement : chacun aide
export const COUP_DEBUT = 40, COUP_PAR_TRAVAIL = 5, COUP_GEANT = 1.5;
export const TRACE_GEANT = 1; // un géant abîme toujours une chose, même bien reçu
export const ARRETE = [0.5, 0.6, 0.6, 0.7]; // la part du coup qu'arrête la bonne défense, selon la forge
export const POSES = [1, 1, 2, 2]; // le nombre de défenses posées, selon la forge

/** La force du coup. Elle suit le village, jamais le sport ni le calendrier : qui n'avance pas n'est jamais dépassé. */
export const coup = (fait, geant = false) => Math.round((COUP_DEBUT + COUP_PAR_TRAVAIL * fait) * (geant ? COUP_GEANT : 1));
/** colere : un Effacé qui a de la rancune frappe plus fort.
    Le résultat d'une attaque, sans hasard : { bonne, coup, vie, reste, crans }. crans : 0 repoussée, sinon 1 à 3 choses à réparer. */
export function resoudre({ batiments = {}, faible, defenses = [], geant = false, habitants = 0, colere = 1 }) {
  const bonne = defenses.slice(0, POSES[batiments.forge || 0]).includes(faible);
  const force = Math.round(coup(travaux(batiments), geant) * colere), recu = force * (bonne ? 1 - ARRETE[batiments.forge || 0] : 1);
  const vie = VIE[batiments.remparts || 0] + (geant ? VIE_PAR_HABITANT * habitants : 0), manque = Math.max(0, recu - vie) / force;
  return { bonne, coup: Math.round(recu), vie, reste: Math.max(0, Math.round(vie - recu)), crans: manque <= 0 ? (geant ? TRACE_GEANT : 0) : manque <= 0.2 ? 1 : manque <= 0.45 ? 2 : 3 };
}
/** Un tirage rejouable entre 0 et 1, d'après une graine et un rang. */
export function tirage(graine, rang) {
  let s = Math.imul((graine | 0) ^ Math.imul(rang + 1, 0x9e3779b1), 0x85ebca6b);
  s = Math.imul(s ^ (s >>> 13), 0xc2b2ae35);
  return ((s ^ (s >>> 16)) >>> 0) / 4294967296;
}
/** Qui vient à la n-ième attaque (à partir de 1). Décidé d'avance : une pause, un rechargement ou une réparation n'y changent rien. Jamais deux fois de suite le même. */
export function quiVient(graine, n) {
  const geant = n % GEANT_TOUTES === 0;
  if (geant) return { id: "geant", faible: FAIBLESSES[Math.floor(tirage(graine, n) * FAIBLESSES.length)], geant };
  let i = 0;
  for (let k = 1; k <= n; k++) if (k % GEANT_TOUTES) i = k === 1 ? Math.floor(tirage(graine, 1) * EFFACES.length) : (i + 1 + Math.floor(tirage(graine, k) * (EFFACES.length - 1))) % EFFACES.length;
  return { ...EFFACES[i], geant };
}
/** Les points faibles encore possibles pour la personne, d'après sa tour et son carnet (« connus » : les Effacés déjà rencontrés). */
export function indices({ batiments = {}, connus = [], caravane = null }, qui) {
  const tour = batiments.tour || 0;
  if (caravane?.renseigne || tour >= 3 || (!qui.geant && (tour === 2 || (tour === 1 && connus.includes(qui.id))))) return [qui.faible];
  if (tour >= 1) return FAIBLESSES.filter((f, i) => f === qui.faible || i === (FAIBLESSES.indexOf(qui.faible) + 2) % FAIBLESSES.length);
  return [...FAIBLESSES];
}

/* ---------------------------------------------------------------- la réparation */
export const CRANS_MAX = 3;
/** Le prix pour réparer une chose, selon le niveau du bâtiment touché. Le premier nombre : la clôture, quand il y a moins de bâtiments que de dégâts. */
export const REPARER = [40, 50, 90, 120];
export const CLOTURE = "cloture";
/** Sans payer, les habitants réparent une chose à la fois, la plus abîmée d'abord : en semaines actives, selon le niveau (la clôture en prend une). */
export const ENTRAIDE = [1, 1, 2, 3];
/** Ce qu'ils réparent ne coûte rien ce jour-là, mais le double plus tard, à payer avant le niveau suivant du bâtiment. Les fois s'ajoutent, trois au plus. */
export const PLUS_TARD = 2;
export const PLUS_TARD_MAX = 3;
export const prixPlusTard = (id, batiments, fois = 1, tarif = REPARER) => prixReparation(id, batiments, tarif) * PLUS_TARD * fois;
export const REMISE = [0, 0.2, 0.35, 0.5];
/** tarif : une autre table de prix, pour ../progression. */
export const prixReparation = (id, batiments, tarif = REPARER) => Math.round(tarif[batiments[id] || 0] * (1 - REMISE[batiments.infirmerie || 0]));
/** Ce que le n-ième Effacé abîme : des bâtiments déjà bâtis, décidés d'avance. Le niveau n'est jamais perdu. */
export function touches(graine, n, crans, batiments) {
  const la = Object.keys(BATIMENTS).filter((id) => batiments[id]).map((id, i) => [tirage(graine ^ 0x2f6e2b1, n * 16 + i), id]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  return Array.from({ length: crans }, (_, i) => la[i] || CLOTURE);
}

/* ---------------------------------------------------------------- l'aventurier et les expéditions */
export const QUETE_ECART = 14; // jours entre deux passages
export const QUETE_MAX = 3; // jours actifs demandés, au plus
export const HABITUDE_SEMAINES = 6;
/** Ce que demande une quête : le nombre habituel de jours actifs par semaine, entre 1 et 3. « comptes » : { lundi: jours comptés }. */
export function demande(comptes, semaine) {
  const n = Object.keys(comptes).filter((k) => k < semaine && comptes[k] > 0).sort().slice(-HABITUDE_SEMAINES).map((k) => comptes[k]).sort((a, b) => a - b);
  return n.length ? Math.max(1, Math.min(QUETE_MAX, n[Math.floor((n.length - 1) / 2)])) : 1;
}
export const EXPEDITION_JOURS = 3; // jours actifs avant le retour
export const PARTIS = [0, 1, 1, 2]; // habitants dehors à la fois, selon l'écurie
export const TROUVAILLES_PAR_PAGE = 4;
export const PAGES_MAX = 6; // pages payées au total ; ensuite, un retour rapporte un récit
export const TROUVAILLES_MAX = TROUVAILLES_PAR_PAGE * PAGES_MAX;

/* ---------------------------------------------------------------- les styles : aucun effet sur le jeu */
/** Les douze objets déjà vendus dans l'Atelier, au prix d'aujourd'hui. Aucun prix ne change ; ce qui est acquis le reste. */
export const ATELIER = Object.freeze({
  cos_card_chalk: 400, cos_frame_neon: 450, cos_map_mist: 600, cos_frame_crimson: 700, cos_card_ember: 800, cos_card_obsidian: 800,
  cos_frame_tide: 900, cos_map_night: 1000, cos_map_aurora: 1000, cos_frame_summit: 1400, cos_frame_aegis: 1400, cos_frame_frost: 1400,
});
/** Les styles nouveaux, par genre : [prix, nombre prévu]. Les couleurs sont toujours là ; le reste passe au marché. */
export const GENRES = Object.freeze({ couleur: [100, 12], renard: [140, 8], sac: [220, 6], pose: [290, 8], cape: [430, 8], tenue: [720, 6] });
/** Ceux de l'ouverture (décision du 29/12/2026) : les autres attendent leurs dessins. Un style fermé n'existe ni ici ni sur le serveur. */
export const OUVERTS = Object.freeze({ couleur: 12, renard: 4, cape: 4 });
export const STYLES = Object.freeze({
  ...ATELIER,
  ...Object.fromEntries(Object.entries(OUVERTS).flatMap(([g, n]) => Array.from({ length: n }, (_, i) => [`${g}-${i + 1}`, GENRES[g][0]]))),
});
export const PRIX_STYLES = Object.values(STYLES).reduce((a, b) => a + b, 0);
/** Le même total une fois tous les styles prévus dessinés et ouverts. */
export const PRIX_STYLES_PREVUS = Object.values(ATELIER).reduce((a, b) => a + b, 0) + Object.values(GENRES).reduce((t, [prix, n]) => t + prix * n, 0);
export const ETAL = [0, 2, 4, 8]; // huit styles tournent : deux par semaine, puis quatre, puis tous
export const RENDRE_JOURS = 7;
/** Les genres mélangés, pour que chaque étal montre plusieurs prix. */
const TOURNANTS = (() => {
  const files = Object.keys(OUVERTS).filter((g) => g !== "couleur").map((g) => Array.from({ length: OUVERTS[g] }, (_, i) => `${g}-${i + 1}`)), out = [];
  for (let i = 0; files.some((f) => i < f.length); i++) for (const f of files) if (i < f.length) out.push(f[i]);
  return out;
})();
export const TOUR_COMPLET = ETAL.map((n) => (n ? Math.ceil(TOURNANTS.length / n) : null));
/** Ce que vend le marché la semaine d'un lundi. Le même étal pour tous ; tout revient au bout de TOUR_COMPLET semaines. */
export function etal(semaine, niveau) {
  const n = ETAL[niveau] || 0, tours = TOUR_COMPLET[niveau];
  return n ? TOURNANTS.slice((numero(semaine) % tours) * n, (numero(semaine) % tours) * n + n) : [];
}
export const enVente = (style, semaine, niveau) => Object.hasOwn(ATELIER, style) || style.startsWith("couleur-") || etal(semaine, niveau).includes(style);

/* ---------------------------------------------------------------- le calendrier */
const NOMBRES = new Map();
export const nombre = (cle) => {
  if (!NOMBRES.has(cle)) NOMBRES.set(cle, Math.floor(Date.parse(`${cle}T00:00:00Z`) / 864e5));
  return NOMBRES.get(cle);
};
export const cle = (n) => new Date(n * 864e5).toISOString().slice(0, 10);
export const plus = (jour, n) => cle(nombre(jour) + n);
export const lundi = Atlas.lundi;
const numero = (semaine) => Math.floor((nombre(semaine) + 3) / 7);
