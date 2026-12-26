// Essai de correctifs de l'épreuve : combien de réactions fixes (81) gagnent les quatre ? L'épreuve reste-t-elle gagnable des deux façons ?
import {createRequire} from "node:module";const q=createRequire(import.meta.url);const A=q('./js/core/atlas-moteur.js'),P=q('./js/core/atlas-aube.js');const G=['calme','regard','rafale','ronces'],M=['avancer','tenir','souffler'];
const V={'règle actuelle':{fin:(ep,e)=>A.issue(ep,e)},
'reconnu demande aussi la moitié des pas':{fin:(ep,e)=>e.pas>=ep.pas?'franchi':e.confiance>=ep.confiance&&e.pas>=Math.ceil(ep.pas/2)?'reconnu':e.tour>=ep.tours?'rate':null},
'souffler deux fois de suite coûte 1 confiance':{fin:(ep,e)=>A.issue(ep,e),apres:(e,n,g)=>{n.rep=g=='souffler';if(g=='souffler'&&e.rep)n.confiance=Math.max(0,n.confiance-1);return n}},
};V['les deux']={fin:V['reconnu demande aussi la moitié des pas'].fin,apres:V['souffler deux fois de suite coûte 1 confiance'].apres};
const pas=(v,ep,e,g)=>{const n=A.epreuveTour(ep,e,g);return v.apres?v.apres(e,n,g):n};
for(const[nom,v]of Object.entries(V)){let c=[0,0,0,0,0];for(let n=0;n<81;n++){let ok=0;for(const ep of Object.values(P.epreuves)){let e=A.epreuveDebut(ep,null),f;while(!(f=v.fin(ep,e))){let g=M[Math.floor(n/3**G.indexOf(A.annonce(ep,e.tour)))%3];if(!A.permis(ep,e,g))g='souffler';e=pas(v,ep,e,g)}if(f!='rate')ok++}c[ok]++}
 const sol=Object.entries(P.epreuves).map(([id,ep])=>{const mem=new Map(),f=e=>{const x=v.fin(ep,e);if(x)return[+(x=='franchi'),+(x=='reconnu')];const k=JSON.stringify(e);if(mem.has(k))return mem.get(k);const r=[0,0];for(const g of M)if(A.permis(ep,e,g)){const y=f(pas(v,ep,e,g));r[0]+=y[0];r[1]+=y[1]}mem.set(k,r);return r};return id+' '+f(A.epreuveDebut(ep,null)).join('/')});
 console.log(nom,'| réactions fixes gagnant 0,1,2,3,4 épreuves :',c.join(','),'| solutions franchi/reconnu :',sol.join(', '))}
