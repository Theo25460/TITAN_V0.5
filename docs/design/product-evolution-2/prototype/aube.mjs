// Région 1 — contenu déclaratif. Points en pixels de la carte 2048 × 1366 ; les tracés sont calculés sur le relief.
const P=(id,name,x,y,kind,o={})=>({id,name,x,y,kind,...o});
export const REGION={id:'aube',version:1,name:'La vallée de l’Aube',size:[2048,1366],start:'hameau',gate:'porte',beaconsToOpen:6,
places:[
P('hameau','Le hameau',1205,1088,'village',{beacon:'Le premier signal',works:[{id:'puits',name:'Relever le puits',cost:3},{id:'salle',name:'Rouvrir la salle commune',cost:5},{id:'forge',name:'Rallumer la forge',cost:5}]}),
P('pont','Le pont des possibles',1392,1032,'pont',{beacon:'Le pont des possibles',works:[{id:'pont',name:'Refaire le passage',cost:6,choices:['pierre','cordes']}]}),
P('halte','La halte d’Osmin',1520,880,'camp',{beacon:'Le carnet du passeur'}),
P('clairiere','La clairière des lucioles',985,1192,'bois'),
P('refuge','Le refuge des cèdres',735,1178,'refuge',{beacon:'Le refuge des cèdres',works:[{id:'refuge',name:'Refaire le toit du refuge',cost:5}]}),
P('guet','Le guet des cèdres',508,1190,'pierre',{trial:'cerf-racines'}),
P('ponton','Le ponton',1100,912,'ponton',{works:[{id:'barque',name:'Réparer la barque',cost:3}]}),
P('ilot','Les échos du lac',878,942,'arche',{beacon:'Les échos du lac',needs:'barque'}),
P('passerelle','La passerelle de l’ouest',610,1022,'passerelle'),
P('montee','La montée des lucioles',330,905,'balise',{beacon:'La montée des lucioles'}),
P('belvedere','Le belvédère',190,700,'tour',{works:[{id:'tour',name:'Relever la tour',cost:5}]}),
P('escalier','L’escalier du plateau',470,420,'escalier'),
P('corniche','La corniche des embruns',742,322,'balcon'),
P('cascade','La cascade fendue',1262,452,'cascade'),
P('atelier','L’atelier des repères',1590,392,'moulin',{beacon:'L’atelier des repères',works:[{id:'roue',name:'Relancer la roue',cost:6}]}),
P('gue','Le gué de l’est',1552,632,'gue'),
P('pre','Le pré des pierres levées',1760,520,'menhir'),
P('archive','L’archive sans toit',1748,712,'archive',{works:[{id:'archive',name:'Couvrir l’archive',cost:5}]}),
P('vigie','La vigie du sud',1800,985,'pierre',{trial:'renard'}),
P('gorge','La gorge du bac',1440,1185,'grotte',{tool:'corde'}),
P('cercle','Le cercle de pierre',1800,288,'cercle',{beacon:'Le cercle de pierre',trial:'dix-pierres'}),
P('porte','La porte de l’Aube',1965,142,'porte',{beacon:'L’éveil du Veilleur',trial:'veilleur'})],
paths:[['hameau','pont',1],['hameau','ponton',1],['hameau','clairiere',1],['hameau','gorge',2,{wild:1}],['ponton','ilot',2,{water:1,work:'barque'}],['clairiere','refuge',1],['refuge','guet',1],['guet','passerelle',1],['passerelle','montee',1],['montee','belvedere',2],['belvedere','escalier',2,{wild:1}],['passerelle','escalier',2],['escalier','corniche',1],['corniche','cascade',2,{water:1,work:'barque'}],['pont','halte',1,{work:'pont'}],['halte','gue',1],['gue','atelier',1],['gue','pre',1],['atelier','cascade',1],['atelier','cercle',2],['pre','cercle',1],['pre','archive',1],['archive','vigie',1],['vigie','gorge',2,{wild:1}],['halte','vigie',2],['cercle','porte',2,{beacons:6}]].map(([a,b,cost,o={}])=>({id:a+'~'+b,a,b,cost,...o}))};
export const BEACON=3,TRIAL=2,GUARDIAN=4;
export const QUESTS=[{id:'q-renard',cost:0},{id:'q-lettres',cost:4},{id:'q-roue',cost:4},{id:'q-pierres',cost:4},{id:'q-lucioles',cost:3},{id:'q-serment',cost:0}];
export function totals(r=REGION){const path=r.paths.reduce((s,p)=>s+p.cost,0),beacon=r.places.filter(p=>p.beacon).length*BEACON,works=r.places.flatMap(p=>p.works||[]).reduce((s,w)=>s+w.cost,0),trials=r.places.filter(p=>p.trial&&p.id!=r.gate).length*TRIAL+GUARDIAN,quests=QUESTS.reduce((s,q)=>s+q.cost,0);return{lieux:r.places.length,chemins:r.paths.length,path,beacon,works,trials,quests,total:path+beacon+works+trials+quests}}
