import { createContext, useContext, type ReactNode } from "react";
import { Text, useWindowDimensions, type TextProps } from "react-native";
import { useSpace } from "../theme/space";
import { colors, layout, textStyles } from "../theme/tokens";
import { textChildren } from "./keepTogether";

export type TxtStyle = keyof typeof textStyles;
export type Tone = "default" | "secondary" | "space" | "error" | "attention" | "ink";
/** The ink of a coloured block: every text laid on it takes this colour. */
export const InkContext = createContext<string | null>(null);
const HEADERS: readonly TxtStyle[] = ["screen", "opening", "section"];

/** Above this setting of the phone, what stood side by side goes one under the other. */
export const LARGE = 1.3;
/** Widest letter on average in a word of the app, in em, measured in its fonts for the three languages. */
const LETTER = { title: 0.62, figure: 0.49, text: 0.69 };
/** How far a text may grow before its longest word no longer fits in `room` points: beyond, the phone would cut the word in two. */
export function growth(children: ReactNode, fontSize: number, room: number, face: keyof typeof LETTER = "text") {
  const pieces = Array.isArray(children) ? children : [children];
  const longest = Math.max(1, ...pieces.flatMap((p) => (typeof p === "string" ? p.split(/[ \n-]+/).map((w) => w.length) : [])));
  return room / (longest * fontSize * LETTER[face]);
}
export const fits = (as: TxtStyle, children: ReactNode, room: number) =>
  growth(children, textStyles[as].fontSize, room, HEADERS.includes(as) ? "title" : as.startsWith("figure") ? "figure" : "text");
/** The same for a text on its own line. Except for the title of a screen, a mark, a cross or a chevron often shares the line. */
const widest = (as: TxtStyle, children: ReactNode, width: number) =>
  Math.max(1, fits(as, children, width - 2 * layout.margin - (as === "screen" || as === "opening" || as.startsWith("figure") ? 0 : 72)));

/** One of the text styles of the charter (design/jetons.json) and nothing else: a screen never writes a size or a weight.
    The text follows the phone's setting up to its largest size, as long as no word is cut; the very large figures stop at +30 %. */
export function Txt({ as = "text", tone, color, center, style, children, ...rest }: TextProps & { as?: TxtStyle; tone?: Tone; color?: string; center?: boolean }) {
  const space = useSpace();
  const block = useContext(InkContext);
  const { maxScale, ...face } = textStyles[as] as (typeof textStyles)[TxtStyle] & { maxScale?: number };
  const { width, fontScale } = useWindowDimensions();
  const said = textChildren(children);
  const quiet = as === "secondary" || as === "legend";
  const ink = { default: colors.tx, secondary: colors.tx2, space: space.accent, error: colors.err, attention: colors.warn, ink: space.ink }[tone ?? (quiet ? "secondary" : "default")];
  return (
    <Text
      accessibilityRole={HEADERS.includes(as) ? "header" : undefined}
      maxFontSizeMultiplier={maxScale ?? (fontScale > LARGE ? widest(as, said, width) : undefined)}
      {...rest}
      style={[face, as.startsWith("figure") && { fontVariant: ["tabular-nums"] }, { color: color ?? block ?? ink }, center && { textAlign: "center" }, style]}
    >
      {said}
    </Text>
  );
}

/** A figure and its unit, half its size: « 11,3 km ». Read as one text. */
export function Figure({ value, unit, size = "row", color }: { value: string; unit?: string; size?: "row" | "mid" | "big" | "huge"; color?: string }) {
  const as = ({ row: "figureRow", mid: "figureMid", big: "figureBig", huge: "figureHuge" } as const)[size];
  const small = ({ row: "secondary", mid: "section", big: "section", huge: "screen" } as const)[size];
  return (
    <Txt as={as} color={color}>
      {value}
      {unit ? <Txt as={small} color={color} tone="default" accessibilityRole="text">{`\u00a0${unit}`}</Txt> : null}
    </Txt>
  );
}
