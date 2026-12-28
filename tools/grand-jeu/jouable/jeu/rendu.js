/* L'affichage : WebGL 2 sans bibliothèque.
   Le décor est une suite de couches calculées dans Blender (couleur + distance à l'œil). La carte graphique les replace dans l'espace :
   quand l'œil glisse, le proche glisse plus que le lointain. Brume, couleurs qui reviennent, feu, lanterne et chantier sont calculés ici, à chaque image. */
'use strict';

const Rendu = (() => {
  const canvas = document.getElementById('ecran');
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  const EPS = 1e-4;

  /* ---------- petits outils ---------- */
  function compiler(vs, fs, nom) {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const o = gl.createShader(t);
      gl.shaderSource(o, '#version 300 es\nprecision highp float;\nprecision highp int;\n' + s);
      gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(nom + ' : ' + gl.getShaderInfoLog(o));
      gl.attachShader(p, o);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(nom + ' : ' + gl.getProgramInfoLog(p));
    const u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const a = gl.getActiveUniform(p, i).name.replace('[0]', '');
      u[a] = gl.getUniformLocation(p, a);
    }
    return { p, u };
  }

  const COMMUN = `
  uniform vec2 uTaille; uniform float uT;
  uniform vec4 uVue;      // œil x, décalage u, échelle, ligne d'horizon (pixels d'écran)
  uniform vec4 uBase;     // focale, demi-largeur, horizon, hauteur de l'œil
  uniform float uOeilY;
  vec2 ecran(vec3 w){ float d = w.y - uOeilY; return vec2(uTaille.x*.5 + ((w.x-uVue.x)/d*uBase.x - uVue.y)*uVue.z, uVue.w - (w.z-uBase.w)/d*uBase.x*uVue.z); }
  vec4 clip(vec2 e){ return vec4(e.x/uTaille.x*2.-1., 1.-e.y/uTaille.y*2., 0., 1.); }
  `;
  const BRUIT = `
  float h2(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
  float bruit(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
  float fbm(vec2 p){ return .5*bruit(p)+.27*bruit(p*2.03+7.1)+.15*bruit(p*4.1+3.7)+.08*bruit(p*8.3+1.9); }
  `;
  const LUMIERE = `
  uniform vec4 uCouleurs[8];   // là où la couleur est revenue : x, y, rayon, force
  uniform float uGris;         // 1 = tout le reste est effacé
  uniform vec4 uLanterne;      // x, y, rayon, force
  uniform vec4 uOnde;          // l'anneau de la cloche : x, y, rayon, force
  uniform vec4 uNappe;         // brume : force, couleur
  uniform float uExpo, uTenue;     // uTenue : les gens gardent presque toute leur couleur
  vec3 effacer(vec3 c, vec3 w){
    float k = 0.;
    float n = (bruit(w.xy*.9)+bruit(w.xy*2.3+w.z))*.9-.9;
    for(int i=0;i<8;i++){ vec4 q=uCouleurs[i]; if(q.w<=0.) continue; float r=q.z+n*min(q.z*.35,1.4); k=max(k, min(q.w,1.)*(1.-smoothstep(r-2.8,r+.6,(q.w>1.5?abs(w.x*40./(w.y+40.)-q.x):length((w.xy-q.xy)*vec2(1.,1.15)))))); }
    float g = dot(c, vec3(.30,.56,.14));
    vec3 pale = g*vec3(.95,.99,1.06)*1.06 + .006;
    return mix(c, mix(pale, c, k), uGris*uTenue);
  }
  vec3 ambiance(vec3 c, vec3 w, vec3 lueur){
    float dl = length((w-vec3(uLanterne.xy,1.1))*vec3(1.,1.1,1.));
    vec3 chaud = vec3(1.,.66,.33)*uLanterne.w*exp(-dl*dl/(uLanterne.z*uLanterne.z));
    c = c*(1.+chaud*5.5) + (c+.004)*chaud*1.5;
    c = effacer(c, w);
    c += lueur;
    if(uOnde.w>0.){ float o=length((w.xy-uOnde.xy)*vec2(1.,1.3)); float b=exp(-pow((o-uOnde.z)/(.5+uOnde.z*.05),2.)); c += (c*3.+.02)*vec3(1.,.86,.55)*b*uOnde.w; }
    if(uNappe.x>0.){ float yb=min(w.y,19.); float b=fbm(vec2(w.x*.16-uT*.045, yb*.16+uT*.012)); float bas=exp(-max(w.z+.25,0.)*.95); float loin=smoothstep(-6.,17.,w.y);
      float k=uNappe.x*bas*smoothstep(.36,.80,b+loin*.20)*(.25+.75*loin); c=mix(c,uNappe.yzw,clamp(k,0.,.9)); }
    return c*uExpo;
  }
  vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
  vec3 aff(vec3 c){ return pow(clamp(c,0.,1.), vec3(1./2.2)); }
  vec3 tone(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
  `;

  /* ---------- les couches du décor ---------- */
  const PC = compiler(COMMUN + `
  in vec3 aP; uniform vec4 uCadre; uniform float uAvance; out vec2 vUV; out vec3 vW;
  void main(){ float u=mix(uCadre.x,uCadre.z,aP.x), v=mix(uCadre.y,uCadre.w,aP.y), d=aP.z;
    vUV=aP.xy; vW=vec3((u-uBase.y)/uBase.x*d, d+uOeilY, uBase.w-(v-uBase.z)/uBase.x*d);
    vec2 e=vec2(uTaille.x*.5+(u-uBase.y-uVue.x*uBase.x/d-uVue.y)*uVue.z, uVue.w+(v-uBase.z)*uVue.z); gl_Position=clip(e); }`,
  COMMUN + BRUIT + LUMIERE + `
  in vec2 vUV; in vec3 vW; out vec4 o;
  uniform sampler2D uA, uB, uL; uniform float uMix, uFeuOn, uFeu, uVent, uAlpha; uniform vec4 uZoneL; uniform vec4 uCadre;
  uniform vec4 uBati;      // avancement, bas, haut, 1 = en cours
  uniform float uSonge;    // 1 = on imagine le bâtiment
  uniform float uClair;    // réponse au doigt
  uniform vec4 uTrou;      // un toit crevé : x, z, rayon, 1 = oui
  void main(){
    vec2 uv=vUV;
    if(uVent>0.){ float z=clamp(vW.z,0.,7.); float s=(sin(uT*1.25+vW.x*.55+vW.y*.3)+.55*sin(uT*2.6+vW.x*1.7)+.3*sin(uT*4.1+vW.x*4.3+vW.z*2.))*(.35+.65*z)*.0055*uVent; uv.x += s*uBase.x/(vW.y-uOeilY)/(uCadre.z-uCadre.x)*min(1.,z*3.); }
    vec4 a=texture(uA,uv), b=texture(uB,uv); vec4 t=mix(a,b,uMix); if(t.a<.004) discard;
    vec3 c=lin(t.rgb/max(t.a,1e-3)); vec3 lu=vec3(0.);
    if(uFeuOn>0.){ vec2 q=(mix(uCadre.xy,uCadre.zw,uv)-uZoneL.xy)/(uZoneL.zw-uZoneL.xy); if(all(greaterThan(q,vec2(0.)))&&all(lessThan(q,vec2(1.)))) lu=lin(texture(uL,q).rgb)*uFeu; }
    if(uTrou.w>0.){ vec2 p=(vW.xz-uTrou.xy)*vec2(.86,1.12); float r=length(p)+(bruit(vW.xz*3.3)-.5)*.55*uTrou.z+(bruit(vW.xz*11.)-.5)*.22; float k=1.-smoothstep(uTrou.z-.05,uTrou.z+.05,r);
      float chev=smoothstep(.30,.42,abs(fract(vW.x*1.45+vW.z*.10)-.5)*1.0+.0)*step(.30,bruit(vec2(floor(vW.x*1.45+vW.z*.10)*3.7,2.))); float latte=smoothstep(.40,.46,abs(fract(vW.z*1.7+bruit(vec2(vW.x*2.,1.))*.12)-.5))*step(.45,bruit(vec2(floor(vW.x*1.45),floor(vW.z*1.7))*2.3));
      vec3 creux=c*.07+vec3(.004,.003,.002); vec3 b=mix(creux, c*vec3(.62,.50,.40), max(chev,latte*.8)); c=mix(c,b,k); lu*=1.-k*.6; c*=1.-.45*(smoothstep(uTrou.z+.34,uTrou.z,r)-k); }
    float al=t.a*uAlpha;
    if(uBati.w>0.){ float z=mix(uBati.y,uBati.z,uBati.x); float n=(bruit(vW.xz*3.1)+.5*bruit(vW.xz*9.))*.9-.65; float k=vW.z+n; float vu=1.-smoothstep(z-.03,z+.03,k); al*=vu; lu+=vec3(1.,.72,.38)*.22*exp(-pow((k-z)*3.2,2.)); }
    c=ambiance(c,vW,lu); c*=1.+uClair*.35; c+=uClair*vec3(.030,.022,.012);
    if(uSonge>0.){ float g=dot(c,vec3(.3,.55,.15)); float r=.5+.5*sin(vW.z*5.-uT*1.6); vec3 s=vec3(1.,.80,.50)*(pow(g,.55)*.50+.035+.03*r); c=mix(c,s,uSonge); al*=mix(1.,.58+.10*r+.12*bruit(vW.xz*2.+uT*.3),uSonge); }
    o=vec4(aff(c)*al,al); }`, 'couche');

  /* ---------- le ciel et les montagnes, le lac ---------- */
  const PF = compiler(COMMUN + `
  in vec2 aP; uniform vec4 uZone; out vec2 vE; void main(){ vE=mix(uZone.xy,uZone.zw,aP); gl_Position=clip(vE); }`,
  COMMUN + BRUIT + `
  in vec2 vE; out vec4 o; uniform sampler2D uA,uB; uniform float uMix,uExpo,uGrisCiel,uEau,uEtoiles,uCourant; uniform vec4 uFond; uniform vec4 uLune; uniform vec4 uNappe;
  // uFond : centre x (pixels d'écran), pixels d'écran par degré, latitude basse, latitude haute
  vec3 ciel(vec2 e){ float lon=(e.x-uFond.x)/uFond.y, lat=(uVue.w-e.y)/uFond.y; vec2 uv=vec2(lon/92.+.5, 1.-(clamp(lat,uFond.z+.2,uFond.w-.3)-uFond.z)/(uFond.w-uFond.z));
    vec3 c=mix(pow(texture(uA,uv).rgb,vec3(2.2)),pow(texture(uB,uv).rgb,vec3(2.2)),uMix);
    if(uEtoiles>0.&&lat>6.){ vec2 g=vec2(lon,lat)*2.6; vec2 i=floor(g); float r=h2(i+3.); vec2 p=vec2(h2(i+11.),h2(i+23.))*.7+.15; float b=smoothstep(.93,1.,r)*exp(-dot(g-i-p,g-i-p)*160.); b*=.55+.45*sin(uT*(1.+3.*h2(i))+r*40.); c+=b*uEtoiles*smoothstep(6.,14.,lat)*smoothstep(3.,4.4,c.b/(c.r+.0004))*vec3(.75,.85,1.); }
    float g=dot(c,vec3(.3,.56,.14)); return mix(c,vec3(g)*vec3(.95,.99,1.06),uGrisCiel); }
  void main(){
    vec3 c;
    if(uEau>0.){
      float dv=max(vE.y-uVue.w,.5)/uVue.z; float d=(uBase.w+1.15)/dv*uBase.x; float X=(vE.x-uTaille.x*.5)/uVue.z/uBase.x*d+uVue.x;
      float pr=clamp(90./d,0.,1.);
      vec2 q=vec2(X*.5-uCourant*uT*1.6,d*.16);
      float n1=fbm(q*vec2(.9,2.2)+vec2(uT*.10,uT*.22)), n2=fbm(q*vec2(2.3,6.)-vec2(uT*.16,uT*.30));
      float ond=(n1-.5)*1.0+(n2-.5)*.7;
      float dl=dv*uVue.z;
      float pres=smoothstep(0.,60.*uVue.z,dl); vec2 e=vec2(vE.x+ond*uFond.y*.9*pr, uVue.w-dl*1.1-(ond+.3)*uFond.y*2.2*(.03+pr)*(.15+.85*pres));
      /* plus près de nous, le regard plonge : le reflet s'éteint dans une eau profonde, de la couleur du bois d'en face, avec les mêmes rides */
      float haut=(uVue.w-e.y)/uFond.y, fond=smoothstep(4.5,12.5,haut+(n2-.5)*2.5);
      vec3 creux=ciel(vec2(uFond.x,uVue.w-2.2*uFond.y))*(.72+ond*.9)+.0015;
      e.y=uVue.w-uFond.y*min(haut,9.+3.*(1.-exp(-max(haut-9.,0.)/3.)));
      c=ciel(e)*mix(.86,.58,pr)*vec3(.90,.98,1.02);
      c=mix(c,max(creux,0.),fond*.94);
      c+=uLune.rgb*uLune.w*exp(-pow((vE.x-uFond.x-uTaille.x*.16)/(uTaille.x*.15),2.))*smoothstep(.62,.80,n2+pr*.12)*.35;
      float bord=smoothstep(0.,1.,dl/(3.*uVue.z+1.)); c=mix(c*1.25+.004,c,bord);
      /* au loin, la nappe de brume est plus fine qu'un point de l'écran : on la lisse au lieu de la laisser rayer l'eau */
      if(uNappe.x>0.) c=mix(c,uNappe.yzw,uNappe.x*.55*mix(smoothstep(.35,.8,fbm(vec2(X*.05-uT*.02,d*.03))),.55*smoothstep(.25,.8,bruit(vec2(vE.x/(130.*uVue.z)-uT*.015,dl/(9.*uVue.z)))),smoothstep(.08,.35,fwidth(d*.03))));
    } else c=ciel(vE);
    o=vec4(pow(clamp(c*uExpo,0.,1.),vec3(1./2.2)),1.); }`, 'fond');

  /* ---------- les personnes : un dessin plat, mais éclairé par le vrai soleil et le vrai feu ---------- */
  const PG = compiler(COMMUN + `
  in vec2 aP; uniform vec3 uPied; uniform vec4 uCase; uniform vec4 uTex; uniform float uMiroir; out vec2 vUV; out vec3 vW;
  void main(){ float x=mix(uCase.x,uCase.z,aP.x), z=mix(uCase.w,uCase.y,aP.y); vUV=vec2(mix(uTex.x,uTex.z,uMiroir>0.?1.-aP.x:aP.x),mix(uTex.y,uTex.w,aP.y));
    vW=uPied+vec3(x,0.,z); gl_Position=clip(ecran(vW)); }`,
  COMMUN + BRUIT + LUMIERE + `
  in vec2 vUV; in vec3 vW; out vec4 o; uniform sampler2D uA,uB; uniform float uMiroir,uAlpha,uClair; uniform vec3 uCiel,uSoleil,uDir; uniform vec4 uFoyer; uniform float uSpectre;
  void main(){ vec4 t=texture(uA,vUV); if(t.a<.01) discard; vec3 a=lin(t.rgb/max(t.a,1e-3)); vec3 n=texture(uB,vUV).rgb*2.-1.; if(uMiroir>0.) n.x=-n.x; n=normalize(n+vec3(0.,-.01,0.));
    vec3 c=a*uCiel*(.80+.30*n.z) + a*uSoleil*max(dot(n,uDir),0.)/3.14;
    vec3 f=vec3(uFoyer.xy,.75)-vW; float r=dot(f,f); vec3 lu=a*vec3(1.,.44,.13)*uFoyer.w*(max(dot(n,normalize(f+vec3(0.,-.25,0.))),0.)*.85+.15)/(r+.55);
    float bord=pow(1.-max(-n.y,0.),2.5); c+=uCiel*bord*.10;
    c=tone(c); lu=tone(lu*8.); c=ambiance(c,vW,lu); c*=1.+uClair*.4;
    if(uSpectre>0.){ float g=dot(c,vec3(.33)); c=mix(c,vec3(g)*vec3(1.35,1.5,1.75)+vec3(.030,.036,.048),uSpectre); }
    float al=t.a*uAlpha; o=vec4(aff(c)*al,al); }`, 'gens');
  const PO = compiler(COMMUN + `
  in vec2 aP; uniform vec3 uPied; uniform vec4 uCase; uniform vec4 uTex; uniform float uMiroir,uSemelle; uniform vec2 uPente; out vec2 vUV; out float vH;
  void main(){ float x=mix(uCase.x,uCase.z,aP.x), z=max(mix(uCase.w,uCase.y,aP.y),0.); vH=z; vUV=vec2(mix(uTex.x,uTex.z,uMiroir>0.?1.-aP.x:aP.x),mix(uTex.y,uTex.w,aP.y));
    if(uSemelle>0.){ z=mix(-.06,.20,1.-aP.y); vH=z; vUV.y=mix(uTex.w,uTex.y,(z+.026-uCase.y)/(uCase.w-uCase.y)); gl_Position=clip(ecran(uPied+vec3(x,0.,z))); return; }
    gl_Position=clip(ecran(uPied+vec3(x+uPente.x*z,uPente.y*z,.01))); }`,
  `in vec2 vUV; in float vH; out vec4 o; uniform sampler2D uA; uniform float uAlpha,uSemelle; uniform vec4 uTex; void main(){
    /* sous chaque semelle, une ombre courte et foncée : c'est elle qui pose le corps au sol */
    if(uSemelle>0.){ vec2 p=1./vec2(textureSize(uA,0)); float s=0.; for(int i=-2;i<=2;i++) for(int k=0;k<3;k++){ vec2 v=vUV+vec2(float(i)*3.,-float(k)*2.5)*p; if(v.y<uTex.w&&v.y>uTex.y) s+=textureLod(uA,v,1.5).a*(1.-abs(float(i))*.22); } o=vec4(0.,0.,0.,min(1.,s/6.)*uAlpha*smoothstep(.15,.04,vH)*smoothstep(-.055,.0,vH)); return; }
    float r=2.2+vH*1.5; vec2 e=vec2(exp2(r))/vec2(textureSize(uA,0))*.45;
    float a=(textureLod(uA,vUV,r).a*2.+textureLod(uA,vUV+e*vec2(1.,0.),r).a+textureLod(uA,vUV-e*vec2(1.,0.),r).a+textureLod(uA,vUV+e*vec2(0.,1.),r).a+textureLod(uA,vUV-e*vec2(0.,1.),r).a)/6.*uAlpha*exp(-vH*.8); o=vec4(0.,0.,0.,a); }`, 'ombre');

  /* ---------- le feu, les étincelles, la poussière ---------- */
  const PX = compiler(COMMUN + `
  in vec2 aP; uniform vec3 uPied; uniform vec2 uDim; out vec2 q; void main(){ q=aP; gl_Position=clip(ecran(uPied+vec3((aP.x-.5)*uDim.x,0.,(1.-aP.y)*uDim.y))); }`,
  COMMUN + BRUIT + `
  in vec2 q; out vec4 o; uniform float uForce, uGenre; uniform sampler2D uA;
  vec4 une(float i){ i=mod(i,108.); vec2 c=vec2(mod(i,12.),floor(i/12.)); return texture(uA,(c+clamp(q,.008,.992))/vec2(12.,9.)); }
  void main(){ vec2 p=vec2(q.x-.5,1.-q.y);
    if(uGenre>.5){ float r=length(p*vec2(1.,1.)-vec2(0.,.5))*2.; float a=exp(-r*r*3.2)*(1.-smoothstep(.8,1.,r))*uForce; o=vec4(vec3(1.,.50,.17)*a,0.); return; }
    float t=uT*24., k=fract(t); vec4 f=mix(une(floor(t)),une(floor(t)+1.),k); f*=min(1.,.35+uForce*2.5); o=vec4(f.rgb*1.12,f.a*.6); }`, 'feu');
  const PP = compiler(COMMUN + `
  in vec3 aP; in vec4 aC; in float aR; out vec4 vC; void main(){ float d=aP.y-uOeilY; vC=aC; gl_Position=clip(ecran(aP)); gl_PointSize=max(1.,aR*2.*uBase.x/d*uVue.z); }`,
  `in vec4 vC; out vec4 o; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=dot(p,p); if(r>1.) discard; float a=pow(1.-r,1.6); o=vec4(vC.rgb*abs(vC.a)*a, vC.a>0.?vC.a*a:0.); }`, 'grains');
  /* un voile sur tout l'écran : l'Effacement qui passe, la nuit qui tombe, un éclair de son */
  const PV = compiler(`in vec2 aP; out vec2 q; void main(){ q=aP; gl_Position=vec4(aP.x*2.-1.,1.-aP.y*2.,0.,1.); }`,
    `uniform float uT; uniform vec4 uVoile; uniform float uBrume; uniform vec2 uTaille; in vec2 q; out vec4 o;` + BRUIT + `
    void main(){ float v=pow(length((q-.5)*vec2(.86,.92))*1.32,3.4)*.26; vec4 c=vec4(0.,0.,0.,v);
      if(uBrume>0.){ vec2 p=q*vec2(uTaille.x/uTaille.y,1.)*3.; float n=fbm(p+vec2(-uT*.12,uT*.03))+.4*fbm(p*2.+vec2(uT*.2,0.)); float a=clamp(uBrume*1.5-1.+n*1.1,0.,1.)*min(uBrume*1.6,1.); c=mix(c,vec4(vec3(.36,.39,.43)*a,a),a); }
      float a=uVoile.a; o=vec4(uVoile.rgb*a+c.rgb*(1.-a), a+c.a*(1.-a)); }`, 'voile');

  /* ---------- géométrie ---------- */
  const carre = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, carre);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  function vaoCarre(P) {
    const v = gl.createVertexArray();
    gl.bindVertexArray(v);
    gl.bindBuffer(gl.ARRAY_BUFFER, carre);
    const a = gl.getAttribLocation(P.p, 'aP');
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    P.v = v;
  }
  [PF, PG, PO, PX, PV].forEach(vaoCarre);

  function maille(nx, ny, D) {
    const V = new Float32Array(nx * ny * 3);
    for (let j = 0, k = 0; j < ny; j++) for (let i = 0; i < nx; i++, k += 3) { V[k] = i / (nx - 1); V[k + 1] = j / (ny - 1); V[k + 2] = D[j * nx + i]; }
    const I = new Uint16Array((nx - 1) * (ny - 1) * 6);
    for (let j = 0, k = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; I.set([a, a + 1, a + nx, a + 1, a + nx + 1, a + nx], k); k += 6; }
    const v = gl.createVertexArray(), b = gl.createBuffer(), e = gl.createBuffer();
    gl.bindVertexArray(v);
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, V, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW);
    const a = gl.getAttribLocation(PC.p, 'aP');
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 3, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    return { v, n: I.length, b, e };
  }

  const MAXG = 700, grains = new Float32Array(MAXG * 8), gB = gl.createBuffer();
  PP.v = gl.createVertexArray();
  gl.bindVertexArray(PP.v);
  gl.bindBuffer(gl.ARRAY_BUFFER, gB);
  gl.bufferData(gl.ARRAY_BUFFER, grains.byteLength, gl.DYNAMIC_DRAW);
  for (const [n, k, o] of [['aP', 3, 0], ['aC', 4, 12], ['aR', 1, 28]]) { const a = gl.getAttribLocation(PP.p, n); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, k, gl.FLOAT, false, 32, o); }
  gl.bindVertexArray(null);

  /* ---------- images ---------- */
  function texture(src, mip) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    if (src) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (mip) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); } else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return t;
  }
  const vide = texture(null);
  let octets = 0;
  async function lire(url, comme = 'blob', essais = 3) {
    for (let i = 0; ; i++) {
      try {
        const r = await fetch(url);
        if (!r.ok) throw new Error(r.status + ' ' + url);
        const v = await r[comme]();
        octets += v.size || v.byteLength || 0;
        return v;
      } catch (e) { if (i >= essais - 1) throw e; await new Promise((f) => setTimeout(f, 400 * (i + 1))); }
    }
  }
  async function image(url, mip) {
    const b = await lire(url);
    let im;
    try { im = await createImageBitmap(b, { premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none' }); } catch { im = await createImageBitmap(b); }
    const t = texture(im, mip);
    t.w = im.width; t.h = im.height;
    im.close && im.close();
    return t;
  }

  /* ---------- la vue ---------- */
  const vue = { x: 0, zoom: 1, y: 0, secousse: 0 };          // x : mètres. zoom : 1 = plan large. y : 0 = cadrage normal ; >0 on lève les yeux
  let W = 1, H = 1, dpr = 1, qualite = 1, scene = null, T = 0;
  const etat = {
    a: 'nuit', b: 'nuit', mix: 0, gris: 0, grisCiel: 0, couleurs: [], lanterne: [0, 0, 3, 0], onde: [0, 0, 0, 0], brume: .0, expo: 1, voile: [0, 0, 0, 0], effroi: 0,
    foyer: { x: 0, y: 0, f: 0 }, lum: null,
  };
  const ALPHA = .22;                                          // part du trajet qui est un vrai déplacement de l'œil : c'est elle qui donne le relief
  let V = { ex: 0, du: 0, s: 1, hy: 0 };
  function tailler() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2.5) * qualite;
    W = Math.max(2, Math.round(r.width * dpr)); H = Math.max(2, Math.round(r.height * dpr));
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  }
  function cadrer() {
    const b = scene.base, s0 = Math.max(H * .5 / (b.haut - b.horizon), W / 3000);
    const s = s0 * vue.zoom;
    const demi = W / 2 / s / b.focale * 42, lim = scene.lim || 21;
    const m = Math.max(0, lim - demi);
    const x = Math.max(-m, Math.min(m, vue.x));
    V.ex = ALPHA * x; V.du = (x - V.ex) / 42 * b.focale; V.s = s;
    const bas = H - (b.haut - b.horizon) * s;                 // l'image touche le bas de l'écran
    V.hy = Math.max(bas, bas + vue.y * H);
    if (vue.secousse > .001) { V.du += (Math.sin(T * 61) + Math.sin(T * 37)) * vue.secousse * 5; V.hy += Math.sin(T * 53) * vue.secousse * 6 * s; if (V.hy < bas) V.hy = bas; }
    V.x = x;
  }
  /* du monde à l'écran (pixels de page), et retour sur le sol */
  function versEcran(x, y, z) { const b = scene.base, d = y - b.oeil[1]; return [(W / 2 + ((x - V.ex) / d * b.focale - V.du) * V.s) / dpr, (V.hy - (z - b.oeil[2]) / d * b.focale * V.s) / dpr, b.focale / d * V.s / dpr]; }
  function versSol(px, py) {
    const b = scene.base; let z = 0, x = 0, y = 0;
    const dv = (py * dpr - V.hy) / V.s;
    if (dv < 8) return null;
    for (let i = 0; i < 4; i++) { const d = (b.oeil[2] - z) / dv * b.focale; y = d + b.oeil[1]; x = ((px * dpr - W / 2) / V.s + V.du) / b.focale * d + V.ex; z = scene.hauteur ? scene.hauteur(x, y) : 0; }
    return [x, y];
  }

  /* ---------- envoi des réglages communs ---------- */
  let P = null;
  function avec(p) {
    P = p; gl.useProgram(p.p);
    const u = p.u, b = scene.base;
    gl.uniform2f(u.uTaille, W, H); gl.uniform1f(u.uT, T);
    if (u.uVue) { gl.uniform4f(u.uVue, V.ex, V.du, V.s, V.hy); gl.uniform4f(u.uBase, b.focale, b.larg / 2, b.horizon, b.oeil[2]); gl.uniform1f(u.uOeilY, b.oeil[1]); }
    if (u.uCouleurs) {
      const c = new Float32Array(32);
      etat.couleurs.slice(0, 8).forEach((q, i) => c.set([q.x, q.y, q.r, q.f ?? 1], i * 4));
      gl.uniform4fv(u.uCouleurs, c); gl.uniform1f(u.uGris, etat.gris); gl.uniform1f(u.uTenue, p === PG ? .4 : 1); gl.uniform4fv(u.uLanterne, etat.lanterne); gl.uniform4fv(u.uOnde, etat.onde); gl.uniform1f(u.uExpo, etat.expo);
    }
    if (u.uNappe) { const B = etat.lum.brume, k = etat.brume; gl.uniform4f(u.uNappe, k, B[0] * 1.1, B[1] * 1.1, B[2] * 1.1); }
    if (p.v) gl.bindVertexArray(p.v);
    if (u.uA) gl.uniform1i(u.uA, 0); if (u.uB) gl.uniform1i(u.uB, 1); if (u.uL) gl.uniform1i(u.uL, 2);
  }
  const tex = (i, t) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t || vide); };

  /* quand on s'approche des gens, la montagne grossit moins vite qu'eux : elle est loin */
  const loin = () => Math.max(1, vue.zoom) ** -.6;
  const centreFond = () => W / 2 - (V.x * .36 / 42 * scene.base.focale - (scene.fondX || 0) * 40) * loin() * V.s / Math.max(1, vue.zoom * .8 + .2);
  /* un point du ciel ou des montagnes (degrés), posé à 200 m pour les grains */
  function duFond(lon, lat) { const b = scene.base, k = 40 * loin() * V.s, ex = centreFond() + lon * k, ey = V.hy - lat * k, d = 200; return [((ex - W / 2) / V.s + V.du) / b.focale * d + V.ex, d + b.oeil[1], b.oeil[2] - (ey - V.hy) / V.s / b.focale * d]; }
  function fond(zone, eau) {
    avec(PF);
    const u = P.u, F = scene.fonds;
    tex(0, F[etat.a] || F[etat.b]); tex(1, F[etat.b] || F[etat.a]);
    const parDeg = 40 * loin() * V.s;
    gl.uniform1f(u.uMix, etat.mix); gl.uniform1f(u.uExpo, etat.expo); gl.uniform1f(u.uGrisCiel, etat.grisCiel); gl.uniform1f(u.uEau, eau ? 1 : 0); gl.uniform1f(u.uCourant, scene.courant || 0);
    gl.uniform4f(u.uFond, centreFond(), parDeg, scene.lat[0], scene.lat[1]);
    gl.uniform4f(u.uLune, .5, .62, .9, etat.nuit); gl.uniform1f(u.uEtoiles, etat.nuit * .8); gl.uniform4f(u.uZone, ...zone);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  function couche(c, o = {}) {
    if (!c.maille) return;
    const b = scene.base;                                      // hors champ : on ne dessine pas
    const g = W / 2 + (c.cadre[0] - b.larg / 2 - V.ex * b.focale / c.proche - V.du) * V.s, d = W / 2 + (c.cadre[2] - b.larg / 2 - V.ex * b.focale / c.loin - V.du) * V.s;
    if (Math.max(g, d) < -60 * dpr || Math.min(g, d) > W + 60 * dpr) return;
    const A = c.tex[etat.a] || c.tex[etat.b], B = c.tex[etat.b] || c.tex[etat.a];
    if (!A) return;
    if (P !== PC) avec(PC);
    const u = PC.u;
    gl.bindVertexArray(c.maille.v);
    tex(0, A); tex(1, B); tex(2, c.lueur);
    gl.uniform4fv(u.uCadre, c.cadre); gl.uniform1f(u.uMix, etat.mix); gl.uniform1f(u.uFeuOn, c.lueur ? 1 : 0); gl.uniform1f(u.uFeu, c.lueur ? (o.feu ?? 1) : 0); if (c.zone) gl.uniform4fv(u.uZoneL, c.zone);
    gl.uniform1f(u.uVent, scene.calme ? 0 : c.vent || 0); gl.uniform1f(u.uAlpha, o.alpha ?? 1); gl.uniform4f(u.uBati, o.bati ?? 1, c.z0 ?? 0, c.z1 ?? 6, o.bati !== undefined && o.bati < 1 ? 1 : 0); gl.uniform1f(u.uSonge, o.songe || 0); gl.uniform1f(u.uClair, o.clair || 0); gl.uniform4fv(u.uTrou, o.trou || [0, 0, 0, 0]);
    gl.drawElements(gl.TRIANGLES, c.maille.n, gl.UNSIGNED_SHORT, 0);
  }
  function caseDe(at, f, miroir, ech) {
    const k = ech / at.ppm, [X, Y, w, h, x0, y0] = f, cw = at.cel[0] / 2, sol = at.cel[1] - at.pied;
    let g = (x0 - cw) * k, d = (x0 + w - cw) * k;
    if (miroir) [g, d] = [-d, -g];
    return { c: [g, (sol - y0 - h) * k, d, (sol - y0) * k], t: [(X + .5) / at.taille[0], (Y + .5) / at.taille[1], (X + w - .5) / at.taille[0], (Y + h - .5) / at.taille[1]] };
  }
  function personne(at, f, pied, o = {}) {
    if (!at.tex) return;
    const q = caseDe(at, f, o.miroir, o.ech || 1);
    if (P !== PG) avec(PG);
    gl.bindVertexArray(PG.v);
    const u = PG.u, L = etat.lum;
    tex(0, at.tex); tex(1, at.relief);
    gl.uniform3fv(u.uPied, pied); gl.uniform4fv(u.uCase, q.c); gl.uniform4fv(u.uTex, q.t); gl.uniform1f(u.uMiroir, o.miroir ? 1 : 0); gl.uniform1f(u.uAlpha, o.alpha ?? 1); gl.uniform1f(u.uClair, o.clair || 0); gl.uniform1f(u.uSpectre, o.spectre || 0);
    gl.uniform3fv(u.uCiel, L.ciel); gl.uniform3fv(u.uSoleil, L.soleil); gl.uniform3fv(u.uDir, L.dir); gl.uniform4f(u.uFoyer, etat.foyer.x, etat.foyer.y - .1, 0, etat.foyer.f);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  function ombre(at, f, pied, o = {}) {
    if (!at.tex) return;
    const q = caseDe(at, f, o.miroir, o.ech || 1), L = etat.lum;
    if (P !== PO) avec(PO);
    gl.bindVertexArray(PO.v);
    tex(0, at.tex);
    const u = PO.u, un = (px, py, a) => { gl.uniform2f(u.uPente, px, py); gl.uniform1f(u.uAlpha, a * (o.alpha ?? 1)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    gl.uniform3fv(u.uPied, pied); gl.uniform4fv(u.uCase, q.c); gl.uniform4fv(u.uTex, q.t); gl.uniform1f(u.uMiroir, o.miroir ? 1 : 0);
    gl.uniform1f(u.uSemelle, 1); un(0, 0, .58); gl.uniform1f(u.uSemelle, 0);
    un(.02, .10, .30);                                         // le contact avec le sol, toujours
    const h = Math.max(.22, L.dir[2]), kx = -L.dir[0] / h; let ky = -L.dir[1] / h; if (Math.abs(ky) < Math.abs(kx) * .95) ky = (ky < 0 ? -1 : 1) * Math.abs(kx) * .95; const n = Math.hypot(kx, ky), m = Math.min(n, .85) / (n || 1);
    un(kx * m, ky * m, L.ombre);
    const F = etat.foyer, dx = pied[0] - F.x, dy = pied[1] - F.y, r = Math.hypot(dx, dy);
    if (F.f > .05 && r < 8) un(dx / r * Math.min(2.2, .5 + r * .5), dy / r * Math.min(1.6, .5 + r * .5), Math.min(.6, F.f * .7) * (1 - r / 8) * etat.nuit);
  }
  let feuTex = null;                                          // un feu simulé : 108 images, 24 par seconde, en boucle
  const chargerFeu = async () => { feuTex = await image('images/feu.webp'); };
  function feu(pied, l, h, force, genre) {
    if (!genre && !feuTex) return;
    if (P !== PX) avec(PX);
    if (!genre) tex(0, feuTex);
    gl.bindVertexArray(PX.v);
    const u = PX.u; gl.uniform3fv(u.uPied, pied); gl.uniform2f(u.uDim, l, h); gl.uniform1f(u.uForce, force); gl.uniform1f(u.uGenre, genre || 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  function poussieres(L) {
    const n = Math.min(MAXG, L.length);
    if (!n) return;
    for (let i = 0; i < n; i++) { const g = L[i], a = g.a * (g.vie < g.nait ? g.vie / g.nait : 1) * Math.min(1, (g.duree - g.vie) / (g.duree * .5)); grains.set([g.x, g.y, g.z, g.c[0], g.c[1], g.c[2], g.plus ? -a : a, g.r * (1 + (g.gonfle || 0) * g.vie)], i * 8); }
    avec(PP);
    gl.bindBuffer(gl.ARRAY_BUFFER, gB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, grains, 0, n * 8);
    gl.drawArrays(gl.POINTS, 0, n);
  }
  function voile() { avec(PV); gl.uniform4fv(P.u.uVoile, etat.voile); gl.uniform1f(P.u.uBrume, etat.effroi); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }

  function commencer(s, t) {
    scene = s; T = t; P = null;
    cadrer();
    gl.viewport(0, 0, W, H); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    fond([0, 0, W, V.hy + 1]);
    if (s.lac !== undefined) fond([0, V.hy, W, Math.min(H, V.hy + 760 * V.s)], true);
  }

  return { gl, canvas, vue, etat, tailler, image, lire, maille, commencer, couche, personne, ombre, feu, chargerFeu, poussieres, voile, versEcran, versSol, duFond, get V() { return V; }, get W() { return W; }, get H() { return H; }, get dpr() { return dpr; },
    set qualite(q) { qualite = q; tailler(); }, get qualite() { return qualite; }, get octets() { return octets; }, jeter: (t) => t && t !== vide && gl.deleteTexture(t) };
})();
