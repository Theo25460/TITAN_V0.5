/* Rend les maquettes en images. Usage : node rendre.mjs <dossier> [écran…]. Rien n'est appelé sur le réseau. */
import {createRequire} from 'node:module';import path from 'node:path';import {fileURLToPath,pathToFileURL} from 'node:url';import fs from 'node:fs';
const {chromium}=createRequire(import.meta.url)('playwright');
const ici=path.dirname(fileURLToPath(import.meta.url)),[out,...sel]=process.argv.slice(2);fs.mkdirSync(out,{recursive:true});
const base=pathToFileURL(path.join(ici,'prototype.html')).href;
const b=await chromium.launch(fs.existsSync('/opt/pw-browsers/chromium')?{executablePath:'/opt/pw-browsers/chromium'}:{}),errs=[];
const all=sel.length?sel:['*'];
const p0=await b.newPage();await p0.goto(base+'?nu');const {E,B}=await p0.evaluate(()=>({E:Object.keys(TITAN.E),B:Object.keys(TITAN.B)}));await p0.close();
const jobs=[];for(const s of all){if(s=='*'){for(const e of E)jobs.push([e,'os=ios']);for(const e of B)jobs.push([e,'os=web'])}else{const [id,q='os=ios']=s.split('?');jobs.push([id,q])}}
await Promise.all([0,1,2,3].map(async w=>{const c=await b.newContext({deviceScaleFactor:+(process.env.DPR||2)});const p=await c.newPage();p.on('pageerror',e=>errs.push(String(e)));
 for(let k=w;k<jobs.length;k+=4){const [id,q]=jobs[k],desk=B.includes(id);await p.setViewportSize(desk?{width:1440,height:900}:{width:500,height:844});
 await p.goto('about:blank');await p.goto(`${base}?nu&${q}#${id}`);await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(250);
 const n=[id,...q.split('&').filter(x=>x!='os=ios'&&x!='os=web').map(x=>x.endsWith('=1')?x.split('=')[0]:x.replace(/.*=/,''))].join('-');await p.locator('#nu>div').screenshot({path:path.join(out,n+'.png')});
 const m=await p.evaluate(()=>{const c=document.querySelector('.corps')||document.querySelector('.page')||document.body;const vis=(document.querySelector('.feuille')||document.querySelector('#nu')).innerText;return {h:c.scrollHeight,ch:c.clientHeight,mots:vis.split(/\s+/).filter(Boolean).length,ctl:(document.querySelector('.feuille')||document).querySelectorAll('a,button').length,larg:document.documentElement.scrollWidth}});console.log(n,JSON.stringify(m))}}));
await b.close();if(errs.length){console.error(errs);process.exit(1)}
