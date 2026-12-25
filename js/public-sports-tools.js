// The static examples, tests and interactive view use the same unrounded SI calculations.
(() => {
  const number = (v, digits = 2) => v.toLocaleString("fr-FR", {maximumFractionDigits: digits});
  const time = value => {
    const s = Math.round(value);
    const pad = x => String(x).padStart(2, "0");
    return (s >= 3600 ? Math.floor(s/3600) + ":" : "") + pad(Math.floor(s/60)%60) + ":" + pad(s%60);
  };
  function parseField(raw, type, min, max) {
    const spaced = raw.trim();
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
  // A 33.33 m pool is a third of 100 m: a third of a metre, rounded to 1 to 5 decimals (or cut: 16.66), is read as that third.
  const poolLength = l => {
    const third = Math.round(l*3)/3, near = (x,p) => Math.abs(l-x/10**p)<1e-9;
    return [1,2,3,4,5].some(p => near(Math.round(third*10**p),p) || (p>1 && near(Math.floor(third*10**p),p))) ? third : l;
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
      return [time(t*l/d)+" /tour",["Tours complets",String(Math.floor(d/l))],["Dernière fraction",number(d%l)+" m"],["Temps de la fraction",time(t*(d%l)/d)]];
    },
    tapis: ([a,t,b,u]) => [km((a*t+b*u)/3600),["Durée",time(t+u)],["Premier bloc",km(a*t/3600)],["Deuxième bloc",km(b*u/3600)],["Allure globale",pace(3600*(t+u)/(a*t+b*u))]],
    ftp: ([p,m]) => [watts(.95*p),["FTP relative",number(.95*p/m)+" W/kg"],["Puissance relative sur 20 min",number(p/m)+" W/kg"]],
    braquet: ([p,c,l,r]) => [speed(p*l*r*.00006/c),["Développement",number(p*l/c/1000)+" m/tour"],["Rapport plateau / pignon",number(p/c,3)]],
    pente: ([h,d]) => [number(100*h/d)+" %",["Angle",number(Math.atan(h/d)*180/Math.PI)+"°"],["Longueur en ligne droite",number(Math.hypot(h,d))+" m"]],
    vam: ([h,t,g]) => [number(h*3600/t,0)+" m/h",["Temps pour la cible",time(g*t/h)],["Par 100 m de montée",time(100*t/h)]],
    moyenne: ([d,t,r]) => [speed(3600*d/(t+r)),["En mouvement",speed(3600*d/t)],["Temps total",time(t+r)],["Part des pauses",number(100*r/(t+r),1)+" %"]],
    barriere: ([d,t,r]) => {
      if(r>=t)throw Error("Les pauses doivent laisser du temps pour avancer.");
      return [pace((t-r)/d),["Vitesse minimale",speed(d*3600/(t-r))],["Temps en mouvement",time(t-r)],["Sans pause",pace(t/d)]];
    },
    natation: ([d,t]) => [time(t*100/d)+" /100 m",["Par 50 m",time(t*50/d)],["400 m à cette allure",time(t*400/d)],["1 500 m à cette allure",time(t*1500/d)]],
    bassin: ([d,typed]) => {
      const l=poolLength(typed), n=Math.ceil(d/l-1e-9);
      return [n+" longueurs",["Allers-retours complets",String(Math.floor(n/2))],["Dernier aller seul",n%2?"Oui":"Non"],["Distance au mur",number(l*n)+" m"],["Au-delà de la cible",number(n*l-d)+" m"]];
    },
    tri: ([sw,t1,dist,v,t2,run,a]) => {
      const bike=dist*3600/v, foot=run*a;
      return [time(sw+t1+bike+t2+foot),["Vélo",time(bike)],["Départ à pied après",time(sw+t1+bike+t2)],["Course",time(foot)],["Transitions",time(t1+t2)]];
    },
    force: ([w,n]) => {
      const max=w/(1.0278-.0278*n);
      return [number(max,1)+" kg",["Écart à la série",number(max-w,1)+" kg"],["Charge en % du maximum estimé",number(w*100/max,1)+" %"]];
    },
    record: ([d,t,u]) => [t===u?"Temps identique":time(Math.abs(t-u))+(t>u?" de moins":" de plus"),["Premier rythme",pace(t/d)],["Nouveau rythme",pace(u/d)],["Variation du temps",number((u/t-1)*100)+" %"],["Variation de vitesse",number((t/u-1)*100)+" %"]]
  };
  if(typeof module!=="undefined" && module.exports){module.exports={formulas,parseField,time};return;}
  const form=document.querySelector("[data-sport-tool]");
  if (!form) return;
  const inputs=[...form.querySelectorAll("input")];
  const output=form.querySelector("output"), list=form.querySelector("dl"), hint=form.querySelector("[data-feedback]");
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
      const v=parseField(el.value,el.dataset.kind,+el.dataset.min,+el.dataset.max);
      el.setAttribute("aria-invalid",String(!Number.isFinite(v)));
      if(!Number.isFinite(v))bad ||= el;
      return v;
    });
    if(bad){
      hint.textContent=bad.dataset.error;show("—");return;
    }
    try {
      const [headline,...rows]=formulas[form.dataset.sportTool](values);
      hint.textContent="";show(headline,rows);
      if(interaction)window.TitanGa4?.funnel?.("calculator");
    } catch (e) {hint.textContent=e.message;show("—");}
  }
  form.addEventListener("input",()=>update(true));
  form.querySelector("button").addEventListener("click",()=>{
    inputs.forEach(el=>{el.value=el.defaultValue;});update(false);inputs[0].focus();
  });
  form.querySelector("[data-fields]").hidden=false;
  update(false);
})();
