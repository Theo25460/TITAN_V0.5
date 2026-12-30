/* The village game in its isolated web view: the one exception to « no web page in the application » (AGENTS.md), for the game and nothing else.
   Everything it is made of is in the application (assets/village): we read the files and hand it their content. It cannot go anywhere, open
   anything, store anything or reach the network, and it never receives the account, the session or a health value. What it says is held as hostile
   and read by js/core/village-messages.js, as on the website. If it does not answer, breaks or tries to leave, `onPanne`: the list takes over. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BackHandler, StyleSheet, View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { VillageMessages, type VillageMessage, type VillageSouvenirs } from "../../core/village";
import { colors } from "../../theme/tokens";
import { adressePage, lireDonnees, lirePage } from "./fichiers";

/** Its page must introduce itself, then the village must be on the screen: a modest phone needs time to draw it, never this much. */
const ATTENTE = 12_000, DEBOUT = 60_000;
/** A list, never the word alone: the library puts it in a list on iPhone only, and Android stops the whole application on a word. */
const AUCUN: "none"[] = ["none"];
/** A page without an address: what the two systems call a text shown from memory. Anything else is not our game. */
const SANS_ADRESSE = /^(?:null|about:blank|data:text\/html[^/]*)?$/;
/** What Android says of a message from a page read in the application: where it comes from, never its address. */
const ORIGINE = /^(?:null|file:\/\/\/?)$/;
/** MESURE : ce que la page fait entre ses données et « debout ». */
const SONDE = `(() => { if (window.__T) return; const P = WebGL2RenderingContext.prototype, T = window.__T = { dessin: 0, j: 0, ms: {}, n: {} };
  for (const k of ["compileShader", "linkProgram", "getProgramParameter", "getShaderParameter", "getProgramInfoLog", "getShaderInfoLog", "getUniformLocation", "getActiveUniform", "compressedTexSubImage2D", "compressedTexImage2D", "texSubImage2D", "texImage2D", "bufferData", "readPixels", "drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced", "getError", "clear", "blitFramebuffer"]) {
    const f = P[k]; if (!f) continue; P[k] = function (...a) { const d = performance.now(); if (!T.dessin && k.startsWith("draw")) T.dessin = Date.now(); const r = f.apply(this, a); T.ms[k] = (T.ms[k] || 0) + performance.now() - d; T.n[k] = (T.n[k] || 0) + 1; return r; }; }
  const v = setInterval(() => { if (window.J) { T.j = Date.now(); clearInterval(v); } }, 50); })();true;`;
const RAPPORT = `(() => { const T = window.__T; window.ReactNativeWebView.postMessage("TEMPS:" + JSON.stringify({ dessin: T.dessin, j: T.j, gl: Object.keys(T.ms).filter((k) => T.ms[k] > 100).map((k) => k + "x" + T.n[k] + "=" + Math.round(T.ms[k])).join(",") })); })();true;`;
export type JeuDit = Exclude<VillageMessage, { type: "pret" } | { type: "besoin" } | { type: "recu" } | { type: "debout" } | { type: "panne" }>;
export type Dire = (type: "etat" | "refus" | "parole" | "souvenirs", corps: object) => void;

/** The memory tree in the same view: over the game, or alone (`seul`), and then the view receives neither the game's data nor the village. */
export type Arbre = { entree: VillageSouvenirs; calme: boolean; /** With a screen reader: its list at once. */ liste: boolean; seul: boolean };
export function JeuVillage({ titre, etat, arbre = null, onDit, onPanne, onArbreRate, onDebout, page, essai, patience = DEBOUT, temps }: { /** MESURE */ temps?: (quoi: string) => void; /** Tests only: an emulator draws without a graphics card; there, how long the village takes is written down, not judged (demo/Village.tsx). */ patience?: number; /** Tests only: what a hostile page would try, run inside the real one, which then receives nothing (demo/Village.tsx). */ essai?: string; arbre?: Arbre | null; /** The tree did not open in time, or the person went back before (`retour`); the game itself is fine. */ onArbreRate?: (retour?: boolean) => void; /** Tests only: a page that tries to get out (demo/village.ts). */ page?: string; titre: string; /** What the game shows. The same object is not sent twice. */ etat: object; onDit: (m: JeuDit, dire: Dire) => void; onPanne: () => void; /** The village is on the screen, with the buildings this version draws. */ onDebout?: (dessine: string[], /** Since the last of its data, in ms: what `DEBOUT` limits. */ apres: number) => void }) {
  const vue = useRef<WebView>(null), pret = useRef(false), passe = useRef(VillageMessages.debit()), dernier = useRef(etat), panne = useRef(onPanne);
  const [html, setHtml] = useState(page), [adresse] = useState(() => (page === undefined ? adressePage() : null)), source = useMemo(() => (adresse ? { uri: adresse } : { html: html ?? "" }), [adresse, html]), minuterie = useRef<ReturnType<typeof setTimeout>>(undefined), la = useRef(true);
  const seul = arbre?.seul === true, porte = useRef(arbre), rate = useRef(onArbreRate), arbreLa = useRef(false), plante = useRef(false), attente = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** Said by the game once a slice of its data has arrived. */
  const suite = useRef<() => void>(undefined);
  porte.current = arbre;
  rate.current = onArbreRate;
  panne.current = onPanne;
  dernier.current = etat;
  // The text is data, quoted twice: nothing in it can be read as code.
  const envoyer = useCallback((type: string, corps: object) => vue.current?.injectJavaScript(`window.TitanPont&&TitanPont.recevoir&&TitanPont.recevoir(JSON.parse(${JSON.stringify(JSON.stringify(VillageMessages.ecrire(type, corps)))}));true;`), []), dire: Dire = envoyer;
  /** What a gesture did is told once: a later state (the mail of the day, a calmer phone) must not play the same attack again. */
  const dits = useRef<unknown>(undefined), direEtat = useCallback((e: { evenements?: unknown }) => { envoyer("etat", e.evenements === dits.current ? { ...e, evenements: [] } : e); dits.current = e.evenements; }, [envoyer]);
  const ne = useRef(Date.now()), noter = (quoi: string, quand = Date.now()) => temps?.(`${quoi}=${((quand - ne.current) / 1000).toFixed(1)}`);
  const depuis = useRef(0), attendre = useCallback((ms: number) => { depuis.current = Date.now(); clearTimeout(minuterie.current); minuterie.current = setTimeout(() => panne.current(), ms); }, []);
  useEffect(() => {
    la.current = true;
    attendre(ATTENTE);
    if (page === undefined && !adresse) lirePage().then((t) => { if (la.current) { attendre(ATTENTE); setHtml(t); } }).catch(() => { if (la.current) panne.current(); });
    return () => { la.current = false; clearTimeout(minuterie.current); suite.current?.(); };
  }, [attendre, page, adresse]);
  /** The web view reaches no file: its data goes to it from here, one slice at a time: the base, then the parts it asks for. Once the village stands, a missing part is only missing. */
  const file = useRef<Promise<void>>(undefined), debout = useRef(false);
  const lire = (lot?: string) => {
    if (!debout.current) attendre(patience);
    const de = Date.now();
    return lireDonnees((octets) => new Promise<void>((arrive) => { suite.current = arrive; envoyer("donnees", { ...(lot && { lot }), octets }); }), () => la.current, lot)
      .then(() => { if (la.current) { noter(`${lot ?? "base"}+${((Date.now() - de) / 1000).toFixed(1)}`); if (!debout.current) attendre(patience); envoyer("donnees", { ...(lot && { lot }), fin: true }); } });
  };
  const nourrir = () => { file.current = lire().catch(() => { if (la.current) panne.current(); }); };
  const apporter = (lots: string[]) => { for (const lot of lots) file.current = file.current?.then(() => (la.current ? lire(lot).catch(() => { if (la.current) envoyer("donnees", { lot, absent: true }); }) : undefined)); };
  useEffect(() => { if (pret.current && !seul) direEtat(etat); }, [etat, direEtat, seul]);
  /** Sent when the person enters, then at each change of the journal: the tree keeps its place and its open memory. */
  const planter = useCallback(() => {
    const a = porte.current;
    if (!pret.current) return;
    if (a) envoyer("souvenirs", { entree: a.entree, calme: a.calme, liste: a.liste }); else if (plante.current) envoyer("souvenirs", { entree: null });
    plante.current = !!a;
  }, [envoyer]);
  useEffect(planter, [arbre, planter]);
  const ouvert = !!arbre;
  useEffect(() => {
    if (!ouvert) return;
    arbreLa.current = false;
    if (!seul) attente.current = setTimeout(() => rate.current?.(), ATTENTE);
    // Android's back button closes the open memory, then the tree. Before it is there, it gives up.
    const back = BackHandler.addEventListener("hardwareBackPress", () => { if (arbreLa.current) envoyer("retour", {}); else rate.current?.(true); return true; });
    return () => { clearTimeout(attente.current); back.remove(); };
  }, [ouvert, seul, envoyer]);
  /** Our page and nothing else: the text without an address, or this one file of the application. */
  const chezNous = (url?: string) => (adresse ? url === adresse : SANS_ADRESSE.test(url ?? ""));
  function entendre({ nativeEvent: { data, url } }: WebViewMessageEvent) {
    if (temps && typeof data === "string" && data.startsWith("TEMPS:")) { const r = JSON.parse(data.slice(6)) as { dessin: number; j: number; gl: string }; noter("dessin", r.dessin); noter("jeu", r.j); temps(`gl:${r.gl}`); temps("fini"); return; }
    if (typeof data !== "string" || data.length > 4000 || !(chezNous(url) || (adresse && ORIGINE.test(url ?? "")))) return;
    let lu: unknown;
    try { lu = JSON.parse(data); } catch { return; }
    const m = VillageMessages.lire(lu);
    if (m?.type === "recu") { const arrive = suite.current; suite.current = undefined; return arrive?.(); } // one per slice, nothing without a slice
    if (!m || !passe.current(performance.now())) return;
    if (m.type === "pret") { if (!pret.current) { pret.current = true; if (temps) { noter("page"); vue.current?.injectJavaScript(SONDE); } if (essai) { vue.current?.injectJavaScript(`${essai};true;`); return; } if (porte.current?.seul) attendre(ATTENTE); else { direEtat(dernier.current); nourrir(); } planter(); } return; }
    if (m.type === "besoin") return apporter(m.lots);
    if (m.type === "debout") { if (temps && !debout.current) { noter("debout"); vue.current?.injectJavaScript(RAPPORT); } debout.current = true; clearTimeout(minuterie.current); onDebout?.(m.dessine, Date.now() - depuis.current); return; }
    if (m.type === "panne") return onPanne();
    if (!pret.current) return;
    if (m.type === "arbre" && m.ouvert) { arbreLa.current = true; clearTimeout(attente.current); if (seul) clearTimeout(minuterie.current); }
    onDit(m, dire);
  }
  const fini = () => panne.current();
  if (html === undefined && !adresse) return <View style={styles.jeu} testID="village-attente" accessibilityState={{ busy: true }} />;
  return (
    <WebView ref={vue} testID="village-jeu" accessibilityLabel={titre} style={styles.jeu} containerStyle={styles.jeu} source={source} onMessage={entendre}
      // « * » on purpose: outside its list this component opens a link in the phone's browser. Here every address is asked to us, and refused.
      originWhitelist={["*"]} onShouldStartLoadWithRequest={(r) => chezNous(r.url)} onLoadStart={(e) => { if (!chezNous(e.nativeEvent.url)) fini(); }}
      setSupportMultipleWindows onOpenWindow={() => undefined} javaScriptCanOpenWindowsAutomatically={false} allowsLinkPreview={false} dataDetectorTypes={AUCUN}
      incognito cacheEnabled={false} domStorageEnabled={false} sharedCookiesEnabled={false} thirdPartyCookiesEnabled={false}
      allowFileAccess={false} allowFileAccessFromFileURLs={false} allowUniversalAccessFromFileURLs={false} mixedContentMode="never" geolocationEnabled={false} mediaCapturePermissionGrantType="deny" webviewDebuggingEnabled={false}
      saveFormDataDisabled bounces={false} overScrollMode="never" scrollEnabled={false} setBuiltInZoomControls={false} textZoom={100} hideKeyboardAccessoryView
      onError={fini} onHttpError={fini} onRenderProcessGone={fini} onContentProcessDidTerminate={fini} />
  );
}
const styles = StyleSheet.create({ jeu: { flex: 1, backgroundColor: colors.bg } });
