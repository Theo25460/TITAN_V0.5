export const rng=s=>()=>((s=Math.imul(s^s>>>15,2246822519)+0x9e3779b9|0),((s^s>>>13)>>>0)/4294967296);
export const line=p=>'M'+p.map(q=>q.map(v=>v.toFixed(1)).join(' ')).join('L');
export const tx=(x,y,t,o='')=>`<text x="${x}" y="${y}" ${o}>${t}</text>`;
export const css=`svg text{font:500 12px Archivo;fill:#AEB7BD}svg .v{font-stretch:62%;font-weight:700;fill:#F1F3EF;font-size:15px}svg .g{stroke:rgb(226 234 236/.10)}svg .m{fill:#838E97}
.rail{position:absolute;left:0;top:0;bottom:0;width:232px;border-right:1px solid var(--l1);padding:28px 16px}.rail h1{font-size:22px;padding:0 12px 22px}.rail a{height:46px;display:flex;align-items:center;gap:12px;padding:0 12px;color:var(--tx2);font-weight:520}.rail .on{color:var(--c);background:color-mix(in srgb,var(--c) 11%,transparent);border-radius:8px;font-weight:640}
.rule{border-top:2px solid #E9EDE8;padding-top:12px}.r{display:flex;justify-content:space-between;align-items:baseline;gap:14px}`;
import{icon}from'./ui.mjs';export const rail=(a,c,L=[['auj','Aujourd’hui'],['prog','Progrès'],['sea','Séance'],['ave','Aventure'],['com','Communauté']])=>`<nav class=rail style="--c:${c}"><h1>TITAN</h1>${L.map(([k,l])=>`<a class="${k==a?'on':''}">${icon(k)}${l}</a>`).join('')}</nav>`;
export const go=()=>{const s=document.createElement('style');s.textContent=css;document.head.append(s)};
