/* F25 — what is said about a find and about the companion. The same sentences as js/app/trouvailles.js on the website. */
import { Sports } from "../../core";
import { Trouvailles, type CarnetEtat, type CompagnonEtat, type CompagnonGeste, type Milieu } from "../../core/trouvailles";
import type { TrainingLog } from "../../core/types";
import { getLocale } from "../../i18n";
import { ditTrouvaille as dit } from "../../i18n/trouvailles";

export const nomDe = (id: string) => dit(`${id}.nom`);
export const pageDe = (e: CarnetEtat, id: Milieu) => e.pages.find((p) => p.id === id) ?? e.pages[0]!;
export const compter = (p: { eues: number; sur: number }) => dit("compte", { n: p.eues, sur: p.sur });
/** Where it goes: « Le chemin : 3 sur 10 ». */
export const rangement = (e: CarnetEtat, id: string) => { const p = pageDe(e, Trouvailles.trouvaille(id)!.page); return `${dit(`milieu.${p.id}`)} : ${compter(p)}`; };
/** « course à pied, marche, vélo »: the person's own sports first. German keeps its capitals. */
export const sportsDe = (milieu: Milieu, logs: TrainingLog[]) => Trouvailles.exemples(milieu, logs).map((s) => (Sports.label(s) || s).replace(/\s*\(.*\)/, "")).map((s) => (getLocale() === "de" ? s : s.charAt(0).toLowerCase() + s.slice(1))).join(", ");
/** How to find this one, one sentence for each way. The page shows the first, its sheet shows them all. */
export function cheminsDe(e: CarnetEtat, id: string, logs: TrainingLog[]) {
  const c = Trouvailles.chemins(e, id);
  if (!c) return [];
  const { condition: k } = c, varier = k ? `${dit(`condition.${k.genre}`, { n: k.sur })}${k.fait ? ` ${dit("dejaFait", { n: k.fait, sur: k.sur })}` : ""}` : "";
  return [varier, c.ici ? dit("ici", { count: c.ici, sports: sportsDe(c.page, logs) }) : "", c.ailleurs ? dit("ailleurs", { count: c.ailleurs.dans, sports: sportsDe(c.ailleurs.milieu, logs) }) : ""].filter(Boolean);
}
const bas = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
export const phraseDe = (c: CompagnonEtat, geste?: CompagnonGeste | null) => (c.age ? dit(`geste.${geste ?? c.geste}`, { qui: dit(`qui.${c.qui}`) }) : dit("compagnon.arrive"));
/** What comes for it: its next age, or the animal one will meet if it is closer. */
export function suiteDe({ age, suivant: s, prochain: p }: CompagnonEtat) {
  if (!age || (!s && !p)) return "";
  return p && (!s || p.reste < s.reste) ? dit("compagnon.rencontre", { count: p.reste, qui: dit(`une.${p.id}`) }) : dit("compagnon.reste", { count: s!.reste, suite: bas(dit(`age.${s!.id}`)) });
}
