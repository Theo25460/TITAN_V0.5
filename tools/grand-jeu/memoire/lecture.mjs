// Écrit LETTRES.md : la page à lire. Toutes les lettres, et ce que reçoivent trois personnes fictives.
//   node tools/grand-jeu/memoire/lecture.mjs            → récrit le fichier
//   node tools/grand-jeu/memoire/lecture.mjs --verifier → échoue s'il n'est plus à jour
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { HABITANTS } from "../progression/habitants.mjs";
import { dateDe, remplir } from "./mots.mjs";
import { SITUATIONS } from "./situations.mjs";
import { LETTRE, LETTRES, MOTS } from "./lettres/index.mjs";
import { ORDRE, VOIX } from "./longs.mjs";
import { PROFILS, courrier } from "./simulation.mjs";
import { souvenirs } from "./souvenirs.mjs";
import { bilan } from "./bilan.mjs";

const FICHIER = fileURLToPath(new URL("LETTRES.md", import.meta.url));
/** Des valeurs plausibles, seulement pour lire. Le jeu met les vraies. */
const EXEMPLE = { date: "12 mars", jour: "mardi", Jour: "Mardi", mois: "janvier", km: "10", n: "vingt-quatre", N: "Vingt-quatre", a: "6", b: "8" };
const PAR = {
  debut: { n: "cinq", N: "Cinq" }, "longue-marche": { km: "14,2" }, "longue-course": { km: "12,4" }, "longue-velo": { km: "63,8" }, "longue-nage": { km: "1 600" }, "mois-nage": { a: "800", b: "1 200" }, "mois-velo": { a: "28", b: "41" }, charge: { a: "45", b: "60" },
  "cumul-pied": { n: "500" }, "cumul-velo": { n: "1 000" }, "cumul-nage": { n: "25" }, "cumul-heures": { n: "100" }, "cumul-montee": { n: "5 000" }, "habitude-marche": { km: "8", n: "neuf" }, "habitude-velo": { km: "50", n: "onze" }, "habitude-course": { n: "vingt-trois" }, "seuil-un-an": { n: "dix-neuf" }, allure: { n: "vingt" },
  "premiere-deux-ans": { date: "4 janvier" }, "fois-neige": { n: "cinq", N: "Cinq" }, "fois-cheval": { n: "huit", N: "Huit" }, "fois-multi": { n: "quatre", N: "Quatre" }, "fois-bateau": { n: "neuf", N: "Neuf" }, "fois-rando": { n: "onze", N: "Onze" },
  sports: { n: "sept", N: "Sept" }, ensemble: { n: "neuf", N: "Neuf" }, courtes: { n: "douze", N: "Douze" }, "premiere-six-mois": { date: "4 janvier" }, "premiere-un-an": { date: "4 janvier" },
};
const TON = { drole: "drôle", tendre: "tendre", fier: "fier", inquiet: "inquiet", question: "question", recette: "recette", desaccord: "désaccord", court: "court" };
export const valeurs = (situation) => ({ ...EXEMPLE, ...PAR[situation] });
const cite = (t) => t.split("\n").map((l) => `> ${l}`.trimEnd()).join("\n");
/** Les deux réponses, et ce que l’habitant en dit plus tard. */
const choix = (l) => (l.choix.length ? ["", ...l.choix.map((c) => `- **${c.reponse}** → plus tard : « ${remplir(c.souvenir, {})} »`)] : []);
const petit = (t) => t[0].toLowerCase() + t.slice(1);
const nom = (id) => HABITANTS[id].nom, le = (jour) => `${dateDe(jour)} ${jour.slice(0, 4)}`;
export const LECTEURS = ["une", "trois", "debutant"];

export function page() {
  const l = [], sport = LETTRES.filter((x) => SITUATIONS[x.situation].sport).length, chutes = LETTRES.filter((x) => x.chute).length;
  l.push("# La mémoire du village : à lire", "", `${LETTRES.length} lettres, seize voix, un mot d’arrivée chacune. ${sport} partent du sport de la personne, ${chutes} finissent sur une chute drôle.`, "",
    "Les personnes sont inventées. Les nombres et les dates de la première partie sont des exemples ; ceux des trois personnes sont calculés par les règles.", "",
    "Sommaire : [trois personnes, leurs douze premières lettres](#trois-personnes) · [toutes les lettres](#toutes-les-lettres) · [les bilans d’Isaure](#les-bilans-disaure) · [les souvenirs](#les-souvenirs) · [les phrases longues](#les-souvenirs-longs)");

  const vies = LECTEURS.map((id) => courrier(PROFILS.find((p) => p.id === id)));
  l.push("", "## Trois personnes", "", "Les douze premières lettres de chacune, dans l’ordre où elles arrivent.");
  for (const v of vies) {
    l.push("", `### ${v.profil.nom}`);
    for (const r of v.recues.slice(0, 12)) l.push("", `**${le(r.jour)}, ${nom(r.qui)}** *(${petit(SITUATIONS[r.situation].titre)}, ${TON[LETTRE[r.id].ton]})*`, "", cite(r.texte), ...choix(LETTRE[r.id]));
  }

  l.push("", "## Toutes les lettres");
  for (const qui of Object.keys(HABITANTS)) {
    l.push("", `### ${nom(qui)}`, "", "**Le mot d’arrivée** *(gratuit)*", "", cite(remplir(MOTS[qui], {})));
    for (const x of LETTRES.filter((y) => y.qui === qui)) {
      const plus = [x.apres && `après la lettre de ${nom(LETTRE[x.apres].qui)}`, x.avec.length && `si ${x.avec.map(nom).join(", ")} ${x.avec.length > 1 ? "sont là" : "est là"}`].filter(Boolean);
      l.push("", `**${SITUATIONS[x.situation].titre}** *(${[TON[x.ton], ...plus].join(", ")})*`, "", cite(remplir(x.texte, { ...valeurs(x.situation), ...(x.id === "nine/semelle" ? { n: "quarante-deux" } : {}) })), ...choix(x));
    }
  }

  l.push("", "## Les bilans d’Isaure", "", "La première année de la deuxième personne, puis deux mois où quelqu’un n’est pas venu.");
  const [, trois] = vies, absent = courrier(PROFILS.find((p) => p.id === "pause"));
  const ecrire = (v, mois) => l.push("", `**${mois.slice(5)}/${mois.slice(0, 4)}**`, "", cite(bilan({ village: v.village, seances: v.seances, complet: true, mois }).texte));
  for (let i = 1; i <= 12; i++) ecrire(trois, `2027-${String(i).padStart(2, "0")}`);
  l.push("", "Absence :");
  ecrire(absent, "2027-06"); ecrire(absent, "2027-07");

  l.push("", "## Les souvenirs", "", "La première année de la première personne (une séance par semaine).", "");
  for (const s of souvenirs({ village: vies[0].village, seances: vies[0].seances, complet: true, jour: "2028-01-31" })) l.push(`- ${dateDe(s.jour)} : **${s.titre}.** ${s.phrase}`);

  l.push("", "## Les souvenirs longs", "", "Dits quand on touche un habitant, une fois par semaine au plus.");
  const FAIT = { "six-mois": ["Il y a six mois", { quoi: "ton premier 10 km" }], repris: ["Un mois après un retour", {}], mois: ["Le même mois l’an dernier", { mois: "mars", a: "6 km en courant", b: "8 km" }], habitude: ["Une distance devenue habituelle", { km: "8 km en marchant" }] };
  for (const s of ORDRE) { l.push("", `### ${FAIT[s][0]}`, ""); for (const [qui, v] of Object.entries(VOIX)) { const t = remplir(v[s], FAIT[s][1]); l.push(`- **${nom(qui)}** : ${t[0].toUpperCase()}${t.slice(1)}`); } }
  return `${l.join("\n")}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes("--verifier")) {
    if (readFileSync(FICHIER, "utf8") !== page()) { console.error("LETTRES.md n’est plus à jour : node tools/grand-jeu/memoire/lecture.mjs"); process.exit(1); }
  } else writeFileSync(FICHIER, page());
}
