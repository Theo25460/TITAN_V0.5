/* The words of the village, and what a screen shows of it. Same sentences as js/app/village.js on the website. */
import { VillageVies, type VillageBatiment, type VillageEcran } from "../../core/village";
import type { VueVillage } from "../../data/village";
import { formatDate, getLocale, t } from "../../i18n";
import type { MessageKey } from "../../i18n/messages";

/* i18n-dynamic: "village.nom." — the name of each building (core/web/village-moteur.js, BATIMENTS)
   i18n-dynamic: "village.sert." — what each building is for
   i18n-dynamic: "village.defense." — the four defences
   i18n-dynamic: "village.malus." — what holds for a while */
const calcule = (cle: string, v?: Record<string, string | number>) => t(cle as MessageKey, v as { count: number });
export const nomDe = (id: string) => calcule(`village.nom.${id}`);
export const sert = (id: string) => calcule(`village.sert.${id}`);
export const defense = (id: string) => calcule(`village.defense.${id}`);
export const habitant = (id: string) => VillageVies.HABITANTS[id]!;
/** The residents speak French only for now: in another language the village shows their names, never a sentence nobody translated. */
export const parlent = () => getLocale() === "fr";
/** Inside a sentence, French and English write a name without its capital; German nouns keep theirs. */
export const liste = (ids: string[]) => ids.map((id) => (getLocale() === "de" ? nomDe(id) : nomDe(id).toLocaleLowerCase(getLocale()))).join(", ");
export const jourDit = (j: string) => formatDate(`${j}T12:00:00`, { weekday: "long", day: "numeric", month: "long" });

export function detailBatiment(b: VillageBatiment): string {
  if (!b.vers) return t("village.bati.fini");
  if (b.non === "PIECES") return t("village.bati.manque", { count: b.manque });
  if (b.non === "BOUGER") return t("village.bati.bouger");
  if (b.attend) return b.attend.habitant ? t("village.bati.habitant") : b.attend.batiment ? t("village.bati.apres", { nom: nomDe(b.attend.batiment) }) : t("village.bati.niveaux", { count: b.attend.niveaux ?? 0 });
  return b.sur > 1 && b.etape > 1 ? t("village.bati.etape", { n: b.etape, de: b.sur }) : b.niveau ? t("village.bati.niveau", { n: b.niveau }) : sert(b.id);
}

export type Vers = { action: { v: string; id?: string } } | { feuille: "batir" | "defendre" | "reparer" } | { seance: true };
/** The one thing to do now: its title, a sentence, its button. The game shows the same words. */
export function geste({ geste: g, etapes, attaque }: VillageEcran): { titre: string; phrase: string; bouton: string; vers: Vers } {
  switch (g.genre) {
    case "batir": return { titre: nomDe(g.id!), phrase: g.sur! > 1 ? t("village.bati.etape", { n: g.etape!, de: g.sur! }) : sert(g.id!), bouton: t("village.geste.batirBouton", { count: g.prix! }), vers: { action: { v: "batir", id: g.id! } } };
    case "choisir": return { titre: t("village.geste.choisir"), phrase: t("village.geste.choisirPhrase", { count: etapes }), bouton: t("village.geste.choisirBouton"), vers: { feuille: "batir" } };
    case "defendre": return { titre: t(attaque?.geant ? "village.geste.defendreGeant" : "village.geste.defendre"), phrase: t("village.geste.defendrePhrase"), bouton: t("village.geste.defendreBouton"), vers: { feuille: "defendre" } };
    case "reparer": return { titre: t("village.geste.reparer"), phrase: t("village.geste.reparerPhrase"), bouton: t("village.geste.reparerBouton"), vers: { feuille: "reparer" } };
    case "reprendre": return { titre: t("village.geste.reprendre"), phrase: t("village.geste.reprendrePhrase"), bouton: t("village.geste.reprendreBouton"), vers: { action: { v: "reprendre" } } };
    default: return { titre: g.id ? t("village.geste.manque", { nom: nomDe(g.id) }) : t("village.geste.seance"), phrase: g.id ? t("village.geste.manquePhrase", { count: g.manque ?? 0 }) : t("village.geste.seancePhrase"), bouton: t("village.seance"), vers: { seance: true } };
  }
}
/** What changed since the last visit: three lines at most, said once. */
export function nouvellesDe({ nouvelles: n, vie, ecran: { malus: m } }: VueVillage): string[] {
  return [...n.arrivees.slice(-2).map((id) => t("village.nouvelle.arrivee", { nom: habitant(id).nom })), n.gain ? t("village.nouvelle.gain", { count: n.gain }) : "", n.reparees.length ? t("village.nouvelle.reparees", { choses: liste(n.reparees) }) : "",
    parlent() ? vie.change?.texte ?? "" : "", m && ["arret", "rancune", "pacte"].includes(m.quoi) ? calcule(`village.malus.${m.quoi}`, { nom: m.id && m.quoi === "arret" ? nomDe(m.id) : "", jour: m.fin ? jourDit(m.fin) : "" }) : ""].filter(Boolean).slice(0, 3);
}
