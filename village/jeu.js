/* Village d'essai, dans le cadre isolé : il dessine l'état reçu et demande un geste. Il ne connaît aucune règle, aucun compte et aucune adresse.
   La vraie version prendra cette place et parlera de la même façon (contrat : js/core/village-messages.js). */
(function () {
  "use strict";
  const SIGNE = "titan-village", VERSION = 1, PAGE = location.origin, zone = document.getElementById("village");
  const dire = (type, corps = {}) => parent.postMessage({ titan: SIGNE, version: VERSION, type, ...corps }, PAGE);
  const PLACES = { tour: [195, 170], remparts: [195, 560], auberge: [110, 270], forge: [285, 290], ecurie: [80, 380], infirmerie: [310, 400], renard: [60, 490], marche: [200, 400], four: [130, 500], moulin: [320, 195], scene: [270, 495] };
  let n = 0, etat = null;

  const svg = (nom, attrs, texte) => { const e = document.createElementNS("http://www.w3.org/2000/svg", nom); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (texte) e.textContent = texte; return e; };
  function carte({ ecran, textes }) {
    const s = svg("svg", { viewBox: "0 0 390 700", preserveAspectRatio: "xMidYMid slice", "aria-hidden": "true" });
    s.append(svg("rect", { width: 390, height: 700, fill: "#0f1a1f" }), svg("path", { d: "M195 700C190 560 210 470 200 400S180 250 195 150", stroke: "#22333c", "stroke-width": 26, fill: "none", "stroke-linecap": "round" }));
    for (const b of ecran.batiments) {
      const [x, y] = PLACES[b.id], c = 17 + b.niveau * 4;
      s.append(svg("rect", { class: "lieu", x: x - c, y: y - c, width: 2 * c, height: 2 * c, rx: 6, "data-niveau": b.niveau, ...(b.commence && { "data-pose": "" }) }));
      if (b.niveau) s.append(svg("path", { class: "toit", d: `M${x - c} ${y}H${x + c}` }));
      s.append(svg("text", { class: "nom", x, y: y + c + 15 }, textes.noms[b.id]));
    }
    ecran.gens.forEach((_, i) => s.append(svg("circle", { class: "passant", cx: 150 + (i * 47) % 110, cy: 330 + (i * 61) % 150, r: 5 })));
    return s;
  }
  function geste({ ecran, textes }) {
    const s = document.createElement("section"), b = document.createElement("button");
    s.id = "geste";
    s.append(Object.assign(document.createElement("h2"), { textContent: textes.titre }), Object.assign(document.createElement("p"), { textContent: textes.phrase }), b);
    b.type = "button";
    b.textContent = textes.bouton;
    b.addEventListener("click", () => {
      const g = ecran.geste, quoi = { choisir: "batir", defendre: "defendre", reparer: "reparer", seance: "seance" }[g.genre];
      if (quoi) dire("ouvrir", { quoi });
      else dire("geste", { n: ++n, action: g.genre === "batir" ? { v: "batir", id: g.id } : { v: g.genre } });
    });
    return s;
  }
  function dessiner() {
    const avait = document.activeElement?.tagName === "BUTTON";
    document.documentElement.toggleAttribute("data-calme", Boolean(etat.calme));
    zone.replaceChildren(carte(etat), geste(etat));
    if (avait) zone.querySelector("button").focus();
  }
  addEventListener("message", (e) => {
    if (e.source !== parent || e.origin !== PAGE || e.data?.titan !== SIGNE || e.data.version !== VERSION) return;
    if (e.data.type === "etat") { etat = e.data; dessiner(); if (etat.nouvelles?.gain || etat.nouvelles?.arrivees?.length) dire("vu", { nouvelles: true }); }
    else if (e.data.type === "refus" && etat) { const p = zone.querySelector("#geste p"); p.setAttribute("role", "alert"); p.textContent = e.data.phrase; }
  });
  dire("pret");
})();
