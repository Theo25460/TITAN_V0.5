/* N2 : la bibliothèque d'exercices, dans la langue de l'application. Elle est dans l'application : elle s'ouvre sans réseau. */
import { Exercices, Structure } from "../core";
import { exercicesDe } from "../core/exercices.generated";
import { exerciseLabel } from "../core/session";
import type { FicheExercice, Genre, Materiel, MonExercice, Muscle } from "../core/structureTypes";
import { getLocale, t } from "../i18n";
import type { MessageKey } from "../i18n/messages";

let langue: string | null = null;
/** Lue à la première demande, puis quand la langue change. */
export function bibliotheque() {
  const l = getLocale();
  if (langue !== l) { Exercices.installer(exercicesDe(l)); langue = l; }
  return Exercices;
}

/** Ce qu'une liste montre : un exercice à soi, une fiche de la bibliothèque ou un nom du journal. `nom` se lit, `garde` reste avec la séance (le
    nom français). Un nom du journal que rien ne connaît n'a ni muscle, ni genre, ni fiche (`ex` vide). */
export type Choix = { ex: string; nom: string; garde: string; muscle: Muscle | ""; materiel: Materiel | ""; genre: Genre | ""; consigne: string; schema: string; mien?: MonExercice };
export const deFiche = (e: FicheExercice): Choix => ({ ex: e.id, nom: e.nom, garde: e.fr || e.nom, muscle: e.muscle, materiel: e.materiel, genre: e.genre, consigne: e.consigne, schema: e.schema });
export const deMien = (e: MonExercice): Choix => ({ ex: `mine:${e.id}`, nom: e.name, garde: e.name, muscle: e.muscle, materiel: e.equipment, genre: e.kind, consigne: e.note, schema: "", mien: e });
const duJournal = (nom: string): Choix => { const f = bibliotheque().parNom(nom); return { ...(f ? deFiche(f) : { ex: "", muscle: "", materiel: "", genre: "", consigne: "", schema: "" }), nom: nomExercice(nom), garde: nom } as Choix; };

/** Les tiens d'abord (ceux que tu as créés, puis ceux de ton journal), ensuite la bibliothèque, du plus proche au plus lointain. Un sport au poids
    du corps montre d'abord ce qui se fait sans charge ; une recherche ouvre tout. `connu` : ce nom existe déjà, il ne se crée pas. */
export function chercherExercices(demande: string, { muscle = "", miens = [], journal = [], corporel = false }: { muscle?: string; miens?: MonExercice[]; journal?: string[]; corporel?: boolean } = {}): { miens: Choix[]; liste: Choix[]; connu: boolean } {
  const { cle } = Structure, dit = cle(demande), vus = new Set<string>();
  const siens = [...miens.map(deMien), ...journal.map(duJournal)].filter((e) => { const k = cle(e.garde); return k && !vus.has(k) && !!vus.add(k); });
  const garde = (e: Choix) => (!muscle || e.muscle === muscle) && [e.nom, e.garde].some((n) => ` ${cle(n)}`.includes(` ${dit}`));
  const liste = bibliotheque().chercher(demande, { muscle }).map(deFiche).filter((e) => !vus.has(cle(e.garde)) && !vus.has(cle(e.nom)) && (!corporel || dit || e.genre !== "weighted"));
  return { miens: siens.filter(garde), liste, connu: !dit || siens.some((e) => cle(e.nom) === dit || cle(e.garde) === dit) || !!bibliotheque().parNom(demande) };
}

/** Le nom d'un exercice dans la langue de la personne ; celui qu'elle a écrit ne se traduit jamais. */
export function nomExercice(nom: string): string {
  const dit = exerciseLabel(nom);
  return dit !== nom || getLocale() === "fr" ? dit : bibliotheque().parNom(nom)?.nom ?? nom;
}
/** « Jambes, Haltères » : ce que travaille un exercice, avec quoi. */
// i18n-dynamic: "modeles.exo.muscles."
// i18n-dynamic: "modeles.exo.materiels."
export const nomMuscle = (m: Muscle) => t(`modeles.exo.muscles.${m}` as MessageKey);
export const nomMateriel = (m: Materiel) => t(`modeles.exo.materiels.${m}` as MessageKey);
export const detailExercice = (c: Choix) => [c.muscle && nomMuscle(c.muscle), c.materiel && nomMateriel(c.materiel)].filter(Boolean).join(", ");
