/* Les phrases du jeu en anglais et en allemand. Elles sont écrites et relues par la session des langues (tools/grand-jeu/phrases/langues/village/) ; le
   français est celui du jeu lui-même (tools/grand-jeu/village/jeu/textes.mjs). Ici : la page de chargement, et la clôture, que le jeu ne dessine pas
   abîmée mais que les monstres peuvent casser. tests/village-jeu.test.mjs refuse une phrase du jeu qui manque dans une langue. */
import * as en from "../grand-jeu/phrases/langues/village/en/jeu.mjs";
import * as de from "../grand-jeu/phrases/langues/village/de/jeu.mjs";

/** Ce qu'un piège change quand il n'arrête aucun monstre de plus : des réparations de moins contre le géant, rien sans un autre piège, ou rien du tout. Les autres phrases sont celles du jeu. */
export const PIEGE = {
  fr: { sauve: (n) => (n > 1 ? `${n} réparations de moins` : "1 réparation de moins"), avec: "Utile avec un autre piège", plusieurs: "Un seul ne suffit pas", peu: "Ne suffit pas", forge: (n) => `Avec la forge au niveau ${n}` },
  en: { sauve: (n) => (n > 1 ? `${n} fewer repairs` : "1 less repair"), avec: "Useful with another trap", plusieurs: "One is not enough", peu: "Not enough", forge: (n) => `With the forge at level ${n}` },
  de: { sauve: (n) => (n > 1 ? `${n} Reparaturen weniger` : "1 Reparatur weniger"), avec: "Hilft mit einer weiteren Falle", plusieurs: "Eine allein reicht nicht", peu: "Reicht nicht", forge: (n) => `Mit der Schmiede auf Level ${n}` },
};
export const LANGUES = { en: { ...en, voile: ["The village", "Loading"] }, de: { ...de, voile: ["Das Dorf", "Wird geladen"] } };
/** sera : avant une attaque. abime : après. fini : une fois payée. et : ajoutée à une phrase qui compte des bâtiments. */
export const CLOTURE = {
  fr: { sera: "La clôture sera abîmée.", abime: "La clôture est abîmée", reparer: "Réparer la clôture", fini: "La clôture est réparée.", et: (t) => t.replace(/\.?$/, " et la clôture$&") },
  en: { sera: "The fence will be damaged.", abime: "The fence is damaged", reparer: "Repair the fence", fini: "The fence is repaired.", et: (t) => t.replace(/\.?$/, " and the fence$&") },
  de: { sera: "Der Zaun wird beschädigt.", abime: "Der Zaun ist beschädigt", reparer: "Zaun reparieren", fini: "Der Zaun ist repariert.", et: (t) => t.replace(/( reparieren)?\.?$/, " und den Zaun$&") },
};
/** Les pièces ne suffisent pas pour tout : combien de bâtiments sur combien, et ce qui manque. haie : la clôture est dans le prix. */
export const PARTIE = {
  fr: { bouton: (n, de) => `En réparer ${n} sur ${de}`, haie: "Clôture comprise.", manque: (n) => `Il manque ${n} ${n > 1 ? "pièces" : "pièce"} pour tout réparer.` },
  en: { bouton: (n, de) => `Repair ${n} of ${de}`, haie: "Fence included.", manque: (n) => `You need ${n} more ${n > 1 ? "coins" : "coin"} to repair everything.` },
  de: { bouton: (n, de) => `${n} von ${de} reparieren`, haie: "Mit dem Zaun.", manque: (n) => `Für alles ${n > 1 ? "fehlen" : "fehlt"} ${n} ${n > 1 ? "Münzen" : "Münze"}.` },
};
/** Les monstres n'ont pas pu être lus : rien n'est joué, rien n'est perdu. Le bouton, et la ligne dessous. */
export const SANS = {
  fr: { bouton: "Réessayer", dit: "Le chargement a échoué. La vague t’attend." },
  en: { bouton: "Try again", dit: "Loading failed. The wave is waiting for you." },
  de: { bouton: "Erneut versuchen", dit: "Laden fehlgeschlagen. Die Welle wartet auf dich." },
};
