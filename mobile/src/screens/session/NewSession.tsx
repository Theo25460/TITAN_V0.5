/* L2 (SEA-28, SEA-29): Nouvelle séance. What waits on this phone, what is done again and again, eight sports, then every sport or a
   file. The centre button of the bar opens it as a sheet over the current screen; a link opens the same content as a full page. */
import { StackActions, useNavigation } from "@react-navigation/native";
import { useMemo } from "react";
import { View } from "react-native";
import { Format, Modeles, Sports, type Schedule } from "../../core";
import { Prochaine } from "../../core/planning";
import type { Bibliotheque } from "../../core/structureTypes";
import type { TrainingLog } from "../../core/types";
import { useOwner } from "../../data/auth";
import { useDraftSport } from "../../data/drafts";
import { useLogs, usePrefs } from "../../data/hooks";
import { useLiveFlag, useSavedLive } from "../../data/live";
import { useModeles, useStructure } from "../../data/modeles";
import { useQueue } from "../../data/queue";
import { t, useLocale } from "../../i18n";
import { gpsShortcutSport } from "../../lib/gpsTrack";
import { sessionsToRepeat, shortSport } from "../../lib/repeat";
import { nomParties, sportModele } from "../../lib/structure";
import { useGpsRecording } from "../../lib/useGpsRecording";
import { deviceZone } from "../../lib/weekPlan";
import type { RootParams } from "../../navigation/types";
import { SpaceProvider } from "../../theme/space";
import { colors } from "../../theme/tokens";
import { Icon } from "../../components/Icon";
import { ButtonRow } from "../../ui/Button";
import { ListRow, Sport } from "../../ui/Rows";
import { SheetBody } from "../../ui/Sheet";
import { SportGrid, Tile, TileRow } from "../../ui/Tiles";
import { Txt } from "../../ui/Txt";
import { useAujourdhui } from "../planning/donnees";

/** Where a choice leads. In the sheet the destination takes the place of the sheet: going back returns to the screen under it. */
export type Go = <K extends "SessionForm" | "GpsRecord" | "LiveSession" | "Pending" | "AllSports" | "Modeles">(name: K, params?: RootParams[K]) => void;
export const EIGHT = 8;

/** A session that waits on this phone: running, paused, stopped and not saved, half typed, or not sent. Always first, one touch each. */
function useWaiting(go: Go) {
  const draft = useDraftSport();
  const owner = useOwner();
  const queue = useQueue();
  const liveEnabled = useLiveFlag();
  const live = useSavedLive();
  const rec = useGpsRecording()?.rec ?? null;
  const items = queue.owner === owner ? queue.items : [];
  const refused = items.filter((i) => i.status === "error").length;
  const mark = (sport: string) => <Sport icon={Sports.iconOf(sport)} family={Sports.familyOf(sport)} />;
  const rows: { key: string; title: string; detail: string; visual: React.ReactNode; open: () => void }[] = [];
  if (rec && Sports.conf(rec.sport))
    rows.push({ key: "record-outing-open", title: t(rec.status === "ended" ? "entry.waiting.ended" : rec.status === "paused" ? "entry.waiting.paused" : "entry.waiting.running"), detail: t("entry.waiting.since", { sport: Sports.label(rec.sport), time: Format.time(new Date(rec.startedAt).toISOString()) }), visual: mark(rec.sport), open: () => go("GpsRecord", { sport: rec.sport }) });
  if (liveEnabled && live && Sports.conf(live.sport))
    rows.push({ key: "live-resume", title: t(live.status === "ended" ? "entry.waiting.ended" : live.status === "paused" ? "entry.waiting.paused" : "entry.waiting.running"), detail: Sports.label(live.sport), visual: mark(live.sport), open: () => go("LiveSession", { sport: live.sport }) });
  if (draft && Sports.conf(draft.sport))
    rows.push({ key: "record-draft", title: t("entry.waiting.draft"), detail: draft.structure?.titre ?? (draft.structure?.parties ? nomParties(draft.structure.parties, draft.sport) : Sports.label(draft.sport)), visual: mark(draft.sport), open: () => go("SessionForm", { sport: draft.sport }) });
  if (items.length)
    rows.push({ key: "record-pending", title: refused ? t("entry.waiting.refused", { count: refused }) : t("entry.waiting.queued", { count: items.length }), detail: t(refused ? "entry.waiting.refusedText" : "entry.waiting.queuedText"), visual: <View style={{ width: 32, alignItems: "center" }}><Icon name={refused ? "alert" : "offline"} size={24} color={refused ? colors.err : colors.warn} /></View>, open: () => go("Pending") });
  return rows;
}

export function NewSession({ go }: { go: Go }) {
  useLocale();
  const { active } = useLogs();
  const { favoriteSports, routines } = usePrefs();
  const waiting = useWaiting(go);
  const recent = useMemo(() => [...new Set(active.map((l) => l.sport))].filter((s) => Sports.conf(s)), [active]);
  const structured = useStructure(), library = useModeles();
  const templates = useMemo(() => (structured ? (library?.templates ?? []).filter((m) => Sports.conf(sportModele(m.structure))) : []), [structured, library]);
  const repeats = useMemo(() => sessionsToRepeat(active, routines, Date.now(), templates), [active, routines, templates]);
  // Their own sports first, then the ones most people do.
  const eight = [...new Set([...favoriteSports, ...recent, ...Sports.POPULAR])].filter((s) => Sports.conf(s)).slice(0, EIGHT);
  // The sport of a file is read in it; until then the form opens on a sport of distance.
  const fileSport = gpsShortcutSport(favoriteSports, recent);
  return (
    <View style={{ gap: 20 }}>
      {waiting.length ? <View testID="record-waiting">{waiting.map((w, i) => <ListRow key={w.key} testID={w.key} visual={w.visual} title={w.title} detail={w.detail} onPress={w.open} last={i === waiting.length - 1} />)}</View> : null}
      {structured ? <Planned go={go} active={active} library={library} /> : null}
      {repeats.length ? (
        <View style={{ gap: 10 }}>
        <Txt as="label" tone="secondary" accessibilityRole="header">{t("entry.new.repeat")}</Txt>
        <TileRow testID="record-repeat">
          {repeats.map((r) => <Tile key={r.key} testID={r.key} icon={Sports.iconOf(r.sport)} family={Sports.familyOf(r.sport)} title={r.name} detail={r.detail} accessibilityLabel={t("entry.new.again", { name: r.name, detail: r.detail })} onPress={() => go("SessionForm", r.params)} />)}
        </TileRow>
        </View>
      ) : null}
      <SportGrid sports={eight.map((id) => ({ id, name: shortSport(id), label: Sports.label(id), icon: Sports.iconOf(id), family: Sports.familyOf(id) }))} onPress={(sport) => go("SessionForm", { sport })} />
      <ButtonRow buttons={[
        { kind: "secondary", icon: "search", label: t("entry.new.all"), accessibilityLabel: t("entry.new.allA11y"), onPress: () => go("AllSports"), testID: "record-choose-sport" },
        { kind: "secondary", icon: "upload", label: t("entry.new.import"), accessibilityLabel: t("entry.new.importA11y"), onPress: () => go("SessionForm", { sport: fileSport, importGpx: true }), testID: "record-gpx" },
      ]} />
      {structured ? <ListRow visual={<View style={{ width: 32, alignItems: "center" }}><Icon name="layers" size={24} color={colors.tx2} /></View>} title={t("modeles.titre")} note={templates.length ? String(templates.length) : undefined} last onPress={() => go("Modeles")} testID="record-templates" /> : null}
    </View>
  );
}

/** N2: the session planned today and not done yet. Its template opens if there is one; otherwise the form, with what is planned as its aim. */
function Planned({ go, active, library }: { go: Go; active: TrainingLog[]; library: Bibliotheque | null }) {
  const { schedule, cadencePauses } = usePrefs(), today = useAujourdhui();
  const p = useMemo(() => Prochaine.avenir((schedule ?? {}) as Schedule, active, { today, zone: deviceZone(), pauses: cadencePauses }).find((x) => x.jour === today && Sports.conf(x.sport)), [schedule, active, today, cadencePauses]);
  if (!p) return null;
  const minutes = p.minutes || null, km = p.km || null, note = p.note || "", template = Modeles.duPlan(library ?? Modeles.VIDE, { sport: p.sport, note });
  return (
    <ListRow visual={<Sport icon={Sports.iconOf(p.sport)} family={Sports.familyOf(p.sport)} />} title={note || Sports.label(p.sport)} last testID="record-planned"
      detail={[t("modeles.prevue"), km ? Format.distance(km) : minutes ? Format.duration(minutes) : ""].filter(Boolean).join(", ")}
      onPress={() => (template ? go("SessionForm", { sport: sportModele(template.structure), modele: template.id }) : go("SessionForm", { sport: p.sport, mode: "done", prevue: { minutes, km, cible: true } }))} />
  );
}

/** The sheet over the current screen (route NewSession). */
export function NewSessionSheet() {
  const navigation = useNavigation();
  const go: Go = (name, params) => navigation.dispatch(StackActions.replace(name, params));
  return (
    <SpaceProvider space="seance">
      <SheetBody short title={t("entry.new.title")} onClose={() => navigation.goBack()}>
        <NewSession go={go} />
      </SheetBody>
    </SpaceProvider>
  );
}
