// LE GRAND JEU, la progression : neuf personnes simulées, jour après jour, pendant deux ans. Ni horloge, ni hasard : une graine fixe.
//   node tools/grand-jeu/progression/simulation.mjs            → les tableaux
//   node tools/grand-jeu/progression/simulation.mjs --ecrire   → resultats.md
//   node tools/grand-jeu/progression/simulation.mjs --graines  → sept graines par personne : la valeur du milieu, la plus basse, la plus haute
// La simulation compte des nouveautés. Elle ne mesure pas le plaisir.
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import * as R from "../economie/regles.mjs";
import * as C from "../economie/caravane.mjs";
import { agir, avancer, chantierDabord, choix, complet, empeche, nouvelle, prochain, sansPieces } from "./partie.mjs";
import { BATIMENTS, NIVEAUX_TOTAL, PIEGES, PREAVIS, niveaux } from "./regles.mjs";
import { conseil, debord, parade, prevision } from "./vagues.mjs";
import { aVoir, vu } from "./visite.mjs";
const Effort = createRequire(import.meta.url)("../../../js/core/effort.js");

export const GRAINE = 20261228, DEBUT = "2027-01-04", JOURS = 730; // un lundi
export const DATES = [["7 jours", 7], ["30 jours", 30], ["3 mois", 91], ["6 mois", 182], ["1 an", 365], ["2 ans", 730]];
const QUAND = [[], [2], [1, 4], [0, 2, 4], [0, 2, 4, 5], [0, 1, 2, 4, 5], [0, 1, 2, 3, 4, 5]];
/** Le tricheur arrête le village la veille de chaque vague, s'entraîne quand même, et rouvre à son passage suivant. */
export const esquive = ({ quand, s, jour }) => (s.pause ? quand === "debut" && s.pause < jour : quand === "fin" && Boolean(s.attaque.arrive) && s.attaque.arrive > jour && s.attaque.arrive <= R.plus(jour, 1));
/** n : séances de la semaine s. quand : ses jours, toujours les mêmes, à la place de n. arret : appuie-t-elle sur le bouton, au début ou à la fin d'un passage ? passe : la part des jours sans séance où la personne ouvre le jeu. */
export const PROFILS = [
  { id: "occasionnel", nom: "Occasionnel, 1 séance", n: () => 1, passe: 0.35, but: 1 },
  { id: "regulier", nom: "Régulier, 3 séances", n: () => 3, passe: 0.8 },
  { id: "tres-actif", nom: "Très actif, 5 ou 6 séances", n: (s) => 5 + (s % 2), passe: 0.9 },
  { id: "irregulier", nom: "Irrégulier, 0 à 4 séances", n: (s, g) => Math.floor(R.tirage(g ^ 0x51f, s) * 5), passe: 0.5 },
  { id: "interruption", nom: "Interruption de 8 semaines", n: (s) => (s >= 20 && s < 28 ? 0 : 3), passe: 0.8, absent: [20, 28] },
  { id: "constructeur", nom: "Constructeur, 3 séances", n: () => 3, passe: 0.8, style: 0, presse: true },
  { id: "personnalisation", nom: "Personnalisation, 3 séances", n: () => 3, passe: 0.8, style: 1 },
  { id: "blessure", nom: "Blessure de 6 semaines, avec le bouton", n: (s) => (s >= 20 && s < 26 ? 0 : 3), passe: 0.8, arret: ({ quand, i, s }) => (quand === "debut" && (i === 140 ? !s.pause : i === 182 && s.pause)) },
  { id: "tricheur", nom: "Tricheur : l'arrêt avant chaque vague", n: () => 3, passe: 0.8, arret: esquive },
];
const HEURES = ["matin", "jour", "soir", "soir", "jour", "nuit"];
/** Ceux qui ne font que s'habiller bâtissent quand même le début, puis de quoi avoir plus de styles. */
const ASSEZ = { tour: 2, remparts: 2, auberge: 1, ecurie: 1, renard: 1, forge: 1, infirmerie: 1, marche: 3 };

/** Ce que TITAN donne hors du village à partir du lundi des pièces (lot G, v2-44) : la moitié d'un gain de niveau, 25 pièces par semaine tenue, rien pour un succès.
    Une séance de 45 minutes, ressenti 6, sur un compte neuf. but : l'objectif de la semaine, trois séances si la personne ne l'a pas changé. pub : 12 pièces les jours où elle ouvre le
    jeu, après une pub ou sans pub avec TITAN+. */
export const PUB = 12, SEMAINE_TENUE = 25;
export function titan({ but = 3, pub = false } = {}) {
  let xp = 0, niveau = 1, semaine = 0, jours = 0;
  return ({ i, bouge, visite, ferme }) => {
    const sem = Math.floor(i / 7); let n = 0;
    if (sem !== semaine) { semaine = sem; jours = 0; }
    if (bouge) {
      xp += Effort.effort({ unit: "min", val: 45, details: { rpe: 6 } }).xp;
      while (xp >= Effort.levelRequirement(niveau)) { xp -= Effort.levelRequirement(niveau); niveau++; n += Math.floor(Math.max(150, 180 + niveau * 35) / 2); }
      if (!ferme && ++jours === but) n += SEMAINE_TENUE;
    }
    return ferme ? 0 : n + (pub && visite ? PUB : 0); // village à l'arrêt : rien, et rien ne se rattrape
  };
}
/** Ce que la personne choisit de bâtir : le chantier commencé, la tour ou les remparts si une vague ordinaire passerait, sinon le moins cher. */
function voulu(s, profil) {
  let c = choix(s);
  if (profil.style === 1) c = c.filter((id) => (s.batiments[id] || 0) < (ASSEZ[id] || 0));
  if (profil.defend && !s.batiments.forge && c.includes("forge")) return "forge";
  const prix = (id) => BATIMENTS[id].prix[s.batiments[id] || 0], simple = c.find((id) => s.progres.poses[id]) || c.sort((a, b) => prix(a) - prix(b))[0] || null;
  return simple && debord(s, simple) && !s.progres.poses[simple] ? ["tour", "remparts"].filter((id) => c.includes(id)).sort((a, b) => debord(s, a) - debord(s, b) || prix(a) - prix(b))[0] || simple : simple;
}

/**
 * Deux ans d'une personne. Rend entre autres { profil, faits, visites, gestes } ; gestes : [jour depuis 0, geste], null pour une relecture du journal ; faits : [{ d, quoi, id }] dans l'ordre, d compté depuis 1.
 * dehors : ce que TITAN donne hors du village, par jour : dehors({ i, bouge, visite }) → pièces. depart : la bourse du premier jour.
 * quoi : habitant, batiment (premier niveau), niveau (2 ou 3), etape, ombre (la première vague, la première grande ombre), page, voyageur, moment, change, style, surprise (jamais vue).
 */
export function partie(profil, { graine = GRAINE, jours = JOURS, quotidien = true, ouvert = DEBUT, dehors = titan({ but: profil.but }), depart = null } = {}) {
  let s = nouvelle({ ouvert, graine, ...(depart !== null && { pieces: depart }) }), memoire = {}, changes = {}, fin = null, moinsDeChoix = Infinity, dons = [];
  const seances = [], pas = [], faits = [], visites = [], vus = new Set(), revues = [], argent = [], gestes = [], repos = { visites: 0, choses: 0 }, attaques = [];
  let gains = 0, reparations = 0, abimees = 0, habille = -7, pieges = 0; const vagues = [];
  for (let i = 0; i < jours; i++) {
    const d = i + 1, jour = R.plus(ouvert, i), sem = Math.floor(i / 7), bouge = (profil.quand || QUAND[profil.n(sem, graine)]).includes(i % 7), absent = profil.absent && sem >= profil.absent[0] && sem < profil.absent[1];
    pas.push({ jour, pas: absent ? 0 : Math.round(4500 * (0.5 + R.tirage(graine ^ 0x7a5, i))), minutes: bouge ? 45 : 0 });
    if (bouge) seances.push({ jour, minutes: 45, cree: jour });
    const visite = !absent && (bouge || i === 0 || R.tirage(graine ^ 0xace, i) < profil.passe), rouvre = visite && s.pause && profil.arret?.({ quand: "debut", i, s, jour, bouge });
    // Le jour du retour est payé : on rouvre d'abord.
    const don = dehors ? dehors({ i, bouge, visite, ferme: !rouvre && sansPieces(s, jour) }) : 0;
    s = { ...s, pieces: s.pieces + don }; gains += don;
    if (!visite) { argent.push({ gains, reparations, pieges, solde: s.pieces }); continue; }
    visites.push(d);
    const note = (quoi, id) => { if (!vus.has(`${quoi} ${id}`)) { vus.add(`${quoi} ${id}`); faits.push({ d, quoi, id }); } }, avant = faits.length, bourse = gains - don;
    const faire = (a) => { const r = agir(s, a, { jour }); s = r.etat; gestes.push([i, a]); return r.evenements[0]; }, tente = (a) => { try { return faire(a); } catch (e) { if (!["PIECES", "PAUSE", "RESERVE"].includes(e.code)) throw e; return null; } };
    const relire = () => { const x = avancer(s, seances.filter((x) => R.nombre(x.jour) > R.nombre(jour) - 130), jour, pas.slice(-C.RELECTURE - 7)); s = x.etat; gestes.push([i, null]); return x; }, bouton = (quand) => { if (!profil.arret?.({ quand, i, s, jour, bouge })) return false; faire({ v: s.pause ? "reprendre" : "pause" }); return true; };
    const r = relire();
    if (bouton("debut")) r.evenements.push(...relire().evenements);
    for (const e of r.evenements) {
      if (["gain", "quete", "page"].includes(e.type)) gains += e.n;
      if (e.type === "habitant") note("habitant", e.id);
      if (e.type === "page") note("page", s.trouvailles);
      if (e.type === "page rare") note("page", `rare ${s.pages}`);
    }
    for (let o; (o = C.offre(s.caravane, { devine: s.batiments.tour >= 3 })).length;) {
      const e = faire({ v: "choisir", quoi: o[Math.floor(R.tirage(graine ^ 0x3b1, s.caravane.choisies) * o.length)] });
      if (e.quoi === "voyageur") note("voyageur", s.caravane.voyageurs);
    }
    // defend : elle veut que rien ne passe. Elle achète dès l'annonce si elle le peut ; sinon elle ne bâtit pas avant la vague.
    const pare = (m) => profil.defend && m && m.prix <= s.pieces, dite = () => profil.defend && !s.pause && s.attaque.arrive && s.attaque.arrive <= R.plus(jour, PREAVIS);
    if (dite() && s.attaque.arrive > jour) { const m = parade(s); if (pare(m)) for (const piege of m.pieges) pieges += faire({ v: "poser", piege }).prix; }
    if (!s.pause && s.attaque.arrive && s.attaque.arrive <= jour) {
      // Trois fois sur quatre, la personne lit la prévision et pose les pièges conseillés. Les autres fois, elle laisse venir.
      const vue = prevision(s), mieux = parade(s), c = pare(mieux) ? mieux : conseil(s), finis = niveaux(s.batiments);
      if ((profil.defend || R.tirage(graine ^ 0x99, i) < (profil.soin ?? 0.75)) && c.prix <= s.pieces) for (const piege of c.pieges) pieges += faire({ v: "poser", piege }).prix;
      const e = faire({ v: "regarder" });
      attaques.push(d); vagues.push({ d, ...e, prevue: vue, finis, parade: mieux?.prix ?? null }); note("ombre", e.id);
      if (e.crans) abimees++;
      gains += e.n;
    }
    // Elle répare tout de suite, sauf quand le jeu lui propose de poser d'abord une étape. repare : « toujours », même alors ; « jamais ».
    const suivant = voulu(s, profil);
    if (s.degats && profil.repare !== "jamais" && (profil.repare === "toujours" || !(suivant && chantierDabord(s, suivant, jour)))) reparations += tente({ v: "reparer", planches: Boolean(s.caravane.planches) })?.prix || 0;
    if (!s.pause && s.quete?.etat === "offerte") faire({ v: "accepter" });
    while (!s.pause && s.expeditions.length < R.PARTIS[s.batiments.ecurie || 0]) faire({ v: "partir" });
    if (niveaux(s.batiments) >= NIVEAUX_TOTAL) for (const id of Object.keys(s.rafistoles)) reparations += tente({ v: "finir", id })?.prix || 0;
    // L'avatar : un style par semaine au plus. Le constructeur attend d'avoir tout bâti ; les autres y mettent un dixième de leurs pièces, tant qu'il reste de quoi poser la prochaine étape.
    const reste = profil.style === 1 && voulu(s, profil) ? 0 : fin || profil.style === 1 ? s.pieces : profil.style === 0 ? 0 : Math.min(s.pieces, Math.floor(gains * 0.1) - Object.values(s.styles).reduce((t, x) => t + x.prix, 0));
    const style = Object.keys(R.STYLES).filter((x) => !s.styles[x] && R.STYLES[x] <= reste && R.enVente(x, R.lundi(jour), s.batiments.marche || 0)).sort((a, b) => R.STYLES[a] - R.STYLES[b])[0];
    const but = voulu(s, profil), garde = but && !fin ? prochain(s, but).prix : 0;
    if (style && s.pieces - R.STYLES[style] >= garde && d - habille >= 7) { faire({ v: "acheter", style }); habille = d; note("style", style); }
    for (;;) {
      if (niveaux(s.batiments) < NIVEAUX_TOTAL - 1) moinsDeChoix = Math.min(moinsDeChoix, choix(s).length);
      const id = voulu(s, profil);
      if (!id || empeche(s, id, jour) || (dite() && parade(s)?.prix > s.pieces)) break;
      const e = faire({ v: "batir", id });
      note("etape", `${id} ${e.niveau}.${e.etape}`);
      if (e.fini) note(e.niveau === 1 ? "batiment" : "niveau", `${id} ${e.niveau}`);
    }
    if (fin === null && complet(s)) fin = d;
    if (quotidien) {
      const v = { partie: s, memoire, changes }, la = aVoir(v, { jour, heure: HEURES[Math.floor(R.tirage(graine ^ 0x4e, i) * 6)], bouge }), p = la.surprises;
      if (la.change) note("change", la.change.id);
      if (la.moment) note("moment", la.moment.id);
      for (const x of p) { if (memoire.vues?.[x.id]) revues.push(R.nombre(jour) - R.nombre(memoire.vues[x.id])); note("surprise", x.id); }
      ({ partie: s, memoire, changes } = vu(v, jour, la));
      if (!p.length) revues.push(0);
      if (!bouge) { repos.visites++; repos.choses += Number(p.length > 0 || faits.length > avant); }
    }
    if (gains > bourse || faits.slice(avant).some((f) => !["surprise", "change"].includes(f.quoi))) dons.push(d);
    bouton("fin");
    argent.push({ gains, reparations, pieges, solde: s.pieces });
  }
  return { profil, seances, pas, gestes, faits, visites, attaques, vagues, abimees, argent, revues, repos, etat: s, fin, moinsDeChoix, dons };
}

/* ---------------------------------------------------------------- mesurer */
export const FORT = ["habitant", "batiment", "niveau", "ombre", "moment", "change"]; // sans les étapes, les styles, les pages, les voyageurs ni les surprises
/** Les jours vécus entre deux dates : une absence choisie ne compte pas. */
function vecus({ profil, visites }, de, a) {
  if (!profil.absent) return a - de;
  const debut = profil.absent[0] * 7 + 1, retour = visites.find((d) => d > profil.absent[1] * 7) ?? JOURS + 1;
  return a - de - Math.max(0, Math.min(a, retour) - Math.max(de + 1, debut));
}
const vides = (p, jours, de, a) => [...new Set(jours)].filter((d) => d >= de && d <= a).concat(a + 1).map((d, i, L) => vecus(p, i ? L[i - 1] : de - 1, d));
/** Le plus long moment sans rien de neuf, en jours vécus. */
export const trou = (p, de = 1, a = JOURS, quoi = null) => Math.max(...vides(p, p.faits.filter((f) => !quoi || quoi.includes(f.quoi)).map((f) => f.d), de, a));
export const compte = (p, quoi, a, de = 1) => p.faits.filter((f) => f.d >= de && f.d <= a && [].concat(quoi).includes(f.quoi)).length;
/** Les périodes d'ennui : plus de dix jours vécus de suite sans grande nouveauté. */
export const ennuis = (p, de, a) => vides(p, p.faits.filter((f) => FORT.includes(f.quoi)).map((f) => f.d), de, a).filter((n) => n > 10).length;
/** Un point d'arrêt : ce que la personne a, et ce qu'elle a vécu depuis le point d'avant. */
export function point(p, a, de = 1) {
  const neufs = new Set(p.faits.filter((f) => f.d >= de && f.d <= a).map((f) => f.d)).size, x = p.argent[a - 1], passages = p.visites.filter((d) => d >= de && d <= a).length;
  return { habitants: compte(p, "habitant", a), batiments: compte(p, "batiment", a), niveaux: compte(p, ["batiment", "niveau"], a), moments: compte(p, "moment", a), parSemaine: (compte(p, FORT, a, de) * 7) / (a - de + 1), jourNeuf: passages ? neufs / passages : 0,
    trou: trou(p, de, a), trouFort: trou(p, de, a, FORT), don: vecus(p, de - 1, a) / Math.max(1, p.dons.filter((d) => d >= de && d <= a).length), trouDon: Math.max(...vides(p, p.dons, de, a)), ennuis: ennuis(p, de, a), solde: x.solde, part: x.gains ? (x.reparations + x.pieges) / x.gains : 0, partPieges: x.gains ? x.pieges / x.gains : 0 };
}
const GARDE = new Map();
/** Une partie gardée en mémoire : la même demande ne se rejoue pas. */
export function essai(id, graine = GRAINE) {
  const cle = `${id} ${graine}`;
  if (!GARDE.has(cle)) GARDE.set(cle, partie(PROFILS.find((p) => p.id === id), { graine }));
  return GARDE.get(cle);
}
export const milieu = (L) => [...L].sort((a, b) => a - b)[L.length >> 1];

/** La plus longue attente entre deux étapes, réparations à finir comprises, jusqu'au village complet. */
export const attente = (p) => Math.max(...vides(p, p.gestes.filter(([, a]) => ["batir", "finir"].includes(a?.v)).map(([i]) => i + 1), 1, p.fin ? p.fin - 1 : p.argent.length));

/* ---------------------------------------------------------------- les tableaux */
const fr = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, " "), virgule = (n) => n.toFixed(1).replace(".", ","), pour = (n) => `${Math.round(n * 100)} %`;
const tableau = (tetes, L) => [`| ${tetes.join(" | ")} |`, `|${tetes.map(() => "---").join("|")}|`, ...L.map((l) => `| ${l.join(" | ")} |`)].join("\n");
export const semaine = (d) => (d ? `semaine ${Math.ceil(d / 7)}` : "pas en deux ans");
export function resume(parties) {
  const T = (cle, f) => tableau(["", ...DATES.map((x) => x[0])], parties.map((p) => [p.profil.nom, ...DATES.map(([, a], i) => f(point(p, a, i ? DATES[i - 1][1] + 1 : 1)[cle]))]));
  return [
    ["Habitants arrivés, sur 16", T("habitants", fr)], [`Bâtiments debout, sur 11, sans compter le puits`, T("batiments", fr)], [`Niveaux finis, sur ${NIVEAUX_TOTAL}`, T("niveaux", fr)], ["Moments de vie vécus, sur 96", T("moments", fr)],
    ["Grandes nouveautés par semaine, depuis la date d'avant", T("parSemaine", virgule)], ["Part des passages avec quelque chose de jamais vu", T("jourNeuf", pour)],
    ["Le plus long moment sans rien de neuf, en jours", T("trou", fr)], ["Le plus long moment sans grande nouveauté, en jours", T("trouFort", fr)], ["Périodes d'ennui : plus de dix jours sans grande nouveauté", T("ennuis", fr)],
    ["Jours entre deux récompenses, en moyenne : pièces, étape, arrivée, style, moment de vie", T("don", virgule)], ["Le plus long délai entre deux récompenses, en jours", T("trouDon", fr)],
    ["Pièces en poche", T("solde", fr)], ["Pièges et réparations, part des gains depuis le début", T("part", pour)],
  ];
}
export const fins = (parties) => tableau(["Personne", "Village complet", "Plus longue attente sans poser une étape", "Vagues en un an", "Qui abîment", "Choix ouverts, au moins"],
  parties.map((p) => [p.profil.nom, semaine(p.fin), p.profil.style === 1 ? "ne bâtit que le début" : `${attente(p)} jours`, p.attaques.filter((d) => d <= 365).length, `${p.abimees} en deux ans`, p.moinsDeChoix]));
export const rapport = (parties) => `# Le grand jeu, la progression : deux ans, neuf personnes

Fichier produit par \`node tools/grand-jeu/progression/simulation.mjs --ecrire\`, graine ${GRAINE}. Ne pas le modifier à la main : un essai compare. Les règles et la lecture sont dans
\`docs/human-design-iii/grand-jeu/progression.md\`.

« Grande nouveauté » : un habitant, un bâtiment, un niveau, la première vague de monstres, le premier grand monstre, un moment de vie, une fête ou un changement du village. Les étapes, les styles et les petites surprises n'y sont pas.
« Rien de neuf » compte tout, même une petite surprise jamais vue. Une absence ne compte pas comme un moment sans rien : la personne n'était pas là.
Les gains comptent ceux que TITAN donne hors du village (niveaux, semaine tenue), sans la pub.
Cette simulation compte des nouveautés. **Elle ne mesure pas le plaisir.**

## L'arrivée

${fins(parties)}

${resume(parties).map(([t, x]) => `## ${t}\n\n${x}`).join("\n\n")}

## Le régulier, jour par jour : ce qui arrive de grand

${tableau(["Jour", "Quoi"], Object.entries(parties.find((p) => p.profil.id === "regulier").faits.filter((f) => ["habitant", "batiment", "niveau"].includes(f.quoi)).reduce((o, f) => ({ ...o, [f.d]: [...(o[f.d] || []), f.quoi === "habitant" ? `arrivée : ${f.id}` : f.id] }), {})).map(([d, x]) => [d, x.join(", ")]))}
`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes("--graines")) {
    for (const p of PROFILS) {
      const L = Array.from({ length: 7 }, (_, i) => essai(p.id, GRAINE + i * 101)), entre = (f) => { const x = L.map(f); return `${milieu(x)} [${Math.min(...x)} à ${Math.max(...x)}]`; };
      console.log(p.id.padEnd(17), "fin", entre((x) => Math.ceil((x.fin || 7770) / 7)), "part an", entre((x) => +(100 * point(x, 365).part).toFixed(1)), "trou an 1", entre((x) => trou(x, 1, 365)), "an 2", entre((x) => trou(x, 366, 730)), "fort an 1", entre((x) => trou(x, 1, 365, FORT)), "an 2", entre((x) => trou(x, 366, 730, FORT)), "bâtir", entre(attente), "revue", entre((x) => Math.min(...x.revues)), "surprises", entre((x) => compte(x, "surprise", 730)), "choix", entre((x) => x.moinsDeChoix), "att", entre((x) => x.attaques.filter((d) => d <= 365).length), "moments", entre((x) => compte(x, "moment", 730)), "styles", entre((x) => compte(x, "style", 730)), "dernier style", entre((x) => x.faits.findLast((f) => f.quoi === "style")?.d));
    }
  } else {
    const parties = PROFILS.map((p) => essai(p.id));
    if (process.argv.includes("--ecrire")) writeFileSync(new URL("./resultats.md", import.meta.url), rapport(parties));
    console.log(fins(parties), "\n"); for (const [t, x] of resume(parties)) console.log(t, "\n" + x, "\n");
  }
}
