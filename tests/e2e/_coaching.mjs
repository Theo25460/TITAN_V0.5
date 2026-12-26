// Outils communs aux parcours du coaching (L8) : la feuille ouverte, une réponse choisie dans une liste, l'accessibilité, la largeur.
// Le réseau et les réponses du serveur restent dans chaque parcours.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const ROOT = new URL("../..", import.meta.url).pathname;

/** La feuille ouverte qui contient ce sélecteur. */
export const feuilleAvec = (page, sel) => page.locator("dialog[open]").filter({ has: page.locator(sel) });
/** L'adresse d'un sportif dans l'espace coach. onglet : « programmes » ou « messages ». */
export const chezLeCoach = (sportif = "", onglet = "") => `/coaching?${new URLSearchParams({ vue: "coach", ...(onglet && { onglet }), ...(sportif && { sportif }) })}`;
/** Ouvre la liste d'un champ, touche une réponse, attend que le champ la garde. ou : le formulaire, ou la séance qui répète ce champ. */
export async function choisir(page, ou, nom, valeur) {
  await ou.locator(`[data-champ="${nom}"]`).click();
  await page.locator("dialog[open]").last().locator(`[data-choix="${valeur}"]`).click();
  await ou.locator(`input[name="${nom}"][value="${valeur}"]`).waitFor({ state: "attached" }).catch(() => {});
  assert.equal(await ou.locator(`input[name="${nom}"]`).inputValue(), valeur);
}
/** Aucune feuille ouverte, et l'historique remis : le geste suivant part de la page. */
export const fermees = (page) => page.waitForFunction(() => !document.querySelector("dialog[open], dialog.feuille") && !history.state?.titanCouche);
/** Les fautes d'accessibilité de ce qui est posé à l'écran. Un message peut apparaître pendant la mesure : à mi-fondu, son contraste ne
    veut rien dire. Le temps de la mesure, tout se lit donc à son état final. */
export async function audit(page, selecteur) {
  await page.evaluate(() => { const fixe = new CSSStyleSheet(); fixe.replaceSync("*, *::before, *::after { animation: none !important; transition: none !important; }"); document.adoptedStyleSheets = [...document.adoptedStyleSheets, fixe]; });
  await page.addScriptTag({ content: readFileSync(`${ROOT}node_modules/axe-core/axe.min.js`, "utf8") });
  const fautes = await page.evaluate(async (s) => (await axe.run([...document.querySelectorAll(s)].at(-1), { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] } })).violations.map((x) => `${x.id}: ${x.nodes.map((n) => n.target).join(", ")}`), selecteur);
  await page.evaluate(() => { document.adoptedStyleSheets = document.adoptedStyleSheets.slice(0, -1); });
  assert.deepEqual(fautes, []);
}
/** Rien ne dépasse, ni dans la page ni dans la feuille ouverte. */
export const tient = (page) => page.evaluate(() => [document.documentElement, ...document.querySelectorAll("dialog[open] .feuille-corps")].every((x) => x.scrollWidth <= x.clientWidth + 1));
/** Le texte tel qu'il se lit : les espaces insécables sont des espaces. */
export const lu = async (zone) => (await zone.innerText()).replace(/[\u00a0\u202f]/g, " ");

/* Trente sportifs (F3). Trois absents, loin dans l'alphabet : Omar et Xavier depuis 22 jours, Yanis depuis 13. Les autres ont couru avant-hier.
   Inès a écrit. Karim a refusé la séance de jeudi. Chacun avait trois séances prévues la semaine passée et en a fait deux, les absents
   aucune ; tous, sauf Karim, en ont une à venir. leger : le serveur connaît la lecture légère des dernières séances. */
export const NOMS_TRENTE = ["Alix", "Bruno", "Camille", "Dora", "Elio", "Fanny", "Gaël", "Hugo", "Inès", "Jade", "Karim", "Lina", "Malo", "Nora", "Omar", "Paul", "Quentin", "Rose", "Sami", "Tess", "Ugo", "Vera", "Wael", "Xavier", "Yaël", "Yanis", "Zélie", "Zineb", "Zoé", "Zora"];
const ABSENTS = { Omar: 22, Xavier: 22, Yanis: 13 }, uid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
export function trente(d, now, { leger = true } = {}) {
  const JOUR = 86400000, il = (n, h = 0) => new Date(now.getTime() - n * JOUR - h * 3600000), cle = (x) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(x), cas = d.rpc.titan_coach_portal.cases;
  const recul = (new Date(`${cle(now)}T12:00:00Z`).getUTCDay() + 6) % 7, passe = (n) => cle(il(recul + 7 - n)); // n : 0 pour le lundi de la semaine passée
  const liens = NOMS_TRENTE.map((nom, k) => ({ id: uid(7100 + k), athlete_id: uid(7200 + k), coach_id: d.owner, coach_name: d.profile.username, athlete_name: nom, since_date: cle(il(200)), accepted_at: il(200).toISOString(), revision: 1, sport: null, share_details: false, share_notes: false }));
  cas.snapshot = { capacity: 30, seatsUsed: 30, plan: { plan: "coach_pro", seats: 30, endsAt: il(-24).toISOString() }, invites: [], links: liens };
  cas.sessions.cases = {}; cas.assignments.cases = {};
  liens.forEach((l, k) => {
    const dernier = ABSENTS[l.athlete_name] ?? 2, rows = Array.from({ length: 6 }, (_, i) => ({ id: uid(73000 + k * 100 + i), sport: "running", date: il(dernier + i * 3, 1).toISOString(), val: 8, unit: "km", details: { duration: 50 } }));
    cas.sessions.cases[l.id] = { revision: 1, total: rows.length, rows };
    const t = (i, status, title, planned_date) => ({ id: uid(74000 + k * 10 + i), status, title, sport: "running", planned_date, created_at: il(9).toISOString(), revision: 1, instructions: "Échauffement 15 min" });
    const fait = ABSENTS[l.athlete_name] ? "accepted" : "completed", taches = [t(0, fait, "Footing", passe(0)), t(1, fait, "Côtes", passe(2)), t(2, "accepted", "Sortie longue", passe(5)), l.athlete_name === "Karim" ? t(3, "declined", "Fractionné 10 × 300 m", cle(il(-2))) : t(3, "accepted", "Fractionné 10 × 300 m", cle(il(-2)))];
    cas.assignments.cases[l.id] = { revision: 1, total: taches.length, rows: taches };
  });
  d.rpc.titan_coach_unread_v1 = { [liens[8].id]: 2 };
  if (leger) d.rpc.titan_coach_last_sessions_v1 = Object.fromEntries(liens.map((l) => [l.id, cas.sessions.cases[l.id].rows[0].date]));
  return liens;
}
