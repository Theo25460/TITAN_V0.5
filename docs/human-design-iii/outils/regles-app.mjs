// regles-app.mjs <export du banc d'aperçu> [écrans…] : les règles de dessin et d'écriture, mesurées sur les écrans de l'application, à 390 px
// (LARGEURS=320,390). L'aperçu dessine les vrais écrans dans un navigateur : c'est mesuré sur l'aperçu, pas sur un téléphone. L'export :
// cd mobile && TITAN_PREVIEW=1 npx expo export --platform web --output-dir <dossier>. Un écran s'écrit « Goals » ou « Plan&state=empty » ;
// « Progress?tab=stats|progres-autres » touche d'abord ce repère, pour mesurer une feuille. Données inventées, réseau coupé. TOUT=1 montre
// aussi ce que les exceptions couvrent ; TABLEAU=1 écrit le tableau du journal ; EPREUVE=1 pose une faute par règle et vérifie qu'elle est vue, puis qu'elle part. Les exceptions sont en bas, écran par écran.
import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, resolve } from "node:path";
import { chromium } from "playwright";
import { HORS_LIGNE } from "../../../tools/lib/hors-ligne.mjs";
import { ECHELLE } from "./regles.mjs";

const RACINE = new URL("../../../", import.meta.url).pathname, SEANCE = "p0000000-0000-4000-8000-0000000000";
export const ECRANS = {
  Accueil: "QG", "Accueil, premier jour": "QG&state=empty", "Accueil, les pas": "QG&state=steps",
  Séances: "Progress?tab=sessions", Statistiques: "Progress?tab=stats", "Autres mesures": "Progress?tab=stats|progres-autres", Records: "Progress?tab=records", "Progrès, premier jour": "Progress&state=empty",
  "Page d'une mesure": "Measure?id=temps", "Page d'un record": "RecordPage?id=running:distance", Comparer: "Compare", Discipline: "Discipline", Laboratoire: "Laboratoire?sport=running&plus=1", "Laboratoire, une analyse": "Laboratoire?sport=running&analyse=coeur&plus=1", "Laboratoire, composer": "Laboratoire?analyse=composer&plus=1", "Laboratoire, sans TITAN+": "Laboratoire?sport=running&analyse=pente", "Grands moments": "Moments", Rétro: "Retro?year=2026", "Mes pas": "Steps&state=steps",
  "Nouvelle séance": "NewSession", "Tous les sports": "AllSports", "Saisie, course": "SessionForm?sport=running", "Saisie, musculation": "SessionForm?sport=muscu_gym", "Saisie, escalade": "SessionForm?sport=bouldering", "En direct": "LiveSession?sport=muscu_gym", "GPS": "GpsRecord?sport=running",
  "Résultat, record": "SessionResult?eventId=record", "Résultat, niveau": "SessionResult?eventId=levelup", "Une course": `SessionDetail?id=${SEANCE}01`, "Une musculation": "SessionDetail?sport=muscu_gym", "Une escalade": "SessionDetail?sport=bouldering", "Modifier une séance": `SessionEdit?id=${SEANCE}01`, "Partager une séance": "ShareStory?case=gps", "En attente d'envoi": "Pending",
  Planning: "Plan", "Planning, vide": "Plan&state=empty", Objectifs: "Goals", Programmes: "Programmes", "Nouveau programme": "ProgrammeNouveau", "Un programme": "Programme", Comparaison: "Comparaison",
  Aventure: "Adventure", "Aventure, premier jour": "Adventure&state=empty", "Monde, Aube": "World?id=aube", "Monde, Marées": "World?id=marees", "Monde, Forge": "World?id=forge", Carnet: "Carnet", Sentiers: "Sentiers", Rencontres: "Rencontres", Camp: "Camp",
  Communauté: "Community", "Communauté, vide": "Community&state=empty", Amis: "Friends", Équipe: "Team", Club: "Club", Cordée: "Cordee", Notifications: "Inbox", "Mon coach": "MyCoach", "Espace coach": "Coach", "Messages du coach": "CoachTalk?suivi=helene",
  Profil: "Profile", "Carte publique": "PublicCard", Personnaliser: "Atelier", "TITAN+": "TitanPlus", Lettres: "Capsules",
  Réglages: "Settings", Compte: "Account", "Mot de passe": "Password", "Mes données": "DataExport", Langue: "Language", "Objectif de la semaine": "WeekGoal", Confidentialité: "Privacy", "Mes notifications": "Notifications", "Mes sports": "Sports", Aide: "Help", "Sources connectées": "Sources&state=steps", "Santé Connect": "HealthConnect", Garmin: "Garmin", "Donner mon avis": "Feedback", Mentions: "Legal", "À propos": "About", "Supprimer mon compte": "DeleteAccount", "Importer mon historique": "HistoryImport", "Garder mes séances": "SaveAccount",
  Parcours: "Routes", "Planifier un itinéraire": "RoutePlanner", "Mes points": "Places",
  Bienvenue: "Welcome", Connexion: "Login", Inscription: "Signup", "Mot de passe oublié": "Forgot", "Premiers pas": "Onboarding&state=new",
};

/** Jouée dans la page : rend [règle, ce qui ne va pas]. Le DOM vient de react-native-web : des boîtes, des rôles et des repères de test. */
export function mesurer({ echelle, accent }) {
  const fautes = [], dire = (regle, quoi) => { if (!fautes.some((f) => f[0] === regle && f[1] === quoi)) fautes.push([regle, quoi]); };
  const feuille = [...document.querySelectorAll('[role=dialog],[aria-modal=true]')].filter((e) => e.getBoundingClientRect().height > 60).at(-1), racine = feuille || document.getElementById("root");
  const BARRE = "[role=tab][data-testid^=tab-],[data-testid=accessible-tab-bar]";
  const vu = (e) => {
    const r = e.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1 || r.right <= 0 || r.left >= innerWidth || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || e.closest(BARRE)) return false;
    // Un écran resté dessous est caché au lecteur d'écran, titre compris ; une icône cachée, elle, n'a pas de titre.
    for (let q = e.closest("[aria-hidden=true],[inert]"); q; q = q.parentElement?.closest("[aria-hidden=true],[inert]")) if (q.querySelector("[role=heading],[role=button]")) return false;
    return true;
  };
  const dit = (e) => (e.innerText || e.getAttribute("aria-label") || e.textContent || "").replace(/[\s\u2060]+/g, " ").trim();
  const nom = (e) => { const id = e.closest("[data-testid]")?.dataset.testid, t = dit(e).slice(0, 60); return `${id ? `[${id}]` : ""}${t ? ` « ${t} »` : ""}`.trim() || e.tagName.toLowerCase(); };
  const propre = (e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  const tous = [...racine.querySelectorAll("*")].filter((e) => !e.closest("style,script") && vu(e)), taille = (e) => Math.round(parseFloat(getComputedStyle(e).fontSize) * 10) / 10;
  // Une image à partager, montrée en réduction ou en entier : un dessin, avec ses couleurs et ses tailles. Son texte, lui, suit DES-10.
  const image = (e) => Boolean(e.closest("[data-testid^=retro-card-],[data-testid=story-preview]"));
  const TOUCHE = "[role=button],button,a,[role=radio],[role=checkbox],[role=switch],[role=tab],[role=link]";

  /* Ce qui est choisi. react-native-web n'écrit pas « accessibilityState » dans la page : on le lit sur le composant qui a rendu la boîte. */
  const etat = (e) => {
    let f = e[Object.keys(e).find((k) => k.startsWith("__reactFiber$"))];
    for (; f; f = f.return) { const s = f.memoizedProps?.accessibilityState; if (s && ("selected" in s || "checked" in s)) return s; if (typeof f.return?.type === "string") return null; }
    return null;
  };

  /* Les couleurs, par leur jeton. */
  const rgb = (h) => h.match(/\w\w/g).map((x) => parseInt(x, 16)).join();
  const ESPACES = { accueil: "#3DD9E8", seance: "#D7F25A", progres: "#9CC3FF", aventure: "#7FE0B0", communaute: "#FF9B7A", profil: "#E9EDE8" };
  const espace = rgb(accent), citron = rgb("#D7F25A"), cyan = rgb("#3DD9E8"), ambre = rgb("#F4BB54"), familles = ["#7C93FF", "#B693FF", "#57D39B", "#8EA2B3"].map(rgb), etats = ["#57D39B", "#F0A24A", "#F2665F"].map(rgb);
  const vive = (c) => { const [a, b, d] = c.split(",").map(Number); return Math.max(a, b, d) - Math.min(a, b, d) > 48; };
  const lireRgb = (v) => { const c = (v || "").match(/[\d.]+/g)?.map(Number); return !c || c.length < 3 || (c.length === 4 && c[3] < 0.3) ? null : c.slice(0, 3).join(); };
  for (const e of tous) {
    if (image(e)) continue;
    const s = getComputedStyle(e), dessin = e.closest("svg"), vues = [];
    if (dessin) { if (e !== dessin && e.matches("path,rect,circle,line,polyline,polygon,ellipse,text")) vues.push(["dessin", lireRgb(s.fill === "none" ? "" : s.fill)], ["trait", lireRgb(s.stroke === "none" ? "" : s.stroke)]); }
    else {
      if (propre(e)) vues.push(["texte", lireRgb(s.color)]);
      vues.push(["fond", lireRgb(s.backgroundColor)]);
      for (const c of ["Top", "Right", "Bottom", "Left"]) if (parseFloat(s[`border${c}Width`]) > 0 && s[`border${c}Style`] !== "none") vues.push(["bord", lireRgb(s[`border${c}Color`])]);
    }
    for (const [ou, c] of vues) {
      if (!c || !vive(c) || c === espace) continue;
      const porteur = e.closest(TOUCHE) || (dessin ? dessin.parentElement : e);
      if (c === citron) { if (!/^(?:Noter|Enregistrer|Démarrer|Commencer|Reprendre|Refaire|Continuer|Ajouter|Nouvelle séance|Séance|Faire|\+)/.test(dit(porteur))) dire("DES-01", `citron hors d'une séance, ${ou} : ${nom(porteur)}`); continue; }
      if (c === cyan || familles.includes(c) || etats.includes(c)) { if (dit(e) && !dessin && !e.querySelector("svg") && !etats.slice(1).includes(c)) dire("DES-01", `${c === cyan ? "cyan" : "couleur de famille"} hors d'un sport ou d'un avancement, ${ou} : ${nom(e)}`); continue; }
      if (c === ambre) { if (!/record|balise|beacon|rare|allum|médaille/i.test(`${e.closest("[data-testid]")?.dataset.testid} ${porteur.closest("[aria-label]")?.getAttribute("aria-label")} ${dit(porteur.closest("[role=button]") || porteur)}`)) dire("DES-01", `ambre hors d'un record ou d'un moment rare, ${ou} : ${nom(porteur)}`); continue; }
      const autre = Object.entries(ESPACES).find(([, v]) => rgb(v) === c);
      dire("DES-01", `${autre ? `couleur de l'espace ${autre[0]}` : `couleur sans jeton ${c}`}, ${ou} : ${nom(porteur)}`);
    }
  }

  /* Un tableau du monde ailleurs qu'à ses trois places. */
  const paysage = /\/(archipelago|aurora|forge|valley)(?:-[a-z]+)?\.(?:[\da-f]+\.)?webp/;
  for (const e of tous) {
    const u = e.matches("img") ? e.currentSrc || e.src : (getComputedStyle(e).backgroundImage.match(/url\("([^"]+)"/) || [])[1], r = e.getBoundingClientRect();
    if (u && r.width >= 120 && r.height >= 60 && paysage.test(u)) dire("DES-03", `paysage ${u.match(paysage)[1]}, ${Math.round(r.width)} sur ${Math.round(r.height)}, ${r.top < 120 ? "en haut" : `à ${Math.round(r.top / 10) * 10} px du haut`}, dans [${e.closest("[data-testid]")?.dataset.testid || "la page"}]`);
  }

  /* Les tailles de texte. */
  const tailles = new Map();
  for (const e of tous) if (!image(e)) if ((propre(e) && !e.closest("svg")) || e.matches("input,textarea")) { const z = taille(e); if (!tailles.has(z)) tailles.set(z, nom(e)); }
  for (const [z, e] of tailles) if (!echelle.includes(z)) dire("DES-04", `${z} px hors de l'échelle : ${e}`);
  if (tailles.size > 7) dire("DES-04", `${tailles.size} tailles : ${[...tailles.keys()].sort((a, b) => a - b).join(", ")}`);

  /* Une carte dans une carte. */
  const carte = (e) => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return r.width > 140 && r.height > 60 && parseFloat(s.borderTopLeftRadius) >= 4 && (Boolean(lireRgb(s.backgroundColor)) || (parseFloat(s.borderTopWidth) > 0 && parseFloat(s.borderLeftWidth) > 0)); };
  for (const e of tous) if (!e.matches("img,input,textarea") && !e.closest(`${TOUCHE},svg,canvas,[role=radiogroup],[role=tablist]`) && carte(e)) for (let q = e.parentElement; q && q !== racine; q = q.parentElement) if (carte(q)) { dire("DES-07", `${nom(q).slice(0, 60)} contient ${nom(e).slice(0, 60)}`); break; }

  /* Un seul bouton plein. */
  const actif = (e) => Boolean(etat(e)) || e.matches("[aria-checked],[aria-pressed],[aria-selected],[role=radio],[role=tab],[role=switch],[role=checkbox]");
  const fondDe = (e) => { const r = e.getBoundingClientRect(); return [e, ...e.querySelectorAll("*")].filter((x) => { const b = x.getBoundingClientRect(); return !x.closest("svg") && b.width * b.height > 0.8 * r.width * r.height; }).map((x) => lireRgb(getComputedStyle(x).backgroundColor)).find(Boolean); };
  const pleins = tous.filter((e) => e.matches("[role=button],button,a,[role=link]") && !actif(e) && e.getBoundingClientRect().height >= 32 && e.getBoundingClientRect().width >= 48 && [espace, citron, cyan, ambre].includes(fondDe(e)));
  if (pleins.length > 1) dire("DES-08", `${pleins.length} boutons pleins : ${pleins.map((e) => dit(e).slice(0, 30)).join(" / ")}`);

  /* Une étiquette juste au-dessus d'un titre. */
  const lignes = tous.filter((e) => propre(e) && !e.closest("svg"));
  for (const h of tous.filter((e) => e.matches("[role=heading]"))) {
    const b = h.getBoundingClientRect(), au = lignes.find((e) => { const r = e.getBoundingClientRect(); return !h.contains(e) && !e.contains(h) && taille(e) <= 14 && !e.closest(TOUCHE) && Math.abs(r.left - b.left) < 6 && b.top - r.bottom >= -4 && b.top - r.bottom < 10; });
    if (au) dire("DES-09", `« ${dit(au).slice(0, 40)} » au-dessus de « ${dit(h).slice(0, 40)} »`);
  }

  /* Deux informations au plus par ligne secondaire, et plus de point médian. */
  for (const e of lignes) {
    const t = dit(e);
    if (/\s·\s/.test(t)) dire("DES-10", `point médian : ${nom(e)}`);
    if (taille(e) <= 14 && !/[.?!…;]$/.test(t) && !e.closest("[role=tab]") && (t.match(/, /g) || []).length > 1) dire("DES-10", `trois informations : « ${t.slice(0, 90)} »`);
  }

  /* Un seul style de sélection. Une vue : fond « creux-2 » et trait de la couleur de l'espace. Une étiquette ou une
     réponse courte : teintée, avec un bord de la couleur de l'espace, ou pleine. Une réponse en liste : une coche. */
  const CREUX2 = "35,45,57";
  let choisis = 0;
  for (const e of tous) if (!e.matches("[role=switch]") && (etat(e)?.selected === true || etat(e)?.checked === true || e.matches("[aria-checked=true],[aria-selected=true],[aria-pressed=true]"))) {
    choisis += 1;
    const f = fondDe(e), dedans = [e, ...e.querySelectorAll("*")], trait = dedans.some((x) => { const s = getComputedStyle(x), r = x.getBoundingClientRect(); return (parseFloat(s.borderBottomWidth) >= 2 && lireRgb(s.borderBottomColor) === espace) || (r.height <= 3 && r.width > 12 && lireRgb(s.backgroundColor) === espace); });
    const coche = dedans.some((x) => x.matches("svg") && lireRgb(getComputedStyle(x.querySelector("path") || x).stroke) === espace) || dedans.some((x) => !x.closest("svg") && x !== e && x.getBoundingClientRect().width <= 28 && lireRgb(getComputedStyle(x).backgroundColor) === espace);
    const etiquette = dedans.some((x) => { const s = getComputedStyle(x); return ["Top", "Right", "Bottom", "Left"].every((c) => parseFloat(s[`border${c}Width`]) > 0 && lireRgb(s[`border${c}Color`]) === espace); });
    const style = f === CREUX2 && trait ? "vue" : f === espace ? "réponse" : coche ? "coche" : etiquette ? "étiquette" : "";
    if (!style) dire("DES-14", `${nom(e)}, ${e.getAttribute("role")} : fond ${f || "aucun"}, trait ${trait ? "de l'espace" : "aucun"}`);
  }

  /* Un chiffre coupé, et ce qui déborde. */
  for (const e of tous) if (propre(e) && !e.closest("svg") && e.scrollWidth > e.clientWidth + 1 && /hidden|clip/.test(getComputedStyle(e).overflowX) && /\d/.test(e.textContent) && getComputedStyle(e).display !== "inline") dire("NAV-22", `chiffre coupé : ${nom(e)}`);
  if (document.documentElement.scrollWidth > innerWidth) dire("NAV-22", `l'écran déborde de ${document.documentElement.scrollWidth - innerWidth} px`);

  /* Un sous-titre qui répète son titre ; un slogan. */
  const mots = (t) => (t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/[a-z]{3,}|\d+/g) || []).filter((m) => !/^(les|des|une|ton|tes|ta|tu|est|pour|dans|avec|sur|par|que|qui|aux|son|ses|mon|mes|pas|plus|tous|toutes|cette|ces)$/.test(m)).map((m) => m.replace(/(?:es|s|e)$/, ""));
  for (const h of tous.filter((e) => e.matches("[role=heading]"))) {
    const i = lignes.findIndex((e) => e === h || h.contains(e)), suite = lignes.slice(i + 1).find((e) => !h.contains(e));
    if (i < 0 || !suite || suite.closest(TOUCHE) || suite.parentElement.querySelector("input,textarea") || /\d/.test(dit(suite)) || suite.getBoundingClientRect().top - h.getBoundingClientRect().bottom > 40) continue;
    const a = new Set(mots(dit(h))), b = mots(dit(suite));
    if (b.length > 1 && b.length <= 12 && b.filter((m) => a.has(m)).length / b.length > 0.5) dire("TXT-02", `« ${dit(h).slice(0, 50)} » puis « ${dit(suite).slice(0, 70)} »`);
  }
  for (const e of lignes) if (/!(?:\s|$)|Fais du sport|transforme|deviennent|devient une aventure|chaque (?:effort|pas|séance) compte|compte déjà|ton histoire|dépasse[- ]toi|sans limites?\.|le sport en grand|à toi de jouer|prêt à/i.test(dit(e)) && !e.closest("[data-testid^=message],[data-testid^=coach-message]")) dire("TXT-03", nom(e));
  return { fautes, tailles: [...tailles.keys()].sort((a, b) => a - b), mots: lignes.length, choisis };
}

/** Une faute de chaque sorte, posée dans une page : la règle doit la voir, puis ne plus rien voir. [règle, ce qui est posé] */
const FAUTES = [
  ["DES-01", '<div style="color:rgb(215,242,90);font-size:16px">Temps</div>'],
  ["DES-03", '<img src="/assets/valley-small.webp" style="display:block;width:300px;height:120px">'],
  ["DES-04", '<div style="font-size:17px">Temps</div>'],
  ["DES-07", '<div style="width:300px;height:200px;background:rgb(19,25,32);border-radius:8px"><div style="width:200px;height:90px;background:rgb(35,45,57);border-radius:8px"></div></div>'],
  ["DES-08", '<div role="button" style="width:200px;height:48px;background:ESPACE">Un</div><div role="button" style="width:200px;height:48px;background:ESPACE">Deux</div>'],
  ["DES-09", '<div style="font-size:12px;line-height:16px">Bilan</div><div role="heading" style="font-size:20px;line-height:24px">Ma semaine</div>'],
  ["DES-10", '<div style="font-size:14px">Lundi · 45 min</div>'], ["DES-10", '<div style="font-size:14px">Lundi, 45 min, 8 km</div>'],
  ["DES-14", '<div role="radio" aria-checked="true" style="width:200px;height:48px;background:rgb(19,25,32)">Oui</div>'],
  ["NAV-22", '<div style="display:block;width:40px;overflow:hidden;white-space:nowrap;font-size:20px">1 234 567 890</div>'], ["NAV-22", '<div style="width:900px;height:20px"></div>'],
  ["TXT-02", '<div role="heading" style="font-size:20px">Tes records</div><div style="font-size:16px;margin-top:16px">Tous tes records de course records</div>'],
  ["TXT-03", '<div style="font-size:16px">Chaque effort compte</div>'],
];
export async function eprouver(p, accent) {
  const lire = () => p.evaluate(mesurer, { echelle: ECHELLE, accent }), rates = [], avant = new Set((await lire()).fautes.map(String));
  for (const [regle, html] of FAUTES) {
    await p.evaluate((h) => { const d = document.createElement("div"); d.id = "faute-posee"; d.style.cssText = "position:absolute;left:20px;top:700px;z-index:9;color:rgb(233,237,232)"; d.innerHTML = h; document.getElementById("root").append(d); }, html.replaceAll("ESPACE", accent));
    const vues = (await lire()).fautes.filter((f) => !avant.has(String(f))); await p.evaluate(() => document.getElementById("faute-posee").remove());
    if (!vues.some((f) => f[0] === regle)) rates.push(`${regle} ne voit pas la faute posée`);
    if ((await lire()).fautes.some((f) => !avant.has(String(f)))) rates.push(`${regle} voit encore la faute retirée`);
  }
  return rates;
}

/** [écran (ou suite d'écrans), règle, ce que dit la mesure, raison]. Une exception vise un élément, jamais un écran entier. */
const CARTE = "l'écran est le tableau du monde (l'une des trois places)", LOGO = "le mot TITAN à côté de sa marque : un logo";
export const EXCEPTIONS = [
  [["Accueil", "Accueil, premier jour", "Accueil, les pas"], "DES-03", /en haut, dans \[accueil-paysage\]/, "le tableau du monde, en haut de l'Accueil : l'une des trois places"],
  [["Aventure", "Aventure, premier jour", "Monde, Aube", "Monde, Marées", "Monde, Forge", "Sentiers"], "DES-03", /dans \[(?:world-map-painting|beacon-moment)\]/, CARTE],
  ["Camp", "DES-03", /paysage aurora, \d+ sur 150/, "écran de l'Aventure : le camp, avec la même image que le site"],
  ["Bienvenue", "DES-03", /en haut, dans \[la page\]/, "l'entrée : l'une des trois places"],
  ["Personnaliser", "DES-03", /dans \[atelier-scene\]/, "l'aperçu montre le décor choisi"],
  ["Personnaliser", "DES-07", /\[avatar\] contient \[avatar\]/, "les anneaux du cadre autour du portrait, pas deux cartes"],
  ["Personnaliser", "DES-14", /\[atelier-preview-/, "l'objet est une image, avec « Choisi » dessous"],
  ["Nouveau programme", "DES-14", /\[pv-sport-/, "le rond d'un sport a déjà la couleur de sa famille : un trait clair l'entoure"],
  ["À propos", "DES-04", /27\.3 px hors de l'échelle : « TITAN »/, LOGO],
  ["Bienvenue", "DES-04", /19\.8 px hors de l'échelle : « TITAN »/, LOGO],
];

const couleurs = (() => {
  const s = readFileSync(join(RACINE, "mobile/src/theme/space.tsx"), "utf8"), t = readFileSync(join(RACINE, "mobile/src/theme/tokens.ts"), "utf8");
  const accents = Object.fromEntries([...t.matchAll(/id: "(\w+)", accent: "(#\w+)"/g)].map((m) => [m[1], m[2]])), routes = Object.fromEntries([...s.matchAll(/(\w+): "(\w+)"/g)].map((m) => [m[1], m[2]]));
  return (route) => accents[routes[route] || "qg"];
})();

export async function relever(dossier, largeur, ecrans = ECRANS) {
  const types = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".ttf": "font/ttf", ".webp": "image/webp", ".png": "image/png" };
  const serveur = createServer((q, r) => { let f = join(resolve(dossier), decodeURIComponent(q.url.split("?")[0])); if (!existsSync(f) || statSync(f).isDirectory()) f = join(resolve(dossier), "index.html"); r.setHeader("content-type", types[extname(f)] || "application/octet-stream"); createReadStream(f).pipe(r); });
  await new Promise((r) => serveur.listen(0, r));
  const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || (existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined), args: HORS_LIGNE }), file = Object.keys(ecrans), res = {};
  await Promise.all([0, 1, 2].map(async () => {
    while (file.length) {
      const n = file.shift(), [adresse, ...touches] = ecrans[n].split("|"), p = await b.newPage({ viewport: { width: largeur, height: 2400 }, reducedMotion: "reduce" }), erreurs = [];
      await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
      p.on("pageerror", (e) => erreurs.push(["erreur", e.message.slice(0, 160)]));
      try {
        await p.goto(`http://127.0.0.1:${serveur.address().port}/#${adresse}`);
        await p.waitForSelector("body[data-preview-ready]", { timeout: 30000 }); await p.waitForTimeout(1200);
        for (const x of touches) { await p.locator(`[data-testid="${x}"]`).last().click({ timeout: 5000 }); await p.waitForTimeout(900); }
        res[n] = await p.evaluate(mesurer, { echelle: ECHELLE, accent: couleurs(adresse.split(/[?&]/)[0]) });
        res[n].fautes.push(...erreurs);
        if (process.env.EPREUVE) res[n].fautes.push(...(await eprouver(p, couleurs(adresse.split(/[?&]/)[0]))).map((x) => ["épreuve", x]));
        if (process.env.PHOTOS) await p.screenshot({ path: join(process.env.PHOTOS, `${n.replace(/[^\p{L}\d]+/gu, "-")}.png`) });
      } catch (e) { res[n] = { fautes: [["erreur", String(e.message).split("\n")[0].slice(0, 160)]], tailles: [] }; }
      await p.close();
    }
  }));
  await b.close(); serveur.close();
  return Object.fromEntries(Object.keys(ecrans).map((n) => [n, res[n]]));
}

const [export_, ...voulus] = process.argv.slice(2), couvre = ([ou, regle, quoi], n, f) => [ou].flat().includes(n) && regle === f[0] && quoi.test(f[1]);
let choisis = 0;
const ecrans = voulus.length ? Object.fromEntries(voulus.map((n) => [n, ECRANS[n] || n])) : ECRANS, utiles = new Set(), compte = {};
for (const largeur of (process.env.LARGEURS || "390").split(",").map(Number)) for (const [n, { fautes, choisis: c = 0 }] of Object.entries(await relever(export_, largeur, ecrans))) { choisis += c; for (const f of fautes) {
  const x = EXCEPTIONS.find((x) => couvre(x, n, f)); if (x) utiles.add(x);
  if (!x || process.env.TOUT) console.log(`${largeur} | ${n} | ${f[0]} | ${f[1]}${x ? ` (exception : ${x[3]})` : ""}`);
  if (!x) compte[f[0]] = (compte[f[0]] || 0) + 1;
} }
if (!voulus.length) for (const x of EXCEPTIONS) if (!utiles.has(x)) console.log(`exception inutile : ${x[0]} | ${x[1]} | ${x[2]}`);
if (process.env.TABLEAU) for (const [ou, regle, , raison] of EXCEPTIONS) console.log(`| ${[ou].flat().join(", ")} | ${regle} | ${raison} |`);
console.log(`${Object.keys(ecrans).length} écrans, ${Object.keys(compte).length ? Object.entries(compte).map(([r, n]) => `${r} ${n}`).join(", ") : "aucune faute"}, ${choisis} choix lus. Mesuré sur l'aperçu, pas sur un téléphone.`);
