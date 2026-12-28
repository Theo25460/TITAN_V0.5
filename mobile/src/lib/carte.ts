/* N4 : la carte d'une sortie dans l'application. Les règles (couleurs, portions, passages) sont celles du site, js/core/carte-sortie.js ; ici, ce
   que le téléphone ajoute : lire une trace, écrire une valeur, tracer le profil, et demander le fond de carte.
   VIE PRIVÉE : le fond vient d'un seul hôte, celui de TITAN. Il apprend quels morceaux de carte sont lus, jamais le tracé ni le compte. */
import { useEffect, useState } from "react";
import { Format, Sports } from "../core";
import { formatNumber, getLocale, t } from "../i18n";
import type { MessageKey } from "../i18n/messages";
import type { EncodedTrack, Track } from "./gpsTrack";
import { isOnline, useOnline } from "./network";
import { modeActuel, type Mode } from "../theme/mode";
import { trace } from "./trace";

export type Mesure = "allure" | "pente" | "altitude" | "cardio" | "puissance";
export type Lieu = { lat: number; lon: number };
export type Pt = Lieu & { ele: number | null; t: number | null; hr: number | null; power: number | null; seg: number; m: number; s: number | null; allure: number | null; pente: number | null };
export type Suite = { points: Pt[]; tronc: [number, number][]; total: number; duree: number | null; timed: boolean; t0: number | null; laps: { i: number; j: number; src: string }[]; arrets: number[][] };
export type Echelle = { mesure: Mesure; min: number; max: number; inverse: boolean };
export type Morceau = { de: number; a: number; niveau: number };
export type Bout = { de: number; a: number };
export type Portion = Bout & { genre: "montee" | "descente" | "plat" };
export type Stats = Bout & { distanceM: number; dureeS: number | null; arretS: number | null; allure: number | null; monteeM: number; descenteM: number; cardio: number | null; puissance: number | null };
export type Passage = Bout & { dureeS: number; arretS: number; total: number; courbe: { m: number; s: number }[] };
export type Trait = { type: "Feature"; properties: Record<string, unknown>; geometry: { type: "LineString"; coordinates: [number, number][] } };
export type Traits = { type: "FeatureCollection"; features: Trait[] };
type Emprise = [[number, number], [number, number]];

type Module = {
  NIVEAUX: number; COULOIR_M: number;
  suite(trace: unknown): Suite | null;
  au(s: Suite, m: number): Pt & { i: number };
  plusPres(s: Suite, lat: number, lon: number, pres?: number | null): { m: number; ecartM: number };
  echelle(s: Suite, mesure: Mesure): Echelle | null;
  disponibles(s: Suite): Mesure[];
  niveau(e: Echelle, v: number | null): number;
  morceaux(s: Suite, e: Echelle): Morceau[];
  rampe(c: { fond: string; accent: string; encre: string }): string[];
  trait(points: Lieu[], proprietes?: Record<string, unknown>): Trait;
  collection(features: Trait[]): Traits;
  traits(s: Suite, liste: Morceau[], couleurs: string[], neutre: string): Traits;
  emprise(points: Lieu[]): Emprise;
  entre(s: Suite, de: number, a: number): Pt[];
  stats(s: Suite, x: number, y: number): Stats | null;
  portions(s: Suite): Portion[];
  kilometres(s: Suite): Bout[];
  tours(s: Suite): (Bout & { src: string })[];
  pauses(s: Suite): (Lieu & { m: number; dureeS: number })[];
  bornes(s: Suite): (Lieu & { km: number })[];
  ligne(s: Suite, de: number, a: number): Lieu[];
  passages(ligne: Lieu[], s: Suite): Passage[];
  ecarts(reference: Passage, autre: Passage): { m: number; s: number }[];
  horsPrevu(prevu: Lieu[][], s: Suite): Bout[];
};
// eslint-disable-next-line @typescript-eslint/no-require-imports
export const carte = (): Module => require("../core/web/carte-sortie.js");

/* ---------- Lire ---------- */
/** La suite d'une trace : son document quand on l'a (allure, cardio, puissance, tours, pauses), sinon les positions gardées sur le téléphone. */
export function suiteDe(doc: EncodedTrack | null | undefined, track: Track | null): Suite | null {
  try {
    const lue = doc ? trace().lire(doc) : null;
    if (lue) return carte().suite(lue);
    if (!track) return null;
    const segs = track.segs.map((s) => s.map((p) => ({ lat: p.lat, lon: p.lon, ele: p.alt !== null && (p.altAcc === null || p.altAcc <= 15) ? p.alt : null, t: p.t > 0 ? p.t : null, hr: null, power: null })));
    return carte().suite({ segs, laps: [], pauses: [] });
  } catch { return null; }
}
/** Entre deux distances, sans relier deux tronçons. */
export function decoupe(s: Suite, de: number, a: number): Pt[][] {
  const out: Pt[][] = [];
  for (const p of carte().entre(s, de, a)) { if (!out.length || out.at(-1)![0]!.seg !== p.seg) out.push([]); out.at(-1)!.push(p); }
  return out;
}
/** Le curseur s'ouvre sur le point le plus haut, ou au milieu quand l'altitude manque. */
export function haut(s: Suite): number {
  let mieux: Pt | null = null;
  for (const p of s.points) if (p.ele !== null && (!mieux || p.ele > mieux.ele!)) mieux = p;
  return mieux ? mieux.m : s.total / 2;
}
export type Repere = Lieu & { genre: "bout" | "fin" | "borne" | "pause"; texte: string };
/** Le départ et l'arrivée : un seul repère quand la sortie revient à son point de départ. */
export function bouts(s: Suite): Repere[] {
  const a = s.points[0]!, b = s.points.at(-1)!, boucle = carte().plusPres({ ...s, points: s.points.slice(0, 2) }, b.lat, b.lon).ecartM < 60;
  return [{ lat: a.lat, lon: a.lon, genre: "bout", texte: "" }, ...(boucle ? [] : [{ lat: b.lat, lon: b.lon, genre: "fin" as const, texte: "" }])];
}

/* ---------- Dire ---------- */
export type Dit = [valeur: string, unite: string];
const T = (cle: string, v?: Record<string, string | number>) => t(`carte.${cle}` as MessageKey, v);
export const nb = (v: number, d = 0) => formatNumber(v, d);
export const dist = (m: number): Dit => (m < 1000 ? [nb(Math.round(m)), T("metres")] : [nb(m / 1000, m < 10000 ? 2 : 1), "km"]);
export const joint = (d: Dit) => d.filter(Boolean).join(" ");
export function horloge(s: number): string {
  const n = Math.max(0, Math.round(s)), h = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60), x = String(n % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${x}` : `${m}:${x}`;
}
/** L'allure se dit comme le sport la dit : au kilomètre, aux cent mètres dans l'eau, en kilomètres par heure sur des roues. */
export function rythme(sport: string): { nom: "allure" | "vitesse"; dire(a: number): Dit } {
  if (Sports.formOf(sport) === "swim") return { nom: "allure", dire: (a) => [horloge(a / 10), "/100 m"] };
  if (Sports.paceMode(sport) === "pace") return { nom: "allure", dire: (a) => [horloge(a), "/km"] };
  return { nom: "vitesse", dire: (a) => [nb(3600 / a, 1), "km/h"] };
}
export type Rythme = ReturnType<typeof rythme>;
// i18n-dynamic: "carte.mesures."
export const nomDe = (mesure: Mesure, r: Rythme) => T(`mesures.${mesure === "allure" ? r.nom : mesure}`);
export function dire(mesure: Mesure, v: number | null, r: Rythme): Dit | null {
  if (v === null || v === undefined) return null;
  if (mesure === "allure") return r.dire(v);
  if (mesure === "pente") return [`${v > 0.5 ? "+" : v < -0.5 ? "−" : ""}${nb(Math.abs(v))}`, "%"];
  return [nb(Math.round(v)), mesure === "altitude" ? T("metres") : mesure === "cardio" ? T("bpm") : "W"];
}
export const dureeDite = (s: number) => Format.duration(s / 60);

/* ---------- Le profil ---------- */
const PAS_ALT = [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000], PAS_KM = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200];
const CHAMP = { allure: "allure", pente: "pente", altitude: "ele", cardio: "hr", puissance: "power" } as const;
const r1 = (x: number) => Math.round(x * 10) / 10;
export const PROFIL_AXE = 20;
export type Profil = { bandes: { niveau: number; d: string }[]; crete: string; lignes: { y: number; texte: string }[]; axe: { x: number; texte: string }[] };
/** Le relief, rempli des couleurs de la mesure. Sans altitude, la mesure elle-même fait la courbe. */
export function profil(s: Suite, mesure: Mesure, e: Echelle | null, large: number, hauteur: number): Profil {
  const C = carte(), relief = s.points.some((p) => p.ele !== null), n = Math.max(2, Math.min(400, Math.round(large))), haute = hauteur - PROFIL_AXE, champ = CHAMP[mesure];
  const cols = Array.from({ length: n }, (_, i) => C.au(s, (s.total * i) / (n - 1))), val = (p: Pt) => (relief ? p.ele : p[champ]), v = cols.map(val).filter((x): x is number => x !== null);
  if (!v.length) return { bandes: [], crete: "", lignes: [], axe: [] };
  const retourne = !relief && mesure === "allure";
  let min = Math.min(...v), max = Math.max(...v);
  if (!relief && e) { min = e.min; max = e.max; }
  const jeu = Math.max(relief ? 20 : max - min || 1, max - min), bas = min - jeu * 0.12, x = (i: number) => r1((i / (n - 1)) * large);
  const y = (h: number) => { const k = (Math.max(min, Math.min(max, h)) - bas) / (jeu * 1.2); return r1((retourne ? 1 - (1 - k) * 0.9 : 1 - k) * haute); };
  const parts = new Map<number, { de: number; a: number }[]>();
  for (let i = 0; i < n - 1; i++) {
    const a = cols[i]!, b = cols[i + 1]!, p = a[champ], q = b[champ];
    if (a.seg !== b.seg || val(a) === null || val(b) === null) continue;
    const k = e ? C.niveau(e, p === null || q === null ? null : (p + q) / 2) : 6, c = parts.get(k) ?? [], avant = c.at(-1);
    if (avant && avant.a === i) avant.a = i + 1; else c.push({ de: i, a: i + 1 });
    parts.set(k, c);
  }
  const dessus = (de: number, a: number) => { let d = ""; for (let i = de; i <= a; i++) d += `${i === de ? "" : "L"}${x(i)} ${y(val(cols[i]!) ?? min)}`; return d; };
  const bandes = [...parts].map(([niveau, c]) => ({ niveau, d: c.map(({ de, a }) => `M${x(de)} ${haute}L${dessus(de, a)}L${x(a)} ${haute}Z`).join("") }));
  let crete = "", debut = -1;
  for (let i = 0; i <= n; i++) {
    const coupe = i === n || val(cols[i]!) === null || (i > 0 && cols[i]!.seg !== cols[i - 1]!.seg);
    if (coupe && debut >= 0) { if (i - 1 > debut) crete += `M${dessus(debut, i - 1)}`; debut = -1; }
    if (i < n && debut < 0 && val(cols[i]!) !== null) debut = i;
  }
  const lignes: Profil["lignes"] = [];
  if (relief) {
    const pas = PAS_ALT.find((q) => (max - min) / q <= 3.2) ?? 5000;
    for (let h = Math.ceil(min / pas) * pas; h <= max; h += pas) if (y(h) > 12 && y(h) < haute - 4) lignes.push({ y: y(h), texte: `${nb(h)}${lignes.length ? "" : " m"}` });
  }
  const total = s.total / 1000, pasKm = PAS_KM.find((q) => total / q <= Math.max(3, Math.min(6, large / 80))) ?? 500, axe: Profil["axe"] = [];
  for (let km = pasKm; km < total - pasKm * 0.3 && (km / total) * large < large - 70; km += pasKm) axe.push({ x: r1((km / total) * large), texte: nb(km, pasKm < 1 ? 1 : 0) });
  return { bandes, crete, lignes, axe };
}

/* ---------- Le tracé seul ---------- */
export type Marge = { top: number; right: number; bottom: number; left: number };
const RAD = Math.PI / 180, mercator = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (Math.max(-85, Math.min(85, lat)) * RAD) / 2)) / RAD;
/** Le même cadrage que MapLibre : quand le fond arrive, le tracé ne bouge pas. */
export function projection([[o, s], [e, n]]: Emprise, w: number, h: number, marge: Marge) {
  const y0 = mercator(s), y1 = mercator(n), k = Math.min(Math.max(10, w - marge.left - marge.right) / Math.max(e - o, 1e-5), Math.max(10, h - marge.top - marge.bottom) / Math.max(y1 - y0, 1e-5), (512 * 2 ** 17) / 360);
  const cx = (marge.left + w - marge.right) / 2, cy = (marge.top + h - marge.bottom) / 2, mx = (o + e) / 2, my = (y0 + y1) / 2;
  return {
    vers: (lat: number, lon: number): [number, number] => [r1(cx + (lon - mx) * k), r1(cy - (mercator(lat) - my) * k)],
    depuis: (x: number, y: number): [number, number] => [(2 * Math.atan(Math.exp((my + (cy - y) / k) * RAD)) - Math.PI / 2) / RAD, mx + (x - cx) / k],
    /** Trente points d'écran, en mètres : au-delà, on n'a pas touché le tracé. */
    seuil: (lat: number) => (30 / k) * 111195 * Math.cos(lat * RAD),
  };
}
/** Ce que couvre un point d'écran, en mètres, au zoom de MapLibre (morceaux de 512 points). */
export const metresParPoint = (lat: number, zoom: number) => (40075016.686 * Math.cos(lat * RAD)) / (512 * 2 ** zoom);
export const seuilAuZoom = (lat: number, zoom: number) => 30 * metresParPoint(lat, zoom);

/* ---------- Le fond de carte ---------- */
/** Le seul hôte que la carte appelle, et seulement quand une carte s'ouvre. Tant qu'il n'existe pas, le tracé se dessine sans fond.
    Le même que js/config.js et docs/third-party-hosts.json (tests/parite-web-mobile.test.mjs). */
export const CARTE_URL = "https://carte.titan-app.fr";
/** `style` : le dessin, tel que MapLibre le lit. `avant` : la première couche de noms ; le tracé passe dessous. */
export type Fond = { style: string; avant?: string };
const PATIENCE_MS = 12000, ATTENTE_MS = 5 * 60000, UNE_HEURE = 3600000;
let garde: { langue: string; mode: Mode; quand: number; lu: Promise<Fond> } | null = null, refus = 0;
async function json<R>(url: string): Promise<R> {
  const c = new AbortController(), minuteur = setTimeout(() => c.abort(), PATIENCE_MS);
  try { const r = await fetch(url, { signal: c.signal, credentials: "omit" }); if (!r.ok) throw new Error(`carte ${r.status}`); return await r.json() as R; } finally { clearTimeout(minuteur); }
}
/** carte.json dit quelle carte est en service ; ses fichiers portent leur date et ne changent plus. De jour, le dessin clair ; une carte publiée
    avant lui garde sa nuit. */
export function lireFond(langue: string = getLocale(), base = CARTE_URL, mode: Mode = modeActuel()): Promise<Fond> {
  if (garde && garde.langue === langue && garde.mode === mode && Date.now() - garde.quand < UNE_HEURE) return garde.lu;
  const lu = json<{ applications?: Record<string, string>; applicationsClaires?: Record<string, string> }>(`${base}/carte.json`).then(async (m) => {
    const url = String((mode === "clair" && m?.applicationsClaires?.[langue]) || m?.applications?.[langue] || "");
    if (!url.startsWith(`${base}/`)) throw new Error("style"); // jamais un autre hôte, même si le fichier le demandait
    const s = await json<{ layers?: { id: string; type: string }[] }>(url);
    if (!Array.isArray(s?.layers)) throw new Error("style");
    return { style: JSON.stringify(s), avant: s.layers.find((l) => l.type === "symbol")?.id };
  });
  garde = { langue, mode, quand: Date.now(), lu };
  lu.catch(() => { garde = null; });
  return lu;
}
/** Une panne de l'hébergeur ne se redemande pas à chaque carte ouverte : on attend cinq minutes. */
export const refuserFond = () => { refus = Date.now(); garde = null; };
export const fondPossible = () => Boolean(CARTE_URL) && isOnline() && Date.now() - refus > ATTENTE_MS;
export const _oublierFond = () => { garde = null; refus = 0; };
/** `manque` : le fond ne vient pas (hors réseau, hébergeur muet). Il se redemande quand le réseau revient. */
export function useEtatFond(): { fond: Fond | null; manque: boolean } {
  const [etat, setEtat] = useState<{ fond: Fond | null; manque: boolean }>({ fond: null, manque: false }), enLigne = useOnline();
  useEffect(() => {
    let la = true;
    const rate = () => { if (la) setEtat((e) => (e.fond ? e : { fond: null, manque: true })); };
    if (fondPossible()) lireFond().then((fond) => { if (la) setEtat({ fond, manque: false }); }, () => { refuserFond(); rate(); }); else rate();
    return () => { la = false; };
  }, [enLigne]);
  return etat;
}
export const useFond = (): Fond | null => useEtatFond().fond;
