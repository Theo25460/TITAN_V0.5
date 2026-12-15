// Exécuter depuis la racine avec la copie de main en argument.
// Serveur de mesure local. Cache identique pour les deux versions, données synthétiques.
import {chromium} from "playwright";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve,extname,sep} from "node:path";
import {buildConnectedData,connectedScript} from "../../tools/visual/fixture-connected.mjs";
const script=connectedScript(buildConnectedData());
const types={".html":"text/html; charset=utf-8",".js":"text/javascript",".css":"text/css",".webp":"image/webp",".woff2":"font/woff2",".svg":"image/svg+xml",".json":"application/json"};
const targets={
  social:'.cm-jump a', boutique:'[data-preview]',sports:'#catalog-q','titan-plus':'.tp-head-actions a',
  index:'.pub-hero a[href="#essayer"]',login:'input[type=email]',aujourdhui:'.qg-hero-actions .asc-btn',
  journal:'.jr-row', 'training?sport=running':'[data-k=distance]', stats:'#wk-previous',adventure:'.av-world',profile:'.pf-ways a'
};
async function serve(dir) {
  const root=resolve(dir);
  const server=createServer(async(req,res)=>{
    const path=new URL(req.url,"http://localhost").pathname;
    const file=resolve(root,"."+path+(extname(path)?"":".html"));
    if(!file.startsWith(root+sep)||!types[extname(file)]) return res.writeHead(404).end();
    try {
      let body=await readFile(file);
      if(path==="/js/config.js") body=body.toString()+script;
      res.writeHead(200,{"Content-Type":types[extname(file)],"Cache-Control":file.endsWith(".html")?"no-store":"public,max-age=600"});
      res.end(body);
    } catch {res.writeHead(404).end();}
  });
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  return server;
}
const servers={avant:await serve(process.argv[2]),apres:await serve(".")};
const browser=await chromium.launch({executablePath:process.env.PW_CHROMIUM || undefined,args:['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
console.log("page,version,cycle,lecture,action_ms,images_transferees_octets");
try {
 for(const [path,target] of Object.entries(targets)) {
  if(process.argv.length>3 && !process.argv.slice(3).includes(path)) continue;
  for(let i=1;i<=5;i++) for(const version of i%2?["avant","apres"]:["apres","avant"]) {
   const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:"block",locale:"fr-FR",reducedMotion:"reduce"});
   try {
    const page=await context.newPage(), cdp=await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.setBlockedURLs',{urls:['https://*']});
    await page.addInitScript(selector=>{
      localStorage.setItem('titan_ga4_consent_v1','denied');
      function measure(){
        const el=document.querySelector(selector);
        if(el?.checkVisibility() && !el.disabled && el.getBoundingClientRect().height>0) window.actionMs=Math.round(performance.now());
        else requestAnimationFrame(measure);
      }
      requestAnimationFrame(measure);
    },target);
    for(const mode of ["froid","retour"]) {
      await page.goto("http://127.0.0.1:"+servers[version].address().port+"/"+path);
      await page.waitForFunction(()=>window.actionMs>0,null,{timeout:4500});
      await page.waitForTimeout(260);
      const data=await page.evaluate(()=>[window.actionMs,performance.getEntriesByType("resource").filter(e=>/\.(webp|svg|png|jpg)(\?|$)/.test(e.name)).reduce((n,e)=>n+e.transferSize,0)]);
      console.log([path,version,i,mode,...data].join(","));
      if(mode==="froid")await page.goto("about:blank");
    }
   } catch(e){console.error(path,version,i,e.message);}
   finally {await context.close();}
  }
 }
} finally {await browser.close();Object.values(servers).forEach(s=>s.close());}
