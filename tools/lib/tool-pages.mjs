// The calculator pages that have a layout of their own. Every figure of every table is computed here by the
// engine the reader uses (js/public-sports-tools.js): no number is typed by hand, except published constants, which name their source.
import engine from "../../js/public-sports-tools.js";
import {ecran} from "./public-images.mjs";
import {esc} from "./public-template.mjs";

const {time,brzycki,epley}=engine;
const fr=(n,digits=2)=>n.toLocaleString("fr-FR",{maximumFractionDigits:digits});
const fixed=(n,digits)=>n.toLocaleString("fr-FR",{minimumFractionDigits:digits,maximumFractionDigits:digits});
/** 5:05, not 05:05: a table of paces is read faster without the leading zero. */
const short=s=>time(s).replace(/^0(?=\d:)/,"");
const range=(from,to,step)=>Array.from({length:Math.round((to-from)/step)+1},(_,i)=>from+i*step);
const out=(url,label)=>`<a href="${url}" rel="noopener">${label}</a>`;

/** rows: [value the script compares with, [cells]]. The first cell names the row. */
function grid({id,name="",label,head,rows,print=false,note=""}){
  const long=rows.length>14;
  return `<div class="st-tab" id="${id}">
    <div class="st-table pub-table${long?" is-long":""}"${name?` data-table="${name}"`:""} tabindex="0" role="region" aria-label="${esc(label)}"><table><caption class="sr-only">${label}</caption>
    <thead><tr>${head.map(h=>`<th scope="col">${h}</th>`).join("")}</tr></thead>
    <tbody>${rows.map(([v,[first,...cells]])=>`<tr${v==null?"":` data-v="${+v.toFixed(3)}"`}><th scope="row">${first}</th>${cells.map(c=>`<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
    ${note?`<p class="pub-fine">${note}</p>`:""}${print?`<button type="button" data-print="${id}" hidden>Imprimer ce tableau</button>`:""}</div>`;
}
const section=(title,html,id="")=>`<section class="st-part"${id?` id="${id}"`:""}><h2>${title}</h2>${html}</section>`;
const duo=(a,b)=>`<div class="st-duo">${a}${b}</div>`;
/** The one place that speaks of the application: what this figure becomes once the session is logged. */
const journal=(t,title,text,join)=>`<section class="st-part st-journal"><div><h2>${title}</h2>${text}${join(t.id==="tapis"?"treadmill":t.sport,t.cta)}</div>${ecran(t.path,{sport:t.sport})}</section>`;

const val=(label,x,min,max,extra)=>[label,String(x),"decimal",min,max,extra];
const whole=(label,x,min,max,extra)=>[label,String(x),"int",min,max,extra];
const duration=(label,x,min=1,max=359999)=>[label,x,"time",min,max];

/* ---- Piste ---------------------------------------------------------------------------------------------------------------------- */
// World Athletics track: two straights of 84.39 m, a kerb radius of 36.50 m, lanes 1.22 m wide. Lane 1 is measured 0.30 m from the kerb,
// the others 0.20 m from the line on their left. Hence 400 m in lane 1 and 407.04 m in lane 2.
export const lane=n=>2*84.39+2*Math.PI*(n===1?36.8:36.5+1.22*(n-1)+.2);
const trackDrawing=()=>{
  const k=2.6, w=1.22*k, oval=i=>{const r=36.5*k+i*w,l=84.39*k,x=150-l/2,y=128;return `M${(x).toFixed(1)} ${(y-r).toFixed(1)}h${l.toFixed(1)}a${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 0 ${(2*r).toFixed(1)}h-${l.toFixed(1)}a${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 0-${(2*r).toFixed(1)}z`;};
  return `<svg class="st-draw" viewBox="-85 4 470 248" role="img" aria-label="Une piste vue de dessus : le couloir 1, à la corde, mesure 400 mètres, le couloir 8, à l’extérieur, ${fixed(lane(8),0)} mètres."><g fill="none" stroke="currentColor" stroke-width="1">${[0,1,2,3,4,5,6,7,8].map(i=>`<path d="${oval(i)}" opacity=".45"/>`).join("")}<path class="st-hot" d="${oval(.5)}" stroke-width="2.4"/></g>
  <g fill="currentColor" font-size="15" text-anchor="middle"><text x="150" y="122" class="st-hot-text">couloir 1 : 400 m</text><text x="150" y="146">couloir 8 : ${fixed(lane(8),0)} m</text></g></svg>`;
};
const piste={
  title:"Temps au tour de piste 400 m : tableau des allures",
  h1:"Temps au tour sur piste, pour chaque allure",
  description:"5:00 au kilomètre, c’est 2:00 par tour de 400 m. Calcule ton temps au tour, lis le tableau de 3:00 à 7:00 et la longueur exacte de chaque couloir.",
  intro:"5:00 au kilomètre donnent 2:00 par tour de 400 m. Et toi ?",
  modes:[
    ["Une allure","piste_allure",[duration("Allure au kilomètre","5:00",60,1800),whole("Tour (m)",400,50,5000)],"Ton temps au tour",[["400 m",{1:"400"}],["200 m",{1:"200"}],["Couloir 8",{1:"453"}]],"Piste"],
    ["Un objectif","piste",null,"Ton temps au tour",[["3 000 m",{0:"3000",1:"15:00"}],["5 000 m",{0:"5000",1:"25:00"}],["10 000 m",{0:"10000",1:"50:00"}]]],
    ["Un tour chronométré","piste_tour",[duration("Temps du tour","1:45",10,3600),whole("Tour (m)",400,50,5000)],"Ton allure au kilomètre",[["400 m",{1:"400"}],["200 m",{1:"200"}]],"Piste"],
  ],
  body:(t,{join})=>section("Le tableau, de 3:00 à 7:00 au kilomètre",grid({id:"tableau",name:"allure",print:true,label:"Temps de passage sur piste selon l’allure",
      head:["Allure","km/h","200 m","400 m","600 m","800 m","1 000 m"],
      rows:range(180,420,5).map(p=>[p,[short(p),fixed(3600/p,1),...[200,400,600,800,1000].map(d=>short(p*d/1000))]])}))
    +duo(section("Tu ne cours pas à la corde ?",`<p>Une piste fait 400 m au couloir 1, à 30 cm du bord intérieur. Chaque couloir vers l’extérieur allonge le tour de plus de sept mètres. En couloir 4, dix tours font ${fixed(10*lane(4)/1000,2)} km : à 2:00 par tour, tu cours en ${short(120000/lane(4))} au kilomètre, pas en 5:00.</p>
      <p>Si ta montre annonce plus que la distance prévue, regarde d’abord ton couloir.</p>${trackDrawing()}`,"couloirs"),
      grid({id:"tableau-couloirs",label:"Longueur d’un tour dans chaque couloir",head:["Couloir","Un tour","Écart","2:00 au tour"],
        rows:range(1,8,1).map(n=>[null,[String(n),fixed(lane(n),2)+" m",n===1?"0 m":"+ "+fixed(lane(n)-400,2)+" m",short(120000/lane(n))+" /km"]]),
        note:`Calculé pour une piste standard (lignes droites de 84,39 m, couloirs de 1,22 m), d’après le ${out("https://www.yleisurheilu.fi/wp-content/uploads/2026/02/Track-and-Field-Facilities-Manual-Marking-Plan-S.pdf","plan de marquage de World Athletics")}. Une piste plus ancienne peut avoir d’autres cotes.`}))
    +section("Tenir l’allure sans regarder ta montre",`<p>Prends ton passage au 200 m, la moitié du tour. S’il tombe trois secondes trop tôt, le tour finira six secondes trop vite : ralentis tout de suite, pas au tour suivant. Sur 5 000 m, il y a douze tours et demi. Le départ se fait donc à l’opposé de l’arrivée, et ton premier passage sur la ligne arrive après 200 m.</p>
      <p>Pour une série avec des récupérations, le <a href="/calcul-seance-fractionne">calcul de fractionné</a> donne la durée totale du bloc.</p>`)
    +journal(t,"Garde tes tours quelque part",`<p>Une séance de 6 × 1 000 m se relit bien si tu notes le couloir, la récupération et le chrono de chaque fraction. Dans TITAN, tout tient dans la note de ta course, et ton allure se compare ensuite à celle de tes sorties de longueur proche. Le <a href="/journal-course-a-pied">journal de course</a> est gratuit.</p>`,join),
  next:"passages fractionne allure"
};

/* ---- Piscine -------------------------------------------------------------------------------------------------------------------- */
const POOLS=[25,100/3,50];
const lengths=(d,l)=>Math.ceil(d/l-1e-9);
const poolCell=(d,l)=>{const n=lengths(d,l);return `${fr(n)}${n*l-d>.01?`<small> (${fr(Math.round(n*l))} m)</small>`:""}`;};
const poolDrawing=`<svg class="st-draw" viewBox="0 0 420 132" role="img" aria-label="Une longueur va d’un mur à l’autre. Un aller-retour en fait deux et revient au départ."><g fill="none" stroke="currentColor"><rect x="4" y="4" width="412" height="124" rx="4" opacity=".5"/><path d="M4 66h412" stroke-dasharray="7 7" opacity=".4"/>
  <g class="st-hot" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M22 42h372m-10-8 10 8-10 8"/><path d="M22 92h366a8 8 0 0 1 0 18H22m10-8-10 8 10 8"/></g></g><g fill="currentColor" font-size="15"><text x="22" y="28">une longueur</text><text x="22" y="84">un aller-retour, deux longueurs</text></g></svg>`;
const bassin={
  title:"1 km en piscine : combien de longueurs ? 25 m et 50 m",
  h1:"Combien de longueurs pour 1 km en piscine ?",
  description:"1 km, c’est 40 longueurs en bassin de 25 m et 20 en bassin de 50 m. Le tableau de 100 m à 5 km, en longueurs et en allers-retours, et le calcul inverse.",
  intro:"<strong>40 longueurs</strong> en bassin de 25 m, soit 20 allers-retours. <strong>20 longueurs</strong> en bassin de 50 m, soit 10 allers-retours.",
  modes:[
    ["J’ai une distance","bassin",null,"Pour atteindre la distance",[["25 m",{1:"25"}],["33,33 m",{1:"33,33"}],["50 m",{1:"50"}]],"Bassin"],
    ["J’ai compté mes longueurs","longueurs",[whole("Longueurs nagées",36,1,10000),val("Longueur du bassin (m)",25,5,150)],"Distance nagée",[["25 m",{1:"25"}],["33,33 m",{1:"33,33"}],["50 m",{1:"50"}]],"Bassin"],
  ],
  body:(t,{join})=>section("De 100 m à 5 km",grid({id:"tableau",name:"distance",print:true,label:"Nombre de longueurs selon la distance et le bassin",
      head:["Distance","25 m","33,33 m","50 m","Allers-retours en 25 m"],
      rows:[100,200,300,400,500,600,750,800,1000,1200,1500,1800,1900,2000,2500,3000,3800,4000,5000].map(d=>[d,[fr(d)+" m",...POOLS.map(l=>poolCell(d,l)),fr(lengths(d,25)/2,1)]]),
      note:"Entre parenthèses : la distance réellement nagée quand elle ne tombe pas juste sur un mur. 750, 1 500, 1 900 et 3 800 m sont les nages des triathlons S, M, half et Ironman."}))
    +duo(section("Longueur ou aller-retour ?",`<p>Une longueur va d’un mur à l’autre. Un aller-retour en fait deux. Si un maître-nageur annonce « 10 longueurs » et que tu fais 10 allers-retours, tu nages le double.</p>${poolDrawing}`),
      section("Ne plus perdre le compte",`<p>Compte les allers-retours plutôt que les longueurs : tu reviens toujours du même côté, et un kilomètre tient en 20 en bassin de 25 m.</p>
      <p>Au-delà, coupe la séance. Dix fois 100 m, avec quelques secondes au mur, font aussi un kilomètre : tu n’as jamais plus de quatre longueurs à retenir.</p>
      <p>Tu veux savoir combien de temps il te faudra ? À 2:30 aux 100 m, le kilomètre prend 25 minutes. Le <a href="/allure-natation-100m">tableau des allures de nage</a> donne les autres.</p>`))
    +journal(t,"Note la distance réelle",`<p>Si ton dernier aller dépasse l’objectif, écris ce que tu as nagé, pas ce que tu avais prévu. Dans TITAN, une séance de natation garde la distance, la durée et ton ressenti, à côté de tes autres sports. Regarde le <a href="/suivi-sportif">suivi multisport</a>.</p>`,join),
  next:"natation tri"
};

/* ---- Allure de nage ------------------------------------------------------------------------------------------------------------- */
const natation={
  title:"Allure natation aux 100 m : calcul et tableau des temps",
  h1:"Ton allure de natation aux 100 m",
  description:"800 m en 16:00, c’est 2:00 aux 100 m. Calcule ton allure de nage ou ton temps d’arrivée, et lis le tableau de 1:10 à 3:30, du 50 m au 3 800 m.",
  intro:"Entre ce que tu as nagé, ou l’allure que tu veux tenir.",
  modes:[
    ["J’ai nagé","natation",null,"Ton allure",[["400 m",{0:"400",1:"8:00"}],["1 000 m",{0:"1000",1:"20:00"}],["1 500 m",{0:"1500",1:"30:00"}]]],
    ["Je vise une allure","natation_temps",[duration("Allure aux 100 m","2:00",30,900),whole("Distance (m)",1500,25,100000)],"Ton temps d’arrivée",[["750 m",{1:"750"}],["1 500 m",{1:"1500"}],["1 900 m",{1:"1900"}],["3 800 m",{1:"3800"}]]],
  ],
  body:(t,{join})=>section("De 1:10 à 3:30 aux 100 m",grid({id:"tableau",name:"cent",print:true,label:"Temps de nage selon l’allure aux 100 m",
      head:["100 m","50 m","200 m","400 m","750 m","1 500 m","1 900 m","3 800 m"],
      rows:range(70,210,5).map(p=>[p,[short(p),...[50,200,400,750,1500,1900,3800].map(d=>short(p*d/100))]]),
      note:"Allure constante, sans arrêt au mur. En triathlon : 750 m pour un S, 1 500 m pour un M, 1 900 m pour un half, 3 800 m pour un Ironman."}))
    +duo(section("Compter le repos, ou pas",`<p>Dix fois 100 m en 1:50 avec 20 secondes au mur : ton allure de nage est de 1:50, mais la séance avance à 2:08 aux 100 m. Les deux chiffres sont justes. Pour comparer deux entraînements, garde toujours le même.</p>
      <p>Le nageur dit souvent « départ toutes les 2:10 ». Cela veut dire : tu nages, tu te reposes avec ce qui reste, et tu repars quand le chrono affiche 2:10.</p>`),
      section("Du bassin à l’eau libre",`<p>En bassin de 25 m, tu pousses sur un mur tous les 25 m. En bassin de 50 m, deux fois moins : à effort égal, ton chrono y est en général un peu moins bon.</p>
      <p>En lac ou en mer, il n’y a plus de mur ni de ligne au fond, et l’on nage rarement tout droit. Garde de la marge sur le temps du tableau, sans chercher un coefficient magique : il dépend de toi et du jour.</p>
      <p>Tu prépares un triathlon ? Ajoute ce temps au vélo et à la course dans le <a href="/calcul-temps-triathlon">calcul du chrono de triathlon</a>.</p>`))
    +journal(t,"Compare ce qui se compare",`<p>Note la nage et la taille du bassin à côté du chrono. Dans deux mois, tu sauras si ton 2:00 aux 100 m était en crawl, en bassin de 25. TITAN garde ta distance et ta durée, et le <a href="/suivi-sportif">suivi multisport</a> les range avec tes autres séances.</p>`,join),
  next:"bassin tri"
};

/* ---- Barrière horaire ----------------------------------------------------------------------------------------------------------- */
const POSTS=[[10,500,"2:15"],[21,1100,"4:30"],[32,1650,"7:00"],[42,2000,"9:00"]];
const barriere={
  title:"Barrière horaire en trail : ta marge à chaque poste",
  h1:"Barrières horaires en trail : passes-tu à temps ?",
  description:"Entre les postes de ta course, le dénivelé et les barrières. Tu vois ton heure de passage, ta marge à chaque ravitaillement et l’allure minimale à tenir.",
  intro:"Recopie les barrières du règlement. Tu vois où ça se joue.",
  wide:true,
  modes:[
    ["Avant la course","barriere_plan",null,"Ta marge la plus courte",[]],
    ["Pendant la course","barriere",null,"Allure moyenne à tenir",[]],
  ],
  plan:{fields:[duration("Allure à plat (par km)","7:30",120,3600),val("Arrêt à chaque poste (min)",5,0,240)],rows:8,cells:[["Km","decimal",.1,500],["D+ cumulé (m)","int",0,50000],["Barrière (h:min)","hm",60,900000]],values:POSTS},
  body:(t,{join})=>section("Combien de temps par kilomètre me reste-t-il ?",`<p>Le même calcul, sans téléphone : trouve les kilomètres restants à gauche, le temps restant en haut.</p>`+grid({id:"tableau",print:true,label:"Allure à tenir selon la distance et le temps restants",
      head:["Il reste","1 h","1 h 30","2 h","2 h 30","3 h","4 h","5 h"],
      rows:[3,5,8,10,12,15,18,20,25,30].map(d=>[null,[d+" km",...[60,90,120,150,180,240,300].map(m=>{const p=m*60/d;return p<180?"trop court":short(p);})]]),
      note:"En minutes et secondes par kilomètre, arrêts compris. « Trop court » : il faudrait courir plus vite que 3:00 au kilomètre."}))
    +duo(section("Comment le dénivelé est compté",`<p>100 m de montée comptent comme un kilomètre de plus. C’est la convention du kilomètre-effort, celle dont se sert l’ITRA pour classer les courses. Un poste au km 21 après 1 100 m de D+ vaut donc 32 kilomètres-effort. À 7:30 l’un, il faut quatre heures.</p>
      <p>« Allure la plus lente qui passe partout » est ton vrai repère : si tu cours plus vite que ça à plat, toutes les barrières passent sur le papier.</p>`),
      section("Ce que le calcul ne voit pas",`<p>La descente technique, la nuit, la chaleur, la boue et la fatigue ne sont pas dans la formule. Sur un trail long, on ralentit en général : le dernier poste est moins confortable que le tableau ne le dit.</p>
      <p>Relis aussi le règlement. Une barrière peut valoir pour l’entrée du poste ou pour la sortie. Elle est parfois donnée en heure de la journée : pour un départ à 6 h, une barrière à 13 h 30 s’écrit 7:30 ici.</p>`))
    +journal(t,"Après la course, garde tes vrais passages",`<p>Le meilleur réglage pour ta prochaine course, c’est ton allure réelle sur celle-ci. Note le temps passé aux ravitaillements : c’est souvent là que part la marge. TITAN enregistre la distance, la durée et le D+ de ton trail.</p>`,join),
  next:"vam pente passages"
};

/* ---- Tapis ---------------------------------------------------------------------------------------------------------------------- */
const tapis={
  title:"Tapis de course : km/h en min/km, tableau et calcul",
  h1:"Vitesse du tapis : de km/h à min/km",
  description:"10 km/h, c’est 6:00 au kilomètre. Convertis la vitesse de ton tapis, lis le tableau de 4 à 20 km/h et retrouve la distance d’une séance à deux vitesses.",
  intro:"10 km/h, c’est 6:00 au kilomètre. 12 km/h, c’est 5:00.",
  modes:[
    ["En min/km","tapis_kmh",[val("Vitesse affichée (km/h)",10,1,40)],"Allure au kilomètre",[]],
    ["En km/h","tapis_allure",[duration("Allure au kilomètre","5:30",90,3600)],"Vitesse à régler",[]],
    ["Deux vitesses","tapis",null,"Distance totale",[]],
  ],
  body:(t,{join})=>section("De 4 à 20 km/h",grid({id:"tableau",name:"vitesse",print:true,label:"Conversion des vitesses du tapis en allure et en temps",
      head:["km/h","min/km","En 30 min","5 km","10 km"],
      rows:range(4,20,.5).map(v=>[v,[fixed(v,1),short(3600/v),fr(v/2)+" km",short(18000/v),short(36000/v)]])}))
    +duo(section("Et avec une pente ?",`<p>À 10 km/h et 4 % de pente, l’effort ressemble à celui de ${fixed(10*(1+4.5*.04),1)} km/h à plat. Le tableau donne la vitesse à plat qui demande la même dépense d’énergie.</p>
      <p>C’est une estimation, tirée de l’équation de course de l’American College of Sports Medicine. Elle vaut pour la course, pas pour la marche. Sur un tapis peu entretenu ou mal étalonné, la vitesse affichée est déjà approximative.</p>`,"pente"),
      grid({id:"tableau-pente",label:"Vitesse à plat équivalente selon la pente du tapis",head:["Tapis","1 %","2 %","4 %","6 %","8 %"],
        rows:[8.5,9,10,11,12,13,14].map(v=>[null,[fixed(v,1)+" km/h",...[1,2,4,6,8].map(g=>fixed(v*(1+4.5*g/100),1))]]),
        note:`En km/h à plat. VO₂ = 0,2 × vitesse + 0,9 × vitesse × pente + 3,5, vitesse en m/min. L’équation est moins fiable chez les coureurs entraînés (${out("https://pmc.ncbi.nlm.nih.gov/articles/PMC10707652/","étude en accès libre")}).`}))
    +section("Le compteur est reparti à zéro ?",`<p>Certains tapis s’arrêtent au bout d’une heure ou effacent tout à la pause. Choisis « Deux vitesses » en haut de la page, entre chaque bloc avec sa durée : tu retrouves la distance totale et l’allure d’ensemble. Dix minutes à 6 km/h puis vingt à 12 km/h font 5 km, à 6:00 de moyenne, et non à 6:40 comme le ferait croire la moyenne des deux vitesses.</p>
      <p>Si ta montre et le tapis ne disent pas la même chose, garde toujours la même source d’une séance à l’autre. C’est l’évolution qui compte.</p>`)
    +journal(t,"Une séance sur tapis compte autant qu’une sortie",`<p>TITAN a un sport « tapis de course » à part, pour ne pas mélanger ces allures avec celles de la route. Écris la pente dans la note. Le <a href="/journal-course-a-pied">journal de course</a> s’essaie sans compte.</p>`,join),
  next:"allure passages piste"
};

/* ---- Braquet -------------------------------------------------------------------------------------------------------------------- */
// Wheel circumferences: CatEye's published tyre table. Everything else is teeth and multiplication.
const TYRES=[["700 × 23",2096],["700 × 25",2105],["700 × 28",2136],["700 × 32",2155],["29 × 2,1",2288]];
const COGS=[11,12,13,14,15,16,17,19,21,23,25,28,30,32,34], RINGS=[50,46,42,40,36,34,32,30];
const tyreChips=i=>TYRES.map(([n,mm])=>[n,{[i]:String(mm)}]);
const braquet={
  title:"Braquet vélo : calcul du développement et de la vitesse",
  h1:"Braquet : développement, vitesse et cadence",
  description:"50 × 11 ou 34 × 34 : calcule le développement, la vitesse à ta cadence, compare deux braquets et lis le tableau de 30 à 50 dents, pignons de 11 à 34.",
  intro:"Combien de mètres par tour de pédale, et à quelle vitesse.",
  modes:[
    ["Vitesse","braquet",null,"À cette cadence, tu roules à",tyreChips(2),"Ton pneu"],
    ["Cadence","braquet_cadence",[val("Vitesse (km/h)",30,1,120),whole("Plateau (dents)",50,10,100),whole("Pignon (dents)",17,8,90),whole("Tour de roue (mm)",2105,500,3500)],"Tu pédales à",tyreChips(3),"Ton pneu"],
    ["Comparer deux braquets","braquet_duel",[whole("Plateau 1",34,10,100),whole("Pignon 1",28,8,90),whole("Plateau 2",34,10,100),whole("Pignon 2",34,8,90),whole("Tour de roue (mm)",2105,500,3500),whole("Cadence (tr/min)",70,1,250)],"Par tour de pédale, le second avance de",[]],
  ],
  body:(t,{join})=>section("Développement en mètres, plateau par pignon",grid({id:"tableau",print:true,label:"Développement en mètres selon le plateau et le pignon, avec des pneus de 700 × 25",
      head:["Pignon",...RINGS.map(r=>r+" dents")],
      rows:COGS.map(c=>[null,[String(c),...RINGS.map(r=>fixed(r/c*2.105,2))]]),
      note:`Pour un pneu de 700 × 25, soit 2,105 m par tour de roue. Avec du 700 × 32, ajoute 2,4 %. Tours de roue : ${out("https://www.CatEye.com/data/resources/tire_guide_jp.pdf","table de CatEye")}.`}))
    +duo(section("Quel pignon pour ce col ?",`<p>Pars de ta vitesse réelle en montée, pas du matériel. À 9 km/h, garder 70 tours de pédale par minute demande un développement de ${fixed(9000/60/70,2)} m. Dans le tableau, un plateau de 34 avec un pignon de 34 donne ${fixed(2.105,2)} m, et un 34 × 28 ${fixed(34/28*2.105,2)} m : avec le second, tu tombes à ${fr(9/(34/28*2.105*.06),0)} tours par minute.</p>
      <p>Pour connaître la pente moyenne de la montée, utilise le <a href="/calcul-pente-pourcentage">calcul de pente</a>.</p>`),
      section("Deux braquets presque pareils",`<p>50 × 25 et 34 × 17 donnent exactement le même développement. Sur deux plateaux, une bonne partie des vitesses se recouvre. Le petit plateau ne sert vraiment qu’avec les grands pignons, et le grand avec les petits.</p>
      <p>Ton pneu n’est pas dans la liste ? Trace un trait au sol sous la valve, avance d’un tour de roue complet, assis sur le vélo, et mesure. C’est plus juste que n’importe quelle table, parce que la pression et ton poids comptent.</p>
      <p>Le calcul vaut pour un vélo à chaîne et cassette. Avec un moyeu à vitesses intégrées, il faut ajouter le rapport du moyeu.</p>`))
    +journal(t,"Note le braquet qui passe",`<p>Dans la montée du dimanche, écris le braquet et ce que tu as ressenti. La fois d’après, tu sauras s’il fallait plus petit. Le <a href="/suivi-velo">carnet de vélo</a> garde aussi la distance, le dénivelé et la puissance si tu la mesures.</p>`,join),
  next:"pente ftp moyenne"
};

/* ---- Temps de passage ----------------------------------------------------------------------------------------------------------- */
const splits=(d,points)=>t=>[t,[time(t),short(t/d),...points.map(p=>short(p*t/d))]];
const RACES=[
  ["marathon","Marathon",42.195,range(9000,21600,300),[5,10,15,21.0975,30,35,40],["5 km","10 km","15 km","Semi","30 km","35 km","40 km"]],
  ["semi","Semi-marathon",21.0975,range(4200,10800,150),[5,10,15,20],["5 km","10 km","15 km","20 km"]],
  ["dix","10 km",10,range(1800,4500,60),[1,2,3,5,7,8],["1 km","2 km","3 km","5 km","7 km","8 km"]],
];
const passages={
  title:"Temps de passage marathon, semi et 10 km : tableaux",
  h1:"Temps de passage sur marathon, semi et 10 km",
  description:"Entre ton objectif, obtiens tes temps à chaque borne et imprime-les en bande à glisser dans ta poche. Tableaux du marathon en 2:30 à 6:00, du semi et du 10 km.",
  intro:"Ton objectif, tes temps à chaque borne. Une bande à imprimer.",
  modes:[
    ["J’ai un chrono","passages",null,"Allure à tenir",[["10 km",{0:"10",1:"50:00",2:"1"}],["Semi",{0:"21,0975",1:"1:45:00",2:"5"}],["Marathon",{0:"42,195",1:"4:00:00",2:"5"}]]],
    ["J’ai une allure","passages_allure",[val("Distance (km)","42,195",.1,500),duration("Allure au kilomètre","5:30",60,3600),whole("Une borne tous les (km)",5,1,25)],"Ton temps d’arrivée",[["10 km",{0:"10",2:"1"}],["Semi",{0:"21,0975",2:"5"}],["Marathon",{0:"42,195",2:"5"}]]],
  ],
  band:true,
  body:(t,{join})=>`<nav class="st-index" aria-label="Tableaux">${RACES.map(([id,name])=>`<a href="#${id}">${name}</a>`).join("")}</nav>`
    +RACES.map(([id,name,d,times,points,heads])=>section(name,grid({id:id+"-tableau",name:"course-"+d,print:true,label:`Temps de passage sur ${name.toLowerCase()} selon le temps d’arrivée`,head:["Arrivée","Allure",...heads],rows:times.map(splits(d,points))}),id)).join("")
    +duo(section("Lire ta bande le jour J",`<p>Fie-toi aux panneaux de la course, pas aux bips de ta montre. Le GPS compte presque toujours un peu plus long que le parcours mesuré : si tu règles ton allure sur lui, tu arrives après ton objectif.</p>
      <p>Trente secondes de retard au premier kilomètre à cause de la foule ne se rattrapent pas au deuxième. Reviens à ton allure et laisse le temps se lisser.</p>`),
      section("Allure régulière, sauf quand ça monte",`<p>Ces temps supposent un parcours plat et une allure constante. En côte, garde ton effort et accepte un passage en retard ; la descente en rend une partie.</p>
      <p>Au marathon, le tableau ne prédit rien après le 30<sup>e</sup> kilomètre. Il te dit seulement où tu en es. Si tu passes la mi-course nettement en avance, c’est le moment de lever le pied.</p>
      <p>Tu t’entraînes sur piste ? Retrouve la même allure <a href="/temps-tour-piste">en temps au tour</a>.</p>`))
    +journal(t,"Le lendemain, regarde ta mi-course",`<p>Compare le temps au semi et le temps d’arrivée : si la seconde moitié prend dix minutes de plus, le départ était trop rapide. Note-le dans ton <a href="/journal-course-a-pied">journal de course</a>. TITAN garde aussi tes meilleurs temps sur 1, 5, 10, 21,1 et 42,2 km.</p>`,join),
  next:"allure piste record"
};

/* ---- 1RM ------------------------------------------------------------------------------------------------------------------------ */
const PCT=[95,90,85,80,75,70,65,60,50];
const LIFTS=[...range(40,140,5),...range(150,200,10)];
const force={
  title:"Calcul 1RM : ton maximum et tes charges en pourcentage",
  h1:"Calcule ton 1RM et tes charges de travail",
  description:"60 kg pour 6 répétitions donnent un maximum estimé à 70 kg. Compare deux formules, trouve la charge pour 1 à 10 répétitions et le tableau des pourcentages.",
  intro:"Une série que tu as déjà faite suffit. Pas besoin de tenter ton maximum.",
  modes:[
    ["Mon maximum","force",null,"1RM estimé",[]],
    ["La charge pour une série","force_charge",[val("Ton 1RM (kg)",100,1,1500),whole("Répétitions visées",5,1,10)],"Charge maximale pour cette série",[["3 rép.",{1:"3"}],["5 rép.",{1:"5"}],["8 rép.",{1:"8"}],["10 rép.",{1:"10"}]]],
  ],
  body:(t,{join})=>duo(section("Deux formules, deux réponses",`<p>Brzycki et Epley sont les deux équations les plus reprises. Elles donnent le même résultat à dix répétitions, et jusqu’à 4 % d’écart sur une série plus courte. Entre les deux, tu as une fourchette, pas une vérité.</p>
      <p class="st-formula">Brzycki : charge ÷ (1,0278 − 0,0278 × répétitions)<br>Epley : charge × (1 + répétitions ÷ 30)</p>
      <p>Moins tu fais de répétitions, plus l’estimation est fiable. Une ${out("https://pubmed.ncbi.nlm.nih.gov/18714230/","étude de 2008")} sur le développé couché a trouvé de meilleures prédictions sous dix répétitions. C’est pour cela que le calcul s’arrête là.</p>`),
      grid({id:"repetitions",label:"Part du maximum selon le nombre de répétitions",head:["Répétitions","Brzycki","Epley","Pour 100 kg"],
        rows:range(1,10,1).map(n=>[null,[String(n),fr(100*brzycki(n),0)+" %",fr(100/epley(n),0)+" %",fixed(100*brzycki(n),1)+" kg"]]),
        note:"Dernière colonne : la charge que donne Brzycki pour un maximum de 100 kg."}))
    +section("Tes charges, de 50 à 95 %",grid({id:"tableau",name:"max",print:true,label:"Charges en kilos selon le maximum et le pourcentage",
      head:["1RM",...PCT.map(p=>p+" %")],
      rows:LIFTS.map(m=>[m,[m+" kg",...PCT.map(p=>fr(m*p/100,1))]]),
      note:"En kilos, barre comprise. Charge avec ce que ta salle propose, en arrondissant plutôt vers le bas."}))
    +duo(section("Choisir la bonne série",`<p>Prends une série récente, menée près de l’échec avec une technique propre. S’il te restait quatre répétitions en réserve, le calcul te sous-estime. Compte la barre : 20 kg pour une barre olympique, souvent moins pour les autres.</p>
      <p>Le calcul marche mieux sur les gros mouvements comme le squat, le développé couché ou le soulevé de terre que sur des élévations latérales.</p>`),
      section("Ce chiffre n’est pas un défi",`<p>Un maximum estimé sert à régler tes séries, pas à être tenté demain. Si tu veux vraiment tester une charge lourde, fais-le avec quelqu’un pour t’assurer et après une vraie montée en charge. Une douleur n’est pas un manque de force : arrête la série.</p>
      <p>Pour suivre ta progression sans jamais tester, regarde plutôt ton <a href="/calcul-volume-musculation">volume par séance</a>.</p>`))
    +journal(t,"Retrouve ta dernière série en deux secondes",`<p>Tout part d’une série notée. Dans TITAN, le <a href="/carnet-musculation">carnet de musculation</a> garde la charge et les répétitions de chaque série, et te les remontre quand tu reprends l’exercice. Tu préfères le papier ? Prends la <a href="/modele-carnet-entrainement#fiche-musculation">fiche à imprimer</a>.</p>`,join),
  next:"volume"
};

export const own={piste,bassin,natation,barriere,tapis,braquet,passages,force};
