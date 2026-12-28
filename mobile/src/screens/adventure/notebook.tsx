/* The sheets of the notebook (L5): the seven ranks, the stories of a world, a face, the badges, the season. Each reads what the notebook
   already holds. */
import { Image, useWindowDimensions, View } from "react-native";
import { Insigne, RankCrest, type RankId } from "../../components/Crest";
import { Carte, Codex, EffortRules, Format, Sports, type World } from "../../core";
import { worldImages } from "../../core/images";
import type { AdventureSnapshot } from "../../core/types";
import type { ExpeditionTitle, SeasonState } from "../../data/api";
import { useLogs } from "../../data/hooks";
import { formatDate, t } from "../../i18n";
import { localWorld, rankName, storyText } from "../../lib/adventureAccess";
import type { journalSteps } from "../../lib/badges";
import { type JourneyModel, worldStory } from "../../lib/journey";
import { feuille } from "../../theme/mode";
import { colors, radius } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { Block, ListRow, Section } from "../../ui/Rows";
import { Txt } from "../../ui/Txt";
import { AdventureSheet, longDate, Mark } from "./sheets";
import { nomSeance } from "../../lib/structure";

type Shut = { onClose: () => void };

/** The seven ranks. A milestone of the level is dated by the server and read under the rank of its level; one to come is not announced. */
export function RanksSheet({ level, xp, total, milestones, onClose }: Shut & { level: number; xp: number; total: number; milestones: JourneyModel["careerEarned"] }) {
  const mine = EffortRules.rank(level).id;
  return (
    <AdventureSheet visible title={t("adventure.ranks.title")} onClose={onClose}>
      <View style={{ gap: 12 }} testID="ranks-sheet">
        <Txt as="secondary">{t("adventure.ranks.xp", { count: Math.max(0, total - xp), next: level + 1 })}</Txt>
        <View>
          {EffortRules.RANKS.map((r, i) => {
            const won = milestones.filter((m) => EffortRules.rank(m.level).id === r.id), last = i === EffortRules.RANKS.length - 1;
            return (
              <View key={r.id} style={!last && won.length ? styles.line : null} testID={`ranks-group-${r.id}`}>
                <ListRow last={last || won.length > 0} visualWidth={52} visual={<View style={[styles.crest, level < r.level && { opacity: 0.35 }]}><RankCrest rank={r.id as RankId} size={52} /></View>} title={rankName(r.level, r.name)}
                  detail={t("adventure.ranks.level", { level: r.level })} note={r.id === mine ? t("adventure.ranks.here") : level < r.level ? t("adventure.ranks.left", { count: r.level - level }) : undefined} testID={`ranks-row-${r.id}`} />
                {won.map((m) => (
                  <View key={m.id} style={styles.milestone} testID={`milestone-${m.level}`}>
                    <Txt as="row">{m.title}</Txt>
                    <Txt as="secondary">{`${t("adventure.ranks.level", { level: m.level })}, ${longDate(m.earnedAt!)}`}</Txt>
                    <Txt>{m.description}</Txt>
                  </View>
                ))}
              </View>
            );
          })}
        </View>
      </View>
    </AdventureSheet>
  );
}

/** The stories of a world: each lit beacon, its day, its sessions, its text; then what the world has changed (AVE-12). */
// i18n-dynamic: "adventure.worldStory." (scenes of journey.js by world and chapter 1, 5, 9)
export function TaleSheet({ snapshot, owner, world, onClose, onSession }: Shut & { snapshot: AdventureSnapshot; owner: string; world: World; onSession: (id: string) => void }) {
  const { logs } = useLogs(), n = Carte.allumees(snapshot.campaigns.find((c) => c.id === world.id));
  const rewards = snapshot.rewards.filter((r) => r.world === world.id) as (AdventureSnapshot["rewards"][number] & { source_ids?: string[] })[];
  const scenes = (worldStory(snapshot, world.id, owner)?.scenes ?? []).filter((x) => x.earnedAt);
  return (
    <AdventureSheet visible title={world.name} onClose={onClose}>
      <View style={{ gap: 24 }} testID="tale-sheet">
        <Image source={worldImages[world.image]} style={styles.art} resizeMode="cover" accessible={false} accessibilityIgnoresInvertColors />
        {n === 9 ? <Block><Txt as="row">{t("adventure.tale.complete")}</Txt><Txt>{world.ending}</Txt></Block> : null}
        {world.chapters.slice(0, n).map((chapter) => {
          const reward = rewards.find((r) => r.chapter === chapter.index), found = (reward?.source_ids ?? []).map((id) => logs.find((l) => String(l.id) === String(id) || l.client_event_id === id)).filter((l) => !!l);
          return (
            <View key={chapter.id} style={{ gap: 4 }} testID={`tale-${chapter.index}`}>
              <Txt as="label">{t("adventure.beacon.title", { n: chapter.index })}</Txt>
              <Txt as="section">{chapter.boss ? world.guardian : chapter.name}</Txt>
              {reward?.earned_at ? <Txt as="secondary">{t("adventure.beacon.date", { date: longDate(reward.earned_at) })}</Txt> : null}
              <Txt>{chapter.story}</Txt>
              {found.length ? (
                <View style={styles.sessions}>
                  {found.map((l) => <Button key={String(l.id)} kind="text" label={`${nomSeance(l)}, ${formatDate(l.date, { day: "numeric", month: "long" })}`} onPress={() => onSession(String(l.id))} style={{ paddingHorizontal: 0, marginRight: 20 }} testID={`tale-${chapter.index}-session`} />)}
                </View>
              ) : null}
            </View>
          );
        })}
        {scenes.length ? (
          <Section first title={t("adventure.tale.changed")}>
            <View testID="tale-changed">
              {scenes.map((x, i) => <ListRow key={x.chapter} last={i === scenes.length - 1} visual={<Mark name={x.icon} />} title={storyText(`adventure.worldStory.${world.id}.${x.chapter}.name`, x.name)} detail={storyText(`adventure.worldStory.${world.id}.${x.chapter}.description`, x.description)} />)}
            </View>
          </Section>
        ) : null}
      </View>
    </AdventureSheet>
  );
}

export type Face = { id: string; name: string; word: string; image: number; character: boolean };
export function FaceSheet({ face, onClose, onChoose }: Shut & { face: Face; onChoose: () => void }) {
  return (
    <AdventureSheet visible title={face.name} onClose={onClose}>
      <View style={{ gap: 16 }} testID="face-sheet">
        <Image source={face.image} style={styles.face} resizeMode="cover" accessible={false} accessibilityIgnoresInvertColors />
        <Txt>{face.word}</Txt>
        {face.character ? <Button kind="secondary" label={t("adventure.character.choose")} onPress={onChoose} testID="face-choose" /> : null}
      </View>
    </AdventureSheet>
  );
}

type Pill = { dessin: string; text: string; id: string };
function Pills({ title, list, children }: { title: string; list: Pill[]; children?: React.ReactNode }) {
  // Trois de front au téléphone, deux quand le texte est agrandi, davantage sur une tablette.
  const { width, fontScale } = useWindowDimensions(), front = Math.max(2, Math.min(6, Math.floor((width - 40) / (104 * Math.min(fontScale, 1.7)))));
  if (!list.length) return null;
  return <Section first title={title}>
    <View style={styles.pills}>{list.map((x) => <View key={x.id} accessible accessibilityLabel={x.text} style={[styles.pill, { width: `${100 / front}%` }]} testID={`badge-${x.id}`}><Insigne cle={x.dessin} size={84} /><Txt as="label" style={{ textAlign: "center" }}>{x.text}</Txt></View>)}</View>
    {children}
  </Section>;
}
export function BadgesSheet({ snapshot, titles, kept, steps, onClose }: Shut & { snapshot: AdventureSnapshot; titles: ExpeditionTitle[]; kept?: { weeks: number; months: number }; steps: ReturnType<typeof journalSteps> }) {
  const won = snapshot.rewards.slice().sort((a, b) => new Date(b.earned_at).getTime() - new Date(a.earned_at).getTime()).flatMap((r) => {
    const w = Codex.worlds.find((x) => x.id === r.world), title = w && localWorld(w).chapters[r.chapter - 1]?.title;
    return title ? [{ dessin: `${r.world}-${r.chapter}`, text: title, id: `${r.world}-${r.chapter}` }] : [];
  });
  const quests: Pill[] = [...(kept?.weeks ? [{ dessin: "semaine", text: t("adventure.badges.weeks", { count: kept.weeks }), id: "weeks" }] : []), ...(kept?.months ? [{ dessin: "mois", text: t("adventure.badges.months", { count: kept.months }), id: "months" }] : [])];
  const journal: Pill[] = [
    ...steps.sessions.map((n) => ({ dessin: `seances-${n}`, text: t("adventure.badges.sessions", { count: n }), id: `sessions-${n}` })), ...steps.hours.map((n) => ({ dessin: `heures-${n}`, text: t("adventure.badges.hours", { count: n }), id: `hours-${n}` })),
    ...(steps.held ? [{ dessin: "tenue", text: t("adventure.badges.held", { count: steps.held }), id: "held" }] : []),
  ];
  const none = !won.length && !titles.length && !quests.length && !journal.length;
  return (
    <AdventureSheet visible title={t("adventure.notebook.badges")} onClose={onClose}>
      <View style={{ gap: 24 }} testID="badges-sheet">
        {none ? <Txt>{t("adventure.badges.empty")}</Txt> : null}
        <Pills title={t("adventure.badges.adventure")} list={won} />
        <Pills title={t("adventure.badges.expedition")} list={titles.map((x) => ({ dessin: "expedition", text: `${x.title}, ${x.expedition}`, id: `title-${x.id}` }))} />
        <Pills title={t("adventure.badges.quests")} list={quests} />
        <Pills title={t("adventure.badges.steps")} list={journal}>{steps.next ? <Txt as="secondary">{t("adventure.badges.next", { name: t("adventure.badges.sessions", { count: steps.next }) })}</Txt> : null}</Pills>
      </View>
    </AdventureSheet>
  );
}

/* ---------- The season ---------- */
const day = (d: string) => formatDate(`${d.slice(0, 10)}T12:00:00`, { day: "numeric", month: "long" });
const share = (x: { days: number; minutes: number }) => t("adventure.season.share", { days: t("adventure.season.days", { count: x.days }), minutes: Format.number(x.minutes) });
/** One line of the notebook, or nothing when there is no season. */
export function seasonLine(season: SeasonState | null): string {
  const c = season?.current;
  if (c) return `${c.name}, ${c.joined ? t("adventure.season.days", { count: c.myDays }) : t("adventure.season.waiting")}`;
  const past = season?.archive?.[0]?.name;
  return past ? t("adventure.notebook.pastSeason", { name: past }) : "";
}
export function SeasonSheet({ season, busy, failed, onJoin, onClose }: Shut & { season: SeasonState; busy: boolean; failed: boolean; onJoin: (id: string, on: boolean) => void }) {
  const c = season.current;
  return (
    <AdventureSheet visible title={t("adventure.notebook.season")} onClose={onClose}>
      <View style={{ gap: 24 }} testID="season-sheet">
        {failed ? <Txt accessibilityRole="alert">{t("adventure.season.error")}</Txt> : null}
        {c ? (
          <View style={{ gap: 12 }}>
            <Txt as="screen">{c.name}</Txt>
            <Txt as="secondary">{`${t(c.state === "upcoming" ? "adventure.season.soon" : "adventure.season.dates", { start: day(c.startsOn), end: day(c.endsOn) })}, ${t("adventure.season.people", { count: c.participants })}`}</Txt>
            {c.joined ? <Txt as="row" testID="season-mine">{share({ days: c.myDays, minutes: c.myMinutes })}</Txt> : null}
            {c.rules ? <Txt>{c.rules}</Txt> : null}
            <Button kind={c.joined ? "secondary" : "primary"} label={t(c.joined ? "adventure.season.leave" : "adventure.season.join")} loading={busy} onPress={() => onJoin(c.id, !c.joined)} testID="season-join" />
            <Txt as="secondary">{`${t("adventure.season.rule")} ${t("adventure.season.noRank")}`}</Txt>
          </View>
        ) : null}
        {season.archive?.length ? (
          <Section first title={t("adventure.season.before")}>
            <View>{season.archive.map((x, i) => <ListRow key={x.id} last={i === season.archive.length - 1} title={x.name} detail={`${t("adventure.season.dates", { start: day(x.startsOn), end: day(x.endsOn) })}, ${t("adventure.season.people", { count: x.participants })}`} note={x.mine ? t("adventure.season.days", { count: x.mine.days }) : t("adventure.season.without")} testID={`season-${i + 1}`} />)}</View>
          </Section>
        ) : null}
      </View>
    </AdventureSheet>
  );
}

const styles = feuille(() => ({
  crest: { width: 52, alignItems: "center" },
  line: { borderBottomWidth: 1, borderBottomColor: colors.line2 },
  // Under the name of its rank: the crest and the space beside it.
  milestone: { gap: 2, paddingLeft: 52 + 14, paddingBottom: 14 },
  art: { width: "100%", height: 150, borderRadius: radius.r2 },
  sessions: { flexDirection: "row", flexWrap: "wrap", marginTop: -2 },
  face: { width: "100%", height: undefined, aspectRatio: 1, borderRadius: radius.r3 },
  pills: { flexDirection: "row", flexWrap: "wrap", rowGap: 20 },
  pill: { alignItems: "center", gap: 8, paddingHorizontal: 4 },
}));
