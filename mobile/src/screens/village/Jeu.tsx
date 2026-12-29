/* The village game in its isolated web view: the one exception to « no web page in the application » (AGENTS.md), for the game and nothing else.
   Everything it is made of is in the application (core/villageJeu.generated.ts): one text, no file, no address. It cannot go anywhere, open
   anything, store anything or reach the network, and it never receives the account, the session or a health value. What it says is held as hostile
   and read by js/core/village-messages.js, as on the website. If it does not answer, breaks or tries to leave, `onPanne`: the list takes over. */
import { useCallback, useEffect, useMemo, useRef } from "react";
import { StyleSheet } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { VillageMessages, type VillageMessage } from "../../core/village";
import { VILLAGE_JEU } from "../../core/villageJeu.generated";
import { colors } from "../../theme/tokens";

const ATTENTE = 12_000;
/** A list, never the word alone: the library puts it in a list on iPhone only, and Android stops the whole application on a word. */
const AUCUN: "none"[] = ["none"];
/** A page without an address: what the two systems call a text shown from memory. Anything else is not our game. */
const SANS_ADRESSE = /^(?:null|about:blank|data:text\/html[^/]*)?$/;
export type JeuDit = Exclude<VillageMessage, { type: "pret" } | { type: "panne" }>;
export type Dire = (type: "etat" | "refus", corps: object) => void;

export function JeuVillage({ titre, etat, onDit, onPanne, page = VILLAGE_JEU }: { /** Tests only: a page that tries to get out (demo/village.ts). */ page?: string; titre: string; /** What the game shows. The same object is not sent twice. */ etat: object; onDit: (m: JeuDit, dire: Dire) => void; onPanne: () => void }) {
  const vue = useRef<WebView>(null), pret = useRef(false), passe = useRef(VillageMessages.debit()), dernier = useRef(etat), panne = useRef(onPanne);
  const source = useMemo(() => ({ html: page }), [page]);
  panne.current = onPanne;
  dernier.current = etat;
  // The text is data, quoted twice: nothing in it can be read as code.
  const dire = useCallback<Dire>((type, corps) => vue.current?.injectJavaScript(`window.TitanPont&&TitanPont.recevoir&&TitanPont.recevoir(JSON.parse(${JSON.stringify(JSON.stringify(VillageMessages.ecrire(type, corps)))}));true;`), []);
  useEffect(() => {
    const minuterie = setTimeout(() => { if (!pret.current) panne.current(); }, ATTENTE);
    return () => clearTimeout(minuterie);
  }, []);
  useEffect(() => { if (pret.current) dire("etat", etat); }, [etat, dire]);
  function entendre({ nativeEvent: { data, url } }: WebViewMessageEvent) {
    if (typeof data !== "string" || data.length > 4000 || !SANS_ADRESSE.test(url ?? "")) return;
    let lu: unknown;
    try { lu = JSON.parse(data); } catch { return; }
    const m = VillageMessages.lire(lu);
    if (!m || !passe.current(performance.now())) return;
    if (m.type === "pret") { pret.current = true; dire("etat", dernier.current); return; }
    if (m.type === "panne") return onPanne();
    if (pret.current) onDit(m, dire);
  }
  const fini = () => panne.current();
  return (
    <WebView ref={vue} testID="village-jeu" accessibilityLabel={titre} style={styles.jeu} containerStyle={styles.jeu} source={source} onMessage={entendre}
      // « * » on purpose: outside its list this component opens a link in the phone's browser. Here every address is asked to us, and refused.
      originWhitelist={["*"]} onShouldStartLoadWithRequest={(r) => SANS_ADRESSE.test(r.url)} onLoadStart={(e) => { if (!SANS_ADRESSE.test(e.nativeEvent.url)) fini(); }}
      setSupportMultipleWindows onOpenWindow={() => undefined} javaScriptCanOpenWindowsAutomatically={false} allowsLinkPreview={false} dataDetectorTypes={AUCUN}
      incognito cacheEnabled={false} domStorageEnabled={false} sharedCookiesEnabled={false} thirdPartyCookiesEnabled={false}
      allowFileAccess={false} allowFileAccessFromFileURLs={false} allowUniversalAccessFromFileURLs={false} mixedContentMode="never" geolocationEnabled={false} mediaCapturePermissionGrantType="deny" webviewDebuggingEnabled={false}
      saveFormDataDisabled bounces={false} overScrollMode="never" scrollEnabled={false} setBuiltInZoomControls={false} textZoom={100} hideKeyboardAccessoryView
      onError={fini} onHttpError={fini} onRenderProcessGone={fini} onContentProcessDidTerminate={fini} />
  );
}
const styles = StyleSheet.create({ jeu: { flex: 1, backgroundColor: colors.bg } });
