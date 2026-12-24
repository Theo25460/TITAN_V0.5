/* V1.5.4 — Quêtes entre les mondes. The notebook of clues, on the Rencontres page of every world. Server-owned:
   titan_adventure_quests_v1 lists the chains and the clues the account holds (each with its origin, state and destination),
   titan_adventure_quest_action_v1 starts a chain, links its clue, records the manner once, resolves the next encounter. Nothing
   optimistic, nothing stored on the device but the manner selected before its confirmation. No XP, no credits, no effort. */
(function(root){
 'use strict';
 let owner=null,generation=0,api=true,payload=null,pending=null; const selection=new Map(),notice=new Map(),hosts=new Set();
 const esc=s=>root.titanEsc(String(s??''));
 const UI=()=>root.TitanUI,ecrire=x=>UI().ecrire(root.TitanCarte.accorder(x));
 const bt=(libelle,attrs,{genre='principal',inactif=false}={})=>UI().bouton({libelle,genre,inactif,attrs});
 const reponse=(titre,texte,attrs,choisie=false)=>`<button type="button" class="cr-reponse${choisie?' choisie':''}"${UI().attributs(attrs)}><span class="t-ligne">${ecrire(titre)}</span>${texte?`<span class="t-secondaire">${ecrire(texte)}</span>`:''}</button>`;
 const T=(cle,v)=>UI().texte(`aventure.rencontres.${cle}`,v);
 const Q=()=>root.TitanAdventureQuests;
 const currentOwner=()=>root.state?.user?.id;
 const isGuest=id=>!id||String(id).startsWith('guest_');
 const missing=error=>error?.code==='PGRST202'||/Could not find the function/.test(error?.message||'');
 const message=e=>(e?.message==='AUTH_REQUIRED'?'Reconnecte-toi pour retrouver ton carnet.':Q()?.errorText(e?.message))||'Le carnet est indisponible pour le moment. Tes indices sont conservés.';
 const empty=id=>({contract:1,owner:id,chains:[],clues:[]});
 function reset(){owner=null;generation++;payload=null;pending=null;selection.clear();notice.clear();
  document.querySelectorAll('[data-quest-host]').forEach(el=>el.replaceChildren());}
 async function rpc(name,params,token){
  let timer;
  try{return await Promise.race([root.titanClient.rpc(name,params).setHeader('Authorization',`Bearer ${token}`),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('RPG_TIMEOUT')),15000);})]);}
  finally{clearTimeout(timer);}
 }
 async function call(chain=null,action=null,answer=null,manner=null){
  const id=currentOwner();if(isGuest(id))throw Error('AUTH_REQUIRED');
  if(owner!==id){payload=null;selection.clear();notice.clear();owner=id;generation++;}
  if(action&&root.navigator?.onLine===false)throw Error('RPG_OFFLINE');
  // Server without the V1.5.4 migration: no notebook and no map access, nothing breaks.
  if(!api){if(action)throw Error('QUEST_UNAVAILABLE');return (payload=empty(id));}
  const epoch=generation,session=(await root.titanClient?.auth.getSession())?.data?.session;
  if(session?.user?.id!==id||currentOwner()!==id)throw Error('AUTH_REQUIRED');
  const {data,error}=await rpc(action?'titan_adventure_quest_action_v1':'titan_adventure_quests_v1',
   action?{p_chain:chain,p_action:action,p_answer:answer,p_manner:manner}:{},session.access_token);
  if(error){if(missing(error)){api=false;if(action)throw Error('QUEST_UNAVAILABLE');return (payload=empty(id));}throw Error(error.message);}
  if(epoch!==generation||currentOwner()!==id||data?.owner!==id||!Array.isArray(data?.chains)||!Array.isArray(data?.clues))throw Error('ACCOUNT_CHANGED');
  payload=data;return data;
 }
 /** The notebook, read once per page and owner. */
 function load({fresh=false}={}){
  const id=currentOwner();if(isGuest(id))return Promise.resolve(empty(id));
  if(!fresh&&payload&&owner===id)return Promise.resolve(payload);
  if(!pending)pending=call().finally(()=>{pending=null;});
  return pending;
 }
 const item=id=>payload?.chains?.find(c=>c.id===id)||null;
 function chainHtml(v){
  if(v.state==='unknown')return `<article class="cr-bloc" id="${esc(`quete-${v.id}`)}" tabindex="-1" data-quest-chain="${esc(v.id)}" data-quest-state="unknown"><h3 class="t-section">${ecrire(v.title)}</h3><p class="t-texte">${ecrire(v.text)}</p></article>`;
  const a=v.action,fb=v.feedback;
  let body='';
  if(v.state==='locked')body=`<p class="t-secondaire">${ecrire(v.opensTitle)}</p>${v.opens.map(o=>UI().rangee({titre:o.name,detail:o.how[0].toLocaleUpperCase("fr")+o.how.slice(1),attrs:{'data-quest-opens':o.id}})).join('')}`;
  else if(v.clue)body=`<p class="t-texte" data-quest-entry="${esc(v.clue.id)}">${ecrire(v.clue.text)}</p>`;
  if(fb)body+=`<p class="t-texte cr-retour" data-quest-feedback="${fb.correct?'right':'wrong'}">${ecrire(fb.text)}</p>`;
  if(a?.kind==='start')body+=bt(a.label,{'data-quest-action':'start','data-quest-id':v.id});
  if(a?.kind==='link')body+=`<p class="t-secondaire">${ecrire(a.title)}</p>${v.attemptsText?`<p class="t-secondaire" data-quest-attempts>${ecrire(v.attemptsText)}</p>`:''}<div class="cr-reponses" role="group" aria-label="${esc(a.title)}">${a.marks.map(m=>reponse(m.label,m.text,{'data-quest-action':'link','data-quest-id':v.id,'data-quest-answer':m.id,'data-quest-mark':m.id},m.last)).join('')}</div>`;
  if(v.scene)body+=`<div data-quest-scene><p class="t-ligne">${ecrire(v.scene.name)}</p><p class="t-texte">${ecrire(v.scene.story)}</p></div>`;
  if(a?.kind==='choose'){
   if(a.confirm){const m=v.manners.find(x=>x.id===a.confirm.id);body+=`<div class="cr-bloc" data-confirmer role="group" aria-labelledby="${esc(`quete-${v.id}-confirm`)}"><h4 class="t-section" id="${esc(`quete-${v.id}-confirm`)}">${ecrire(a.confirm.title)}</h4><div class="cr-reponse" data-quest-manner="${esc(a.confirm.id)}"><span class="t-ligne">${ecrire(m?.label)}</span><span class="t-secondaire">${ecrire(m?.reveals)}</span></div><p class="t-texte">${ecrire(a.confirm.body)}</p>
    ${bt(a.confirm.label,{'data-quest-action':'choose','data-quest-id':v.id,'data-quest-manner':a.confirm.id})}${bt(a.confirm.back,{'data-quest-action':'back','data-quest-id':v.id},{genre:'texte'})}</div>`;}
   else body+=`<p class="t-secondaire">${ecrire(a.title)}</p><div class="cr-reponses" role="group" aria-label="${esc(a.title)}">${v.manners.map(m=>reponse(m.label,m.reveals,{'data-quest-action':'select','data-quest-id':v.id,'data-quest-manner':m.id})).join('')}</div>`;
  }
  if(v.encounter){
   const e=v.encounter;
   body+=`<p class="t-secondaire" data-quest-chosen>${ecrire(v.chosen)}</p><div class="cr-bloc" data-quest-encounter="${esc(v.manner)}"><p class="t-ligne">${ecrire(e.name)}</p><p class="t-texte">${ecrire(e.ready?e.story:e.teaser)}</p>
   ${v.state==='resolved'?'':`${e.ready?'':`<p class="t-secondaire" data-quest-progress>${ecrire(e.waiting)}</p>`}${bt(a?.label,{'data-quest-action':'resolve','data-quest-id':v.id},{inactif:!a?.ready})}`}</div>`;
  }
  if(v.outcome)body+=`<div data-quest-outcome="${esc(v.outcome.id)}"><p class="t-ligne">${ecrire(v.outcome.name)}</p><p class="t-texte">${ecrire(v.outcome.text)}</p></div>`;
  const n=notice.get(v.id);
  return `<article class="cr-bloc" id="${esc(v.anchor)}" tabindex="-1" data-quest-chain="${esc(v.id)}" data-quest-state="${esc(v.state)}" aria-labelledby="${esc(`${v.anchor}-title`)}">
   <h3 class="t-section" id="${esc(`${v.anchor}-title`)}">${ecrire(v.title)}</h3><p class="t-secondaire" data-quest-state-label>${ecrire(v.stateLabel)}</p><p class="t-texte">${ecrire(v.intro)}</p>
   ${body}${n?`<p class="t-texte cr-retour" data-quest-notice>${ecrire(n)}</p>`:''}</article>`;
 }
 /** Les indices tenus, chacun mène à sa piste ; puis les pistes. Rien tant que ce serveur n'en a aucune. */
 function notebookHtml(){
  const n=Q().notebook(payload,'fr',Object.fromEntries(selection));
  if(!n.chains.length)return '';
  return `<div class="cr-bloc"><h2 class="t-titre" id="indices-title" tabindex="-1">${ecrire(n.title)}</h2>
   ${n.clues.length?`<div data-indices>${n.clues.map(c=>UI().rangee({titre:c.name,detail:c.text,complement:c.stateLabel,action:true,attrs:{'data-quest-clue':c.id,'data-clue-state':c.state,'data-quest-goto':`quete-${c.chain}`}})).join('')}</div>`:`<p class="t-secondaire" data-quest-empty>${ecrire(n.empty)}</p>`}
   ${n.chains.map(chainHtml).join('')}<p role="status" class="hors-ecran" data-quest-status></p></div>`;
 }
 function paint(){
  for(const host of [...hosts]){if(!host.isConnected){hosts.delete(host);continue;}if(host.dataset.owner===currentOwner())host.innerHTML=payload?notebookHtml():'';}
  root.dispatchEvent(new CustomEvent('titan:carnet-updated'));
 }
 function focus(anchor){
  const el=document.getElementById(anchor)||document.getElementById('indices');if(!el)return;
  el.scrollIntoView({block:'start'});(anchor==='indices'?document.getElementById('indices-title'):el)?.focus({preventScroll:true});
 }
 function bind(host){
  if(host.dataset.bound)return;host.dataset.bound='true';
  host.addEventListener('click',async event=>{
   const goto=event.target.closest('[data-quest-goto]');if(goto){focus(goto.dataset.questGoto);return;}
   const button=event.target.closest('[data-quest-action]');if(!button||button.disabled||host.getAttribute('aria-busy')==='true')return;
   const id=button.dataset.questId,act=button.dataset.questAction,anchor=`quete-${id}`;
   // Choosing a manner is local until the explicit confirmation; nothing is sent.
   if(act==='select'||act==='back'){if(act==='select')selection.set(id,button.dataset.questManner);else selection.delete(id);notice.delete(id);paint();
    document.getElementById(anchor)?.querySelector(act==='select'?'[data-quest-action="choose"]':'[data-quest-action="select"]')?.focus();return;}
   host.setAttribute('aria-busy','true');host.querySelectorAll('button').forEach(b=>b.disabled=true);
   const requested=act==='choose'?button.dataset.questManner:null;
   try{
    const data=await call(id,act,act==='link'?[button.dataset.questAnswer]:null,requested);
    selection.delete(id);notice.set(id,act==='choose'?Q().conflict(requested,data.chains.find(c=>c.id===id)):'');paint();
    const el=document.getElementById(anchor),text=el?.querySelector('[data-quest-feedback],[data-quest-outcome] p,[data-quest-encounter] p')?.textContent||'';
    const status=host.querySelector('[data-quest-status]');if(status)status.textContent=[notice.get(id),text].filter(Boolean).join(' ');
    el?.focus({preventScroll:true});
   }catch(e){
    selection.delete(id);notice.set(id,message(e));paint();
    const status=host.querySelector('[data-quest-status]');if(status)status.textContent=notice.get(id);
    document.getElementById(anchor)?.focus({preventScroll:true});
   }finally{host.setAttribute('aria-busy','false');}
  });
 }
 async function mount(host,world){
  if(!Q())return;
  const id=currentOwner();
  if(!host)return;
  host.dataset.owner=id||'';host.dataset.world=world;
  if(isGuest(id)){host.replaceChildren();return;}
  hosts.add(host);bind(host);
  paint();
  try{await load();}catch(e){host.innerHTML=`<p class="t-texte" role="status">${ecrire(message(e))}</p>`;return;}
  paint();
  // Arrival on a chain (/adventure?world=forge#quete-atelier-oublie) or on the notebook (#indices): it is the first thing shown.
  const hash=root.location?.hash||'';
  if(host&&/^#(indices|quete-[a-z0-9-]+)$/.test(hash)&&!host.dataset.arrived&&document.getElementById(hash.slice(1))){host.dataset.arrived='true';focus(hash.slice(1));}
 }
 // Back online (or another device moved the chain meanwhile): re-read the canonical server state, never replay an action.
 async function resume(){
  try{await load({fresh:true});}catch{return;}
  for(const [k,v] of notice)if(v===message({message:'RPG_OFFLINE'}))notice.delete(k);
  paint();
 }
 /** Une piste attend un geste : le Carnet le montre par un point. Vrai seulement si la page a déjà lu les pistes. */
 const pret=()=>owner===currentOwner()&&Boolean(payload?.chains?.length)&&Q().notebook(payload,'fr',{}).chains.some(v=>v.state!=='locked'&&v.action&&(v.action.kind!=='resolve'||v.action.ready));
 root.TitanQuestPanel={mount,reset,resume,load,item,pret};
 root.addEventListener('titan:account-changing',reset);root.addEventListener('online',resume);
})(window);
