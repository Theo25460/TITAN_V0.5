import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { t, useLocale } from "../i18n";
import { colors, space } from "../theme/tokens";
import { Card } from "./Card";
import { Icon } from "./Icon";
import { Tap } from "./Pressable";
import { T } from "./Text";

/** The few words of the adventure, in the order a session meets them (V12-35). Short on purpose: a reminder under a tap, not a second tutorial.
    Each entry reads its text when it is used, so a language change applies (the list itself keeps its order and its length). */
const WORD_KEYS = [
  ["adventure.help.session", "adventure.help.sessionText"],
  ["adventure.help.chapter", "adventure.help.chapterText"],
  ["adventure.help.beacon", "adventure.help.beaconText"],
  ["adventure.help.guardian", "adventure.help.guardianText"],
  ["adventure.help.rest", "adventure.help.restText"],
] as const;
export const ADVENTURE_WORDS: readonly { readonly word: string; readonly text: string }[] = WORD_KEYS.map(([word, text]) => ({
  get word() { return t(word); },
  get text() { return t(text); },
}));

export function AdventureHelp() {
  useLocale();
  const [open, setOpen] = useState(false);
  return (
    <Card tone="flat" style={{ gap: space.s3 }} testID="adventure-help">
      <Tap onPress={() => setOpen((o) => !o)} accessibilityLabel={t("adventure.help.title")} accessibilityState={{ expanded: open }} accessibilityHint={t("adventure.help.hint")} style={styles.head} testID="adventure-help-toggle">
        <Icon name="help" size={20} color={colors.cy} />
        <T variant="bodyStrong" style={{ flex: 1 }}>
          {t("adventure.help.title")}
        </T>
        <Icon name={open ? "chevronDown" : "chevron"} size={18} color={colors.tx3} />
      </Tap>
      {open ? (
        <View style={{ gap: space.s2 }}>
          {ADVENTURE_WORDS.map((w) => (
            <T key={w.word} variant="small">
              <T variant="small" tone="accent" style={{ fontWeight: "700" }}>
                {w.word} ·{" "}
              </T>
              {w.text}
            </T>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: space.s3, minHeight: 48, margin: -space.s2, padding: space.s2, borderRadius: 12 },
});
