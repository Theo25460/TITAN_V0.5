import { useEffect, useState } from "react";
import { View } from "react-native";
import { t } from "../i18n";
import { feuille } from "../theme/mode";
import { colors, radius, spaces } from "../theme/tokens";
import { Button } from "../ui/Button";
import { Txt } from "../ui/Txt";
import { Tap } from "./Pressable";

/* V1.5.3 mechanic of the Marées (map of currents), the Forge (order of pieces) or the Aurores (beacons to link), same view model
   as the website (core/web/adventure-campaigns.js). One token per slot; the answer stays local until it is sent, and the board
   starts from the last answer the server recorded, so a correction only changes what was wrong. */
export type MechanicAction = {
  kind: "solve"; primitive: "chart" | "sequence" | "link"; distinct: boolean; submit: string; note: string; incomplete: string; usedLabel: string;
  slots: { id: string; index: number; label: string; last: string | null; options: { id: string; label: string }[] }[];
};

export function boardText(a: MechanicAction, list: (string | null)[]) {
  const name = (i: number) => a.slots[i].options.find((o) => o.id === list[i])?.label ?? "—";
  if (a.primitive === "chart") return a.slots.map((s, i) => t("adventure.mechanic.chartSlot", { slot: s.label, token: name(i) })).join(", ");
  return a.slots.map((_, i) => (a.primitive === "sequence" ? `${i + 1}. ${name(i)}` : name(i))).join(", ");
}

/** One token of a slot, shared with the chronicles: a round button that is on or off. */
export function Token({ label, checked, used = false, disabled = false, onPress, accessibilityLabel, testID }: { label: string; checked: boolean; used?: boolean; disabled?: boolean; onPress: () => void; accessibilityLabel?: string; testID?: string }) {
  return (
    <Tap testID={testID} accessibilityRole="radio" accessibilityState={{ checked, disabled }} accessibilityLabel={accessibilityLabel ?? label} disabled={disabled} onPress={onPress} style={[styles.token, checked && styles.on, used && { opacity: 0.6 }]}>
      <Txt as="label" color={checked ? spaces.aventure.accent : colors.tx}>{label}</Txt>
    </Tap>
  );
}

export function AdventureMechanic({ action, busy, online, onSolve, resetKey }: {
  action: MechanicAction; busy: boolean; online: boolean; onSolve: (answer: string[]) => void; resetKey: string;
}) {
  const [list, setList] = useState<(string | null)[]>(action.slots.map((s) => s.last));
  const [hint, setHint] = useState("");
  // A new server answer (this device or another one) puts its last answer back on the board.
  useEffect(() => { setList(action.slots.map((s) => s.last)); setHint(""); }, [resetKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (i: number, id: string) => { setHint(""); setList((prev) => prev.map((x, k) => (k === i ? id : x))); };
  const submit = () => {
    if (list.some((x) => !x)) { setHint(action.incomplete); return; }
    onSolve(list as string[]);
  };
  return (
    <View testID={`mechanic-${action.primitive}`} style={{ gap: 16 }}>
      {action.slots.map((slot, i) => (
        <View key={slot.id} testID={`mechanic-slot-${slot.id}`} accessibilityRole="radiogroup" accessibilityLabel={slot.label} style={{ gap: 8 }}>
          <Txt as="row">{action.primitive === "chart" ? "" : `${slot.index}. `}{slot.label}</Txt>
          <View style={styles.tokens}>
            {slot.options.map((o) => {
              const used = action.distinct && list.some((x, k) => k !== i && x === o.id), label = `${o.label}${used ? ` (${action.usedLabel})` : ""}`;
              return <Token key={o.id} testID={`mechanic-${slot.id}-${o.id}`} label={label} checked={list[i] === o.id} used={used} disabled={busy} onPress={() => pick(i, o.id)} />;
            })}
          </View>
        </View>
      ))}
      <Txt as="secondary" testID="mechanic-board" accessibilityLiveRegion="polite">{t("adventure.meet.answer", { answer: boardText(action, list) })}</Txt>
      {hint ? <Txt as="secondary" tone="attention" testID="mechanic-incomplete" accessibilityRole="alert">{hint}</Txt> : null}
      <Button label={action.submit} onPress={submit} disabled={!online} loading={busy} />
    </View>
  );
}

const styles = feuille(() => ({
  tokens: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  token: { minHeight: 48, justifyContent: "center", paddingHorizontal: 16, paddingVertical: 8, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line3, overflow: "hidden" },
  on: { borderColor: spaces.aventure.accent, backgroundColor: spaces.aventure.soft },
}));
