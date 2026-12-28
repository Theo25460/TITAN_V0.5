/* TITAN · Le cachet du Carnet scellé (mission F21, piste 2) : six courbes de niveau calculées depuis l'empreinte du fichier. Le même carnet donne
   toujours le même cachet. Ce n'est pas une preuve : deux carnets peuvent se ressembler. Le mot dit l'état, le cachet l'accompagne, et un carnet
   jamais scellé n'a pas de cachet du tout. Seulement des nombres : rien du fichier n'entre dans le dessin. */
(function (root) {
  "use strict";
  const COTE = 120;
  /** Les six courbes, une par trait. */
  function courbes(/** @type {string} */ empreinte) {
    const h = /^[0-9a-f]{48,}$/.test(empreinte) ? empreinte : "0".repeat(48), o = (/** @type {number} */ i) => parseInt(h.slice(i * 2, i * 2 + 2), 16) / 255;
    return Array.from({ length: 6 }, (_, k) => {
      const points = Array.from({ length: 72 }, (__, i) => {
        const a = (i / 72) * Math.PI * 2;
        let r = 12 + k * 7.4;
        for (let m = 2; m < 6; m++) r += (o(m) - 0.5) * (1.5 + k * 0.62) * Math.sin(m * a + o(m + 6) * 6.28 + k * 0.22 * (o(m + 11) - 0.3));
        return `${(60 + r * Math.cos(a)).toFixed(1)} ${(60 + r * Math.sin(a)).toFixed(1)}`;
      });
      return `M${points.join("L")}Z`;
    });
  }
  const ROND = "M60,3a57,57,0,1,1,0,114a57,57,0,1,1,0,-114Z";
  /** Le dessin, prêt pour un SVG de 120 sur 120. entier : un seul morceau. casse : deux moitiés qui ne se rejoignent plus, chacune avec ses
      courbes : à gauche celles du sceau, à droite celles du contenu d'aujourd'hui. Tout tient dans le carré.
      @param {string} empreinte @param {{ casse?: boolean, contenu?: string }} [options]
      @returns {{ cote: number, morceaux: { coupe: string|null, x: number, y: number, echelle: number, traits: string[] }[] }} */
  function dessin(empreinte, { casse = false, contenu = "" } = {}) {
    const traits = [ROND, ...courbes(empreinte)];
    if (!casse) return { cote: COTE, morceaux: [{ coupe: null, x: 0, y: 0, echelle: 1, traits }] };
    return { cote: COTE, morceaux: [
      { coupe: "M0 0H66L52 40L68 74L54 120H0Z", x: 1.5, y: 2, echelle: 0.88, traits },
      { coupe: "M66 0H120V120H54L68 74L52 40Z", x: 13, y: 12, echelle: 0.88, traits: [ROND, ...courbes(contenu)] },
    ] };
  }
  const NS = "http://www.w3.org/2000/svg";
  let serie = 0;
  /** Le même dessin en nœuds SVG, sans passer par du texte interprété. */
  function noeud(/** @type {ReturnType<typeof dessin>} */ d, classe = "cachet") {
    const n = (/** @type {string} */ nom, /** @type {Record<string, any>} */ attrs, ...dedans) => { const e = document.createElementNS(NS, nom); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v)); e.append(...dedans); return e; };
    return n("svg", { class: classe, viewBox: `0 0 ${d.cote} ${d.cote}`, fill: "none", stroke: "currentColor", "stroke-width": 1.6, "aria-hidden": "true" }, ...d.morceaux.map((m) => {
      const id = `cachet-${++serie}`, traits = m.traits.map((t) => n("path", { d: t }));
      return m.coupe ? n("g", { transform: `translate(${m.x} ${m.y}) scale(${m.echelle})` }, n("clipPath", { id }, n("path", { d: m.coupe })), n("g", { "clip-path": `url(#${id})` }, ...traits)) : n("g", {}, ...traits);
    }));
  }
  const api = { dessin, noeud };
  /** @type {any} */ (root).TitanCarnetCachet = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
