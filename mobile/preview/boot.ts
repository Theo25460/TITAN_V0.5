/* Preview only: `&lang=en` or `&lang=de` in the URL hash opens the screen in that language (C2 captures). Imported first. */
import { AccessibilityInfo, Dimensions, Keyboard, StyleSheet, Text, TextInput, type TextProps } from "react-native";
import { setLocaleForTests, type Locale } from "../src/i18n";

const hash = typeof window !== "undefined" ? decodeURIComponent(window.location.hash) : "";
const lang = (hash.match(/[?&]lang=(fr|en|de)\b/) || [])[1] as Locale | undefined;
setLocaleForTests(lang ?? "fr");

/* `&texte=1.6` : the layout answers to a larger text setting of the phone, which react-native-web always reports as 1. */
const scale = Number((hash.match(/[?&]texte=([\d.]+)/) || [])[1]);
if (scale > 1) {
  const get = Dimensions.get.bind(Dimensions);
  Dimensions.get = (dim) => ({ ...get(dim), fontScale: scale });
  // The letters grow too, up to the limit each text sets, as a phone does.
  type Drawn = { render: (props: TextProps, ref: unknown) => unknown };
  for (const part of [Text, TextInput] as unknown as Drawn[]) {
    const draw = part.render;
    part.render = (props, ref) => {
      const { fontSize, lineHeight } = StyleSheet.flatten(props.style) ?? {}, by = Math.min(scale, props.maxFontSizeMultiplier || scale);
      return draw({ ...props, style: [props.style, fontSize ? { fontSize: fontSize * by } : null, lineHeight ? { lineHeight: lineHeight * by } : null] }, ref);
    };
  }
}

/* `&clavier=260` : a keyboard that takes these points at the bottom while a field has the focus, as on a phone. */
const keyboard = Number((hash.match(/[?&]clavier=(\d+)/) || [])[1]);
if (keyboard > 0) {
  const heard: [string, () => void][] = [];
  (Keyboard as unknown as { addListener: unknown }).addListener = (name: string, f: () => void) => { heard.push([name, f]); return { remove: () => {} }; };
  const say = (name: string) => heard.forEach(([n, f]) => { if (n === name) f(); });
  document.addEventListener("focusin", (e) => {
    if (!(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) return;
    document.getElementById("root")!.style.cssText += `;height:${window.innerHeight - keyboard}px;flex:none`;
    document.body.style.background = "#2c3440";
    say("keyboardDidShow");
  });
}

/* react-native-web always answers that a screen reader is on; the preview is the screen of a person who sees it. */
AccessibilityInfo.isScreenReaderEnabled = async () => false;

/* react-native-web has no such reading: a message then stays its own time. */
const reader = AccessibilityInfo as unknown as { getRecommendedTimeoutMillis?: (ms: number) => Promise<number> };
reader.getRecommendedTimeoutMillis ??= async (ms) => ms;
