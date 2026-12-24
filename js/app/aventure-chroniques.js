/* V1.5.5 — Chroniques et aventures rejouables. The chronicle of a world's first arc (Carnet view, #chroniques) and the new run of
   an arc already achieved. Server-owned: titan_adventure_chronicles_v1 returns every run (run 1 read from the facts of the arcs,
   the new runs from their own table), titan_adventure_chronicle_action_v1 starts, chooses, advances, solves, resolves or abandons
   the single active run. Nothing optimistic, nothing stored on the device but the route or answer selected before its explicit
   confirmation. No XP, no credits, no reward. Offline: nothing is sent; back online, the server state is read again. */
(function(root){
 'use strict';
 let owner=null,generation=0,api=true,payload=null,pending=null;
 const selection=new Map(),notice=new Map(),opened=new Set(),readSent=new Set(),abandoning=new Set(),hosts=new Set();
 const esc=s=>root.titanEsc(String(s??''));
 const UI=()=>root.TitanUI,ecrire=x=>UI().ecrire(root.TitanCarte.accorder(x));
 const bt=(libelle,attrs,{genre='principal',inactif=false}={})=>UI().bouton({libelle,genre,inactif,attrs});
 const reponse=(titre,texte,attrs,choisie=false)=>`<button type="button" class="cr-reponse${choisie?' choisie':''}"${UI().attributs(attrs)}><span class="t-ligne">${ecrire(titre)}</span>${texte?`<span class="t-secondaire">${ecrire(texte)}</span>`:''}</button>`;
 const T=(cle,v)=>UI().texte(`aventure.rencontres.${cle}`,v);
 const C=()=>root.TitanAdventureChronicles;
 const currentOwner=()=>root.state?.user?.id;
 const isGuest=id=>!id||String(id).startsWith('guest_');
 const missing=error=>error?.code==='PGRST202'||/Could not find the function/.test(error?.message||'');
 const message=e=>(e?.message==='AUTH_REQUIRED'?'Reconnecte-toi pour retrouver tes chroniques.':C()?.errorText(e?.message))||'Les chroniques sont indisponibles pour le moment. Tes parties sont conservées.';
 const empty=id=>({contract:1,owner:id,rules:1,arcs:[]});
 function reset(){owner=null;generation++;payload=null;pending=null;selection.clear();notice.clear();opened.clear();readSent.clear();abandoning.clear();
  document.querySelectorAll('[data-chronicle-host]').forEach(el=>el.replaceChildren());}
 async function rpc(name,params,token){
  let timer;
  try{return await Promise.race([root.titanClient.rpc(name,params).setHeader('Authorization',`Bearer ${token}`),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('RPG_TIMEOUT')),15000);})]);}
  finally{clearTimeout(timer);}
 }
 async function call(world=null,action=null,params={}){
  const id=currentOwner();if(isGuest(id))throw Error('AUTH_REQUIRED');
  if(owner!==id){payload=null;selection.clear();notice.clear();opened.clear();readSent.clear();abandoning.clear();owner=id;generation++;}
  if(action&&root.navigator?.onLine===false)throw Error('RPG_OFFLINE');
  // Server without the V1.5.5 migration: no chronicle and no replay, nothing breaks.
  if(!api){if(action)throw Error('CHRONICLE_UNAVAILABLE');return (payload=empty(id));}
  const epoch=generation,session=(await root.titanClient?.auth.getSession())?.data?.session;
  if(session?.user?.id!==id||currentOwner()!==id)throw Error('AUTH_REQUIRED');
  const {data,error}=await rpc(action?'titan_adventure_chronicle_action_v1':'titan_adventure_chronicles_v1',
   action?{p_world:world,p_action:action,p_run:params.run??null,p_route:params.route??null,p_step:params.step??null,p_answer:params.answer??null}:{},session.access_token);
  if(error){if(missing(error)){api=false;if(action)throw Error('CHRONICLE_UNAVAILABLE');return (payload=empty(id));}throw Error(error.message);}
  if(epoch!==generation||currentOwner()!==id||data?.owner!==id||!Array.isArray(data?.arcs))throw Error('ACCOUNT_CHANGED');
  payload=data;return data;
 }
 /** The chronicle, read once per page and owner. */
 function load({fresh=false}={}){
  const id=currentOwner();if(isGuest(id))return Promise.resolve(empty(id));
  if(!fresh&&payload&&owner===id)return Promise.resolve(payload);
  if(!pending)pending=call().finally(()=>{pending=null;});
  return pending;
 }
 const sel=world=>selection.get(world)||{};
 function actionHtml(world,r){
  const a=r.action;if(!a)return '';
  // Un seul compteur, comme partout : ce qui manque le plus pour la suite.
  const partie=payload?.arcs?.find(x=>x.world===world)?.runs?.find(x=>x.run===r.run),cible=partie?.steps?.find(x=>x.kind===partie.state);
  if(cible)a.manque=root.TitanRpgPanel.reste({effort:partie.effortSince,days:partie.daysSince,effortTarget:cible.effortTarget,daysTarget:cible.daysTarget});
  if(a.kind==='choose'){
   if(!a.confirm)return `<p class="t-ligne">${ecrire(a.title)}</p><div class="cr-reponses" role="group" aria-label="${esc(a.title)}">${a.routes.map(x=>reponse(x.label,x.played?`${x.reveals} (${x.tag})`:x.reveals,{'data-chronicle-action':'select','data-chronicle-route':x.id})).join('')}</div>`;
   const x=a.routes.find(y=>y.id===a.confirm.id);
   return `<div class="cr-bloc" data-confirmer role="group" aria-labelledby="chronique-confirm-${esc(world)}"><h3 class="t-section" id="chronique-confirm-${esc(world)}">${ecrire(a.confirm.title)}</h3><div class="cr-reponse"><span class="t-ligne">${ecrire(x?.label)}</span><span class="t-secondaire">${ecrire(x?.reveals)}</span></div><p class="t-texte">${ecrire(a.confirm.body)}</p>
    ${bt(a.confirm.label,{'data-chronicle-action':'choose','data-chronicle-route':a.confirm.id})}${bt(a.confirm.back,{'data-chronicle-action':'back'},{genre:'texte'})}</div>`;
  }
  const suite=(x,act,attrs={})=>`${x.ready?'':`<p class="t-secondaire" data-chronicle-progress>${ecrire(x.manque)}</p>`}${bt(x.label,{'data-chronicle-action':act,...attrs},{inactif:!x.ready})}${x.ready?'':bt(C().t('refresh'),{'data-chronicle-action':'sync'},{genre:'texte'})}`;
  if(a.kind==='advance')return `<div class="cr-bloc" data-chronicle-step="${esc(a.step)}" data-etape><p class="t-ligne">${ecrire(a.name)}</p><p class="t-texte">${ecrire(a.teaser)}</p>${suite(a,'advance',{'data-chronicle-step':a.step})}</div>`;
  if(a.kind==='resolve')return `<div class="cr-bloc" data-chronicle-step="resolve" data-etape><p class="t-ligne">${ecrire(a.name)}</p><p class="t-texte cr-retour" data-chronicle-feedback="right">${ecrire(a.feedback.text)}</p>${suite(a,'resolve')}</div>`;
  if(a.kind==='solve'){
   const chosen=sel(world).answer||[],complet=a.slots.every((_,i)=>chosen[i]);
   return `<div class="cr-bloc" data-chronicle-step="prepare" data-etape><p class="t-texte">${ecrire(a.text)}</p>${a.attempts?`<p class="t-secondaire" data-chronicle-attempts>${ecrire(a.attempts)}</p>`:''}
    ${a.feedback?`<p class="t-texte cr-retour" data-chronicle-feedback="wrong">${ecrire(a.feedback.text)}</p>`:''}
    ${a.slots.map((sl,i)=>`<fieldset class="cr-case" data-chronicle-slot="${esc(sl.id)}"><legend class="t-ligne">${ecrire(sl.label)}</legend><div class="cr-jetons">${sl.tokens.map(tk=>UI().filtre({libelle:tk.name,actif:chosen[i]===tk.id,attrs:{'data-chronicle-action':'pick','data-chronicle-slot-index':i,'data-chronicle-token':tk.id}})).join('')}</div></fieldset>`).join('')}
    ${complet?'':`<p class="t-secondaire">${ecrire(a.incomplete)}</p>`}${bt(a.submit,{'data-chronicle-action':'solve'},{inactif:!complet})}</div>`;
  }
  return '';
 }
 /** Une partie : son titre ouvre ou ferme son récit. La partie en cours est toujours ouverte. */
 function runHtml(world,r,last){
  const open=r.active||opened.has(`${world}:${r.run}`)||(last&&!opened.has(`${world}:closed:${r.run}`)),id=`partie-${world}-${r.run}`;
  const entries=r.entries.length?`<ol class="cr-recits">${r.entries.map(e=>`<li data-chronicle-entry="${esc(e.kind)}"><time class="t-secondaire" datetime="${esc(e.at)}">${ecrire(e.date)}</time><p class="t-ligne">${ecrire(e.title)}</p>${e.text?`<p class="t-texte">${ecrire(e.text)}</p>`:''}</li>`).join('')}</ol>`:`<p class="t-secondaire">${ecrire(r.empty)}</p>`;
  const abandon=r.abandon?(abandoning.has(world)?`<div class="cr-bloc" data-confirmer role="group" aria-labelledby="chronique-abandon-${esc(world)}"><h3 class="t-section" id="chronique-abandon-${esc(world)}">${ecrire(r.abandon.title)}</h3><p class="t-texte">${ecrire(r.abandon.body)}</p>
    ${bt(r.abandon.confirm,{'data-chronicle-action':'abandon','data-chronicle-run':r.run},{genre:'danger'})}${bt(r.abandon.back,{'data-chronicle-action':'keep'},{genre:'texte'})}</div>`
    :bt(r.abandon.label,{'data-chronicle-action':'ask-abandon'},{genre:'texte'})):'';
  return `<div class="cr-partie" id="${esc(id)}" data-chronicle-run="${r.run}" data-chronicle-kind="${esc(r.kind)}" data-chronicle-state="${esc(r.active?'active':r.state)}">
   <button type="button" class="lig" data-partie-ouvrir="${r.run}" aria-expanded="${open}" aria-controls="${esc(id)}-recit"><span class="c"><span class="t-ligne">${ecrire(r.heading)}</span><span class="t-secondaire">${ecrire(r.label)}, <span data-chronicle-state-label>${ecrire(r.stateLabel)}</span></span></span>${UI().icone(open?'up':'chevronDown')}</button>
   <div class="cr-bloc" id="${esc(id)}-recit"${open?'':' hidden'}>${r.unknown?`<p class="t-texte">${ecrire(r.unknownText)}</p>`:''}${entries}${actionHtml(world,r)}${abandon}</div></div>`;
 }
 function chronicleHtml(world){
  const v=C().view(payload,world,'fr',{},sel(world));
  const n=notice.get(world),tete=`<h2 class="t-titre" id="chroniques-title" tabindex="-1">${ecrire(v.title)}</h2>`;
  if(v.state==='empty')return `<div class="cr-bloc">${tete}<p class="t-secondaire" data-chronicle-empty>${ecrire(v.empty)}</p></div>`;
  return `<div class="cr-bloc">${tete}<p class="t-section">${ecrire(v.arcTitle)}</p><p class="t-texte" data-chronicle-active>${ecrire(v.active)}</p>
   ${v.discovered.length?`<ul data-decouvertes aria-label="${esc(v.discoveredTitle)}">${v.discovered.map(d=>`<li class="t-secondaire" data-chronicle-discovered="${esc(d.route)}" data-scene="${d.scene}" data-outcome="${d.outcome}">${ecrire(d.text)}</li>`).join('')}</ul>`:''}
   <div>${v.runs.map((r,i)=>runHtml(world,r,i===v.runs.length-1)).join('')}</div>
   ${v.start?`<p class="t-secondaire" data-chronicle-regle>${ecrire(C().t('rules'))}</p>${bt(v.start.label,{'data-chronicle-action':'start'},{genre:'second'})}`:v.locked?`<p class="t-secondaire" data-chronicle-locked>${ecrire(v.locked)}</p>`:''}
   ${n?`<p class="t-texte cr-retour" data-chronicle-notice>${ecrire(n)}</p>`:''}<p role="status" class="hors-ecran" data-chronicle-status></p></div>`;
 }
 function paint(){
  for(const host of [...hosts]){
   if(!host.isConnected){hosts.delete(host);continue;}
   if(host.dataset.owner!==currentOwner())continue;
   // Nothing at all without a journey in this world or without the V1.5.5 server.
   const has=payload?.arcs?.some(a=>a.world===host.dataset.world);
   host.hidden=!has;host.innerHTML=has?chronicleHtml(host.dataset.world):'';
  }
 }
 function focus(id){
  const el=document.getElementById(id)||document.getElementById('chroniques');if(!el)return;
  el.scrollIntoView({block:'start'});
  (el.id==='chroniques'?document.getElementById('chroniques-title'):el.querySelector('[data-partie-ouvrir]')||el)?.focus({preventScroll:true});
 }
 // Measurement only: a story reopened. Never blocks, never retried, nothing changes in the game.
 function read(world,run){
  const k=`${world}:${run}`;if(readSent.has(k)||root.navigator?.onLine===false)return;readSent.add(k);
  call(world,'read',{run}).then(()=>{}).catch(()=>{});
 }
 function bind(host){
  if(host.dataset.bound)return;host.dataset.bound='true';
  // A story reopened by the player (a tap on its heading, not a render): remembered for this page, and measured once.
  host.addEventListener('click',event=>{
   const tete=event.target.closest('[data-partie-ouvrir]');if(!tete)return;
   const world=host.dataset.world,run=Number(tete.dataset.partieOuvrir),ouvre=tete.getAttribute('aria-expanded')!=='true',partie=tete.closest("[data-chronicle-run]");
   if(ouvre){opened.add(`${world}:${run}`);opened.delete(`${world}:closed:${run}`);if(partie.dataset.chronicleState!=='active')read(world,run);}
   else{opened.delete(`${world}:${run}`);opened.add(`${world}:closed:${run}`);}
   tete.setAttribute('aria-expanded',String(ouvre));partie.querySelector('.cr-bloc').hidden=!ouvre;
   tete.querySelector('.i')?.replaceWith(document.createRange().createContextualFragment(UI().icone(ouvre?'up':'chevronDown')));
  });
  host.addEventListener('click',async event=>{
   const button=event.target.closest('[data-chronicle-action]');if(!button||button.disabled||host.getAttribute('aria-busy')==='true')return;
   const world=host.dataset.world,act=button.dataset.chronicleAction,s={...sel(world)};
   // Local until the explicit confirmation: nothing is sent.
   if(['select','back','pick','ask-abandon','keep'].includes(act)){
    if(act==='select')s.route=button.dataset.chronicleRoute;
    if(act==='back')delete s.route;
    if(act==='pick'){const a=[...(s.answer||[])];a[Number(button.dataset.chronicleSlotIndex)]=button.dataset.chronicleToken;s.answer=a;}
    if(act==='ask-abandon')abandoning.add(world);if(act==='keep')abandoning.delete(world);
    selection.set(world,s);notice.delete(world);paint();
    const next={select:'[data-chronicle-action="choose"]',back:'[data-chronicle-action="select"]',pick:`[data-chronicle-token="${button.dataset.chronicleToken}"][data-chronicle-slot-index="${button.dataset.chronicleSlotIndex}"]`,
     'ask-abandon':'[data-chronicle-action="abandon"]',keep:'[data-chronicle-action="ask-abandon"]'}[act];
    host.querySelector(next)?.focus();return;
   }
   host.setAttribute('aria-busy','true');host.querySelectorAll('button').forEach(b=>b.disabled=true);
   const params={run:button.dataset.chronicleRun?Number(button.dataset.chronicleRun):null,route:act==='choose'?button.dataset.chronicleRoute:null,
    step:act==='advance'?button.dataset.chronicleStep:null,answer:act==='solve'?s.answer:null};
   try{
    const data=await call(world,act,params);
    selection.delete(world);abandoning.delete(world);
    notice.set(world,act==='choose'?C().conflict(params.route,data,world):'');paint();
    const status=host.querySelector('[data-chronicle-status]'),active=host.querySelector('[data-chronicle-state="active"]')||[...host.querySelectorAll("[data-chronicle-kind]")].pop();
    const text=active?.querySelector('[data-chronicle-feedback],[data-etape] p,li:last-child .t-ligne')?.textContent||'';
    if(status)status.textContent=[notice.get(world),text].filter(Boolean).join(' ');
    (active?.querySelector('[data-partie-ouvrir]')||host.querySelector('#chroniques-title'))?.focus({preventScroll:true});
   }catch(e){
    if(act==='solve'||act==='choose')selection.delete(world);abandoning.delete(world);
    notice.set(world,message(e));paint();
    const status=host.querySelector('[data-chronicle-status]');if(status)status.textContent=notice.get(world);
    host.querySelector('#chroniques-title')?.focus({preventScroll:true});
   }finally{host.setAttribute('aria-busy','false');}
  });
 }
 async function mount(host,world){
  if(!C()||!host)return;
  const id=currentOwner();
  host.dataset.owner=id||'';host.dataset.world=world;
  if(isGuest(id)){host.replaceChildren();host.hidden=true;return;}
  hosts.add(host);bind(host);paint();
  try{await load();}catch(e){host.hidden=false;host.innerHTML=`<p class="t-texte" role="status">${ecrire(message(e))}</p>`;return;}
  paint();
  // Arrival on the chronicle (/adventure?world=aube#chroniques) or on one run (#partie-aube-2): it is the first thing shown.
  const hash=root.location?.hash||'';
  if(/^#(chroniques|partie-[a-z]+-\d+)$/.test(hash)&&!host.dataset.arrived&&!host.hidden){
   host.dataset.arrived='true';const run=/^#partie-[a-z]+-(\d+)$/.exec(hash)?.[1];
   if(run){opened.add(`${world}:${run}`);paint();}
   focus(hash.slice(1));
  }
 }
 // Back online (or another device moved the run meanwhile): re-read the canonical server state, never replay an action.
 async function resume(){
  try{await load({fresh:true});}catch{return;}
  for(const [k,v] of notice)if(v===message({message:'RPG_OFFLINE'}))notice.delete(k);
  paint();
 }
 root.TitanChroniclePanel={mount,reset,resume,load};
 root.addEventListener('titan:account-changing',reset);root.addEventListener('online',resume);
})(window);
