/* The words of the village, and what a screen shows of it. Same sentences as js/app/village.js on the website. */
import { VillageListe, VillageMoteur, VillageVies, type VillageBatiment, type VillageCourrierRecu, type VillageEcran, type VillageEtatJeu, type VillageEvent, type VillageVague } from "../../core/village";
import type { VueVillage } from "../../data/village";
import { formatDate, getLocale, t } from "../../i18n";
import type { MessageKey } from "../../i18n/messages";
import { jourMois } from "../../lib/prevoir";
import { metierDit, vieDite } from "./langues";

/* i18n-dynamic: "village.nom." — the name of each building (core/web/village-moteur.js, BATIMENTS)
   i18n-dynamic: "village.le." — the same, inside « Construire la tour »
   i18n-dynamic: "village.effet." — what a level brings (core/web/village-liste.js, effet)
   i18n-dynamic: "village.geste." — « Construire » for the first step, « Continuer » after
   i18n-dynamic: "village.sert." — what each building is for
   i18n-dynamic: "village.nombre." — a number of traps, in letters
   i18n-dynamic: "village.piege." — the three traps
   i18n-dynamic: "village.vague." — what the wave will do (core/web/village-liste.js, presage)
   i18n-dynamic: "village.repos." — what is said when the village is back (core/web/village-liste.js, retour)
   i18n-dynamic: "village.bati.phase." — foundations, walls, roof (core/web/village-liste.js, phase)
   i18n-dynamic: "village.malus." — what holds for a while */
const calcule = (cle: string, v?: Record<string, string | number>) => t(cle as MessageKey, v as { count: number });
export const nomDe = (id: string) => calcule(`village.nom.${id}`);
export const sert = (id: string) => calcule(`village.sert.${id}`);
export const piege = (id: string) => calcule(`village.piege.${id}`);
/** Ce qu'un piège change : des réparations de moins, des monstres arrêtés, ou rien à lui seul. */
export const effetPiege = ({ effet }: NonNullable<VillageEcran["attaque"]>["offres"][number]) => calcule(`village.vague.${effet.cle}`, { count: effet.n });
export const effet = (id: string, niveau: number) => calcule(`village.${VillageListe.effet(id, niveau)}`);
export const construire = (id: string, verbe: string, prix: number) => calcule(`village.${verbe}`, { le: calcule(`village.le.${id}`), count: prix });
export const metier = (id: string) => { const m = metierDit(id); return m.charAt(0).toLocaleUpperCase(getLocale()) + m.slice(1); };
/** Within the week to come, the name of the day is enough. */
export const jourProche = (j: string, depuis: string) => (VillageMoteur.nombre(j) - VillageMoteur.nombre(depuis) < 7 ? (getLocale() === "fr" ? "" : getLocale() === "de" ? "am " : "on ") + formatDate(`${j}T12:00:00`, { weekday: "long" }) : jourDit(j));
/** « le 3 janvier », « on January 3 », « am 3. Januar »: the return of the coins is said by its date. */
export const leJour = (j: string) => ({ fr: "le ", en: "on ", de: "am " })[getLocale()] + jourMois(j);
export const habitant = (id: string) => VillageVies.HABITANTS[id]!;
/** What the wave will do, in one sentence; and what is said when the village is back. */
/** What the wave did, once it is gone: the things by their names up to three, then their number. */
export const apresVague = (e: VillageEvent, s: VillageEtatJeu) => { const p = VillageListe.apres(e, s); return calcule(`village.${p.cle}`, p.choses ? { choses: liste(p.choses) } : p.n ? { count: p.n } : undefined); };
export const presage = (a: VillageVague) => { const p = VillageListe.presage(a); return calcule(`village.${p.cle}`, p.n ? { count: p.n } : undefined); };
export const retour = (e: VillageEvent, jour: string) => VillageListe.retour(e, jour).map((p) => calcule(`village.${p.cle}`, p.jour ? { jour: p.cle === "repos.pieces" ? leJour(p.jour) : jourProche(p.jour, jour) } : undefined)).join(" ");
/** Inside a sentence, French and English write a name without its capital; German nouns keep theirs. */
export const dedans = (nom: string) => (getLocale() === "de" ? nom : nom.toLocaleLowerCase(getLocale()));
export const liste = (ids: string[]) => ids.map((id) => dedans(nomDe(id))).join(", ");
/** « deux fois des clochettes, des braises ». */
const enLettres = (n: number) => (n > 1 ? calcule(`village.nombre.${n}`) : "");
/** Un piège à clochettes et deux pièges à braises. */
const pieges = (ids: string[]) => { const mots = [...new Set(ids)].map((id) => { const n = ids.filter((x) => x === id).length; return calcule(`village.vague.${id}`, { count: n, nb: enLettres(n) }); }), fin = mots.pop()!; return mots.length ? t("village.vague.et", { debut: mots.join(", "), fin }) : fin; };
/** What to buy, its price, and what will still be damaged: the same sentence and the same button in the game, here and on the site. */
export function parade({ parade: x, pieges: la }: VillageVague) {
  if (!x) return null;
  const mots = { pieges: pieges(x.pieges), count: x.prix, reste: x.casses ? t("village.vague.reste", { count: x.casses, nb: enLettres(x.casses) }) : "" };
  return { dit: calcule(`village.vague.${x.casses ? "sauver" : "parer"}${la.length ? "Encore" : ""}`, mots), bouton: t("village.vague.acheter", { count: x.pieges.length, nb: enLettres(x.pieges.length) }), manque: x.manque ? t("village.bati.manque", { count: x.manque }) : "" };
}
/** « 14 mars », « 14 mars 2027 » when it is another year. */
export const dateDe = (j: string, depuis: string) => jourMois(j) + (j.slice(0, 4) === depuis.slice(0, 4) ? "" : `${getLocale() === "en" ? ", " : " "}${j.slice(0, 4)}`);
/** « Une lettre de Marthe »: who writes, never what about. An announcement has its own title. */
export function titreCourrier(c: VillageCourrierRecu): string {
  if (c.titre) return c.titre;
  const nom = { nom: habitant(c.qui!).nom };
  return c.genre === "mot" ? t("village.courrier.mot", nom) : c.genre === "lettre" ? t("village.courrier.lettre", nom) : t("village.courrier.bilan", nom);
}
export const jourDit = (j: string) => formatDate(`${j}T12:00:00`, { weekday: "long", day: "numeric", month: "long" });

/** « Les murs, étape 3 sur 8 ». */
const etape = (b: { phase?: number; etape?: number; sur?: number }) => t("village.bati.etape", { phase: calcule(`village.bati.phase.${b.phase}`), n: b.etape!, de: b.sur! });
export function detailBatiment(b: VillageBatiment): string {
  if (!b.vers) return t("village.bati.fini");
  if (b.non === "PIECES") return t("village.bati.manque", { count: b.manque });
  if (b.non === "BOUGER") return t("village.bati.bouger");
  if (b.attend) return b.attend.habitant ? t("village.bati.habitant") : b.attend.batiment ? t("village.bati.apres", { nom: nomDe(b.attend.batiment) }) : t("village.bati.niveaux", { count: b.attend.niveaux ?? 0 });
  return b.sur > 1 && b.etape > 1 ? etape(b) : b.niveau ? t("village.bati.niveau", { n: b.niveau }) : sert(b.id);
}

/** What the sheet of a building says, on the screen as in the game. bouton: the only one that spends, or null. temps: « Environ deux semaines à ton rythme », or nothing. */
export function ficheDe(b: VillageBatiment, temps: (id: string) => string) {
  const petit = VillageMoteur.BATIMENTS[b.id]!.prix.length === 1;
  return {
    titre: nomDe(b.id), dit: effet(b.id, b.vers ?? b.niveau), prix: b.vers && !b.attend ? b.prix : 0,
    // Built or not comes first; a building that stands says which level the sentence above is about.
    ou: (b.vers ? [b.niveau ? t("village.bati.debout", { n: b.niveau, vers: b.vers }) : t("village.bati.aConstruire"), b.sur > 1 ? etape(b) : ""] : [petit ? "" : t("village.bati.niveau", { n: b.niveau }), t("village.bati.fini")]).filter(Boolean).join(". "),
    bouton: b.non === null ? construire(b.id, VillageListe.verbe(b), b.prix) : null, manque: b.non === null || !b.vers ? "" : b.attend || ["PIECES", "BOUGER"].includes(b.non) ? detailBatiment(b) : t(b.non === "ABIME" ? "village.bati.apresReparer" : "village.bati.vague"),
    alerte: b.fragile ? t("village.bati.fragile") : "", temps: b.vers && !b.attend ? temps(b.id) : "",
  };
}
/** The words of the game: the button of the moment, the sheet of each building, and what changed, said once per visit. */
export function motsDuJeu(x: VillageEcran, nouvelles: string[], soin: boolean, temps: (id: string) => string) {
  const g = geste(x, soin), { titre, bouton } = g, phrase = soin && x.geste.genre === "reprendre" ? titre : g.phrase,
    // The game shows the sentence alone.
    par = <T>(f: (b: VillageBatiment) => T) => Object.fromEntries(x.batiments.map((b) => [b.id, f(b)]));
  return { titre, phrase, bouton, nouvelles, parade: x.attaque ? parade(x.attaque) : null, thais: t("village.vague.thais"), noms: par((b) => nomDe(b.id)), fiches: par((b) => ficheDe(b, temps)), faits: par((b) => t("village.bati.leve", { nom: nomDe(b.id), n: Math.max(1, b.niveau) })) };
}
export const leur = (id: string) => t("village.bati.leur", { le: calcule(`village.le.${id}`) });

export type Vers = { action: { v: string; id?: string } } | { feuille: "batir" } | { seance: true };
/** The one thing to do now: its title, a sentence, its button. The game shows the same words. */
export function geste({ geste: g, etapes, attaque }: VillageEcran, soin = false): { titre: string; phrase: string; bouton: string; vers: Vers } {
  switch (g.genre) {
    case "batir": return { titre: nomDe(g.id!), phrase: g.sur! > 1 ? etape(g) : sert(g.id!), bouton: construire(g.id!, g.verbe!, g.prix!), vers: { action: { v: "batir", id: g.id! } } };
    case "choisir": return { titre: t("village.geste.choisir"), phrase: t("village.geste.choisirPhrase", { count: etapes }), bouton: t("village.geste.choisirBouton"), vers: { feuille: "batir" } };
    case "defendre": return { titre: t(attaque?.grande ? "village.geste.defendreGrande" : "village.geste.defendre"), phrase: t("village.geste.defendrePhrase"), bouton: t("village.geste.defendreBouton"), vers: { action: { v: "regarder" } } };
    // Lot K: this rest comes from a convalescence. The same button ends both.
    case "reprendre": if (soin) return { titre: t("convalescence.ligne"), phrase: t("village.geste.reprendrePhrase"), bouton: t("convalescence.reprendre"), vers: { action: { v: "reprendre" } } };
      return { titre: t("village.geste.reprendre"), phrase: t("village.geste.reprendrePhrase"), bouton: t("village.geste.reprendreBouton"), vers: { action: { v: "reprendre" } } };
    default: return { titre: g.id ? t("village.geste.manque", { nom: nomDe(g.id) }) : t("village.geste.seance"), phrase: g.id ? t("village.geste.manquePhrase", { count: g.manque ?? 0 }) : t("village.geste.seancePhrase"), bouton: t("village.seance"), vers: { seance: true } };
  }
}
/** What changed since the last visit: three lines at most, said once. */
export function nouvellesDe({ jour, nouvelles: n, vie: vue, ecran: { malus: m, sansPieces } }: VueVillage): string[] {
  const vie = vieDite(vue);
  return [sansPieces ? t("village.repos.pieces", { jour: leJour(sansPieces) }) : "", ...n.arrivees.slice(-2).map((id) => t("village.nouvelle.arrivee", { nom: habitant(id).nom })), n.gain ? t("village.nouvelle.gain", { count: n.gain }) : "", n.reparees.length ? t("village.nouvelle.reparees", { choses: liste(n.reparees) }) : "",
    vie.change ? t("village.nouvelle.vie", { nom: vie.change.nom ?? t("village.nouvelle.auVillage"), texte: vie.change.texte }) : "", m?.quoi === "pacte" ? t("village.malus.pacte", { jour: m.fin ? jourDit(m.fin) : "" }) : ""].filter(Boolean).slice(0, 3);
}
