// Simulateur de durée de vie : aventure actuelle et Atlas des passeurs. node sim.mjs
// Règles : GDD 3.3 à 3.10 (Tab 1) et prototype/engine.mjs, aube.mjs. Les hypothèses sont marquées H.
const P='/home/user/TITAN_V0.5/docs/design/product-evolution-2/prototype/';
const {REGION,QUESTS}=await import(P+'aube.mjs');
const TABLE=[6,4,2,1,1,0,0];
/* ---- Le contenu de la région 1 : le moteur, le paquet et le robot de N5 (commit 9dd446d7), Élan illimité.
   D'abord « droit à la porte » (style DIRECT), puis tout le reste (style COMPLET) à partir du même état. ---- */
const {jouer,STYLES,AUBE,Atlas}=await import('./n5/tools/atlas/robot.mjs');
const som=l=>l.reduce((a,x)=>a+x.c,0);
const liste=j=>j.map(x=>({c:x.cout,t:x.action.v,s:x.evenements.some(e=>e.t=='scene')||x.action.choix!==undefined&&x.action.v=='construire'?1:0,l:x.evenements.some(e=>e.t=='arrivee'&&e.premier)?1:0,k:x.evenements.some(e=>e.t=='epreuve')?1:0,rep:x.cout==0&&x.action.v=='voyager'})).filter(x=>!x.rep);
const r1=jouer(AUBE,{...Atlas.nouveau(AUBE),elan:1e6},STYLES.DIRECT);const r2=jouer(AUBE,r1.etat,STYLES.COMPLET);
const HIST=liste(r1.joue),COMPL=liste(r2.joue);
const nb=(l,k)=>l.reduce((a,x)=>a+(x[k]||0),0);
console.log('Région 1 (N5) : histoire',som(HIST),'Élan,',HIST.length,'gestes,',nb(HIST,'s'),'scènes,',nb(HIST,'l'),'lieux neufs,',nb(HIST,'k'),'épreuves ; complément',som(COMPL),'Élan,',COMPL.length,'gestes,',nb(COMPL,'s'),'scènes,',nb(COMPL,'l'),'lieux,',nb(COMPL,'k'),'épreuves');
const parType=l=>Object.entries(l.reduce((o,x)=>(o[x.t]=(o[x.t]||0)+x.c,o),{})).map(([k,v])=>k+' '+v).join(', ');console.log('  histoire :',parType(HIST),'\n  complément :',parType(COMPL));
/* ---- Régions : coûts du GDD (+15, +30, +45 %). H : Cime = moitié de la région 1 ; feuille libre = 40 % ; autant de scènes par région que dans le paquet N5, moitié moins pour la Cime et les feuilles */
const REG=[1,1.15,1.3,1.45].map((k,i)=>({k,nom:'R'+(i+1)})).concat([{k:.5,nom:'Cime'}]);const FEUILLE=.4;
const mult=(l,k,n=1)=>l.map((x,i)=>({...x,c:x.c*k,s:i%Math.round(1/n)==0?x.s:0}));
/* sorties[i] : jour où le paquet i est publié. histoire d'abord : dès que la porte s'ouvre et que la suite existe, on y va ; sinon on complète. */
function atlas(jours,sorties,{feuilles=true,accueil=0}={}){const n=jours.length,paq=REG.map((r,i)=>({jour:sorties.reg[i],h:mult(HIST,r.k,r.k<1?.5:1),c:mult(COMPL,r.k,r.k<1?.5:1),nom:r.nom}));if(feuilles)for(let d=sorties.feuille;d<n;d+=60)paq.push({jour:d,h:mult(HIST,FEUILLE,.5),c:mult(COMPL,FEUILLE,.5),nom:'feuille'});
 let banque=accueil,gagne=accueil,sem=0,ou=0;const st={actifs:0,zero:0,sansGeste:0,vide:0,scenes:[],finHist:null,finTout:null,premier:null,gestes:0,portes:[],serie:[]};
 const prochain=d=>{for(let i=0;i<paq.length;i++){const p=paq[i];if(p.jour>d)continue;if(i&&!paq[i-1].porte&&i<=4)continue;if(p.h.length)return[p,p.h,true]}for(const p of paq)if(p.jour<=d&&p.porte&&p.c.length)return[p,p.c,false];return null};
 for(const p of paq){p.nh=p.h.length;p.nc=p.c.length;p.vh=0;p.vc=0}
 for(let d=0;d<n;d++){if(d%7==0)sem=0;const a=jours[d];if(a){const g=TABLE[Math.min(sem,6)];sem++;banque+=g;gagne+=g;st.actifs++;if(!g)st.zero++}
  let fait=0,depense=0,x;while((x=prochain(d))&&banque>=x[1][0].c-1e-9){const[p,l,h]=x;banque-=l[0].c;if(l[0].s)st.scenes.push(d);if(l[0].c>0)depense=1;l.shift();fait++;st.gestes++;if(h){if(!l.length){p.porte=true;st.portes.push([p.nom,d]);if(p.nom=='R1')st.premier=d;if(p.nom=='Cime')st.finHist=d}}}
  if(a&&!fait)st.sansGeste++;const rien=!prochain(d);if(rien){st.vide++;if(a)st.videActif=(st.videActif||0)+1;if(st.finTout==null&&(paq.slice(0,5).every(p=>!p.h.length&&!p.c.length)))st.finTout=d;if(st.premierVide==null)st.premierVide=d}
  st.serie.push({d,banque,vide:st.vide,actifs:st.actifs,sansGeste:st.sansGeste,zero:st.zero,scenes:st.scenes.length,portes:st.portes.length,gagne,gestes:st.gestes})}
 return st}
/* ---- Aventure actuelle : 4 mondes x 9 balises, cible personnelle (migration 20261019062757) ---- */
function actuelle(jours,parallele){const base=[1,2,2,2,3,2,3,3,3];const m=[0,1,2,3].map(()=>({ch:0,j:0,cible:0}));const deb=(w,d)=>{let k=0;for(let i=Math.max(0,d-28);i<d;i++)k+=jours[i];const dt=k<=4?1:k<=12?2:3;w.cible=w.ch==8?Math.max(2,dt):Math.min(base[w.ch],dt);w.j=0};m.forEach((w,i)=>{if(!i||parallele)deb(w,0)});const bal=[];let fin=null;
 for(let d=0;d<jours.length;d++){if(!jours[d])continue;for(let i=0;i<4;i++){const w=m[i];if(w.ch>8||(!parallele&&i&&m[i-1].ch<9))continue;if(!w.cible)deb(w,d);if(++w.j>=w.cible){w.ch++;bal.push(d);if(w.ch<9)deb(w,d+1)}if(!parallele)break}
  if(fin==null&&m.every(w=>w.ch>8))fin=d}return{fin,bal}}
/* ---- Profils ---- */
let g=1;const rnd=()=>{g|=0;g=g+0x6D2B79F5|0;let t=Math.imul(g^g>>>15,1|g);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const semaine=n=>{const j=[0,1,2,3,4,5,6];for(let i=6;i;i--){const k=Math.floor(rnd()*(i+1));[j[i],j[k]]=[j[k],j[i]]}return new Set(j.slice(0,n))};
function calendrier(n,{pause=null,doux=false}={},J=730){const a=[];for(let w=0;w*7<J;w++){const s=semaine(n);for(let k=0;k<7;k++)a.push(s.has(k)&&(!doux||5+rnd()*15>=10)?1:0)}if(pause)for(let i=pause;i<pause+30;i++)a[i]=0;a.length=J;return a}
const PROF=[['1 séance/sem.',1],['3 séances/sem.',3],['6 séances/sem.',6],['3/sem., pause 1 mois (J60-J90)',3,{pause:60}],['Sport doux, 4 × 5 à 20 min',4,{doux:true}]];
const PRET={reg:[0,0,0,0,0],feuille:60},REEL={reg:[0,60,120,180,240],feuille:300};const N=200,H=[30,180,365,730];
const med=l=>{const v=l.filter(x=>x!=null).sort((a,b)=>a-b);return v.length>l.length/2?v[Math.floor(v.length/2)]:null};const moy=l=>l.reduce((a,b)=>a+b,0)/l.length;const f=(x,n=0)=>x==null?'—':x.toFixed(n);
console.log('\nAVENTURE ACTUELLE, jour où tout est fini (médiane de',N,'tirages)');
const cals=PROF.map(([,n,o])=>{g=n*7919+(o?.pause||0)+(o?.doux?5:0);return Array.from({length:N},()=>calendrier(n,o))});
PROF.forEach(([nom],i)=>{const a=cals[i].map(c=>actuelle(c,false)),b=cals[i].map(c=>actuelle(c,true));console.log(' ',nom.padEnd(32),'un monde à la fois J'+f(med(a.map(x=>x.fin))),'| quatre mondes lancés ensemble J'+f(med(b.map(x=>x.fin))),'| balises à J30/180/365/730 :',H.map(h=>f(moy(a.map(x=>x.bal.filter(d=>d<h).length)))).join('/'))});
for(const [titre,s,o] of [['ATLAS A : quatre régions et Cime déjà publiées, SANS feuille libre',PRET,{feuilles:false}],['ATLAS B : une région tous les 60 jours, puis une feuille tous les 60 jours',REEL,{}]]){console.log('\n'+titre);
 PROF.forEach(([nom],i)=>{const r=cals[i].map(c=>atlas(c,s,o));console.log(' ',nom,': porte 1 J'+f(med(r.map(x=>x.premier))),'| histoire finie (Cime) J'+f(med(r.map(x=>x.finHist))),'| plus rien à dépenser : première fois J'+f(med(r.map(x=>x.premierVide))),', définitif R1-Cime J'+f(med(r.map(x=>x.finTout))));
  console.log('     '+H.map(h=>{const q=k=>moy(r.map(x=>x.serie[h-1][k]));return`J${h}: Élan ${f(q('gagne'))}, portes ${f(q('portes'),1)}, gestes ${f(q('gestes'))}, scènes ${f(q('scenes'))}, jours actifs sans geste ${f(100*q('sansGeste')/q('actifs'))} %, à 0 Élan ${f(100*q('zero')/q('actifs'))} %, jours sans contenu ${f(q('vide'))}, réserve ${f(q('banque'))}`}).join('\n     '))})}
console.log('\nATTENTE ENTRE DEUX SCÈNES NOUVELLES, scénario A, avant épuisement');PROF.forEach(([nom],i)=>{const e=cals[i].map(c=>atlas(c,PRET,{feuilles:false}).scenes),ec=e.map(s=>s.slice(1).map((x,j)=>x-s[j]));console.log('  '+nom.padEnd(32),'moyenne',f(moy(ec.map(moy)),1),'jours ; plus longue',f(med(ec.map(x=>Math.max(...x)))),'jours')});
console.log('\nBIVOUAC : jours de repos par an',PROF.map(([n],i)=>n+' '+f(moy(cals[i].map(c=>365-c.slice(0,365).reduce((a,b)=>a+b,0))))).join(' ; '));
const e=n=>TABLE.slice(0,n).reduce((a,b)=>a+b,0);
console.log('\nBARÈME');console.log('  8 jours actifs sur 4 semaines : 2+2+2+2 =',4*e(2),'; 4+0+4+0 =',2*e(4),'; 6+2+0+0 =',e(6)+e(2),'; 1+3+1+3 =',2*(e(1)+e(3)));
console.log('  dimanche + lundi (deux semaines civiles) =',2*e(1),'; lundi + mardi =',e(2));
console.log('  Élan sur un an 1/3/5/7 jours :',[1,3,5,7].map(n=>n+'j '+52*e(n)).join(', '),'; 6e et 7e jours :',e(7)-e(5));
console.log('  besoin de contenu par an, en « régions Aube » de 131 Élan :',[1,2,3,5].map(n=>n+'j/sem '+(52*e(n)/131).toFixed(1)).join(', '));
console.log('\nIMPORT des 30 derniers jours le premier jour (GDD : « compte si elle date de 30 jours au plus »)');for(const n of[1,3,6]){let t=[];for(let i=0;i<N;i++){const c=calendrier(n,{},35).slice(0,30);let s=0,x=0;const dec=Math.floor(rnd()*7);for(let d=0;d<30;d++){if((d+dec)%7==0)s=0;if(c[d]){x+=TABLE[Math.min(s,6)];s++}}t.push(x)}console.log('  ',n,'/sem. :',f(moy(t)),'Élan le jour 1 ; histoire région 1 =',som(HIST),'; soit',f(100*moy(t)/som(HIST)),'% de la région')}
console.log('\nCORDÉE : 2 pierres par membre et par semaine, 6 semaines, 3 au plus par personne et par semaine');for(const[nom,m]of[['duo 3 + 3',[[3,6],[3,6]]],['duo 3 + 3, un en pause 4 semaines',[[3,6],[3,2]]],['duo 2 + 2, un en pause 4 semaines',[[2,6],[2,2]]],['duo 1 + 1',[[1,6],[1,6]]],['quatre à 2, un en pause 4 semaines',[[2,6],[2,6],[2,6],[2,2]]],['quatre à 1,1,3,3',[[1,6],[1,6],[3,6],[3,6]]]]){const o=m.length*12,p=m.reduce((a,[n,w])=>a+Math.min(3,n)*w,0);console.log('  '+nom.padEnd(38),p+'/'+o,Math.round(100*p/o)+' %')}
console.log('\nJOUEUR QUI A FINI LES 4 MONDES ACTUELS, migration 3.15, région 1');const vu=som(HIST.filter(x=>['voyager','allumer'].includes(x.t)))+4;console.log('  total région',som(HIST)+som(COMPL),'; balises + gardien + chemins vers elles déjà donnés ~',vu,'; reste',som(HIST)+som(COMPL)-vu,'Élan, dont scènes principales déjà passées : toutes');
console.log('  Budget total R1-R4 + Cime :',f((som(HIST)+som(COMPL))*REG.reduce((a,r)=>a+r.k,0)),'; histoire seule',f(som(HIST)*REG.reduce((a,r)=>a+r.k,0)));
// Barème proposé : les mêmes parts, comptées sur deux semaines civiles (6,6,4,4,2,2,1,1,1,1 puis 0)
const T2=[6,6,4,4,2,2,1,1,1,1];const q2=n=>T2.slice(0,n).reduce((a,b)=>a+b,0);
console.log('\nBARÈME ACTUEL / PROPOSÉ SUR DEUX SEMAINES (Élan pour 4 semaines)');for(const m of [[1,1,1,1],[2,2,2,2],[3,3,3,3],[5,5,5,5],[7,7,7,7],[4,0,4,0],[1,3,1,3],[3,0,3,0]])console.log('  '+m.join('+').padEnd(9),m.reduce((t,n)=>t+e(n),0),'/',q2(m[0]+m[1])+q2(m[2]+m[3]));
