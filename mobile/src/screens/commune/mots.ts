/* Les mots de la Cordée (N8) : qui, quand, combien. Les mêmes phrases que js/app/commune.js et js/app/sorties.js ; jamais une durée ni une
   distance des autres, seulement des jours. */
import { Format, Sports } from "../../core";
import { Commune, type OuvrageId } from "../../core/commune";
import { ATLAS_IMAGES } from "../../core/atlasImages.generated";
import type { TrainingLog } from "../../core/types";
import type { Cordee, Ouvrage, Proposition, Qui, Sortie } from "../../data/commune";
import { formatDate, getLocale, t } from "../../i18n";
import { capital, firstName, lower } from "../community/words";

export const nomDe = (p: Partial<Qui> | null | undefined) => (p?.me ? t("community.common.you") : p?.name || t("commune.membre"));
export const prenom = (p: Partial<Qui> | null | undefined) => (p?.me ? t("community.common.you") : p?.name ? firstName(p.name) : t("commune.membre"));
/** « Lina, Noé et toi » */
export const enumerer = (l: string[]) => (l.length < 2 ? l[0] ?? "" : t("commune.et", { debut: l.slice(0, -1).join(", "), fin: l[l.length - 1]! }));
export const noms = (gens: Qui[]) => enumerer([...gens.filter((p) => !p.me).map(prenom), ...(gens.some((p) => p.me) ? [t("community.common.you").toLowerCase()] : [])]);

/* ---------- L'ouvrage ---------- */
// i18n-dynamic: "commune.ouvrage." (les trois ouvrages)
export const nomOuvrage = (id: string) => t(`commune.ouvrage.${id}` as "commune.ouvrage.four");
export const sur = (o: Ouvrage) => t("commune.sur", { count: o.stones, but: o.goal });
export const etapeDe = (o: Ouvrage) => (o.finishedAt ? 3 : Math.min(2, Commune.etape(o.stones, o.goal)));
/** L'image d'un ouvrage à une étape ; fini, avec le décor choisi. */
export const image = (id: OuvrageId, etape: number, decor?: string | null) => (decor && ATLAS_IMAGES[`ouvrages/${id}-${etape}-${decor}`]) || ATLAS_IMAGES[`ouvrages/${id}-${etape}`];
export const imageDe = (o: Ouvrage) => image(o.work, etapeDe(o), o.finishedAt ? o.decor : null);
/** Ce que montre la carte d'une Cordée : l'ouvrage en cours, sinon le dernier bâti, sinon la salle à peine commencée. */
export const imageCordee = (c: Cordee, bati: Ouvrage[]) => (c.work ? imageDe(c.work) : bati[0] ? image(bati[0].work, 3, bati[0].decor) : image("salle", 0));
export function rythme(o: Ouvrage): string {
  const jours = Math.round((Date.now() - Date.parse(`${o.startsOn}T00:00:00`)) / 86_400_000), n = Commune.semainesRestantes({ reste: o.goal - o.stones, posees: o.stones, jours });
  return n ? t("commune.rythme", { count: n }) : "";
}
export const jourMois = (iso: string) => { const dit = formatDate(iso.length === 10 ? `${iso}T12:00:00` : iso, { day: "numeric", month: "long" }); return getLocale() === "fr" ? dit.replace(/^1 /, "1er ") : dit; };
export const mois = (iso: string) => formatDate(iso, { month: "long" });

/* ---------- Le jour et l'heure ---------- */
export const cle = (d: Date | number | string) => Format.dateKey(new Date(d));
export const dans = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return cle(d); };
/** « aujourd'hui », « demain », « dimanche », sinon « dimanche 10 janvier ». */
export function jourDit(k: string): string {
  const d = new Date(`${k}T12:00:00`), n = Math.round((d.getTime() - Date.parse(`${cle(Date.now())}T12:00:00`)) / 86_400_000);
  if (n === 0) return t("commune.sorties.aujourdhui");
  if (n === 1) return t("commune.sorties.demain");
  const dit = formatDate(d, n > 1 && n < 7 ? { weekday: "long" } : { weekday: "long", day: "numeric", month: "long" });
  return getLocale() === "fr" ? dit.replace(/ 1 /, " 1er ") : dit;
}
/** « 9 h », « 9 h 30 » ; « 9:00 » ailleurs qu'en français. */
export function heure(iso: string | Date): string {
  const d = new Date(iso), m = d.getMinutes();
  return t("commune.sorties.heure", { h: d.getHours(), m: m || getLocale() !== "fr" ? String(m).padStart(2, "0") : "" }).trim();
}
export const quand = (s: Pick<Sortie, "startsAt">) => capital(`${jourDit(cle(s.startsAt))}, ${heure(s.startsAt)}`);

/* ---------- Les sorties et les séances proposées ---------- */
// i18n-dynamic: "commune.sorties.allure." (les quatre allures)
export const allure = (id: string) => t(`commune.sorties.allure.${id}` as "commune.sorties.allure.libre");
export const km = (m: number | null | undefined) => (m ? Format.distance(m / 1000) : "");
/** La distance que dit le serveur, comptée sur la partie visible du parcours. */
export const environ = (m: number | null | undefined) => (m ? `≈ ${km(m)}` : "");
export const titreSortie = (s: Sortie) => t("commune.sorties.titre", { sport: Sports.label(s.sport), lieu: s.area });
/** « Lina et Noé viennent. » La personne qui propose vient toujours. */
export function venus(s: Sortie): string {
  const gens = [...(s.mine || !s.host ? [] : [prenom(s.host)]), ...(s.people ?? []).map(prenom)], plusieurs = gens.length > 1;
  if (s.me === "going" || s.mine) return gens.length ? t(plusieurs ? "commune.sorties.viennentAvec" : "commune.sorties.vientAvec", { noms: enumerer(gens) }) : t("commune.sorties.personneEncore");
  return gens.length ? t(plusieurs ? "commune.sorties.viennent" : "commune.sorties.vient", { noms: enumerer(gens) }) : "";
}
export const seanceDe = (p: Pick<Proposition, "sport" | "day" | "minutes">) => t("commune.proposer.seance", { sport: lower(Sports.label(p.sport)), jour: jourDit(p.day), duree: Format.duration(p.minutes) });

/* ---------- Mes séances ---------- */
const UUID = /^[0-9a-f-]{36}$/;
/** Mes séances enregistrées sur le compte, entre deux instants : le serveur les vérifie encore. */
export const mesSeances = (logs: TrainingLog[], du: number, au: number, sport: string | null = null) =>
  logs.filter((l) => UUID.test(String(l.id)) && (!l.syncStatus || l.syncStatus === "confirmed") && (!sport || l.sport === sport) && Date.parse(l.date) >= du && Date.parse(l.date) <= au);
/** Cinq sports à portée de main : les miens d'abord, puis ceux qu'on fait dehors à plusieurs. */
export function siens(logs: TrainingLog[], favoris: string[] = [], actif = ""): string[] {
  const n = new Map<string, number>();
  for (const l of logs.slice(0, 80)) if (Sports.conf(l.sport)) n.set(l.sport, (n.get(l.sport) ?? 0) + 1);
  const liste = [...new Set([...[...n].sort((a, b) => b[1] - a[1]).map(([id]) => id), ...favoris, "running", "hiking", "cycling", "trail", "climbing"])].filter((id) => Sports.conf(id)).slice(0, 5);
  return actif && !liste.includes(actif) ? [actif, ...liste.slice(0, 4)] : liste;
}
