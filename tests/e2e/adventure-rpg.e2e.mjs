import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
let browser,server,base;
const ROOT=new URL('../..',import.meta.url).pathname;
before(async()=>{
 const port=await new Promise(resolve=>{const probe=createServer();probe.listen(0,()=>{const p=probe.address().port;probe.close(()=>resolve(p));});});
 base=`http://127.0.0.1:${port}`;server=spawn(process.execPath,['tools/serve-public.mjs',String(port)],{cwd:ROOT,stdio:'ignore'});
 for(let i=0;i<60;i++){try{if((await fetch(base+'/')).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
 browser=await chromium.launch();
});
after(async()=>{await browser?.close();server?.kill();});

// L5 (HUMAN DESIGN III) : les trois « pistes » de la semaine sont devenues une ligne de la feuille des quêtes, et les onglets de région
// une feuille « Changer de monde ». Les deux essais gardent leurs protections : le sport favori, un seul choix par appui, le focus tenu.
const pageAventure = async (chemin) => {
 const context = await browser.newContext({viewport:{width:320,height:760},serviceWorkers:'block',reducedMotion:'reduce'});
 await context.route(/^https?:\/\/(?!127\.0\.0\.1)/,route=>route.abort());
 const page = await context.newPage();
 await page.goto(base+chemin);
 await page.locator('[data-mission="depart"]').waitFor();
 return {context,page};
};
test('the free quest of the week suggests a declared favorite and opens its session', async () => {
 const {context,page} = await pageAventure('/adventure');
 try {
  await page.evaluate(() => {
   window.state.user.favoriteSports = ['swimming'];
   dispatchEvent(new Event('titan:adventure-updated'));
  });
  await page.locator('[data-mission] [data-ouvrir="quetes"]').click();
  const quetes = page.locator('dialog[open]');
  await quetes.locator('[data-quete="libre"]').waitFor();
  assert.ok(await quetes.locator('[data-quete]').count() <= 3);
  const libre = quetes.locator('[data-quete="libre"]');
  assert.equal(await libre.getAttribute('href'), '/training?sport=swimming');
  assert.match(await libre.innerText(), /Natation/);
 } finally { await context.close(); }
});

test('changing world by keyboard: one press, one choice, the focus and the address follow', async () => {
 const {context,page} = await pageAventure('/adventure?world=aube');
 try {
  const ouvrir = page.getByRole('button',{name:'Changer de monde'});
  await ouvrir.focus();
  await page.keyboard.press('Enter');
  const feuille = page.locator('dialog[open][data-feuille="mondes"]');
  await feuille.waitFor();
  assert.deepEqual(await feuille.locator('[data-monde]').evaluateAll(l=>l.map(e=>e.dataset.monde)),['aube','marees','forge','aurores']);
  assert.equal(await feuille.locator('[aria-current="true"]').getAttribute('data-monde'),'aube');
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>!document.querySelector('dialog[open], dialog.feuille')&&!history.state?.titanCouche);
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.ouvrir),'mondes');
  // Une réponse qui arrive pendant l'appui ne redonne pas le bouton sous un autre doigt : un seul choix part.
  await page.keyboard.press('Enter');
  await feuille.waitFor();
  await feuille.locator('[data-monde="aurores"]').focus();
  await page.evaluate(()=>{ window.choix=0; document.addEventListener('click',e=>{ if(e.target.closest('[data-monde]')) window.choix++; },true); });
  await page.keyboard.down('Space');
  await page.evaluate(()=>dispatchEvent(new Event('titan:periodic-quests-updated')));
  await page.keyboard.down('Space'); // auto-repeat while held
  await page.keyboard.up('Space');
  await page.waitForFunction(()=>document.querySelector('main h1').textContent==='La citadelle des Aurores');
  assert.equal(await page.evaluate(()=>window.choix),1);
  assert.equal(new URL(page.url()).searchParams.get('world'),'aurores');
  await page.waitForFunction(()=>document.activeElement?.tagName==='H1');
  assert.equal(await page.locator('[data-carte]').count(),1);
 } finally { await context.close(); }
});

async function fixture({active=true,slow=false}={}){
 const context=await browser.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});
 await context.route(/^https?:\/\/(?!127\.0\.0\.1)/,r=>r.abort());
 await context.addInitScript(() => { localStorage.setItem('titan_first_run_guide_v2','done'); });
 const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'/adventure');await page.waitForFunction(()=>window.TitanAdventure?.status==='ready');
 await page.evaluate(({active,slow})=>{
  const owner='00000000-0000-4000-8000-000000000123';window.state.user.id=owner;window.state.meta={...window.state.meta,firstRunGuideSeen:true,firstRunGuideVersion:'v2'};window.titanCloseFirstRunGuide?.();
  window.titanClient.auth.getSession=async()=>({data:{session:{user:{id:window.state.user.id},access_token:`token-${window.state.user.id}`}}});
  window.rpgCalls=[];window.rpgSlow=slow;
  const s={version:1,owner,world:'aube',active,chapter:9,target:15,days:9,effort:270,rewards:[],familyTitles:[],milestones:[]};
  s.milestones=window.TitanAdventureRpg.path('aube').map(n=>({...n,earned:false,ready:n.ordinal===1,effortTarget:n.ordinal*15,daysTarget:Math.ceil(n.ordinal/2)}));
  window.rpgData=s;
  window.titanClient.rpc=(name,args)=>({setHeader:async(header,token)=>{
   window.rpgHeaders=window.rpgHeaders||[];window.rpgHeaders.push([header,token]);
   window.rpgCalls.push([name,args]);
   if(window.rpgSlow){await new Promise(resolve=>window.releaseRpg=resolve);}
   if(args.p_action==='start')s.active=true;
   if(args.p_action==='claim'){
    s.rewards.push({ordinal:args.p_ordinal,choice:args.p_choice,earnedAt:new Date().toISOString()});
    s.milestones.forEach(n=>{n.earned=s.rewards.some(r=>r.ordinal===n.ordinal);n.ready=n.ordinal===args.p_ordinal+1;});
   }
   return {data:JSON.parse(JSON.stringify(s)),error:null};
  }});
  window.TitanRpgPanel.reset();const host=document.createElement('section');host.dataset.rpgHost='';host.id='rpg-test';host.style.paddingBottom='96px';document.body.replaceChildren(host);
  window.TitanRpgPanel.mount(host,'aube');
 },{active,slow});
 return {context,page,errors};
}
test('18 real milestones, narrative choice, confirmed bestiary and narrow layout',async()=>{
 const {context,page,errors}=await fixture();try{
  // Une seule étape à la fois ; les dix-huit sont dans la feuille du chemin.
  await page.locator('[data-rpg-action="claim"]').waitFor();
  const chemin=page.locator('dialog[open][data-feuille="chemin"]');
  const voir=async()=>{await page.locator('[data-rpg-chemin]').click();await chemin.waitFor();};
  const fermer=async()=>{await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.querySelector('dialog[open], dialog.feuille')&&!history.state?.titanCouche);};
  assert.equal(await page.locator('[data-rpg-action="claim"]').count(),1);
  await voir();assert.equal(await chemin.locator('[data-jalon]').count(),18);assert.equal(await chemin.locator('[data-jalon][aria-current="step"]').count(),1);await fermer();
  await page.locator('[data-rpg-action="claim"]').click();
  await page.locator('[data-rpg-choice="1"]').click();
  await voir();assert.match(await chemin.innerText(),/Tu prends le temps d’écouter/);assert.equal(await chemin.locator('[data-bestiaire]').count(),0);await fermer();
  await page.locator('[data-rpg-action="claim"]').click();
  await page.waitForFunction(()=>window.rpgData.rewards.length===3&&document.querySelector('#rpg-test').getAttribute('aria-busy')!=='true');
  await voir();assert.equal(await chemin.locator('[data-bestiaire] .lig').count(),1);assert.equal(await chemin.locator('[data-etat="fait"]').count(),3);await fermer();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.equal(await page.evaluate(()=>window.rpgCalls.filter(([name,args])=>args.p_action==='claim').length),3);
  assert.equal(await page.evaluate(()=>window.rpgHeaders.every(([key,token])=>key==='Authorization'&&token==='Bearer token-00000000-0000-4000-8000-000000000123')),true);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});
test('opt-in is explicit and double-click never sends two start writes',async()=>{
 const {context,page,errors}=await fixture({active:false});try{
  const button=page.locator('[data-rpg-action="start"]');await button.waitFor();
  assert.equal(await page.evaluate(()=>window.rpgCalls.filter(([,a])=>a.p_action).length),0);
  await button.dblclick();await page.locator('[data-rpg-chemin]').waitFor();
  assert.equal(await page.evaluate(()=>window.rpgCalls.filter(([,a])=>a.p_action==='start').length),1);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});
test('account switch clears visible data and drops an in-flight foreign snapshot',async()=>{
 const {context,page,errors}=await fixture({slow:true});try{
  await page.waitForFunction(()=>typeof window.releaseRpg==='function');
  await page.evaluate(()=>{window.state.user.id='00000000-0000-4000-8000-000000000456';dispatchEvent(new Event('titan:account-changing'));window.releaseRpg();});
  await page.waitForTimeout(100);
  assert.equal(await page.locator('[data-rpg-chemin],[data-ordinal]').count(),0);
  assert(!/Renard|lucioles/.test(await page.locator('#rpg-test').innerText()));assert.deepEqual(errors,[]);
 }finally{await context.close();}
});
