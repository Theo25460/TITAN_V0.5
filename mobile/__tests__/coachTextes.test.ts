/* L8: « Mon coach » and « Espace coach » say the same sentence as the website, in the three languages, in short sentences; what only the
   app says is under « coach.app. ». The screens behind the closed flags follow the same words. */
import { join } from "path";
import { CATALOGS } from "../src/i18n/messages";

type Texte = string | { [cle: string]: Texte };
require(join(__dirname, "../../js/textes/fr.js"));
const site = (globalThis as unknown as { TITAN_TEXTES: Record<string, Texte> }).TITAN_TEXTES;
const lire = (chemin: string, base: Texte): unknown => chemin.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], base);
const formes = (v: unknown): string[] => (typeof v === "string" ? [v] : Object.values((v ?? {}) as object));
const mots = (s: string) => (s.replace(/\{\w+\}/g, "x").match(/[\p{L}\p{N}]+(?:[’',.:/][\p{L}\p{N}]+)*/gu) || []).length;
const cles = Object.keys(CATALOGS.fr).filter((k) => k.startsWith("coach."));
/** Of the screens behind a closed flag, in community.ts: the ones the website also says. */
const AUSSI: Record<string, string> = {
  "coachTools.whatChanges": "suivi.change", "coachTools.acceptChange": "suivi.accepter", "coachTools.keepVersion": "suivi.garder",
  "feedback.observation": "retours.observation", "feedback.proposal": "retours.suite", "feedback.acceptAdjustment": "retours.accepter", "feedback.acceptTitle": "retours.accepterTitre",
  "feedback.acceptNew": "retours.accepterNouvelle", "feedback.acceptChange": "retours.accepterChange", "feedback.understood": "retours.compris", "feedback.footer": "retours.piedSportif",
  "programs.title": "programmes.recus", "programs.discuss": "programmes.reponses.discuss", "programs.discussLabel": "programmes.discuter", "programs.send": "programmes.envoyerReponses", "programs.acceptAll": "programmes.toutAccepter", "programs.noSession": "programmes.semaineVide",
  "proposals.linkThis": "seances.cestElle", "proposals.declare": "seances.jaiFaite",
  "cycles.title": "cycles.titre", "cycles.review": "cycles.relire", "cycles.open": "cycles.ouvrir", "cycles.revalidate": "cycles.revalider", "cycles.edit": "cycles.changerPartage", "cycles.footer": "cycles.aideSportif",
  "cycles.whatIShare": "cycles.jePartage", "cycles.whatIShareHint": "cycles.jePartageAide", "cycles.shareMeasure": "cycles.partagerMesure", "cycles.approve": "cycles.approuver", "cycles.decline": "cycles.refuser",
  "cycles.validate": "cycles.valider", "cycles.wordLabel": "cycles.monMot", "cycles.decisions": "cycles.aDecider", "cycles.coachSees": "cycles.ceQuIlVoit", "cycles.myVersion": "cycles.maVersion", "cycles.sessions": "cycles.seances",
  "cycles.retractNote": "cycles.retirerNote", "cycles.retractMeasure": "cycles.retirerMesure", "cycles.retractCheckin": "cycles.retirerPoint", "cycles.retractWord": "cycles.retirerMot",
  "cycles.withdraw": "cycles.retirerAcces", "cycles.withdrawTitle": "cycles.retirerAccesTitre", "cycles.withdrawConfirm": "cycles.retirerAccesOui",
};

test("the French sentence is the website's, word for word", () => {
  const ecarts = cles.filter((k) => !k.startsWith("coach.app.")).flatMap((cle) => {
    const nom = cle.slice("coach.".length), v = nom.startsWith("planning.") ? lire(nom, site) : lire(nom, site.coach!);
    const attendu = formes(v).map((s) => (typeof v === "string" ? s : s.replaceAll("{n}", "{count}")));
    return JSON.stringify(attendu) === JSON.stringify(formes(CATALOGS.fr[cle])) ? [] : [[cle, attendu, CATALOGS.fr[cle]]];
  });
  expect(cles.length).toBeGreaterThan(190);
  expect(ecarts).toEqual([]);
  expect(Object.entries(AUSSI).filter(([ici, la]) => CATALOGS.fr[`community.${ici}`] !== lire(la, site.coach!)).map(([ici, la]) => [ici, CATALOGS.fr[`community.${ici}`], lire(la, site.coach!)])).toEqual([]);
});

test("COA-03: twelve words per sentence at most; no « (s) », « UTC », « sRPE », « check-in » nor dot between two words", () => {
  const longues: string[] = [], vieux: string[] = [];
  for (const langue of ["fr", "en", "de"] as const) for (const [cle, v] of Object.entries(CATALOGS[langue])) {
    if (!/^coach\.|^community\.(coachTools|proposals|programs|cycles|feedback)\./.test(cle)) continue;
    for (const f of formes(v)) {
      for (const phrase of f.split(/(?<=[.?!:])\s+/)) if (mots(phrase) > 12) longues.push(`${langue} ${cle} : ${phrase}`);
      if (/\(s\)|\(n\)|\(en\)|\bUTC\b|sRPE|RPE|check-?in|suivi sportif|\bCap\b| · /i.test(f)) vieux.push(`${langue} ${cle} : ${f}`);
    }
  }
  expect(longues).toEqual([]);
  expect(vieux).toEqual([]);
});
