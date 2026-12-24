// Real UI with synthetic relationships; no real users, downloads contain fixture values only.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {readFileSync} from 'node:fs';
import {before,after,test} from 'node:test';
import {chromium} from 'playwright';
import {audit as axe,chezLeCoach,feuilleAvec,fermees,lu,tient} from './_coaching.mjs';
const ROOT=new URL('../..',import.meta.url).pathname,A='00000000-0000-4000-8000-000000000841',B='00000000-0000-4000-8000-000000000842';
const ago=n=>new Date(Date.now()-n*86400000).toISOString().slice(0,10),month=()=>ago(0).slice(0,7);
let server,browser,BASE;
before(async()=>{const port=await new Promise(resolve=>{const s=createServer();s.listen(0,()=>{const p=s.address().port;s.close(()=>resolve(p));});});BASE=`http://127.0.0.1:${port}`;server=spawn(process.execPath,['tools/serve-public.mjs',String(port)],{cwd:ROOT,stdio:'ignore'});for(let i=0;i<50;i++){try{if((await fetch(BASE)).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}browser=await chromium.launch();});
after(async()=>{await browser?.close();server?.kill();});
async function fixture({width=360,enabled=true,pages=false,partialTasks=false,exportFailure='',holdExport=false,ou='liste'}={}){
 const context=await browser.newContext({viewport:{width,height:1000},serviceWorkers:'block',acceptDownloads:true});await context.route(/^https?:\/\/(?!127\.0\.0\.1)/,r=>r.abort());
 const page=await context.newPage();page.setDefaultTimeout(5000);const calls=[],downloads=[],errors=[];let exportReads=0,snapshotReads=0,release;
 page.on('download',d=>downloads.push(d));page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/js/app/coaching.js?*',r=>r.fulfill({contentType:'text/javascript',body:''}));await page.goto(BASE+chezLeCoach(ou==='liste'?'':'one'));await page.waitForFunction(()=>window.TitanAdventure?.status==='ready');
 await page.evaluate(({A,enabled})=>{window.state.user.id=A;window.state.history=[{sport:'running',unit:'min',val:9999,date:new Date().toISOString(),details:{note:'OWN_PRIVATE'}}];window.titanClient={auth:{getSession:async()=>({data:{session:{user:{id:window.state.user.id},access_token:'fixture'}}})}};const old=window.titanFlags.enabled;window.workspaceFlag=enabled;window.titanFlags.enabled=(k,f)=>['screens.coachworkspace','screens.coachcalendar','screens.coachexport'].includes(k)?window.workspaceFlag:old(k,f);},{A,enabled});
 const links=[['one','Émilie','running'],['two','Malo','yoga'],['three','Amélie',null],['four','Rachid','running'],['five','Lou','running'],['six','Sacha','yoga']].map(([id,name,sport])=>({id,coach_id:A,athlete_id:'athlete-'+id,athlete_name:name,coach_name:'Coach',sport,since_date:ago(50),accepted_at:ago(50)+'T12:00:00Z',revision:1,share_notes:true,share_details:true}));
 await page.route('**/rest/v1/rpc/titan_coach_portal',async route=>{
  const {p_action:action,p_data:data}=route.request().postDataJSON();calls.push({action,data});
  const link=links.find(l=>l.id===data.link_id)||links[0];let body,status=200;
  if(action==='snapshot'){snapshotReads++;body={owner:A,capacity:8,invites:[],links:exportFailure==='revoked'&&snapshotReads>=3?[]:links.map(l=>exportFailure==='revision'&&snapshotReads>=3?{...l,revision:2}:l)};}
  if(action==='sessions'){
   const isExport=snapshotReads>=2; if(isExport){exportReads++;if(holdExport&&exportReads===1)await new Promise(r=>release=r);}
   const count=pages?101:2,offset=data.offset||0;
   const rows=Array.from({length:Math.min(100,count-offset)},(_,i)=>({id:link.id+'-'+(offset+i),sport:'running',date:ago(2)+'T12:00:00Z',unit:'km',val:5,details:{duration:offset+i===0?0:30,note:'SECRET_NOTE',trace:[1,2],bio:{rpe:8}}}));
   body={owner:A,link_id:link.id,revision:1,from_date:data.from_date,to_date:data.to_date,rows,total:count};
   if(isExport&&exportFailure==='network'){status=503;body={message:'UNAVAILABLE'};}
   if(isExport&&exportFailure==='foreign')body.owner=B;
   if(isExport&&exportFailure==='duplicate'&&offset)body.rows[0].id=link.id+'-0';
  }
  if(action==='assignments')body={link_id:link.id,revision:1,total:partialTasks?5:3,rows:[{id:'a',title:'Endurance',sport:'running',status:'accepted',planned_date:month()+'-03'},{id:'b',title:'Repos choisi',sport:'yoga',status:'declined',planned_date:month()+'-03'},{id:'c',title:'Réalisée',sport:'running',status:'completed',planned_date:month()+'-05'}]};
  await route.fulfill({status,contentType:'application/json',body:JSON.stringify(body||{})}).catch(()=>{});
 });
 await page.addScriptTag({path:ROOT+'/js/app/coaching.js'});
 const export_=page.getByRole('button',{name:'Télécharger les séances (CSV)',exact:true}),f={page,context,calls,downloads,errors,export_,release:()=>release?.()};
 if(ou==='liste'){await page.waitForFunction(()=>{const r=[...document.querySelectorAll('[data-roster-results] [data-sportif]')];return r.length===5&&r.every(x=>/Cette semaine|Vu |5 km|1 séance|30 min/.test(x.innerText.replace(/\s/g,' ')));});return f;}
 await page.getByRole('heading',{name:'Émilie',level:1}).waitFor();await page.locator('[data-propositions]').waitFor();
 if(ou==='page')return f;
 if(ou==='calendrier'){await page.locator('[data-calendrier]').click();f.cal=feuilleAvec(page,'[data-co-calendar]');await f.cal.waitFor();return f;}
 await page.locator('[data-bilan-ouvrir]').first().click();f.bilan=feuilleAvec(page,'[data-bilan]');await f.bilan.locator('[data-combien]').waitFor();
 return f;
}
async function audit(page,selector){await axe(page,selector);assert.equal(await tient(page),true);}
const changerDeCompte=page=>page.evaluate(B=>{window.titanAccountTransition={active:true,epoch:(window.titanAccountTransition?.epoch||0)+1};window.dispatchEvent(new Event('titan:account-changing'));window.state.user.id=B;},B);
const sportif=(page,id)=>page.locator(`[data-roster-results] [data-sportif="${id}"]`);

test('Coach roster searches accents, filters shared sports without requests and selects the correct athlete',async()=>{
 for(const width of [360,1280]){const f=await fixture({width}),{page}=f;try{
  await page.locator('[data-co-roster]').waitFor();const before=f.calls.length;
  const tous=page.locator('[data-roster-results] [data-sportif]');
  await page.getByLabel('Chercher un sportif').fill('EMILIE');assert.equal(await tous.count(),1);assert.equal(await sportif(page,'one').count(),1);assert.equal(f.calls.length,before);
  await page.getByLabel('Chercher un sportif').fill('');
  // Le filtre suit le sport du partage : « yoga » garde Malo et Sacha, et Amélie qui partage tous ses sports.
  await page.locator('[data-roster-sport]').click();await page.locator('dialog[open] [data-choix="yoga"]').click();await fermees(page);
  await page.waitForFunction(()=>document.querySelectorAll('[data-roster-results] [data-sportif]').length===3);
  assert.deepEqual((await tous.evaluateAll(x=>x.map(y=>y.dataset.sportif))).sort(),['six','three','two']);
  assert.equal(f.calls.length,before);
  await audit(page,'#coaching');
  // Aucune page de sportif n'est ouverte tant que le coach n'en a pas choisi un.
  assert.equal(await page.locator('[data-bilan-ouvrir], [data-propositions]').count(),0);
  await sportif(page,'two').locator('a').first().click();await page.getByRole('heading',{name:'Malo',level:1}).waitFor();
  await page.locator('[data-propositions]').waitFor();
  const lus=f.calls.slice(before).filter(c=>c.data?.link_id).map(c=>c.data.link_id);assert.ok(lus.length);assert.deepEqual([...new Set(lus)],['two']);
  await audit(page,'#coaching');assert.deepEqual(f.errors,[]);
 }finally{await f.context.close();}}
});
test('Coach roster preserves search focus through flag refresh and clears on account change',async()=>{
 const f=await fixture(),{page}=f;try{
  const search=page.getByLabel('Chercher un sportif');await search.fill('EM');await search.focus();const before=f.calls.length;
  await page.evaluate(()=>window.dispatchEvent(new Event('titan:flags-updated')));
  assert.equal(await search.inputValue(),'EM');assert.equal(await search.evaluate(e=>e===document.activeElement),true);assert.equal(f.calls.length,before);
  await changerDeCompte(page);
  assert.equal(await page.locator('[data-co-roster]').count(),0);assert.equal(await page.locator('[data-co-calendar], [data-sportif]').count(),0);
  assert.doesNotMatch(await lu(page.locator('main')),/Émilie|Malo|Amélie/);
 }finally{await f.context.close();}
});
test('Coach calendar groups proposals by local day, filters statuses, navigates months with focus and reports partial pages',async()=>{
 const f=await fixture({partialTasks:true,ou:'calendrier'}),{page,cal}=f;try{
  assert.match(await lu(cal.locator('[data-calendar-partiel]')),/3 séances lues sur 5/);assert.equal(await cal.locator('[data-calendar-suite]').count(),1);
  assert.equal(await cal.locator('[data-calendar-day]').count(),2);assert.match(await lu(cal.locator('[data-calendar-day]').first()),/ 3 /);assert.match(await lu(cal.locator('[data-calendar-day]').last()),/ 5 /);
  assert.doesNotMatch(await lu(cal),/UTC/);
  await cal.locator('[data-calendar-status="declined"]').click();assert.equal(await cal.locator('[data-calendar-task]').count(),1);assert.match(await lu(cal.locator('[data-calendar-task]')),/Repos choisi[\s\S]*Refusée/);
  const before=f.calls.length,suivant=cal.getByRole('button',{name:'Mois suivant',exact:true});await suivant.click();assert.equal(await cal.locator('[data-calendar-task]').count(),0);assert.match(await lu(cal),/Aucune séance ce mois-ci/);assert.equal(await suivant.evaluate(e=>e===document.activeElement),true);
  await cal.getByRole('button',{name:'Ce mois-ci',exact:true}).click();assert.equal(await cal.locator('[data-calendar-task]').count(),1);assert.equal(f.calls.length,before);await audit(page,'dialog[open]');
 }finally{await f.context.close();}
});
test('CSV rechecks access before and after paginated reads and downloads allowlisted complete data',async()=>{
 const f=await fixture({pages:true,ou:'bilan'}),{page}=f;try{
  const before=f.calls.length,pending=page.waitForEvent('download');await f.export_.click();
  const download=await pending,path=await download.path(),text=readFileSync(path,'utf8');assert.match(download.suggestedFilename(),/^titan-coach-.*\.csv$/);
  assert.equal(text.trim().split('\r\n').length,102);assert.ok(!text.includes('SECRET_NOTE'));assert.ok(!text.includes('OWN_PRIVATE'));assert.ok(!text.includes('rpe'));assert.ok(text.includes(';"0";'));
  assert.deepEqual(f.calls.slice(before).map(c=>c.action),['snapshot','sessions','sessions','snapshot']);assert.deepEqual(f.calls.slice(before).filter(c=>c.action==='sessions').map(c=>c.data.offset),[0,100]);
  assert.match(await lu(page.locator('[data-export-status]')),/101/);assert.deepEqual(f.errors,[]);
 }finally{await f.context.close();}
});
for(const failure of ['revoked','revision','network','foreign','duplicate'])test('CSV refuses '+failure+' without creating a downloadable file',async()=>{
 const f=await fixture({exportFailure:failure,pages:failure==='duplicate',ou:'bilan'}),{page}=f;try{
  await f.export_.click();await page.locator('[data-export-error]').filter({hasText:/./}).waitFor();assert.equal(f.downloads.length,0);assert.deepEqual(f.errors,[]);
 }finally{await f.context.close();}
});
for(const transition of ['account','flag','athlete','mode','period'])test('CSV discards a pending result after '+transition+' change',async()=>{
 const f=await fixture({holdExport:true,ou:'bilan'}),{page}=f;try{
  await f.export_.click();await page.waitForFunction(()=>document.querySelector('[data-export-status]')?.textContent.includes('Lecture'));
  if(transition==='account')await changerDeCompte(page);
  if(transition==='flag')await page.evaluate(()=>{window.workspaceFlag=false;window.dispatchEvent(new Event('titan:flags-updated'));window.workspaceFlag=true;window.dispatchEvent(new Event('titan:flags-updated'));});
  // Le bilan est une feuille : changer de sportif ou de côté passe d'abord par sa fermeture.
  if(transition==='athlete'||transition==='mode'){await f.bilan.getByRole('button',{name:'Fermer'}).first().click();await fermees(page);}
  if(transition==='athlete'){await page.locator('[data-co-retour]').click();await sportif(page,'two').locator('a').first().click();await page.getByRole('heading',{name:'Malo',level:1}).waitFor();}
  if(transition==='mode')await page.evaluate(()=>window.TitanCoach.aller({cote:'athlete'}));
  if(transition==='period')await f.bilan.locator('[data-periode="trimestre"]').click();
  f.release();await page.evaluate(()=>new Promise(r=>setTimeout(r,100)));assert.equal(f.downloads.length,0);assert.deepEqual(f.errors,[]);
 }finally{f.release();await f.context.close();}
});
test('workspace additions remain off by default and absent from the athlete side',async()=>{
 const f=await fixture({enabled:false}),{page}=f;try{
  assert.equal(await page.locator('[data-co-roster]').count(),0);
  await page.evaluate(()=>{window.workspaceFlag=true;window.dispatchEvent(new Event('titan:flags-updated'));});await page.locator('[data-co-roster]').waitFor();
  await page.evaluate(()=>window.TitanCoach.aller({cote:'athlete'}));
  await page.locator('[data-co-roster]').waitFor({state:'detached'});assert.equal(await page.locator('[data-calendrier], [data-bilan-ouvrir], [data-co-export]').count(),0);
 }finally{await f.context.close();}
 const g=await fixture({enabled:false,ou:'page'});try{const {page:p}=g;
  assert.equal(await p.locator('[data-calendrier]').count(),0);await p.locator('[data-bilan-ouvrir]').first().click();await p.locator('[data-combien]').waitFor();assert.equal(await p.locator('[data-co-export]').count(),0);
 }finally{await g.context.close();}
});


test('roster flag changes retain an athlete navigation path without a second list',async()=>{
 const f=await fixture(),{page}=f;try{
  await page.locator('[data-co-roster]').waitFor();
  await page.evaluate(()=>{window.workspaceFlag=false;window.dispatchEvent(new Event('titan:flags-updated'));});
  assert.equal(await page.locator('[data-co-roster]').count(),0);await sportif(page,'two').locator('a').first().click();await page.getByRole('heading',{name:'Malo',level:1}).waitFor();
  await page.evaluate(()=>{window.workspaceFlag=true;window.dispatchEvent(new Event('titan:flags-updated'));});
  await page.locator('[data-co-retour]').click();await page.locator('[data-co-roster]').waitFor();assert.equal(await page.locator('[data-co-tableau]').count(),1);
 }finally{await f.context.close();}
});
