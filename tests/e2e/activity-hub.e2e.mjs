import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {before,after,test} from 'node:test';
import {chromium} from 'playwright';
import {readFileSync} from 'node:fs';
import {FEUILLE,RESULTAT,ajouter} from './_seance.mjs';
let server,browser,BASE;
before(async()=>{
 const port=await new Promise(resolve=>{const s=createServer();s.listen(0,()=>{const n=s.address().port;s.close(()=>resolve(n));});});
 BASE=`http://127.0.0.1:${port}`;server=spawn(process.execPath,['tools/serve-public.mjs',String(port)],{cwd:new URL('../..',import.meta.url).pathname,stdio:'ignore'});
 for(let i=0;i<50;i++){try{if((await fetch(BASE)).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
 browser=await chromium.launch();
});
after(async()=>{await browser?.close();server?.kill();});
async function fixture(url='/training'){
 const context=await browser.newContext({viewport:{width:360,height:900},serviceWorkers:'block'});
 await context.route(/^https?:\/\/(?!127\.0\.0\.1)/,r=>r.abort());
 const page=await context.newPage();page.setDefaultTimeout(4000);
 await page.goto(BASE+url,{waitUntil:'load'});
 await page.waitForFunction(()=>window.titanFlags && window.state?.user);
 return {page,context};
}
async function enable(page,garmin=false){await page.evaluate(g=>{window.titanFlags.enabled=(k,f=false)=>k==='screens.activityhub'||(g&&k==='screens.garmin')||f;window.dispatchEvent(new Event('titan:flags-updated'));},garmin);}
// « Importer un fichier GPX » a son adresse ; le drapeau peut arriver après la page.
async function ouvrirImport(page,garmin=false){
 await page.goto(BASE+'/training?mode=import',{waitUntil:'load'});await page.waitForFunction(()=>window.titanFlags && window.state?.user);
 await enable(page,garmin);await page.locator('[data-import-title]').waitFor();
}
const reprendre=async page=>{await page.goto(BASE+'/training',{waitUntil:'load'});await page.locator('[data-attend="brouillon"]').click();await page.locator('[data-act="save"]').waitFor();};
const point=(lat,t)=>`<trkpt lat="${lat}" lon="6"><time>2026-10-29T07:0${t}:00Z</time></trkpt>`;
const fichierGpx=(type='')=>`<gpx><trk>${type?`<type>${type}</type>`:''}<trkseg>${point('45',0)}${point('45.001',1)}</trkseg></trk></gpx>`;
const upload=(page,text=fichierGpx(),name='sortie.gpx')=>page.locator('main [data-fichier]').setInputFiles({name,mimeType:'application/gpx+xml',buffer:Buffer.from(text)});
const etat=(page,motif)=>page.locator('main [data-etat]').filter({hasText:motif}).waitFor();
/** Un fichier dont la lecture attend : window.lireFichier(texte) la termine. */
const fichierLent=page=>page.evaluate(()=>{const e=document.querySelector('main [data-fichier]');Object.defineProperty(e,'files',{configurable:true,value:[{name:'lent.gpx',size:100,text:()=>new Promise(r=>{window.lireFichier=r;})}]});e.dispatchEvent(new Event('change',{bubbles:true}));});

test('drapeau fermé : aucun import et aucune place vide ; ouvert : l’import est à un toucher et la saisie à la main reste libre',async()=>{
 const {page,context}=await fixture();try{
  await page.locator('[data-tous]').waitFor();assert.equal(await page.locator('[data-fichier]').count(),0);
  await enable(page);await page.locator('main [data-fichier]').waitFor({state:'attached'});
  assert.equal(await page.locator('[data-import-title]').count(),0,'la page ne saute pas à l’import');
  assert.equal(await page.locator('main [data-fichier]').count(),1);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  await page.locator('main a[data-sport="running"]').first().click();await page.locator('[data-k="durM"]').fill('25');
  await page.locator('[data-act="save"]').click();await page.locator(RESULTAT).waitFor();
  assert.equal(await page.evaluate(()=>window.state.history.at(-1).unit),'min');
 }finally{await context.close();}
});

test('le sport se lit dans le fichier, le tracé précis reste sur l’appareil',async()=>{
 const {page,context}=await fixture();try{
  await enable(page);await upload(page,fichierGpx('Ride'));
  await page.locator('[data-gpx-summary]').waitFor();assert.equal(new URL(page.url()).searchParams.get('sport'),'cycling');
  await page.locator('[data-act="save"]').click();await page.locator(RESULTAT).waitFor();
  const log=await page.evaluate(()=>window.state.history.at(-1));assert.equal(log.sport,'cycling');assert.equal(log.details.gpxStats.verified,false);
  assert.ok(!JSON.stringify(log).includes('previewSegments'));
  assert.ok(!/45\.001/.test(JSON.stringify(log)),'aucune position dans la séance');
 }finally{await context.close();}
});

test('changer de sport de distance garde le fichier ; un autre genre de sport ne le garde pas',async()=>{
 const {page,context}=await fixture();try{
  await enable(page);await upload(page);await page.locator('[data-gpx-summary]').waitFor();
  assert.equal(new URL(page.url()).searchParams.get('sport'),'running','sans sport écrit : la course');
  await page.locator('[data-act="changer"]').click();await page.locator('#sport-q').fill('gravel');await page.locator('[data-resultats] [data-sport="gravel"]').click();
  await page.waitForFunction(()=>new URL(location.href).searchParams.get('sport')==='gravel');
  assert.equal(await page.locator('[data-gpx-summary]').count(),1);
  await page.locator('[data-act="changer"]').click();await page.locator('#sport-q').fill('yoga');await page.locator('[data-resultats] [data-sport="yoga"]').click();
  await page.waitForFunction(()=>new URL(location.href).searchParams.get('sport')==='yoga');
  assert.equal(await page.locator('[data-gpx-summary]').count(),0);
 }finally{await context.close();}
});

test('passer par l’import, revenir ou recharger garde la saisie en cours',async()=>{
 const {page,context}=await fixture('/training?sport=running');try{
  await page.locator('[data-k="durM"]').fill('32');await ajouter(page,'note');await page.locator('[data-k="note"]').fill('Ma séance');
  await ouvrirImport(page);await page.goBack({waitUntil:'load'});
  await page.locator('[data-k="durM"]').waitFor();assert.equal(await page.locator('[data-k="durM"]').inputValue(),'32');
  await ouvrirImport(page);await page.reload({waitUntil:'load'});await reprendre(page);
  assert.equal(await page.locator('[data-k="note"]').inputValue(),'Ma séance');
 }finally{await context.close();}
});

test('un fichier d’un autre format ou trop lourd est refusé sans toucher à la saisie en cours',async()=>{
 const {page,context}=await fixture('/training?sport=running');try{
  await page.locator('[data-k="durM"]').fill('27');await ouvrirImport(page);
  assert.equal(await page.locator('main label.bt.j').count(),1,'un bouton plein : choisir un fichier');
  await upload(page,'not a GPX','sortie.fit');await etat(page,/GPX/);
  assert.equal(await page.locator('main [data-etat]').evaluate(e=>getComputedStyle(e).color===(()=>{const x=document.createElement('i');x.style.color='var(--erreur)';e.append(x);const c=getComputedStyle(x).color;x.remove();return c;})()),true,'le refus se voit');
  await page.evaluate(()=>{const e=document.querySelector('main [data-fichier]');Object.defineProperty(e,'files',{configurable:true,value:[{name:'big.gpx',size:16*1024*1024}]});e.dispatchEvent(new Event('change',{bubbles:true}));});
  await etat(page,/15\s*Mo/);
  await reprendre(page);assert.equal(await page.locator('[data-k="durM"]').inputValue(),'27');
 }finally{await context.close();}
});

test('un drapeau tardif ne remplace ni une recherche ni une saisie ; Garmin n’est cité que s’il marche',async()=>{
 const {page,context}=await fixture();try{
  await page.locator('[data-tous]').click();await page.locator('#sport-q').fill('tennis');await enable(page);assert.equal(await page.locator('#sport-q').inputValue(),'tennis');
  await page.locator('[data-resultats] [data-sport]').first().click();await page.locator('[data-act="save"]').waitFor();
  await page.locator('[data-k="durM"]').fill('50');await enable(page);assert.equal(await page.locator('[data-k="durM"]').inputValue(),'50');
  await ouvrirImport(page);assert.equal(await page.locator('[data-garmin]').count(),0);
  assert.doesNotMatch(await page.locator('main').innerText(),/Garmin/);
  // Garmin demande un compte : un visiteur n'y est jamais envoyé.
  await enable(page,true);assert.equal(await page.locator('[data-garmin]').count(),0);
  await page.evaluate(()=>{window.state.user={...window.state.user,id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'};});
  await enable(page,true);assert.equal(await page.locator('[data-garmin]').getAttribute('href'),'/reglages#sources');
 }finally{await context.close();}
});

test('le journal mène à la saisie à la main, sans passer par l’import',async()=>{
 const {page,context}=await fixture('/journal');try{
  await enable(page);await page.locator('[data-journal-manual]').click();await page.locator('[data-tous]').waitFor();
  assert.equal(new URL(page.url()).searchParams.get('mode'),'manual');
  assert.equal(await page.locator('[data-import-title]').count(),0);
 }finally{await context.close();}
});

test('l’écran d’import : aucun défaut d’accessibilité, un bouton au clavier, rien ne dépasse de 320 à 1280 px',async()=>{
 const {page,context}=await fixture();try{
  await ouvrirImport(page);
  await page.addScriptTag({content:readFileSync(new URL('../../node_modules/axe-core/axe.min.js',import.meta.url),'utf8')});
  const violations=await page.evaluate(async()=> (await axe.run(document.getElementById('seance'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations);
  assert.deepEqual(violations.map(v=>v.id),[]);
  assert.equal(await page.getByLabel('Importer un fichier GPX').count(),1,'le champ dit ce qu’il attend');
  await page.locator('main [data-fichier]').focus();
  assert.equal(await page.evaluate(()=>document.activeElement.matches('[data-fichier]')),true);
  for(const width of [320,768,1280]){
   await page.setViewportSize({width,height:900});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  }
 }finally{await context.close();}
});

test('un GPX abîmé ne remplace jamais la saisie en cours ; un bon fichier demande avant, et on peut garder l’ancienne',async()=>{
 const {page,context}=await fixture('/training?sport=running');try{
  await page.locator('[data-k="durM"]').fill('41');await ouvrirImport(page);
  await upload(page,'<gpx>broken');await etat(page,/GPX|fichier/i);assert.equal(await page.locator(FEUILLE).count(),0,'rien à remplacer : aucune question');
  // Fermer la question : ni remplacée, ni rouverte.
  await upload(page);await page.locator(FEUILLE).waitFor();await page.keyboard.press('Escape');await page.locator(FEUILLE).waitFor({state:'detached'});
  assert.doesNotMatch(await page.locator('main [data-etat]').innerText(),/Lecture/);
  await page.locator('[data-import-title]').waitFor();
  // « Reprendre » : la saisie d'avant, entière.
  await upload(page);await page.locator(`${FEUILLE} [data-reponse="oui"]`).click();
  await page.locator('[data-k="durM"]').waitFor();assert.equal(await page.locator('[data-k="durM"]').inputValue(),'41');
  assert.equal(await page.locator('[data-gpx-summary]').count(),0);
 }finally{await context.close();}
});

test('quitter l’import annule la lecture en cours',async()=>{
 const {page,context}=await fixture();try{
  await enable(page);await fichierLent(page);await etat(page,/Lecture/);
  await page.locator('main a[data-sport="running"]').first().click();await page.locator('[data-act="save"]').waitFor();
  await page.evaluate(async text=>{window.lireFichier(text);await new Promise(r=>setTimeout(r,300));},fichierGpx());
  assert.equal(await page.locator('[data-gpx-summary]').count(),0);assert.equal(await page.locator('[data-k="distance"]').inputValue(),'');
 }finally{await context.close();}
});

test('la lecture d’un fichier se voit, puis dit pourquoi elle échoue',async()=>{
 const {page,context}=await fixture();try{
  await ouvrirImport(page);await fichierLent(page);await etat(page,/Lecture du fichier/);
  await page.evaluate(()=>window.lireFichier('invalid'));await etat(page,/GPX/);
 }finally{await context.close();}
});

test('un changement de compte retire la saisie de l’autre compte',async()=>{
 const {page,context}=await fixture('/training?sport=running');try{
  await enable(page);await ajouter(page,'note');await page.locator('[data-k="note"]').fill('Private draft A');
  await page.evaluate(()=>{
   window.titanAccountTransition={epoch:(window.titanAccountTransition?.epoch||0)+1,active:true};
   window.dispatchEvent(new Event('titan:account-changing'));
   window.state.user={...window.state.user,id:'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'};
   window.titanAccountTransition.active=false;history.replaceState(null,'','/training');
   window.dispatchEvent(new Event('titan:account-changed'));window.dispatchEvent(new Event('titan:history-updated'));
  });
  await enable(page);await page.locator('[data-tous]').waitFor();
  assert.equal(await page.locator('[data-attend="brouillon"]').count(),0);
  assert.equal(await page.evaluate(()=>document.body.innerHTML.includes('Private draft A')),false);
 }finally{await context.close();}
});

test('a form edit survives an immediate reload', async () => {
 const { page, context } = await fixture('/training?sport=running');
 try {
  await ajouter(page, 'note');
  await page.locator('[data-k="note"]').waitFor();
  await Promise.all([page.waitForEvent('load'), page.evaluate(() => {
   const note = document.querySelector('[data-k="note"]');
   note.value = 'Dernière modification';
   note.dispatchEvent(new Event('input', { bubbles: true }));
   location.reload();
  }).catch(error => {
   if (!/Execution context was destroyed/.test(error.message)) throw error;
  })]);
  assert.equal(await page.locator('[data-k="note"]').inputValue(), 'Dernière modification');
 } finally { await context.close(); }
});

for (const keepNewer of [false, true]) test(`a session stored for the previous account ${keepNewer ? 'preserves its newer draft' : 'clears only its submitted draft'}`, async () => {
 const { page, context } = await fixture('/training?sport=running');
 try {
  await page.locator('[data-k="durM"]').fill('24');
  await page.evaluate(() => {
   const saveGuestSession = window.TitanQueue.saveGuestSession;
   const logActivity = window.logActivity;
   window.firstOwner = window.state.user.id;
   window.TitanQueue.saveGuestSession = async (owner, log) => {
    await saveGuestSession(owner, log);
    await new Promise(resolve => { window.releasePreviousSave = resolve; });
   };
   window.logActivity = async (...args) => {
    try { return await logActivity(...args); }
    finally { window.previousSaveReturned = true; }
   };
  });
  await page.locator('[data-act="save"]').click();
  await page.waitForFunction(() => window.releasePreviousSave);
  await page.evaluate(keepNewer => {
   const nextOwner = 'guest_session_second_account';
   window.titanAccountTransition = { epoch: window.titanAccountTransition.epoch + 1, active: true };
   window.dispatchEvent(new Event('titan:account-changing'));
   window.state.user = { ...window.state.user, id: nextOwner };
   window.state.history = [];
   localStorage.setItem(`titan_seance_draft_v3:${nextOwner}`, JSON.stringify({ sport: 'cycling', note: 'Brouillon du compte B', updatedAt: Date.now() }));
   if (keepNewer) localStorage.setItem(`titan_seance_draft_v3:${window.firstOwner}`, JSON.stringify({ sport: 'yoga', note: 'Nouvelle saisie du compte A', updatedAt: Date.now() }));
   window.titanAccountTransition.active = false;
   window.dispatchEvent(new Event('titan:account-changed'));
   window.releasePreviousSave();
  }, keepNewer);
  await page.waitForFunction(() => window.previousSaveReturned);
  // Le compte B retrouve sa saisie en tête de « Nouvelle séance », et rien du compte A.
  await page.locator('[data-attend="brouillon"]').click();
  assert.equal(await page.locator('[data-k="note"]').inputValue(), 'Brouillon du compte B');
  assert.equal(await page.locator('[data-test="resultat"][open]').count(), 0);
  const saved = await page.evaluate(async () => ({
   currentHistory: window.state.history.length,
   oldHistory: await window.TitanQueue.readHistory(window.firstOwner),
   oldDraft: JSON.parse(localStorage.getItem(`titan_seance_draft_v3:${window.firstOwner}`)),
   newDraft: JSON.parse(localStorage.getItem(`titan_seance_draft_v3:${window.state.user.id}`)),
  }));
  assert.equal(saved.currentHistory, 0);
  assert.equal(saved.oldHistory.length, 1);
  assert.equal(saved.oldDraft?.note ?? null, keepNewer ? 'Nouvelle saisie du compte A' : null);
  assert.equal(saved.newDraft.note, 'Brouillon du compte B');
 } finally { await context.close(); }
});

test('shared icons fit their viewBox with room for their stroke',async()=>{
 const {page,context}=await fixture();try{
  const overflow=await page.evaluate(()=>{
   const box=document.createElement('div');box.style.cssText='position:absolute;left:-10000px;visibility:hidden';document.body.append(box);
   const bad=[];
   for(const name of window.TITAN_ICON_NAMES){box.innerHTML=window.titanIcon(name);const b=box.firstElementChild.getBBox();if(b.x<0.85||b.y<0.85||b.x+b.width>23.15||b.y+b.height>23.15)bad.push(name);}
   box.remove();return bad;
  });
  assert.deepEqual(overflow,[],'no shared pictogram is clipped by its 24px frame');
 }finally{await context.close();}
});

test('adventure guardian art is centred in its single-column card',async()=>{
 const {page,context}=await fixture('/adventure');try{
  await page.locator('.av-guardian img').waitFor();
  const delta=await page.locator('.av-guardian img').evaluate(el=>{
   const art=el.getBoundingClientRect(),card=el.closest('.av-guardian').getBoundingClientRect();
   return Math.abs(art.x+art.width/2-card.x-card.width/2);
  });
  assert(delta<1,'guardian portrait is centred on a phone');
 }finally{await context.close();}
});

