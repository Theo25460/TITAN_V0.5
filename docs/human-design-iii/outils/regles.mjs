// regles.mjs <copie construite> [profils] [pages…] : les règles de dessin et d'écriture, mesurées sur chaque écran connecté du site, à
// 390 et 1440 px, et les chiffres coupés à 320 px. Chaque faute nomme l'écran et l'élément. Réseau coupé, compte inventé. La même mesure
// sert à tests/e2e/regles-ecrans.e2e.mjs, qui porte les exceptions.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

/** La charte elle-même (design/jetons.json) : ses tailles et les noms de ses couleurs. Leur valeur se lit dans la page, dans son mode. */
const JETONS = JSON.parse(readFileSync(new URL("../../../design/jetons.json", import.meta.url), "utf8"));
export const ECHELLE = JETONS.tailles;
const COULEURS = [...Object.keys(JETONS.couleurs), ...Object.keys(JETONS.familles), ...Object.keys(JETONS.espaces).flatMap((n) => [`e-${n}`, `e-${n}-sur`, `e-${n}-doux`])];
export const REGLE = { echelle: ECHELLE, couleurs: COULEURS };

/** Jouée dans la page : rend [règle, ce qui ne va pas]. Rien n'est jugé ici sur le nom d'une classe : seulement ce qui se voit. */
export function mesurer({ echelle, couleurs }) {
  const fautes = [], dire = (regle, quoi) => { if (!fautes.some((f) => f[0] === regle && f[1] === quoi)) fautes.push([regle, quoi]); };
  const main = document.querySelector("main") || document.body, large = innerWidth >= 900;
  const vu = (e) => {
    const r = e.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1 || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || e.closest("[inert]")) return false;
    for (let q = e; q && q !== document.body; q = q.parentElement) if (q.offsetWidth <= 1 && q.offsetHeight <= 1 && !(q instanceof SVGElement) && getComputedStyle(q).overflow !== "visible") return false; // dit seulement au lecteur d'écran
    return true;
  };
  const dit = (e) => (e.innerText || e.getAttribute("aria-label") || e.textContent || "").replace(/\s+/g, " ").trim();
  const nom = (e) => {
    const t = dit(e).slice(0, 50), id = [...e.attributes].find((a) => a.name.startsWith("data-")), v = id && /^[a-z][a-z-]{1,19}$/.test(id.value) ? `=${id.value}` : "";
    return `${e.tagName.toLowerCase()}${id ? `[${id.name}${v}]` : ""}${t ? ` « ${t} »` : ""}`;
  };
  const propre = (e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  const tous = [...document.querySelectorAll("header, header *, main, main *")].filter((e) => !e.closest("nav[aria-label*='principale' i],dialog:not([open]),noscript,template") && vu(e));
  const dedans = tous.filter((e) => main.contains(e) && e !== main);

  /* Les couleurs, par leur jeton. Un bloc de nuit (le jeu) a les siennes : elles se lisent là où est l'élément. */
  const rgb = (v) => { const h = v.trim(); return /^#[\da-f]{6}$/i.test(h) ? h.match(/\w\w/g).map((x) => parseInt(x, 16)).join() : (h.match(/[\d.]+/g) || []).length >= 3 ? h.match(/[\d.]+/g).slice(0, 3).map(Number).join() : null; };
  const lus = new Map();
  const jetons = (e) => {
    const de = e.closest(".nuit,[data-theme],[data-theme-fixe]") || document.body;
    if (!lus.has(de)) { const s = getComputedStyle(de), m = Object.fromEntries(couleurs.map((n) => [n, rgb(s.getPropertyValue(`--${n}`))])); lus.set(de, { ...m, tous: new Set(Object.values(m).filter(Boolean)) }); }
    return lus.get(de);
  };
  const espaceDe = (e) => rgb(getComputedStyle(e).getPropertyValue("--espace"));
  const { cyan, citron, ambre } = jetons(main), espace = espaceDe(document.body);
  const vive = (c) => { const [a, b, d] = c.split(",").map(Number); return Math.max(a, b, d) - Math.min(a, b, d) > 48; };
  const sport = (e) => e.closest("svg,canvas") || e.querySelector(":scope > svg");
  const lireRgb = (v) => { const c = (v || "").match(/[\d.]+/g)?.map(Number); return !c || c.length < 3 || (c.length === 4 && c[3] < 0.3) ? null : c.slice(0, 3).join(); };
  for (const e of tous) {
    const s = getComputedStyle(e), dessin = e.closest("svg"), vues = [];
    if (dessin) { if (e !== dessin && e.matches("path,rect,circle,line,polyline,polygon,ellipse,text")) vues.push(["dessin", lireRgb(s.fill === "none" ? "" : s.fill)], ["trait", lireRgb(s.stroke === "none" ? "" : s.stroke)]); }
    else {
      if (propre(e)) vues.push(["texte", lireRgb(s.color)]);
      vues.push(["fond", lireRgb(s.backgroundColor)]);
      for (const c of ["Top", "Right", "Bottom", "Left"]) if (parseFloat(s[`border${c}Width`]) > 0 && s[`border${c}Style`] !== "none") vues.push(["bord", lireRgb(s[`border${c}Color`])]);
    }
    for (const [ou, c] of vues) {
      if (!c || !vive(c) || c === espaceDe(e)) continue;
      const J = jetons(e);
      const porteur = dessin && !e.closest("button,a") ? dessin.parentElement : e.closest("button,a") || e;
      const deSeance = /^(?:Noter|Enregistrer|Démarrer|Commencer|Reprendre|Refaire|Continuer|Ajouter|Nouvelle séance|Séance|Faire)/.test(dit(porteur));
      if (dessin?.matches(".asc-brand-mark, .pub-mark, .marque svg")) continue; // le logo a sa propre couleur, le jeton « marque »
      if ((c === J.signe || c === J.citron) && deSeance) continue; // la nuit, le citron est aussi l'accent
      // L'accent est un trait, jamais une surface : le tracé, l'avancement, ce qui attend. Il n'écrit rien et ne remplit pas un bouton.
      if (c === J.cyan) {
        const b = e.getBoundingClientRect();
        if (dit(e) && !dessin && !sport(e)) dire("DES-01", `accent hors d'un tracé ou d'un avancement, ${ou} : ${nom(e)}`);
        else if (ou === "fond" && Math.min(b.width, b.height) > 24) dire("DES-01", `accent en aplat de ${Math.round(b.width)} × ${Math.round(b.height)} px : ${nom(porteur)}`);
        continue;
      }
      if (c === J.signe || c === J.citron) { dire("DES-01", `citron hors d'une séance, ${ou} : ${nom(porteur)}`); continue; }
      // Une barre, un point ou une icône n'écrit rien : la couleur y dit la famille du sport. Un texte coloré, lui, promet un geste.
      if ([J.endurance, J.force, J.technique, J.jeu, J.mobilite].includes(c)) { if (dit(e) && !dessin && !sport(e)) dire("DES-01", `couleur de famille hors d'un sport, ${ou} : ${nom(e)}`); continue; }
      if (c === J.ambre) { if (!porteur.closest("[data-record],[data-dernier],[data-records],#records") && !/record|balise|rare|allum/i.test(dit(porteur.closest("section,article,li,a,button") || porteur))) dire("DES-01", `ambre hors d'un record ou d'un moment rare, ${ou} : ${nom(porteur)}`); continue; }
      if (!J.tous.has(c)) dire("DES-01", `couleur sans jeton ${c}, ${ou} : ${nom(porteur)}`);
    }
  }

  /* Un paysage derrière un formulaire, une mesure, une statistique ou un record. */
  const paysage = /\/(archipelago|aurora|forge|valley)(?:-small|-xs)?\.webp/;
  for (const e of tous) {
    // Une image différée n'a pas de currentSrc tant qu'elle n'est pas demandée : son adresse suffit, sinon la mesure dépend de la machine.
    const u = e.matches("img") ? e.currentSrc || e.src : [null, "::before", "::after"].map((x) => (getComputedStyle(e, x).backgroundImage.match(/url\("([^"]+)"/) || [])[1]).find((x) => paysage.test(x || ""));
    const r = e.getBoundingClientRect();
    if (u && r.width >= 120 && r.height >= 60 && paysage.test(u)) {
      const zone = e.closest("[data-zone],[data-carte],section,header,[id]");
      dire("DES-03", `paysage ${u.match(paysage)[1]}, ${r.top + scrollY < 120 ? "en haut" : `à ${Math.round((r.top + scrollY) / 10) * 10} px du haut`}, dans ${zone ? nom(zone).replace(/ « .*/, "") + (zone.id ? `#${zone.id}` : "") : "la page"}`);
    }
  }

  /* Les tailles de texte. */
  const tailles = new Map();
  for (const e of tous) if (propre(e) && !e.closest("svg")) { const z = Math.round(parseFloat(getComputedStyle(e).fontSize) * 10) / 10; if (!tailles.has(z)) tailles.set(z, nom(e)); }
  for (const e of tous) if (e.matches("input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]),textarea")) { const z = Math.round(parseFloat(getComputedStyle(e).fontSize) * 10) / 10; if (!tailles.has(z)) tailles.set(z, nom(e)); }
  for (const [z, e] of tailles) if (!echelle.includes(z)) dire("DES-04", `${z} px hors de l'échelle : ${e}`);
  if (tailles.size > 7) dire("DES-04", `${tailles.size} tailles : ${[...tailles.keys()].sort((a, b) => a - b).join(", ")}`);

  /* Une carte dans une carte : deux fonds ou deux cadres l'un dans l'autre, sans que ce qui est dedans se touche. */
  const carte = (e) => {
    const s = getComputedStyle(e), r = e.getBoundingClientRect(), fond = lireRgb(s.backgroundColor);
    return r.width > 140 && r.height > 60 && parseFloat(s.borderTopLeftRadius) >= 4 && (Boolean(fond) || (parseFloat(s.borderTopWidth) > 0 && parseFloat(s.borderLeftWidth) > 0));
  };
  for (const e of dedans) if (!e.matches("img,video") && !e.closest("button,a,input,textarea,canvas,svg,table,label,[role=group],[role=radiogroup],[role=tablist]") && carte(e)) {
    for (let q = e.parentElement; q && q !== main && q !== document.body; q = q.parentElement) if (carte(q)) { dire("DES-07", `${nom(q).slice(0, 60)} contient ${nom(e).slice(0, 60)}`); break; }
  }

  /* Un seul bouton plein dans le contenu. */
  const actif = (e) => e.matches("[aria-checked],[aria-pressed],[aria-current],[aria-selected],[role=radio],[role=tab]");
  const pleins = dedans.filter((e) => e.matches("button,a[href],[role=button]") && !actif(e) && e.getBoundingClientRect().height >= 32 && e.getBoundingClientRect().width >= 48 && [espace, citron, cyan, ambre].includes(lireRgb(getComputedStyle(e).backgroundColor)));
  for (const e of dedans) if (e.matches("button") && getComputedStyle(e).borderTopStyle === "outset") dire("DES-08", `bouton sans style, celui du navigateur : ${nom(e)}`);
  if (pleins.length > 1) dire("DES-08", `${pleins.length} boutons pleins : ${pleins.map((e) => dit(e).slice(0, 30)).join(" / ")}`);

  /* Deux informations au plus par ligne secondaire : un texte de 14 px au plus, sans point final. Le point médian n'existe plus. */
  for (const e of dedans) {
    if (!propre(e) || e.closest("svg,table,blockquote")) continue;
    const t = dit(e), s = getComputedStyle(e);
    if (/\s·\s/.test(t)) dire("DES-10", `point médian : ${nom(e)}`);
    if (parseFloat(s.fontSize) <= 14 && !/[.?!…]$/.test(t) && !e.matches("button,label") && (t.match(/, /g) || []).length > 1) dire("DES-10", `trois informations : « ${t.slice(0, 90)} »`);
  }

  /* La sélection a cinq formes, chacune à sa place : une vue est soulignée de la couleur de l'espace ; dans une rangée de deux ou trois, le choix
     a le fond de la page sur le « creux » du groupe ; une réponse courte est pleine ; une réponse en liste a une coche ; une rangée ouverte à
     droite a le fond « creux ». Un jour (aria-current="date") n'est pas un choix. */
  for (const e of dedans) if (e.matches("[aria-checked=true]:not([role=switch]),[aria-selected=true],[aria-pressed=true],[aria-current]:not([aria-current=false],[aria-current=date])")) {
    const { fond: FOND, creux: CREUX, "creux-2": CREUX2 } = jetons(e), espace = espaceDe(e);
    const s = getComputedStyle(e), f = lireRgb(s.backgroundColor), trait = /inset/.test(s.boxShadow) && s.boxShadow.includes(`rgb(${(espace || "").split(",").join(", ")})`);
    const socle = lireRgb(getComputedStyle(e.parentElement).backgroundColor), sousVue = trait || (parseFloat(s.borderBottomWidth) >= 2 && lireRgb(s.borderBottomColor) === espace);
    const style = !f && sousVue ? "vue" : f === FOND && (socle === CREUX || socle === CREUX2) ? "choix" : f === espace ? "réponse" : f === CREUX && e.matches("a,[role=row]") && parseFloat(s.borderLeftWidth) === 0 ? "rangée" : !f && e.querySelector(":scope > svg:last-child") && lireRgb(getComputedStyle(e.querySelector(":scope > svg:last-child")).color) === espace ? "coche" : "";
    const groupe = e.closest("[role=radiogroup],[role=group],[role=tablist],nav")?.getAttribute("aria-label");
    if (!style && !e.matches("[data-dernier]")) dire("DES-14", `${groupe ? `dans « ${groupe} », ` : ""}${nom(e)} : fond ${f || "aucun"}, trait ${trait ? "de l'espace" : "aucun"}`);
  }

  /* Un chiffre coupé, et ce qui déborde de l'écran. */
  for (const e of tous) {
    const s = getComputedStyle(e);
    if (e.scrollWidth > e.clientWidth + 1 && /hidden|clip/.test(s.overflowX) && /\d/.test(e.textContent) && !e.closest("svg,canvas") && s.display !== "inline" && !e.matches("input,textarea")) dire("NAV-22", `chiffre coupé : ${nom(e)}`);
    if (e.matches("input") && /\d/.test(e.value || e.placeholder) && e.scrollWidth > e.clientWidth + 1 && !e.matches("[type=file],[type=range]")) dire("NAV-22", `champ coupé : ${e.getAttribute("aria-label") || e.id || e.name}`);
  }
  if (document.documentElement.scrollWidth > innerWidth) dire("NAV-22", `la page déborde de ${document.documentElement.scrollWidth - innerWidth} px`);

  /* Un sous-titre qui répète son titre ; un slogan. */
  const mots = (t) => (t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/[a-z]{3,}|\d+/g) || []).filter((m) => !/^(les|des|une|ton|tes|ta|tu|est|pour|dans|avec|sur|par|que|qui|aux|son|ses|mon|mes|pas|plus|tous|toutes|cette|ces)$/.test(m)).map((m) => m.replace(/(?:es|s|e)$/, ""));
  const lignes = tous.filter((e) => propre(e) && !e.closest("svg,button,[role=tab]"));
  for (const h of tous.filter((e) => e.matches("h1,h2,h3,[role=heading]"))) {
    const i = lignes.findIndex((e) => e === h || h.contains(e)), suite = lignes.slice(i + 1).find((e) => !h.contains(e));
    if (i < 0 || !suite || !suite.matches("p") || suite.closest("a,button,li,figure,[role=row]") || /\d/.test(dit(suite))) continue;
    const a = new Set(mots(dit(h))), b = mots(dit(suite));
    // Un seul mot est une étiquette (« Classique », au-dessus d'une colonne), pas un sous-titre.
    if (b.length > 1 && b.length <= 12 && b.filter((m) => a.has(m)).length / b.length > 0.5) dire("TXT-02", `« ${dit(h).slice(0, 50)} » puis « ${dit(suite).slice(0, 70)} »`);
  }
  for (const e of lignes) {
    const t = dit(e);
    if (e.closest("[role=log],[data-message]")) continue; // un message écrit par quelqu'un
    if (/!(?:\s|$)|Fais du sport|transforme|deviennent|devient une aventure|chaque (?:effort|pas|séance) compte|compte déjà|ton histoire|dépasse[- ]toi|sans limites?\.|le sport en grand|à toi de jouer|prêt à/i.test(t)) dire("TXT-03", nom(e));
  }

  /* La place du titre (son texte, pas sa boîte), et la largeur du contenu à partir de ce bord. Une image de fond peut aller plus loin. */
  const h1 = tous.find((e) => e.matches("h1") && propre(e)) || tous.find((e) => e.matches("h1"));
  let titre = null;
  if (h1) {
    const t = document.createRange(); t.selectNodeContents(h1);
    const oreille = h1.querySelector(":scope > .hors-ecran:first-child"); if (oreille) t.setStartAfter(oreille); // « Planning, » dit devant le mois que l'on voit
    const r = t.getClientRects()[0], x = r.left + scrollX;
    // Jusqu'où va le texte : la boîte d'un bouton dépasse souvent d'une marge de toucher.
    const plage = document.createRange(); let droite = 0;
    for (const e of dedans) if (propre(e) && !e.closest("svg,canvas")) for (const n of e.childNodes) if (n.nodeType === 3 && n.textContent.trim()) { plage.selectNodeContents(n); for (const b of plage.getClientRects()) if (b.right <= innerWidth) droite = Math.max(droite, b.right); }
    titre = { texte: dit(h1).slice(0, 40), x: Math.round(x), y: Math.round(r.top + r.height / 2 + scrollY), largeur: Math.round(droite - x), retour: Boolean(h1.closest("header")?.querySelector(".coq-retour, [data-retour], [data-geste=revenir]")?.offsetParent) };
  }
  return { fautes, titre, gabarit: parseFloat(getComputedStyle(document.documentElement).getPropertyValue(document.body.dataset.gabarit === "lecture" ? "--lecture" : "--cadre")) };
}

/** NAV-20, d'un écran à l'autre : le même bord gauche (un autre, le même partout, quand le retour précède le titre au téléphone), la même
    hauteur sur ordinateur, et un texte qui tient dans 720 px (lecture) ou 1 240 px (tableau de bord). */
export function gabarits(mesures, largeur) {
  const fautes = [], ordi = largeur >= 1100, bords = new Map();
  const commun = (cle, valeur, ecran) => { if (!bords.has(cle)) bords.set(cle, new Map()); const m = bords.get(cle); m.set(valeur, [...(m.get(valeur) || []), ecran]); };
  for (const [n, { titre: t, gabarit }] of Object.entries(mesures)) {
    if (!t) { fautes.push([n, "NAV-20", "aucun titre visible"]); continue; }
    commun(!ordi && t.retour ? "le bord, après le retour" : "le bord", t.x, n);
    if (ordi) commun("la hauteur", t.y, n);
    if (ordi && t.largeur > gabarit + 1) fautes.push([n, "NAV-20", `le texte va à ${t.largeur} px de son bord, pour ${gabarit}`]);
  }
  for (const [quoi, m] of bords) {
    const [normal] = [...m].sort((a, b) => b[1].length - a[1].length)[0];
    for (const [v, ecrans] of m) if (Math.abs(v - normal) > 1) for (const n of ecrans) fautes.push([n, "NAV-20", `${quoi} du titre est à ${v} px, les autres à ${normal}`]);
  }
  return fautes;
}

/** Mesure les pages demandées ({ écran: adresse }), trois à la fois. Rend { écran: { fautes, titre, gabarit, adresse } }. */
export async function relever(o, largeur, adresses) {
  const c = await o.contexte(largeur, largeur < 600 ? 844 : 900), pages = Object.keys(adresses), file = [...pages], res = {};
  await Promise.all([0, 1, 2].map(async () => {
    while (file.length) {
      const n = file.shift(), p = await c.newPage(), rates = [];
      p.on("requestfailed", (q) => { if (q.url().startsWith(o.adresse) && /\.(?:css|js)(?:$|\?)/.test(q.url())) rates.push(q.url()); });
      try {
        await p.goto(o.adresse + adresses[n], { waitUntil: "load" });
        await p.waitForFunction((x) => window.state?.user?.id === x && window.titanCloudHistoryLoadedAt && !document.querySelector('main [aria-busy="true"]'), o.donnees.owner, { timeout: 5000 }).catch(() => {});
        // Plus rien ne change depuis 400 ms : la page a fini de se dessiner.
        await p.evaluate(() => new Promise((fini) => { let t = setTimeout(fini, 400); const o = new MutationObserver(() => { clearTimeout(t); t = setTimeout(fini, 400); }); o.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true }); setTimeout(fini, 4000); }));
        // En mouvement réduit, chaque changement de style passe par une transition de 0,01 ms : tant qu'elle attend son image, le navigateur
        // rend les mesures d'avant le changement (un titre à 20 px au lieu de 56). On attend qu'il n'en reste aucune.
        await p.evaluate(async () => { for (const fin = Date.now() + 4000; Date.now() < fin && document.getAnimations().some((a) => a instanceof CSSTransition);) await new Promise((r) => setTimeout(r, 30)); });
        res[n] = { ...(await p.evaluate(mesurer, REGLE)), adresse: new URL(p.url()).pathname, ...(rates.length ? { rates } : {}) };
      } catch (e) { res[n] = { fautes: [["erreur", String(e.message).slice(0, 160)]] }; }
      await p.close();
    }
  }));
  await c.close();
  return Object.fromEntries(pages.map((n) => [n, res[n]]));
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const [copie, profils = "regulier,coach", ...pages] = process.argv.slice(2), tout = {}, { ouvrir, PAGES } = await import("./ecrans.mjs");
  const adresses = pages.length ? Object.fromEntries(pages.map((n) => [n, PAGES[n] || n])) : PAGES;
  for (const profil of profils.split(",")) {
    const o = await ouvrir(copie, profil, { instant: "2026-12-24T12:00" });
    try { for (const l of (process.env.LARGEURS || "320,390,1440,1920").split(",").map(Number)) tout[`${profil} ${l}`] = await relever(o, l, adresses); } finally { await o.fermer(); }
  }
  for (const [ou, m] of Object.entries(tout)) for (const [n, regle, quoi] of [...Object.entries(m).flatMap(([n, x]) => x.fautes.map((f) => [n, ...f])), ...gabarits(m, Number(ou.split(" ")[1]))]) console.log(`${ou} | ${n} | ${regle} | ${quoi}`);
}
