// /aventures-sportives : ce que le jeu demande vraiment, calculé avec ses règles et écrit avec ses chapitres.
// Règles : supabase/migrations/20261019062757_adventure_personal_targets_v4.sql et js/core/campaign-quests.js (28 derniers jours, 1 à 3 jours).
const BASE=[1,2,2,2,3,2,3,3,3];
/** Les jours actifs demandés par les neuf chapitres, pour quelqu'un qui bouge n fois par semaine depuis un mois. */
export const joursParChapitre=(parSemaine)=>{
  const jours=parSemaine*4, cible=jours<=4?1:jours<=12?2:3;
  return BASE.map((b,i)=>i===8?Math.max(2,cible):Math.min(b,cible));
};
const table=(label,head,rows)=>`<div class="pub-table" tabindex="0" role="region" aria-label="${label}"><table><thead><tr>${head.map(h=>`<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rows.map(([a,...r])=>`<tr><th scope="row">${a}</th>${r.map(c=>`<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;

export const duree=()=>`<p>Prenons quelqu’un qui bouge trois fois par semaine. Lundi, 30 minutes de vélo : la première balise s’allume. Mercredi et samedi, une séance de salle et une marche : la deuxième. La semaine suivante, il est malade et ne fait rien. Rien ne se perd, rien ne recule : la troisième balise l’attend.</p>
  ${table("Durée d’un monde selon ton rythme",["Ton rythme","Jours actifs pour un monde","Durée environ"],[1,2,3,4,5].map(n=>{const j=joursParChapitre(n).reduce((a,b)=>a+b,0);return [n===1?"1 jour par semaine":`${n} jours par semaine`,String(j),`${Math.ceil(j/n)} semaines`];}))}
  <p>Le jeu regarde tes 28 derniers jours et demande moins à qui bouge moins. Une personne active une fois par semaine finit donc un monde en dix semaines, pas en vingt et une.</p>`;

/** Quatre chapitres de chaque monde : le premier, le quatrième, le huitième et le dernier. */
export const chapitres=(mondes)=>`<h3>Le début, le milieu, la fin</h3><p>Chaque monde raconte une histoire en neuf chapitres : 36 balises en tout. En voici quelques-unes, dans l’ordre, sans tout dévoiler.</p>
  <ul>${mondes.map(w=>`<li><strong>${w.name}</strong> : ${[0,3,7,8].map(i=>w.chapters[i].name).join(", puis ")}.</li>`).join("")}</ul>`;

/** D'après les fiches et les pages d'aide de ces applications, lues le 31/12/2026 par les extraits du moteur de recherche. Aucun prix, aucun classement. À relire avant de changer une ligne. */
export const choisir=()=>`<p>Transformer le sport en jeu, d’autres le font, autrement. Voici de quoi choisir sans te tromper.</p>
  ${table("Quel jeu de sport choisir",["Tu veux…","Regarde plutôt"],[
    ["Une histoire dans les oreilles en courant",`<a href="https://apps.apple.com/app/zombies-run/id503519713" rel="noopener">Zombies, Run!</a> : des missions audio, à la course ou à la marche`],
    ["Que tes pas nourrissent un jeu de rôle",`<a href="https://walkscape.app/help" rel="noopener">WalkScape</a> : il lit le compteur de pas du téléphone`],
    ["Gagner des points pour toutes tes habitudes",`<a href="https://apps.apple.com/fr/app/id994882113" rel="noopener">Habitica</a> : tu coches tes tâches, sport ou non`],
    ["Que ta salle, ta piscine et tes sorties comptent pareil","TITAN : un jour actif vaut un jour, quel que soit le sport"],
  ])}
  <p>TITAN est d’abord un vrai journal de sport. Le jeu se nourrit des séances que tu notes ou que tu importes : il ne compte pas tes pas tout seul.</p>`;
