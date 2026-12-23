import {REGION,BEACON,QUESTS,TRIAL,GUARDIAN,totals} from '../prototype/aube.mjs';
// Élan : table dégressive par jour actif de la semaine (lundi-dimanche)
export const TABLE=[6,4,2,1,1,0,0];
const T=totals();console.log('Coût complet de la région 1',T);
// ligne principale : jeu joué par une politique « ligne droite » (plus court chemin vers la balise non allumée la moins chère)
const adj={};for(const e of REGION.paths){const{a,b,cost:c}=e;(adj[a]??=[]).push([b,c,e,a+'|'+b]);(adj[b]??=[]).push([a,c,e,a+'|'+b])}
const pl=Object.fromEntries(REGION.places.map(p=>[p.id,p]));
export function script(full){ // suite de coûts dans l'ordre de jeu
  const open=new Set(),lit=new Set(),done=new Set(),out=[];let here='hameau';const seen=new Set(['hameau']);
  const pay=(c,l)=>out.push([c,l]);
  const light=p=>{if(pl[p].beacon&&!lit.has(p)&&p!='porte'){pay(BEACON,'balise '+pl[p].name);lit.add(p)}};
  const works=p=>{for(const w of pl[p].works||[])if(!done.has(w.id)&&(full||['pont','barque','roue'].includes(w.id)||(p=='hameau'&&w.id=='puits'))){pay(w.cost,'chantier '+w.id);done.add(w.id)}};
  works('hameau');light('hameau');
  const targets=full?REGION.places.map(p=>p.id).filter(i=>!['hameau','porte'].includes(i)):['pont','halte','refuge','ponton','ilot','cercle','atelier'];
  const left=new Set(targets);
  const route=to=>{const D={[here]:0},prev={},Q=[here];while(Q.length){Q.sort((a,b)=>D[a]-D[b]);const u=Q.shift();for(const[v,c,o,k]of adj[u]){if(o.work&&!done.has(o.work))continue;if(o.beacons&&lit.size<o.beacons)continue;if(pl[v].needs&&!done.has(pl[v].needs))continue;const d=D[u]+(open.has(k)?0:c);if(!(v in D)||d<D[v]){D[v]=d;prev[v]=[u,k,c];Q.push(v)}}}return{D,prev}};
  const go=to=>{const{prev}=route();const seq=[];let x=to;while(x!=here){const[u,k,c]=prev[x];seq.unshift([x,k,c]);x=u}for(const[v,k,c]of seq){if(!open.has(k)){pay(c,'sentier '+pl[v].name);open.add(k)}seen.add(v)}here=to};
  while(left.size){const{D}=route();const c=[...left].filter(i=>i in D).sort((a,b)=>D[a]-D[b])[0];if(!c)break;go(c);left.delete(c);works(c);light(c);if(full&&pl[c].trial)pay(TRIAL,'épreuve '+pl[c].name)}
  if(full){for(const q of QUESTS)if(q.cost)pay(q.cost,'quête '+q.id);for(const{a,b,cost:c}of REGION.paths)if(!open.has(a+'|'+b)&&b!='porte')pay(c,'sentier restant')}
  go('porte');pay(GUARDIAN,'gardien');pay(BEACON,'balise 9');return out}
const main=script(false),full=script(true),S=a=>a.reduce((s,x)=>s+x[0],0);console.log('ligne principale',S(main),'région complète',S(full));
// XP existante (js/core/effort.js)
const xp=(min,rpe)=>Math.min(1800,(Math.min(min,90)+.5*Math.min(Math.max(min-90,0),90))*(.6+.08*rpe)*10);
const level=x=>{let l=1;while(500*(l)**1.3<=x){x-=500*l**1.3;l++}return l};
const rng=s=>()=>(s=Math.imul(s^s>>>15,1|s)+0x6D2B79F5|0,((s^s>>>14)>>>0)/4294967296);
const PROFILES=[['Débutant, 2 × 25 min',2,25,4],['Yoga, 3 × 45 min',3,45,3],['Handisport, 3 × 20 min',3,20,6],['Musculation, 4 × 60 min',4,60,7],['Cycliste, 5 × 100 min',5,100,6],['Ultra, 7 × 120 min',7,120,7],['Irrégulier, 0 à 4 séances',null,40,5],['3 j/sem., arrêt de 8 semaines',3,45,5]];
const SCALE=[1,1.15,1.3,1.45];
const rows=[];
for(const[name,days,min,rpe]of PROFILES){const r=rng(name.length*977);let elan=0,x=0,weekXp=0,region=0,spent=0,first=null,marks=[],mainMarks=[];let earned=0;let q=full.map(c=>c[0]*SCALE[0]);
  let act=0;
  for(let w=0;w<52;w++){let n=days??Math.floor(r()*5);if(name.includes('arrêt')&&w>=12&&w<20)n=0;let wx=0;for(let k=0;k<n;k++){elan+=TABLE[k];earned+=TABLE[k];act++;wx=Math.min(9600,wx+xp(min,rpe))}x+=wx;
    while(region<4){const need=S(full)*SCALE[region];if(spent+elan>=need){elan-=need-spent;spent=0;region++;marks.push(w+1)}else break}
    if(!mainMarks.length&&earned>=S(main))mainMarks.push(w+1)}
  rows.push({profil:name,'jours actifs/an':act,'Élan/sem.':+(earned/52).toFixed(1),'gardien 1 (sem.)':mainMarks[0]??'> 52','régions complètes (sem.)':marks.join(', ')||'0','niveau à 1 an':level(x),'XP totale':Math.round(x)})}
console.table(rows);
const e=n=>TABLE.slice(0,n).reduce((a,b)=>a+b,0);console.log('Écart Élan 5 j / 2 j',(e(5)/e(2)).toFixed(2),' 5 j / 1 j',(e(5)/e(1)).toFixed(2),' 7 j / 5 j',(e(7)/e(5)).toFixed(2));
let c=0;console.log('Débutant (10 Élan/sem.) semaine par semaine, ligne principale');let bank=0,wk=0;const o=[];for(const[cst,l]of main){while(bank<cst){wk++;bank+=10}bank-=cst;(o[wk]??=[]).push(l+' '+cst)}o.forEach((l,i)=>console.log(i,l.join(' ; ')));
