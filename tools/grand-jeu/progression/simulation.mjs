// LE GRAND JEU, la progression : sept personnes simulées, jour après jour, pendant deux ans. Ni horloge, ni hasard : une graine fixe.
//   node tools/grand-jeu/progression/simulation.mjs            → les tableaux
//   node tools/grand-jeu/progression/simulation.mjs --ecrire   → resultats.md
//   node tools/grand-jeu/progression/simulation.mjs --graines  → sept graines par personne : la valeur du milieu, la plus basse, la plus haute
// La simulation compte des nouveautés. Elle ne mesure pas le plaisir.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as R from "../economie/regles.mjs";
import * as C from "../economie/caravane.mjs";
import { approche } from "../economie/partie.mjs";
import { agir, avancer, choix, complet, empeche, nouvelle } from "./partie.mjs";
import { BATIMENTS, NIVEAUX_TOTAL, niveaux } from "./regles.mjs";
import { momentPret, vivre } from "./habitants.mjs";
import { retenir, surprises } from "./surprises.mjs";
import { change } from "./annee.mjs";

export const GRAINE = 20261228, DEBUT = "2027-01-04", JOURS = 730; // un lundi
export const DATES = [["7 jours", 7], ["30 jours", 30], ["3 mois", 91], ["6 mois", 182], ["1 an", 365], ["2 ans", 730]];
const QUAND = [[], [2], [1, 4], [0, 2, 4], [0, 2, 4, 5], [0, 1, 2, 4, 5], [0, 1, 2, 3, 4, 5]];
/** n : séances de la semaine s. passe : la part des jours sans séance où la personne ouvre le jeu. */
export const PROFILS = [
  { id: "occasionnel", nom: "Occasionnel, 1 séance", n: () => 1, passe: 0.35 },
  { id: "regulier", nom: "Régulier, 3 séances", n: () => 3, passe: 0.8 },
  { id: "tres-actif", nom: "Très actif, 5 ou 6 séances", n: (s) => 5 + (s % 2), passe: 0.9 },
  { id: "irregulier", nom: "Irrégulier, 0 à 4 séances", n: (s, g) => Math.floor(R.tirage(g ^ 0x51f, s) * 5), passe: 0.5 },
  { id: "interruption", nom: "Interruption de 8 semaines", n: (s) => (s >= 20 && s < 28 ? 0 : 3), passe: 0.8, absent: [20, 28] },
  { id: "constructeur", nom: "Constructeur, 3 séances", n: () => 3, passe: 0.8, style: 0, presse: true },
  { id: "personnalisation", nom: "Personnalisation, 3 séances", n: () => 3, passe: 0.8, style: 1 },
];
const HEURES = ["matin", "jour", "soir", "soir", "jour", "nuit"];
/** Ceux qui ne font que s'habiller bâtissent quand même le début, puis de quoi avoir plus de styles. */
const ASSEZ = { tour: 1, remparts: 1, auberge: 1, ecurie: 1, renard: 1, forge: 1, infirmerie: 1, marche: 3 };

/** Ce que la personne choisit de bâtir : le chantier commencé, les remparts si un coup deviendrait trop fort, sinon le moins cher. */
function voulu(s, profil) {
  let c = choix(s);
  if (profil.style === 1) c = c.filter((id) => (s.batiments[id] || 0) < (ASSEZ[id] || 0));
  if (c.includes("remparts") && R.coup(R.travaux(s.batiments)) * 0.5 >= R.VIE[s.batiments.remparts || 0]) return "remparts";
  return c.find((id) => s.progres.poses[id]) || c.sort((a, b) => BATIMENTS[a].prix[s.batiments[a] || 0] - BATIMENTS[b].prix[s.batiments[b] || 0])[0] || null;
}

/**
 * Deux ans d'une personne. Rend { profil, faits, visites, bilan } ; faits : [{ d, quoi, id }] dans l'ordre, d compté depuis 1.
 * quoi : habitant, batiment (premier niveau), niveau (2 ou 3), etape, efface (jamais rencontré), page, voyageur, moment, change, style, surprise (jamais vue).
 */
export function partie(profil, { graine = GRAINE, jours = JOURS, quotidien = true, ouvert = DEBUT } = {}) {
  let s = nouvelle({ ouvert, graine }), memoire = {}, changes = {}, fin = null, moinsDeChoix = Infinity, dons = [];
  const seances = [], pas = [], faits = [], visites = [], vus = new Set(), revues = [], argent = [], repos = { visites: 0, choses: 0 }, attaques = [];
  let gains = 0, reparations = 0, abimees = 0, habille = -7, connus = false;
  for (let i = 0; i < jours; i++) {
    const d = i + 1, jour = R.plus(ouvert, i), sem = Math.floor(i / 7), bouge = QUAND[profil.n(sem, graine)].includes(i % 7), absent = profil.absent && sem >= profil.absent[0] && sem < profil.absent[1];
    pas.push({ jour, pas: absent ? 0 : Math.round(4500 * (0.5 + R.tirage(graine ^ 0x7a5, i))), minutes: bouge ? 45 : 0 });
    if (bouge) seances.push({ jour, minutes: 45, cree: jour });
    if (absent || !(bouge || i === 0 || R.tirage(graine ^ 0xace, i) < profil.passe)) { argent.push({ gains, reparations, solde: s.pieces }); continue; }
    visites.push(d);
    const note = (quoi, id) => { if (!vus.has(`${quoi} ${id}`)) { vus.add(`${quoi} ${id}`); faits.push({ d, quoi, id }); } }, avant = faits.length, bourse = gains;
    const faire = (a) => { const r = agir(s, a, { jour }); s = r.etat; return r.evenements[0]; }, tente = (a) => { try { return faire(a); } catch (e) { if (!["PIECES", "PAUSE"].includes(e.code)) throw e; return null; } };
    const r = avancer(s, seances.filter((x) => R.nombre(x.jour) > R.nombre(jour) - 130), jour, pas.slice(-C.RELECTURE - 7));
    s = r.etat;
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
    if (s.attaque.arrive && s.attaque.arrive <= jour) {
      const qui = approche(s), n = R.POSES[s.batiments.forge || 0], pistes = R.tirage(graine ^ 0x99, i) < 0.75 ? R.indices(s, qui) : R.FAIBLESSES;
      const defenses = pistes.map((z, k) => [R.tirage(graine ^ 0x5, i * 4 + k), z]).sort((a, b) => a[0] - b[0]).map((z) => z[1]).slice(0, n), e = faire({ v: "regarder", defenses });
      attaques.push(d); connus = true; note("efface", qui.id);
      if (e.crans) abimees++;
      if (e.bonne || !e.crans) gains += R.PRIME_DEFENSE;
    }
    if (s.degats) reparations += tente({ v: "reparer", planches: Boolean(s.caravane.planches) })?.prix || 0;
    if (s.quete?.etat === "offerte") faire({ v: "accepter" });
    while (!s.pause && s.expeditions.length < R.PARTIS[s.batiments.ecurie || 0]) faire({ v: "partir" });
    if (niveaux(s.batiments) >= NIVEAUX_TOTAL) for (const id of Object.keys(s.rafistoles)) reparations += tente({ v: "finir", id })?.prix || 0;
    for (;;) {
      if (niveaux(s.batiments) < NIVEAUX_TOTAL - 1) moinsDeChoix = Math.min(moinsDeChoix, choix(s).length);
      const id = voulu(s, profil);
      if (!id || empeche(s, id, jour)) break;
      const e = faire({ v: "batir", id });
      note("etape", `${id} ${e.niveau}.${e.etape}`);
      if (e.fini) note(e.niveau === 1 ? "batiment" : "niveau", `${id} ${e.niveau}`);
    }
    if (fin === null && complet(s)) fin = d;
    // L'avatar : un style par semaine au plus. Le constructeur attend d'avoir tout bâti ; les autres y mettent un dixième de leurs pièces.
    const reste = profil.style === 1 && voulu(s, profil) ? 0 : fin || profil.style === 1 ? s.pieces : profil.style === 0 ? 0 : Math.min(s.pieces, Math.floor(gains * 0.1) - Object.values(s.styles).reduce((t, x) => t + x.prix, 0));
    const style = Object.keys(R.STYLES).filter((x) => !s.styles[x] && R.STYLES[x] <= reste && R.enVente(x, R.lundi(jour), s.batiments.marche || 0)).sort((a, b) => R.STYLES[a] - R.STYLES[b])[0];
    if (style && d - habille >= 7) { faire({ v: "acheter", style }); habille = d; note("style", style); }
    if (quotidien) {
      const c = change({ ouvert, jour, habitants: s.progres.habitants, vus: changes });
      if (c) { changes[c.id] = jour; note("change", c.id); }
      const m = momentPret(s, jour);
      if (m) { s = vivre(s, m, jour); note("moment", m.id); }
      const p = surprises({ graine, ouvert, jour, heure: HEURES[Math.floor(R.tirage(graine ^ 0x4e, i) * 6)], habitants: Object.keys(s.progres.habitants), batiments: s.batiments, moments: Object.entries(s.progres.moments).flatMap(([q, x]) => Array.from({ length: x.vus }, (_, k) => `${q}-${k + 1}`)), connus, bouge, memoire });
      for (const x of p) { if (memoire.vues?.[x.id]) revues.push(R.nombre(jour) - R.nombre(memoire.vues[x.id])); note("surprise", x.id); }
      memoire = retenir(memoire, jour, p);
      if (!p.length) revues.push(0);
      if (!bouge) { repos.visites++; repos.choses += Number(p.length > 0 || faits.length > avant); }
    }
    if (gains > bourse || faits.slice(avant).some((f) => !["surprise", "change"].includes(f.quoi))) dons.push(d);
    argent.push({ gains, reparations, solde: s.pieces });
  }
  return { profil, faits, visites, attaques, abimees, argent, revues, repos, etat: s, fin, moinsDeChoix, dons };
}

/* ---------------------------------------------------------------- mesurer */
export const FORT = ["habitant", "batiment", "niveau", "efface", "moment", "change"]; // sans les étapes, les styles, les pages, les voyageurs ni les surprises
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
    trou: trou(p, de, a), trouFort: trou(p, de, a, FORT), don: vecus(p, de - 1, a) / Math.max(1, p.dons.filter((d) => d >= de && d <= a).length), trouDon: Math.max(...vides(p, p.dons, de, a)), ennuis: ennuis(p, de, a), solde: x.solde, part: x.gains ? x.reparations / x.gains : 0 };
}
const GARDE = new Map();
/** Une partie gardée en mémoire : la même demande ne se rejoue pas. */
export function essai(id, graine = GRAINE) {
  const cle = `${id} ${graine}`;
  if (!GARDE.has(cle)) GARDE.set(cle, partie(PROFILS.find((p) => p.id === id), { graine }));
  return GARDE.get(cle);
}
export const milieu = (L) => [...L].sort((a, b) => a - b)[L.length >> 1];

/** La plus longue attente sans poser une étape, jusqu'au village complet. */
export const attente = (p) => trou(p, 1, p.fin || JOURS, ["etape"]);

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
    ["Pièces en poche", T("solde", fr)], ["Réparations, part des gains depuis le début", T("part", pour)],
  ];
}
export const fins = (parties) => tableau(["Personne", "Village complet", "Plus longue attente sans poser une étape", "Attaques en un an", "Qui abîment", "Choix ouverts, au moins"],
  parties.map((p) => [p.profil.nom, semaine(p.fin), p.profil.style === 1 ? "ne bâtit que le début" : `${attente(p)} jours`, p.attaques.filter((d) => d <= 365).length, `${p.abimees} en deux ans`, p.moinsDeChoix]));
export const rapport = (parties) => `# Le grand jeu, la progression : deux ans, sept personnes

Fichier produit par \`node tools/grand-jeu/progression/simulation.mjs --ecrire\`, graine ${GRAINE}. Ne pas le modifier à la main : un essai compare. Les règles et la lecture sont dans
\`docs/human-design-iii/grand-jeu/progression.md\`.

« Grande nouveauté » : un habitant, un bâtiment, un niveau, un Effacé jamais vu, un moment de vie, une fête ou un changement du village. Les étapes, les styles et les petites surprises n'y sont pas.
« Rien de neuf » compte tout, même une petite surprise jamais vue. Une absence ne compte pas comme un moment sans rien : la personne n'était pas là.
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
