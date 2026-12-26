// charte.mjs <copie construite> <profil> <largeur> [pages…] : règles de charte mesurées sur chaque écran connecté (DES-01, 04, 07, 08, 10, NAV-20,
// NAV-22). Réseau coupé, données inventées.
import { ouvrir, PAGES } from "./ecrans.mjs";
const [copie, profil, W0, ...LISTE] = process.argv.slice(2), W = +W0, o = await ouvrir(copie, profil), c = await o.contexte(W, W < 600 ? 844 : 900);
function mesure() {
  const main = document.querySelector("main") || document.body, vis = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== "hidden" && !e.closest("[hidden],[inert],.sr-only,.cache,.visually-hidden") && +s.opacity > 0.05; };
  const nom = (e) => `${e.tagName.toLowerCase()}${e.id ? "#" + e.id : ""}${typeof e.className === "string" && e.className ? "." + e.className.trim().split(/\s+/).slice(0, 2).join(".") : ""}`, texte = (e) => (e.innerText || e.textContent || "").replace(/\s+/g, " ").trim().slice(0, 60);
  const J = getComputedStyle(document.documentElement), C = getComputedStyle(document.body), enRgb = (v) => { const d = document.createElement("i"); d.style.color = v; document.body.append(d); const x = getComputedStyle(d).color; d.remove(); return x; };
  const pleines = new Set(["--espace", "--citron"].map((k) => enRgb(C.getPropertyValue(k) || J.getPropertyValue(k)))), tailles = {}, cartes = [], coupes = [], lignes = [], tous = [...main.querySelectorAll("*")].filter(vis);
  const fond = (e) => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return r.width > 140 && r.height > 60 && parseFloat(s.borderTopLeftRadius) >= 4 && ((s.backgroundColor !== "rgba(0, 0, 0, 0)" && s.backgroundColor !== "transparent") || (parseFloat(s.borderTopWidth) > 0 && parseFloat(s.borderLeftWidth) > 0)); };
  for (const e of tous) { const s = getComputedStyle(e); if ([...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && !e.closest("svg")) { const z = Math.round(parseFloat(s.fontSize) * 10) / 10; (tailles[z] ||= []).push(nom(e)); }
    if (!e.closest("button,a,input,canvas,svg,table") && fond(e)) { const p = e.parentElement?.closest("*"); for (let q = p; q && q !== main; q = q.parentElement) if (!q.matches("button,a") && fond(q)) { cartes.push(`${nom(q)} > ${nom(e)}`); break; } }
    if (e.scrollWidth > e.clientWidth + 1 && /hidden|clip/.test(s.overflowX) && /\d/.test(e.textContent) && !e.closest("svg,canvas") && s.display !== "inline" && !e.matches("input")) coupes.push(`${nom(e)} « ${texte(e)} »`);
    if (/t-secondaire|t-legende/.test(e.className) && !e.children.length) { const t = texte(e); if (/ · /.test(t) || (t.match(/, (?!\d)/g) || []).length > 1) lignes.push(`« ${t} »`); } }
  const boutons = tous.filter((e) => e.matches("button,a") && !e.matches("[aria-checked],[aria-pressed],[aria-current],[aria-selected],[role=radio]") && e.getBoundingClientRect().height >= 36 && pleines.has(getComputedStyle(e).backgroundColor)).map((e) => texte(e) || nom(e));
  const h1 = [...document.querySelectorAll("h1")].filter(vis)[0], r = h1?.getBoundingClientRect();
  return { tailles: Object.keys(tailles).map(Number).sort((a, z) => a - z), hors: Object.entries(tailles).filter(([z]) => ![12, 14, 16, 20, 28, 44, 72, 104].includes(+z)).map(([z, l]) => `${z}px ${[...new Set(l)].slice(0, 2).join(" ")}`), boutons, cartes: [...new Set(cartes)], coupes: [...new Set(coupes)], lignes: [...new Set(lignes)].slice(0, 4), h1: r ? `${Math.round(r.left)};${Math.round(r.top)}` : "aucun", deborde: document.documentElement.scrollWidth - innerWidth };
}
const noms = LISTE.length ? LISTE : Object.keys(PAGES), file = noms.slice(), res = {};
await Promise.all([0, 1, 2].map(async () => {
  while (file.length) {
    const n = file.shift(), p = await c.newPage();
    try {
      await p.goto(o.adresse + (PAGES[n] || n), { waitUntil: "load" });
      await p.waitForFunction((x) => window.state?.user?.id === x && window.titanCloudHistoryLoadedAt, o.donnees.owner, { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(900);
      res[n] = { ...(await p.evaluate(mesure)), url: new URL(p.url()).pathname };
    } catch (e) { res[n] = { erreur: String(e.message).slice(0, 120) }; }
    await p.close();
  }
}));
await o.fermer();
for (const n of noms) { const m = res[n]; if (m.erreur) { console.log(`${n} ERREUR ${m.erreur}`); continue; } const f = []; if (m.tailles.length > 7) f.push(`tailles ${m.tailles.length}`); if (m.hors.length) f.push(`hors échelle : ${m.hors.slice(0, 5).join(" | ")}`); if (m.boutons.length > 1) f.push(`boutons pleins : ${m.boutons.join(" / ")}`); if (m.cartes.length) f.push(`carte dans carte : ${m.cartes.slice(0, 3).join(" ; ")}`); if (m.coupes.length) f.push(`coupé : ${m.coupes.slice(0, 5).join(" ; ")}`); if (m.lignes.length) f.push(`trois infos : ${m.lignes.join(" ")}`); if (m.deborde > 0) f.push(`déborde de ${m.deborde}px`); console.log(`${n.padEnd(13)} h1 ${m.h1.padEnd(8)} ${m.tailles.length} tailles${m.url && PAGES[n] && !PAGES[n].startsWith(m.url) ? ` → ${m.url}` : ""}${f.length ? "\n    " + f.join("\n    ") : ""}`); }
