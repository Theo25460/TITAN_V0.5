// Les couleurs de l'aventurier du joueur : peau, cheveux, tenue, cape. Une seule fonction pour l'image du jeu (.png) et pour l'image fixe du Profil (.webp).
// Trois masques disent où. « teintes » : la chemise (rouge), la cape (vert), son bord (bleu). « peau » : la peau (rouge), les cheveux (vert), les yeux (bleu).
// « habits » : le gilet (rouge), le pantalon (vert), les sourcils (bleu).
// La lumière, les plis et les mèches de l'image restent ; seule la couleur change. Se calcule une fois au chargement, sans rien ajouter au rendu.

// La peau et les cheveux sont gratuits pour tous. L'ordre va du plus clair au plus foncé.
export const PEAUX = { "peau-1": "#e0b698", "peau-2": "#cf9f7e", "peau-3": "#b98563", "peau-4": "#99694b", "peau-5": "#784f39", "peau-6": "#573a2e" };
export const CHEVEUX = { noir: "#241f20", brun: "#4a3226", chatain: "#74513a", roux: "#8a5236", blond: "#b0905f", gris: "#928e88" };
// Les trois coupes : le nom du maillage dans le .glb (en montrer un seul), et la partie du nom de l'image du Profil.
export const COUPES = { court: "cheveux_court", noue: "cheveux_noue", carre: "cheveux_carre" };

// Les styles. Des teintes de laine, de lin et de cuir : rien de criard. Chaque tenue est un trio, chemise, gilet et pantalon, et se reconnaît d'en haut à son accord.
export const TENUES = {
  "couleur-1": { nom: "Lin clair", tenue: "#c9bfab", gilet: "#8f6a44", pantalon: "#6d6456" },
  "couleur-2": { nom: "Miel", tenue: "#b28d50", gilet: "#4b3a2c", pantalon: "#83765f" },
  "couleur-3": { nom: "Argile", tenue: "#96664e", gilet: "#cbb896", pantalon: "#4a4a44" },
  "couleur-4": { nom: "Châtaigne", tenue: "#cdb999", gilet: "#6a4a39", pantalon: "#3f352d" },
  "couleur-5": { nom: "Mousse", tenue: "#d0c6ae", gilet: "#737a53", pantalon: "#5e4c3a" },
  "couleur-6": { nom: "Sapin", tenue: "#3d5548", gilet: "#a88a5e", pantalon: "#39403b" },
  "couleur-7": { nom: "Lac", tenue: "#bcc4bd", gilet: "#4d7880", pantalon: "#55565a" },
  "couleur-8": { nom: "Nuit d'été", tenue: "#40506f", gilet: "#2f3444", pantalon: "#8d8371" },
  "couleur-9": { nom: "Bruyère", tenue: "#7f6c89", gilet: "#5a5148", pantalon: "#a19781" },
  "couleur-10": { nom: "Prune", tenue: "#c3b3a6", gilet: "#5c4055", pantalon: "#423a40" },
  "couleur-11": { nom: "Ardoise", tenue: "#68727a", gilet: "#a7a294", pantalon: "#3c4348" },
  "couleur-12": { nom: "Charbon", tenue: "#8c8478", gilet: "#3a3937", pantalon: "#2f2f30" },
};
export const CAPES = {
  "cape-1": { nom: "Cape des bois", teinte: "#4c5839", bord: "#b3a585" }, "cape-2": { nom: "Cape du crépuscule", teinte: "#454462", bord: "#a5815a" },
  "cape-3": { nom: "Cape de la moisson", teinte: "#94713f", bord: "#4a3325" }, "cape-4": { nom: "Cape de brume", teinte: "#848d8f", bord: "#3a5058" },
};
// Les parures du renard sont dans outils.mjs (PARURE_RENARD, parer).
export const PARURES_RENARD = { "renard-1": "Le foulard bleu", "renard-2": "Le grelot", "renard-3": "L'écharpe rayée", "renard-4": "Le collier de feuilles" };

// La teinte moyenne de chaque matière dans les images, en lumière : ce que la couleur choisie remplace.
export const REF = { peau: [0.335, 0.175, 0.111], cheveux: 0.057, tenue: 0.42, cape: 0.062, gilet: 0.12, pantalon: 0.074 };
// L'image fixe du Profil est plus éclairée que celle du jeu : ses propres repères.
export const REF_PROFIL = { peau: [0.455, 0.26, 0.178], cheveux: 0.1, tenue: 0.413, cape: 0.056, gilet: 0.17, pantalon: 0.09 };
// aventurier-cheveux.png n'a pas de masque : tout y est cheveux.
export const TOUT_CHEVEUX = () => { const c = document.createElement("canvas"); c.width = c.height = 4; const x = c.getContext("2d"); x.fillStyle = "#00ff00"; x.fillRect(0, 0, 4, 4); return c; };

const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), srgb = (v) => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.min(1, v) ** (1 / 2.4) - 0.055);
const LIN = Float32Array.from({ length: 256 }, (_, i) => lin(i));
export const couleur = (h) => [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16)));
const doux = (v) => (v < 0.45 ? v : 0.45 + 0.5 * (1 - Math.exp((0.45 - v) / 0.5)));              // une couleur claire ne brûle jamais dans la lumière
const clarte = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

// px, teintes, peau, habits : quatre tableaux de même taille (rouge, vert, bleu, opacité). choix : { peau, cheveux, tenue, gilet, pantalon, cape, bord }, des couleurs « #rrggbb » ; ce qui manque ne change pas.
export function colorer(px, teintes, peau, choix, ref, habits) {
  const C = {}; for (const k in choix) if (choix[k]) C[k] = couleur(choix[k]);
  // une peau foncée renvoie la lumière sur ses arêtes : ce reflet donne le relief que la seule couleur éteint. L'iris fonce avec elle, le blanc de l'œil reste.
  const nuit = C.peau ? Math.max(0, Math.min(1, 1 - clarte(...C.peau) / 0.30)) : 0, refY = clarte(...ref.peau);
  // des sourcils clairs restent plus foncés que les cheveux, et laissent voir la peau
  if (C.cheveux) { const c = clarte(...C.cheveux), k = c > 0.05 ? 0.05 / c + 0.35 * (1 - 0.05 / c) : 1; C.sourcil = C.cheveux.map((v) => v * k); }
  const mul = C.peau && C.peau.map((v, k) => v / ref.peau[k]), t = [0, 0, 0];
  for (let i = 0; i < px.length; i += 4) {
    const r = LIN[px[i]], g = LIN[px[i + 1]], b = LIN[px[i + 2]], y = clarte(r, g, b); t[0] = r; t[1] = g; t[2] = b; let vu = false;
    const poser = (m, c, k, e = 1) => { if (!m || !c) return; vu = true; m = Math.min(1, m / 170); const h = (y / k) ** e; for (let j = 0; j < 3; j++) t[j] += (doux(c[j] * h) - t[j]) * m; };
    if (teintes) { poser(teintes[i], C.tenue, ref.tenue); poser(teintes[i + 1], C.cape, ref.cape); poser(teintes[i + 2], C.bord, ref.cape); }
    if (peau) {
      if (mul && peau[i]) { vu = true; const m = peau[i] / 255; t[0] += (doux(r * mul[0]) - t[0]) * m; t[1] += (doux(g * mul[1]) - t[1]) * m; t[2] += (doux(b * mul[2]) - t[2]) * m; }
      if (nuit && peau[i]) { const m = (peau[i] / 255) * nuit, h = Math.min(2.2, y / refY), e = 0.034 * h * h; t[0] += m * e * 1.1; t[1] += m * e * 0.92; t[2] += m * e * 0.84; }
      if (nuit && peau[i + 2] && r > 0.02) { const m = (peau[i + 2] / 255) * nuit, brun = Math.max(0, Math.min(1, ((r - b) / r - 0.30) / 0.25)), k = 1 - 0.72 * brun * m; for (let j = 0; j < 3; j++) t[j] *= k; }
      poser(peau[i + 1], C.cheveux, ref.cheveux, 0.85);
    }
    if (habits) { poser(habits[i], C.gilet, ref.gilet); poser(habits[i + 1], C.pantalon, ref.pantalon); if (habits[i + 2]) poser(Math.min(1, (habits[i + 2] / 158) ** 2) * 110, C.sourcil, ref.cheveux, 0.6); }
    if (vu) { px[i] = srgb(t[0]); px[i + 1] = srgb(t[1]); px[i + 2] = srgb(t[2]); }
  }
  return px;
}

// Dans un navigateur : des images chargées, une toile prête à servir de texture ou à être affichée.
export function habiller(image, { teintes, peau, habits }, choix, ref, toile = document.createElement("canvas")) {
  const w = (toile.width = image.width), h = (toile.height = image.height), x = toile.getContext("2d", { willReadFrequently: true }), lire = (im) => { if (!im) return null; x.clearRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h); return x.getImageData(0, 0, w, h).data; };
  const T = lire(teintes), P = lire(peau), H = lire(habits); x.clearRect(0, 0, w, h); x.drawImage(image, 0, 0); const d = x.getImageData(0, 0, w, h); colorer(d.data, T, P, choix, ref, H); x.putImageData(d, 0, 0); return toile;
}
