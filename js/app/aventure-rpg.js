/* Optional server-owned encounter journal. No optimistic victory, no local rewards, no guest mutation.
   V1.5.0: the pilot arc (TitanAdventureBranches) is rendered from the server snapshot; a route is chosen explicitly,
   confirmed once, and read back from the server on every device.
   V1.5.1: the Veilleur de pierre (TitanAdventureGuardian) is observed, prepared and resolved; the server confirms one outcome.
   V1.5.3: the Marées, the Forge and the Aurores play their first arc on the same engine (TitanAdventureCampaigns): same branch
   and guardian renderers, plus the world's mechanic (map of currents, order of pieces, beacons to link), answered once and
   checked by the server. */
(function(root){
 'use strict';
 let owner=null,generation=0,branchApi=true,guardianApi=true,campaignApi=true; const cache=new Map(),pending=new Map(),selection=new Map(),notice=new Map(),hosts=new Set(),poses=new Map(),answers=new Map();
 const esc=s=>root.titanEsc(String(s??''));
 // The Vallée keeps its V1.5.0/V1.5.1 modules; the other worlds get the same API from the common campaign configuration.
 const B=w=>root.TitanAdventureCampaigns?.forWorld(w).branches||root.TitanAdventureBranches;
 const G=w=>root.TitanAdventureCampaigns?.forWorld(w).guardian||root.TitanAdventureGuardian;
 const currentOwner=()=>root.state?.user?.id;
 const message=(e,w)=>({CAMPAIGN_NOT_STARTED:'Commence d’abord ce monde.',ENCOUNTER_INCOMPLETE:'Il manque encore un peu de sport. Reviens à ton rythme.',AUTH_REQUIRED:'Reconnecte-toi pour retrouver ton aventure.',ACCOUNT_CHANGED:'Le compte a changé.',
  BRANCH_INCOMPATIBLE:'Tu avais déjà passé cette étape. Elle reste telle quelle.',RPG_OFFLINE:B(w)?.offlineText()||'Hors ligne.'}[e?.message]||G(w)?.errorText(e?.message)||root.TitanAdventureCampaigns?.errorText(e?.message)||'La rencontre est indisponible. Tes acquis sont conservés.');
 const missing=error=>error?.code==='PGRST202'||/Could not find the function/.test(error?.message||'');
 function reset(){owner=null;generation++;cache.clear();pending.clear();selection.clear();notice.clear();poses.clear();answers.clear();document.querySelectorAll('[data-rpg-host]').forEach(el=>el.replaceChildren());}
 async function rpc(name,params,token){
  let timer;
  try{return await Promise.race([root.titanClient.rpc(name,params).setHeader('Authorization',`Bearer ${token}`),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('RPG_TIMEOUT')),15000);})]);}
  finally{clearTimeout(timer);}
 }
 async function call(world,action,ordinal=null,choice=null,route=null,sign=null,answer=null){
  const id=currentOwner();if(!id||String(id).startsWith('guest_'))throw Error('AUTH_REQUIRED');
  if(owner!==id){cache.clear();pending.clear();selection.clear();notice.clear();answers.clear();owner=id;generation++;}
  if(action&&root.navigator?.onLine===false)throw Error('RPG_OFFLINE');
  const epoch=generation; const session=(await root.titanClient?.auth.getSession())?.data?.session;
  if(session?.user?.id!==id||currentOwner()!==id)throw Error('AUTH_REQUIRED');
  let result,done=false;
  if(campaignApi&&guardianApi&&branchApi){
   // V1.5.3 common API: in the Vallée, the sign is the one-slot answer of the same "solve" action.
   const act=action==='prepare'?'solve':action,ans=action==='prepare'?[sign]:answer;
   const params=act?{p_world:world,p_action:act,p_ordinal:ordinal,p_choice:choice,p_route:route,p_answer:ans}:{p_world:world};
   result=await rpc(act?'titan_adventure_campaign_action_v1':'titan_adventure_campaign_snapshot_v1',params,session.access_token);
   // Server without the V1.5.3 migration: the Vallée keeps its V1.5.1 contract, the other worlds their v1 journal.
   if(result?.error&&missing(result.error)&&action!=='solve')campaignApi=false;else done=true;
  }
  if(!done&&action==='solve')throw Error('GUARDIAN_UNAVAILABLE');
  if(!done&&guardianApi&&branchApi){
   const params=action?{p_world:world,p_action:action,p_ordinal:ordinal,p_choice:choice,p_route:route,p_sign:sign}:{p_world:world};
   result=await rpc(action?'titan_adventure_guardian_action_v1':'titan_adventure_guardian_snapshot_v1',params,session.access_token);
   // Server without the V1.5.1 migration: the branch contract (or v1) keeps working, the guardian phases stay hidden.
   if(result?.error&&missing(result.error)&&!['prepare','resolve'].includes(action))guardianApi=false;
  }
  if(!done&&!guardianApi&&['prepare','resolve'].includes(action))throw Error('GUARDIAN_UNAVAILABLE');
  if(!done&&!guardianApi&&branchApi){
   const params=action?{p_world:world,p_action:action,p_ordinal:ordinal,p_choice:choice,p_route:route}:{p_world:world};
   result=await rpc(action?'titan_adventure_branch_action_v1':'titan_adventure_branch_snapshot_v1',params,session.access_token);
   // Server without the V1.5.0 migration: the journal keeps working on the v1 contract, the pilot stays hidden.
   if(result?.error&&missing(result.error)&&!['enter','confirm'].includes(action))branchApi=false;
  }
  if(!done&&!branchApi)result=await rpc(action?'titan_adventure_rpg_action_v1':'titan_adventure_rpg_snapshot_v1',action?{p_world:world,p_action:action,p_ordinal:ordinal,p_choice:choice}:{p_world:world},session.access_token);
  const {data,error}=result;
  if(error)throw Error(error.message);
  if(epoch!==generation||currentOwner()!==id||data?.owner!==id||data?.world!==world)throw Error('ACCOUNT_CHANGED');
  cache.set(world,data);return data;
 }
 /* ---------- Ce qui se voit : une seule étape à la fois, puis le chemin complet dans une feuille ---------- */
 const UI=()=>root.TitanUI,T=(cle,v)=>UI().texte(`aventure.rencontres.${cle}`,v);
 const ecrire=x=>UI().ecrire(root.TitanCarte.accorder(x));
 const bt=(libelle,attrs,{genre='principal',inactif=false}={})=>UI().bouton({libelle,genre,inactif,attrs});
 const etape=(titre,texte)=>`<h2 class="t-section" tabindex="-1">${ecrire(titre)}</h2>${texte?`<p class="t-texte">${ecrire(texte)}</p>`:''}`;
 const ligne=(texte,attrs='')=>texte?`<p class="t-secondaire"${attrs}>${ecrire(texte)}</p>`:'';
 /** Une seule consigne : la balise à allumer d'abord, sinon ce qui est le plus en retard, jours de sport ou effort. */
 const reste=({effort=0,effortTarget=0,days=0,daysTarget=0,chapter=0,chapterTarget=0})=>{
  if(Number(chapter)<Number(chapterTarget))return T('balise',{n:Number(chapterTarget)});
  const j=Math.max(0,daysTarget-days),e=Math.max(0,effortTarget-effort);
  return !j&&!e?'':j>0&&j/daysTarget>=(effortTarget?e/effortTarget:0)?T('jours',{n:j}):T('effort',{n:e});
 };
 /** Une réponse à choisir : toute la carte se touche. */
 const reponse=({titre,texte,attrs,choisie=false,inerte=false})=>{const dedans=`<span class="t-ligne">${ecrire(titre)}</span><span class="t-secondaire">${ecrire(texte)}</span>`,a=UI().attributs(attrs);
  return inerte?`<div class="cr-reponse"${a}>${dedans}</div>`:`<button type="button" class="cr-reponse${choisie?' choisie':''}"${a}>${dedans}</button>`;};
 /** L'indice trouvé en chemin : il sert à répondre au gardien, il reste donc sous les yeux jusque-là. */
 const indice=v=>v?.clue?`<div data-branch-clue="${esc(v.clue.id)}" data-clue-state="${esc(v.clue.state)}">${ligne(v.clue.label)}<p class="t-ligne">${ecrire(v.clue.name)}</p><p class="t-texte">${ecrire(v.clue.text)}</p></div>`:'';
 function branchHtml(world,v,first,s){
  if(!v)return '';
  const attente=v.ready?'':ligne(reste({...first,effort:s.effort,days:s.days}),' data-branch-attente');
  if(v.state==='legacy'||v.state==='unknown')return `<section class="cr-bloc" data-branch-state="${esc(v.state)}">${etape(v.title,v.text)}</section>`;
  const Bw=B(world),cfg=Bw.contract(v.pilot,v.version),atChoice=first?.ordinal===cfg.choiceOrdinal;
  const routes=inerte=>`<div class="cr-reponses">${v.routes.map(r=>reponse({titre:r.label,texte:r.reveals,inerte,attrs:inerte?{'data-branch-route':r.id}:{'data-rpg-action':'select','data-branch-route':r.id}})).join('')}</div>`;
  if(v.state==='available')return atChoice?`<section class="cr-bloc" data-branch-state="available">${etape(v.title,v.intro)}${routes(true)}${bt(v.enter,{'data-rpg-action':'enter'})}</section>`:'';
  if(v.state==='entered'){
   const chosen=v.routes.find(r=>r.id===selection.get(world));
   if(!chosen)return `<section class="cr-bloc" data-branch-state="entered">${etape(v.title,v.intro)}${routes(false)}${attente}</section>`;
   return `<section class="cr-bloc" data-branch-state="entered"><div class="cr-bloc" data-confirmer role="group" aria-labelledby="branch-confirm-title"><h2 class="t-section" id="branch-confirm-title">${ecrire(Bw.t('pilot.confirmTitle',{route:chosen.name}))}</h2>${reponse({titre:chosen.label,texte:chosen.reveals,inerte:true,attrs:{'data-branch-route':chosen.id}})}<p class="t-texte">${ecrire(Bw.t('pilot.confirmBody'))}</p>${attente}
    ${bt(Bw.t('pilot.confirm',{route:chosen.name}),{'data-rpg-action':'confirm','data-branch-route':chosen.id},{inactif:!v.ready})}${bt(Bw.t('pilot.back'),{'data-rpg-action':'back'},{genre:'texte'})}</div></section>`;
  }
  // confirmed
  const step=v.current&&first?.ordinal===v.current.ordinal?v.current:null;
  const clue=indice(v);
  if(!step&&!clue)return `<section class="cr-bloc" data-branch-state="confirmed" data-branch-followed="${esc(v.route)}">${ligne(v.followed)}</section>`;
  return `<section class="cr-bloc" data-branch-state="confirmed" data-branch-followed="${esc(v.route)}">${step?`<div class="cr-bloc" data-branch-step="${step.ordinal}">${etape(step.name,step.story)}${step.ready?'':ligne(reste(step),' data-branch-progress')}${bt(step.action,{'data-rpg-action':'claim','data-rpg-ordinal':step.ordinal},{inactif:!step.ready})}</div>`:''}${clue}${ligne(v.followed)}</section>`;
 }
 /* La scène d'un gardien : son portrait bouge quand le serveur confirme une étape ; la légende dit la même chose à qui ne voit pas
    l'image ou coupe les mouvements. */
 const scene=(world,sc)=>`<figure class="cr-scene" data-world="${esc(world)}" data-pose="${esc(sc.pose)}" data-passage="${esc(sc.passage||'')}" data-oath="${esc(sc.oath||'')}" data-signs="${sc.signs?'true':'false'}" data-focus="${esc(sc.focus||'')}" data-primitive="${esc(sc.primitive||'')}"><span class="cr-scene-cadre" aria-hidden="true"><img data-guardian-figure src="/assets/renaissance/guardian-${esc(world)}.webp" alt="" width="640" height="640" decoding="async"></span><figcaption class="t-secondaire" data-guardian-caption>${ecrire(sc.caption)}</figcaption></figure>`;
 const phases=gv=>`<ol class="cr-phases" aria-label="${esc(T('etapes'))}">${gv.phases.map(p=>`<li data-phase="${esc(p.state)}"${p.state==='active'?' aria-current="step"':''}><span>${ecrire(p.name)}</span><span class="hors-ecran">, ${esc(T(`etat.${p.state}`))}</span></li>`).join('')}</ol>`;
 const resultat=gv=>gv.outcome?`<div data-guardian-outcome="${esc(gv.outcome.id)}"><p class="t-ligne">${ecrire(gv.outcome.name.charAt(0).toLocaleUpperCase('fr-FR')+gv.outcome.name.slice(1))}</p><p class="t-texte">${ecrire(gv.outcome.text)}</p></div>`:'';
 const retour=gv=>gv.feedback?`<p class="t-texte cr-retour" data-guardian-feedback="${gv.feedback.correct?'right':'wrong'}"${gv.feedback.slot?` data-feedback-slot="${esc(gv.feedback.slot)}"`:''}>${ecrire(gv.feedback.text)}</p>`:'';
 /** La seule consigne : ce qui ouvre la suite, dit une fois. */
 const consigne=(world,gv)=>{
  if(gv.state==='resolved')return '';
  const seuil=cache.get(world)?.guardian?.threshold,manque=seuil&&seuil.ready!==true&&['observe','waiting'].includes(gv.state)?reste(seuil):'';
  return `${ligne(manque||gv.resume.next,` data-guardian-next${gv.threshold?' data-guardian-threshold':''}`)}${ligne(gv.resume.corrected,' data-guardian-corrected')}`;
 };
 const gardien=(world,gv,geste,trouve='')=>`<section class="cr-bloc" data-guardian-state="${esc(gv.state)}" data-guardian-route="${esc(gv.route)}"${gv.primitive?` data-mechanic="${esc(gv.primitive)}"`:''} aria-labelledby="guardian-title">${scene(world,gv.scene)}<h2 class="t-section" id="guardian-title">${ecrire(gv.title)}</h2>${phases(gv)}<p class="t-texte">${ecrire(gv.text)}</p>${retour(gv)}${consigne(world,gv)}${trouve}<div data-guardian-feedback-live role="status" class="hors-ecran"></div>${geste}${resultat(gv)}</section>`;
 const simple=(gv)=>`<section class="cr-bloc" data-guardian-state="${esc(gv.state)}">${etape(gv.title,gv.text)}</section>`;
 function guardianHtml(gv,trouve){
  if(!gv)return '';
  if(gv.state==='legacy'||gv.state==='unknown')return simple(gv);
  const a=gv.action;let act='';
  if(a?.kind==='claim')act=bt(a.label,{'data-rpg-action':'claim','data-rpg-ordinal':a.ordinal},{inactif:!a.ready});
  if(a?.kind==='prepare')act=`<div class="cr-reponses" role="group" aria-label="${esc(T('signes'))}">${a.signs.map(x=>reponse({titre:x.label,texte:x.text,choisie:x.chosen,attrs:{'data-rpg-action':'prepare','data-guardian-sign':x.id}})).join('')}</div>`;
  if(a?.kind==='resolve')act=bt(a.label,{'data-rpg-action':'resolve'},{inactif:!a.ready});
  return gardien('aube',gv,act,trouve);
 }
 /* V1.5.3: the guardian of the Marées, the Forge or the Aurores, with the world's mechanic. Same structure as the Veilleur. */
 function boardAnswer(host,w){
  return [...host.querySelectorAll('[data-mech-slot]')].map(fs=>fs.querySelector('input:checked')?.value||null);
 }
 function boardText(a,list){
  const name=(slot,id)=>slot.options.find(o=>o.id===id)?.label||'—';
  if(a.primitive==='chart')return a.slots.map((slot,i)=>`${slot.label} : ${name(slot,list[i])}`).join(', ');
  return a.slots.map((slot,i)=>a.primitive==='sequence'?`${i+1}. ${name(slot,list[i])}`:name(slot,list[i])).join(', ');
 }
 function updateBoard(host,w){
  const gv=G(w)?.view(cache.get(w)),a=gv?.action;if(a?.kind!=='solve')return;
  const list=answers.get(w)||a.slots.map(x=>x.last),board=host.querySelector('[data-mech-board]');
  if(board){board.querySelector('span').textContent=boardText(a,list);board.dataset.complete=String(list.every(Boolean));}
  // Ordered pieces and beacons are used once: a token placed in another slot is shown as such (the server refuses duplicates).
  if(a.distinct)host.querySelectorAll('[data-mech-slot]').forEach((fs,i)=>fs.querySelectorAll('input').forEach(input=>{
   const used=list.some((x,k)=>k!==i&&x===input.value);input.closest('label').toggleAttribute('data-prise',used);
   input.closest('label').querySelector('[data-used]').textContent=used?` (${a.usedLabel})`:'';
  }));
 }
 function campaignGuardianHtml(world,gv,trouve){
  if(!gv)return '';
  if(gv.state==='legacy'||gv.state==='unknown')return simple(gv);
  const a=gv.action;let act='';
  if(a?.kind==='claim')act=bt(a.label,{'data-rpg-action':'claim','data-rpg-ordinal':a.ordinal},{inactif:!a.ready});
  if(a?.kind==='solve'){
   const list=answers.get(world)||a.slots.map(x=>x.last);
   act=`<div class="cr-bloc" data-mech="${esc(a.primitive)}">${a.slots.map((slot,i)=>`<fieldset class="cr-case" data-mech-slot="${esc(slot.id)}"><legend class="t-ligne">${a.primitive==='chart'?'':`${slot.index}. `}${ecrire(slot.label)}</legend>
    <div class="cr-jetons">${slot.options.map(o=>`<label><input type="radio" name="mech-${esc(world)}-${esc(slot.id)}" value="${esc(o.id)}"${list[i]===o.id?' checked':''}><span>${ecrire(o.label)}<small data-used></small></span></label>`).join('')}</div></fieldset>`).join('')}
    <p class="t-secondaire" data-mech-board aria-live="polite">${ecrire(T('reponse'))} <span>${ecrire(boardText(a,list))}</span></p>${bt(a.submit,{'data-rpg-action':'solve'})}</div>`;
  }
  if(a?.kind==='resolve')act=bt(a.label,{'data-rpg-action':'resolve'},{inactif:!a.ready});
  return gardien(world,gv,act,trouve);
 }
 /** Le modèle commun à la page et au Carnet : l'étape en cours et si elle est prête. */
 function modele(world,s){
  const Bw=B(world),Gw=G(world),base=root.TitanAdventureRpg.path(world),v=Bw?.view(s)||null,gv=Gw?.view(s)||null;
  const nodes=Gw?Gw.nodes(Bw?Bw.nodes(base,s):base,s):Bw?Bw.nodes(base,s):base;
  const first=s.milestones.find(n=>!n.earned),model=first&&nodes.find(n=>n.ordinal===first.ordinal);
  const cfg=v&&v.pilot?Bw.contract(v.pilot,v.version):null,branchOrdinals=cfg?[cfg.choiceOrdinal,...cfg.steps.map(x=>x.ordinal)]:[];
  const inBranch=!!(v&&['available','entered','confirmed'].includes(v.state)&&first&&branchOrdinals.includes(first.ordinal));
  const inGuardian=!!(gv&&gv.ordinal&&first&&[gv.observeOrdinal,gv.ordinal].includes(first.ordinal)&&['observe','prepare','waiting','ready'].includes(gv.state));
  const pret=!s.active?false:inGuardian?['prepare','ready'].includes(gv.state)||gv.action?.ready===true:inBranch?(v.state==='confirmed'?v.current?.ready===true:v.ready===true):first?.ready===true;
  return {v,gv,nodes,first,model,inBranch,inGuardian,pret};
 }
 function content(world,s){
  const info=root.TitanCodex?.worlds?.find(w=>w.id===world);
  if(!s)return UI().squelette({nombre:3});
  if(!s.active)return `<section class="cr-bloc">${etape(T('ouvrirTitre',{nom:info?.name||''}),T('ouvrirTexte'))}${bt(T('ouvrir'),{'data-rpg-action':'start'})}</section>`;
  const {v,gv,first,model,inBranch,inGuardian}=modele(world,s),rewards=s.rewards||[];
  let actuel='';
  if(model&&!inBranch&&!inGuardian){
   const combat=['monster','miniboss'].includes(model.kind),fait=Math.min(s.target,Math.max(0,s.effort-(first.ordinal-1)*s.target));
   const manque=first.ready?'':reste({...first,effort:s.effort,days:s.days,chapter:s.chapter,chapterTarget:model.chapter});
   const gestes=model.kind==='choice'?`<div class="cr-reponses">${model.choices.map((c,i)=>bt(c,{'data-rpg-action':'claim','data-rpg-ordinal':model.ordinal,'data-rpg-choice':i},{genre:'second',inactif:!first.ready})).join('')}</div>`
    :bt(T(combat?'degager':model.kind==='treasure'?'recueillir':'poursuivre'),{'data-rpg-action':'claim','data-rpg-ordinal':model.ordinal},{inactif:!first.ready});
   actuel=`<section class="cr-bloc" data-rencontre="${esc(model.kind)}" data-ordinal="${model.ordinal}">${etape(model.name,model.story)}${combat?UI().barre({valeur:fait,max:s.target,nom:T('avance'),ton:'espace'}):''}${ligne(manque,' data-rpg-reste')}${gestes}</section>`;
  }else if(!model)actuel=`<section class="cr-bloc">${etape(T('finiTitre'),T('fini'))}</section>`;
  const branch=v&&(inBranch||['confirmed','legacy','unknown'].includes(v.state))?branchHtml(world,v,first,s):'';
  const trouve=inGuardian&&['observe','prepare'].includes(gv.state)?indice(v):'';
  const guardian=gv&&(inGuardian||['resolved','legacy','unknown'].includes(gv.state))?(world==='aube'?guardianHtml(gv,trouve):campaignGuardianHtml(world,gv,trouve)):'';
  // L'étape à faire passe devant ; ce qui est déjà réglé se range derrière elle.
  const ordre=inGuardian?guardian:inBranch?branch:actuel+guardian+(guardian?'':branch);
  return `${ordre}<div>${UI().rangee({visuel:`<span class="sp">${UI().icone('route')}</span>`,titre:T('chemin'),complement:T('sur',{n:rewards.length,de:s.milestones.length}),action:true,attrs:{'data-rpg-chemin':true}})}</div>${bt(T('actualiser'),{'data-rpg-action':'sync'},{genre:'texte'})}`;
 }
 /** Les dix-huit étapes, les créatures croisées et les titres par famille : en lecture, dans une feuille. */
 function chemin(world){
  const s=cache.get(world);if(!s?.active)return;
  const {nodes,first,v,gv}=modele(world,s),rewards=s.rewards||[],r=UI().rangee;
  const arcs=[1,2,3].map(arc=>`<h3 class="t-section">${ecrire(nodes[(arc-1)*6].arcName)}</h3><ol>${nodes.filter(n=>n.arc===arc).map(n=>{
    const fait=s.milestones.find(p=>p.ordinal===n.ordinal)?.earned,recu=rewards.find(x=>x.ordinal===n.ordinal),ici=first?.ordinal===n.ordinal;
    return `<li data-jalon="${n.ordinal}" data-etat="${fait?'fait':ici?'ici':'suite'}"${ici?' aria-current="step"':''}>${r({visuel:`<span class="cr-numero${fait?' fait':ici?' ici':''}">${fait?UI().icone('check'):n.ordinal}</span>`,titre:n.name,detail:fait&&recu?.choice!=null&&n.endings[recu.choice]?[n.endings[recu.choice],...(v?.route&&n.choices.length===v.routes.length?v.closed:[])].join('. '):T(fait?'etat.done':ici?'etat.active':'etat.waiting')})}</li>`;
   }).join('')}</ol>`).join('');
  const betes=rewards.map(x=>nodes.find(n=>n.ordinal===x.ordinal)).filter(n=>['monster','miniboss'].includes(n?.kind)),familles=s.familyTitles||[];
  const acquis=gv?.resume?.acquired?.length?`<h3 class="t-section">${ecrire(gv.resume.acquiredTitle)}</h3><ul class="cr-acquis" data-guardian-resume>${[...gv.resume.acquired,gv.outcome?.decisive,gv.outcome?.decision].filter(Boolean).map(x=>`<li class="t-texte">${ecrire(x)}</li>`).join('')}</ul>`:'';
  const d=UI().feuille({titre:T('chemin'),espace:'aventure',contenu:`<div class="cr-feuille">${acquis}${arcs}${betes.length?`<h3 class="t-section">${ecrire(T('creatures'))}</h3><div data-bestiaire>${betes.map(n=>r({titre:n.name,detail:n.story})).join('')}</div>`:''}${familles.length?`<h3 class="t-section">${ecrire(T('titres'))}</h3><div data-titres-famille>${familles.map(f=>r({titre:root.TitanAdventureRpg.familyTitle(f.family)})).join('')}</div>`:''}</div>`});
  d.classList.add('titan');d.dataset.feuille='chemin';root.addEventListener('titan:account-changing',()=>d.close(),{once:true});
 }
 function paint(host,world){
  if(host.isConnected&&host.dataset.owner===currentOwner()){
   if(cache.get(world)?.branch?.state==='confirmed')selection.delete(world);
   host.innerHTML=`<div class="cr-bloc">${content(world,cache.get(world))}<p role="status" class="t-secondaire" data-rpg-error>${ecrire(notice.get(world)||'')}</p></div>`;
   // The Veilleur moves at the precise moment the server confirms a phase: the new pose starts from the previous one.
   const fig=host.querySelector('[data-pose]'),pose=fig?.dataset.pose,was=poses.get(world);
   const still=root.matchMedia?.('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset.motion==='reduced';
   if(fig&&was&&was!==pose&&!still){fig.dataset.pose=was;void fig.offsetWidth;root.requestAnimationFrame(()=>{if(fig.isConnected)fig.dataset.pose=pose;});}
   if(pose)poses.set(world,pose);
   updateBoard(host,world);
  }
  signaler();
 }
 /** Le Carnet apprend qu'une rencontre est prête (ou ne l'est plus). */
 const signaler=()=>root.dispatchEvent(new CustomEvent('titan:carnet-updated'));
 /** Lecture sans affichage, pour le point de l'icône Carnet : une fois par monde, jamais redemandée si la page l'a déjà. */
 async function charger(world){
  const id=currentOwner();if(!id||String(id).startsWith('guest_')||!root.TitanAdventureRpg)return;
  if(owner!==id){owner=id;generation++;cache.clear();pending.clear();selection.clear();notice.clear();}
  if(cache.has(world))return;
  if(!pending.has(world))pending.set(world,call(world).finally(()=>pending.delete(world)));
  try{await pending.get(world);signaler();}catch{}
 }
 const vu=world=>owner===currentOwner()&&cache.get(world)||null;
 const pret=()=>owner===currentOwner()&&[...cache].some(([w,s])=>s.active&&modele(w,s).pret);
 const bilan=world=>{const s=vu(world);return s?{actif:Boolean(s.active),gardes:(s.rewards||[]).length}:null;};
 async function mount(host,world){
  if(!host||!root.TitanAdventureRpg)return;
  const id=currentOwner();host.dataset.owner=id||'';
  if(!id||String(id).startsWith('guest_')){host.innerHTML=`<p class="t-texte">${ecrire(T('compte'))}</p>`;return;}
  if(owner!==id){owner=id;generation++;cache.clear();pending.clear();selection.clear();notice.clear();}
  host.dataset.world=world;hosts.add(host);paint(host,world);
  if(!host.dataset.bound){host.dataset.bound='true';
   host.addEventListener('change',event=>{
    const input=event.target.closest('[data-mech-slot] input');if(!input)return;
    const w=host.dataset.world,list=boardAnswer(host,w);answers.set(w,list);updateBoard(host,w);
   });
   host.addEventListener('click',async event=>{
   if(event.target.closest('[data-rpg-chemin]')){chemin(host.dataset.world);return;}
   const button=event.target.closest('[data-rpg-action]');if(!button||button.disabled||host.getAttribute('aria-busy')==='true')return;
   const w=host.dataset.world,act=button.dataset.rpgAction;
   // Choosing a route is local until the explicit confirmation; nothing is sent.
   if(act==='select'||act==='back'){if(act==='select')selection.set(w,button.dataset.branchRoute);else selection.delete(w);notice.delete(w);paint(host,w);host.querySelector(act==='select'?'[data-rpg-action="confirm"],[data-rpg-action="back"]':'[data-rpg-action="select"]')?.focus();return;}
   host.setAttribute('aria-busy','true');host.querySelectorAll('button').forEach(b=>b.disabled=true);
   const route=act==='confirm'?button.dataset.branchRoute:null,sign=act==='prepare'?button.dataset.guardianSign:null;
   // The mechanic's answer stays local until it is sent; an incomplete board is not sent.
   const answer=act==='solve'?boardAnswer(host,w):null;
   if(act==='solve'&&answer.some(x=>!x)){host.setAttribute('aria-busy','false');notice.set(w,root.TitanAdventureCampaigns.t('solve.incomplete'));paint(host,w);host.querySelector('[data-mech-slot] input')?.focus();return;}
   try{
    const data=await call(w,act==='refresh'?null:act,button.dataset.rpgOrdinal?Number(button.dataset.rpgOrdinal):null,button.dataset.rpgChoice!=null?Number(button.dataset.rpgChoice):null,route,sign,answer);
    if(act==='solve')answers.delete(w);
    notice.set(w,act==='confirm'?B(w)?.conflict(route,data)||'':'');paint(host,w);
    // Announce the result of an interpretation or of the resolution, then keep focus on the encounter.
    if(act==='prepare'||act==='solve'||act==='resolve'||(act==='claim'&&host.querySelector('[data-guardian-state]'))){
     const live=host.querySelector('[data-guardian-feedback-live]'),text=(act==='resolve'&&host.querySelector('[data-guardian-outcome] p')?.textContent)||host.querySelector('[data-guardian-feedback]')?.textContent||host.querySelector('[data-guardian-caption]')?.textContent||'';
     if(live)live.textContent=text;host.querySelector('#guardian-title')?.setAttribute('tabindex','-1');host.querySelector('#guardian-title')?.focus();
    }
   }
   catch(e){notice.set(w,message(e,w));paint(host,w);}
   finally{host.setAttribute('aria-busy','false');}
  });}
  if(!cache.has(world)){
   if(!pending.has(world))pending.set(world,call(world).finally(()=>pending.delete(world)));
   try{await pending.get(world);paint(host,world);}catch(e){host.innerHTML=`<p class="t-texte" role="status">${ecrire(message(e,world))}</p>${bt(UI().texte('commun.reessayer'),{'data-rpg-action':'refresh'},{genre:'second'})}`;}
  }
 }
 // Back online (or another device decided meanwhile): re-read the canonical server state, never replay a decision.
 async function resume(){
  for(const host of [...hosts]){
   if(!host.isConnected){hosts.delete(host);continue;}
   const w=host.dataset.world;if(!w||host.dataset.owner!==currentOwner())continue;
   try{await call(w);if(notice.get(w)===message({message:'RPG_OFFLINE'},w))notice.delete(w);paint(host,w);}catch{}
  }
 }
 root.TitanRpgPanel={mount,reset,resume,charger,pret,bilan,reste};root.addEventListener('titan:account-changing',reset);root.addEventListener('online',resume);
})(window);
