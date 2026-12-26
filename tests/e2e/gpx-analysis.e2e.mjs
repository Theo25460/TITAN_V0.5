import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { before, after, test } from 'node:test';
import { chromium } from 'playwright';
import { FEUILLE, RESULTAT } from './_seance.mjs';
const ROOT=new URL('../..',import.meta.url).pathname;
let server,browser,BASE;
before(async()=>{
 const port=await new Promise(resolve=>{const s=createServer();s.listen(0,()=>{const n=s.address().port;s.close(()=>resolve(n));});});
 BASE=`http://127.0.0.1:${port}`;server=spawn(process.execPath,['tools/serve-public.mjs',String(port)],{cwd:ROOT,stdio:'ignore'});
 for(let i=0;i<50;i++){try{if((await fetch(BASE)).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
 browser=await chromium.launch();
});
after(async()=>{await browser?.close();server?.kill();});
async function fixture(){
 const context=await browser.newContext({viewport:{width:360,height:900},serviceWorkers:'block'});
 await context.route(/^https?:\/\/(?!127\.0\.0\.1)/,route=>route.abort());
 const page=await context.newPage();page.setDefaultTimeout(5000);
 await page.goto(BASE+'/training?sport=running',{waitUntil:'load'});
 await page.evaluate(()=>{const before=window.titanFlags.enabled;window.titanFlags.enabled=(key,fallback)=>key==='screens.gpxterrain'||before(key,fallback);});
 return {page,context};
}
const time=s=>new Date(Date.UTC(2026,9,29,7,0,s)).toISOString();
function file(timed=true,altitude=true){let b='<gpx><trk><trkseg>';for(let i=0;i<=20;i++)b+=`<trkpt lat="${45+i*.001}" lon="6">${altitude?`<ele>${1000+i*5}</ele>`:''}${timed?`<time>${time(i*30)}</time>`:''}</trkpt>`;return b+'</trkseg></trk></gpx>';}
/** Le détail du fichier : une feuille, ouverte par sa ligne. */
const details=async page=>{await page.locator('[data-act="details-gpx"]').click();await page.locator(FEUILLE).waitFor();};
const fermer=async page=>{await page.keyboard.press('Escape');await page.locator(FEUILLE).waitFor({state:'detached'});};
/** Retirer le fichier, puis en choisir un autre. */
const retirer=async page=>{if(!await page.locator(FEUILLE).count())await details(page);await page.locator(`${FEUILLE} [data-act="clear-gpx"]`).click();await page.locator('[data-gpx]').waitFor({state:'attached'});await page.locator(FEUILLE).waitFor({state:'detached'});};
const upload=(page,text)=>page.locator('[data-gpx]').setInputFiles({name:'sortie.gpx',mimeType:'application/gpx+xml',buffer:Buffer.from(text)});

test('le journal arrive pendant que le téléphone montre ses fichiers : le fichier choisi n’est pas perdu',async()=>{
 const {page,context}=await fixture();
 try{
  const ouvert=page.waitForEvent('filechooser');
  await page.locator('label:has([data-gpx])').click();
  const choix=await ouvert;
  // Chrome donne le clavier au champ touché, et le formulaire attend ; un navigateur qui ne le donne pas laisse le formulaire vide se redessiner.
  await page.evaluate(()=>{const champ=document.querySelector('.saisie');document.activeElement.blur();for(const nom of ['titan:flags-updated','titan:history-updated'])window.dispatchEvent(new CustomEvent(nom));document.dispatchEvent(new Event('visibilitychange'));window.redessine=!champ.isConnected;});
  assert.equal(await page.evaluate(()=>window.redessine),true,'le formulaire s’est bien redessiné');
  await choix.setFiles({name:'sortie.gpx',mimeType:'application/gpx+xml',buffer:Buffer.from(file())});
  await page.locator('[data-act="details-gpx"]').waitFor();
 }finally{await context.close();}
});

test('GPX preview runs the parser outside the page thread',async()=>{
 const {page,context}=await fixture();
 try{
  await page.evaluate(()=>{
   const analyse=window.TitanGpx.analyse;
   window.gpxPageAnalyses=0;
   window.TitanGpx.analyse=(...args)=>{window.gpxPageAnalyses++;return analyse(...args);};
  });
  await upload(page,file());
  await page.locator('[data-gpx-summary]').waitFor();
  assert.equal(await page.evaluate(()=>window.gpxPageAnalyses),0);
 }finally{await context.close();}
});

test('the first offline GPX import in the installed PWA can load the worker and parser',async()=>{
 const context=await browser.newContext({viewport:{width:360,height:900}});
 try{
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/,route=>route.abort());
  const page=await context.newPage();
  page.setDefaultTimeout(8000);
  await page.goto(BASE+'/training?sport=running',{waitUntil:'load'});
  await page.evaluate(()=>localStorage.setItem('titan_sw_dev','1'));
  await page.reload({waitUntil:'load'});
  await page.waitForFunction(()=>navigator.serviceWorker.controller);
  const cachedParser=await page.evaluate(async()=>{
   // The build stamps the worker address with its content digest (/js/core/gpx-worker.js?rev=…), as the session page requests it:
   // find that exact entry in the offline cache, then the exact parser request it imports.
   let worker=null;
   for(const name of await caches.keys()){
    const cache=await caches.open(name);
    const request=(await cache.keys()).find(r=>new URL(r.url).pathname==='/js/core/gpx-worker.js');
    if(request){worker=await cache.match(request);break;}
   }
   if(!worker) return false;
   const parserUrl=/importScripts\(['"]([^'"]+)['"]\)/.exec(await worker.text())?.[1];
   return !!parserUrl && !!await caches.match(parserUrl);
  });
  assert.equal(cachedParser,true,'the installed worker can resolve the exact parser request from its offline cache');
  await context.setOffline(true);
  await upload(page,file());
  await page.locator('[data-gpx-summary]').waitFor();
  assert.equal(await page.locator('[data-gpx-summary] [data-gpx-route] polyline').count(),1);
 }finally{await context.close();}
});

test('timed GPX shows local route, elevation profile and kilometre splits then saves only non-location summary',async()=>{
 const {page,context}=await fixture();
 try{
  await upload(page,file());await page.locator('[data-gpx-summary]').waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,'GPX preview fits a 360px phone');
  assert.equal(await page.locator('[data-gpx-summary] [data-gpx-route] polyline').count(),1);
  await details(page);
  assert.equal(await page.locator(`${FEUILLE} [data-gpx-route] polyline`).count(),1);
  assert.ok(await page.locator('[data-gpx-profile] polyline').count()>0);
  assert.equal(await page.locator('[data-gpx-splits] tbody tr').count(),3);
  const requested = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Télécharger' }).click();
  const downloaded = await requested;
  assert.equal(downloaded.suggestedFilename(), 'sortie.gpx');
  assert.equal(readFileSync(await downloaded.path(), 'utf8'), file());
  await fermer(page);
  await page.waitForFunction(()=>Object.keys(localStorage).some(k=>k.startsWith('titan_seance_draft_v3:')));
  assert.equal(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('titan_seance_draft_v3:')).some(k=>localStorage.getItem(k).includes('previewSegments'))),false,'precise preview is not stored in the draft');
  await page.locator('[data-act="save"]').click();await page.locator(RESULTAT).waitFor();
  const log=await page.evaluate(()=>window.state.history.at(-1));
  assert.equal(log.details.gpxStats.analysisVersion,'gpx-v2');
  assert.equal(log.details.gpxStats.source,'gpx_import');
  assert.ok(log.details.gpxStats.profile.length>0);
  assert.ok(!log.details.gpxPath && !log.details.gpxStats.previewSegments,'precise location is not saved');
  assert.equal(log.details.gpxStats.verified,false);
  await page.goto(BASE+'/journal',{waitUntil:'load'});
  await page.locator(`[data-open="${log.id}"]`).click();
  await page.locator('[data-fiche][data-pret="true"]').waitFor();
  assert.ok(await page.locator('[data-fiche] svg[data-gpx-profile] > *').count()>0,'profile survives reload and Journal readback');
  assert.equal(await page.locator('[data-gpx-route]').count(),0);
 }finally{await context.close();}
});

test('route without timestamps cannot be saved as an activity; explicit manual return remains available',async()=>{
 const {page,context}=await fixture();
 try{
  await upload(page,file(false,false));await page.locator('[data-gpx-summary]').waitFor();
  await details(page);
  assert.match(await page.locator(FEUILLE).innerText(),/Itinéraire sans horodatage/);
  assert.match(await page.locator(FEUILLE).innerText(),/Pas de données de temps dans ce GPX/);
  const requested = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Télécharger' }).click();
  assert.equal(readFileSync(await (await requested).path(), 'utf8'), file(false,false));
  await fermer(page);
  await page.locator('[data-k="durM"]').fill('30');
  await page.locator('[data-act="save"]').click();
  await page.getByRole('alert').filter({hasText:/n’a pas de\s+durée/}).waitFor();
  assert.equal(await page.evaluate(()=>window.state.history.length),0);
  await retirer(page);
  await page.locator('[data-k="distance"]').fill('4');await page.locator('[data-k="durM"]').fill('30');
  await page.locator('[data-act="save"]').click();await page.locator(RESULTAT).waitFor();
  assert.equal(await page.evaluate(()=>window.state.history.length),1);
 }finally{await context.close();}
});

test('reimporting a route clears the previous GPX time and altitude without inventing zero',async()=>{
 const {page,context}=await fixture();
 try{
  await upload(page,file());await page.locator('[data-gpx-summary]').waitFor();
  assert.equal(await page.locator('[data-k="durM"]').inputValue(),'10');
  await retirer(page);
  await upload(page,file(false,false));await page.locator('[data-gpx-summary]').waitFor();
  assert.equal(await page.locator('[data-k="durM"]').inputValue(),'');
  await details(page);
  await page.getByText('Itinéraire sans horodatage',{exact:true}).waitFor();
  assert.equal(await page.locator('[data-gpx-profile]').count(),0);
  assert.match(await page.locator(FEUILLE).innerText(),/Altitude non disponible/);
  await retirer(page);
  await page.locator('[data-k="durM"]').fill('45');
  await upload(page,file(false,true));await details(page);
  await page.locator('[data-gpx-profile]').waitFor();await fermer(page);
  assert.equal(await page.locator('[data-k="durM"]').inputValue(),'45');
 }finally{await context.close();}
});

test('an old GPX draft always offers an explicit usable return to manual entry',async()=>{
 const {page,context}=await fixture();
 try{
  await page.locator('[data-k="distance"]').fill('5');
  await page.waitForFunction(()=>Object.keys(localStorage).some(k=>k.startsWith('titan_seance_draft_v3:')));
  await page.evaluate(()=>{
   const k=Object.keys(localStorage).find(k=>k.startsWith('titan_seance_draft_v3:'));
   const d=JSON.parse(localStorage.getItem(k));
   d.gpx={distanceKm:5,movingMinutes:25,ascent:100,points:50};d.distance='5';d.durM='25';
   localStorage.setItem(k,JSON.stringify(d));
  });
  await page.reload({waitUntil:'load'});
  await retirer(page);
  assert.equal(await page.locator('[data-gpx-summary]').count(),0);
  await page.locator('[data-k="distance"]').fill('5');await page.locator('[data-k="durM"]').fill('25');
  await page.locator('[data-act="save"]').click();await page.locator(RESULTAT).waitFor();
 }finally{await context.close();}
});

test('a GPX read from an earlier account epoch cannot change the current form',async()=>{
 const {page,context}=await fixture();
 try{
  await page.locator('[data-k="distance"]').fill('3');
  await page.evaluate(()=>{
   const input=document.querySelector('[data-gpx]');
   Object.defineProperty(input,'files',{configurable:true,value:[{size:100,arrayBuffer:()=>new Promise(resolve=>{window.releaseOldGpx=texte=>resolve(new TextEncoder().encode(texte).buffer);})}]});
   input.dispatchEvent(new Event('change',{bubbles:true}));
   window.titanAccountTransition={...(window.titanAccountTransition||{}),epoch:(window.titanAccountTransition?.epoch||0)+1,active:false};
  });
  await page.evaluate(async text=>{window.releaseOldGpx(text);await new Promise(requestAnimationFrame);},file());
  assert.equal(await page.locator('[data-k="distance"]').inputValue(),'3');
  assert.equal(await page.locator('[data-gpx-summary]').count(),0);
 }finally{await context.close();}
});

test('terrain preview switches accessible speed and slope colours and persists only bounded summaries',async()=>{
 const {page,context}=await fixture();try{
  const xml=file().replace('</trkseg>',`<trkpt lat="45.02" lon="6"><ele>1100</ele><time>${time(660)}</time></trkpt></trkseg>`);
  await upload(page,xml);await details(page);await page.locator('[data-gpx-color="speed"]').waitFor();
  assert.ok(await page.locator(`${FEUILLE} [data-gpx-route] .gpx-color-line`).count()>0);
  await page.locator('[data-gpx-color="grade"]').click();
  assert.equal(await page.locator('[data-gpx-color="grade"]').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('[data-gpx-color="grade"]').evaluate(e=>e===document.activeElement),true);
  assert.match(await page.locator('[data-gpx-legend]').innerText(),/8/);
  assert.match(await page.locator('[data-gpx-climb]').innerText(),/100/);
  assert.match(await page.locator('[data-gpx-pauses]').innerText(),/1 arrêt/);
  await page.addScriptTag({content:readFileSync(new URL('../../node_modules/axe-core/axe.min.js',import.meta.url),'utf8')});
  const violations=await page.evaluate(async()=> (await axe.run(document.querySelector('dialog.feuille[open]'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations);
  assert.deepEqual(violations.map(v=>v.id),[]);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  await fermer(page);
  await page.waitForFunction(()=>Object.keys(localStorage).some(k=>k.startsWith('titan_seance_draft_v3:')));
  const draft=await page.evaluate(()=>JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>k.startsWith('titan_seance_draft_v3:')))));
  assert.ok(!draft.gpx.previewSegments&&!draft.gpx.previewMetrics);
  await page.locator('[data-act="save"]').click();await page.locator(RESULTAT).waitFor();
  const log=await page.evaluate(()=>window.state.history.at(-1));assert.equal(log.details.gpxStats.terrainVersion,'gpx-terrain-v1');
  assert.equal(log.details.gpxStats.primaryClimb.gainMeters,100);assert.equal(log.details.gpxStats.pauses.count,1);
  assert.ok(!log.details.gpxStats.previewMetrics&&!log.details.gpxStats.previewSegments);
  await page.goto(BASE+'/journal',{waitUntil:'load'});
  await page.evaluate(()=>{const before=window.titanFlags.enabled;window.titanFlags.enabled=(key,fallback)=>key==='screens.gpxterrain'||before(key,fallback);window.dispatchEvent(new Event('titan:flags-updated'));});
  await page.locator(`[data-open="${log.id}"]`).click();
  await page.locator('[data-fiche][data-pret="true"]').waitFor();
  assert.match(await page.locator('[data-fiche] [data-gpx-climb]').innerText(),/100/);
  assert.equal(await page.locator('[data-gpx-route]').count(),0);
 }finally{await context.close();}
});

test('missing timestamps disable speed colouring while a planned route can show only its terrain',async()=>{
 const {page,context}=await fixture();try{
  await upload(page,file(false,true));await details(page);await page.locator('[data-gpx-color="speed"]').waitFor();
  assert.equal(await page.locator('[data-gpx-color="speed"]').isDisabled(),true);
  assert.equal(await page.locator('[data-gpx-color="grade"]').getAttribute('aria-pressed'),'true');
  assert.match(await page.locator('[data-gpx-pauses]').innerText(),/non disponibles/);
  await retirer(page);await upload(page,file(false,false));await details(page);await page.locator('[data-gpx-color="grade"]:disabled').waitFor();
  assert.equal(await page.locator('[data-gpx-color="grade"]').isDisabled(),true);
  assert.equal(await page.locator('[data-gpx-route] .gpx-color-line').count(),0);
 }finally{await context.close();}
});

test('terrain summary storage drops injected coordinates, excess rows and invalid numeric values',async()=>{
 const {page,context}=await fixture();try{
  const stored=await page.evaluate(async()=>{
   const stats={analysisVersion:'gpx-v2',terrainVersion:'gpx-terrain-v1',kind:'recorded',verified:true,
    previewSegments:[[[45,6],[45.01,6]]],previewMetrics:[[{lat:45}]],
    primaryClimb:{startKm:0,endKm:1,distanceKm:1,gainMeters:100,averageGradePercent:10,lat:45,lon:6},
    pauses:{count:80,totalSeconds:2400,unobservedSeconds:0,lat:45,items:Array.from({length:80},()=>({distanceKm:0.5,seconds:30,lat:45,lon:6}))}};
   const l=await window.logActivity('running',{val1:5,val2:30,gpxStats:stats},{quiet:true});
   const invalid=await window.logActivity('running',{val1:5,val2:30,gpxStats:{...stats,primaryClimb:{...stats.primaryClimb,gainMeters:NaN},pauses:{...stats.pauses,totalSeconds:-1}}},{quiet:true});
   return {stats:l.details.gpxStats,invalid:invalid.details.gpxStats};
  });
  assert.equal(stored.stats.verified,false);assert.equal(stored.stats.pauses.items.length,50);
  assert.ok(!stored.stats.previewSegments&&!stored.stats.previewMetrics);
  assert.deepEqual(Object.keys(stored.stats.primaryClimb).sort(),['averageGradePercent','distanceKm','endKm','gainMeters','startKm']);
  assert.deepEqual(Object.keys(stored.stats.pauses.items[0]).sort(),['distanceKm','seconds']);
  assert.equal(stored.invalid.primaryClimb,null);assert.equal(stored.invalid.pauses,null);
 }finally{await context.close();}
});

test('terrain rollout is disabled by default without removing the original GPX preview',async()=>{
 const {page,context}=await fixture();try{
  await page.evaluate(()=>{window.titanFlags.enabled=()=>false;});
  await upload(page,file());await page.locator('[data-gpx-summary]').waitFor();
  await details(page);
  assert.equal(await page.locator('[data-gpx-color]').count(),0);assert.equal(await page.locator('[data-gpx-climb]').count(),0);
  assert.equal(await page.locator(`${FEUILLE} [data-gpx-route] polyline`).count(),1);
  assert.equal(await page.locator('[data-gpx-profile]').count(),1);
 }finally{await context.close();}
});

/* ---------- R3 : pauses longues, coupures et durée tapée à la main ---------- */
/** Deux moitiés de course (un point toutes les 30 s, 10 min chacune) séparées par `trou` secondes et `saut` degrés de latitude. */
function coupee(trou,saut=0,moities=[21,21]){
 let t=0,lat=45,b='<gpx><trk><trkseg>';
 moities.forEach((points,k)=>{if(k){t+=trou;lat+=saut;}for(let i=0;i<points;i++){if(i){t+=30;lat+=.001;}b+=`<trkpt lat="${lat.toFixed(6)}" lon="6"><ele>1000</ele><time>${time(t)}</time></trkpt>`;}});
 return b+'</trkseg></trk></gpx>';
}
const dernier=page=>page.evaluate(()=>window.state.history.at(-1));

for(const [minutes,ecrit] of [[5,'5 min'],[30,'30 min'],[120,'2 h']]) test(`R3: an outing with a stop of ${minutes} minutes is saved in one tap, with the time spent moving`,async()=>{
 const {page,context}=await fixture();try{
  await upload(page,coupee(minutes*60,.00003));await page.locator('[data-gpx-summary]').waitFor();
  assert.equal(await page.locator('[data-k="durM"]').inputValue(),'20');assert.equal(await page.locator('[data-k="durH"]').inputValue(),'');
  assert.equal((await page.locator('[data-gpx-coupure]').innerText()).replace(/\s/g,' '),`Coupure de ${ecrit} exclue : pause ou perte de signal, corrige si besoin.`);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  await page.locator('[data-act="save"]').click();await page.locator(RESULTAT).waitFor();
  const log=await dernier(page);
  assert.ok(Math.abs(log.details.duration-20)<=1,`${log.details.duration} min`);
  assert.equal(log.details.gpxStats.elapsedMinutes,20+minutes);
  assert.equal('durationSource' in log.details.gpxStats,false,'the time comes from the file');
 }finally{await context.close();}
});

test('R3: a cut with a real displacement says what is not counted; a corrected duration is kept as declared',async()=>{
 const {page,context}=await fixture();try{
  await upload(page,coupee(900,.01));await page.locator('[data-gpx-summary]').waitFor();
  assert.equal(await page.locator('[data-k="durM"]').inputValue(),'20');
  assert.equal((await page.locator('[data-gpx-coupure]').innerText()).replace(/\s/g,' '),'Coupure de 15 min exclue : pause ou perte de signal, corrige si besoin. 1,1 km sans trace ne sont pas comptés.');
  assert.equal(await page.locator('[data-gpx-summary] [data-gpx-route] polyline').count(),2,'no line drawn across the cut');
  await page.locator('[data-k="durM"]').fill('26');
  await page.locator('[data-act="save"]').click();await page.locator(RESULTAT).waitFor();
  const log=await dernier(page);
  assert.equal(log.details.duration,26);assert.equal(log.details.gpxStats.movingMinutes,20);assert.equal(log.details.gpxStats.durationSource,'declared');
  await page.goto(BASE+'/journal',{waitUntil:'load'});
  await page.locator(`[data-open="${log.id}"]`).click();await page.locator('[data-fiche][data-pret="true"]').waitFor();
  assert.match(await page.locator('[data-fiche]').innerText(),/notée à la main/i);
 }finally{await context.close();}
});

test('R3: when a timed file cannot tell the moving time, the form asks for it and accepts what is typed',async()=>{
 const {page,context}=await fixture();try{
  await upload(page,coupee(3600,.2,[3,3]));await page.locator('[data-gpx-summary]').waitFor();
  assert.equal(await page.locator('[data-k="durM"]').inputValue(),'');
  const resume=(await page.locator('[data-gpx-summary]').innerText()).replace(/\s/g,' ');
  assert.match(resume,/durée à écrire/i);assert.doesNotMatch(resume,/n’a pas de durée/);
  assert.match(resume,/Coupure de 1 h : ton temps en mouvement est inconnu\. Écris la durée\./);
  await page.locator('[data-act="save"]').click();
  const alerte=page.getByRole('alert').filter({hasText:/Écris la durée/});await alerte.waitFor();
  assert.equal(await page.evaluate(()=>window.state.history.length),0);
  const [champ,erreur]=[await page.locator('.champ-mesure:has([data-k="durM"])').boundingBox(),await alerte.boundingBox()];
  assert.ok(erreur.y>=champ.y+champ.height,'the error sits under the duration, never over it');
  assert.ok(erreur.width>250&&champ.width>150,`${Math.round(erreur.width)} and ${Math.round(champ.width)} px wide`);
  assert.equal(await page.evaluate(()=>document.activeElement?.dataset.k),'durM');
  await page.locator('[data-k="durH"]').fill('1');await page.locator('[data-k="durM"]').fill('45');
  await page.locator('[data-act="save"]').click();await page.locator(RESULTAT).waitFor();
  const log=await dernier(page);
  assert.equal(log.details.duration,105);assert.equal(log.details.gpxStats.movingMinutes,null);assert.equal(log.details.gpxStats.durationSource,'declared');
 }finally{await context.close();}
});

test('R3: a file with some missing times is saved with the typed duration',async()=>{
 const {page,context}=await fixture();try{
  await upload(page,file().replace(`<time>${time(300)}</time>`,''));await details(page);
  assert.match(await page.locator(FEUILLE).innerText(),/Horodatage incomplet ou incohérent/);
  assert.doesNotMatch(await page.locator(FEUILLE).innerText(),/ne peut pas enregistrer/);
  await fermer(page);
  await page.locator('[data-k="durM"]').fill('12');
  await page.locator('[data-act="save"]').click();await page.locator(RESULTAT).waitFor();
  const log=await dernier(page);
  assert.equal(log.details.duration,12);assert.equal(log.details.gpxStats.kind,'incomplete');assert.equal(log.details.gpxStats.durationSource,'declared');
 }finally{await context.close();}
});

test('R3: the origin of a duration is stored only as « declared »',async()=>{
 const {page,context}=await fixture();try{
  const lus=await page.evaluate(async()=>{
   const out=[];
   for(const durationSource of ['declared','server',{a:1},undefined]){const l=await window.logActivity('running',{val1:5,val2:30,gpxStats:{analysisVersion:'gpx-v2',kind:'recorded',movingMinutes:20,durationSource}},{quiet:true});out.push('durationSource' in l.details.gpxStats?l.details.gpxStats.durationSource:null);}
   return out;
  });
  assert.deepEqual(lus,['declared',null,null,null]);
 }finally{await context.close();}
});
