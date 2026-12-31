// /aventures-sportives : ce que le jeu demande vraiment, calculé avec ses règles et écrit avec ses chapitres.
// Règles : supabase/migrations/20261019062757_adventure_personal_targets_v4.sql et js/core/campaign-quests.js (28 derniers jours, 1 à 3 jours).
const BASE=[1,2,2,2,3,2,3,3,3];
/** Les jours actifs demandés par les neuf chapitres, pour quelqu'un qui bouge n fois par semaine depuis un mois. */
export const joursParChapitre=(parSemaine)=>{
  const jours=parSemaine*4, cible=jours<=4?1:jours<=12?2:3;
  return BASE.map((b,i)=>i===8?Math.max(2,cible):Math.min(b,cible));
};
const table=(label,head,rows)=>`<div class="pub-table" tabindex="0" role="region" aria-label="${label}"><table><thead><tr>${head.map(h=>`<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rows.map(([a,...r])=>`<tr><th scope="row">${a}</th>${r.map(c=>`<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;

export const duree=()=>`${table("Durée d’un monde selon ton rythme",["Ton rythme","Jours actifs pour un monde","Durée environ"],[1,2,3,4,5].map(n=>{const j=joursParChapitre(n).reduce((a,b)=>a+b,0);return [n===1?"1 jour par semaine":`${n} jours par semaine`,String(j),`${Math.ceil(j/n)} semaines`];}))}
  <p>Le jeu regarde tes 28 derniers jours et demande moins à qui bouge moins. Tu t’arrêtes une semaine ? Rien ne se perd, rien ne recule. <a href="/motivation-sport">Trouver un rythme qui tient</a>.</p>`;

/** D'après les fiches et les pages d'aide de ces applications, lues le 31/12/2026 par les extraits du moteur de recherche. Aucun prix, aucun classement. À relire avant de changer une ligne. */
export const choisir=()=>`${table("Quel jeu de sport choisir",["Tu veux…","Regarde plutôt"],[
    ["Une histoire dans les oreilles en courant",`<a href="https://apps.apple.com/app/zombies-run/id503519713" rel="noopener">Zombies, Run!</a> : des missions audio, à la course ou à la marche`],
    ["Que tes pas nourrissent un jeu de rôle",`<a href="https://walkscape.app/help" rel="noopener">WalkScape</a> : il lit le compteur de pas du téléphone`],
    ["Gagner des points pour toutes tes habitudes",`<a href="https://apps.apple.com/fr/app/id994882113" rel="noopener">Habitica</a> : tu coches tes tâches, sport ou non`],
    ["Que ta salle, ta piscine et tes sorties comptent pareil","TITAN : un jour actif vaut un jour, quel que soit le sport"],
  ])}
  <p>TITAN est d’abord un journal de sport : le jeu se nourrit de tes séances, il ne compte pas tes pas tout seul.</p>`;
