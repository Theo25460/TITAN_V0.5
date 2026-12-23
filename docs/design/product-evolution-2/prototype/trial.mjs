// L'épreuve du souffle : duel déterministe, sans hasard ni statistique sportive.
// Le gardien annonce ses deux prochains gestes. On gagne en franchissant (pas) OU en étant reconnu (confiance).
export const TRIALS={
 'renard':{name:'Le renard de brume',turns:7,steps:6,trust:2,breath:6,start:3,pattern:['rafale','calme','regard']},
 'cerf-racines':{name:'Le cerf des racines',turns:10,steps:7,trust:3,breath:6,start:3,pattern:['regard','rafale','ronces','calme']},
 'dix-pierres':{name:'Les dix pierres',turns:10,steps:7,trust:4,breath:6,start:3,pattern:['rafale','regard','ronces','calme','regard']},
 'veilleur':{name:'Le Veilleur de pierre',turns:13,steps:14,trust:4,breath:6,start:3,pattern:['calme','regard','calme','ronces','regard','rafale']}};
export const ACTIONS=['avancer','tenir','souffler','outil'];
export const init=(t,tool=null)=>({turn:0,steps:0,trust:0,breath:t.start,tool:tool?1:0,kind:tool});
export const gesture=(t,n)=>t.pattern[n%t.pattern.length];
export function legal(t,s,a){if(a=='avancer')return s.breath>=2;if(a=='tenir')return s.breath>=1;if(a=='outil')return s.tool>0;return true}
export function step(t,s,a){const g=gesture(t,s.turn),n={...s,turn:s.turn+1};
 if(a=='avancer'){n.breath-=2;n.steps+=g=='calme'?3:g=='rafale'?1:g=='ronces'?1:0;if(g=='regard')n.trust=Math.max(0,n.trust-1);if(g=='ronces')n.breath=Math.max(0,n.breath-1)}
 if(a=='tenir'){n.breath-=1;if(g=='regard')n.trust+=1;if(g=='rafale')n.steps+=1}
 if(a=='souffler'){n.breath=Math.min(t.breath,n.breath+3);if(g=='rafale')n.steps=Math.max(0,n.steps-2);if(g=='regard')n.breath=Math.max(0,n.breath-1)}
 if(a=='outil'){n.tool-=1;if(s.kind=='corde')n.steps+=3;if(s.kind=='gourde')n.breath=t.breath;if(s.kind=='cloche')n.trust+=1}
 return n}
export const won=(t,s)=>s.steps>=t.steps?'franchi':s.trust>=t.trust?'reconnu':null;
