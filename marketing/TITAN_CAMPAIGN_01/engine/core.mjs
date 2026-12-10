// The shared stage: WebGL renderer (SwiftShader in headless Chromium), bloom, motion-blur accumulation and a film grade.
// A film is a pure function of time: update(t) places every object, camera and DOM element for that instant, and may
// switch the active shot (scene + camera) to cut. renderAt(t, sub) averages `sub` instants across a 180° shutter.
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

export const W = 540, H = 960;

export function createStage({ dpr = 1 } = {}) {
  const canvas = document.getElementById("gl");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const RW = W * dpr, RH = H * dpr;
  const camera = new THREE.PerspectiveCamera(40, W / H, 0.05, 600);
  const scene = new THREE.Scene();
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(RW, RH, { type: THREE.HalfFloatType, samples: 4 }));
  composer.renderToScreen = false;
  const renderPass = new RenderPass(scene, camera); composer.addPass(renderPass);
  const bloom = new UnrealBloomPass(new THREE.Vector2(RW, RH), 0.5, 0.5, 0.9); composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // Motion blur: each sample is added with weight 1/sub (alpha 1, so the additive blend does not multiply it again).
  const accum = new THREE.WebGLRenderTarget(RW, RH, { type: THREE.HalfFloatType });
  const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsGeo = new THREE.PlaneGeometry(2, 2);
  const accMat = new THREE.ShaderMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, uniforms: { tex: { value: null }, w: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `uniform sampler2D tex; uniform float w; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(tex,vUv).rgb*w, 1.0); }` });
  const accScene = new THREE.Scene(); accScene.add(new THREE.Mesh(fsGeo, accMat));

  // Grade: lift / gamma / gain, saturation, contrast, tint, chromatic aberration, vignette, film grain, letterbox, fade.
  const look = { lift: [0, 0, 0], gamma: [1, 1, 1], gain: [1, 1, 1], sat: 1, contrast: 1, ca: 0.2, vig: 1, grain: 0.04, grainSize: 1, letterbox: 0, fade: 1, fadeColor: [0.0353, 0.047, 0.0627], flash: 0, flashColor: [1, 1, 1], blur: 0 };
  const baseLook = JSON.parse(JSON.stringify(look));
  const U = {}; for (const k of Object.keys(look)) U["u_" + k] = { value: Array.isArray(look[k]) ? new THREE.Vector3(...look[k]) : look[k] };
  const gradeMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tex: { value: accum.texture }, uT: { value: 0 }, uRes: { value: new THREE.Vector2(RW, RH) }, ...U },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `uniform sampler2D tex; uniform float uT; uniform vec2 uRes; varying vec2 vUv;
      uniform vec3 u_lift, u_gamma, u_gain, u_fadeColor, u_flashColor; uniform float u_sat, u_contrast, u_ca, u_vig, u_grain, u_grainSize, u_letterbox, u_fade, u_flash, u_blur;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
      vec3 tap(vec2 uv){ vec2 d = uv-0.5; vec2 o = d*u_ca*0.012; return vec3(texture2D(tex, uv+o).r, texture2D(tex, uv).g, texture2D(tex, uv-o).b); }
      void main(){
        vec3 c = tap(vUv);
        if (u_blur > 0.0) { vec2 px = u_blur / uRes; c = (c*4.0 + tap(vUv+vec2(px.x,0.)) + tap(vUv-vec2(px.x,0.)) + tap(vUv+vec2(0.,px.y)) + tap(vUv-vec2(0.,px.y)) + tap(vUv+px) + tap(vUv-px) + tap(vUv+vec2(px.x,-px.y)) + tap(vUv+vec2(-px.x,px.y))) / 12.0; }
        c = c*u_gain + u_lift*(1.0-c); c = pow(max(c, 0.0), 1.0/u_gamma);
        float l = dot(c, vec3(0.2126,0.7152,0.0722)); c = mix(vec3(l), c, u_sat);
        c = (c-0.5)*u_contrast+0.5;
        vec2 d = vUv-0.5; float v = smoothstep(1.05, 0.25, length(d*vec2(1.0,0.82))); c *= mix(1.0, v, 0.55*u_vig);
        vec2 gp = floor(vUv*uRes/u_grainSize); float g = h(gp + fract(uT*7.13)*vec2(91.7,37.3)) - 0.5;
        c += g*u_grain*(0.55+0.45*(1.0-clamp(l,0.0,1.0)));
        c += u_flashColor*u_flash;
        c = mix(u_fadeColor, c, u_fade);
        float lb = u_letterbox*0.5; if (vUv.y < lb || vUv.y > 1.0-lb) c = vec3(0.0);
        gl_FragColor = vec4(clamp(c,0.0,1.0),1.); }` });
  const gradeScene = new THREE.Scene(); gradeScene.add(new THREE.Mesh(fsGeo, gradeMat));

  const ui = document.getElementById("ui");
  const stage = {
    THREE, renderer, scene, camera, composer, bloom, renderPass, ui, look, W, H, dpr,
    shot: { scene, camera },
    /** Cut to another set: scene + camera rendered from now on. */
    setShot(s, c) { stage.shot = { scene: s, camera: c }; renderPass.scene = s; renderPass.camera = c; },
    film: null,
    attach(film) { stage.film = film; },
    renderAt(t, sub = 1, shutter = 0.5) {
      const f = stage.film, fps = f.fps || 30;
      renderer.setRenderTarget(accum); renderer.setClearColor(0x000000, 0); renderer.clear();
      for (let i = 0; i < sub; i++) {
        const ts = sub === 1 ? t : t + ((i + 0.5) / sub - 0.5) * shutter / fps;
        Object.assign(look, JSON.parse(JSON.stringify(baseLook)));
        f.update(Math.max(0, Math.min(f.duration - 1e-4, ts)), true);
        composer.render();
        accMat.uniforms.tex.value = composer.readBuffer.texture; accMat.uniforms.w.value = 1 / sub;
        renderer.setRenderTarget(accum); renderer.autoClear = false; renderer.render(accScene, fsCam); renderer.autoClear = true;
      }
      Object.assign(look, JSON.parse(JSON.stringify(baseLook)));
      f.update(t, false); // DOM, grade and state for the exact instant
      gradeMat.uniforms.uT.value = t;
      for (const k of Object.keys(look)) { const u = gradeMat.uniforms["u_" + k]; if (Array.isArray(look[k])) u.value.set(...look[k]); else u.value = look[k]; }
      renderer.setRenderTarget(null); renderer.render(gradeScene, fsCam);
    },
  };
  return stage;
}
