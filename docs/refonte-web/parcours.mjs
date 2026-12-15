// Exécuter depuis la racine du dépôt. Le serveur lit exclusivement la copie locale donnée.
import { chromium, firefox, webkit } from 'playwright';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { buildConnectedData, connectedScript, buildHistory } from '../../tools/visual/fixture-connected.mjs';
const [source='.', out='test-results/signature', ...selection]=process.argv.slice(2);
const port=process.env.PORT || '8234', base='http://127.0.0.1:'+port;
const server=spawn(process.execPath,[process.cwd()+'/tools/local-static-server.mjs'],{cwd:source,env:{...process.env,PORT:port},stdio:'ignore'});
server.unref();
process.on('exit',()=>server.kill());
const pub='index sports suivi-velo carnet-musculation journal-course-a-pied suivi-escalade titan-plus fonctionnalites de/datenschutz en/index de/index service 404 dynamic-page login onboarding aventures-sportives changelog comprendre-mes-donnees debuter-titan defis-sportifs journal-entrainement legal_cgu legal_hub legal_mentions legal_privacy motivation-sport network-error niveaux-et-xp partenariats pour-les-coachs progression-sportive recours regles-communaute suivi-sportif supprimer-mon-compte update-password en/delete-account en/getting-started en/privacy en/support de/erste-schritte de/hilfe de/konto-loeschen'.split(' ');
const extras={
 premiere:'titan-plus',inclus:'titan-plus',entraineurs:'titan-plus',capacite:'titan-plus',famille:'sports',tous:'sports',
 comparatif:'titan-plus#comparer',exemples:'titan-plus#concret',offres:'titan-plus',
 cadres:'boutique',ambiances:'boutique',cartes:'boutique',essai:'boutique',
 discipline:'stats',periodes:'stats',mois:'stats',defis:'social',moments:'social',amis:'social'
};
const routes={...extras,pending:'training?sport=running',refused:'training?sport=running',saved:'training?sport=running',noresult:'journal',archived:'journal',unavailable:'journal',loading:'journal',worlds:'index#boucle',empty:'journal',single:'journal',large:'journal',detail:'journal',start:'aujourdhui',course:'training?sport=running',settings:'profile#compte',quests:'adventure#quetes',classement:'social#classement',analyse:'stats#analyses',bilan:'stats#bilans',trial:'index#essayer',signup:'login?mode=signup',consent:'index',gravel:'sports',coach:'coaching',atelier:'profile#personnage',collection:'profile#collection'};
const queue=selection.length?selection:[...pub,'aujourdhui','journal','training','stats','records','objectifs','prevoir','carriere','adventure','social','profile','boutique','coaching','fonctions','athlete','defi','seance-live','sortie','admin',...Object.keys(routes).filter(k=>k!=='premiere')];
const engine=process.env.MOTEUR || 'chromium';
const browser=await ({chromium,firefox,webkit})[engine].launch(engine==='chromium'?{executablePath:process.env.PW_CHROMIUM || undefined}:{});
console.error(engine,browser.version());
// Emulate the geometry of magnification at constant output resolution.
const scale=Number(process.env.SCALE||1);
const widths=(process.env.WIDTHS || '390,1440,320,360,768,1024,1280,1920').split(',').map(Number);
fs.mkdirSync(out,{recursive:true});
async function check(key){
 const name=key.replace('/','-'),route=routes[key]||key;
 const c=await browser.newContext({deviceScaleFactor:scale,locale:'fr-FR',timezoneId:'Europe/Paris',serviceWorkers:'block',reducedMotion:'reduce'});
 try {
  if(!['consent','premiere'].includes(key))await c.addInitScript(()=>localStorage.setItem('titan_ga4_consent_v1','denied'));
  const data=buildConnectedData();
  data.history=['empty','start','single','large'].includes(key)?buildHistory(new Date(),{single:1,large:400}[key]||0):data.history.slice(0,34);
  await c.route(u=>!u.href.startsWith(base),r=>r.request().url().includes('titan_feature_flags_v1')?r.fulfill({json:{flags:data.flags,version:1},headers:{'access-control-allow-origin':'*'}}):r.abort('internetdisconnected'));
  if(!pub.includes(route.split(/[?#]/)[0]))await c.route('**/js/config.js*',async r=>{
    const response=await r.fetch();
    await r.fulfill({response,body:(await response.text())+connectedScript(data)});
  });
  const p=await c.newPage();
  p.on('pageerror',e=>console.log('ERROR',name,e.message));
  p.setDefaultTimeout(7500);
  for(const [i,width] of widths.entries()){
    await p.setViewportSize({width,height:Number(process.env.HEIGHT)||(width<700?844:width===1280?720:900)});
    if(!i||Object.hasOwn(extras,key)||['trial','detail','coach','settings','atelier','collection','gravel'].includes(key)||process.env.FRESH) {
      await p.goto(base+'/'+route);
      await p.waitForTimeout(500);
      if(key==='famille'||key==='tous'){
        const family=p.locator('#fam-endurance');
        const toggle=family.locator('[data-family-toggle]');
        if(key==='tous' && await toggle.count())await toggle.click();
        await family.evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));
      }
      const offerPanel={offres:'.tp-offers',inclus:'.tp-plans .is-plus',entraineurs:'.tp-plans.is-coach',capacite:'[data-benefit=routines]',comparatif:'#comparer',exemples:'#concret'}[key];
      if (offerPanel) {
        const panel=p.locator(offerPanel);
        if(key==='inclus' && await panel.locator('summary').count())await panel.locator('summary').press('Enter');
        await panel.evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));
      }
      const slot = {cadres:'frame', ambiances:'map', cartes:'card', essai:'frame'}[key];
      if(slot) {
        await p.locator('[role="tab"][data-slot="'+slot+'"]').click();
        await p.locator("#collection").evaluate(el=>el.scrollIntoView({block:"start",behavior:"instant"}));
        if(key==='essai') await p.locator('[data-preview="cos_frame_crimson"]').click();
      }
      const anchors = {discipline:"#analyse-discipline",periodes:"#wk-month-title",mois:"#wk-month-title",defis:"#defis",moments:"#moments",amis:"#amis"};
      if (Object.hasOwn(anchors,key)) {
        const panel = p.locator(anchors[key]);
        await panel.waitFor({state:"attached"});
        if (key === 'discipline' && await p.locator('[data-week-analysis]').count()) {
          await p.locator('#wk-to-analysis').click();
          await p.locator('[data-analysis]').waitFor();
        }
        if (key === 'mois' && await p.locator('#wk-month-summary').count()) await p.locator('#wk-month-summary').click();
        if (key === 'defis' && !await panel.isVisible()) await p.locator('[data-live="defis"]').first().click();
        await panel.evaluate(el=>el.scrollIntoView({block:"start",behavior:"instant"}));
      }
      if(key==='gravel'&&await p.locator('#catalog-q').count())await p.fill('#catalog-q','gravel');
      if(key==='coach')await p.locator('[data-mode=coach]').first().click();
      if (['pending','refused','saved'].includes(key)) {
        await p.waitForFunction(()=>window.TitanMoment && window.state?.user?.id);
        await p.evaluate(key=>{
          const row = { id:"local-test", sport:"running", user_id:window.state.user.id,
            unit:"km", val:5, date:new Date().toISOString(), details:{duration:30},
            syncStatus:{pending:"pending",refused:"error",saved:"confirmed"}[key], xp:key==="saved"?300:0 };
          window.state.history.unshift(row);
          window.TitanMoment.open(row);
        },key);
        await p.locator("dialog[open] .moment").waitFor();
      }
      if (key==="noresult") await p.fill("#jr-q","zzzzzzz");
      if (["archived","unavailable","loading"].includes(key)) {
        await p.locator(".jr-row").first().waitFor();
        await p.evaluate(key=>{
          window.state.archivedHistory=key==="archived" ? window.state.history.slice(0,1).map(l=>({...l,archived_at:new Date().toISOString()})) : [];
          window.state.history=[];
          window.titanHistoryLoading=key==="loading";
          window.dispatchEvent(new Event(key==="unavailable"?"titan:history-error":"titan:history-updated"));
        },key);
        await p.waitForTimeout(300);
      }
      if(key==='detail'){
        await p.locator('.jr-row').nth(1).focus();
        await p.keyboard.press('Enter');
        await p.locator('dialog[open]').waitFor();
      }
    }
    await p.evaluate(async()=>{
      await document.fonts.ready;
      await Promise.race([new Promise(resolve=>setTimeout(resolve,2000)),Promise.all([...document.images].filter(el=>el.getBoundingClientRect().top < innerHeight && el.getBoundingClientRect().bottom > 0 && el.offsetWidth).map(el=>el.decode().catch(()=>{})))]);
    });
    await p.waitForFunction(w=>innerWidth===w && matchMedia("(width: "+w+"px)").matches,width);
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    await p.waitForTimeout(110);
    const file=out+'/'+name+width;
    const m=await p.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,document.documentElement.scrollHeight,document.body.innerText.trim().split(/\s+/).length,document.querySelectorAll('h1').length,location.pathname]);
    console.log(name,width,...m);
    if(key==='premiere'){
      await p.locator('.titan-ga4-banner').waitFor({state:'visible'});
      const cta=p.locator('main a[href="/onboarding"]').first();
      await cta.scrollIntoViewIfNeeded();
      console.log("CTA",width,await cta.evaluate(el=>{
        const {x,y,width,height}=el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(x+width/2,y+height/2)) ? 'libre' : 'couvert';
      }));
    }
    if(m[0]>0||m[3]!==1)process.exitCode=1;
    if(m[0]>0) console.log('OVERFLOW',name,width,await p.evaluate(()=>[...document.querySelectorAll('main *')].filter(e=>e.getBoundingClientRect().right>innerWidth+.01).slice(0,6).map(e=>[e.className,e.getBoundingClientRect().right])));
    if([390,1440,320,768,1280].includes(width)||process.env.ALL)await p.screenshot({path:file+'.jpg',quality:85,fullPage:!!process.env.FULL,animations:'disabled'});
    if(process.env.AXE&&[390,1440].includes(width)){
      await p.addScriptTag({path:'node_modules/axe-core/axe.min.js'});
      const issues=await p.evaluate(async()=> (await window.axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa']})).violations.map(v=>[v.id,v.nodes.map(n=>n.target).slice(0,5),v.nodes[0].failureSummary]));
      if(issues.length)console.log('AXE',name,width,JSON.stringify(issues));
    }
    if(!i&&process.env.DOM)fs.writeFileSync(out+'/'+name+'.html',await p.content());
  }
 } finally {await c.close();}
}
async function run(){
 while(queue.length){
   const key=queue.shift();
   try{await check(key);}catch(e){console.log('ERR',key,e.message);process.exitCode=1;}
 }
}
await Promise.all([run(),run(),run()]);
await browser.close();
