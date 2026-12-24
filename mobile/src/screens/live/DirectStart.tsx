/* « En direct », before the start (L2): what will be measured, in grey, and one button. The settings of the session are behind an icon,
   for the few who want a goal, laps, the voice or another intention; without them the session starts as it always did. */
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { EMPTY_PLAN_FORM, GpsPlanSheet, type PlanForm } from "../../components/GpsSheets";
import { GpsText } from "../../components/GpsDashboard";
import { TitanSwitch } from "../../components/Toggle";
import { GpsEngine, Sports } from "../../core";
import { LiveText, LiveVoies, type Intent } from "../../core/live";
import { formatNumber, t } from "../../i18n";
import { beatWord, canSpeak, DEFAULT_DIRECT, type DirectSettings } from "../../lib/direct";
import { voiceEnabled } from "../../lib/voiceCoach";
import { colors } from "../../theme/tokens";
import { Button, IconButton } from "../../ui/Button";
import { Chip, CountRow, MeasureField, Segmented } from "../../ui/Controls";
import { ListRow } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Figure, Txt } from "../../ui/Txt";

/** Four measures at most, the same names as during the session. */
export function measuresOf(sport: string): { key: string; label: string; value: string; unit?: string }[] {
  const time = { key: "time", label: t("entry.live.time"), value: "0:00" };
  const { panel, beat } = LiveVoies.resolve(sport);
  if (GpsEngine.isGpsSport(sport)) {
    const pace = Sports.paceMode(sport) === "pace";
    return [
      { key: "distance", label: t("entry.live.distance"), value: zero(pace ? 2 : 1), unit: "km" }, time,
      pace ? { key: "pace", label: t("entry.live.pace"), value: "0:00", unit: "/km" } : { key: "speed", label: t("entry.live.speed"), value: "0", unit: "km/h" },
      ...(Sports.hasElevation(sport) ? [{ key: "climb", label: t("entry.live.climb"), value: "0", unit: "m" }] : []),
    ];
  }
  if (panel === "sets") return [time, { key: "beats", label: capital(beatWord(beat, true)), value: "0" }, { key: "rest", label: t("entry.sets.rest"), value: "0:00" }];
  if (panel === "log" || panel === "flow") return [time];
  return [time, { key: "beats", label: capital(beatWord(beat, true)), value: "0" }];
}

export function DirectMeasures({ sport }: { sport: string }) {
  return (
    <View style={styles.grid} testID="direct-measures">
      {measuresOf(sport).map((m) => (
        <View key={m.key} style={styles.cell} accessible accessibilityLabel={m.label}>
          <Figure size="mid" value={m.value} unit={m.unit} color={colors.tx2} />
          <Txt as="secondary">{m.label}</Txt>
        </View>
      ))}
    </View>
  );
}

/** The button that starts, its settings beside it. `blocked`: another session waits on this phone, and the button leads to it. */
export function DirectButton({ sport, blocked, settings, onSettings, onStart, onOpenWaiting, starting = false }: { sport: string; blocked: string | null; settings: DirectSettings; onSettings: (s: DirectSettings) => void; onStart: () => void; onOpenWaiting: () => void; starting?: boolean }) {
  const [open, setOpen] = useState(false);
  if (blocked) return (
    <View style={{ gap: 8 }}>
      <Txt as="secondary" tone="attention" testID="direct-blocked">{blocked}</Txt>
      <Button kind="secondary" label={t("entry.live.openWaiting")} onPress={onOpenWaiting} testID="direct-waiting" />
    </View>
  );
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <Button session icon="play" label={t("entry.live.start")} loading={starting} onPress={onStart} style={{ flex: 1 }} testID="live-start" />
      <IconButton icon="settings" label={t("entry.live.settings")} onPress={() => setOpen(true)} testID="direct-settings" />
      {open ? <DirectSettingsSheet sport={sport} settings={settings} onChange={onSettings} onClose={() => setOpen(false)} /> : null}
    </View>
  );
}

const number = (s: string) => { const n = Number(s.replace(",", ".")); return s.trim() && Number.isFinite(n) && n > 0 ? n : null; };

function DirectSettingsSheet({ sport, settings, onChange, onClose }: { sport: string; settings: DirectSettings; onChange: (s: DirectSettings) => void; onClose: () => void }) {
  const config = LiveVoies.resolve(sport);
  const gps = GpsEngine.isGpsSport(sport);
  const [kind, setKind] = useState<"none" | "time" | "distance" | "beats">(settings.goal?.kind ?? "none");
  const [value, setValue] = useState(settings.goal ? String(settings.goal.value) : "");
  const [usualVoice, setUsualVoice] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [form, setForm] = useState<PlanForm>(EMPTY_PLAN_FORM);
  useEffect(() => { if (gps) void voiceEnabled().then(setUsualVoice); }, [gps]);
  const set = (patch: Partial<DirectSettings>) => onChange({ ...settings, ...patch });
  const goal = (k: typeof kind, text: string) => {
    setKind(k);
    setValue(text);
    const n = number(text);
    set({ goal: k === "none" || n === null ? null : { kind: k, value: n } });
  };
  const beats = capital(beatWord(config.beat, true));
  const names = { none: t("entry.live.goalNone"), time: t("entry.live.time"), distance: t("entry.live.distance"), beats };
  const kinds = (["none", "time", ...(gps ? ["distance"] : config.panel === "log" || config.panel === "flow" ? [] : ["beats"])] as (typeof kind)[]);
  const free = settings.intent === "explorer"; // exploring carries no figure: neither goal nor count
  return (
    <LocalSheet visible onClose={onClose} title={t("entry.live.settings")}>
      <View style={{ gap: 20 }}>
        {free ? null : (
          <View style={{ gap: 12 }}>
            <Txt as="secondary">{t("entry.live.goal")}</Txt>
            <Segmented label={t("entry.live.goal")} testID="direct-goal" value={kind} onChange={(k) => goal(k, "")} options={kinds.map((k) => ({ value: k, label: names[k] }))} />
            {kind === "none" ? null : <MeasureField label={names[kind]} unit={kind === "time" ? "min" : kind === "distance" ? "km" : undefined} value={value} onChangeText={(v) => goal(kind, v)} testID="direct-goal-value" />}
          </View>
        )}
        {!free && config.plan.count ? <CountRow testID="direct-count" label={beats} value={settings.count ?? config.plan.count} max={60} last onChange={(n) => set({ count: Math.max(1, n) })} /> : null}
        <View>
          {gps ? <ListRow title={t("entry.live.laps")} note={settings.plan ? t("entry.live.lapsCount", { count: settings.plan.steps.length }) : t("entry.live.lapsNone")} detail={settings.plan ? GpsText.describeStep(settings.plan.steps[0]!) : undefined} onPress={() => setPlanOpen(true)} testID="direct-plan" /> : null}
          {canSpeak(sport) || gps ? <ListRow title={t("entry.live.voice")} last control={<TitanSwitch label={t("entry.live.voice")} value={settings.voice ?? usualVoice} onValueChange={(voice) => set({ voice })} testID="direct-voice" />} /> : null}
        </View>
        <View>
          <Txt as="secondary">{t("entry.live.intent")}</Txt>
          <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 8 }}>
            {(Object.keys(LiveVoies.INTENTS) as Intent[]).map((k) => <Chip key={k} testID={`direct-intent-${k}`} label={LiveText.intent(k, "label")} selected={settings.intent === k} onPress={() => set({ intent: k, ...(k === "explorer" ? { goal: null, count: undefined } : {}) })} />)}
          </View>
        </View>
        {settings !== DEFAULT_DIRECT && JSON.stringify(settings) !== JSON.stringify(DEFAULT_DIRECT) ? <Button kind="text" label={t("entry.live.reset")} onPress={() => { setKind("none"); setValue(""); onChange(DEFAULT_DIRECT); }} testID="direct-reset" /> : null}
        {gps ? <GpsPlanSheet visible={planOpen} onClose={() => setPlanOpen(false)} form={form} onForm={setForm} current={settings.plan ? { steps: settings.plan.steps, position: "" } : null} onApply={(plan) => set({ plan })} onRemove={() => set({ plan: null })} /> : null}
      </View>
    </LocalSheet>
  );
}

/** « 0,00 » or « 0.00 ». */
const zero = (digits: number) => formatNumber(0.1, 1).replace("1", "0".repeat(digits));
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", rowGap: 24, paddingTop: 12 },
  cell: { width: "50%", gap: 4 },
});
