import { useContext } from "react";
import { Text as RNText, type TextProps, type TextStyle, StyleSheet, useWindowDimensions } from "react-native";
import { useSpace } from "../theme/space";
import { colors, fonts, textStyles } from "../theme/tokens";
import { cap, InsetContext } from "../ui/Txt";

type Variant = "display" | "h1" | "h2" | "h3" | "title" | "body" | "bodyStrong" | "small" | "label" | "caption" | "eyebrow";
type Tone = "default" | "muted" | "faint" | "accent" | "amber" | "ok" | "warn" | "err" | "ink";

const tones = (): Record<Tone, string> => ({
  default: colors.tx,
  muted: colors.tx2,
  faint: colors.tx3,
  accent: colors.cy,
  amber: colors.am,
  ok: colors.ok,
  warn: colors.warn,
  err: colors.err,
  ink: colors.cyInk,
});

/* The names the older screens still use, on the scale of the charter (theme/tokens.ts, textStyles): no size is written here. */
const variants = StyleSheet.create<Record<Variant, TextStyle>>({
  display: textStyles.opening,
  h1: textStyles.screen,
  h2: textStyles.section,
  h3: textStyles.section,
  title: textStyles.button,
  body: textStyles.text,
  bodyStrong: textStyles.row,
  small: textStyles.secondary,
  label: textStyles.label,
  caption: { ...textStyles.legend, fontFamily: fonts.textSemi },
  eyebrow: textStyles.label,
});

const defaultTone: Partial<Record<Variant, Tone>> = { eyebrow: "muted", caption: "muted", small: "muted", label: "muted" };

/* The text follows the phone up to 200 %, as long as no word is cut in two. `beside`: what shares its line, in points (a mark, a switch, a chevron). */
export type TProps = TextProps & { variant?: Variant; tone?: Tone; center?: boolean; color?: string; beside?: number };

export function T({ variant = "body", tone, center, color, beside = 0, style, ...rest }: TProps) {
  const space = useSpace();
  const resolved = tone ?? defaultTone[variant] ?? "default";
  const isHeading = variant === "display" || variant === "h1" || variant === "h2" || variant === "h3";
  const { width, fontScale } = useWindowDimensions(), inset = useContext(InsetContext);
  const limit = fontScale > 1 ? Math.min(2, cap(rest.children, variants[variant] as { fontFamily: string; fontSize: number }, width, inset + beside)) : 2;
  return (
    <RNText
      accessibilityRole={isHeading ? "header" : undefined}
      maxFontSizeMultiplier={limit}
      {...rest}
      style={[variants[variant], { color: color ?? (resolved === "accent" ? space.accent : resolved === "ink" ? space.ink : tones()[resolved]) }, center && { textAlign: "center" }, style]}
    />
  );
}
