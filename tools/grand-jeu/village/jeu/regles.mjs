// Bâtir et accueillir : ce que disent les règles (claude/grand-jeu-progression, regles.mjs), sans rien changer. Les nombres sont dans nombres.mjs ; atelier/nombres.mjs compare les deux.
import { N } from "./nombres.mjs";
export const PAR_JOUR = N.PAR_JOUR, etapesDe = (id, niveau) => (id === "puits" ? 1 : N.PETITS.includes(id) ? N.ETAPES_PETIT : N.ETAPES[niveau - 1]);
// un premier niveau monte d'un coup : il prend les deux étapes du jour
export const compte = (id, niveau) => (id === "puits" ? 0 : etapesDe(id, niveau) === 1 ? PAR_JOUR : 1);
export const phase = (id, niveau, k) => { const n = etapesDe(id, niveau); return n === 1 ? null : N.PHASES[Math.floor(((k - 1) * N.PHASES.length) / n)]; };
export function prixEtape(id, niveau, k) { if (id === "puits") return 0; const prix = N.PRIX[id][niveau - 1], n = etapesDe(id, niveau), part = Math.round(prix / n / 10) * 10; return k < n ? part : prix - part * (n - 1); }
// niveaux : { forge: 2… }, la est-ce que cette personne est arrivée ; ce qui empêche de commencer le niveau suivant, ou rien
export function ferme(id, niveaux, la) {
  const n = niveaux[id] || 0, o = N.OUVRE[id], tout = Object.entries(niveaux).reduce((t, [k, v]) => t + (k === "puits" ? 0 : v), 0); if (id === "puits") return null;
  if (!n) return o?.habitant && !la(o.habitant) ? { habitant: o.habitant } : o?.batiment && !niveaux[o.batiment] ? { batiment: o.batiment } : null; return tout < N.NIVEAUX_AVANT[n] ? { reste: N.NIVEAUX_AVANT[n] - tout } : null;
}
// qui est là, après tant de jours où l'on a bougé, dans tant de semaines ; dans l'ordre d'arrivée
export const presents = (jours, semaines) => N.ARRIVEES.filter((a) => (a.jours !== undefined && jours >= a.jours) || (a.semaine !== undefined && semaines >= a.semaine)).map((a) => a.id);
// ce que « Tout réparer » laisse pour le prochain chantier, quand tout payer l'empêcherait : celui qui est commencé, sinon le moins cher. chantiers : [{ prix, commence }] ; note : toutes les réparations
export const aGarder = (pieces, note, chantiers) => { const [q] = [...chantiers].sort((a, b) => b.commence - a.commence || a.prix - b.prix); return note && q && pieces - note < q.prix ? Math.min(q.prix, pieces) : 0; };
