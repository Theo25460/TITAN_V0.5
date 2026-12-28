// « Pierre après pierre » (F15) : le serveur simulé de la Cordée commune, un cairn en cours et un journal tenu en main.
import { LINA, MOI, NOE, SACHA, commune } from "./_commune.mjs";

export const jour = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const heure = (n, h = 9) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(h, 0, 0, 0); return (d > new Date() ? new Date(Date.now() - 60000) : d).toISOString(); };
/** Une nage de 1 000 m : minutes, il y a n jours. Écrite comme le serveur la rend. */
export const nage = (i, n, minutes, plus = {}) => { const id = `99999999-0000-4000-8000-${String(i).padStart(12, "0")}`; return { id, client_event_id: id, sport: "swimming", category: "training", val: 1, unit: "km", date: heure(-n), xp: 200, credits: 20,
  details: { val1: 1, val2: minutes, duration: minutes, serverReward: true }, revision: 1, archived_at: null, created_at: heure(-n), syncStatus: "confirmed", ...plus }; };
/** Trois nages avant le choix (le départ), puis celles des quatre semaines. */
export const AVANT = [nage(1, 30, 21), nage(2, 26, 20), nage(3, 22, 20.5)];
export const mienne = (changer = {}) => ({ sport: "swimming", measure: "nage", exercise: null, since: jour(-20), word: null, days: [], shows: [], figure: null, ...changer });
export const personne = (id, name, sport, measure, word, plus = {}) => ({ id, name, me: id === MOI, sport, measure, word, ...plus });
/** Une nageuse et un grimpeur, une personne au refuge : vingt jours faits, sept à venir. */
export const cairn = (changer = {}) => ({
  id: "88888888-8888-4888-8888-888888888888", alone: false, startsOn: jour(-20), endsOn: jour(7), over: false, stones: 38, before: [], mine: mienne(),
  people: [personne(MOI, "Camille", "swimming", "nage", null), personne(LINA, "Lina Moreau", "climbing", "cotation", "amelioree"), personne(NOE, "Noé Petit", "running", "allure", "notee"),
    { id: SACHA, name: "Sacha Roux", me: false, resting: true }], ...changer });

/** La page du cairn, avec ce journal. journal : les séances du compte ; null, celui du profil de démonstration. */
export const ouvrirCairn = (modele = {}, { chemin = "/social?vue=cairn", journal = AVANT, drapeaux = {}, changer = null, ...reste } = {}) => commune(chemin, {
  modele: { cairn: cairn(), ...modele }, drapeaux: { "screens.cairn": true, ...drapeaux }, ...reste,
  changer: (d) => { if (journal) d.history = journal; changer?.(d); },
});
/** Une séance qui vient d'être confirmée arrive dans le journal ouvert. */
export const ajouter = (page, seance) => page.evaluate((s) => { window.state.history.unshift(s); window.dispatchEvent(new CustomEvent("titan:history-updated")); }, seance);
