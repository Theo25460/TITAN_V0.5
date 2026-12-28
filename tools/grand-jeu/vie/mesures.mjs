/* Ce que valent les journées, compté sur une année.
     node tools/grand-jeu/vie/mesures.mjs            le bilan
     node tools/grand-jeu/vie/mesures.mjs --ecrire   le bilan et la liste de toutes les actions, dans actions.md */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { journee, cle, numero, sceneA, quartA } from "./moteur.mjs";
import { HABITANTS, NOMS, GENRES } from "./habitants/index.mjs";
import { CYCLES, CYCLES_RENARD } from "./animations.mjs";
import { LIEUX } from "./lieux.mjs";

export const TOUS = ["odile", "tomaz", "perrine", "ilde", "sacha", "joren", "marthe", "gil", "lison", "anselme"];
const BATIMENTS = { tour: 1, remparts: 1, auberge: 1, forge: 1, ecurie: 1, infirmerie: 1, renard: 1, marche: 1 };
/** Quatre villages, du premier soir au village fini. L'ordre des arrivées suit les places de js/core/hameau.js. */
export const VILLAGES = {
  debut: { graine: 11, stade: 1, habitants: [] },
  petit: { graine: 12, stade: 4, habitants: ["odile", "tomaz", "ilde"], renard: true },
  moyen: { graine: 13, stade: 7, habitants: ["odile", "tomaz", "ilde", "joren", "marthe", "gil", "lison"], renard: true, batiments: { tour: 1, auberge: 1 } },
  complet: { graine: 14, stade: 10, habitants: TOUS, renard: true, batiments: BATIMENTS },
};
/** Qui arrive, dans l'ordre, et l'état du village qu'il lui faut : js/core/hameau.js. */
export const ARRIVEES = [["odile", 2], ["tomaz", 3], ["perrine", 3], ["joren", 3], ["ilde", 4], ["sacha", 4], ["marthe", 5], ["gil", 6], ["lison", 7], ["anselme", 7]];
const ANNEES = new WeakMap(); // une année par village, calculée une fois : le moteur redonne toujours la même
export function annee(village) {
  if (!ANNEES.has(village)) ANNEES.set(village, Array.from({ length: 365 }, (_, i) => journee(village, cle(numero("2027-01-01") + i))));
  return ANNEES.get(village);
}
export const suite = (g) => g.segments.filter((s) => s.type === "action" && !(s.etape > 0)).map((s) => s.action.id);
const moyenne = (l) => l.reduce((a, b) => a + b, 0) / l.length;
const commun = (a, b) => { const A = new Set(a), B = new Set(b), n = [...A].filter((x) => B.has(x)).length; return n / (A.size + B.size - n); };

/** La variété d'une année : par personne et en tout. */
export function variete(jours) {
  const qui = Object.keys(jours[0].gens), par = {};
  for (const q of qui) {
    const suites = jours.map((J) => suite(J.gens[q])), pareils = suites.slice(1).map((s, i) => commun(s, suites[i]));
    par[q] = {
      parJour: moyenne(suites.map((s) => new Set(s).size)), parAn: new Set(suites.flat().filter((id) => id.startsWith(`${q}.`))).size, ressemblance: moyenne(pareils),
      identiques: suites.slice(1).filter((s, i) => s.join() === suites[i].join()).length, rencontres: moyenne(jours.map((J) => J.gens[q].segments.filter((s) => s.action?.genre === "rencontre").length)),
      seul: jours.filter((J) => !J.gens[q].segments.some((s) => s.action?.genre === "rencontre")).length,
    };
  }
  return par;
}
export function attente(jours) {
  let a = 0, t = 0;
  for (const J of jours) for (const g of Object.values(J.gens)) for (const s of g.segments) if (s.type !== "sommeil") { t += s.a - s.de; if (s.type === "attente") a += s.a - s.de; }
  return a / t;
}
/** Le temps passé dehors, donc à l'écran, dans chaque cycle. En part du total, du plus vu au moins vu. */
export function tempsParCycle(jours) {
  const t = {};
  let total = 0;
  for (const J of jours) for (const [q, g] of Object.entries(J.gens)) if (q !== "renard") for (const s of g.segments) if (!s.dedans) for (const c of s.cycles) { const d = (s.a - s.de) / s.cycles.length; t[c] = (t[c] || 0) + d; total += d; }
  return Object.fromEntries(Object.entries(t).sort((a, b) => b[1] - a[1]).map(([c, d]) => [c, d / total]));
}
/** Le nombre d'actions entièrement jouables avec ces cycles, sans aucun remplacement. */
export function jouables(cycles) {
  const la = new Set(cycles), l = Object.values(HABITANTS).filter((h) => h.id !== "renard").flatMap((h) => h.actions);
  return l.filter((a) => a.cycles.every((c) => la.has(c)) && (!a.avec || a.avec === "renard" || a.autre.every((c) => la.has(c)))).length / l.length;
}
/** Une visite : ce qu'on voit en trois minutes, si le village vit vingt fois plus vite que nous. Une heure y passe donc. */
export function visite(J, debut, minutes = 60) {
  let changements = 0, trajets = 0, bulles = 0, signes = 0, dehors = 0, duos = new Set();
  for (const [q, g] of Object.entries(J.gens)) for (const s of g.segments) if (s.a > debut && s.de < debut + minutes) {
    if (s.dedans) continue;
    if (s.de >= debut) changements++;
    if (s.type === "trajet") trajets++;
    if (s.avec && s.action.genre === "rencontre") duos.add(s.action.id);
    if (q !== "renard" && s.de <= debut + minutes / 2 && s.a > debut + minutes / 2) dehors++;
  }
  bulles = J.paroles.filter((p) => p.t >= debut && p.t < debut + minutes).length;
  const vus = new Set();
  for (let t = debut; t < debut + minutes; t += 0.5) for (const g of sceneA(J, t).gens) if (g.croise) vus.add([g.id, g.croise].sort().join());
  signes = vus.size;
  return { changements, trajets, bulles, signes, dehors, duos: duos.size };
}
/** Reconnaît-on quelqu'un à ses seuls gestes et à ses seuls lieux ? On apprend sur la moitié des jours, on devine sur l'autre.
    Au hasard, on aurait raison une fois sur onze. cles : ce qu'on regarde. */
export function reconnaitre(jours, cles = (c, s) => [`c:${c}`, `l:${s.lieu}`, `o:${s.objet || ""}`]) {
  const gestes = (g) => { const m = {}; for (const s of g.segments) if (s.type === "action" || s.type === "attente") for (const c of s.cycles) for (const k of cles(c, s)) m[k] = (m[k] || 0) + (s.a - s.de) / s.cycles.length; return m; };
  const norme = (m) => Math.hypot(...Object.values(m)), pareil = (a, b) => { let t = 0; for (const k in a) t += a[k] * (b[k] || 0); return t; };
  const qui = Object.keys(jours[0].gens).filter((q) => q !== "renard"), appris = Object.fromEntries(qui.map((q) => [q, {}]));
  jours.forEach((J, i) => { if (i % 2) for (const q of qui) for (const [k, v] of Object.entries(gestes(J.gens[q]))) appris[q][k] = (appris[q][k] || 0) + v; });
  for (const q of qui) { const n = norme(appris[q]); for (const k in appris[q]) appris[q][k] /= n; }
  const juste = Object.fromEntries(qui.map((q) => [q, [0, 0]]));
  jours.forEach((J, i) => { if (!(i % 2)) for (const q of qui) { const m = gestes(J.gens[q]), choix = qui.reduce((a, b) => (pareil(m, appris[b]) > pareil(m, appris[a]) ? b : a)); juste[q][0] += choix === q; juste[q][1]++; } });
  return Object.fromEntries(qui.map((q) => [q, juste[q][0] / juste[q][1]]));
}

const p = (x) => `${Math.round(x * 100)} %`, d = (x) => (Math.round(x * 10) / 10).toString().replace(".", ",");
export function bilan() {
  const l = [], toutes = Object.values(HABITANTS).flatMap((h) => h.actions);
  l.push(`${toutes.length} actions, dont ${HABITANTS.renard.actions.length} pour le renard. ${toutes.reduce((t, a) => t + a.dit.length, 0)} répliques. ${Object.keys(CYCLES).length} cycles, et ${Object.keys(CYCLES_RENARD).length} pour le renard.`, "");
  l.push("| Village | Habitants | Actions différentes par jour et par personne | Actions communes d'un jour au suivant | Rencontres par personne et par jour | Jours sans rencontre | Temps d'attente |", "|---|---|---|---|---|---|---|");
  let complet;
  const annees = {};
  for (const [nom, v] of Object.entries(VILLAGES)) {
    const jours = annees[nom] = annee(v), par = variete(jours), gens = Object.entries(par).filter(([q]) => q !== "renard").map(([, x]) => x);
    if (nom === "complet") complet = { jours, par };
    l.push(`| ${nom} (état ${v.stade}) | ${gens.length} | ${d(moyenne(gens.map((x) => x.parJour)))} | ${p(moyenne(gens.map((x) => x.ressemblance)))} | ${d(moyenne(gens.map((x) => x.rencontres)))} | ${gens.reduce((t, x) => t + x.seul, 0)} sur ${gens.length * 365} | ${p(attente(jours))} |`);
  }
  l.push("", "Village complet, une année :", "", "| Qui | Actions écrites | Vues sans événement | Reconnu à ses gestes, ses lieux et ses objets | Reconnu à ses gestes seuls |", "|---|---|---|---|---|");
  const vu = reconnaitre(complet.jours), nu = reconnaitre(complet.jours, (c) => [`c:${c}`]);
  for (const q of Object.keys(complet.par)) l.push(`| ${NOMS[q]} | ${HABITANTS[q].actions.length} | ${complet.par[q].parAn} | ${q === "renard" ? "" : p(vu[q])} | ${q === "renard" ? "" : p(nu[q])} |`);
  l.push("", "| Cycle | Temps à l'écran | Cumul | Actions jouables sans remplacement |", "|---|---|---|---|");
  const temps = tempsParCycle(complet.jours);
  let cumul = 0;
  Object.keys(CYCLES).forEach((c, i, tous) => { cumul += temps[c] || 0; l.push(`| ${i + 1}. ${CYCLES[c].nom} | ${d((temps[c] || 0) * 100)} % | ${p(cumul)} | ${p(jouables(tous.slice(0, i + 1)))} |`); });
  l.push("", "Une visite de trois minutes, village complet, moyenne de 60 jours :", "", "| À partir de | Dehors | Changements d'activité | Trajets | Rencontres | Saluts en chemin | Répliques |", "|---|---|---|---|---|---|---|");
  for (const h of [7, 12, 15, 18, 20, 22, 2]) { const v = complet.jours.filter((_, i) => i % 6 === 0).map((J) => visite(J, h * 60)), m = (k) => d(moyenne(v.map((x) => x[k]))); l.push(`| ${h} h | ${m("dehors")} | ${m("changements")} | ${m("trajets")} | ${m("duos")} | ${m("signes")} | ${m("bulles")} |`); }
  l.push("", "La même visite, si l'heure affichée reste la vraie :", "", "| À partir de | Dehors | Changements d'activité | Trajets | Rencontres | Saluts en chemin | Répliques |", "|---|---|---|---|---|---|---|");
  const memoires = complet.jours.filter((_, i) => i % 24 === 0).map((J) => [J, new Map()]);
  for (const h of [7, 12, 15, 18, 20, 22, 2]) { const v = memoires.map(([J, deja]) => visite(quartA(J.village, J.jour, h * 60 + 5, deja), 100)), m = (k) => d(moyenne(v.map((x) => x[k]))); l.push(`| ${h} h | ${m("dehors")} | ${m("changements")} | ${m("trajets")} | ${m("duos")} | ${m("signes")} | ${m("bulles")} |`); }
  l.push("", "La nuit, de minuit à 5 h 30 :", "", "| Village | Quelqu'un ou le renard dehors | Une fenêtre éclairée |", "|---|---|---|");
  for (const [nom, jours] of Object.entries(annees)) { const x = nuits(jours.filter((_, i) => i % 6 === 0)); l.push(`| ${nom} | ${p(x.dehors)} du temps | ${p(x.fenetre)} du temps |`); }
  return l.join("\n");
}
/** Ce qui vit la nuit : la part du temps où l'on voit quelqu'un marcher ou agir dehors, et celle où une fenêtre est allumée. La chouette n'est pas comptée. */
export function nuits(jours) {
  let dehors = 0, fenetre = 0, n = 0;
  for (const J of jours) for (let t = 0; t < 330; t += 2) { const s = sceneA(J, t); n++; dehors += s.gens.some((g) => !g.dedans && g.type !== "sommeil"); fenetre += s.fenetres.length > 0; }
  return { dehors: dehors / n, fenetre: fenetre / n };
}
const LIEU = { "@chez": "chez soi", "@neuf": "le bâtiment neuf", "@abime": "ce qui est abîmé", "@trouvaille": "la place" };
export function liste() {
  const l = ["# Toutes les actions", "", "Écrit par `node tools/grand-jeu/vie/mesures.mjs --ecrire`. Pour changer un mot, change le fichier de la personne dans `habitants/`, puis relance.", "", "## Le bilan", "", bilan()];
  for (const h of Object.values(HABITANTS)) {
    l.push("", `## ${NOMS[h.id]}`, "", `À la cloche : ${h.fuite.fait}.${h.fuite.dit ? ` « ${h.fuite.dit} »` : ""} À l'abri : ${h.fuite.abri}.${h.fuite.abriDit ? ` « ${h.fuite.abriDit} »` : ""}`, "", "| Genre | Ce qu'on voit | Où | Min | Gestes | Réplique |", "|---|---|---|---|---|---|");
    for (const g of GENRES) for (const a of h.actions.filter((x) => x.genre === g)) {
      const quand = [a.repas, a.tablee && "table commune", a.veillee && "samedi soir", a.seule && "seule", a.garde && "la ronde", a.insomnie && "ne dort pas", ...[].concat(a.saison && [].concat(a.saison).length < 3 ? a.saison : []), ...(a.meteo || [])].filter(Boolean).map((x) => ({ ete: "été" })[x] || x).join(", ");
      l.push(`| ${g === "abime" ? "abîmé" : g === "meteo" ? "météo" : g === "arrivee" ? "arrivée" : g}${quand ? ` (${quand})` : ""} | ${a.fait} | ${a.lieux.map((x) => LIEU[x] || LIEUX[x].nom.toLowerCase()).join(" → ")} | ${a.duree} | ${a.cycles.join(", ")}${a.objet ? ` · ${a.objet}` : ""} | ${a.dit.map((x) => `« ${x} »`).join(" ")} |`);
    }
  }
  return `${l.join("\n")}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes("--ecrire")) writeFileSync(new URL("actions.md", import.meta.url), liste());
  console.log(bilan());
}
