// Le fond du puits : le sol est percé, la pierre descend dans le noir, et l'eau, tout en bas, renvoie un rond de ciel.
import * as T from "../lib/three.mjs";
import * as L from "./lumiere.mjs";
const { matiere, u } = L.morceaux;
export const PUITS = { x: 9.4, z: 3.4, r: 0.72, eau: -1.30 };
export function creuserPuits(lieu) {
  const P = PUITS, haut = lieu.sol(P.x, P.z) + 0.10, bas = P.eau - 0.1, uTouche = u(-99), uBord = u(haut + 0.72);
  const paroi = new T.Mesh(new T.CylinderGeometry(P.r, P.r * 0.94, haut - bas, 28, 1, true), matiere(`varying vec3 vL; void main(){ vec4 P = modelMatrix * vec4(position, 1.); vL = position; sortie(P.xyz); gl_Position = projectionMatrix * viewMatrix * P; }`, `uniform sampler2D uC; uniform float uBord; varying vec3 vL;
    void main(){ float h = max(uBord - vP.y, 0.), a = atan(vL.z, vL.x) / 6.28318; vec3 n = normalize(vec3(-vL.x, .25, -vL.z)), V = normalize(cameraPosition - vP); vec4 t = texture2D(uC, vec2(a * 2., vP.y * .40 + .2)); vec3 alb = teinte(t.rgb) * .8;
      float jour = exp(-h * .95), mouille = smoothstep(.9, 2.2, h); alb *= 1. - .4 * mouille; vec3 c = alb * (uCielC * 2.6 + uLuneC * .22 + uAubeC * .20) * jour + alb * lanterne(vP, n, .5) * exp(-h * 1.5) * .8;
      c += uCielC * pow(max(dot(reflect(-V, n), vec3(0., 1., 0.)), 0.), 7.) * (t.a * .8 + .1) * .22 * mouille; gl_FragColor = vec4(finir(c), 1.); }`, { uC: u(lieu.t.murC), uBord }, {}, { side: T.BackSide }));
  paroi.position.set(P.x, (haut + bas) / 2, P.z);
  const eau = new T.Mesh(new T.CircleGeometry(P.r * 0.95, 28), matiere(`void main(){ vec4 P = modelMatrix * vec4(position, 1.); sortie(P.xyz); gl_Position = projectionMatrix * viewMatrix * P; }`, `uniform float uTouche, uBord; const vec2 K = vec2(${P.x}, ${P.z});
    void main(){ vec2 p = vP.xz - K; float r = length(p), t = uTemps - uTouche; vec3 V = normalize(cameraPosition - vP); vec2 d = p / max(r, .02);
      vec2 g = .010 * vec2(sin(p.x * 9. + uTemps * 1.1), cos(p.y * 8. - uTemps * .9)) + (t > 0. && t < 9. ? d * sin(r * 30. - t * 9.) * .11 * exp(-t * .55) * smoothstep(t * .5, t * .5 - .2, r) : vec2(0.));
      vec3 n = normalize(vec3(g.x, 1., g.y)), R = reflect(-V, n); vec2 q = p + R.xz / max(R.y, .1) * (uBord - vP.y); float ciel = 1. - smoothstep(.34, .72, length(q)), et = step(.993, fract(sin(dot(floor(q * 26.), vec2(12.9, 78.2))) * 43758.5));
      float bas = .30 + .70 * smoothstep(-.7, .6, q.y * .6 + q.x * .8), ride = pow(max(dot(R, normalize(vec3(.5, 1.6, .45))), 0.), 40.);
      vec3 c = uCielC * (.010 + ciel * .72 * bas) + uAubeC * .06 * ciel + uLuneC * ride * ciel * .22 + vec3(.5, .6, .7) * et * ciel * .10; gl_FragColor = vec4(finir(c), 1.); }`, { uTouche, uBord }));
  eau.rotation.x = -Math.PI / 2; eau.position.set(P.x, P.eau, P.z); for (const o of [paroi, eau]) lieu.m.scene.add(o);
  return { toucher() { uTouche.value = L.U.uTemps.value; } };
}
// une vraie corde : trois brins torsadés
export const matiereCorde = (tour) => matiere(`varying vec3 vN; varying float vA, vS; void main(){ vec4 P = modelMatrix * vec4(position, 1.); vN = normalize(mat3(modelMatrix) * normal); 
#ifdef TOUR
  vA = uv.y; vS = uv.x * .68;
#else
  vA = atan(position.z, position.x) / 6.28318; vS = position.y * length(modelMatrix[1].xyz);
#endif
  sortie(P.xyz); gl_Position = projectionMatrix * viewMatrix * P; }`, `varying vec3 vN; varying float vA, vS;
  void main(){ float b = abs(fract(vA * 3. + vS * 26.) - .5) * 2., f = fract(sin(floor(vS * 420. + vA * 40.) * 12.9) * 4375.5); vec3 n = normalize(vN + vec3(0., (fract(vA * 3. + vS * 26.) - .5) * .8, 0.)); vec3 a = teinte(vec3(.30, .22, .13)) * (1. - .72 * b * b * b) * (.78 + .35 * f);
    float h = exp(min(vP.y - .5, 0.) * 1.3); vec3 c = a * ((uCielC * (.55 + .45 * n.y) + uLuneC * max(dot(n, uLuneD), 0.) * .6 + uAubeC * max(dot(n, uAubeD), 0.)) * h + lanterne(vP, n, .5) * h); gl_FragColor = vec4(finir(c), 1.); }`, {}, tour ? { TOUR: 1 } : {});
