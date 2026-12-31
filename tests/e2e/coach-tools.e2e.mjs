// Coach tools UI (V11-81) with a synthetic client: messages, check-in sharing at the athlete's choice, templates.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {createServer} from 'node:net';
import {before,after,test} from 'node:test';
import {chromium} from 'playwright';
import {audit as axe,chezLeCoach,choisir,fermees,lu,tient} from './_coaching.mjs';
const ROOT=new URL('../..',import.meta.url).pathname,A='00000000-0000-4000-8000-000000000851';
const ago=n=>new Date(Date.now()-n*86400000).toISOString().slice(0,10);
let server,browser,BASE;
before(async()=>{const port=await new Promise(resolve=>{const s=createServer();s.listen(0,()=>{const p=s.address().port;s.close(()=>resolve(p));});});BASE=`http://127.0.0.1:${port}`;server=spawn(process.execPath,['tools/serve-public.mjs',String(port)],{cwd:ROOT,stdio:'ignore'});for(let i=0;i<50;i++){try{if((await fetch(BASE)).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}browser=await chromium.launch();});
after(async()=>{await browser?.close();server?.kill();});
async function fixture({mode='coach',flag=true,width=360}={}){
 const context=await browser.newContext({viewport:{width,height:1000},serviceWorkers:'block'});await context.route(/^https?:\/\/(?!127\.0\.0\.1)/,r=>r.abort());
 const page=await context.newPage();page.setDefaultTimeout(5000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/js/app/coaching.js?*',r=>r.fulfill({contentType:'text/javascript',body:''}));await page.goto(BASE+(mode==='coach'?chezLeCoach('one'):'/coaching'));await page.waitForFunction(()=>window.TitanAdventure?.status==='ready');
 await page.evaluate(({A,mode,flag})=>{
  window.state.user.id=A;window.rpcCalls=[];
  const db={messages:[{id:'m1',body:'Bonjour depuis le coach',at:new Date().toISOString(),mine:mode==='coach',read:false},{id:'m2',body:'Reçu',at:new Date().toISOString(),mine:mode!=='coach',read:true}],checkins:[{week:new Date().toISOString().slice(0,10),scores:{fatigue:2,energy:4},note:'Ça va',shared:mode==='coach'}],templates:[{id:'t1',title:'Fractionné court',sport:'running',instructions:'8 x 1 min'}]};
  // Un compte de 15 ans déclarés, comme la session gardée par le vrai SDK : l'accord sur les données de santé peut se demander.
  const garder=(meta)=>localStorage.setItem('titan_supabase_auth_v1',JSON.stringify({access_token:'synthetic.synthetic.synthetic',token_type:'bearer',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,refresh_token:'synthetic',user:{id:A,user_metadata:{age_band:'15+',...meta}}}));
  garder({});
  window.titanClient={auth:{getSession:async()=>({data:{session:{user:{id:A},access_token:'fixture'}}}),updateUser:async({data})=>{window.rpcCalls.push({fn:'updateUser',args:data});garder(data);return{data:{user:{user_metadata:data}}};}},rpc:async(fn,args)=>{window.rpcCalls.push({fn,args});
   if(fn==='titan_coach_messages_v1')return{data:{link:args.p_link,rows:db.messages,more:false}};
   if(fn==='titan_coach_checkins_v1')return{data:{role:mode,rows:db.checkins}};
   if(fn==='titan_coach_templates_v1')return{data:db.templates};
   if(fn==='titan_coach_message_send_v1'){db.messages.push({id:'m'+db.messages.length+1,body:args.p_body,at:new Date().toISOString(),mine:true,read:false});return{data:'x'};}
   if(fn==='titan_coach_template_save_v1'){if(args.p_id){Object.assign(db.templates.find(t=>t.id===args.p_id),{title:args.p_title,sport:args.p_sport,instructions:args.p_instructions});return{data:args.p_id};}db.templates.unshift({id:'t2',title:args.p_title,sport:args.p_sport,instructions:args.p_instructions});return{data:'t2'};}
   if(fn==='titan_coach_template_delete_v1'){db.templates=db.templates.filter(t=>t.id!==args.p_id);return{data:true};}
   // E4.1 (E4-12): the server accepts four reasons only (titan_coach_message_report_v1, 20261121100000); anything else is BAD_REASON.
   if(fn==='titan_coach_message_report_v1')return['spam','harassment','inappropriate','other'].includes(args.p_reason)?{data:true}:{data:null,error:{message:'BAD_REASON',code:'22023'}};
   if(fn==='titan_coach_checkin_v1'){db.checkins.unshift({week:new Date().toISOString().slice(0,10),scores:args.p_scores,note:args.p_note,shared:args.p_shared});return{data:{shared:args.p_shared}};}
   return{data:true};}};
  const old=window.titanFlags.enabled;window.titanFlags.enabled=(k,f)=>k==='screens.coachtools'?flag:old(k,f);
 },{A,mode,flag});
 const link={id:'one',coach_id:mode==='coach'?A:'coach-x',athlete_id:mode==='coach'?'ath-x':A,athlete_name:'Émilie',coach_name:'Coach',sport:'running',since_date:ago(50),accepted_at:ago(50)+'T12:00:00Z',revision:1,share_notes:true,share_details:true};
 await page.route('**/rest/v1/rpc/titan_coach_portal',async route=>{const {p_action:a,p_data:d}=route.request().postDataJSON();let body={};
  if(a==='snapshot')body={owner:A,capacity:3,invites:[],links:[link]};
  if(a==='sessions')body={owner:A,link_id:'one',revision:1,from_date:d.from_date,to_date:d.to_date,rows:[],total:0};
  if(a==='assignments')body={link_id:'one',revision:1,total:0,rows:[]};
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)}).catch(()=>{});});
 // Les outils passent par le même chemin que le reste (jeton du compte, réponse contrôlée) : la petite base de la page y répond.
 await page.route(/\/rest\/v1\/rpc\/titan_coach_(?!portal)/,async route=>{
  const fn=new URL(route.request().url()).pathname.split('/').at(-1);
  const r=await page.evaluate(([fn,args])=>window.titanClient.rpc(fn,args),[fn,route.request().postDataJSON()]).catch(()=>({error:{message:'UNAVAILABLE'}}));
  await route.fulfill({status:r.error?400:200,contentType:'application/json',body:JSON.stringify(r.error||r.data)}).catch(()=>{});});
 await page.addScriptTag({path:ROOT+'/js/app/coaching.js'});
 return {page,context,errors};
}
async function audit(page,selector){await axe(page,selector);assert.equal(await tient(page),true);}
const appels=page=>page.evaluate(()=>window.rpcCalls);

test('flag off: no coach tools and no tool request',async()=>{
 for(const mode of ['coach','athlete']){const f=await fixture({flag:false,mode}),{page}=f;try{
  await page.locator(mode==='coach'?'[data-propositions]':'[data-seances]').waitFor();
  assert.equal(await page.locator('[data-ct-messages], [data-ct-checkins], [data-point], [data-modeles]').count(),0);
  assert.equal(await page.getByRole('link',{name:'Messages',exact:true}).count(),0,'sans messagerie, pas d\'onglet Messages');
  assert.deepEqual(await appels(page),[]);
 }finally{await f.context.close();}}
});
test('coach: reads thread, sends a message, saves, reuses and deletes a template',async()=>{
 const f=await fixture(),{page}=f;try{
  const fil=page.locator('[data-ct-messages]');
  assert.match(await fil.locator('[role=log]').innerText(),/Bonjour depuis le coach/);
  await page.getByLabel('Écrire à Émilie',{exact:true}).fill('Séance de demain validée');await page.locator('[data-ct-send] button').click();
  await page.getByText('Séance de demain validée').waitFor();
  assert.equal((await appels(page)).filter(c=>c.fn==='titan_coach_message_send_v1'&&c.args.p_body==='Séance de demain validée').length,1);
  assert.equal(await page.locator('#co-message').inputValue(),'','le champ se vide une fois le message parti');
  assert.match(await lu(page.locator('[data-ct-checkins]')),/Fatigue\s+2 sur 5/);
  assert.equal(await lu(page.locator('[data-ct-checkins] dl > div').first()),'Fatigue\n2 sur 5','une valeur par case (DES-10)');
  await audit(page,'#coaching');
  // Les modèles se choisissent depuis « Proposer une séance » ; la même feuille les garde à jour.
  await page.locator('[data-propose]').click();
  const seance=page.locator('dialog[open]').filter({has:page.locator('[data-proposer]')});
  await seance.locator('[data-partir-modele]').click();
  const liste=page.locator('dialog[open]').filter({has:page.locator('[data-ct-templates]')});
  await liste.getByRole('button',{name:'Nouveau modèle'}).click();
  const neuf=page.locator('dialog[open]').filter({has:page.locator('[data-ct-tpl]')});
  await neuf.getByLabel('Nom de la séance').fill('Sortie longue');await neuf.getByRole('button',{name:'Enregistrer'}).click();
  await liste.getByText('Sortie longue').waitFor();
  await audit(page,'dialog[open]');
  await liste.locator('[data-ct-use="t1"]').click();
  await liste.waitFor({state:'detached'});
  assert.equal(await seance.locator('input[name="title"]').inputValue(),'Fractionné court');
  assert.equal(await seance.locator('textarea[name="instructions"]').inputValue(),'8 x 1 min');
  await seance.locator('[data-partir-modele]').click();
  await liste.locator('[data-ct-del="t1"]').click();
  await page.locator('dialog[open]').last().getByRole('button',{name:'Supprimer',exact:true}).click();
  await page.waitForFunction(()=>!document.querySelector('[data-ct-use="t1"]'));
  assert.equal((await appels(page)).filter(c=>c.fn==='titan_coach_template_delete_v1'&&c.args.p_id==='t1').length,1);
  assert.deepEqual(f.errors,[]);
 }finally{await f.context.close();}
});
test('coach: a saved template stays in the list even when reading the list again fails',async()=>{
 const f=await fixture(),{page}=f;try{
  await page.locator('[data-propose]').click();
  await page.locator('dialog[open] [data-partir-modele]').click();
  const liste=page.locator('dialog[open]').filter({has:page.locator('[data-ct-templates]')});
  await liste.locator('[data-ct-use="t1"]').waitFor();
  await page.evaluate(()=>{const vrai=window.titanClient.rpc;window.titanClient.rpc=(fn,args)=>fn==='titan_coach_templates_v1'?Promise.resolve({data:null,error:{message:'UNAVAILABLE'}}):vrai(fn,args);});
  await liste.getByRole('button',{name:'Nouveau modèle'}).click();
  const neuf=page.locator('dialog[open]').filter({has:page.locator('[data-ct-tpl]')});
  await neuf.getByLabel('Nom de la séance').fill('Sortie longue');await neuf.getByRole('button',{name:'Enregistrer'}).click();
  await liste.locator('[data-ct-use="t2"]').waitFor();
  assert.deepEqual(await liste.locator('[data-modele]').evaluateAll(l=>l.map(x=>x.dataset.modele)),['t2','t1']);
  assert.deepEqual(f.errors,[]);
 }finally{await f.context.close();}
});
test('coach: a template is corrected in place, and a failed reread keeps one corrected copy (F3)',async()=>{
 const f=await fixture(),{page}=f;try{
  await page.locator('[data-propose]').click();
  await page.locator('dialog[open] [data-partir-modele]').click();
  const liste=page.locator('dialog[open]').filter({has:page.locator('[data-ct-templates]')}),fiche=page.locator('dialog[open]').filter({has:page.locator('[data-ct-tpl]')});
  await liste.getByRole('button',{name:'Modifier Fractionné court'}).click();
  await fiche.getByRole('heading',{name:'Modifier ce modèle'}).waitFor();
  assert.deepEqual([await fiche.getByLabel('Nom de la séance').inputValue(),await fiche.locator('textarea[name="instructions"]').inputValue()],['Fractionné court','8 x 1 min']);
  await fiche.locator('textarea[name="instructions"]').fill('10 x 1 min');await fiche.getByRole('button',{name:'Enregistrer'}).click();
  await fiche.waitFor({state:'detached'});
  assert.deepEqual((await appels(page)).filter(c=>c.fn==='titan_coach_template_save_v1').map(c=>[c.args.p_id,c.args.p_title,c.args.p_instructions]),[['t1','Fractionné court','10 x 1 min']]);
  await page.evaluate(()=>{const vrai=window.titanClient.rpc;window.titanClient.rpc=(fn,args)=>fn==='titan_coach_templates_v1'?Promise.resolve({data:null,error:{message:'UNAVAILABLE'}}):vrai(fn,args);});
  await liste.getByRole('button',{name:'Modifier Fractionné court'}).click();
  assert.equal(await fiche.locator('textarea[name="instructions"]').inputValue(),'10 x 1 min');
  await fiche.getByLabel('Nom de la séance').fill('Fractionné long');await fiche.getByRole('button',{name:'Enregistrer'}).click();
  await liste.getByText('Fractionné long').waitFor();
  assert.deepEqual(await liste.locator('[data-modele]').evaluateAll(l=>l.map(x=>x.dataset.modele)),['t1']);
  await audit(page,'dialog[open]');assert.deepEqual(f.errors,[]);
 }finally{await f.context.close();}
});
test('athlete: saves a private check-in, toggles sharing, sees no templates',async()=>{
 const f=await fixture({mode:'athlete'}),{page}=f;try{
  await page.locator('[data-point]').click();
  const point=page.locator('dialog[open]').filter({has:page.locator('[data-ct-checkin]')});
  // R7 : la première fois, l'accord sur les données de santé d'abord. Il s'écrit sur le compte avant que le point parte.
  const accord=page.locator('dialog[open]').filter({hasText:'données de santé'});
  await accord.waitFor();assert.equal(await point.count(),0);
  await accord.getByRole('button',{name:'J’accepte'}).click();
  await point.waitFor();
  assert.equal(await page.locator('[data-ct-templates], [data-modeles], [data-ct-checkins]').count(),0);
  assert.equal(await point.locator('input[name="shared"]').isChecked(),false,'rien n\'est montré au coach sans un geste');
  await point.locator('[data-note="sleep"] [data-choix="3"]').click();
  // La semaine de ce compte existe déjà : ses valeurs restent dans la feuille, et le partage reste celui d'avant.
  await audit(page,'dialog[open]');
  await point.getByRole('button',{name:'Enregistrer'}).click();
  await page.waitForFunction(()=>window.rpcCalls.some(c=>c.fn==='titan_coach_checkin_v1'));
  const c=(await appels(page)).find(c=>c.fn==='titan_coach_checkin_v1');
  assert.deepEqual((await appels(page)).map(c=>c.fn).filter(n=>/updateUser|checkin_v1/.test(n)),['updateUser','titan_coach_checkin_v1']);
  assert.equal(c.args.p_scores.sleep,3);assert.equal(c.args.p_shared,false);
  await fermees(page);
  await page.locator('[data-point]').click();
  await page.locator('[data-ct-share]').first().check();
  await page.waitForFunction(()=>window.rpcCalls.some(c=>c.fn==='titan_coach_checkin_share_v1'&&c.args.p_shared===true));
  assert.deepEqual(f.errors,[]);
 }finally{await f.context.close();}
});
test('E4.1 (E4-12): reporting a coach message sends a reason the server accepts and says it was sent',async()=>{
 const f=await fixture({mode:'athlete'}),{page}=f;try{
  await page.locator('[data-message-plus="m1"]').click();
  await page.locator('dialog[open] [data-choix="signaler"]').click();
  await page.locator('dialog[open]').last().getByRole('button',{name:'Signaler',exact:true}).click();
  await page.waitForFunction(()=>window.rpcCalls.some(c=>c.fn==='titan_coach_message_report_v1'));
  const c=(await appels(page)).find(c=>c.fn==='titan_coach_message_report_v1');
  assert.deepEqual(c.args,{p_message:'m1',p_reason:'other'});
  await page.getByText(`Message signalé à l’équipe TITAN, lu sous ${createRequire(import.meta.url)('../../js/core/accords.js').SIGNALEMENT_HEURES} heures.`).waitFor();
  assert.deepEqual(f.errors,[]);
 }finally{await f.context.close();}
});
