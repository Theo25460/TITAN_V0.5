// L'état commercial (tools/content/etat-commercial.json) et les phrases qui en dépendent. Les gabarits publics et les essais lisent ce fichier :
// une valeur ne s'écrit qu'à un endroit. Tant que le vendeur est inconnu, les lignes d'identité restent celles que le propriétaire a gardées.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { LOTS } from "../content/textes-a-venir.mjs";

export const ETAT = JSON.parse(readFileSync(new URL("../content/etat-commercial.json", import.meta.url), "utf8"));
const lue = (cle, etat) => cle.split(".").reduce((o, k) => o?.[k], etat);
// Un essai regarde les pages du jour où tout sera ouvert, dans un dossier à part (tests/textes-a-venir.test.mjs). Jamais pour écrire les vraies.
const essai = (process.env.TITAN_TEXTES_ESSAI || "").split(",").filter(Boolean);
/** Les textes à venir dont la case est ouverte : [langue, page ou null, avant, après]. */
export const textesOuverts = (etat = ETAT, enPlus = essai) => LOTS.filter((l) => lue(l.cle, etat) === true || enPlus.includes(l.cle)).flatMap((l) => l.textes);
/** Une page, avec ce qui est vrai aujourd'hui. Rien d'ouvert : la page est rendue telle quelle. */
export function pageDuJour(page, { lang, route }, textes = textesOuverts()) {
  const siens = textes.filter(([l, r]) => l === lang && (r === null || r === route));
  const dire = (v) => (typeof v === "string" ? siens.reduce((t, [, , avant, apres]) => t.split(avant).join(apres), v) : Array.isArray(v) ? v.map(dire) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, dire(x)])) : v);
  return siens.length ? dire(page) : page;
}
/** En combien d'heures un signalement est lu : écrit une seule fois, dans js/core/accords.js, avec les textes du site et de l'application. */
export const SIGNALEMENT_HEURES = createRequire(import.meta.url)("../../js/core/accords.js").SIGNALEMENT_HEURES;
const complet = (o, champs) => champs.every((c) => typeof o?.[c] === "string" && o[c].trim() !== "");

/** Le vendeur est publiable quand son nom, son adresse, son téléphone et son immatriculation sont connus ; la TVA peut manquer. */
export const vendeurConnu = (etat = ETAT) => complet(etat.vendeur, ["nom", "adresse", "telephone", "immatriculation"]);
export const mediateurConnu = (etat = ETAT) => complet(etat.mediateur, ["nom", "adresse", "site"]);
export const venteOuverte = (etat = ETAT) => Object.values(etat.vente).some(Boolean);

/** Ce qui manque encore alors qu'une vente est ouverte. */
export function manques(etat = ETAT) {
  const la = [];
  if (venteOuverte(etat) && !vendeurConnu(etat)) la.push("vendeur");
  if (venteOuverte(etat) && !mediateurConnu(etat)) la.push("mediateur");
  for (const [cle, h] of Object.entries(etat.hebergeurs)) for (const champ of ["nom", "adresse", "telephone"]) if (!complet(h, [champ])) la.push(`hebergeurs.${cle}.${champ}`);
  return la;
}

/** Mentions légales : l'éditeur. */
export function editeur(etat = ETAT, mail = "") {
  const v = etat.vendeur;
  if (!vendeurConnu(etat)) return `<p>TITAN est un projet indépendant de suivi sportif et de progression, développé par deux amis d’université.</p><p><strong>Équipe éditrice et responsable de publication</strong> : équipe TITAN, représentée par Théo et son cofondateur.<br>Contact : ${mail}</p>
<p><strong>Statut</strong> : projet étudiant en version publique. L’adresse postale, le numéro d’immatriculation et, le cas échéant, les informations TVA seront publiés ici dès qu’une structure juridique portera le service.</p>`;
  return `<p>TITAN est une application indépendante de suivi sportif et de progression.</p><p><strong>Éditeur, vendeur et responsable de publication</strong> : ${v.nom}<br>Adresse : ${v.adresse}<br>Téléphone : ${v.telephone}<br>Immatriculation : ${v.immatriculation}${v.tva ? `<br>TVA : ${v.tva}` : ""}<br>Contact : ${mail}</p>`;
}

/** Conditions, § 4.2 : qui vend. Rien n'est affirmé tant que le vendeur est inconnu. */
export const vendeurCgu = (etat = ETAT) => (vendeurConnu(etat) ? ` Le vendeur est ${etat.vendeur.nom}, ${etat.vendeur.adresse} (<a href="/legal_mentions">mentions légales</a>).` : "");

/** Conditions, dernier article : le médiateur. */
export const mediateurCgu = (etat = ETAT) => (mediateurConnu(etat)
  ? `tu peux aussi saisir gratuitement le médiateur de la consommation dont relève TITAN, ${etat.mediateur.nom}, ${etat.mediateur.adresse}, <a href="${etat.mediateur.site}" rel="noopener">${etat.mediateur.site.replace(/^https?:\/\//, "")}</a>, ou les juridictions compétentes`
  : "tu peux aussi recourir à un médiateur de la consommation ou aux juridictions compétentes");

/** Mentions légales : une ligne d'hébergeur. */
export const hebergeur = (h) => `${[h.nom, h.adresse].join(", ")}${h.telephone ? `, téléphone ${h.telephone}` : ""} — ${h.web}`;
