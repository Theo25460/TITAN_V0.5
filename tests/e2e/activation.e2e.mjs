// Real public/start/save/signup paths; local guest data only and all external traffic blocked.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {before,after,test} from 'node:test';
import {chromium} from 'playwright';
const ROOT=new URL('../..',import.meta.url).pathname;
const POLICY=/Content-Security-Policy\s*=\s*"([^"]+)"/.exec(readFileSync(`${ROOT}/netlify.toml`,'utf8'))[1];
let server,browser,BASE;
before(async()=>{
 const port=await new Promise(resolve=>{const s=createServer();s.listen(0,()=>{const port=s.address().port;s.close(()=>resolve(port));});});
 BASE=`http://127.0.0.1:${port}`;server=spawn(process.execPath,['tools/serve-public.mjs',String(port)],{cwd:ROOT,stdio:'ignore'});
 let ready=false;for(let i=0;i<50;i++){try{if((await fetch(BASE+'/')).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,100));}
 assert.ok(ready);browser=await chromium.launch();
});
after(async()=>{await browser?.close();server?.kill();});
async function fixture(width){
 const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});
 await context.route('**/*',async route=>{
  if(new URL(route.request().url()).hostname!=='127.0.0.1')return route.abort('internetdisconnected');
  try{
   const response=await route.fetch(),headers={...response.headers()};
   if(route.request().resourceType()==='document')headers['content-security-policy']=POLICY;
   await route.fulfill({response,headers});
  }catch{/* a request still in flight when the page navigates or the context closes is already settled */}
 });
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(/Content Security Policy/i.test(m.text()))errors.push(m.text());});page.setDefaultTimeout(4000);
 return {context,page,errors};
}
for(const width of [360,1280]){
 test(`activation: free offer separates immediate use from prepared additions at ${width}px`,async()=>{
  const {context,page,errors}=await fixture(width);
  try{
   await page.goto(BASE+'/');
   const offers=page.locator('#offres');
   assert.doesNotMatch(await offers.textContent(),/ouvre plus de monde/);
   // L9 (PUB-03): the offers are folded under their own question, one touch away.
   assert.equal(await offers.locator('[data-availability="now"]').isVisible(),false);
   await offers.locator('summary').click();
   await offers.locator('[data-availability="now"]').waitFor();
   assert.match(await offers.locator('[data-availability="now"]').textContent(),/journal|Journal/);
   // The Android offer is available, with no checkout on the web.
   assert.match(await offers.locator('[data-availability="android"]').textContent(),/disponible sur Android avec Google Play/);
   assert.match(await offers.locator('[data-availability="android"]').textContent(),/Aucun paiement sur le site/);
   assert.match(await offers.textContent(),/routines/);
   if(process.env.TITAN_QA_SCREENSHOTS){await offers.scrollIntoViewIfNeeded();await page.screenshot({path:`/tmp/titan-activation-offer-${width}.png`});}
   assert.equal(await offers.getByRole('link',{name:'Commencer gratuitement',exact:true}).getAttribute('href'),'/onboarding');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no horizontal overflow');
   assert.deepEqual(errors,[]);
  }finally{await context.unrouteAll({behavior:'wait'});await context.close();}
 });
 test(`activation: onboarding offers optional adventure before a session without promising a badge at ${width}px`,async()=>{
  const {context,page,errors}=await fixture(width);
  try{
   await page.goto(BASE+'/onboarding');
   // L9 (ENT-03) : le premier écran ne parle plus de l'aventure ; elle se trouve à sa place, dans la barre et sur l'Accueil.
   await page.locator('.ob-start').waitFor();
   assert.doesNotMatch(await page.locator('#onboarding').textContent(),/balise|aventure/i);
   if(process.env.TITAN_QA_SCREENSHOTS)await page.screenshot({path:`/tmp/titan-activation-onboarding-${width}.png`,fullPage:true});
   const history=await page.evaluate(()=>window.state.history.length);
   await page.goto(BASE+'/adventure');
   await page.waitForFunction(()=>window.TitanAdventure?.status==='ready');
   // D3 (L5): the first world starts by itself when the page opens, with nothing lit and nothing counted from before.
   await page.waitForFunction(()=>window.TitanAdventure.snapshot.campaigns.some(c=>c.chapter>0));
   assert.deepEqual(await page.evaluate(()=>window.TitanAdventure.snapshot.campaigns.filter(c=>c.chapter>0).map(c=>[c.id,c.chapter,c.route,c.evidence.days])),[['aube',1,'rhythm',0]]);
   assert.equal(await page.evaluate(()=>window.TitanAdventure.snapshot.rewards.length),0,'no badge without a session');
   assert.equal(await page.evaluate(()=>window.state.history.length),history,'no activity or retroactive reward invented');
   await page.goto(BASE+'/aujourdhui');
   await page.locator('#qg[aria-busy="false"]').waitFor();
   assert.equal(await page.locator('#qg .bt.s').getAttribute('href'),'/training','first Accueil action is recording');
   assert.equal(await page.locator('.asc-topbar .coq-portrait, .asc-rail a[href="/profile"]').filter({visible:true}).count()>=1,true,'progression remains a secondary path');
   // D3 : l'aventure démarre seule à la première séance ; l'Accueil n'annonce aucun gain avant.
   assert.doesNotMatch(await page.locator('#qg').textContent(),/débloque|balise 1/);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no horizontal overflow');
   assert.deepEqual(errors,[]);
  }finally{await context.unrouteAll({behavior:'wait'});await context.close();}
 });
 test(`activation: guest recap links directly to signup and keeps the saved session at ${width}px`,async()=>{
  const {context,page,errors}=await fixture(width);
  try{
   await page.goto(BASE+'/training?sport=running');
   await page.waitForFunction(()=>window.TitanAdventure?.status==='ready'&&window.TitanQueue);
   await page.locator('[data-k="distance"]').fill('5');
   await page.locator('[data-k="durM"]').fill('30');
   await page.locator('[data-act="save"]').click();
   await page.locator('[data-test="resultat"][open]').waitFor();
   const saved=await page.evaluate(()=>({id:window.state.history[0].id,owner:window.state.user.id,count:window.state.history.length}));
   const dialog=page.locator('[data-test="resultat"][open]');
   const signup=dialog.getByRole('link',{name:'Créer mon compte',exact:true});await signup.waitFor();
   assert.equal(await signup.getAttribute('href'),'/login?mode=signup');
   assert.match(await dialog.textContent(),/cet appareil/);
   if(process.env.TITAN_QA_SCREENSHOTS)await page.screenshot({path:`/tmp/titan-activation-moment-${width}.png`,fullPage:true});
   await signup.click();await page.waitForURL('**/login?mode=signup');
   await page.locator('[name="terms"]').waitFor();
   assert.equal(await page.locator('[name="terms"]').isVisible(),true,'real signup form selected');
   assert.equal(await page.locator('[data-a-garder]').innerText(),'Crée ton compte pour garder ta course de 5\u00a0km.','ENT-07: the session just recorded is recalled');
   await page.goto(BASE+'/journal');await page.waitForFunction(id=>window.state?.history?.some(l=>l.id===id),saved.id);
   assert.equal(await page.evaluate(()=>window.state.history.length),saved.count,'signup navigation never erases the guest activity');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no horizontal overflow');
   assert.deepEqual(errors,[]);
  }finally{await context.unrouteAll({behavior:'wait'});await context.close();}
 });
}

for (const width of [360, 390, 1280]) {
 test(`activation: nothing covers the sports of the first screen, nor what follows them, at ${width}px`, async () => {
  const {context, page} = await fixture(width);
  try {
   await page.setViewportSize({width, height:844});
   await page.goto(BASE+'/onboarding?again=1');
   await page.locator('.ob-start').waitFor();
   const couverts = await page.locator('.entree-sports a, .duo .bt').evaluateAll((liste) => liste.filter((el) => {
     el.scrollIntoView({block:'nearest'});
     const r = el.getBoundingClientRect(), dessus = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
     return !(dessus && el.contains(dessus));
   }).map((el) => el.textContent));
   assert.deepEqual(couverts, []);
   await page.locator('.entree-sports a').last().click();
   await page.waitForURL('**/training?sport=*');
  } finally {await context.unrouteAll({behavior:'wait'});await context.close();}
 });
}
