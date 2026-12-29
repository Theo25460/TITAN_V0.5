/* Preview only: the browser has no isolated view of the phone. This one draws nothing and answers what the tree would: it is there, and the
   person touches the page asked for (#Adventure?courrier=plus&page=2). The real one is checked on a phone. */
import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { View, type ViewStyle } from "react-native";
import { previewState } from "../state";

type Dit = (e: { nativeEvent: { data: string; url: string } }) => void;
export const WebView = forwardRef(function WebView({ onMessage, style }: { onMessage: Dit; style: ViewStyle }, ref) {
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
export type WebViewMessageEvent = Parameters<Dit>[0];
