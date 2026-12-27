/* TITAN · Un bilan en PDF, écrit sur l'appareil (mission N7). Même code sur le site et dans l'application (mobile/scripts/sync-web-core.mjs).
   Pur : aucun envoi, aucun écran, aucune dépendance. Le fichier ne contient que ce qu'on y écrit : ni auteur, ni compte, ni heure.
   Les deux polices sont celles que tout lecteur de PDF possède (Helvetica) ; leurs largeurs servent à couper les lignes.
     const d = TitanPdf.creer({ titre, langue }); d.titre("…"); d.paragraphe("…"); d.lignes([["Temps", "9 h"]]); d.dessin(120, (g) => …); d.octets() */
(function (root) {
  "use strict";
  const PAGE = { l: 595, h: 842 }, MARGE = 48, PIED = 40, LARGE = PAGE.l - 2 * MARGE;
  const ENCRE = "#11151C", GRIS = "#5B6472", FILET = "#D5DAE1";
  const NORMAL = "278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584 350 556 350 222 556 333 1000 556 556 333 1000 667 333 1000 350 611 350 350 222 222 333 333 350 556 1000 333 1000 500 333 944 350 500 667 278 333 556 556 556 556 260 556 333 737 370 556 584 333 737 333 400 584 333 333 333 556 537 278 333 333 365 556 834 834 834 611 667 667 667 667 667 667 1000 722 667 667 667 667 278 278 278 278 722 722 778 778 778 778 778 584 778 722 722 722 722 667 667 611 556 556 556 556 556 556 889 500 556 556 556 556 278 278 278 278 556 556 556 556 556 556 556 584 611 556 556 556 556 500 556 500".split(" ").map(Number);
  const GRAS = "278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584 350 556 350 278 556 500 1000 556 556 333 1000 667 333 1000 350 611 350 350 278 278 500 500 350 556 1000 333 1000 556 333 944 350 500 667 278 333 556 556 556 556 280 556 333 737 370 556 584 333 737 333 400 584 333 333 333 611 556 278 333 333 365 556 834 834 834 611 722 722 722 722 722 722 1000 722 667 667 667 667 278 278 278 278 722 722 778 778 778 778 778 584 778 722 722 722 722 667 667 611 556 556 556 556 556 556 889 556 556 556 556 556 278 278 278 278 611 611 611 611 611 611 611 584 611 611 611 611 611 556 611 556".split(" ").map(Number);
  /** Les signes que cette écriture range hors du latin courant, et ceux qui en remplacent un autre. */
  const SIGNES = new Map([..."€\0‚ƒ„…†‡ˆ‰Š‹Œ\0Ž\0\0‘’“”•–—˜™š›œ\0žŸ"].map((c, i) => [c, 0x80 + i]));
  SIGNES.delete("\0");
  for (const [c, k] of [["−", 0x96], ["\u202f", 0xa0], ["\u2009", 0xa0], ["\u2011", 0x2d]]) SIGNES.set(c, /** @type {number} */ (k));

  /** Le texte en octets de la police. Une lettre inconnue perd son accent ; un signe inconnu disparaît. */
  function coder(t) {
    const sortie = [];
    for (const c of String(t ?? "")) {
      const n = c.codePointAt(0);
      if (SIGNES.has(c)) sortie.push(SIGNES.get(c));
      else if ((n >= 32 && n < 127) || (n >= 160 && n < 256)) sortie.push(n);
      else { const b = c.normalize("NFD").codePointAt(0); if (b !== n && b >= 32 && b < 127) sortie.push(b); }
    }
    return sortie;
  }
  const largeur = (t, taille, gras = false) => (coder(t).reduce((n, c) => n + (gras ? GRAS : NORMAL)[c - 32], 0) * taille) / 1000;
  /** Le texte coupé en lignes d'une largeur donnée ; un mot plus long que la ligne se coupe aussi. */
  function couper(t, taille, large, gras = false) {
    const lignes = [];
    for (const morceau of String(t ?? "").split(/\r?\n/)) {
      let ligne = "";
      for (const mot of morceau.split(/[ \t]+/).filter(Boolean)) {
        const essai = ligne ? `${ligne} ${mot}` : mot;
        if (largeur(essai, taille, gras) <= large) { ligne = essai; continue; }
        if (ligne) lignes.push(ligne);
        ligne = "";
        for (const c of mot) { if (ligne && largeur(ligne + c, taille, gras) > large) { lignes.push(ligne); ligne = ""; } ligne += c; }
      }
      if (ligne) lignes.push(ligne);
    }
    return lignes;
  }

  const n3 = (v) => String(Math.round(v * 1000) / 1000);
  const teinte = (hex) => [1, 3, 5].map((i) => n3(parseInt(hex.slice(i, i + 2), 16) / 255)).join(" ");
  const chaine = (t) => `(${coder(t).map((c) => (c === 40 || c === 41 || c === 92 ? `\\${String.fromCharCode(c)}` : c < 127 ? String.fromCharCode(c) : `\\${c.toString(8).padStart(3, "0")}`)).join("")})`;
  /** Le titre du document, dans l'écriture que PDF demande pour ses propres textes. */
  const chaineLarge = (t) => `<FEFF${[...String(t)].flatMap((c) => c.split("")).map((c) => c.charCodeAt(0).toString(16).padStart(4, "0").toUpperCase()).join("")}>`;

  function creer({ titre = "", langue = "fr" } = {}) {
    const pages = [[]], images = [];
    let y = MARGE;
    const page = () => pages[pages.length - 1];
    const suivante = () => { pages.push([]); y = MARGE; };
    const place = (h) => { if (y + h > PAGE.h - MARGE - PIED) suivante(); };
    /** x et haut depuis le coin en haut à gauche de la page ; PDF compte depuis le bas. */
    const poser = (t, x, haut, { taille = 11, gras = false, couleur = ENCRE, aligne = "debut" } = {}) => {
      const l = largeur(t, taille, gras), gauche = aligne === "fin" ? x - l : aligne === "milieu" ? x - l / 2 : x;
      page().push(`${teinte(couleur)} rg BT /${gras ? "G" : "N"} ${n3(taille)} Tf ${n3(gauche)} ${n3(PAGE.h - haut)} Td ${chaine(t)} Tj ET`);
    };
    const ecrire = (t, { taille = 11, gras = false, couleur = ENCRE, avant = 0, apres = 6 } = {}) => {
      const lignes = couper(t, taille, LARGE, gras), pas = taille * 1.35;
      if (!lignes.length) return api;
      place(avant + pas); y += avant;
      for (const l of lignes) { place(pas); y += pas; poser(l, MARGE, y - taille * 0.28, { taille, gras, couleur }); }
      y += apres;
      return api;
    };
    const filet = () => { page().push(`${teinte(FILET)} RG 0.7 w ${MARGE} ${n3(PAGE.h - y)} m ${PAGE.l - MARGE} ${n3(PAGE.h - y)} l S`); };

    const api = {
      largeur: LARGE,
      /** niveau 1 : le titre du bilan ; 2 : une analyse, sous un filet ; 3 : une ligne forte. */
      titre: (t, niveau = 1) => {
        if (niveau === 2) { place(90); if (y > MARGE) { y += 10; filet(); y += 4; } } else if (niveau === 3) place(60);
        return ecrire(t, { taille: [22, 15, 12][niveau - 1] || 12, gras: true, apres: niveau === 1 ? 8 : 4 });
      },
      /** Ce qui suit reste ensemble : sans la place demandée, il passe à la page suivante. */
      ensemble: (h) => { place(Math.min(h, PAGE.h - 2 * MARGE - PIED)); return api; },
      paragraphe: (t, { discret = false } = {}) => ecrire(t, discret ? { taille: 9.5, couleur: GRIS } : {}),
      /** En haut d'un document : une image JPEG ({ octets, l, h } en points d'image), si on en donne une, et un nom à sa droite. */
      entete: (nom, image = null) => {
        const haut = 44;
        place(haut + 14);
        let x = MARGE;
        if (image?.octets?.length && image.l > 0 && image.h > 0) {
          const k = Math.min(haut / image.h, 170 / image.l), l = image.l * k, h = image.h * k, id = images.push(image);
          page().push(`q ${n3(l)} 0 0 ${n3(h)} ${n3(x)} ${n3(PAGE.h - y - haut / 2 - h / 2)} cm /I${id} Do Q`);
          x += l + 14;
        }
        const lignes = couper(nom, 13, PAGE.l - MARGE - x, true).slice(0, 2);
        lignes.forEach((l, i) => poser(l, x, y + haut / 2 + 4.5 + (i - (lignes.length - 1) / 2) * 17, { taille: 13, gras: true }));
        y += haut + 14;
        return api;
      },
      /** Un nom à gauche, sa valeur à droite. */
      lignes: (liste) => {
        for (const [nom, valeur] of liste) {
          const droite = Math.min(largeur(valeur, 10.5, true), LARGE * 0.6), noms = couper(nom, 10.5, LARGE - droite - 16), pas = 15;
          place(Math.max(1, noms.length) * pas + 4);
          poser(valeur, PAGE.l - MARGE, y + 12, { taille: 10.5, gras: true, aligne: "fin" });
          for (const l of noms) { y += pas; poser(l, MARGE, y - 3, { taille: 10.5 }); }
          y += 3; filet(); y += 1;
        }
        y += 8;
        return api;
      },
      /** Un dessin d'une hauteur donnée, jamais coupé par une page. g compte depuis son coin en haut à gauche. */
      dessin: (haut, faire) => {
        if (haut > PAGE.h - 2 * MARGE - PIED) throw new Error("Dessin trop haut pour une page");
        place(haut + 8);
        const de = y, X = (x) => n3(MARGE + x), Y = (v) => n3(PAGE.h - de - v), chemin = (points) => points.map(([x, v], i) => `${X(x)} ${Y(v)} ${i ? "l" : "m"}`).join(" ");
        faire({
          largeur: LARGE, hauteur: haut,
          rectangle: (x, v, l, h, couleur = ENCRE) => page().push(`${teinte(couleur)} rg ${X(x)} ${Y(v + h)} ${n3(l)} ${n3(h)} re f`),
          surface: (points, couleur = FILET) => page().push(`${teinte(couleur)} rg ${chemin(points)} h f`),
          trait: (points, { couleur = ENCRE, epais = 1, pointille = false } = {}) => page().push(`q ${teinte(couleur)} RG ${n3(epais)} w 1 J 1 j ${pointille ? "[3 3] 0 d " : ""}${chemin(points)} S Q`),
          // Un rond est un trait de longueur nulle au bout arrondi : tous les lecteurs le dessinent.
          point: (x, v, rayon = 2, couleur = ENCRE) => page().push([`q ${teinte(couleur)} RG`, `${n3(rayon * 2)} w 1 J`, `${X(x)} ${Y(v)} m`, `${X(x)} ${Y(v)} l S Q`].join(" ")),
          texte: (t, x, v, options = {}) => poser(t, MARGE + x, de + v, { taille: 8.5, couleur: GRIS, ...options }),
        });
        y = de + haut + 8;
        return api;
      },
      /** Le fichier entier. */
      octets: () => {
        const objets = [], ajouter = (corps) => objets.push(corps), N = pages.length;
        ajouter(`<< /Type /Catalog /Pages 2 0 R /Lang ${chaine(langue)} /ViewerPreferences << /DisplayDocTitle true >> >>`);
        ajouter(`<< /Type /Pages /Count ${N} /Kids [${pages.map((_, i) => `${6 + i * 2} 0 R`).join(" ")}] >>`);
        for (const [police] of [["Helvetica"], ["Helvetica-Bold"]]) ajouter(`<< /Type /Font /Subtype /Type1 /BaseFont /${police} /Encoding /WinAnsiEncoding >>`);
        ajouter(`<< /Title ${chaineLarge(titre)} /Producer (TITAN) >>`);
        pages.forEach((lignes, i) => {
          const numero = `${i + 1} / ${N}`, petit = (x, t) => `${teinte(GRIS)} rg BT /N 8.5 Tf ${n3(x)} ${MARGE - 12} Td ${chaine(t)} Tj ET`;
          const flux = [...lignes, petit(MARGE, "TITAN"), petit(PAGE.l - MARGE - largeur(numero, 8.5), numero)].join("\n");
          ajouter(["<< /Type /Page /Parent 2 0 R", `/MediaBox [0 0 ${PAGE.l} ${PAGE.h}]`, `/Resources << /Font << /N 3 0 R /G 4 0 R >>${images.length ? ` /XObject << ${images.map((_, k) => `/I${k + 1} ${6 + 2 * N + k} 0 R`).join(" ")} >>` : ""} >>`, `/Contents ${7 + i * 2} 0 R >>`].join(" "));
          ajouter(`<< /Length ${flux.length} >>\nstream\n${flux}\nendstream`);
        });
        // Une image reste le JPEG reçu, octet pour octet : chaque lecteur de PDF sait le lire.
        for (const { octets, l, h } of images) ajouter(`${["<< /Type /XObject /Subtype /Image", `/Width ${l} /Height ${h}`, "/ColorSpace /DeviceRGB /BitsPerComponent 8", `/Filter /DCTDecode /Length ${octets.length} >>`].join(" ")}\nstream\n${Array.from(octets, (c) => String.fromCharCode(c)).join("")}\nendstream`);
        let s = "%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n";
        const ou = objets.map((corps, i) => { const ici = s.length; s += `${i + 1} 0 obj\n${corps}\nendobj\n`; return ici; }), debut = s.length;
        s += `xref\n0 ${objets.length + 1}\n0000000000 65535 f \n${ou.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objets.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${debut}\n%%EOF\n`;
        return Uint8Array.from(s, (c) => c.charCodeAt(0));
      },
    };
    return api;
  }

  const api = { creer, coder, couper, largeur };
  /** @type {any} */ (root).TitanPdf = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
