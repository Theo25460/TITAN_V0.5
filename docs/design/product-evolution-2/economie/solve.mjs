import {TRIALS,ACTIONS,init,legal,step,won,gesture} from '../prototype/trial.mjs';
function count(t,tool){const memo=new Map();const f=s=>{const w=won(t,s);if(w)return{t:1,p:1,fr:w=='franchi'?1:0,re:w=='reconnu'?1:0,min:0};if(s.turn>=t.turns)return{t:1,p:0,fr:0,re:0,min:99};const k=JSON.stringify(s);if(memo.has(k))return memo.get(k);const L=ACTIONS.filter(a=>legal(t,s,a));let r={t:0,p:0,fr:0,re:0,min:99};for(const a of L){const x=f(step(t,s,a));r.t+=x.t;r.fr+=x.fr;r.re+=x.re;r.p+=x.p/L.length;r.min=Math.min(r.min,x.min+1)}memo.set(k,r);return r};return f(init(t,tool))}
const play=(t,pol)=>{let s=init(t);while(!won(t,s)&&s.turn<t.turns){let a=pol(t,s);if(!legal(t,s,a))a='souffler';s=step(t,s,a)}return won(t,s)||'échec'};
const naive=(t,s)=>s.breath>=2?'avancer':'souffler';
const attentive=(t,s)=>{const g=gesture(t,s.turn),n=gesture(t,s.turn+1);if(g=='regard')return 'tenir';if(g=='rafale')return s.breath>=1?'tenir':'souffler';if(g=='calme')return 'avancer';return 'souffler'};
const rows=[];for(const [k,t] of Object.entries(TRIALS))for(const tool of[null,'corde','gourde','cloche']){const c=count(t,tool);rows.push({épreuve:k,outil:tool||'aucun','joueur au hasard gagne':(c.p*100).toFixed(1)+' %','suites qui franchissent':c.fr,'suites reconnues':c.re,'tours min.':c.min,...(tool?{}:{'fonce sans lire':play(t,naive),'lit les gestes':play(t,attentive)})})}
console.table(rows);
