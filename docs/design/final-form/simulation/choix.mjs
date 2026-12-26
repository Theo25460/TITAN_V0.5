import {createRequire} from "node:module";const q=createRequire(import.meta.url);const A=q('./js/core/atlas-moteur.js'),P=q('./js/core/atlas-aube.js');
const refs=JSON.stringify({...P,scenes:Object.fromEntries(Object.entries(P.scenes).map(([k,s])=>[k,{...s}])),carte:0});let n=0,multi=0,eff=[],sans=[],payes=[];
for(const[id,s]of Object.entries(P.scenes)){n++;const R=Object.entries(s.reponses).filter(([,r])=>!r.attendre);if(R.length<2)continue;multi++;
 const lu=R.some(([k])=>refs.includes(`"scene.${id}=${k}"`)||refs.includes(`scene.${id}=${k}"`)),constr=R.some(([,r])=>r.construire),don=new Set(R.map(([,r])=>JSON.stringify(r.donne||0))).size>1;
 (lu||constr||don?eff:sans).push(id);if(!(lu||constr||don)&&R.some(([,r])=>r.cout))payes.push(id+' '+R[0][1].cout)}
console.log('scènes',n,'; à plusieurs réponses',multi,'; dont une réponse est relue par une règle',eff.length,eff.join(','),'; sans effet de règle',sans.length,sans.join(','),'; dont payantes',payes.join(', '));
for(const[id,o]of Object.entries(P.ouvrages))if(o.choix)console.log(' ouvrage',id,Object.keys(o.choix).map(k=>k+':'+(refs.split(`ouvrage.${id}=${k}`).length-1)+' règle(s)'+(o.choix[k].donne?' +'+o.choix[k].donne:'')).join(' ; '));
console.log(' issue des épreuves relue (franchi/reconnu) :',/epreuve\.\w+=/.test(refs));
// épreuve : règle fixe
for(const outil of[null])for(const[id,ep]of Object.entries(P.epreuves)){let e=A.epreuveDebut(ep,outil),f=null;while(!(f=A.issue(ep,e)))e=A.epreuveTour(ep,e,A.annonce(ep,e.tour)=='regard'&&e.souffle>=1?'tenir':'souffler');console.log(' épreuve',id,'« tenir sous le regard, sinon souffler » :',f,'en',e.tour,'tours')}
// import après l'ouverture
const J=n=>new Date(Date.UTC(2027,0,31)-n*864e5).toISOString().slice(0,10);for(const n of[1,3,6]){const pos={1:[0],3:[0,2,5],6:[0,1,2,3,4,5]}[n];const se=[];for(let d=1;d<=30;d++){const w=(new Date(J(d)).getUTCDay()+6)%7;if(pos.includes(w))se.push({jour:J(d),minutes:40,cree:'2027-01-31T10:00:00Z'})}
 const dep=A.depart([],J(0));const act=A.semaines(se,{depuis:dep,commence:'2027-01-31T09:00:00Z',aujourdhui:J(0)});console.log(' import après ouverture,',n,'/sem :',A.solder({},act,0,J(0)).elan,'Élan le jour 1');const av=se.map(x=>({...x,cree:'2027-01-31T08:00:00Z'}));const d2=A.depart(av,J(0));console.log('   mêmes séances déjà dans TITAN avant l’ouverture :',A.solder({},A.semaines(av,{depuis:d2,commence:'2027-01-31T09:00:00Z',aujourdhui:J(0)}),0,J(0)).elan)}
// migration : balises posées sans ouvrage
{const s=A.nouveau(P);Object.assign(s.regions.aube.faits,{'vu.pont':1,'vu.halte':1,'balise.hameau':1,'balise.pont':1,'balise.halte':1,'chemin.hameau~pont':1,'chemin.pont~halte':1});s.regions.aube.lieu='pont';console.log(' migré, 3 balises, pont vers halte :',JSON.stringify(A.sorties(P,s).find(o=>o.vers=='halte')))}
// migré, tout fini : ce qui reste
{const s=A.nouveau(P);const f=s.regions.aube.faits;for(const l in P.lieux){if(P.lieux[l].balise)f['balise.'+l]=1}f['epreuve.porte']='reconnu';console.log(' migré, 9 balises : chapitres atteints',A.chapitresFinis(P,s),'; coût total région',JSON.stringify(A.totaux(P)))}
