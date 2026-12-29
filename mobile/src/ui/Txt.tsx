import { createContext, useContext, type ReactNode } from "react";
import { Text, useWindowDimensions, type TextProps } from "react-native";
import { useSpace } from "../theme/space";
import { colors, layout, textStyles } from "../theme/tokens";
import { textChildren } from "./keepTogether";
import { familyOf, wordWidth } from "./letters";

export type TxtStyle = keyof typeof textStyles;
export type Tone = "default" | "secondary" | "space" | "error" | "attention" | "ink";
/** The ink of a coloured block: every text laid on it takes this colour. */
export const InkContext = createContext<string | null>(null);
/** The points a block keeps on its two sides: its texts have that much less room to grow. */
export const InsetContext = createContext(0);
const HEADERS: readonly TxtStyle[] = ["screen", "opening", "section"];

/** Above this setting of the phone, what stood side by side goes one under the other. */
export const LARGE = 1.3;
type Face = { fontFamily: string; fontSize: number };
/** How far a text may grow before its longest word no longer fits in `room` points: beyond, the phone would cut the word in two. */
export function growth(children: ReactNode, { fontFamily, fontSize }: Face, room: number) {
  const pieces = Array.isArray(children) ? children : [children], family = familyOf(fontFamily);
  const longest = Math.max(0.3, ...pieces.flatMap((p) => (typeof p === "string" ? p.split(/[ \n-]+/).map((w) => wordWidth(w, family)) : [])));
  return room / (longest * fontSize);
}
/** The points a text takes when it stays on one line, and those of its longest word, at the size of the phone's setting. */
export const lineOf = (as: TxtStyle, text: string, scale = 1) => wordWidth(text.replace(/\s/g, "\u00a0"), familyOf(textStyles[as].fontFamily)) * textStyles[as].fontSize * scale;
export const wordOf = (as: TxtStyle, text: string, scale = 1) => Math.max(0, ...text.split(/[ \n-]+/).map((w) => lineOf(as, w, scale)));
export const fits = (as: TxtStyle, children: ReactNode, room: number) => growth(children, textStyles[as], room);
/** The largest scale of a text: its longest word keeps to its line, so it may stop growing there. It is the same at every setting of the
    phone: a person who asks for more never receives less. `beside`: the points a mark, a switch or a chevron takes on the same line, said
    by the row that puts it there. */
export const cap = (children: ReactNode, face: Face, width: number, beside = 0) => Math.max(1, growth(children, face, width - 2 * layout.margin - beside));
export const capOf = (as: TxtStyle, children: ReactNode, width: number, beside = 0) => cap(children, textStyles[as], width, beside);

/** One of the text styles of the charter (design/jetons.json) and nothing else: a screen never writes a size or a weight.
    The text follows the phone's setting up to its largest size, as long as no word is cut; the very large figures stop at +30 %. */
export function Txt({ as = "text", tone, color, center, beside = 0, style, children, ...rest }: TextProps & { as?: TxtStyle; tone?: Tone; color?: string; center?: boolean; /** What shares its line, in points. */ beside?: number }) {
  const space = useSpace();
  const block = useContext(InkContext), inset = useContext(InsetContext);
  const { maxScale, ...face } = textStyles[as] as (typeof textStyles)[TxtStyle] & { maxScale?: number };
  const { width, fontScale } = useWindowDimensions();
  const said = textChildren(children);
  const quiet = as === "secondary" || as === "legend";
  const ink = { default: colors.tx, secondary: colors.tx2, space: space.accent, error: colors.err, attention: colors.warn, ink: space.ink }[tone ?? (quiet ? "secondary" : "default")];
  return (
    <Text
      accessibilityRole={HEADERS.includes(as) ? "header" : undefined}
      maxFontSizeMultiplier={maxScale ?? (fontScale > 1 ? capOf(as, said, width, inset + beside) : undefined)}
      {...rest}
      style={[face, as.startsWith("figure") && { fontVariant: ["tabular-nums"] }, { color: color ?? block ?? ink }, center && { textAlign: "center" }, style]}
    >
      {said}
    </Text>
  );
}

/** A figure and its unit, half its size: « 11,3 km ». Read as one text. A long unit (« Schritte ») may go under the figure, whole. */
export function Figure({ value, unit, size = "row", color }: { value: string; unit?: string; size?: "row" | "mid" | "big" | "huge" | "giant"; color?: string }) {
  const as = ({ row: "figureRow", mid: "figureMid", big: "figureBig", huge: "figureHuge", giant: "figureGiant" } as const)[size];
  const small = ({ row: "secondary", mid: "section", big: "section", huge: "screen", giant: "screen" } as const)[size];
  return (
    <Txt as={as} color={color}>
      {value}
      {unit ? <Txt as={small} color={color} tone="default" accessibilityRole="text">{`${unit.length > 5 ? " " : "\u00a0"}${unit}`}</Txt> : null}
    </Txt>
  );
}
