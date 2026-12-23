import { createContext, useContext } from "react";
import { Text, type TextProps } from "react-native";
import { useSpace } from "../theme/space";
import { colors, textStyles } from "../theme/tokens";
import { textChildren } from "./keepTogether";

export type TxtStyle = keyof typeof textStyles;
export type Tone = "default" | "secondary" | "space" | "error" | "attention" | "ink";
/** The ink of a coloured block: every text laid on it takes this colour. */
export const InkContext = createContext<string | null>(null);
const HEADERS: readonly TxtStyle[] = ["screen", "opening", "section"];

/** One of the text styles of the charter (design/jetons.json) and nothing else: a screen never writes a size or a weight.
    The text follows the phone's setting up to its largest size; only the very large figures stop at +30 %. */
export function Txt({ as = "text", tone, color, center, style, children, ...rest }: TextProps & { as?: TxtStyle; tone?: Tone; color?: string; center?: boolean }) {
  const space = useSpace();
  const block = useContext(InkContext);
  const { maxScale, ...face } = textStyles[as] as (typeof textStyles)[TxtStyle] & { maxScale?: number };
  const quiet = as === "secondary" || as === "legend";
  const ink = { default: colors.tx, secondary: colors.tx2, space: space.accent, error: colors.err, attention: colors.warn, ink: space.ink }[tone ?? (quiet ? "secondary" : "default")];
  return (
    <Text
      accessibilityRole={HEADERS.includes(as) ? "header" : undefined}
      maxFontSizeMultiplier={maxScale}
      {...rest}
      style={[face, as.startsWith("figure") && { fontVariant: ["tabular-nums"] }, { color: color ?? block ?? ink }, center && { textAlign: "center" }, style]}
    >
      {textChildren(children)}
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
