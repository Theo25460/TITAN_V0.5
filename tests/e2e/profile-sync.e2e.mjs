import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {chromium} from 'playwright';
const ROOT=new URL('../../',import.meta.url).pathname,OWNER='11111111-1111-4111-8111-111111111111';
let browser,server,BASE;
before(async()=>{const port=await new Promise(resolve=>{const s=createServer();s.listen(0,()=>{const p=s.address().port;s.close(()=>resolve(p));});});BASE=`http://127.0.0.1:${port}`;server=spawn(process.execPath,['tools/serve-public.mjs',String(port)],{cwd:ROOT,stdio:'ignore'});for(let i=0;i<60;i++){try{if((await fetch(BASE)).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}browser=await chromium.launch();});
after(async()=>{await browser?.close();server?.kill();});
for(const width of [360,1280])test(`profile conflict, reload and explicit recovery at ${width}px`,async()=>{
 const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'}),user={id:OWNER,email:'profile@example.test',aud:'authenticated',app_metadata:{},user_metadata:{}},now=Math.floor(Date.now()/1000);
 const token=[Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url'),Buffer.from(JSON.stringify({sub:OWNER,role:'authenticated',aud:'authenticated',iat:now,exp:now+3600})).toString('base64url'),'synthetic'].join('.');
 await context.addInitScript(session=>{if(!localStorage.getItem('titan_supabase_auth_v1'))localStorage.setItem('titan_supabase_auth_v1',JSON.stringify(session));},{access_token:token,refresh_token:'synthetic',token_type:'bearer',expires_in:3600,expires_at:now+3600,user});
 let name='Cloud',revision=1,conflict=true;const writes=[],errors=[];
 const profile=()=>({id:OWNER,username:name,friend_code:'TN-TEST',xp:7,credits:2,level:1,state_version:revision,game_state:{user:{id:OWNER,name,onboardingComplete:true,onboardedAt:'2026-10-01',weeklyGoalSessions:3},history:[]}});
 await context.route('**/*',async route=>{const url=new URL(route.request().url()),reply=(body,status=200)=>route.fulfill({status,contentType:'application/json',headers:{'access-control-allow-origin':'*','content-range':'*/0'},body:JSON.stringify(body)});
  if(url.hostname==='oubmftfufwwzwpgvrcag.supabase.co'){
   if(url.pathname==='/auth/v1/user')return reply(user);
   if(url.pathname==='/rest/v1/profiles')return reply(profile());
   if(url.pathname==='/rest/v1/training_logs')return reply([]);
   if(url.pathname==='/rest/v1/rpc/titan_save_profile_state'){const request=route.request();writes.push({body:request.postDataJSON(),token:request.headers().authorization});if(conflict)return reply({code:'40001',message:'PROFILE_VERSION_CONFLICT'},409);name=request.postDataJSON().p_username;revision++;return reply(profile());}
   if(url.pathname.startsWith('/rest/v1/rpc/'))return reply({code:'PGRST202',message:'Optional test RPC missing'},404);
   if(url.pathname.startsWith('/rest/v1/'))return reply([]);
   return route.abort();
  }
  if(url.hostname!=='127.0.0.1')return route.abort();return route.continue();
 });
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.goto(BASE+'/profile');await page.waitForFunction(()=>window.titanCloudHistoryLoadedAt);
  await page.evaluate(async()=>{for(let i=0;i<100;i++)await window.saveState({forceCloud:true});});assert.equal(writes.length,0,'unchanged saves cause no RPC');
  await page.evaluate(async()=>{window.state.user.name='Pending local';await window.saveState({forceCloud:true});});assert.equal(writes.length,1);assert.equal(writes[0].token,`Bearer ${token}`);
  await page.evaluate(async()=>{for(let i=0;i<100;i++)await window.saveState({forceCloud:true});});assert.equal(writes.length,1);
  await page.locator('#titan-profile-recovery').waitFor();name='Other device';revision++;
  await page.evaluate(()=>window.titanSafeClearCache());assert(await page.evaluate(()=>Object.keys(localStorage).some(k=>k.startsWith('titan_profile_edits_v2_'))),'sign-out cache clearing preserves unsent profile copies');
  await page.reload();await page.waitForFunction(()=>window.titanCloudHistoryLoadedAt);assert.equal(writes.length,1,'reload never retries stale preference writes');
  assert.equal(await page.evaluate(()=>window.state.user.name),'Other device');assert(await page.evaluate(()=>window.titanGetProfileRecovery().some(r=>r.preferences.user.name==='Pending local')));
  assert(await page.locator('#titan-profile-recovery').isVisible());const box=await page.locator('#titan-profile-recovery').boundingBox();assert(box.x>=-1&&box.x+box.width<=width+1,'recovery stays within the viewport');
  conflict=false;page.on('dialog',dialog=>dialog.accept());
  await page.locator('#titan-profile-recovery details').first().locator('summary').click();
  await page.getByRole('button',{name:'Réappliquer ces préférences',exact:true}).first().click();
  await page.waitForFunction(()=>window.state.user.name==='Pending local');await page.waitForFunction(()=>window.state.meta.profileVersion===3);
  assert.equal(writes.length,2);assert.equal(writes[1].body.p_state.meta.profileVersion,2);assert.equal(await page.evaluate(()=>window.state.user.xp),7);
  await page.evaluate(async()=>{for(let i=0;i<50;i++)await window.saveState({forceCloud:true});});assert.equal(writes.length,2);assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

// « Préférences locales à vérifier » ne s'affiche que s'il y a quelque chose à décider.
async function compte(){
 const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'}),user={id:OWNER,email:'profile@example.test',aud:'authenticated',app_metadata:{},user_metadata:{}},now=Math.floor(Date.now()/1000),b=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
 await context.addInitScript(session=>{if(!localStorage.getItem('titan_supabase_auth_v1'))localStorage.setItem('titan_supabase_auth_v1',JSON.stringify(session));},{access_token:[b({alg:'HS256',typ:'JWT'}),b({sub:OWNER,role:'authenticated',aud:'authenticated',iat:now,exp:now+3600}),'synthetic'].join('.'),refresh_token:'synthetic',token_type:'bearer',expires_in:3600,expires_at:now+3600,user});
 // Le serveur enregistre tout de suite ; « repondre » décide quand sa réponse part (jamais, si la page est quittée avant).
 const s={context,ecrits:[],attente:null,perdu:false,perdus:0,etat:{user:{id:OWNER,name:'Cloud',onboardingComplete:true,onboardedAt:'2026-10-01',weeklyGoalSessions:3},history:[]},revision:1};
 const profile=()=>({id:OWNER,username:'Cloud',friend_code:'TN-TEST',xp:7,credits:2,level:1,state_version:s.revision,game_state:s.etat});
 await context.route('**/*',async route=>{const url=new URL(route.request().url()),reply=(body,status=200)=>route.fulfill({status,contentType:'application/json',headers:{'access-control-allow-origin':'*','content-range':'*/0'},body:JSON.stringify(body)}).catch(()=>{});
  if(url.hostname==='oubmftfufwwzwpgvrcag.supabase.co'){
   if(url.pathname==='/auth/v1/user')return reply(user);
   if(url.pathname==='/rest/v1/profiles')return reply(profile());
   if(url.pathname==='/rest/v1/rpc/titan_save_profile_state'){if(s.perdu){s.perdus++;return route.abort();}s.etat=route.request().postDataJSON().p_state;s.revision++;s.ecrits.push(s.etat.user.weeklyGoalSessions);const p=profile();if(s.attente)await s.attente;return reply(p);}
   if(url.pathname.startsWith('/rest/v1/rpc/'))return reply({code:'PGRST202',message:'Optional test RPC missing'},404);
   if(url.pathname.startsWith('/rest/v1/'))return reply([]);
   return route.abort();
  }
  if(url.hostname!=='127.0.0.1')return route.abort();return route.continue();
 });
 s.ouvrir=async(page,chemin)=>{await page.goto(BASE+chemin);await page.waitForFunction(()=>window.titanCloudHistoryLoadedAt);};
 s.bandeau=page=>page.locator('#titan-profile-recovery').count();
 s.ecrit=async n=>{for(let i=0;i<200&&s.ecrits.length<n;i++)await new Promise(r=>setTimeout(r,20));assert.equal(s.ecrits.length,n);};
 return s;
}
const viser=(page,n)=>page.evaluate(n=>{window.TitanData.setCadenceTarget(n);},n);
test('a setting on its way to the server shows nothing to check, during or after the reply',async()=>{
 const s=await compte(),page=await s.context.newPage();let repondre;
 try{
  await s.ouvrir(page,'/reglages');s.attente=new Promise(r=>repondre=r);await viser(page,5);await s.ecrit(1);
  await page.evaluate(()=>window.dispatchEvent(new CustomEvent('titan:history-updated')));
  assert.equal(await s.bandeau(page),0,'the save is on its way: nothing to decide');assert.equal(await page.evaluate(()=>window.titanGetProfileRecovery().length),1,'the copy still protects the edit');
  s.attente=null;repondre();await page.waitForFunction(()=>!window.titanGetProfileRecovery().length);assert.equal(await s.bandeau(page),0);
 }finally{repondre?.();await s.context.close();}
});
test('page left before the reply: the next page has nothing to check and the next setting is sent',async()=>{
 const s=await compte(),page=await s.context.newPage();let repondre;
 try{
  await s.ouvrir(page,'/reglages');s.attente=new Promise(r=>repondre=r);await viser(page,5);await s.ecrit(1);
  await s.ouvrir(page,'/aujourdhui');s.attente=null;
  assert.equal(await page.evaluate(()=>window.state.user.weeklyGoalSessions),5);await page.evaluate(()=>window.syncWithSupabase()); // une lecture menée au bout, bandeau redessiné
  assert.equal(await s.bandeau(page),0,'the server already has this setting');
  await viser(page,4);await s.ecrit(2);assert.equal(s.ecrits[1],4,'later settings still leave this device');
 }finally{repondre?.();await s.context.close();}
});
test('another tab wiped the receipt of the last read: an unchanged account has nothing to check',async()=>{
 const s=await compte(),page=await s.context.newPage();
 try{
  await s.ouvrir(page,'/aujourdhui');
  await page.evaluate(o=>localStorage.setItem('titan_profile_control_v2_'+o,JSON.stringify({attempts:0,nextAt:0,blocked:true})),OWNER);
  await s.ouvrir(page,'/prevoir?vue=semaine');await page.evaluate(()=>window.syncWithSupabase()); // une lecture menée au bout, bandeau redessiné
  assert.equal(await s.bandeau(page),0);assert.equal(s.ecrits.length,0);
  await viser(page,6);await s.ecrit(1);
 }finally{await s.context.close();}
});
test('a setting the server never got still asks for a decision on every page',async()=>{
 const s=await compte(),page=await s.context.newPage();
 try{
  await s.ouvrir(page,'/aujourdhui');s.perdu=true;await viser(page,6);for(let i=0;i<200&&!s.perdus;i++)await new Promise(r=>setTimeout(r,20));assert(s.perdus>0,'the save was lost on its way');
  for(const chemin of ['/prevoir?vue=semaine','/reglages']){await s.ouvrir(page,chemin);await page.locator('#titan-profile-recovery').waitFor();}
  assert.equal(await page.evaluate(()=>window.titanGetProfileRecovery().find(r=>r.preferences.user.weeklyGoalSessions===6)?.owner),OWNER);assert.equal(s.ecrits.length,0);
 }finally{await s.context.close();}
});
