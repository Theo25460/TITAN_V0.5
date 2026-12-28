import { useCallback, useContext } from "react";
import { View } from "react-native";
import { ToastContext } from "../components/Toast";
import { feuille } from "../theme/mode";
import { colors, radius, space } from "../theme/tokens";
import { Button } from "./Button";
import { Txt } from "./Txt";

/** One sentence and, when it helps, one action. */
export type Message = { text: string; action?: { label: string; onPress: () => void } };

/** Shows a short message above the tab bar for five seconds. One at a time: it shares the place of the older messages. */
export function useMessage() {
  const show = useContext(ToastContext);
  return useCallback((m: Message) => show({ kind: "info", title: m.text, action: m.action, short: true }), [show]);
}

export function MessageView({ text, action, onDone }: Message & { onDone: () => void }) {
  return (
    <View style={styles.message}>
      <Txt as="row" style={{ flex: 1, paddingVertical: 10 }}>{text}</Txt>
      {action ? <Button kind="text" label={action.label} testID="toast-action" onPress={() => { action.onPress(); onDone(); }} /> : null}
    </View>
  );
}

const styles = feuille(() => ({
  message: { flexDirection: "row", alignItems: "center", gap: space.s2, minHeight: 56, paddingLeft: 16, paddingRight: 8, borderRadius: radius.r2, backgroundColor: colors.bg4 },
}));
