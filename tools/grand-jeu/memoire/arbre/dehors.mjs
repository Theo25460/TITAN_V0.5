/* L'arbre vu du dehors, pour l'essai seulement : dans le jeu, c'est l'arbre de la place, en 3D, et sa caméra. Dessiné par le code, une fois. */
const hasard = (g) => () => { g = Math.imul(g ^ (g >>> 15), 2246822519) + 0x6d2b79f5 | 0; return ((g ^ (g >>> 13)) >>> 0) / 4294967296; };
/** @returns {[number, number]} Le creux du tronc, où l'on entre. */
export function dehors(o, W, H, k, lanternes) {
  o.width = W * k; o.height = H * k; let c = o.getContext("2d"); c.scale(k, k);
  const h = hasard(77), u = Math.min(W, H * 0.62), X = W / 2, SOL = H * 0.86, CREUX = [X + u * 0.005, SOL - u * 0.36];
  const s = c.createLinearGradient(0, 0, 0, SOL); s.addColorStop(0, "#0b1420"); s.addColorStop(0.45, "#1d3243"); s.addColorStop(0.78, "#6d6a5c"); s.addColorStop(1, "#d79a4b"); c.fillStyle = s; c.fillRect(0, 0, W, H);
  c.fillStyle = "#e9eef0"; for (let i = 0; i < 70; i++) { c.globalAlpha = 0.15 + 0.5 * h(); const r = 0.4 + h() * 0.7; c.beginPath(); c.arc(h() * W, h() * h() * H * 0.55, r, 0, 7); c.fill(); } c.globalAlpha = 1;
  const colline = (y, a, t, f, p) => { c.fillStyle = t; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 6) c.lineTo(x, y - a * (Math.sin(x / u * f + p) + 0.35 * Math.sin(x / u * f * 2.7 + p * 2))); c.lineTo(W, H); c.fill(); };
  colline(SOL - u * 0.16, u * 0.05, "#5d5a50", 3, 0.4); colline(SOL - u * 0.08, u * 0.03, "#39413c", 4, 2); colline(SOL + u * 0.01, u * 0.012, "#1b2621", 3.4, 1.2);
  const g0 = c.createLinearGradient(0, SOL - u * 0.02, 0, H); g0.addColorStop(0, "rgba(27,38,33,0)"); g0.addColorStop(1, "#0c1213"); c.fillStyle = g0; c.fillRect(0, SOL - u * 0.02, W, H);
  // les branches
  const bouts = [], branche = (x, y, a, l, e, n) => {
    const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l, cx = (x + x2) / 2 + (h() - 0.5) * l * 0.3, cy = (y + y2) / 2 + (h() - 0.5) * l * 0.2;
    c.strokeStyle = n > 4 ? "#2a1e17" : n > 3 ? "#251a14" : "#211812"; c.lineCap = "round"; c.lineWidth = e; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(cx, cy, x2, y2); c.stroke();
    if (n < 4) bouts.push([x2, y2, n]);
    if (n) for (const v of n > 3 ? [-0.5, 0.08, 0.52] : [-0.45, 0.42]) branche(x2, y2, a + v + (h() - 0.5) * 0.35, l * (0.68 + h() * 0.16), e * 0.62, n - 1);
  };
  const feuilles = (liste, tons, r, combien) => { for (const [x, y] of liste) for (let i = 0; i < combien; i++) { const a = h() * 6.28, d = Math.sqrt(h()) * r, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * 0.72, haut = (y - py) / r + (X - px) / u * 0.3; c.fillStyle = tons[Math.max(0, Math.min(tons.length - 1, Math.floor((haut * 0.5 + 0.5 + (h() - 0.5) * 0.5) * tons.length)))]; c.beginPath(); c.ellipse(px, py, u * (0.008 + h() * 0.009), u * 0.0055, h() * 3.1, 0, 7); c.fill(); } };
  const tete = SOL - u * 0.6;
  for (const [a, l, dx] of [[-2.5, 0.27, -0.075], [-2.02, 0.3, -0.045], [-1.52, 0.31, 0], [-1.08, 0.3, 0.045], [-0.62, 0.27, 0.08]]) branche(X + dx * u, tete + u * 0.07, a, l * u, u * 0.1, 5);
  // le tronc, ses racines, ses fibres : posé sur les branches, et fondu dedans par le haut
  const t0 = c, calque = document.createElement("canvas"); calque.width = o.width; calque.height = o.height; c = calque.getContext("2d"); c.scale(k, k);
  const bord = (t) => { const v = 1 - t; return u * (0.112 + 0.045 * Math.pow(Math.max(0, t - 0.55) * 2.2, 2) + 0.19 * Math.pow(v, 7)); };
  const y = (t) => SOL + u * 0.03 - t * u * 0.68; c.beginPath(); for (let t = 0; t <= 1; t += 0.03) c.lineTo(X - bord(t) * (1 + 0.05 * Math.sin(t * 14)), y(t)); for (let t = 1; t >= 0; t -= 0.03) c.lineTo(X + bord(t) * (1 + 0.05 * Math.sin(t * 11 + 1)), y(t)); c.closePath();
  const tg = c.createLinearGradient(X - u * 0.2, 0, X + u * 0.2, 0); tg.addColorStop(0, "#4a3426"); tg.addColorStop(0.35, "#32241b"); tg.addColorStop(1, "#17110e"); c.fillStyle = tg; c.fill(); c.save(); c.clip();
  for (let i = 0; i < 64; i++) { const b = i / 63 * 2 - 1, clair = h() > 0.6; c.strokeStyle = clair ? "rgba(150,108,66,.34)" : "rgba(10,7,6,.55)"; c.lineWidth = u * (0.002 + h() * 0.004); c.beginPath(); for (let t = 0; t <= 1; t += 0.04) { const yy = y(t), pres = Math.exp(-Math.pow((yy - CREUX[1]) / (u * 0.15), 2)), x0 = b * bord(t); c.lineTo(X + x0 + Math.sign(b) * pres * u * 0.05 * Math.exp(-Math.abs(x0) / (u * 0.07)) + Math.sin(t * 9 + i) * u * 0.003, yy); } c.stroke(); }
  c.restore();
  const fondu = c.createLinearGradient(0, y(0.92), 0, y(0.62)); fondu.addColorStop(0, "#000"); fondu.addColorStop(1, "rgba(0,0,0,0)"); c.globalCompositeOperation = "destination-out"; c.fillStyle = fondu; c.fillRect(0, 0, W, y(0.62)); c = t0; c.drawImage(calque, 0, 0, W, H);
  feuilles(bouts.filter((b) => b[2] === 3), ["#141d18", "#1a261d", "#223124"], u * 0.15, 95); feuilles(bouts.filter((b) => b[2] === 1), ["#17221a", "#22331f", "#36472a", "#5a5d30", "#8d7638"], u * 0.075, 12);
  // le creux, et la lumière qui en sort
  const creux = (e, t) => { c.fillStyle = t; c.beginPath(); for (let a = 0; a < 6.3; a += 0.1) { const l = u * 0.06 * e * (1 + 0.04 * Math.sin(a * 3 + 1)), n = u * 0.108 * e * (1 + 0.02 * Math.cos(a * 3)); c.lineTo(CREUX[0] + Math.cos(a) * l * (1 - 0.24 * Math.pow(Math.max(0, -Math.sin(a)), 3)), CREUX[1] + Math.sin(a) * n); } c.closePath(); c.fill(); };
  creux(1.24, "#120c09"); creux(1.12, "#6b4320"); const cg = c.createRadialGradient(CREUX[0], CREUX[1] - u * 0.01, 0, CREUX[0], CREUX[1], u * 0.115); cg.addColorStop(0, "#fff1cc"); cg.addColorStop(0.35, "#ffcb66"); cg.addColorStop(0.75, "#c9801f"); cg.addColorStop(1, "#5d300b"); creux(1, cg);
  c.globalCompositeOperation = "lighter"; const lueur = (x, yy, r, a) => { const q = c.createRadialGradient(x, yy, 0, x, yy, r); q.addColorStop(0, `rgba(255,190,90,${a})`); q.addColorStop(1, "rgba(255,150,40,0)"); c.fillStyle = q; c.fillRect(x - r, yy - r, r * 2, r * 2); };
  lueur(...CREUX, u * 0.4, 0.42);
  const places = bouts.filter((b) => b[2] === 2 && b[1] > H * 0.1 && b[0] > W * 0.06 && b[0] < W * 0.94), pas = Math.max(1, Math.floor(places.length / Math.max(1, lanternes)));
  for (let i = 0; i < Math.min(lanternes, places.length); i++) { const [x, yy] = places[(i * pas) % places.length], b = yy + u * (0.05 + 0.03 * h()); lueur(x, b, u * 0.075, 0.55); c.globalCompositeOperation = "source-over"; c.fillStyle = "#ffe2a0"; c.beginPath(); c.arc(x, b, u * 0.0125, 0, 7); c.fill(); c.globalCompositeOperation = "lighter"; }
  c.globalCompositeOperation = "source-over"; return CREUX;
}
