// The static examples, tests and interactive view use the same unrounded SI calculations.
(() => {
  const number = (v, digits = 2) => v.toLocaleString("fr-FR", {maximumFractionDigits: digits});
  const time = value => {
    const s = Math.round(value);
    const pad = x => String(x).padStart(2, "0");
    return (s >= 3600 ? Math.floor(s/3600) + ":" : "") + pad(Math.floor(s/60)%60) + ":" + pad(s%60);
  };
  // On a phone the digits are enough: 2230 becomes 22:30, 14500 becomes 1:45:00 (or 1030 becomes 10:30 for hours and minutes).
  const colons = (digits, parts = 3) => {
    const cut = [];
    let rest = digits;
    while (rest.length > 2 && cut.length < parts-1) { cut.unshift(rest.slice(-2)); rest = rest.slice(0,-2); }
    return [rest,...cut].join(":");
  };
  function parseField(raw, type, min, max) {
    const spaced = raw.trim().replace(/^(\d{1,3}) ?h ?([0-5]\d)?$/i, (_,h,m) => h+":"+(m || "00")+(type === "time" ? ":00" : ""));
    if (type === "hm") {
      if (!/^\d{1,3}:[0-5]\d$/.test(spaced)) return NaN;
      const [h,m] = spaced.split(":").map(Number), all = h*3600+m*60;
      return all >= min && all <= max ? all : NaN;
    }
    // « 1 500 » is how the pages write a number: a thousands space (plain or non-breaking) is read, two separate numbers are not.
    const s = (type !== "time" && /^[1-9]\d{0,2}(?:[ \u00a0\u202f]\d{3})+(?:[.,]\d+)?$/.test(spaced) ? spaced.replace(/[ \u00a0\u202f]/g, "") : spaced).replace(",", ".");
    if (type === "time") {
      if (!/^(?:\d{1,3}:)?\d{1,3}:[0-5]\d$/.test(s)) return NaN;
      const parts = s.split(":").map(Number);
      if (parts.length === 3 && parts[1] > 59) return NaN;
      const seconds = parts.reduce((v,x) => v*60+x,0);
      return seconds >= min && seconds <= max ? seconds : NaN;
    }
    const n = Number(s);
    return /^\d{1,7}(?:\.\d{1,5})?$/.test(s) && n >= min && n <= max && (type !== "int" || Number.isInteger(n)) ? n : NaN;
  }
  const km = d => number(d,5)+" km";
  const speed = v => number(v)+" km/h";
  const pace = t => time(t)+" /km";
  const watts = p => number(p,1)+" W";
  const per100 = t => time(t)+" /100 m";
  const kg = w => number(w,1)+" kg";
  const metres = m => number(m)+" m";
  const clock = s => { const m = Math.round(s/60); return m < 60 ? m+" min" : Math.floor(m/60)+" h "+String(m%60).padStart(2,"0"); };
  const sameRhythm = t => [["5 km",time(5*t)],["10 km",time(10*t)],["Semi-marathon",time(21.0975*t)],["Marathon",time(42.195*t)]];
  const onTrack = (t,l) => [["Vitesse",speed(3.6/t)],["200 m",time(200*t)],["1 000 m",time(1000*t)],["3 000 m",time(3000*t)],["5 000 m",time(5000*t)],["10 000 m",time(10000*t)]].filter(([k]) => k !== number(l)+" m");
  // Lifting: two published equations. Brzycki: w / (1,0278 - 0,0278 n). Epley: w (1 + n/30), and the load itself for one repetition.
  const brzycki = n => 1.0278-.0278*n;
  const epley = n => n === 1 ? 1 : 1+n/30;
  // A 33.33 m pool is a third of 100 m, a 16.67 m pool a sixth: rounded to 1 to 5 decimals (or cut: 16.66), they are read as such.
  const poolLength = l => {
    const near = (x,p) => Math.abs(l-x/10**p)<1e-9;
    return [100/3,100/6].find(third => [1,2,3,4,5].some(p => near(Math.round(third*10**p),p) || (p>1 && near(Math.floor(third*10**p),p)))) ?? l;
  };
  const formulas = {
    allure: ([d,t]) => [pace(t/d),["Vitesse moyenne",speed(d*3600/t)],["Même rythme sur 5 km",time(5*t/d)],["Sur 10 km",time(10*t/d)]],
    passages([d,t,step]) {
      if(step>=d) throw Error("Choisis un intervalle plus court que la course.");
      const rows = [pace(t/d)];
      for(let i=1;i*step<d;i++)rows.push([km(i*step),time(i*step*t/d)]);
      return [...rows,["Arrivée, "+km(d),time(t)]];
    },
    fractionne: ([n,d,t,r]) => [time(n*t+(n-1)*r),["Distance rapide",km(n*d/1000)],["Effort cumulé",time(n*t)],["Récupérations",time((n-1)*r)],["Allure des fractions",pace(t*1000/d)]],
    piste: ([d,t,l]) => {
      if(l>d)throw Error("La distance visée doit couvrir au moins un tour.");
      return [time(t*l/d)+" /tour",["Allure",pace(t*1000/d)],["Tours complets",String(Math.floor(d/l))],["Dernière fraction",number(d%l)+" m"],["Temps de la fraction",time(t*(d%l)/d)]];
    },
    piste_allure: ([p,l]) => [time(p*l/1000)+" /tour",...onTrack(p/1000,l)],
    piste_tour: ([t,l]) => [pace(t*1000/l),...onTrack(t/l,l)],
    tapis_kmh: ([v]) => [pace(3600/v),...sameRhythm(3600/v),["En 30 minutes",km(v/2)]],
    tapis_allure: ([p]) => [speed(3600/p),...sameRhythm(p),["En 30 minutes",number(1800/p)+" km"]],
    tapis: ([a,t,b,u]) => [km((a*t+b*u)/3600),["Durée",time(t+u)],["Premier bloc",km(a*t/3600)],["Deuxième bloc",km(b*u/3600)],["Allure globale",pace(3600*(t+u)/(a*t+b*u))]],
    ftp: ([p,m]) => [watts(.95*p),["FTP relative",number(.95*p/m)+" W/kg"],["Puissance relative sur 20 min",number(p/m)+" W/kg"]],
    braquet: ([p,c,l,r]) => [speed(p*l*r*.00006/c),["Développement",number(p*l/c/1000)+" m/tour"],["Rapport plateau / pignon",number(p/c,3)]],
    braquet_cadence: ([v,p,c,l]) => [number(v*c/(p*l*.00006),0)+" tr/min",["Développement",number(p*l/c/1000)+" m/tour"],["Rapport plateau / pignon",number(p/c,3)]],
    braquet_duel([p,c,q,d,l,r]) {
      const a=p/c, b=q/d, gap=(b/a-1)*100;
      return [Math.abs(gap)<.05 ? "La même distance" : number(Math.abs(gap),1)+" % de "+(gap>0?"plus":"moins"),
        [`${p} × ${c}`,number(a*l/1000)+" m/tour"],[`${q} × ${d}`,number(b*l/1000)+" m/tour"],
        [`${p} × ${c} à ${r} tr/min`,speed(a*l*r*.00006)],[`${q} × ${d} à ${r} tr/min`,speed(b*l*r*.00006)]];
    },
    pente: ([h,d]) => [number(100*h/d)+" %",["Angle",number(Math.atan(h/d)*180/Math.PI)+"°"],["Longueur en ligne droite",number(Math.hypot(h,d))+" m"]],
    vam: ([h,t,g]) => [number(h*3600/t,0)+" m/h",["Temps pour la cible",time(g*t/h)],["Par 100 m de montée",time(100*t/h)]],
    moyenne: ([d,t,r]) => [speed(3600*d/(t+r)),["En mouvement",speed(3600*d/t)],["Temps total",time(t+r)],["Part des pauses",number(100*r/(t+r),1)+" %"]],
    barriere: ([d,t,r]) => {
      if(r>=t)throw Error("Les pauses doivent laisser du temps pour avancer.");
      return [pace((t-r)/d),["Vitesse minimale",speed(d*3600/(t-r))],["Temps en mouvement",time(t-r)],["Sans pause",pace(t/d)]];
    },
    // One entry per post: kilometre, climb since the start, cut-off since the start. A hundred metres of climb count as one kilometre.
    barriere_plan([p,stop,...cells]) {
      const posts=[];
      for(let i=0;i<cells.length;i+=3){
        const post=cells.slice(i,i+3), blank=post.filter(x => x==null).length;
        if(blank===3)continue;
        if(blank)throw Error("Complète le poste "+(i/3+1)+" : kilomètre, montée et barrière.");
        const last=posts.at(-1);
        if(last && (post[0]<=last[0] || post[1]<last[1] || post[2]<=last[2]))throw Error("Poste "+(i/3+1)+" : le kilomètre, la montée et la barrière se comptent depuis le départ, dans l’ordre.");
        posts.push(post);
      }
      if(!posts.length)throw Error("Indique au moins un poste.");
      const seen=posts.map(([d,up,cut],i) => {
        const effort=d+up/100, rest=60*stop*i;
        return {d,cut,at:60*Math.ceil((p*effort+rest)/60-1e-9),most:(cut-rest)/effort};
      });
      const margin=x => x.cut-x.at, tight=seen.reduce((a,b) => margin(b)<margin(a)?b:a), most=Math.min(...seen.map(x => x.most));
      const say=x => !margin(x) ? "tout juste" : clock(Math.abs(margin(x)))+(margin(x)<0?" de retard":" d’avance");
      return [say(tight),["Le poste le plus serré",km(tight.d)],["Allure la plus lente qui passe partout",most>0?pace(Math.floor(most)):"Aucune"],
        ...seen.map(x => ["Km "+number(x.d)+", vers "+clock(x.at),say(x)])];
    },
    natation_temps: ([p,d]) => [time(p*d/100),["Par 25 m",time(p/4)],["Par 50 m",time(p/2)],["Au kilomètre",time(10*p)],["Vitesse",speed(360/p)]],
    natation: ([d,t]) => [time(t*100/d)+" /100 m",["Par 50 m",time(t*50/d)],["400 m à cette allure",time(t*400/d)],["1 500 m à cette allure",time(t*1500/d)]],
    bassin: ([d,typed]) => {
      const l=poolLength(typed), n=Math.ceil(d/l-1e-9);
      return [n+" longueurs",["Allers-retours complets",String(Math.floor(n/2))],["Dernier aller seul",n%2?"Oui":"Non"],["Distance au mur",number(l*n)+" m"],["Au-delà de la cible",number(n*l-d)+" m"]];
    },
    longueurs([n,typed]) {
      const l=poolLength(typed), d=n*l, next=(Math.floor(d/1000+1e-9)+1)*1000;
      return [metres(d),["Allers-retours complets",String(Math.floor(n/2))],["Dernier aller seul",n%2?"Oui":"Non"],["Pour arriver à "+metres(next),Math.ceil((next-d)/l-1e-9)+" longueurs de plus"]];
    },
    tri: ([sw,t1,dist,v,t2,run,a]) => {
      const bike=dist*3600/v, foot=run*a;
      return [time(sw+t1+bike+t2+foot),["Vélo",time(bike)],["Départ à pied après",time(sw+t1+bike+t2)],["Course",time(foot)],["Transitions",time(t1+t2)]];
    },
    force: ([w,n]) => {
      const max=w/brzycki(n);
      return [kg(max),["Avec la formule d’Epley",kg(w*epley(n))],["Écart à la série",kg(max-w)],["Charge en % du maximum estimé",number(w*100/max,1)+" %"]];
    },
    force_charge([max,n]) {
      const w=max*brzycki(n);
      return [kg(w),["Avec la formule d’Epley",kg(max/epley(n))],["Au disque près, par 2,5 kg",kg(Math.floor(w/2.5)*2.5)],["En % du maximum",number(100*brzycki(n),1)+" %"]];
    },
    record: ([d,t,u]) => [t===u?"Temps identique":time(Math.abs(t-u))+(t>u?" de moins":" de plus"),["Premier rythme",pace(t/d)],["Nouveau rythme",pace(u/d)],["Variation du temps",number((u/t-1)*100)+" %"],["Variation de vitesse",number((t/u-1)*100)+" %"]]
  };
  // Which row of the page's table is the reader's own: the table's name and the value its rows are sorted by.
  const own = {
    piste: ([d,t]) => ["allure",t*1000/d], piste_allure: ([p]) => ["allure",p], piste_tour: ([t,l]) => ["allure",t*1000/l],
    natation: ([d,t]) => ["cent",t*100/d], natation_temps: ([p]) => ["cent",p],
    tapis_kmh: ([v]) => ["vitesse",v], tapis_allure: ([p]) => ["vitesse",3600/p],
    bassin: ([d]) => ["distance",d], longueurs: ([n,l]) => ["distance",n*poolLength(l)],
    passages: ([d,t]) => ["course-"+d,t], passages_allure: ([d,p]) => ["course-"+d,d*p],
    force: ([w,n]) => ["max",w/brzycki(n)], force_charge: ([max]) => ["max",max]
  };
  formulas.passages_allure = ([d,p,step]) => { const [,...rows]=formulas.passages([d,d*p,step]); return [time(d*p),...rows]; };
  if(typeof module!=="undefined" && module.exports){module.exports={formulas,parseField,time,colons,own,brzycki,epley};return;}

  const root=document.documentElement;
  function mark(id, values, scroll) {
    const [name,value]=own[id]?.(values) || [];
    for(const box of document.querySelectorAll("[data-table]")){
      const rows=[...box.querySelectorAll("tr[data-v]")];
      box.querySelector("[aria-current]")?.removeAttribute("aria-current");
      if(box.dataset.table!==name || rows.length<2)continue;
      const at=rows.map(r => +r.dataset.v), half=(at.at(-1)-at[0])/(at.length-1)/2;
      if(value<at[0]-half || value>at.at(-1)+half)continue;
      const row=rows[at.reduce((best,v,i) => Math.abs(v-value)<Math.abs(at[best]-value)?i:best,0)];
      row.setAttribute("aria-current","true");
      if(scroll)box.scrollTop=row.offsetTop-box.clientHeight/2;
    }
  }
  function setup(form) {
    const id=form.dataset.sportTool, inputs=[...form.querySelectorAll("input")];
    const output=form.querySelector("output"), list=form.querySelector("dl"), hint=form.querySelector("[data-feedback]"), title=form.querySelector("h2");
    const show = (message,rows=[]) => {
      output.textContent=message;
      list.replaceChildren();
      for(const [name,value] of rows){
        const dt=document.createElement("dt"),dd=document.createElement("dd");
        dt.textContent=name; dd.textContent=value;
        list.append(dt,dd);
      }
    };
    function update(interaction) {
      let bad=null;
      const values=inputs.map(el=>{
        if("optional" in el.dataset && !el.value.trim()){el.removeAttribute("aria-invalid");return null;}
        const v=parseField(el.value,el.dataset.kind,+el.dataset.min,+el.dataset.max);
        el.setAttribute("aria-invalid",String(!Number.isFinite(v)));
        if(!Number.isFinite(v))bad ||= el;
        return v;
      });
      if(bad){
        hint.textContent=bad.dataset.error;show("—");return;
      }
      try {
        const [headline,...rows]=formulas[id](values);
        hint.textContent="";show(headline,rows);mark(id,values,interaction);
        if(interaction)window.TitanGa4?.funnel?.("calculator");
      } catch (e) {hint.textContent=e.message;show("—");}
    }
    form.addEventListener("focusin",e => { if(e.target.matches("input"))e.target.select(); });
    form.addEventListener("input",({target:el}) => {
      // Colons are added only while the reader types digits alone: a colon typed by hand (120:00) is left as written.
      const typed=el.value, last=el.dataset.auto, parts={time:3,hm:2}[el.dataset.kind];
      if(last && typed===last+":")el.value=last.replace(/:/g,"")+":";
      if(parts && el.selectionStart===typed.length && /\d$/.test(typed) && (!typed.includes(":") || (last && (typed.slice(0,-1)===last || last.slice(0,-1)===typed)))){
        el.value=el.dataset.auto=colons(typed.replace(/\D/g,""),parts);
      } else delete el.dataset.auto;
      update(true);
    });
    form.addEventListener("click",async e => {
      const button=e.target.closest("button");
      if(!button)return;
      if(button.dataset.set){
        for(const [i,v] of Object.entries(JSON.parse(button.dataset.set)))inputs[i].value=v;
        update(true);
      } else if("more" in button.dataset){
        const row=form.querySelector("[data-row][hidden]");
        row.hidden=false;row.querySelector("input").focus();
        button.hidden=!form.querySelector("[data-row][hidden]");
      } else if("copy" in button.dataset){
        const lines=[...list.children].reduce((all,el,i,every) => i%2 ? all : [...all,el.textContent+" : "+every[i+1].textContent],[]);
        try {
          await navigator.clipboard.writeText([title.textContent+" : "+output.textContent,...lines,location.origin+location.pathname].join("\n"));
          button.textContent="Copié";
        } catch {button.textContent="Copie impossible ici";}
        setTimeout(() => {button.textContent="Copier";},2000);
      } else if("reset" in button.dataset){
        inputs.forEach(el=>{el.value=el.defaultValue;delete el.dataset.auto;});update(false);inputs[0].focus();
      }
    });
    form.querySelector("[data-fields]").hidden=false;
    for(const el of form.querySelectorAll("[data-script]"))el.hidden=false;
    return update;
  }
  const forms=[...document.querySelectorAll("[data-sport-tool]")];
  if (!forms.length) return;
  const updates=forms.map(setup);
  updates[0](false);
  const modes=document.querySelector("[data-modes]");
  if(modes){
    modes.hidden=false;
    modes.addEventListener("change",() => {
      const chosen=[...modes.querySelectorAll("input")].findIndex(x => x.checked);
      forms.forEach((form,i) => {form.hidden=i!==chosen;});
      updates[chosen](false);
    });
    modes.querySelector("input").checked=true;
  }
  // Print one block alone: the result or a table.
  for(const button of document.querySelectorAll("[data-print]")){
    button.hidden=false;
    button.addEventListener("click",() => {
      const target=button.dataset.print ? document.getElementById(button.dataset.print) : button.closest("[data-sport-tool]");
      target.setAttribute("data-printing","");
      for(let el=target.parentElement;el;el=el.parentElement)el.setAttribute("data-printing-in","");
      window.print();
    });
  }
  window.addEventListener("afterprint",() => {
    for(const name of ["data-printing","data-printing-in"])document.querySelectorAll("["+name+"]").forEach(el => el.removeAttribute(name));
    root.removeAttribute("data-printing-in");
  });
})();
