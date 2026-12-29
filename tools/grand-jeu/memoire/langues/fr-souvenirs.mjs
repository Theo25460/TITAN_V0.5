/* Les souvenirs en français : les textes de ../textes-souvenirs.mjs et du village, et ce qui les accorde. À part : l'arbre à souvenirs n'a besoin que d'eux. Pur. */
import { FETES, SAISONS, TEMPS_QUI_PASSE } from "../../progression/annee.mjs";
import { MOMENTS } from "../../progression/habitants.mjs";
import { moisDe, nomDuJour } from "../mots.mjs";
import * as S from "../textes-souvenirs.mjs";

const parId = (l, f) => Object.fromEntries(l.map((x) => [x.id, f(x)]));
const petite = (t) => t.replace(/^(Un|Une|Le|La|Les|L’|Il|On|Des|De|Quelqu’un|Quelques|Tout|Chacun|Cette) ?/, (x) => x.toLowerCase());
export const souvenirs = {
  ...S,
  CAP: { pied: "à pied", velo: "à vélo" },
  SAISONS, FETES: parId(FETES, (f) => [f.nom, f.ans]), TEMPS_TEXTE: parId(TEMPS_QUI_PASSE, (t) => t.texte), MOMENT_TEXTE: parId(MOMENTS, (m) => m.texte),
  memeJour: (texte) => `Le même jour, ${texte}`,
  /** Ce que faisait le village ce jour-là, quand le titre est pris par le sport. avecTitre : la phrase seule ne dirait pas de quoi elle parle. */
  suite: (titre, phrase, avecTitre) => `Le même jour, ${avecTitre ? `${petite(titre)}. ${phrase}` : petite(phrase)}`,
  jourDe: (jour) => `Un ${nomDuJour(jour)} de ${moisDe(jour)}`.replace(/de (?=[ao])/, "d’"),
};
