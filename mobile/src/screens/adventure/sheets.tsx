/* The sheets of the map (L5): the four worlds, one beacon, the quests of the week, the places found on foot. Each one reads what the map
   already holds: opening a sheet never costs a call. */
import { Image, StyleSheet, View } from "react-native";
import { Icon, type IconName } from "../../components/Icon";
import { Tap } from "../../components/Pressable";
import { Shade } from "../../components/Shade";
import { Carte, Codex, Format, Sports, type QuestLine, type World } from "../../core";
import { guardianImages, worldImages } from "../../core/images";
import type { AdventureSnapshot } from "../../core/types";
import { useLogs } from "../../data/hooks";
import { formatDate, t } from "../../i18n";
import { localWorld, worldAccess } from "../../lib/adventureAccess";
import type { JourneyModel } from "../../lib/journey";
import { SpaceProvider } from "../../theme/space";
import { feuille } from "../../theme/mode";
import { colors, radius, spaces } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { Block, ListRow, Progress, Section, Sport } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Skeleton } from "../../ui/Skeleton";
import { Txt } from "../../ui/Txt";
import { missionSentence } from "./Mission";
import { nomSeance } from "../../lib/structure";

export const longDate = (d: string) => formatDate(d, { day: "numeric", month: "long", year: "numeric" });
export const Mark = ({ name, color = colors.tx2 }: { name: IconName; color?: string }) => <View style={styles.mark}><Icon name={name} size={24} color={color} /></View>;
type Shut = { onClose: () => void };
/** A sheet is drawn above everything: the colour of the adventure goes with it. */
export const AdventureSheet = (props: Parameters<typeof LocalSheet>[0]) => <SpaceProvider space="aventure"><LocalSheet {...props} /></SpaceProvider>;

/* ---------- The worlds ---------- */
// i18n-dynamic: "adventure.worlds."
export function WorldsSheet({ snapshot, here, onChoose, onClose }: Shut & { snapshot: AdventureSnapshot; here: string; onChoose: (id: string) => void }) {
  const seen = Codex.worlds.map(localWorld).map((world) => {
    const part = snapshot.campaigns.find((c) => c.id === world.id), chapter = part?.chapter ?? 0;
    return { world, part, state: worldAccess(snapshot, world.id).state !== "open" ? "ferme" as const : chapter >= 10 ? "fini" as const : chapter ? "encours" as const : "avenir" as const };
  });
  const begun = (x: (typeof seen)[number]) => x.state === "fini" || x.state === "encours";
  return (
    <AdventureSheet visible title={t("adventure.map.change")} onClose={onClose}>
      <View style={{ gap: 10 }}>
        {[...seen.filter(begun), ...seen.filter((x) => !begun(x))].map(({ world, part, state }) => {
          const word = state === "encours" ? t("adventure.worlds.encours", { n: Carte.allumees(part) }) : t(`adventure.worlds.${state}`), dim = state === "avenir" || state === "ferme";
          return (
            <Tap key={world.id} disabled={state === "ferme"} onPress={() => onChoose(world.id)} accessibilityLabel={`${world.name}, ${word}`} accessibilityState={{ selected: world.id === here, disabled: state === "ferme" }} style={[styles.world, world.id === here && styles.here]} testID={`world-${world.id}`}>
              <Image source={worldImages[world.image]} style={[styles.art, dim && { opacity: 0.16 }]} resizeMode="cover" accessible={false} accessibilityIgnoresInvertColors />
              <Shade from={0} start={0.2} end={1} to={0.8} />
              <Txt as="section" style={{ flexShrink: 1 }} accessibilityRole="text">{world.name}</Txt>
              <Txt as="label">{word}</Txt>
            </Tap>
          );
        })}
      </View>
    </AdventureSheet>
  );
}

/* ---------- One beacon ---------- */
export function BeaconSheet({ snapshot, world, n, onClose, onSession }: Shut & { snapshot: AdventureSnapshot; world: World; n: number; onSession: (id: string) => void }) {
  const { logs } = useLogs();
  const chapter = world.chapters[n - 1]!, part = snapshot.campaigns.find((c) => c.id === world.id), lit = (part?.chapter ?? 0) > n;
  const reward = snapshot.rewards.find((r) => r.world === world.id && r.chapter === n) as (AdventureSnapshot["rewards"][number] & { source_ids?: string[] }) | undefined;
  const ids = (lit ? reward?.source_ids : part?.evidence?.source_ids) ?? [];
  const m = !lit && part ? Carte.mission({ monde: world, p: part, acces: "open", lancee: true }) : null;
  // A guardian waits for two things: the map says the one that is the most behind, the sheet says both, one line each.
  const both = !lit && part && Number(part.effort_target) > 0;
  return (
    <AdventureSheet visible title={t("adventure.beacon.title", { n })} onClose={onClose}>
      <View style={{ gap: 12 }} testID="beacon-sheet">
        {chapter.boss ? <Image source={guardianImages[world.id]} style={styles.portrait} resizeMode="cover" accessible={false} accessibilityIgnoresInvertColors /> : null}
        <Txt as="screen">{chapter.boss ? world.guardian : chapter.name}</Txt>
        {lit && reward?.earned_at ? <Txt as="secondary">{t("adventure.beacon.date", { date: longDate(reward.earned_at) })}</Txt> : null}
        {m && "phrase" in m ? <Txt as="row">{missionSentence(m)}</Txt> : null}
        {both ? (
          <View testID="beacon-conditions">
            <ListRow title={t("adventure.beacon.days")} note={t("adventure.mission.progress", { count: Math.min(part.evidence?.days ?? 0, part.target), total: part.target })} />
            <ListRow last title={t("adventure.beacon.effort")} note={t("adventure.mission.progressEffort", { n: Format.number(Math.min(part.evidence?.effort ?? 0, part.effort_target)), total: Format.number(part.effort_target) })} />
          </View>
        ) : null}
        <Txt>{chapter.story}</Txt>
        {ids.length ? (
          <Section title={t(lit ? "adventure.beacon.sessions" : "adventure.beacon.counted", { count: ids.length })}>
            <View>
              {ids.map((id, i) => {
                const l = logs.find((x) => String(x.id) === String(id) || x.client_event_id === id);
                return <ListRow key={id} last={i === ids.length - 1} visual={l ? <Sport icon={Sports.iconOf(l.sport) as IconName} family={Sports.familyOf(l.sport)} /> : <Mark name="journal" />}
                  title={l ? nomSeance(l) : t("adventure.beacon.session")} detail={l ? longDate(l.date) : undefined} onPress={l ? () => onSession(String(l.id)) : undefined} testID={`beacon-session-${i + 1}`} />;
              })}
            </View>
          </Section>
        ) : null}
        <Section title={t("adventure.beacon.tip")}><Txt as="secondary">{chapter.practice}</Txt></Section>
      </View>
    </AdventureSheet>
  );
}

/* ---------- The quests of the week ---------- */
const QUEST_ICON: Record<string, IconName> = { starter: "flag", return: "leaf", constancy: "route", progress: "clock", multisport: "compass", regularity: "calendar", perspective: "journal", context: "clock", rest: "leaf", "sport-rhythm": "flag" };
const QUEST_KINDS = ["starter", "return", "constancy", "progress", "multisport", "regularity", "perspective", "context", "rest"] as const;
// i18n-dynamic: "adventure.week.kind."
// i18n-dynamic: "adventure.week.unit."
/** The name of a quest. The server's « return » is a comeback in one session; the free one of the same name asks for two days. */
export function questName(q: Pick<QuestLine, "genre" | "recompense"> & { sport?: string }): string {
  if (q.genre === "sport-rhythm") return t("adventure.week.kind.sport-rhythm", { sport: Sports.label(q.sport || "other") });
  if (q.genre === "return" && q.recompense) return t("adventure.week.kind.comeback");
  const kind = QUEST_KINDS.find((k) => k === q.genre);
  return kind ? t(`adventure.week.kind.${kind}`) : t("adventure.mission.allQuests");
}
const UNITS: Record<string, "sessions" | "days" | "minutes" | "sports" | "perspective" | "context"> = { sessions: "sessions", days: "days", minutes: "minutes", sports: "sports", return: "days", "sport-rhythm": "sessions", perspective: "perspective", context: "context" };
function questDetail(q: QuestLine): string {
  const unit = UNITS[q.unite], progress = q.max && unit ? t(`adventure.week.unit.${unit}`, { count: q.max, n: Format.number(q.valeur) }) : "";
  return progress && q.periode === "mois" ? t("adventure.week.month", { progress }) : progress;
}
export function QuestsSheet({ lines, loading, failed, retry, onClose, onSession }: Shut & { lines: QuestLine[]; loading: boolean; failed: boolean; retry: () => void; onSession: () => void }) {
  return (
    <AdventureSheet visible title={t("adventure.mission.allQuests")} onClose={onClose}>
      <View testID="quests-sheet">
        {lines.map((q, i) => {
          const won = q.etat === "gagnee", icon = q.sport ? (Sports.iconOf(q.sport) as IconName) : QUEST_ICON[q.genre] ?? "flag";
          return <ListRow key={`${q.genre}-${i}`} last={i === lines.length - 1} visual={<Mark name={won ? "check" : icon} color={won ? spaces.aventure.accent : colors.tx2} />} title={questName(q)} detail={questDetail(q) || undefined}
            note={won ? t("adventure.week.won") : q.recompense ? t("adventure.week.badge") : undefined} onPress={won ? undefined : onSession} chevron={false} testID={`quest-${q.recompense ? q.periode : "libre"}`} />;
        })}
        {loading ? <Skeleton rows={2} /> : null}
        {failed ? <View style={{ gap: 12, paddingVertical: 12 }}><Txt as="secondary">{t("adventure.week.error")}</Txt><Button kind="secondary" label={t("common.retry")} onPress={retry} /></View> : !loading && !lines.length ? <Txt as="secondary">{t("adventure.week.empty")}</Txt> : null}
      </View>
    </AdventureSheet>
  );
}

/* ---------- The places found on foot ---------- */
// i18n-dynamic: "adventure.place."
export function PlacesSheet({ model, loading, onRetry, onSources, onClose }: Shut & { model: JourneyModel | null; loading: boolean; onRetry: () => void; onSources: () => void }) {
  const checking = model?.snapshot.observedSteps ?? 0;
  return (
    <AdventureSheet visible title={t("adventure.places.title")} onClose={onClose}>
      {!model ? (loading ? <Skeleton rows={3} /> : <View style={{ gap: 16 }}><Txt accessibilityRole="alert">{t("adventure.places.error")}</Txt><Button kind="secondary" label={t("common.retry")} onPress={onRetry} /></View>) : (
        <View style={{ gap: 16 }} testID="places-sheet">
          {/* Only the next place is said: no total that would take a year. */}
          {model.next ? (
            <Block>
              <Txt as="secondary">{t("adventure.places.next")}</Txt>
              <Txt as="section" accessibilityRole="text">{model.next.name}</Txt>
              <Txt as="secondary">{model.remaining ? t("adventure.places.left", { count: model.remaining }) : t("adventure.places.appeared")}</Txt>
              <View style={{ marginTop: 8 }}><Progress value={model.segmentPercent} max={100} label={t("adventure.places.next")} tone="space" /></View>
            </Block>
          ) : <Txt>{t("adventure.places.all")}</Txt>}
          {checking > 0 ? <Txt as="secondary" testID="places-checking">{t("adventure.places.checking", { count: checking })}</Txt> : null}
          {model.earned.length ? <View>{[...model.earned].reverse().map((d, i) => <ListRow key={d.id} last={i === model.earned.length - 1} visual={<Mark name={d.kind === "discovery" ? "pin" : "compass"} />} title={d.name} detail={d.story} testID={`place-${d.id}`} />)}</View>
            : <Txt as="secondary">{t("adventure.places.none")}</Txt>}
          <Button kind="secondary" label={t("adventure.places.sources")} onPress={onSources} testID="places-sources" />
        </View>
      )}
    </AdventureSheet>
  );
}

const styles = feuille(() => ({
  mark: { width: 32, alignItems: "center", justifyContent: "center" },
  world: { minHeight: 112, padding: 14, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 12, borderRadius: radius.r2, overflow: "hidden", backgroundColor: colors.bg },
  here: { borderWidth: 2, borderColor: spaces.aventure.accent },
  art: { ...StyleSheet.absoluteFill, width: "100%", height: "100%" },
  portrait: { width: "100%", height: 180, borderRadius: radius.r2 },
}));
