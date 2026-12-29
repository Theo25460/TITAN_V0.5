// Ce que répond un habitant quand on le touche. Les phrases et la règle qui choisit sont dans ../../phrases (claude/grand-jeu-phrases) : ici, on leur donne l'habitant et la dernière séance.
import { phrase, MEMOIRE } from "../../phrases/choisir.mjs"; import { options } from "./moteur.mjs";
const CLE = "titan-village-dites", garde = { lire() { try { return options.pas ? [] : JSON.parse(localStorage.getItem(CLE)) || []; } catch { return []; } }, ecrire(L) { try { if (!options.pas) localStorage.setItem(CLE, JSON.stringify(L)); } catch { /* sans mémoire, une phrase peut revenir */ } } };
export class Paroles {
  // journal : { L : les séances, la plus récente d'abord, jour : « AAAA-MM-JJ » }
  constructor(journal) { this.journal = journal; this.dites = garde.lire(); }
  // une seule liste de phrases déjà dites pour tout le village
  dire(habitant, derniere = this.journal.L[0] ?? null) { const p = phrase({ habitant, derniere, historique: this.journal.L.slice(1), complet: true, jour: this.journal.jour, dites: this.dites }); this.dites = [...this.dites, p.id].slice(-MEMOIRE); garde.ecrire(this.dites); return p.texte; }
}
// le temps de lire
export const duree = (texte) => 1.8 + texte.length * 0.058;
