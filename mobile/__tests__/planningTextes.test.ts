/* L4 : l'Accueil, le Planning, les objectifs et les programmes disent la même phrase que le site, et la disent dans les trois langues. */
import { join } from "path";
import { CATALOGS } from "../src/i18n/messages";

const GROUPES = ["accueil", "objectifs", "planning", "programme", "comparer"] as const;
type Texte = string | { un: string; plusieurs: string } | { [cle: string]: Texte };
const site = () => {
  require(join(__dirname, "../../js/textes/fr.js"));
  return (globalThis as unknown as { TITAN_TEXTES: Record<string, Texte> }).TITAN_TEXTES;
};
const formes = (v: unknown): string[] => (typeof v === "string" ? [v] : Object.values(v as object));
const mots = (s: string) => (s.replace(/\{\w+\}/g, "x").match(/[\p{L}\p{N}]+(?:[’',.:/][\p{L}\p{N}]+)*/gu) || []).length;

test("NAV-17 : la phrase française est celle du site", () => {
  const ecarts: string[] = [], lire = (objet: Texte, chemin: string) => {
    for (const [cle, v] of Object.entries(objet)) {
      const ici = `${chemin}.${cle}`, natif = CATALOGS.fr[ici];
      if (typeof v === "string") { if (natif !== undefined && natif !== v) ecarts.push(ici); }
      else if ("un" in v) {
        const meme = [v.un, v.plusieurs].map((s) => String(s).replaceAll("{n}", "{count}"));
        if (natif !== undefined && JSON.stringify(formes(natif)) !== JSON.stringify(meme)) ecarts.push(ici);
      } else lire(v, ici);
    }
  };
  for (const g of GROUPES) lire(site()[g]!, g);
  expect(ecarts).toEqual([]);
});

test("douze mots par phrase au plus, et un seul mot pour le Planning dans chaque langue", () => {
  const longues: string[] = [], vieux: string[] = [];
  for (const langue of ["fr", "en", "de"] as const) for (const [cle, v] of Object.entries(CATALOGS[langue])) {
    if (!GROUPES.some((g) => cle.startsWith(`${g}.`))) continue;
    for (const f of formes(v)) {
      for (const phrase of f.split(/(?<=[.?!])\s+/)) if (mots(phrase) > 12) longues.push(`${langue} ${cle} : ${phrase}`);
      if (/semaine type|cadence|\bbloc\b|scénario|jalon|repère|créneau|scenario|milestone|typical week|Meilenstein|Szenario/i.test(f)) vieux.push(`${langue} ${cle} : ${f}`);
    }
  }
  expect(longues).toEqual([]);
  expect(vieux).toEqual([]);
});
