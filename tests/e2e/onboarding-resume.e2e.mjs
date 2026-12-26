// Real onboarding and local storage under production CSP. Synthetic account transitions only.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {before,after,test} from 'node:test';
import {chromium} from 'playwright';
const ROOT=new URL('../..',import.meta.url).pathname;
const POLICY=/Content-Security-Policy\s*=\s*"([^"]+)"/.exec(readFileSync(`${ROOT}/netlify.toml`,'utf8'))[1];
const B='00000000-0000-4000-8000-000000000951', PREFIX='titan_onboarding_draft_v1:';
let server,browser,BASE;
before(async()=>{
 const port=await new Promise(resolve=>{const s=createServer();s.listen(0,()=>{const p=s.address().port;s.close(()=>resolve(p));});});
 BASE=`http://127.0.0.1:${port}`;server=spawn(process.execPath,['tools/serve-public.mjs',String(port)],{cwd:ROOT,stdio:'ignore'});
 let ready=false;for(let i=0;i<50;i++){try{if((await fetch(BASE)).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,100));}
 assert.ok(ready);browser=await chromium.launch();
});
after(async()=>{await browser?.close();server?.kill();});
async function fixture(width=360,{blocked=false,query=''}={}){
 const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});
 await context.route('**/*',async route=>{
  if(new URL(route.request().url()).hostname!=='127.0.0.1')return route.abort('internetdisconnected');
  try{
   const response=await route.fetch(),headers={...response.headers()};
   if(route.request().resourceType()==='document')headers['content-security-policy']=POLICY;
   await route.fulfill({response,headers});
  }catch{/* a request still in flight when the page navigates or the context closes is already settled */}
 });
 if(blocked)await context.addInitScript(()=>{const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k.startsWith('titan_onboarding_'))throw Error('Synthetic storage failure');return set.call(this,k,v);};});
 const page=await context.newPage(),errors=[];page.setDefaultTimeout(2500);
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(/Content Security Policy/i.test(m.text()))errors.push(m.text());});
 await page.goto(BASE+'/onboarding'+query);await page.locator(query?'.ob-cap':'.ob-start').waitFor();
 const owner=await page.evaluate(()=>window.state.user.id);
 return {page,context,errors,owner};
}
async function close(context){await context.unrouteAll({behavior:'wait'});await context.close();}
const CAP={query:'?cap=1'};
const jour=(page,n)=>page.locator(`[data-jours] [data-choix="${n}"]`);
// R8 : un compte qui n'a pas choisi ses jours n'en a aucun de coché ; celui qui en a 3 les retrouve.
const coche=page=>page.locator('[data-jours] [data-choix][aria-checked="true"]').evaluateAll(l=>l.map(e=>e.dataset.choix));
const choisis=page=>page.locator('[data-cap-sport][aria-pressed="true"]').evaluateAll(l=>l.map(e=>e.dataset.capSport));
async function switchTo(page,id,user){
 await page.evaluate(({id,user})=>{
  window.titanAccountTransition={active:true,owner:id,epoch:(window.titanAccountTransition?.epoch||0)+1};
  window.dispatchEvent(new Event('titan:account-changing'));
  window.state.user=user||{...window.state.user,id,favoriteSports:[],weeklyGoalSessions:3,onboardingComplete:false,onboardedAt:null};
  window.titanAccountTransition.active=false;window.dispatchEvent(new Event('titan:account-changed'));
 },{id,user});
}
// L9 (ENT-03) : les quatre étapes et leur brouillon ont disparu. Ce qui les protégeait se rejoue ici sur l'objectif facultatif (« ?cap ») et
// sur le premier écran : rien n'est appliqué avant la réponse, un ancien brouillon s'efface sans jamais servir, un geste fait pour un compte
// ne vaut jamais pour un autre.
for(const width of [360,1280]){
 test(`onboarding resume: choices apply nothing before the answer and a reload starts again from the account's settings at ${width}px`,async()=>{
  const {page,context,errors}=await fixture(width,CAP);
  try{
   const before=await page.evaluate(()=>({sports:window.state.user.favoriteSports,target:window.state.user.weeklyGoalSessions,consent:window.TitanAnalytics.consent()}));
   await page.locator('[data-cap-sport="running"]').click();await jour(page,2).click();
   const lire=()=>page.evaluate(()=>({sports:window.state.user.favoriteSports,target:window.state.user.weeklyGoalSessions,consent:window.TitanAnalytics.consent()}));
   assert.deepEqual(await lire(),before);
   await page.reload();await jour(page,3).waitFor();
   assert.deepEqual(await coche(page),[]);assert.deepEqual(await choisis(page),[]);
   assert.deepEqual(await lire(),before);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);
  }finally{await close(context);}
 });
 test(`onboarding resume: return from another page keeps the first screen; the first door ends it at ${width}px`,async()=>{
  const {page,context,errors}=await fixture(width);
  try{
   await page.goto(BASE+'/service');await page.goto(BASE+'/onboarding');await page.locator('.ob-start').waitFor();
   assert.equal(await page.locator('#onboarding a[href^="/adventure"]').count(),0,'the adventure starts by itself: it is not a step');
   await page.locator('.entree-sports a[data-sport="running"]').click();await page.waitForURL('**/training?sport=running');
   assert.ok(await page.evaluate(()=>Date.parse(window.state.user.onboardedAt)>0));
   await page.goto(BASE+'/onboarding?again=1');await page.locator('.ob-start').waitFor();
   assert.deepEqual(errors,[]);
  }finally{await close(context);}
 });
}
test('onboarding resume: a draft of the former four steps, valid or not, is erased and never supplies a choice',async()=>{
 const {page,context,errors,owner}=await fixture();
 try{
  for(const kind of ['valid','syntax','expired','owner','version','sport'])for(const [query,ready] of [['','.ob-start'],['?cap=1','.ob-cap']]){
   await page.evaluate(({key,owner,kind})=>{
    const d={version:1,ownerId:owner,basis:'',updatedAt:Date.now(),step:2,sports:['running'],target:2};
    if(kind==='expired')d.updatedAt-=48*3600000+1;if(kind==='owner')d.ownerId='foreign';if(kind==='version')d.version=999;if(kind==='sport')d.sports=['invented'];
    localStorage.setItem(key,kind==='syntax'?'{':JSON.stringify(d));
   },{key:PREFIX+owner,owner,kind});
   await page.goto(BASE+'/onboarding'+query);await page.locator(ready).waitFor();
   assert.equal(await page.evaluate(key=>localStorage.getItem(key),PREFIX+owner),null,kind);
   assert.deepEqual(await page.evaluate(()=>window.state.user.favoriteSports||[]),[],kind);
   if(query){assert.deepEqual(await choisis(page),[],kind);assert.deepEqual(await coche(page),[],kind);}
  }
  assert.deepEqual(errors,[]);
 }finally{await close(context);}
});
test('onboarding resume: blocked storage does not prevent the session nor the objective',async()=>{
 for(const [options,door,url] of [[{blocked:true},'.entree-sports a[data-sport="running"]','**/training?sport=running'],[{blocked:true,...CAP},'[data-finish][href="/aujourdhui"]','**/aujourdhui'],[{blocked:true,...CAP},'[data-later]','**/aujourdhui']]){
  const {page,context,errors}=await fixture(360,options);
  try{await page.locator(door).click();await page.waitForURL(url);assert.deepEqual(errors,[]);}finally{await close(context);}
 }
});
test('onboarding resume: A→B→A never carries the choices of one account to the other',async()=>{
 const {page,context,errors,owner}=await fixture(360,CAP);
 try{
  const user=await page.evaluate(()=>structuredClone(window.state.user));
  await page.locator('[data-cap-sport="running"]').click();await jour(page,7).click();
  await switchTo(page,B);await jour(page,3).waitFor();
  assert.deepEqual(await choisis(page),[]);assert.deepEqual(await coche(page),['3']);
  await page.locator('[data-cap-sport="cycling"]').click();await jour(page,5).click();
  await switchTo(page,owner,user);await jour(page,3).waitFor();
  assert.deepEqual(await choisis(page),[]);assert.deepEqual(await coche(page),[]);assert.deepEqual(errors,[]);
 }finally{await close(context);}
});
test('onboarding resume: the search opened for A closes when the account changes and opens nothing for B',async()=>{
 const {page,context,errors}=await fixture();
 try{
  await page.locator('[data-chercher]').click();await page.locator('dialog[open] [data-recherche]').waitFor();
  await switchTo(page,B);await page.locator('.ob-start').waitFor();
  assert.equal(await page.locator('dialog[open]').count(),0);
  assert.equal(await page.evaluate(()=>window.state.user.onboardedAt),null);assert.equal(new URL(page.url()).pathname,'/onboarding');assert.deepEqual(errors,[]);
 }finally{await close(context);}
});
test('onboarding resume: a silent owner change invalidates the old click instead of applying it to B',async()=>{
 for(const [options,door] of [[{},'.entree-sports a[data-sport="running"]'],[CAP,'[data-finish][href="/aujourdhui"]']]){
  const {page,context,errors}=await fixture(360,options);
  try{
   if(options===CAP)await page.locator('[data-cap-sport="running"]').click();
   await page.evaluate(id=>{window.state.user={...window.state.user,id,favoriteSports:[],weeklyGoalSessions:3,onboardingComplete:false};},B);
   await page.locator(door).click();await page.locator(options===CAP?'.ob-cap':'.ob-start').waitFor();
   assert.deepEqual(await page.evaluate(()=>[window.state.user.favoriteSports,Boolean(window.state.user.onboardedAt),location.pathname]),[[],false,'/onboarding']);
   if(options===CAP)assert.deepEqual(await choisis(page),[]);
   assert.deepEqual(errors,[]);
  }finally{await close(context);}
 }
});
for(const [name,options,door] of [['session',{},'.entree-sports a[data-sport="running"]'],['objective',CAP,'[data-finish][href="/aujourdhui"]']]){
 test(`onboarding resume: a late finish cannot navigate, finish or mark the new owner (${name})`,async()=>{
  const {page,context,errors}=await fixture(360,options);
  try{
   await page.evaluate(()=>{window.saveState=()=>new Promise(resolve=>{window.releaseOldOnboarding=resolve;});});
   await page.locator(door).click();await page.locator('#onboarding[aria-busy="true"]').waitFor();
   await switchTo(page,B);await page.locator(options===CAP?'.ob-cap':'.ob-start').waitFor();
   await page.evaluate(async()=>{window.releaseOldOnboarding();await new Promise(resolve=>setTimeout(resolve,100));});
   assert.equal(new URL(page.url()).pathname,'/onboarding');
   assert.deepEqual(await page.evaluate(()=>[window.state.user.onboardingComplete,window.state.user.onboardedAt]),[false,null]);
   assert.equal(await page.locator('#onboarding').getAttribute('aria-busy'),null);assert.deepEqual(errors,[]);
  }finally{await close(context);}
 });
 test(`onboarding resume: silent owner replacement during finish unlocks a fresh page (${name})`,async()=>{
  const {page,context,errors}=await fixture(360,options);
  try{
   await page.evaluate(()=>{window.saveState=()=>new Promise(resolve=>{window.releaseOldOnboarding=resolve;});});
   await page.locator(door).click();await page.locator('#onboarding[aria-busy="true"]').waitFor();
   await page.evaluate(id=>{window.state.user={...window.state.user,id,favoriteSports:[],weeklyGoalSessions:3,onboardingComplete:false,onboardedAt:null};window.releaseOldOnboarding();},B);
   await page.locator('#onboarding:not([aria-busy]) '+(options===CAP?'.ob-cap':'.ob-start')).waitFor();
   assert.equal(new URL(page.url()).pathname,'/onboarding');
   assert.deepEqual(await page.evaluate(()=>[window.state.user.onboardingComplete,window.state.user.onboardedAt]),[false,null]);assert.deepEqual(errors,[]);
  }finally{await close(context);}
 });
}
test('onboarding resume: same-owner client and epoch replacements discard stale clicks',async()=>{
 const {page,context,errors}=await fixture(360,CAP);
 try{
  for(const replacement of ['client','epoch']){
   await page.locator('[data-cap-sport="running"]').click();
   await page.evaluate(kind=>{if(kind==='client')window.titanClient={};else window.titanAccountTransition={active:false,epoch:(window.titanAccountTransition?.epoch||0)+1};},replacement);
   await page.locator('[data-finish][href="/aujourdhui"]').click();await page.locator('.ob-cap').waitFor();
   assert.deepEqual(await choisis(page),[]);assert.equal(new URL(page.url()).pathname,'/onboarding');
   assert.deepEqual(await page.evaluate(()=>window.state.user.favoriteSports||[]),[]);
  }
  assert.deepEqual(errors,[]);
 }finally{await close(context);}
});
test('onboarding first victory: the sport touched opens its real form, invents no session and gives nothing',async()=>{
 const {page,context,errors}=await fixture();
 try{
  const lire=()=>page.evaluate(()=>({history:window.state.history,xp:window.state.user.xp,credits:window.state.user.credits}));
  const before=await lire();
  await page.locator('.entree-sports a[data-sport="swimming"]').click();
  await page.waitForURL('**/training?sport=swimming');await page.locator('[data-k="meters"]').waitFor();
  assert.deepEqual(await lire(),before);assert.deepEqual(errors,[]);
 }finally{await close(context);}
});
