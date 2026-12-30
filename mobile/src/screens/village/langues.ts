/* What the residents and the village say, in the person's language. The rules choose in French (core/web/village-*.js); only the text changes here, never the choice.
   Everything has a translation (tests/village-langues.test.mjs): one that is missing stops the tests, and shows nothing rather than French. */
import { VillageVies, type VillageEcran, type VillageVie } from "../../core/village";
import { getLocale } from "../../i18n";

type Autre = "en" | "de";
type Prise = VillageVie["surprises"][number];
type Paquet = {
  souvenirs: { MOMENT_TEXTE: Record<string, string>; FETES: Record<string, [string, string[]]>; SAISONS: Record<string, string[]>; TEMPS_TEXTE: Record<string, string> };
  registre: { metier: Record<string, string> };
};
type Annee = { FETES: { id: string; ans: string[] }[]; SAISONS: Record<string, string[]> };
type Module = {
  LANGUES: Record<Autre, unknown>; dire(textes: Record<string, string>, de: (nom: string) => string, prise: Prise): string; DE: Record<Autre, (nom: string) => string>;
  M: Record<string, { default: unknown }> & { "progression/annee.mjs": Annee };
};
/** About 350 KB, read the first time English or German needs it. */
let la: Module | undefined;
function langues(): Module {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  if (!la) { require("../../core/village-langues.generated.js"); la = (globalThis as unknown as { TitanVillageLangues: Module }).TitanVillageLangues; }
  return la;
}
const paquet = (l: Autre) => langues().M[`memoire/langues/${l}/index.mjs`]!.default as Paquet;

/** The pack `VillagePhrases.phrase` expects, or null in French. */
export const voix = () => { const l = getLocale(); return l === "fr" ? null : langues().LANGUES[l]; };
export function metierDit(id: string): string { const l = getLocale(); return l === "fr" ? VillageVies.HABITANTS[id]!.metier : paquet(l).registre.metier[id] ?? ""; }

function changement(c: NonNullable<VillageVie["change"]>, l: Autre): VillageVie["change"] {
  const { FETES, SAISONS } = langues().M["progression/annee.mjs"], s = paquet(l).souvenirs, [genre, id] = c.id.split("-") as [string, string];
  const fete = genre === "fete" ? FETES.find((f) => f.id === id) : undefined, rang = fete ? fete.ans.indexOf(c.texte) : genre === "saison" ? SAISONS[id]?.indexOf(c.texte) ?? -1 : -1;
  const texte = fete ? s.FETES[id]?.[1][rang] : genre === "saison" ? s.SAISONS[id]?.[rang] : s.TEMPS_TEXTE[c.id];
  return texte ? { ...c, texte, ...(fete && { nom: s.FETES[id]![0] }) } : null;
}
/** What there is to see today, in the person's language. */
export function vieDite(vie: VillageVie): VillageVie {
  const l = getLocale();
  if (l === "fr") return vie;
  const m = vie.moment, texte = m && paquet(l).souvenirs.MOMENT_TEXTE[m.id], textes = langues().M[`phrases/langues/village/${l}/surprises.mjs`]!.default as Record<string, string>;
  return { change: vie.change && changement(vie.change, l), moment: m && texte ? { ...m, texte } : null, surprises: vie.surprises.filter((p) => textes[p.id]).map((p) => ({ ...p, texte: langues().dire(textes, langues().DE[l], p) })) };
}
/** The same moment, as the list and the game read it. */
export const ecranDit = ({ ecran, vie }: { ecran: VillageEcran; vie: VillageVie }): VillageEcran => { const m = ecran.moment, dit = m && vieDite(vie).moment; return { ...ecran, moment: m && dit ? { ...m, texte: dit.texte } : null }; };
