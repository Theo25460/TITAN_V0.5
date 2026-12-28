/* The rest between two sets (SEA-09): it starts when a set is ticked and stays at the bottom of the screen, whatever is scrolled.
   The phone says its end even when it is locked (AUD-28). Nothing of it is stored. */
import { useCallback, useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { t } from "../../i18n";
import { haptic } from "../../lib/haptics";
import { cancelRestEnd, scheduleRestEnd } from "../../lib/restNotify";
import { adjustRest, restDone, restLabel, restLeft, startRest, type RestState } from "../../lib/restTimer";
import { feuille } from "../../theme/mode";
import { colors, layout, radius } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { Txt } from "../../ui/Txt";

export type Rest = { state: RestState; start: (seconds: number) => void; add: (seconds: number) => void; stop: () => void };

export function useRest(): Rest {
  const [state, setState] = useState<RestState>(null);
  // AUD-28: every change of the rest moves (or cancels) its end-of-rest notification.
  const set = useCallback((r: RestState) => {
    setState(r);
    if (r) void scheduleRestEnd(r.endsAt);
    else void cancelRestEnd();
  }, []);
  useEffect(() => () => void cancelRestEnd(), []);
  return useMemo(() => ({ state, start: (seconds) => set(startRest(Date.now(), seconds)), add: (seconds) => set(adjustRest(state, Date.now(), seconds)), stop: () => set(null) }), [state, set]);
}

export function RestBar({ rest }: { rest: Rest }) {
  const { state, stop } = rest;
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!state) return;
    setNow(Date.now());
    const id = setInterval(() => {
      const at = Date.now();
      setNow(at);
      if (restDone(state, at)) {
        haptic("success");
        stop();
      }
    }, 250);
    return () => clearInterval(id);
  }, [state, stop]);
  if (!state) return null;
  const left = restLeft(state, now);
  return (
    <View style={styles.bar} testID="rest">
      <View style={styles.time} accessible accessibilityRole="timer" accessibilityLabel={t("session.exEditor.restLeftA11y", { count: left })}>
        <Txt>{t("entry.sets.rest")}</Txt>
        <Txt as="section" testID="rest-left">{restLabel(left)}</Txt>
      </View>
      <Button kind="text" label="−15 s" accessibilityLabel={t("entry.sets.restLess")} onPress={() => rest.add(-15)} testID="rest-less" />
      <Button kind="text" label="+15 s" accessibilityLabel={t("entry.sets.restMore")} onPress={() => rest.add(15)} testID="rest-more" />
    </View>
  );
}

const styles = feuille(() => ({
  bar: { flexDirection: "row", alignItems: "center", minHeight: layout.tableRow, paddingLeft: 16, paddingRight: 4, borderRadius: radius.r2, backgroundColor: colors.bg2 },
  time: { flex: 1, flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", columnGap: 10 },
}));
