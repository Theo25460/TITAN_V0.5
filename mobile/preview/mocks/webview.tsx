/* Preview only: the browser has no isolated view of the phone. This one draws nothing and answers what the tree would: it is there, and the
   person touches the page asked for (#Adventure?courrier=plus&page=2). The real one is checked on a phone. */
import { createElement, forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { View, type ViewStyle } from "react-native";
import { MAGASIN, previewState } from "../state";

type Dit = (e: { nativeEvent: { data: string; url: string } }) => void;
/** The pictures of the stores: the real page of the game, in a frame that plays the phone's isolated view. It speaks before its own rules forbid any other script. */
const VraiJeu = forwardRef(function VraiJeu({ onMessage, source }: { onMessage: Dit; source: { html?: string } }, ref) {
  const cadre = useRef<HTMLIFrameElement>(null), dire = useRef(onMessage);
  dire.current = onMessage;
  useImperativeHandle(ref, () => ({
    injectJavaScript(code: string) {
      const lu = /JSON\.parse\(("[\s\S]*")\)\);true;$/.exec(code);
      if (lu) (cadre.current?.contentWindow as unknown as { TitanPont?: { recevoir?: (m: unknown) => void } })?.TitanPont?.recevoir?.(JSON.parse(JSON.parse(lu[1]!) as string));
    },
  }));
  useEffect(() => {
    const entendre = (e: MessageEvent) => { if (e.source === cadre.current?.contentWindow && typeof e.data?.titanJeu === "string") dire.current({ nativeEvent: { data: e.data.titanJeu, url: "about:blank" } }); };
    window.addEventListener("message", entendre);
    return () => window.removeEventListener("message", entendre);
  }, []);
  return createElement("iframe", { ref: cadre, style: { flex: 1, border: 0, width: "100%", height: "100%" }, srcDoc: `<!doctype html><script>window.ReactNativeWebView={postMessage:(t)=>parent.postMessage({titanJeu:t},"*")}</script>${source.html ?? ""}` });
});
const Muette = forwardRef(function Muette({ onMessage, style }: { onMessage: Dit; style: ViewStyle }, ref) {
  const dire = useRef(onMessage), fait = useRef(false);
  dire.current = onMessage;
  const parler = (type: string, corps: object = {}) => dire.current({ nativeEvent: { data: JSON.stringify({ titan: "titan-village", version: 1, type, ...corps }), url: "about:blank" } });
  useImperativeHandle(ref, () => ({
    injectJavaScript(code: string) {
      const m = JSON.parse(JSON.parse(/JSON\.parse\(("[\s\S]*")\)\);true;$/.exec(code)![1]!) as string) as { type: string; entree?: { souvenirs: { jour: string; page: boolean }[] } | null };
      if (m.type !== "souvenirs" || !m.entree || fait.current) return;
      fait.current = true;
      const jours = [...new Set(m.entree.souvenirs.filter((s) => s.page).map((s) => s.jour))].sort();
      setTimeout(() => { parler("arbre", { ouvert: true }); parler("page", { jour: jours[Math.min(jours.length, Number(previewState.params.page) || 1) - 1] }); }, 100);
    },
  }));
  useEffect(() => { const id = setTimeout(() => parler("pret"), 100); return () => clearTimeout(id); }, []);
  return <View style={style} />;
});
export const WebView = MAGASIN ? VraiJeu : Muette;
export type WebViewMessageEvent = Parameters<Dit>[0];
