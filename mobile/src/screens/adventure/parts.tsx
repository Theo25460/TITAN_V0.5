/* The three shapes of an encounter: a step (a name, a few words), an answer to choose, and what the last answer changed. */
import { type ReactNode } from "react";
import { View } from "react-native";
import { Tap } from "../../components/Pressable";
import { useSpace } from "../../theme/space";
import { feuille } from "../../theme/mode";
import { colors, radius } from "../../theme/tokens";
import { Txt } from "../../ui/Txt";

export function Step({ title, text, children, testID }: { title: string; text?: string | null; children?: ReactNode; testID?: string }) {
  return (
    <View style={styles.step} testID={testID}>
      <Txt as="section">{title}</Txt>
      {text ? <Txt>{text}</Txt> : null}
      {children}
    </View>
  );
}

/** The whole card is the target. Without `onPress`, it is only read. */
export function Answer({ title, text, chosen = false, disabled = false, onPress, testID }: { title: string; text?: string | null; chosen?: boolean; disabled?: boolean; onPress?: () => void; testID?: string }) {
  const space = useSpace();
  const box = [styles.answer, chosen && { borderColor: space.accent }];
  const said = <><Txt as="row">{title}</Txt>{text ? <Txt as="secondary">{text}</Txt> : null}</>;
  if (!onPress) return <View style={box} testID={testID}>{said}</View>;
  return <Tap onPress={onPress} disabled={disabled} accessibilityLabel={text ? `${title}. ${text}` : title} accessibilityState={{ disabled, selected: chosen }} style={box} testID={testID}>{said}</Tap>;
}

/** What the server answered to the last gesture. */
export function Reply({ text, right = false, testID }: { text: string; right?: boolean; testID?: string }) {
  const space = useSpace();
  return <View style={[styles.reply, { borderLeftColor: right ? space.accent : colors.warn }]} testID={testID}><Txt accessibilityLiveRegion="polite">{text}</Txt></View>;
}

const styles = feuille(() => ({
  step: { gap: 12 },
  answer: { minHeight: 56, justifyContent: "center", gap: 4, paddingHorizontal: 16, paddingVertical: 12, borderRadius: radius.r2, borderWidth: 1, borderColor: colors.line3, overflow: "hidden" },
  reply: { borderLeftWidth: 4, paddingLeft: 12, paddingVertical: 4 },
}));
