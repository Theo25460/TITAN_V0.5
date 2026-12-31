import {writeFileSync} from "node:fs";
import engine from "../../js/public-sports-tools.js";
import {tools,hub} from "./sports-catalogue.mjs";
import {esc,page,breadcrumbTrail,SITE} from "./public-template.mjs";
import {ecran} from "./public-images.mjs";
import {own} from "./tool-pages.mjs";

const styles=["/css/sports-tools.css?v=3"];
const all=[...tools,
  {id:"volume",path:"/calcul-volume-musculation",category:"Musculation",name:"Volume de musculation",metric:"Tonnage par série"},
  {id:"grade",path:"/suivi-escalade",category:"Escalade",name:"Cotations de bloc",metric:"Fontainebleau et V-scale"}];
const lookup=id=>all.find(t=>t.id===id);
const links=ids=>ids.split(" ").map(lookup).map(t=>`<a href="${t.path}">${esc(t.name)}</a>`).join(", ");
const suggested={
  "/suivi-velo":"ftp braquet moyenne pente", "/journal-course-a-pied":"allure passages fractionne piste",
  "/carnet-musculation":"force volume", "/calcul-volume-musculation":"force",
  "/suivi-sportif":"natation bassin tri", "/progression-sportive":"record vam",
  "/journal-entrainement":"tapis barriere", "/suivi-escalade":"grade"
};
export function toolsFor(route){
  const ids=suggested[route];
  if(!ids) return "";
  return `<nav class="pub-prose" aria-label="Calculs sportifs"><p>${ids==="grade"?"":links(ids)+", "}<a href="${hub}">Tous les outils sportifs gratuits</a></p></nav>`;
}

const FORMAT={time:"minutes et secondes, comme 5:30, ou heures, comme 1:05:30",hm:"heures et minutes, comme 2:30",int:"nombre entier",decimal:"nombre"};
const said=(kind,n)=>kind==="time"?engine.time(n):kind==="hm"?`${Math.floor(n/3600)}:${String(Math.round(n%3600/60)).padStart(2,"0")}`:n.toLocaleString("fr-FR");
/** One field. The first calculator of a page keeps the bare names (value-0, feedback), the next ones add their rank. */
function input([label,value,kind,min,max],i,{rank="",optional=false}={}){
  const error=`${label} : ${FORMAT[kind]}, de ${said(kind,min)} à ${said(kind,max)}.`;
  return `<input class="asc-input" id="value-${rank}${i}" value="${esc(value)}" inputmode="${kind==="decimal"?"decimal":"numeric"}" autocomplete="off" spellcheck="false" maxlength="14" aria-describedby="feedback${rank&&"-"+rank.slice(0,-1)}" data-kind="${kind}" data-min="${min}" data-max="${max}"${optional?" data-optional":""} data-error="${esc(error)}">`;
}
const field=(f,i,where)=>`<label>${esc(f[0])}${f[2]==="time"&&!where?.short?" (min:s ou h:min:s)":""}${input(f,i,where)}</label>`;
const join=(sport,cta)=>{
  const next=sport?"/onboarding?sport="+sport:"/onboarding";
  return `<div class="pub-cta"><a class="asc-btn asc-btn-primary" href="${next}">${cta}</a><a class="pub-link" href="/login?mode=signup&amp;next=${encodeURIComponent(next)}">Créer un compte gratuit</a></div>`;
};
function calculator(t){
  const [main,...rows]=engine.formulas[t.id](t.fields.map(([,v,...rest])=>engine.parseField(v,...rest)));
  const crumb=breadcrumbTrail(t.path,t.name,[hub,"Outils sportifs"]);
  const body=`<article class="pub-wrap st">${crumb.html}
    <h1>${esc(t.title)}</h1><p class="st-intro">${esc(t.intro)}</p>
    <div class="st-calc" data-sport-tool="${t.id}">
      <div data-fields hidden><div class="st-fields">${t.fields.map(field).join("")}</div>
        <p id="feedback" data-feedback role="status"></p><button type="button" data-reset>Rétablir l’exemple</button>
      </div>
      <div class="st-result"><h2 id="metric">${t.metric}</h2><output aria-labelledby="metric" for="${t.fields.map((_,i)=>"value-"+i).join(" ")}">${esc(main)}</output>
        <dl tabindex="0" aria-label="Détail du calcul">${rows.map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>
      </div>
    </div>
    <noscript>Le résultat affiché correspond à l’exemple ci-dessous. Active JavaScript pour changer les valeurs.</noscript>
    <p class="pub-fine">Le calcul est gratuit, sans compte, et se fait sur cet appareil. Tes valeurs ne sont ni envoyées ni ajoutées au journal.</p>
    <div class="st-notes"><div><h2>Comment retrouver ce résultat ?</h2><p>${esc(t.how)}</p><p>${esc(t.example)}</p>
      <h2>${esc(t.question)}</h2><p>${esc(t.answer)}</p></div>
      <aside><h2>Dans ton journal TITAN Ascent</h2>${ecran(t.path,{sport:t.sport})}<p>${esc(t.tip)}</p>
      <p>Essaie le <a href="${t.guide}">${t.guideName}</a> sans compte. Tu peux ensuite créer ton compte gratuit pour retrouver tes séances.</p>
      ${join(t.id==="tapis"?"treadmill":t.sport,t.cta)}</aside></div>
    <nav class="st-next" aria-label="Autres calculs">${links(t.more)}, <a href="${hub}">Tous les outils</a></nav></article>`;
  writeFileSync(t.path.slice(1)+".html",page({route:t.path,title:t.title+" | TITAN",description:t.intro,body,breadcrumb:crumb,styles,scripts:["/js/public-sports-tools.js?v=2"]}));
}
/** One calculator of a page that has several. Only the first is shown without JavaScript, with its worked example. */
function panel(t,page,[,id,fields,metric,chips,about="Exemples"],n){
  const rank=n?n+"-":"", end=n?"-"+n:"", plan=id==="barriere_plan"?page.plan:null, own=fields||(plan?plan.fields:t.fields), where={rank,short:true};
  let i=own.length;
  const posts=plan?Array.from({length:plan.rows},(_,row)=>plan.cells.map(([label,kind,min,max],c)=>[`${label}, poste ${row+1}`,String(plan.values[row]?.[c]??""),kind,min,max])):[];
  const typed=[...own,...posts.flat()].map(([,v,...rest])=>v===""?null:engine.parseField(v,...rest));
  const [main,...rows]=engine.formulas[id](typed);
  const grid=plan?`<div class="st-posts" role="group" aria-label="Postes de contrôle">${posts.map((row,r)=>`<div data-row${plan.values[r]?"":" hidden"}>${row.map(f=>`<label><span class="st-cell">${f[0].replace(/, poste \d+$/,`<span class="sr-only">$&</span>`)}</span>${input(f,i++,{rank,optional:true})}</label>`).join("")}</div>`).join("")}</div>
        <button type="button" data-more>Ajouter un poste</button>`:"";
  return `<div class="st-calc${plan?" is-plan":""}" data-sport-tool="${id}"${n?" hidden":""}>
      <div data-fields hidden>${chips.length?`<div class="st-chips" role="group" aria-label="${about}"><span aria-hidden="true">${about}</span>${chips.map(([name,set])=>`<button type="button" data-set="${esc(JSON.stringify(set))}">${name}</button>`).join("")}</div>`:""}
        <div class="st-fields">${own.map((f,k)=>field(f,k,where)).join("")}</div>${grid}
        <p id="feedback${end}" class="st-hint" data-feedback role="status"></p>
      </div>
      <div class="st-result"><h2 id="metric${end}">${metric}</h2><output aria-labelledby="metric${end}">${esc(main)}</output>
        <dl tabindex="0" aria-label="Détail du calcul">${rows.map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>
        <div class="st-do" data-script hidden><button type="button" data-copy>Copier</button>${page.band||plan?`<button type="button" data-print hidden>Imprimer</button>`:""}<button type="button" data-reset>Rétablir l’exemple</button></div>
      </div>
    </div>`;
}
function ownPage(t){
  const p=own[t.id], crumb=breadcrumbTrail(t.path,t.name,[hub,"Outils sportifs"]);
  const body=`<article class="pub-wrap st st-own">${crumb.html}
    <h1>${p.h1}</h1><p class="st-intro">${p.intro}</p>
    <div class="st-modes" data-modes role="radiogroup" aria-label="Que veux-tu calculer ?" hidden>${p.modes.map(([name],n)=>`<label><input type="radio" name="mode"${n?"":" checked"}><span>${name}</span></label>`).join("")}</div>
    ${p.modes.map((m,n)=>panel(t,p,m,n)).join("\n    ")}
    <noscript><p class="pub-fine">Active JavaScript pour entrer tes valeurs. Les tableaux, eux, sont complets.</p></noscript>
    ${p.body(t,{join})}
    <nav class="st-next" aria-label="Autres calculs">${links(p.next)}, <a href="${hub}">Tous les outils</a></nav></article>`;
  // A figure stays on the line of its unit, and 3 800 is one number.
  const whole=body.replace(/(<output[^>]*)?>[^<]+/g,(text,result)=>result?text:text.replace(/(\d) (?=\d{3}(?!\d))/g,"$1\u202f").replace(/(\d) (?=(?:m|km|kg|km\/h|dents|%)(?![\p{L}]))/gu,"$1\u00a0"));
  writeFileSync(t.path.slice(1)+".html",page({route:t.path,title:p.title+" | TITAN",description:p.description,body:whole,breadcrumb:crumb,styles,scripts:["/js/public-sports-tools.js?v=2"]}));
}
tools.forEach(t=>(own[t.id]?ownPage:calculator)(t));
const groups=[...new Set(all.map(t=>t.category))];
const sorted=groups.map(label=>all.filter(t=>t.category===label));
const breadcrumb=breadcrumbTrail(hub,"Outils sportifs");
const body=`<article class="pub-wrap st">${breadcrumb.html}<h1>${all.length} outils sportifs gratuits</h1>
  <p class="st-intro">Prépare tes temps de passage, compare deux braquets ou fais le point après ta séance. Choisis ton sport et modifie les valeurs de l’exemple, sans créer de compte.</p>
  <nav class="st-index" aria-label="Choisir un sport">${groups.map((label,i)=>`<a href="#${sorted[i][0].id}">${label}</a>`).join("")}</nav>
  ${sorted.map(group=>`<section class="st-group" id="${group[0].id}"><h2>${group[0].category}</h2><ul>${group.map(t=>`<li><a href="${t.path}"><strong>${esc(t.name)}</strong><span>${esc(t.metric)}</span></a></li>`).join("")}</ul></section>`).join("")}
  <section class="st-close">${ecran(hub)}<h2>Quel calcul pour un 10 km en 50 minutes ?</h2>
  <p>Avec l’<a href="/calcul-allure-course">allure</a>, tu obtiens 5 minutes par kilomètre. Les <a href="/temps-passage-course">temps de passage</a> donnent un repère à mi-course, 25 minutes au cinquième kilomètre. Sur une <a href="/temps-tour-piste">piste de 400 m</a>, le même rythme correspond à un tour en 2 minutes.</p>
  <h2>Un journal pour tes différents sports</h2><p>Le lundi, tu notes les charges de chaque série. Le samedi, tu veux retrouver ton dernier temps sur 10 km. Le <a href="/journal-entrainement">journal multisport</a> réunit les deux séances et garde les unités propres à chaque discipline. Tu préfères écrire à la main ? Prends un <a href="/modele-carnet-entrainement">modèle à imprimer</a>.</p>
  <p>Les calculs restent ici. Pour conserver une trace, saisis la séance réalisée dans TITAN Ascent. L’enregistrement et le suivi de tes records sont gratuits. <a href="/titan-plus">TITAN+</a> est facultatif et permet notamment de comparer jusqu’à 26 semaines d’entraînement.</p>${join(null,"Essayer le journal")}</section></article>`;
writeFileSync(hub.slice(1)+".html",page({route:hub,title:"Outils sportifs gratuits · Course, vélo, natation et musculation",description:"Calcule une allure, tes passages en course, ta FTP à vélo ou ton volume de musculation. Des exemples modifiables sans inscription avec TITAN Ascent.",body,breadcrumb,styles,
  schema:[{"@type":"ItemList",itemListElement:sorted.flat().map((t,i)=>({"@type":"ListItem",position:i+1,name:t.name,url:SITE+t.path}))}]}));
