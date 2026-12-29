/* Ce qui se reflète dans une bulle : dix petits paysages, dessinés par le code en gris. L'or vient de la lumière (scene.mjs).
   Des lieux et des objets, jamais une personne : c'est la personne qui joue qui était là. */
export const CASE = 256, COLONNES = 4, RANGS = 3;
export const IMAGE = { course: 0, tapis: 0, trail: 1, rando: 1, marche: 1, neige: 1, velo: 2, "velo-salle": 2, natation: 3, "eau-libre": 3, bateau: 3, rameur: 3, muscu: 4, corps: 4, cardio: 4, grimpe: 5, yoga: 6, danse: 6, village: 7, temps: 8, arrivee: 10, fete: 11 };
export const imageDe = (b) => (/^temps course (5|10) /.test(b.id) ? IMAGE.temps : /^village (arrive|ouverture)/.test(b.id) ? IMAGE.arrivee : /^village (fete|anniversaire|moment|an-|bati-(scene|auberge|marche))/.test(b.id) ? IMAGE.fete : IMAGE[b.genre] ?? 9);

const hasard = (g) => () => { g = Math.imul(g ^ (g >>> 15), 2246822519) + 0x6d2b79f5 | 0; return ((g ^ (g >>> 13)) >>> 0) / 4294967296; };
const gris = (v, a = 1) => { const n = Math.round(Math.max(0, Math.min(1, v)) * 255); return `rgba(${n},${n},${n},${a})`; };
function ciel(c, haut, bas, sx, sy, sr) {
  const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, gris(haut)); g.addColorStop(1, gris(bas)); c.fillStyle = g; c.fillRect(0, 0, 256, 256);
  if (!sr) return;
  const s = c.createRadialGradient(sx, sy, 0, sx, sy, sr * 5.5); s.addColorStop(0, gris(1)); s.addColorStop(0.17, gris(1, 0.9)); s.addColorStop(0.24, gris(0.9, 0.42)); s.addColorStop(1, gris(0.8, 0)); c.fillStyle = s; c.fillRect(0, 0, 256, 256);
}
/** Une ligne de collines. */
function collines(c, y, ampl, ton, graine, rude = 1) {
  const h = hasard(graine), p = [h() * 6, h() * 6, h() * 6];
  c.fillStyle = gris(ton); c.beginPath(); c.moveTo(0, 256);
  for (let x = 0; x <= 256; x += 4) c.lineTo(x, y - ampl * (Math.sin(x * 0.016 * rude + p[0]) * 0.6 + Math.sin(x * 0.041 * rude + p[1]) * 0.28 + Math.sin(x * 0.1 * rude + p[2]) * 0.1));
  c.lineTo(256, 256); c.fill();
}
function pics(c, y, ampl, ton, graine) {
  const h = hasard(graine); c.fillStyle = gris(ton); c.beginPath(); c.moveTo(0, 256); c.lineTo(0, y);
  for (let x = 0, haut = false; x < 256; haut = !haut) { x += 14 + h() * 24; c.lineTo(x, y - (haut ? h() * 0.3 : 0.55 + h() * 0.45) * ampl); }
  c.lineTo(256, 256); c.fill();
}
/** Une route qui s'en va : large devant, un fil au fond. */
function route(c, x0, x1, y, ton, vire = 34) {
  c.fillStyle = gris(ton); c.beginPath(); const g = [], d = [];
  for (let k = 0; k <= 30; k++) { const t = k / 30, e = t * t, yy = y + (256 - y) * e, x = x1 + (x0 - x1) * e + Math.sin(t * 5.2) * vire * t * (1.1 - t), l = 1.2 + 46 * e; g.push([x - l, yy]); d.unshift([x + l, yy]); }
  [...g, ...d].forEach(([x, yy], i) => (i ? c.lineTo(x, yy) : c.moveTo(x, yy))); c.fill();
}
const sapin = (c, x, y, h, ton) => { c.fillStyle = gris(ton); for (let k = 0; k < 4; k++) { const w = h * (0.11 + k * 0.055), yy = y - h + k * h * 0.22; c.beginPath(); c.moveTo(x, yy); c.lineTo(x - w, yy + h * 0.33); c.lineTo(x + w, yy + h * 0.33); c.fill(); } };

const DESSINS = [
  (c) => { ciel(c, 0.42, 0.86, 150, 112, 15); collines(c, 138, 16, 0.5, 3); collines(c, 158, 14, 0.33, 9); route(c, 92, 150, 150, 0.82); },
  (c) => { ciel(c, 0.4, 0.85, 82, 70, 12); pics(c, 150, 92, 0.52, 21); pics(c, 176, 62, 0.34, 5); collines(c, 196, 10, 0.2, 8); for (const [x, h] of [[34, 56], [58, 42], [206, 66], [230, 48], [182, 38]]) sapin(c, x, 214, h, 0.1); route(c, 140, 128, 194, 0.6, 20); },
  (c) => { // une grande roue devant l'horizon
    ciel(c, 0.4, 0.88, 70, 104, 13); collines(c, 150, 12, 0.46, 14); collines(c, 178, 8, 0.28, 2); const x = 158, y = 150, r = 74; c.strokeStyle = gris(0.05); c.lineWidth = 9; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.strokeStyle = gris(0.7); c.lineWidth = 2; c.beginPath(); c.arc(x, y, r - 7, 0, 7); c.stroke();
    c.lineWidth = 1.5; c.strokeStyle = gris(0.1, 0.9); for (let k = 0; k < 18; k++) { const a = k * Math.PI / 9; c.beginPath(); c.moveTo(x + Math.cos(a + 0.35) * 8, y + Math.sin(a + 0.35) * 8); c.lineTo(x + Math.cos(a) * (r - 6), y + Math.sin(a) * (r - 6)); c.stroke(); } c.fillStyle = gris(0.04); c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill(); c.lineWidth = 9; c.strokeStyle = gris(0.05); c.beginPath(); c.moveTo(x, y); c.lineTo(x + 40, y - 120); c.stroke(); },
  (c) => { ciel(c, 0.45, 0.9, 128, 104, 17); collines(c, 118, 8, 0.52, 30); c.fillStyle = gris(0.3); c.fillRect(0, 120, 256, 136); const h = hasard(4); for (let k = 0; k < 130; k++) { const t = h(), y = 122 + t * t * 134, pres = 1 - Math.min(1, Math.abs(h() - 0.5) * 1.7), l = (8 + 40 * t) * (0.4 + h()), x = 128 + (h() - 0.5) * (50 + 250 * t); c.fillStyle = gris(0.55 + 0.45 * pres * (Math.abs(x - 128) < 34 + 30 * t ? 1 : 0.25), 0.35 + 0.45 * h()); c.fillRect(x - l / 2, y, l, 1 + 2.6 * t); } },
  (c) => { // une barre posée au sol, une fenêtre derrière
    ciel(c, 0.2, 0.34, 0, 0, 0); c.save(); c.shadowColor = gris(1); c.shadowBlur = 30; c.fillStyle = gris(0.92); for (const x of [58, 112, 166]) c.fillRect(x, 34, 40, 74); c.restore(); c.fillStyle = gris(0.4); c.fillRect(0, 186, 256, 70); c.fillStyle = gris(0.75, 0.5); c.beginPath(); c.moveTo(58, 186); c.lineTo(206, 186); c.lineTo(236, 256); c.lineTo(28, 256); c.fill();
    c.fillStyle = gris(0.62); c.fillRect(14, 152, 228, 5); c.fillStyle = gris(0.04); for (const [x, r, l] of [[40, 46, 14], [57, 36, 10], [204, 46, 14], [191, 36, 10]]) { c.beginPath(); c.roundRect(x - 2, 154 - r, l, r * 2, 5); c.fill(); } },
  (c) => { ciel(c, 0.6, 0.9, 214, 44, 13); c.fillStyle = gris(0.36); c.beginPath(); c.moveTo(0, 0); c.lineTo(150, 0); c.lineTo(126, 70); c.lineTo(172, 132); c.lineTo(142, 256); c.lineTo(0, 256); c.fill(); c.fillStyle = gris(0.22); c.beginPath(); c.moveTo(126, 70); c.lineTo(172, 132); c.lineTo(142, 256); c.lineTo(104, 256); c.lineTo(112, 140); c.fill(); const h = hasard(12); for (let k = 0; k < 15; k++) { const x = 18 + h() * 104, y = 18 + k * 16; c.fillStyle = gris(k % 3 ? 0.95 : 0.07); c.beginPath(); c.ellipse(x, y, 7 + h() * 6, 5 + h() * 4, h() * 3, 0, 7); c.fill(); } },
  (c) => { ciel(c, 0.46, 0.92, 128, 128, 26); c.fillStyle = gris(0.34); c.fillRect(0, 170, 256, 86); c.strokeStyle = gris(0.95, 0.5); c.lineWidth = 2; for (let k = 0; k < 6; k++) { c.beginPath(); c.ellipse(128, 196, 22 + k * 24, 5 + k * 6, 0, 0, 7); c.stroke(); } c.strokeStyle = gris(0.08); c.lineWidth = 3; for (const [x, h, p] of [[34, 110, 12], [44, 80, 8], [222, 124, -14], [210, 84, -6], [232, 70, -8]]) { c.beginPath(); c.moveTo(x, 256); c.quadraticCurveTo(x, 256 - h, x + p, 236 - h); c.stroke(); } },
  (c) => { // des toits, des fenêtres allumées
    ciel(c, 0.3, 0.74, 196, 62, 11); collines(c, 150, 22, 0.44, 6); collines(c, 186, 8, 0.26, 17); const maison = (x, y, l, h, t) => { c.fillStyle = gris(t); c.fillRect(x, y, l, h); c.fillStyle = gris(t * 0.5); c.beginPath(); c.moveTo(x - 9, y + 3); c.lineTo(x + l / 2, y - l * 0.62); c.lineTo(x + l + 9, y + 3); c.fill(); c.fillStyle = gris(1); c.fillRect(x + l * 0.2, y + 12, l * 0.18, 13); c.fillRect(x + l * 0.6, y + 12, l * 0.18, 13); };
    maison(152, 156, 46, 44, 0.24); maison(34, 164, 40, 40, 0.24); maison(82, 170, 62, 60, 0.17); c.strokeStyle = gris(0.9, 0.3); c.lineWidth = 7; c.lineCap = "round"; c.beginPath(); c.moveTo(130, 134); c.bezierCurveTo(140, 108, 112, 96, 128, 62); c.stroke(); c.fillStyle = gris(0.12); c.fillRect(0, 226, 256, 30); },
  (c) => { // les couloirs d'une piste, vers la lumière
    ciel(c, 0.4, 0.92, 176, 96, 18); collines(c, 118, 8, 0.45, 40); c.fillStyle = gris(0.34); c.beginPath(); c.moveTo(0, 122); c.lineTo(256, 122); c.lineTo(256, 256); c.lineTo(0, 256); c.fill(); c.strokeStyle = gris(0.98, 0.9); for (let k = -1; k < 8; k++) { c.lineWidth = 2.4; c.beginPath(); c.moveTo(-70 + k * 58, 262); c.quadraticCurveTo(96 + k * 20, 168, 168 + k * 3.4, 122); c.stroke(); } },
  (c) => { // un cairn sous le ciel : un compte rond, un sport sans image
    ciel(c, 0.36, 0.88, 128, 92, 24); collines(c, 190, 12, 0.36, 11); const y = [214, 188, 166, 147, 132], l = [46, 37, 28, 20, 12]; y.forEach((yy, i) => { c.fillStyle = gris(0.06 + i * 0.012); c.beginPath(); c.ellipse(128 + (i % 2 ? 4 : -3), yy, l[i], 13 - i * 1.5, i % 2 ? 0.06 : -0.05, 0, 7); c.fill(); c.strokeStyle = gris(0.85, 0.5); c.lineWidth = 1.5; c.beginPath(); c.ellipse(128 + (i % 2 ? 4 : -3), yy, l[i], 13 - i * 1.5, 0, 3.5, 5.9); c.stroke(); }); },
  (c) => { // une lanterne qui arrive par le chemin
    ciel(c, 0.26, 0.6, 0, 0, 0); collines(c, 140, 18, 0.4, 19); collines(c, 168, 12, 0.24, 23); route(c, 110, 168, 160, 0.62, 30); const g = c.createRadialGradient(150, 150, 0, 150, 150, 96); g.addColorStop(0, gris(1)); g.addColorStop(0.14, gris(1, 0.85)); g.addColorStop(1, gris(0.9, 0)); c.fillStyle = g; c.fillRect(0, 0, 256, 256);
    c.strokeStyle = gris(0.04); c.lineWidth = 5; c.lineCap = "round"; c.beginPath(); c.moveTo(178, 226); c.lineTo(178, 112); c.quadraticCurveTo(176, 100, 152, 104); c.stroke(); c.lineWidth = 3; c.beginPath(); c.moveTo(150, 104); c.lineTo(150, 122); c.stroke(); c.fillStyle = gris(0.05); c.beginPath(); c.moveTo(132, 134); c.lineTo(150, 118); c.lineTo(168, 134); c.fill(); c.fillRect(134, 172, 32, 7); for (const x of [134, 163]) c.fillRect(x, 134, 3, 40); c.fillStyle = gris(1); c.beginPath(); c.ellipse(150, 156, 7, 12, 0, 0, 7); c.fill(); },
  (c) => { // une guirlande au-dessus des tables
    ciel(c, 0.24, 0.66, 0, 0, 0); collines(c, 176, 14, 0.3, 27); const fil = (x0, y0, x1, y1, creux, n) => { c.strokeStyle = gris(0.06); c.lineWidth = 2.5; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + creux * 2, x1, y1); c.stroke(); for (let k = 1; k < n; k++) { const t = k / n, x = x0 + (x1 - x0) * t, y = (1 - t) * (1 - t) * y0 + 2 * t * (1 - t) * ((y0 + y1) / 2 + creux * 2) + t * t * y1 + 9, g = c.createRadialGradient(x, y, 0, x, y, 26); g.addColorStop(0, gris(1)); g.addColorStop(0.26, gris(1, 0.9)); g.addColorStop(1, gris(1, 0)); c.fillStyle = g; c.fillRect(x - 26, y - 26, 52, 52); } };
    fil(-10, 62, 266, 40, 34, 7); fil(-10, 104, 266, 112, 26, 9); c.fillStyle = gris(0.08); c.fillRect(38, 190, 180, 8); for (const x of [56, 194]) c.fillRect(x, 196, 7, 44); c.fillStyle = gris(0.92); for (const x of [84, 128, 170]) { c.beginPath(); c.ellipse(x, 187, 11, 4, 0, 0, 7); c.fill(); } },
];
export function atlas() {
  const o = document.createElement("canvas"); o.width = CASE * COLONNES; o.height = CASE * RANGS; const c = o.getContext("2d");
  DESSINS.forEach((d, i) => { c.save(); c.translate((i % COLONNES) * CASE, Math.floor(i / COLONNES) * CASE); c.beginPath(); c.rect(0, 0, CASE, CASE); c.clip(); d(c); c.restore(); });
  return o;
}
/** Le fil du bois : fin en travers, long dans le sens de la fibre. Se répète sans couture. Rouge : la fibre ; vert : de grandes taches ; bleu : du grain. */
export function bois(n = 256) {
  const reseau = (px, py, graine) => { const h = hasard(graine), v = Array.from({ length: px * py }, h), l = (a) => a * a * (3 - 2 * a); return (x, y) => { const u = x / n * px, w = y / n * py, i = Math.floor(u), j = Math.floor(w), a = l(u - i), b = l(w - j), g = (p, q) => v[(p % px) + (q % py) * px]; return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b; }; };
  const f = [reseau(16, 2, 5), reseau(37, 3, 6), reseau(83, 5, 7), reseau(128, 9, 8)], t = [reseau(4, 3, 9), reseau(9, 7, 10)], d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = (x + y * n) * 4; d[k] = 255 * (f[0](x, y) * 0.34 + f[1](x, y) * 0.3 + f[2](x, y) * 0.22 + f[3](x, y) * 0.14); d[k + 1] = 255 * (t[0](x, y) * 0.65 + t[1](x, y) * 0.35); d[k + 2] = 255 * f[2](x, y); d[k + 3] = 255; }
  return { n, d };
}
