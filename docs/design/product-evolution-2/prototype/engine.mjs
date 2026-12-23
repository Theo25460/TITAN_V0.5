// Moteur de règles de l'Atlas : fonction pure, partagée par le Web, le mobile et (portée en SQL) le serveur.
import {REGION,BEACON,TRIAL,GUARDIAN} from './aube.mjs';
import {TRIALS,init,legal,step,won} from './trial.mjs';
export const WEEK=[6,4,2,1,1,0,0];
export const fresh=()=>({v:1,at:'hameau',elan:0,week:0,seen:['hameau'],open:[],lit:[],works:{},won:{},items:['lanterne'],tool:null,talisman:null,log:[],trial:null});
const place=id=>REGION.places.find(p=>p.id==id), has=(l,x)=>l.includes(x);
export const other=(p,at)=>p.a==at?p.b:p.a;
export function pathState(s,p){if(p.work&&!s.works[p.work])return{ok:false,why:'work',work:p.work};if(p.beacons&&s.lit.length<p.beacons)return{ok:false,why:'beacons',left:p.beacons-s.lit.length};const to=other(p,s.at);const pl=place(to);if(pl?.tool&&!has(s.items,pl.tool))return{ok:false,why:'tool',tool:pl.tool};return{ok:true,cost:has(s.open,p.id)?0:p.cost}}
export const exits=s=>REGION.paths.filter(p=>p.a==s.at||p.b==s.at).map(p=>({path:p,to:other(p,s.at),...pathState(s,p)}));
export function options(s){const p=place(s.at),o=[];if(p.beacon&&!has(s.lit,p.id)&&(!p.trial||s.won[p.id]))o.push({t:'light',cost:p.trial?0:BEACON});for(const w of p.works||[])if(!s.works[w.id])o.push({t:'work',...w});if(p.trial&&!s.won[p.id])o.push({t:'trial',cost:p.id==REGION.gate?GUARDIAN:TRIAL,trial:p.trial});return o}
export function act(s0,a){const s=structuredClone(s0),ev=[];const pay=c=>{if(s.elan<c)throw Error('elan');s.elan-=c};
 switch(a.t){
 case 'session':{const g=WEEK[Math.min(s.week,6)];s.week++;s.elan+=g;ev.push({t:'elan',n:g});break}
 case 'newweek':s.week=0;break;
 case 'travel':{const p=REGION.paths.find(x=>x.id==a.path);if(!p||(p.a!=s.at&&p.b!=s.at))throw Error('chemin');const q=pathState(s,p);if(!q.ok)throw Error(q.why);pay(q.cost);const n=other(p,s.at);if(!has(s.open,p.id))s.open.push(p.id);const first=!has(s.seen,n);if(first)s.seen.push(n);s.at=n;ev.push({t:'arrive',to:n,first,path:p.id});break}
 case 'light':{const o=options(s).find(x=>x.t=='light');if(!o)throw Error('balise');pay(o.cost);s.lit.push(s.at);ev.push({t:'light',at:s.at,n:s.lit.length});break}
 case 'work':{const o=options(s).find(x=>x.t=='work'&&x.id==a.id);if(!o)throw Error('chantier');if(o.choices&&!has(o.choices,a.choice))throw Error('choix');pay(o.cost);s.works[a.id]=a.choice||true;ev.push({t:'work',id:a.id,choice:a.choice});break}
 case 'trial':{const o=options(s).find(x=>x.t=='trial');if(!o)throw Error('épreuve');pay(o.cost);s.trial={at:s.at,id:o.trial,paid:o.cost,...init(TRIALS[o.trial],s.tool)};break}
 case 'move':{const T=s.trial,t=TRIALS[T.id];if(!legal(t,T,a.move))throw Error('geste');Object.assign(T,step(t,T,a.move));const w=won(t,T);if(w){s.won[T.at]=w;ev.push({t:'won',how:w});s.trial=null}else if(T.turn>=t.turns){s.elan+=T.paid;ev.push({t:'retry',back:T.paid});s.trial=null}break}
 case 'equip':if(!has(s.items,a.id))throw Error('objet');s.tool=a.id;break;
 case 'gain':if(!has(s.items,a.id))s.items.push(a.id);ev.push({t:'gain',id:a.id});break;
 default:throw Error('verbe inconnu')}
 return{state:s,events:ev}}
