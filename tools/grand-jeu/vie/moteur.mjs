/* La vie du village, le moteur. Il joue les journées écrites dans habitants/.
   Pur : ni horloge, ni hasard, ni page. Un jour s'écrit "2027-03-14", une heure se compte en minutes depuis minuit (18 h 30 : 1110).
   Même village, même jour, même heure : même scène, sur tous les appareils.

     journee(village, jour)  → ce que chacun fait, de minuit à minuit
     sceneA(journee, minute) → où est chacun à cet instant, avec quel geste et quelle réplique
     visiteA(village, jour, minute) → la même image, mais l'heure est la vraie : la lumière ne bouge presque pas, et les gestes vont vingt fois plus vite

   village : { graine, stade, habitants, batiments, renard, abimes, neufs, trouvaille, evenements }
   evenements : ce qui arrive dans la journée, { a: minute, type }, avec type « neuf » (lieu, stade ou batiments), « trouvaille », « retour », « salut » ou
   « attaque » (efface, casse) ou « arrivee » (qui, stade) : quelqu'un vient s'installer, par la route. Tout ce qui s'est passé avant reste pareil, et personne ne saute d'un endroit à l'autre. */
import { LIEUX, BATIS, SEUIL, existe, trace, traceDepuis, longueur, avancer, place, route } from "./lieux.mjs";
import { HABITANTS } from "./habitants/index.mjs";

export const JOUR = 1440;
const heures = (h) => Math.round(h * 60);

/* ---------------------------------------------------------------- le tirage, toujours le même pour les mêmes mots */
export function tirage(...mots) {
  let h = 2166136261;
  for (let k = 0; k < mots.length; k++) {
    if (k) h = Math.imul(h ^ 124, 16777619); // une barre entre deux mots
    const s = String(mots[k]);
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  }
  h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Vrai environ un jour sur trois, et jamais deux jours de suite. C'est ce qui empêche une réplique ou une rencontre de revenir le lendemain. */
export const sonJour = (graine, n, cle) => { const p = (j) => tirage(graine, j, cle); return p(n) > p(n - 1) && p(n) > p(n + 1); };

/* ---------------------------------------------------------------- le calendrier et le ciel */
export const numero = (jour) => Math.floor(Date.parse(`${jour}T00:00:00Z`) / 864e5);
export const cle = (n) => new Date(n * 864e5).toISOString().slice(0, 10);
const SAISONS = ["hiver", "printemps", "ete", "automne"];
/** Les mêmes saisons et les mêmes heures que js/core/hameau.js ; un essai compare les deux. */
export const saisonDe = (jour, sud = false) => SAISONS[(Math.floor((Number(jour.slice(5, 7)) % 12) / 3) + (sud ? 2 : 0)) % 4];
const LUMIERE = { hiver: [8, 10, 16, 18], printemps: [7, 10, 18, 21], ete: [6, 9, 19, 22], automne: [7, 10, 17, 20] };
export const momentDe = (saison, minute) => ["matin", "jour", "soir", "nuit"][(LUMIERE[saison].filter((h) => h * 60 <= minute).length + 3) % 4];
const CIEL = {
  printemps: { soleil: 30, nuages: 25, vent: 15, pluie: 22, brume: 8 }, ete: { soleil: 50, nuages: 20, vent: 12, pluie: 12, brume: 6 },
  automne: { soleil: 20, nuages: 25, vent: 20, pluie: 23, brume: 12 }, hiver: { soleil: 22, nuages: 23, vent: 12, pluie: 10, neige: 25, brume: 8 },
};
export function meteoDe(graine, n, saison) {
  let r = tirage(graine, n, "ciel") * 100;
  for (const [m, p] of Object.entries(CIEL[saison])) if ((r -= p) < 0) return m;
  return "nuages";
}

/* ---------------------------------------------------------------- le contexte d'un jour */
export const chezDe = (qui, village) => HABITANTS[qui].chez.find((l) => existe(l, village)) || "foyer";
export function gensDe(village) {
  const v = village.habitants || [];
  return Object.keys(HABITANTS).filter((id) => (id === "isaure" ? village.isaure !== false : id === "renard" ? village.renard === true : v.includes(id)));
}
function contexte(village, jour) {
  const n = numero(jour), graine = village.graine ?? 0, saison = village.saison || saisonDe(jour, village.sud), meteo = village.meteo || meteoDe(graine, n, saison), gens = gensDe(village);
  const mouille = meteo === "pluie" || meteo === "neige", samedi = (n + 4) % 7 === 6, debout = gens.filter((g) => g !== "renard").length;
  return {
    village, jour, n, tour: n, graine, saison, meteo, mouille, samedi, gens, debout,
    veillee: samedi && !mouille && (village.stade || 1) >= 4 && debout >= 4,
    tablee: !mouille && debout >= 3 && (samedi || sonJour(graine, n, "tablee")),
    abimes: (village.abimes || []).filter((l) => existe(l, village)), neufs: (village.neufs || []).filter((l) => existe(l, village)),
  };
}
/* c.tour : ce qui fait changer les tirages. Le jour, d'habitude ; le quart d'heure, pour une visite à la vraie heure. */
const h = (c, ...m) => tirage(c.graine, c.tour, ...m), auTour = (c, cle) => sonJour(c.graine, c.tour, cle);

/* ---------------------------------------------------------------- une action, ici et aujourd'hui */
const PORTES = new Set(["panier", "planche", "bol", "marmite", "couverture", "seau", "filet", "poisson", "miche", "pate", "buche", "pierre", "herbes", "fil", "manteau", "chaise", "galet"]);
/** Les lieux réels d'une action, ou null si elle est impossible dans ce village. */
function lieuxDe(c, qui, action) {
  if (action.lieux.some((l) => l === "@neuf" || l === "@abime")) return chercherLieux(c, qui, action);
  // Le reste ne dépend que du village : une fois suffit.
  let vus = LIEUX_VUS.get(c.village);
  if (!vus) LIEUX_VUS.set(c.village, vus = new Map());
  let l = vus.get(action);
  if (l === undefined) vus.set(action, l = chercherLieux(c, qui, action));
  return l;
}
const LIEUX_VUS = new WeakMap();
function chercherLieux(c, qui, action) {
  const vrais = action.lieux.map((l) => (l === "@chez" ? chezDe(qui, c.village) : l === "@neuf" ? c.neufs[Math.floor(tirage(qui, "neuf") * c.neufs.length)] : l === "@trouvaille" ? "place"
    : l === "@abime" ? c.abimes[HABITANTS[qui].rang % Math.max(1, c.abimes.length)] : l));
  if (!vrais[0] || !existe(vrais[0], c.village)) return null;
  const la = vrais.filter((l) => l && existe(l, c.village)).filter((l, i, t) => l !== t[i - 1]);
  return action.lieux.length > 1 && la.length < 2 ? null : la;
}
Object.values(HABITANTS).forEach((x, i) => { x.rang = i; });
const chezSoi = (c, qui, action, lieu) => action.lieux.includes("@chez") && lieu === chezDe(qui, c.village) && lieu !== "foyer";
const auSec = (c, qui, action, lieux) => lieux.every((l) => LIEUX[l].couvert || chezSoi(c, qui, action, l));
const LIBRES = new Set(["manie", "meteo", "neuf", "abime", "trouvaille", "retour", "salut", "arrivee", "accueil"]); // la pluie n'y change rien
/** Y a-t-il assez de monde, ou assez peu, pour cette action ? */
const peuple = (c, a) => !(a.seule && c.debout > 1) && !(a.monde && c.debout < 2) && a.si.every((q) => c.gens.includes(q));
/** L'action convient-elle au ciel et à la saison ? pire : on accepte de se mouiller, faute de mieux. */
function convient(c, qui, action, lieux, pire = false) {
  if (!peuple(c, action)) return false;
  if (action.saison && ![].concat(action.saison).includes(c.saison)) return false;
  if (action.meteo && !action.meteo.includes(c.meteo)) return false;
  if (LIBRES.has(action.genre) || auSec(c, qui, action, lieux)) return true;
  if (action.cycles.includes("dormir") && c.saison === "hiver") return false;
  return !c.mouille || pire || action.genre === "travail" || (action.genre === "saison" && c.meteo === "neige");
}

/* ---------------------------------------------------------------- les blocs d'une journée : une action, un sommeil, un abri */
const MARCHES = {}; // les trajets ne changent jamais : on ne les mesure qu'une fois
function marche(qui, a, b, allure = 1) {
  if (a === b) return 0;
  const deA = ((MARCHES[qui] ??= {})[a] ??= {}), l = (deA[b] ??= longueur(trace(a, b, qui)));
  return Math.max(1, Math.ceil(l / (HABITANTS[qui].vitesse * allure)));
}
/** Les actions de quelqu'un, rangées par genre. */
const PAR_GENRE = Object.fromEntries(Object.entries(HABITANTS).map(([q, x]) => [q, Object.groupBy(x.actions, (a) => a.genre)]));
const actionsDe = (q, genre) => PAR_GENRE[q][genre] || [];
/** Trie selon une note, calculée une fois par élément. */
const trier = (l, note) => l.map((x) => [note(x), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
const CHARGE = 0.85;
function bloc(c, qui, action, lieux, duree = action.duree) {
  const pas = lieux.slice(1).map((l, i) => marche(qui, lieux[i], l, CHARGE));
  return { action, qui, lieux, pas, duree: Math.round(duree) + pas.reduce((a, b) => a + b, 0), debut: lieux[0], fin: lieux.at(-1), avec: action.avec ? [qui, action.avec] : [qui] };
}
const poser = (agenda, b) => { const i = agenda.findIndex((x) => x.de > b.de); agenda.splice(i < 0 ? agenda.length : i, 0, b); };
/** Peut-on commencer à cette minute, le temps de venir et de repartir compris ? */
function libre(agenda, qui, b, de, depuis = 0) {
  let i = agenda.findIndex((x) => x.de > de);
  if (i < 0) i = agenda.length;
  const avant = agenda[i - 1], apres = agenda[i];
  return (!avant || Math.max(avant.a, depuis) + marche(qui, avant.fin, b.debut) <= de) && (!apres || de + b.duree + marche(qui, b.fin, apres.debut) <= apres.de);
}
/** Trouve une heure entre min et max pour tous ceux qui participent, et pose le bloc. tot : le plus tôt possible. */
function caser(c, etat, b, min, max, tot = false) {
  const dernier = max - b.duree;
  min = Math.max(Math.ceil(min), Math.ceil(etat.depuis));
  if (dernier < min) return false;
  const pas = 5, n = Math.floor((dernier - min) / pas) + 1, k = tot ? 0 : Math.floor(h(c, b.action.id, "heure") * n);
  for (let i = 0; i < n; i++) {
    const de = min + ((k + i) % n) * pas;
    if (b.avec.every((q) => libre(etat.gens[q].agenda, q, b, de, etat.depuis))) {
      Object.assign(b, { de, a: de + b.duree });
      for (const q of b.avec) { poser(etat.gens[q].agenda, b); etat.gens[q].faits.add(b.action.id); }
      return true;
    }
  }
  return false;
}

/* ---------------------------------------------------------------- la journée */
const leverDe = (c, qui) => heures(HABITANTS[qui].lever) + Math.round((h(c, qui, "lever") - 0.5) * 24) + (qui === "lison" ? 0 : { hiver: 18, ete: -12 }[c.saison] || 0);
// Quand il pleut ou qu'il neige, on se couche plus tôt : les couche-tard avant dix heures, les autres une demi-heure avant.
const coucherDe = (c, qui) => (c.mouille && !c.veillee ? Math.min(heures(HABITANTS[qui].coucher) - 30, heures(21.8)) : Math.max(heures(HABITANTS[qui].coucher), c.veillee ? heures(21.75) : 0)) + Math.round((h(c, qui, "coucher") - 0.5) * 24);
const SOMMEIL = { id: "sommeil", genre: "sommeil", cycles: ["dormir"], objet: "couverture", fait: "dort", dit: [], lieux: ["@chez"] };
const dodo = (qui, lieu, de, a) => ({ action: SOMMEIL, qui, avec: [qui], lieux: [lieu], pas: [], debut: lieu, fin: lieu, de, a, duree: a - de });

/** La manie du jour : chacun en a une par jour, et ce n'est jamais celle de la veille. Deux jours de suite ne sont donc jamais pareils. */
export function manieDuJour(qui, n, c = null) { const l = HABITANTS[qui].actions.filter((a) => a.genre === "manie" && !a.saison && (c ? peuple(c, a) : !a.seule)); return l[(n + HABITANTS[qui].rang) % l.length]; }

const POIDS = { travail: 3, pause: 1.1, manie: 0.5, meteo: 6, saison: 3, nuit: 2.4 };
function planifier(c, etat) {
  const { gens } = etat, acteurs = c.gens, actions = actionsDe;
  const fenetre = (q) => [etat.gens[q].lever, etat.gens[q].coucher];
  const essayer = (q, action, min, max, tot, pire, duree) => {
    if (!action || gens[q].faits.has(action.id)) return false;
    const lieux = lieuxDe(c, q, action);
    return Boolean(lieux) && convient(c, q, action, lieux, pire) && caser(c, etat, bloc(c, q, action, lieux, duree), Math.max(min, gens[q].lever), Math.min(max, gens[q].coucher), tot);
  };
  // 1. La manie du jour.
  for (const q of acteurs) essayer(q, manieDuJour(q, c.n, c), Math.max(heures(6.5), fenetre(q)[0] + 20), Math.min(heures(19), fenetre(q)[1] - 45));
  // Quelqu'un revient : cela passe avant la soupe. Isaure la première.
  if (etat.retour !== undefined) for (const q of acteurs) essayer(q, actions(q, "retour")[0], etat.retour, etat.retour + 150, q === "isaure");
  // Quelqu'un s'installe : on vient voir. Isaure la première, puis ceux qui ont le temps.
  if (etat.accueil) for (const q of [...acteurs].sort((a, b) => (b === "isaure") - (a === "isaure") || h(c, a, "accueil") - h(c, b, "accueil")).slice(0, 7)) if (q !== etat.accueil.qui) essayer(q, actions(q, "accueil")[0], etat.accueil.t, etat.accueil.t + (q === "isaure" ? 120 : 75), true);
  // 2. Les repas : le matin en se levant, le soir tous ensemble quand la table est mise.
  const heureTable = c.saison === "hiver" ? heures(18.4) : heures(19);
  for (const q of acteurs) for (const r of ["matin", "midi", "soir"]) {
    if (gens[q].repas.has(r)) continue;
    const cartes = actions(q, "repas").filter((a) => a.repas === r && peuple(c, a) && (!a.saison || a.saison.includes(c.saison))), rang = (a, n) => (cartes.indexOf(a) + n) % cartes.length;
    // Le repas d'hier passe en dernier.
    const ordre = [...cartes].sort((a, b) => rang(a, c.n) - rang(b, c.n));
    const table = r === "soir" && c.tablee && actions(q, "repas").find((a) => a.tablee);
    if ((table && essayer(q, table, heureTable + Math.floor(h(c, q, "table") * 8), heureTable + 75, true))
      || ordre.some((a) => essayer(q, a, heures(a.de), heures(a.a), r === "matin")) || ordre.some((a) => essayer(q, a, heures(a.de), heures(a.a), r === "matin", true))
      // Une journée bousculée : on mange plus tard, et plus vite.
      || ordre.some((a) => essayer(q, a, heures(a.de), heures(a.a + 2), true, true, 20))) gens[q].repas.add(r);
  }
  // 3. Le samedi, la veillée.
  if (c.veillee) for (const q of acteurs) essayer(q, actions(q, "nuit").find((a) => a.veillee), heures(20.2), heures(21.6), true);
  // 4. Ce qui arrive : un bâtiment neuf ou abîmé, une trouvaille. Chacun passe à son heure.
  for (const q of acteurs) {
    if (c.abimes.length) for (const a of actions(q, "abime")) essayer(q, a, heures(a.de), heures(a.a), etat.reparer === true);
    if (c.neufs.length) for (const a of actions(q, "neuf")) essayer(q, a, heures(a.de), heures(a.a));
    if (c.village.trouvaille && h(c, q, "vient voir") < 0.7) for (const a of actions(q, "trouvaille")) essayer(q, a, heures(a.de), heures(a.a));
  }
  if (etat.salut !== undefined) for (const q of [...acteurs].sort((a, b) => h(c, a, "salut") - h(c, b, "salut")).slice(0, 5)) essayer(q, actions(q, "salut")[0], etat.salut, etat.salut + 90);
  // 5. Les rencontres : deux agendas à accorder. D'abord celles dont c'est le jour, puis de quoi que personne ne reste sans voir quelqu'un.
  const duos = acteurs.flatMap((q) => HABITANTS[q].actions.filter((a) => (a.genre === "rencontre" || a.genre === "renard") && acteurs.includes(a.avec)));
  const vues = Object.fromEntries(acteurs.map((q) => [q, gens[q].agenda.filter((b) => b.action.genre === "rencontre").length + gens[q].vues])), sorties = { renard: 0 };
  const voir = (a, pire = false) => {
    const [q, p] = [a.qui, a.avec], renard = a.genre === "renard";
    if (gens[q].faits.has(a.id) || (renard ? sorties.renard >= 5 || sorties[q] : vues[q] >= 3 || vues[p] >= 3)) return false;
    if (!essayer(q, a, Math.max(heures(a.de), fenetre(p)[0]), Math.min(heures(a.a), fenetre(p)[1]), false, pire)) return false;
    if (renard) { sorties.renard++; sorties[q] = true; } else { vues[q]++; vues[p]++; }
    return true;
  };
  const melange = trier(duos, (a) => h(c, a.id));
  for (const a of melange) if (auTour(c, a.id)) voir(a);
  for (const q of acteurs) if (q !== "renard" && !vues[q]) melange.filter((a) => a.genre === "rencontre" && (a.qui === q || a.avec === q)).some((a) => voir(a, true));
  // 6. Une chose à faire avant de dormir.
  for (const q of acteurs) if (!c.veillee && h(c, q, "soir") < 0.8) [...actions(q, "nuit")].filter((a) => !a.veillee && a.de > 12).sort((a, b) => auTour(c, b.id) - auTour(c, a.id) || h(c, b.id) - h(c, a.id)).some((a) => essayer(q, a, heures(a.de), heures(a.a)));
  // 7. Le reste du temps : on travaille, on souffle, on suit la saison et le ciel.
  for (const q of acteurs) remplir(c, etat, q);
}

function remplir(c, etat, q) {
  const { agenda, faits } = etat.gens[q], demain = manieDuJour(q, c.n + 1, c).id;
  const possibles = HABITANTS[q].actions.filter((a) => POIDS[a.genre] && a.id !== demain && !a.veillee && !a.garde).map((a) => ({ a, lieux: lieuxDe(c, q, a) })).filter(({ a, lieux }) => lieux && convient(c, q, a, lieux));
  const prets = possibles.map(({ a, lieux }) => {
    const pas = lieux.slice(1).reduce((t, l, k) => t + marche(q, lieux[k], l, CHARGE), 0), duree = a.duree * (0.85 + h(c, a.id, "duree") * 0.35), mouille = c.mouille && !a.meteo && !auSec(c, q, a, lieux);
    return { a, lieux, durees: [duree, duree * 0.6], longs: [Math.round(duree) + pas, Math.round(duree * 0.6) + pas], de: heures(a.de), fin: heures(a.a), poids: POIDS[a.genre] * (mouille ? 0.2 : 1) * (auTour(c, a.id) ? 2.5 : c.debout === 1 ? 0.12 : 0.45) };
  });
  for (let i = 0; i < agenda.length - 1; i++) {
    const avant = agenda[i], apres = agenda[i + 1], base = Math.max(avant.a, etat.depuis);
    if (apres.de - base < 14) continue;
    for (const p of prets) { p.va = marche(q, avant.fin, p.lieux[0]); p.vers = marche(q, p.lieux.at(-1), apres.debut); }
    let mieux = null;
    // Rien qui convienne tout de suite ? On regarde un peu plus tard : un quart d'heure, puis un autre.
    // À la vraie heure, l'horloge ne tourne pas : attendre ne sert à rien. On élargit d'une heure et demie, puis on reprend un geste déjà fini depuis un moment.
    for (const large of c.horloge === undefined ? [0] : [0, 1, 2]) for (let debut = base; !mieux && apres.de - debut >= 14; debut += 15) for (const serre of [0, 1]) {
      for (const p of prets) {
        const { a, lieux } = p, de = debut + p.va, heure = c.horloge ?? de;
        const jeu = large && !a.repas ? 90 : 0;
        if (heure < p.de - jeu || heure > p.fin + jeu || de + p.longs[serre] + p.vers > apres.de) continue;
        const encore = faits.has(a.id);
        if (encore && ((a.genre !== "travail" && (large < 2 || a.repas)) || agenda.some((b) => b.action.id === a.id && Math.abs(b.de - debut) < (large < 2 ? 200 : 100)))) continue;
        const note = h(c, a.id, i) ** (1 / (p.poids * (encore ? 0.15 : 1) * (lieux[0] === avant.fin ? 0.6 : 1)));
        if (!mieux || note > mieux.note) mieux = { note, p, de, duree: p.durees[serre] };
      }
      if (mieux) break;
    }
    if (!mieux) continue;
    const { de } = mieux, b = bloc(c, q, mieux.p.a, mieux.p.lieux, mieux.duree), reste = apres.de - marche(q, b.fin, apres.debut) - de - b.duree;
    if (reste < 14) b.duree += reste;
    agenda.splice(i + 1, 0, Object.assign(b, { de, a: de + b.duree }));
    faits.add(b.action.id);
  }
  // Plus rien à faire ce soir : on va se coucher au lieu de tourner en rond.
  const avant = agenda.at(-2), lit = agenda.at(-1), tot = Math.max(heures(q === "renard" ? 19 : 20.2), (avant?.a ?? 1440) + marche(q, avant?.fin ?? lit.debut, lit.debut) + 20, etat.depuis + 20);
  if (!c.horloge && lit.action === SOMMEIL && tot < lit.de) agenda[agenda.length - 1] = { ...lit, de: tot, duree: lit.a - tot };
}

/* ---------------------------------------------------------------- du plan aux mouvements */
const trajet = (qui, de, a, depart, but, cycle, plus = {}) => ({ type: "trajet", de, a, points: trace(depart, but, qui), noeuds: route(depart, but), cycles: [cycle], ...plus });
const pas = (qui) => (qui === "renard" ? "trotter" : "marcher");
function mouvements(c, qui, agenda) {
  const out = [];
  agenda.forEach((b, i) => {
    const avant = agenda[i - 1];
    if (avant && avant.a < b.de) {
      const duree = marche(qui, avant.fin, b.debut), part = b.de - duree, dernier = out.at(-1);
      if (part > avant.a) {
        // Un peu d'avance : on continue ce qu'on faisait. Beaucoup : on attend, à sa manière.
        if (part - avant.a <= 20 && dernier.type === "action" && avant.avec.length === 1) dernier.a = part;
        else { const [cycle, fait] = HABITANTS[qui].attend; out.push({ type: "attente", de: avant.a, a: part, lieu: avant.fin, dedans: dernier.dedans, cycles: [cycle], fait }); }
      }
      if (duree) out.push(trajet(qui, part, b.de, avant.fin, b.debut, pas(qui), { vers: b.action.id }));
    }
    const second = b.qui !== qui, cycles = second ? b.action.autre : b.action.cycles, commun = { action: b.action, second, avec: b.avec.find((x) => x !== qui) || null, objet: b.action.objet, fait: b.action.fait };
    const type = b.action.genre === "sommeil" ? "sommeil" : b.action.genre === "abri" ? "abri" : "action";
    const stations = b.lieux.length, dehors = b.a - b.de - b.pas.reduce((x, y) => x + y, 0);
    let t = b.de;
    b.lieux.forEach((l, k) => {
      const fin = k === stations - 1 ? b.a : t + Math.round(dehors / stations);
      const cache = LIEUX[l].dedans && !b.action.dehors;
      out.push({ type, de: t, a: fin, lieu: l, dedans: Boolean(cache || (type === "sommeil" && l !== "foyer") || chezSoi(c, b.qui, b.action, l)), cycles, ...commun, etape: k });
      t = fin;
      if (k < stations - 1) { out.push(trajet(qui, t, t + b.pas[k], l, b.lieux[k + 1], qui === "renard" ? "trotter" : PORTES.has(b.action.objet) ? "porter" : "marcher", { ...commun, porte: true })); t += b.pas[k]; }
    });
  });
  return out;
}
const EVENEMENTS = new Set(["neuf", "abime", "trouvaille", "retour", "salut", "arrivee", "accueil", "abri"]);
/** Ce qui se dira, et quand : [{ t, qui, texte, action }]. Une réplique ne revient jamais deux jours de suite, sauf quand il se passe vraiment quelque chose. */
function paroles(c, gens) {
  const out = [];
  for (const [qui, g] of Object.entries(gens)) for (const s of g.segments) {
    if (s.second || !s.action?.dit.length || s.etape > 0 || (s.type !== "action" && s.type !== "abri" && s.type !== "alerte")) continue;
    const { action } = s, dit = action.dit;
    if (!EVENEMENTS.has(action.genre) && s.type !== "alerte" && !auTour(c, action.genre === "rencontre" ? action.id : `${action.id}.dit`)) continue;
    dit.forEach((texte, k) => out.push({ t: s.type === "alerte" ? s.de : s.de + (s.a - s.de) * (k + 1) / (dit.length + 2), qui: k % 2 && s.avec ? s.avec : qui, texte, action: action.id }));
  }
  return out.sort((a, b) => a.t - b.t);
}
function finir(c, etat, J = {}) {
  for (const [q, g] of Object.entries(etat.gens)) g.segments = [...(g.passe || []), ...mouvements(c, q, g.agenda)];
  return { ...J, c, etat, village: c.village, jour: c.jour, saison: c.saison, meteo: c.meteo, tablee: c.tablee, veillee: c.veillee, gens: etat.gens, paroles: paroles(c, etat.gens), attaques: J.attaques || [] };
}

/** Qui est debout au milieu de la nuit : deux rondes, une ou deux fenêtres qui s'allument, le renard, et ceux dont c'est l'habitude. */
function veillesDe(c) {
  const humains = c.gens.filter((q) => q !== "renard"), out = {}, actions = (q, f) => HABITANTS[q].actions.filter((a) => a.genre === "nuit" && a.de < 5 && peuple(c, a) && f(a));
  const lever = (q, action, de, a) => { if (action && !out[q]?.some((x) => x.action === action)) (out[q] ??= []).push({ action, de: Math.floor(heures(de) + h(c, action.id, "nuit") * heures(a - de)) }); };
  if (humains.length > 1) {
    const premier = humains[c.n % humains.length], second = humains[(c.n + Math.ceil(humains.length / 2)) % humains.length];
    lever(premier, actions(premier, (a) => a.garde)[0], 0.3, 1.3);
    // Lison est debout à quatre heures : on ne lui donne pas la seconde ronde.
    if (second !== premier && HABITANTS[second].lever > 5) lever(second, actions(second, (a) => a.garde)[0], 2.4, 3.4);
  }
  for (const q of humains) for (const a of actions(q, (x) => !x.garde && !x.insomnie && !x.seule && humains.length > 1)) if (!out[q] && auTour(c, a.id)) lever(q, a, a.de, a.a - a.duree / 60);
  humains.flatMap((q) => (out[q] ? [] : actions(q, (a) => a.insomnie && auTour(c, a.id)))).sort((a, b) => h(c, a.id) - h(c, b.id)).slice(0, 2).forEach((a) => lever(a.qui, a, a.de, a.a - 1));
  // Isaure seule, et le renard : deux sorties par nuit, jamais celles de la veille.
  for (const [q, f] of [["isaure", (a) => humains.length === 1 && !a.garde], ["renard", (a) => a.sortie]]) if (c.gens.includes(q)) {
    const l = actions(q, f);
    if (l.length > 2) { lever(q, l[c.n % l.length], 0.4, 1.4); lever(q, l[(c.n + 2) % l.length], 2.6, 3.4); }
  }
  for (const l of Object.values(out)) l.sort((a, b) => a.de - b.de);
  return out;
}

export function journee(village, jour) {
  const c = contexte(village, jour), etat = { depuis: 0, gens: {} }, veilles = veillesDe(c);
  for (const q of c.gens) {
    const lever = leverDe(c, q), coucher = coucherDe(c, q), chez = chezDe(q, village), g = { agenda: [], faits: new Set(), repas: new Set(), vues: 0, lever, coucher };
    // La nuit, quelqu'un se lève.
    let t = 0;
    for (const { action, de: vise } of veilles[q] || []) {
      const lieux = lieuxDe(c, q, action);
      if (!lieux) continue;
      const b = Object.assign(bloc(c, q, action, lieux), { nuit: true }), va = marche(q, chez, b.debut), de = Math.max(vise, t + va + 10), a = de + b.duree, rentre = a + marche(q, b.fin, chez);
      if (rentre + 10 >= lever) continue;
      g.agenda.push(dodo(q, chez, t, de - va), Object.assign(b, { de, a })); g.faits.add(action.id);
      t = rentre;
    }
    if (t) g.agenda.push(dodo(q, chez, t, lever));
    if (!g.agenda.length) g.agenda.push(dodo(q, chez, 0, lever));
    g.agenda.push(dodo(q, chez, coucher, JOUR));
    etat.gens[q] = g;
  }
  if (village.retour) etat.retour = heures(8);
  if (village.salut) etat.salut = heures(17);
  planifier(c, etat);
  let J = finir(c, etat);
  for (const e of [...(village.evenements || [])].sort((a, b) => a.a - b.a)) J = e.type === "attaque" ? attaquer(J, e) : changer(J, e);
  return J;
}

/** Une scène jouée pendant une visite à la vraie heure garde l'heure et les tirages de son quart d'heure. */
const memeHeure = (J, c) => (J.horloge === undefined ? c : { ...c, tour: J.c.tour, horloge: J.c.horloge });
/** Le geste prévu pour la fin. Qui dort et change de toit pendant la scène se lève juste à temps pour aller s'y recoucher. */
function finale(agenda, b) {
  const lit = agenda.at(-1);
  if (lit?.action === SOMMEIL && b.action === SOMMEIL && lit.fin === b.fin) { agenda[agenda.length - 1] = { ...lit, a: b.a }; return; }
  const leve = lit && b.de - marche(lit.qui, lit.fin, b.debut) - 1;
  if (lit?.action === SOMMEIL && lit.de < leve && lit.a > leve) agenda[agenda.length - 1] = { ...lit, a: leve };
  while (agenda.length && agenda.at(-1).a > b.de) agenda.pop();
  agenda.push(b);
}
/** La suite d'une scène, à la vraie heure : on accueille, on va voir, on répare, puis la vie reprend jusqu'au geste prévu pour la fin. */
function apresScene(c, etat) {
  const aller = (q, genre, min, max, tot = true) => { for (const a of actionsDe(q, genre)) { const lieux = lieuxDe(c, q, a); if (lieux && !etat.gens[q].faits.has(a.id) && convient(c, q, a, lieux)) caser(c, etat, bloc(c, q, a, lieux), min, max, tot); } };
  const file = trier(c.gens, (q) => (q === "isaure" ? -1 : h(c, q, "accueil"))), T = etat.depuis;
  if (etat.accueil) for (const q of file.slice(0, 7)) if (q !== etat.accueil.qui) aller(q, "accueil", etat.accueil.t, etat.accueil.t + (q === "isaure" ? 120 : 75));
  for (const genre of ["retour", "salut"]) if (etat[genre] !== undefined) for (const q of file.slice(0, genre === "salut" ? 5 : 12)) aller(q, genre, T, T + 150);
  const jour = c.horloge >= heures(7) && c.horloge <= heures(20);
  if (jour) for (const q of c.gens) { if (c.abimes.length) aller(q, "abime", T, T + 200); if (c.neufs.length) aller(q, "neuf", T, T + 200, false); if (c.village.trouvaille) aller(q, "trouvaille", T, T + 200, false); }
  for (const q of c.gens) if (etat.gens[q].agenda.length > 1) remplir(c, etat, q);
}

/** Quelque chose arrive au milieu de la journée : chacun finit ce qu'il a commencé, puis change ses plans. */
export function changer(J, e) {
  const T = e.a, village = { ...J.village, ...(e.stade ? { stade: e.stade } : {}), batiments: { ...J.village.batiments, ...e.batiments }, habitants: e.type === "arrivee" ? [...new Set([...(J.village.habitants || []), e.qui])] : J.village.habitants, neufs: e.type === "neuf" ? [e.lieu] : J.village.neufs, trouvaille: J.village.trouvaille || e.type === "trouvaille" };
  const c = memeHeure(J, contexte(village, J.jour)), vraie = J.horloge !== undefined, garde = new Set();
  for (const g of Object.values(J.etat.gens)) {
    const seg = segmentA(g.segments, T), i = g.agenda.findIndex((b) => b.de > T);
    if (i === 0) garde.add(g.agenda[0]);
    if (seg.type === "trajet" && !seg.porte && i > 0) garde.add(g.agenda[i]);
  }
  const etat = { depuis: T, gens: {} };
  for (const [q, g] of Object.entries(J.etat.gens)) {
    const agenda = g.agenda.filter((b) => b.de <= T || garde.has(b) || (b.nuit && !vraie) || b.action === SOMMEIL);
    if (vraie) finale(agenda, J.finales[q]);
    // Un toit de plus dans la journée : ce soir, on dort dessous. Quelqu'un déjà en route vers son ancien lit y arrive, puis déménage.
    const lit = agenda.at(-1), avant = agenda.at(-2), chez = chezDe(q, village);
    if (lit.a === JOUR && lit.action === SOMMEIL && lit.de > T && lit.fin !== chez) {
      const vieux = garde.has(lit) && dodo(q, lit.fin, lit.de, lit.de + 5), depuis = vieux || avant;
      agenda.splice(-1, 1, ...(vieux ? [vieux] : []), dodo(q, chez, Math.max(vieux ? 0 : lit.de, depuis ? depuis.a + marche(q, depuis.fin, chez) : 0), JOUR));
    }
    etat.gens[q] = { ...g, agenda, faits: new Set(agenda.map((b) => b.action.id)), repas: new Set(agenda.map((b) => (b.action.tablee ? "soir" : b.action.repas)).filter(Boolean)) };
    if (g.passe) for (const s of g.passe) if (s.action) { etat.gens[q].faits.add(s.action.id); if (s.action.repas || s.action.tablee) etat.gens[q].repas.add(s.action.repas || "soir"); }
    if (g.agenda[0].de <= T || !g.passe) for (const r of ["matin", "midi"]) if (T > heures(r === "matin" ? 10.5 : 14.2)) etat.gens[q].repas.add(r);
  }
  if (e.type === "retour") etat.retour = T;
  if (e.type === "salut") etat.salut = T;
  if (e.type === "arrivee" && !J.etat.gens[e.qui]) {
    const q = e.qui, part = vraie ? T : Math.max(T, heures(6.5)), action = HABITANTS[q].actions.find((a) => a.genre === "arrivee"), lieux = lieuxDe(c, q, action) || ["place"], points = [SEUIL, ...trace("chemin", lieux[0], q)];
    const la = part + Math.ceil(longueur(points) / (HABITANTS[q].vitesse * CHARGE)), b = bloc(c, q, action, lieux), coucher = Math.max(coucherDe(c, q), la + b.duree + marche(q, b.fin, chezDe(q, village)) + 5);
    const passe = [{ type: "absent", de: 0, a: part, point: SEUIL, dedans: true, cycles: ["debout"] }, { type: "trajet", de: part, a: la, points, noeuds: null, cycles: ["porter"], objet: action.objet, porte: true, fait: "arrive par la route", vers: action.id }];
    etat.gens[q] = { passe, agenda: [Object.assign(b, { de: la, a: la + b.duree }), vraie ? J.finales[q] : dodo(q, chezDe(q, village), coucher, JOUR)], faits: new Set([action.id]), repas: new Set(["matin", "midi", "soir"].filter((r) => la > heures({ matin: 9.5, midi: 13, soir: 19 }[r]))), vues: 0, lever: part, coucher };
    etat.accueil = { qui: q, t: la };
    etat.gens = Object.fromEntries(c.gens.map((x) => [x, etat.gens[x]]));
  }
  (vraie ? apresScene : planifier)(c, etat);
  return finir(c, etat, { ...J, village0: J.village0 || J.village });
}

/* ---------------------------------------------------------------- l'attaque */
/** Les trois Effacés de l'Aube : noms et allure de claude/grand-jeu-histoire (tools/grand-jeu/aube/effaces.mjs). dela : par où ils arrivent. */
export const EFFACES = { heron: { nom: "Le Grand Héron", dela: "ponton" }, metier: { nom: "Le Métier", dela: "bois" }, chemin: { nom: "Le Vieux Chemin", dela: "chemin" } };
export const PASSAGE = 20;
export const DERNIERE_CLOCHE = heures(22.25);
const ALLURES = { courir: 2.4, porter: 1.7, marcher: 1.6, trotter: 1.4 };
/** L'abri de quelqu'un : le premier de sa liste qui existe et que l'Effacé ne va pas toucher. Le vieux mur est toujours là. */
export const abriDe = (qui, village, casse = []) => HABITANTS[qui].fuite.abris.find((l) => LIEUX[l].abri && existe(l, village) && !casse.includes(l)) || "mur";

export function attaquer(J, e) {
  const vraie = J.horloge !== undefined, T = Math.max(1, vraie ? e.a : Math.min(e.a, DERNIERE_CLOCHE)), casse = [...new Set(e.casse || [])].filter((l) => BATIS.includes(l) && existe(l, J.village)).slice(0, 3);
  const village = { ...J.village, abimes: [...new Set([...(J.village.abimes || []), ...casse])] }, c = memeHeure(J, contexte(village, J.jour)), fuites = {};
  for (const [q, g] of Object.entries(J.etat.gens)) {
    const f = HABITANTS[q].fuite, seg = segmentA(g.segments, T), { point, autour } = ouEst(seg, T, q), abri = abriDe(q, village, casse), passe = g.segments.filter((s) => s.de < T).map((s) => (s.a > T ? { ...s, a: T, coupe: s } : s));
    // Un trajet coupé garde sa vitesse : on retient seulement les points déjà passés.
    const dernier = passe.at(-1);
    if (dernier?.coupe) { if (dernier.type === "trajet") dernier.points = [...dernier.points.slice(0, autour.rang), point]; delete dernier.coupe; }
    const alerte = { id: `${q}.fuite`, qui: q, genre: "alerte", dit: f.dit ? [f.dit] : [], fait: f.fait, cycles: [f.allure], objet: "" };
    let t = T + f.delai;
    if (f.delai) passe.push({ type: "alerte", de: T, a: t, point, cycles: [q === "renard" ? "assis" : "debout"], fait: f.fait, action: alerte });
    const etapes = [], direct = traceDepuis(point, autour.lieux, abri, q);
    if (f.par === "@retour") { const mi = avancer(direct, longueur(direct) * 0.4), aller = [...direct.slice(0, mi.rang), mi.point]; etapes.push(aller, [...aller].reverse(), direct); }
    else if (LIEUX[f.par] && f.par !== abri) { const la = traceDepuis(point, autour.lieux, f.par, q); etapes.push(la, trace(f.par, abri, q)); }
    else etapes.push(direct);
    etapes.forEach((points, k) => {
      const l = longueur(points);
      if (l < 0.01) return;
      const duree = Math.max(1, Math.ceil(l / (HABITANTS[q].vitesse * ALLURES[f.allure])));
      passe.push({ type: "trajet", fuite: true, de: t, a: t + duree, points, noeuds: null, cycles: [f.allure], fait: f.fait, action: k || f.delai ? { ...alerte, dit: [] } : alerte });
      t += duree;
    });
    fuites[q] = { passe, abri, arrive: t };
  }
  const debut = Math.max(...Object.values(fuites).map((x) => x.arrive)) + 1, fin = debut + PASSAGE, etat = { depuis: fin, reparer: true, gens: {} };
  for (const [q, g] of Object.entries(J.etat.gens)) {
    const f = HABITANTS[q].fuite, { passe, abri, arrive } = fuites[q], sort = fin + 1 + Math.floor(tirage(c.graine, c.n, q, "sort") * 6), chez = chezDe(q, village), va = marche(q, abri, chez);
    const cachette = { id: `${q}.abri`, qui: q, genre: "abri", cycles: [q === "renard" ? "assis" : "asseoir", q === "renard" ? "assis" : "debout"], objet: "", fait: f.abri, dit: f.abriDit ? [f.abriDit] : [], lieux: [abri] };
    const agenda = [{ action: cachette, qui: q, avec: [q], lieux: [abri], pas: [], debut: abri, fin: abri, de: arrive, a: sort, duree: sort - arrive }];
    if (vraie) {
      const lit = J.finales[q];
      agenda.push(lit.action === SOMMEIL && g.agenda.some((b) => b.action === SOMMEIL && b.de <= T && b.a > T) ? dodo(q, lit.fin, sort + marche(q, abri, lit.fin), lit.a) : lit);
      etat.gens[q] = { passe, agenda, faits: new Set(passe.filter((s) => s.action).map((s) => s.action.id)), repas: new Set() };
      continue;
    }
    let { lever, coucher } = g;
    if (sort + va + 20 < lever) agenda.push(dodo(q, chez, sort + va, lever)); else if (T < lever) lever = sort;
    // Trop tard pour réparer : on se recouche, et on répare demain.
    coucher = Math.max(coucher, sort + va);
    if (coucher - sort - va < 60 && sort > heures(18)) coucher = sort + va;
    agenda.push(dodo(q, chez, coucher, JOUR));
    const repas = new Set(["matin", "midi"].filter((r) => sort > heures(r === "matin" ? 10 : 13.6)).concat(g.segments.filter((s) => s.a <= T && (s.action?.repas || s.action?.tablee)).map((s) => s.action.repas || "soir")));
    etat.gens[q] = { passe, agenda, lever, coucher, repas, faits: new Set(passe.filter((s) => s.action).map((s) => s.action.id)), vues: g.segments.filter((s) => s.de < T && s.action?.genre === "rencontre").length };
  }
  c.neufs = [];
  (vraie ? apresScene : planifier)(c, etat);
  const dela = EFFACES[e.efface]?.dela || "bois", tour = [dela, ...(casse.length ? casse : ["place"]), dela];
  const chemin = tour.slice(1).flatMap((l, i) => trace(tour[i], l, "effacé").slice(i ? 1 : 0));
  return finir(c, etat, { ...J, attaques: [...J.attaques, { efface: e.efface || "heron", cloche: T, debut, fin, casse, chemin, tour, abris: Object.fromEntries(Object.entries(fuites).map(([q, x]) => [q, x.abri])) }] });
}

/* ---------------------------------------------------------------- une image de la journée */
export function segmentA(segments, t) {
  let a = 0, b = segments.length - 1;
  while (a < b) { const m = (a + b + 1) >> 1; if (segments[m].de <= t) a = m; else b = m - 1; }
  return segments[a];
}
function ouEst(s, t, qui) {
  if (s.points) {
    const { point, rang } = avancer(s.points, longueur(s.points) * Math.max(0, Math.min(1, (t - s.de) / (s.a - s.de))));
    return { point, autour: { rang, lieux: s.noeuds ? [s.noeuds[Math.min(rang, s.noeuds.length) - 1], s.noeuds[Math.min(rang, s.noeuds.length - 1)]] : ["place"] } };
  }
  return { point: s.point || place(s.lieu, qui), autour: { rang: 1, lieux: [s.lieu || "place"] } };
}
/** Combien de temps dure un geste avant le suivant, et combien de temps reste une réplique, en minutes du village. */
export const BATTEMENT = 4, BULLE = 5;
const PROCHE = 3.4;
/** La chouette. La nuit, elle change de perchoir toutes les douze minutes ; le jour, elle dort dans le tilleul. temps : les minutes de gestes depuis toujours. */
const PERCHOIRS = [["mur", "four", "fil", "tour", "auberge", "pre"], ["toit", "atelier", "maison", "banc", "forge", "bois"]], VOL = 1.6, PERCHE = 12;
function chouetteA(J, temps, momentA) {
  const i = Math.floor(temps / PERCHE), dans = temps - i * PERCHE;
  const perchoir = (k) => { if (momentA(k * PERCHE - temps) !== "nuit") return "tilleul"; const l = PERCHOIRS[((k % 2) + 2) % 2].filter((x) => existe(x, J.village)); return l[Math.floor(tirage(J.c.graine, k, "chouette") * l.length)]; };
  const a = perchoir(i - 1), b = perchoir(i), haut = (l) => [LIEUX[l].x + 1.2, LIEUX[l].y - (LIEUX[l].couvert ? 3.2 : 1.6)], [x0, y0] = haut(a), [x1, y1] = haut(b), q = Math.min(1, dans / VOL), vole = q < 1 && a !== b;
  return { x: x0 + (x1 - x0) * q, y: y0 + (y1 - y0) * q - Math.sin(q * Math.PI) * 4 * (a !== b), lieu: vole ? null : b, cycle: vole ? "voler" : "perchee", dort: b === "tilleul" && a === b, dit: !vole && b !== "tilleul" && dans > 5 && dans < 8 && tirage(J.c.graine, i, "hou") < 0.3 ? "Hou." : null };
}
export function sceneA(J, t) {
  const minute = Math.max(0, Math.min(JOUR - 0.001, t)), dites = J.paroles.filter((p) => p.t <= minute && p.t + BULLE > minute);
  const gens = Object.entries(J.gens).map(([id, g]) => [id, segmentA(g.segments, minute)]).filter(([, s]) => s.type !== "absent").map(([id, s]) => {
    const [x, y] = ouEst(s, minute, id).point, rang = Math.floor((minute - s.de) / BATTEMENT);
    return {
      id, x, y, type: s.type, lieu: s.lieu || null, dedans: Boolean(s.dedans), cycle: s.cycles[rang % s.cycles.length], objet: s.type === "trajet" && !s.porte ? "" : s.objet || "", action: s.action?.id || null,
      fait: s.second ? null : s.fait || null, avec: s.avec || null, dit: dites.findLast((p) => p.qui === id)?.texte || null, fuite: Boolean(s.fuite || s.type === "alerte"), croise: null,
    };
  });
  // Deux personnes qui se croisent sur un sentier se font signe.
  const enRoute = gens.filter((g) => g.type === "trajet" && !g.fuite);
  enRoute.forEach((a, i) => enRoute.slice(i + 1).forEach((b) => { if (!a.croise && !b.croise && a.avec !== b.id && Math.hypot(a.x - b.x, a.y - b.y) < PROCHE) { a.croise = b.id; b.croise = a.id; } }));
  const v = J.attaques.find((x) => minute >= x.cloche && minute < x.fin);
  const efface = v && minute >= v.debut ? (([x, y]) => ({ id: v.efface, x, y }))(avancer(v.chemin, longueur(v.chemin) * (minute - v.debut) / (v.fin - v.debut)).point) : null;
  const horloge = J.horloge === undefined ? minute : J.horloge + minute / RYTHME, momentA = (d) => momentDe(J.saison, (horloge + d / (J.horloge === undefined ? 1 : RYTHME) + JOUR) % JOUR), moment = momentA(0);
  // Une fenêtre éclairée : quelqu'un est debout derrière.
  const fenetres = moment === "jour" ? [] : [...new Set(gens.filter((g) => g.dedans && g.type !== "sommeil" && g.lieu && !(g.id === "renard")).map((g) => g.lieu))];
  return { minute, horloge, moment, gens, efface, alerte: Boolean(v), chouette: chouetteA(J, (J.debutGestes ?? J.c.n * JOUR) + minute, momentA), fenetres };
}

/* ---------------------------------------------------------------- une visite à la vraie heure
   La journée ci-dessus dit ce qu'on fait à cette heure-ci. La visite prend un vrai quart d'heure et y joue trois cents minutes de gestes, tous choisis pour cette heure :
   il est quinze heures, il reste quinze heures, et personne ne dîne en plein soleil parce qu'on regarde depuis longtemps.
   Entre deux quarts d'heure, chacun est au milieu d'un geste que les deux connaissent : rien ne saute, et deux appareils voient la même chose. */
export const RYTHME = 20, QUART = 15;
const SOUFFLE = QUART * RYTHME;
/** deja : une Map que l'écran garde, pour ne pas refaire une journée ou un quart d'heure déjà calculés. À vider si le village change. */
function garde(deja, cle, faire) { if (!deja.has(cle)) { if (deja.size > 40) deja.delete(deja.keys().next().value); deja.set(cle, faire()); } return deja.get(cle); }
function heureVraie(village, k, deja) {
  const n = Math.floor(k / 96), minute = (k - n * 96) * QUART;
  return { n, minute, base: garde(deja, `j${n}/${village.etape || 0}`, () => journee(village, cle(n))) };
}
const blocA = (J, q, minute) => J.etat.gens[q].agenda.find((b) => b.de <= minute && b.a > minute) || null;
/** Le geste à cheval sur le début du quart k : le même, vu d'avant ou d'après. null : on dort. */
function ancre(village, k, q, deja) {
  const { n, minute, base } = heureVraie(village, k, deja), avant = minute ? base : heureVraie(village, k - 1, deja).base, b = blocA(base, q, minute + QUART / 2), a = blocA(avant, q, (minute || JOUR) - QUART / 2);
  if (a?.action === SOMMEIL || b?.action === SOMMEIL) return null;
  const c = { ...base.c, tour: `a${k}`, horloge: minute }, pris = new Set([a?.action.id, b?.action.id]);
  const choix = HABITANTS[q].actions.filter((x) => POIDS[x.genre] && !x.avec && !x.garde && !x.veillee && !pris.has(x.id) && heures(x.de) <= minute && heures(x.a) >= minute && HABITANTS[q].actions.indexOf(x) % 2 === ((k % 2) + 2) % 2)
    .map((x) => ({ x, lieux: lieuxDe(c, q, x) })).filter(({ x, lieux }) => lieux?.length === 1 && convient(c, q, x, lieux)).sort((x, y) => h(c, y.x.id) ** (1 / POIDS[y.x.genre]) - h(c, x.x.id) ** (1 / POIDS[x.x.genre]))[0];
  const [cycle, fait] = HABITANTS[q].attend, action = choix?.x || { id: `${q}.attend`, genre: "pause", cycles: [cycle], objet: "", fait, dit: [], lieux: ["@chez"], si: [] }, duree = Math.round(action.duree ? action.duree * 0.8 : 20), de = -Math.round(duree * (0.3 + h(c, q, "part") * 0.4));
  return Object.assign(bloc(c, q, action, choix?.lieux || [chezDe(q, village)], duree), { de, a: de + duree });
}
function quart(village, k, deja) {
  const { minute, base } = heureVraie(village, k, deja), c = { ...base.c, tour: k, horloge: minute + QUART / 2 }, etat = { depuis: 0, gens: {} }, tetes = new Map();
  for (const q of base.c.gens) {
    const chez = chezDe(q, village), dort = blocA(base, q, minute + QUART / 2)?.action === SOMMEIL, a = ancre(village, k, q, deja), b = ancre(village, k + 1, q, deja), g = { agenda: [], faits: new Set(), dort };
    if (dort) g.agenda.push(dodo(q, chez, -10, SOUFFLE + 10));
    else {
      g.agenda.push(a || dodo(q, chez, -10, 4 + Math.floor(h(c, q, "debout") * 30)));
      g.agenda.push(b ? Object.assign(b, { de: b.de + SOUFFLE, a: b.a + SOUFFLE }) : dodo(q, chez, SOUFFLE - 4 - Math.floor(h(c, q, "couche") * 30), SOUFFLE + 10));
      for (const x of g.agenda) g.faits.add(x.action.id);
      const x = blocA(base, q, minute + QUART / 2);
      if (x && x.qui === q) tetes.set(q, x);
    }
    etat.gens[q] = g;
  }
  // D'abord ce que dit la journée à cette heure : le repas, le rendez-vous, la ronde. Puis une ou deux rencontres. Puis le reste.
  for (const [q, x] of tetes) if (x.avec.every((p) => !etat.gens[p].dort) && !etat.gens[q].faits.has(x.action.id)) {
    // Une ronde de nuit recommence : trois ou quatre tours en un quart d'heure.
    for (let tour = 0; tour < (x.nuit ? 4 : 1); tour++) caser(c, etat, bloc(c, q, x.action, x.lieux, Math.min(60, x.action.duree)), 0, SOUFFLE, x.nuit);
  }
  let reste = 2;
  for (const a of base.c.gens.flatMap((q) => HABITANTS[q].actions.filter((x) => (x.genre === "rencontre" || x.genre === "renard") && base.c.gens.includes(x.avec))).sort((x, y) => h(c, x.id) - h(c, y.id))) {
    if (!reste || !auTour(c, a.id) || c.horloge < heures(a.de) || c.horloge > heures(a.a) || etat.gens[a.qui].dort || etat.gens[a.avec].dort || etat.gens[a.qui].faits.has(a.id)) continue;
    const lieux = lieuxDe(c, a.qui, a);
    if (lieux && convient(c, a.qui, a, lieux) && caser(c, etat, bloc(c, a.qui, a, lieux), 0, SOUFFLE)) reste--;
  }
  for (const q of base.c.gens) if (!etat.gens[q].dort) remplir(c, etat, q);
  return { ...finir(c, etat), horloge: minute, debutGestes: k * SOUFFLE };
}
/* Une scène pendant la visite : la cloche, une arrivée, une trouvaille. village.scenes : [{ jour, a: la vraie minute, type, ... }], les mêmes types que evenements.
   Les gestes vont déjà vingt fois plus vite que l'heure : la scène n'a pas besoin de faire filer le jour. Elle prend deux quarts d'heure, commence là où chacun se trouve,
   et finit sur le geste que le quart suivant attend. Avant et après, rien ne saute, et la lumière reste celle de la personne qui regarde. */
function fenetresDe(village) {
  const out = [];
  for (const s of [...(village.scenes || [])].sort((x, y) => x.jour.localeCompare(y.jour) || x.a - y.a)) {
    const minute = numero(s.jour) * JOUR + s.a, k = Math.floor(minute / QUART), w = out.at(-1), u = w && (minute - w.k * QUART) * RYTHME;
    // Une scène arrive pendant une autre : elle s'y joint s'il reste du temps, sinon elle attend la suivante.
    if (w && u <= SOUFFLE) w.scenes.push({ ...s, a: u }); else if (w && k < w.k + 2) out.push({ k: w.k + 2, scenes: [{ ...s, a: 1 }] }); else out.push({ k, scenes: [{ ...s, a: Math.max(1, (minute - k * QUART) * RYTHME) }] });
  }
  return out;
}
/** Le village au quart k : ce que les scènes finies y ont changé. */
function villageAu(village, k, fenetres) {
  let v = village, etape = 0;
  for (const w of fenetres) if (w.k + 2 <= k) for (const s of w.scenes) {
    etape++;
    const proche = Math.floor(k / 96) <= Math.floor(w.k / 96) + 1; // ce qui est cassé ou neuf occupe encore le lendemain
    v = { ...v, batiments: { ...v.batiments, ...s.batiments }, ...(s.stade ? { stade: Math.max(s.stade, v.stade || 1) } : {}), ...(s.type === "arrivee" ? { habitants: [...new Set([...(v.habitants || []), s.qui])] } : {}),
      ...(proche && s.type === "attaque" ? { abimes: [...new Set([...(v.abimes || []), ...(s.casse || [])])] } : {}), ...(proche && s.type === "neuf" ? { neufs: [s.lieu] } : {}) };
    if (!proche) etape += 1000;
  }
  return etape ? { ...v, etape } : v;
}
function sceneEnVisite(village, w, fenetres, deja) {
  const v = villageAu(village, w.k, fenetres), apres = villageAu(village, w.k + 2, fenetres), un = quart(v, w.k, deja), deux = quart(v, w.k + 1, deja), decale = new Map(), etat = { depuis: 0, gens: {} }, finales = {};
  const plusTard = (b) => { if (!decale.has(b)) decale.set(b, { ...b, de: b.de + SOUFFLE, a: b.a + SOUFFLE }); return decale.get(b); };
  for (const [q, g] of Object.entries(un.etat.gens)) {
    const agenda = [...g.agenda], [tete, ...suite] = deux.etat.gens[q].agenda;
    if (agenda.at(-1).action === SOMMEIL) agenda[agenda.length - 1] = { ...agenda.at(-1), a: tete.a + SOUFFLE };
    agenda.push(...suite.map(plusTard));
    etat.gens[q] = { agenda, faits: new Set(agenda.map((b) => b.action.id)) };
  }
  for (const q of gensDe(apres)) { const b = ancre(apres, w.k + 2, q, deja), chez = chezDe(q, apres); finales[q] = b ? { ...b, de: b.de + 2 * SOUFFLE, a: b.a + 2 * SOUFFLE } : dodo(q, chez, 2 * SOUFFLE - 5, 2 * SOUFFLE + 10); }
  let J = { ...finir(un.c, etat), horloge: un.horloge, debutGestes: un.debutGestes, finales };
  for (const e of w.scenes) J = e.type === "attaque" ? attaquer(J, e) : changer(J, e);
  return J;
}
/** Le morceau de vie où tombe cette vraie minute : un quart d'heure, ou deux quand il s'y passe une scène. */
export function quartA(village, jour, minute, deja = new Map()) {
  const k = numero(jour) * 96 + Math.floor(minute / QUART), fenetres = fenetresDe(village), w = fenetres.find((x) => k >= x.k && k < x.k + 2);
  return w ? garde(deja, `s${w.k}`, () => sceneEnVisite(village, w, fenetres, deja)) : garde(deja, `q${k}`, () => quart(villageAu(village, k, fenetres), k, deja));
}
/** La minute de gestes, dans ce morceau. */
export const gesteA = (J, jour, minute) => ((numero(jour) * 96 + Math.floor(minute / QUART)) * SOUFFLE - J.debutGestes) + (minute % QUART) * RYTHME;
/** L'image à la vraie minute du jour. */
export const visiteA = (village, jour, minute, deja = new Map()) => { const J = quartA(village, jour, minute, deja); return sceneA(J, gesteA(J, jour, minute)); };
