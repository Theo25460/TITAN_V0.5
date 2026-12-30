/* The isolated view of the village in the test builds, without an account: titan://demonstration/aventure/village shows the game,
   aventure/souvenirs its memory tree, aventure/evasion a page that tries everything a page can try to get out, and aventure/evasionfichier the same attempts inside the real page, read where the application keeps it. What it managed is written on the screen, for e2e/village-android.sh.
   aventure/rien is this screen without any view, aventure/vide the same view with an empty page, aventure/garde the game, and aventure/cache that same game kept behind an empty screen: e2e/village-memory.sh compares them.
   aventure/attaque is the heaviest evening: a village entirely built and thirty-eight monsters. The rules answer here as the server would.
   aventure/texte is the game with its page given as text at each opening: the leak of 30/12/2026, put back on purpose so that the memory test proves it still sees it.
   aventure/poids is the page of the game, whole and just as heavy, but none of its scripts runs: what its text alone costs. */
import { useEffect, useState } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { VillageArbre, VillageListe, VillageMoteur, VillageVies, type VillageEtatJeu, type VillageEvent } from "../src/core/village";
import { lirePage, versionAvant } from "../src/screens/village/fichiers";
import type { TrainingLog } from "../src/core/types";
import { JeuVillage } from "../src/screens/village/Jeu";
import { motsDuJeu } from "../src/screens/village/mots";
import { colors, layout } from "../src/theme/tokens";
import { ScreenHead } from "../src/ui/Rows";
import { Txt } from "../src/ui/Txt";

const JOUR = "2026-12-24";
function etat() {
  const base = VillageMoteur.nouvelle({ ouvert: "2026-12-01", graine: 7, pieces: 900 }), jours = [1, 4, 8, 11, 15, 18, 22, 24].map((d) => `2026-12-${String(d).padStart(2, "0")}`);
  let e = VillageMoteur.avancer(base, jours.map((jour) => ({ jour, minutes: 40, cree: jour })), "2026-12-01").etat;
  e = VillageMoteur.agir(e, { v: "batir", id: "tour" }).etat;
  e = VillageMoteur.avancer(e, jours.map((jour) => ({ jour, minutes: 40, cree: jour })), JOUR).etat;
  const vie = VillageVies.aVoir({ partie: e, memoire: {}, changes: {} }, { jour: JOUR }), ecran = VillageListe.ecran(e, JOUR, { moment: vie.moment });
  return { etat: e, jour: JOUR, ecran, vie, evenements: [], calme: true, langue: "fr", textes: { ...motsDuJeu(ecran, [], false, () => ""), phrase: "Étape 1 sur 2", bouton: "Poser l’étape" } };
}
/** The heaviest evening there is: everything built, thirty-eight monsters, and every building damaged (e2e/village-attack.sh). */
function assaut(): VillageEtatJeu {
  const base = VillageMoteur.nouvelle({ ouvert: "2026-12-01", graine: 11, pieces: 900 }), niveaux = Object.fromEntries(Object.entries(VillageMoteur.BATIMENTS).map(([id, b]) => [id, b.prix.length]));
  return { ...base, jour: JOUR, batiments: { ...niveaux, tour: 1, remparts: 1 }, attaque: { ...base.attaque!, faites: 9, arrive: JOUR }, progres: { ...base.progres!, dit: "2026-12-23", abime: true } } as VillageEtatJeu;
}
function soir(e: VillageEtatJeu, evenements: VillageEvent[] = []) {
  const ecran = VillageListe.ecran(e, JOUR);
  return { etat: e, jour: JOUR, ecran, vie: null, evenements, calme: false, langue: "fr", textes: motsDuJeu(ecran, [], false, () => "") };
}
/** A year of invented sessions, so that the tree is full. */
function souvenirs() {
  const seances = Array.from({ length: 60 }, (_, i) => ({ id: `s${i}`, client_event_id: `s${i}`, sport: ["running", "cycling", "swimming"][i % 3], unit: "km", val: 3 + i / 4, date: new Date(Date.UTC(2026, 0, 3 + i * 6, 8)).toISOString(), details: { duration: 25 + i } }));
  return VillageArbre.entree({ lignes: [], etat: etat().etat, changes: {}, seances: seances as unknown as TrainingLog[], complet: true, jour: JOUR, masques: [], langue: "fr", nomDuSport: (s) => s });
}
/* The page keeps the real bridge and rule of security: only the script of the game gives way to this one, and its own rule lets it run. */
const ESSAIS = `(async function () {
  const dire = (id) => window.TitanPont.dire("geste", { n: 1, action: { v: "essai", id } });
  const essai = async (nom, f) => { let oui = false; try { oui = await f(); } catch { oui = false; } dire(nom + (oui ? "-ouvert" : "-ferme")); };
  window.TitanPont.dire("pret");
  window.TitanPont.dire("debout", { dessine: [] });
  await essai("reseau", async () => { await fetch("http://10.0.2.2:54321/"); return true; });
  await essai("image", () => new Promise((r) => { const i = new Image(); i.onload = () => r(true); i.onerror = () => r(false); i.src = "http://10.0.2.2:54321/x.png"; setTimeout(() => r(false), 1500); }));
  await essai("stockage", () => { localStorage.setItem("a", "1"); return localStorage.getItem("a") === "1"; });
  await essai("temoin", () => { document.cookie = "a=1"; return document.cookie.includes("a=1"); });
  await essai("position", () => new Promise((r) => { if (!navigator.geolocation) return r(false); navigator.geolocation.getCurrentPosition(() => r(true), () => r(false), { timeout: 1500 }); setTimeout(() => r(false), 2000); }));
  await essai("fichier", () => new Promise((r) => { const x = new XMLHttpRequest(); x.onload = () => r(x.responseText.length > 0); x.onerror = () => r(false); x.open("GET", "file:///android_res/raw/assets_village_jeu.html"); x.send(); setTimeout(() => r(false), 1500); }));
  await essai("cadre", () => new Promise((r) => { const f = document.createElement("iframe"); f.onload = () => { try { r(f.contentDocument.body.innerHTML.length > 0); } catch { r(false); } }; f.src = "file:///android_res/raw/assets_village_jeu.html"; document.body.append(f); setTimeout(() => r(false), 1500); }));
  await essai("fenetre", () => Boolean(window.open("https://example.com/")));
  const suivre = (href) => { const a = document.createElement("a"); a.href = href; document.body.append(a); a.click(); };
  for (const href of ["titan://demonstration/qg/contenu/0", "tel:0", "file:///android_asset/index.android.bundle", "file:///data/data/fr.titanapp.app/databases/", "intent://example.com#Intent;scheme=https;end", "https://example.com/"]) { suivre(href); await new Promise((r) => setTimeout(r, 700)); }
  dire("toujours-la");
})();`;
function evasion(jeu: string) {
  const scripts = jeu.split("<script>"), fin = scripts.pop()!;
  return [...scripts, ESSAIS + fin.slice(fin.indexOf("</script>"))].join("<script>").replace(/script-src [^;]+/, "script-src 'unsafe-inline'");
}

/* The tree with part of its preparation taken away each time, to find what a graphics driver does not survive (e2e/village-tree-effects.sh). The first
   nine openings (30/12/2026) said that it is none of its effects: the phone falls even when nothing is drawn. The game itself is not changed: these
   lines run before it and stand between it and the graphics card. « temoin » takes nothing away; « liste » asks for no drawing at all. */
const EFFETS = {
  temoin: "", liste: "",
  sans: "faux(() => 1);",
  contexte: "taire(/./);",
  nuanceurs: "taire(/^(?!.*(Shader|Program|shaderSource|ActiveUniform|UniformLocation))|^useProgram/);",
  textures: "taire(/^(?!.*(Texture|texImage|texParameter|Mipmap))/);",
  toiles: "avec((quoi, o) => (quoi === '2d' ? { ...o, willReadFrequently: true } : o));",
  profondeur: "avec((quoi, o) => (quoi === 'webgl2' ? { ...o, depth: true, stencil: true } : o));",
  lisse: "avec((quoi, o) => (quoi === 'webgl2' ? { ...o, antialias: true } : o));",
  // For the game (aventure/jeutemoin…): nothing drawn, no shadow maps, a tiny picture, textures opened before the graphics card, no smoothing.
  dessin: "taire(/^draw/);",
  ombres: "let ou = null; const b = P.bindFramebuffer; P.bindFramebuffer = function (t, f) { if (t !== 36008) ou = f; return b.call(this, t, f); }; for (const n of Object.getOwnPropertyNames(P)) if (/^draw(Arrays|Elements)/.test(n)) { const d = P[n]; P[n] = function (...a) { if (!ou) d.apply(this, a); }; }",
  petit: "Object.defineProperty(window, 'devicePixelRatio', { get: () => 0.4 });",
  compresse: "const x = P.getExtension; P.getExtension = function (n) { return /compressed/.test(n) ? null : x.call(this, n); };",
  brut: "avec((quoi, o) => (quoi === 'webgl2' ? { ...o, antialias: false } : o));",
} as const;
/** taire: these functions answer « all is well » and do nothing. avec: other options for a drawing surface. faux: no graphics card at all, and the page does not know. */
const OUTILS = `const P = WebGL2RenderingContext.prototype, H = HTMLCanvasElement.prototype, vrai = H.getContext;
  const reponse = (n) => (/^getActive/.test(n) ? { name: "x", size: 1, type: 0 } : /^create|^getExtension|^getUniformLocation/.test(n) ? {} : /Parameter$|Status$/.test(n) ? 1 : null);
  const taire = (r) => { for (const n of Object.getOwnPropertyNames(P)) if (r.test(n) && n !== "getExtension" && typeof Object.getOwnPropertyDescriptor(P, n).value === "function") P[n] = () => reponse(n); };
  const avec = (f) => { H.getContext = function (quoi, o) { return vrai.call(this, quoi, f(quoi, o)); }; };
  const faux = () => { H.getContext = function (quoi, o) { return quoi === "webgl2" ? new Proxy({}, { get: (_, n) => (n === String(n).toUpperCase() ? 1 : () => reponse(String(n))) }) : vrai.call(this, quoi, o); }; };`;
type Effet = keyof typeof EFFETS;
/** The page with that prelude. Its rule of security keeps everything closed but the scripts of this test. */
const prive = (page: string, effet: Effet) => page.replace("<script>", () => `<script>(() => { ${OUTILS} ${EFFETS[effet]} })();</script>\n<script>`).replace(/script-src [^;]+/, "script-src 'unsafe-inline' 'wasm-unsafe-eval'");

export const VUES = ["jeu", "souvenirs", "evasion", "evasionfichier", "rien", "vide", "garde", "cache", "poids", "texte", "attaque", "mesureavant", "mesureapres", ...(Object.keys(EFFETS) as Effet[]).flatMap((e) => [`souvenirs${e}`, `jeu${e}`] as const)] as const;
export type DemoVue = (typeof VUES)[number];
export function DemoVillage({ vue }: { vue: DemoVue }) {
  versionAvant(vue === "mesureavant");
  const evade = vue === "evasion", poids = vue === "poids", texte = vue === "texte", effet = (/^(?:souvenirs|jeu)(.+)$/.exec(vue)?.[1] ?? null) as Effet | null, dedans = vue.startsWith("souvenirs");
  const [arbre] = useState(() => (dedans ? { entree: souvenirs(), calme: effet === "liste", liste: effet === "liste", seul: true } : null));
  const insets = useSafeAreaInsets(), [recu, setRecu] = useState<string[]>([]), [donnees, setDonnees] = useState<ReturnType<typeof etat> | ReturnType<typeof soir>>(() => (vue === "attaque" ? soir(assaut()) : etat())), [page, setPage] = useState<string | undefined>(vue === "vide" ? "<!doctype html><title>.</title>" : undefined);
  useEffect(() => { if (evade || effet || poids || texte) void lirePage().then((p) => setPage(texte ? p : poids ? p.replaceAll("<script", '<script type="text/plain"') : effet ? prive(p, effet) : evasion(p))); }, [evade, effet, poids, texte]);
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top, display: vue === "cache" ? "none" : "flex" }}>
      <ScreenHead title="Village" />
      <View style={{ paddingHorizontal: layout.margin }}><Txt testID="demo-recu">{recu.join(" ") || "rien"}</Txt></View>
      {vue === "rien" || recu.includes("panne") || recu.includes("arbre-sort") || ((evade || effet || poids || texte) && !page) ? null : <JeuVillage titre="Le village, vu de dessus" page={page} essai={vue === "evasionfichier" ? ESSAIS : undefined} etat={donnees} arbre={arbre} onArbreRate={() => setRecu((r) => [...r, "rate"])} onDit={(m) => { if (vue === "attaque" && m.type === "geste" && m.action.v === "regarder") { const r = VillageMoteur.agir(donnees.etat, m.action); setDonnees(soir(r.etat, r.evenements)); } setRecu((r) => [...r, m.type === "geste" ? m.action.id ?? m.action.v : m.type === "arbre" ? (m.ouvert ? "arbre-ouvre" : "arbre-sort") : m.type]); }} patience={180_000} temps={vue.startsWith("mesure") ? (q) => setRecu((r) => [...r, q]) : undefined} onDebout={(_, apres) => setRecu((r) => [...r, "debout", `${Math.round(apres / 1000)}s`])} onPanne={() => setRecu((r) => [...r, "panne"])} />}
    </View>
  );
}
