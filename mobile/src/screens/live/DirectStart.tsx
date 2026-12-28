/* « En direct », before the start (L2, F39): the sport in full, the time at zero, and one button. The settings of the session are behind an icon,
   for the few who want a goal, laps, the voice or another intention; without them the session starts as it always did. */
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { EMPTY_PLAN_FORM, GpsPlanSheet, type PlanForm } from "../../components/GpsSheets";
import { GpsText } from "../../components/GpsDashboard";
import { TitanSwitch } from "../../components/Toggle";
import { Icon } from "../../components/Icon";
import { ImageDepart, ImageSeance, useDessin } from "../../components/ImageSeance";
import { debut, Mesures, troisMesures, useLargeur } from "../../components/Publication";
import { Sports, Training, type NavRoute } from "../../core";
import type { TrainingLog } from "../../core/types";
import { LiveText, LiveVoies, type Intent } from "../../core/live";
import { useOwner } from "../../data/auth";
import { t } from "../../i18n";
import { beatWord, canSpeak, capital, DEFAULT_DIRECT, usesGps, type DirectSettings } from "../../lib/direct";
import { jourSeance } from "../../lib/ligneSeance";
import { loadRouteForFollow } from "../../lib/routeLibrary";
import { voiceEnabled } from "../../lib/voiceCoach";
import { teinte } from "../../theme/teintes";
import { colors, layout, radius } from "../../theme/tokens";
import { Button, IconButton } from "../../ui/Button";
import { Chip, CountRow, MeasureField, Segmented } from "../../ui/Controls";
import { ListRow } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Figure, Txt } from "../../ui/Txt";

/** The sport and the time at zero, then the last session of this sport as the feed tells it: when, its note, three measures, its picture.
    The first time, the point everything starts from. No map loads here. */
export function DirectPanel({ sport, last }: { sport: string; last: TrainingLog | null }) {
  const family = Sports.familyOf(sport), width = useLargeur() - 2 * layout.margin, picture = useDessin(last, width);
  const note = last ? debut(String(last.details?.note ?? "").trim()) : "";
  return (
    <View style={{ gap: 20 }}>
      <View style={[styles.panel, { backgroundColor: teinte(family) ?? colors.bg2 }]} testID="direct-measures">
        <Icon name={Sports.iconOf(sport)} size={72} color={colors.tx} />
        <View accessible accessibilityLabel={t("entry.live.time")}><Figure size="huge" value="0:00" /></View>
      </View>
      {last ? (
        <View style={{ gap: 6 }} testID="direct-last">
          <View style={styles.when}><Txt as="row">{t("entry.live.last")}</Txt><Txt as="secondary">{jourSeance(Training.at(last))}</Txt></View>
          {note ? <Txt as="secondary">{note}</Txt> : null}
          <Mesures liste={troisMesures(last).map((m) => ({ cle: m.id, valeur: m.value, unite: m.unit, nom: m.name }))} />
          {picture ? <View style={styles.picture}><ImageSeance dessin={picture} width={width} /></View> : null}
        </View>
      ) : <View style={styles.picture}><ImageDepart width={width} bas /></View>}
    </View>
  );
}

/** The route asked for in « Mes parcours ». It is read from this phone only: a route that is not kept here cannot be followed. */
export function FollowRow({ id, onRemove, onRoutes }: { id: string; onRemove: () => void; onRoutes: () => void }) {
  const owner = useOwner();
  const [route, setRoute] = useState<NavRoute | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    loadRouteForFollow(owner, id).then((r) => alive && setRoute(r?.segs?.length ? r : null)).catch(() => alive && setRoute(null));
    return () => { alive = false; };
  }, [owner, id]);
  if (route === undefined) return null;
  if (!route) return <ListRow testID="direct-follow" title={t("live.rec.followTitle")} detail={t("live.rec.followMissing")} onPress={onRoutes} last />;
  return <ListRow testID="direct-follow" title={route.name || t("live.gps.follow.route")} detail={t("entry.live.follow", { km: GpsText.km(route.distanceM) })} control={<IconButton icon="close" label={t("entry.live.followRemove")} onPress={onRemove} testID="direct-follow-remove" />} last />;
}

/** The button that starts, its settings beside it. `blocked`: another session waits on this phone, and the button leads to it. */
export function DirectButton({ sport, blocked, settings, onSettings, onStart, onOpenWaiting, onRoutes, starting = false }: { /** « Mes parcours », to choose the one to follow. */ onRoutes?: () => void; sport: string; blocked: string | null; settings: DirectSettings; onSettings: (s: DirectSettings) => void; onStart: () => void; onOpenWaiting: () => void; starting?: boolean }) {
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
      {open ? <DirectSettingsSheet sport={sport} settings={settings} onChange={onSettings} onClose={() => setOpen(false)} onRoutes={onRoutes ? () => { setOpen(false); onRoutes(); } : undefined} /> : null}
    </View>
  );
}

const number = (s: string) => { const n = Number(s.replace(",", ".")); return s.trim() && Number.isFinite(n) && n > 0 ? n : null; };

function DirectSettingsSheet({ sport, settings, onChange, onClose, onRoutes }: { onRoutes?: () => void; sport: string; settings: DirectSettings; onChange: (s: DirectSettings) => void; onClose: () => void }) {
  const config = LiveVoies.resolve(sport);
  const gps = usesGps(sport);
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
          {gps && onRoutes ? <ListRow title={t("live.rec.followTitle")} note={settings.follow ? undefined : t("entry.live.followNone")} onPress={onRoutes} testID="direct-follow-pick" /> : null}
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

const styles = StyleSheet.create({
  panel: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 16, paddingVertical: 24, paddingHorizontal: 20, borderRadius: radius.r3 },
  when: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", justifyContent: "space-between", columnGap: 16 },
  picture: { marginTop: 8, borderRadius: radius.r3, overflow: "hidden" },
});
