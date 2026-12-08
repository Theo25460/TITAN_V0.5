import { useNavigation } from "@react-navigation/native";
import { Button } from "../../components/Button";
import { LifeChapters } from "../../components/LifeChapters";
import { useState } from "react";
import { Platform, StyleSheet, useWindowDimensions, View } from "react-native";
import { Card } from "../../components/Card";
import { ShareBar } from "../../components/Charts";
import { RANK_ACCENT, RankCrest, rankIdOf } from "../../components/Crest";
import { Icon, type IconName } from "../../components/Icon";
import { Tap } from "../../components/Pressable";
import { Screen } from "../../components/Screen";
import { Section } from "../../components/Section";
import { EmptyState, ErrorState, LoadingCards } from "../../components/States";
import { T } from "../../components/Text";
import { EffortRules, Format, Sports, type Career, type CareerRange } from "../../core";
import { rankName } from "../../lib/adventureAccess";
import { formatDate, formatNumber, getLocale, getLocaleTag, t, useLocale } from "../../i18n";
import type { MessageKey } from "../../i18n/messages";
import { recordLabel } from "../../lib/recordBook";
import { useCareer } from "../../data/career";
import { colors, familyColors, radius, space, spaces } from "../../theme/tokens";

const RANGES = (): { value: CareerRange; label: string }[] => [
  { value: "7d", label: t("progress.career.range7d") },
  { value: "30d", label: t("progress.career.range30d") },
  { value: "year", label: t("progress.career.rangeYear") },
  { value: "all", label: t("progress.career.rangeAll") },
];

const nf = (n: number) => Format.number(n);
const when = (iso: string) => formatDate(new Date(iso), { day: "numeric", month: "short", year: "numeric" });
/** Lower-case inside a sentence, except in German where nouns keep their capital. */
const inSentence = (s: string) => (getLocale() === "de" ? s : s.toLowerCase());
/** The module's sport label in French (unchanged), the localized one otherwise. */
const sportName = (id: string, fr: string) => (getLocale() === "fr" ? fr : Sports.label(id));
const familyName = (id: string, fr: string) => (getLocale() === "fr" ? fr : (Sports.FAMILY_LABEL[id as keyof typeof Sports.FAMILY_LABEL] ?? fr));
/** A distance the module already wrote in French (« 10,4 km »), read back as a number. */
const kmIn = (text: string) => {
  const m = /^([\d\s\u202f\u00a0]+(?:,\d+)?)\s*km/.exec(text);
  return m ? Number(m[1]!.replace(/[\s\u202f\u00a0]/g, "").replace(",", ".")) : NaN;
};
const SINGLE_FOOT: Record<string, string> = { "5": "progress.career.first5k", "10": "progress.career.first10k", "21.1": "progress.career.firstHalf", "42.2": "progress.career.firstMarathon" };

/** A milestone of CareerRules: the module's French as-is, rebuilt from its id in English and German. */
export function milestoneText(m: { id: string; title: string; detail: string; sport?: string }): { title: string; detail: string } {
  if (getLocale() === "fr") return { title: m.title, detail: m.detail };
  const [kind, a, b] = m.id.split(":");
  const n = Number(a);
  const cumulative = t("progress.career.cumulKm");
  if (kind === "sessions") return n === 1 ? { title: t("progress.career.firstSession"), detail: t("progress.career.firstSessionDetail", { sport: m.sport ? Sports.label(m.sport) : "" }) } : { title: t("progress.career.sessionsMark", { count: n }), detail: t("progress.career.sessionsMarkDetail") };
  if (kind === "hours") return { title: t("progress.career.hoursMark", { hours: formatNumber(n) }), detail: t("progress.career.hoursMarkDetail") };
  if (kind === "foot") return { title: t("progress.career.footMark", { km: formatNumber(n) }), detail: cumulative };
  if (kind === "bike") return { title: t("progress.career.bikeMark", { km: formatNumber(n) }), detail: cumulative };
  if (kind === "elevation") return { title: n === 8848 ? t("progress.career.everest") : t("progress.career.elevationMark", { meters: formatNumber(n) }), detail: t("progress.career.elevationMarkDetail") };
  if (kind === "single") {
    const km = kmIn(m.detail);
    const distance = Number.isFinite(km) ? Format.distance(km) : m.detail;
    if (a === "foot" && b && SINGLE_FOOT[b]) return { title: t(SINGLE_FOOT[b] as MessageKey), detail: t("progress.career.singleFootDetail", { distance }) };
    if (a === "bike" && b) return { title: t("progress.career.firstRide", { km: formatNumber(Number(b)) }), detail: t("progress.career.singleBikeDetail", { distance }) };
  }
  return { title: m.title, detail: m.detail };
}

/** A big number with its caption. Never rendered for a figure the data does not prove. */
export function CareerMetric({ value, label, tone, testID }: { value: string; label: string; tone?: "accent" | "amber"; testID?: string }) {
  const { width, fontScale } = useWindowDimensions();
  // The figure was written with the language's separators: French and German group with spaces or dots and use a comma for decimals, English groups with commas.
  const decimal = formatNumber(1.5, 1).charAt(1);
  const match = value.match(/^([\d\s\u202f\u00a0.,']+?)([^\d\s\u202f\u00a0.,'].*)?$/);
  const digits = match ? match[1]!.trim() : "";
  const numeric = match ? Number(digits.split(decimal).map((part) => part.replace(/[^\d]/g, "")).join(".")) : NaN;
  const unit = match ? (match[2] ?? "").trim() : "";
  const compact = Number.isFinite(numeric) && numeric >= 100000 ? `${new Intl.NumberFormat(getLocaleTag(), { notation: "compact", maximumFractionDigits: 1 }).format(numeric)}${unit ? ` ${unit}` : ""}` : value;
  return (
    <View style={[styles.big, (width < 360 || fontScale > 1.3) && { flexBasis: "100%" }]} testID={testID} accessible accessibilityLabel={`${value} ${label}`}>
      <T variant="h1" tone={tone}>
        {compact}
      </T>
      {compact !== value ? <T variant="small">{t("progress.career.exact", { value })}</T> : null}
      <T variant="caption" tone="faint">
        {label}
      </T>
    </View>
  );
}

function Lens({ icon, title, color, children }: { icon: IconName; title: string; color: string; children: React.ReactNode }) {
  return (
    <Card style={{ gap: space.s3 }}>
      <View style={styles.lensHead}>
        <View style={[styles.lensIcon, { borderColor: color }]}>
          <Icon name={icon} size={18} color={color} />
        </View>
        <T variant="h3" style={{ flex: 1 }}>
          {title}
        </T>
      </View>
      {children}
    </Card>
  );
}

function Lenses({ c }: { c: Career }) {
  const d = c.distance;
  const foot = c.lenses.includes("run") || c.lenses.includes("hike");
  return (
    <>
      {foot && d.footKm > 0 ? (
        <Lens icon="run" title={t("progress.career.foot")} color={familyColors.endurance}>
          <View style={styles.grid}>
            <CareerMetric value={Format.distance(d.footKm)} label={t("progress.career.coveredInSessions")} tone="accent" />
            <CareerMetric value={String(d.footSessions)} label={d.footSessions > 1 ? t("progress.career.sessionsWithDistanceMany") : t("progress.career.sessionsWithDistanceOne")} />
            {d.footPace ? <CareerMetric value={Format.pace(d.runKm, d.runMinutes)} label={t("progress.career.runPace")} /> : null}
            {d.footElevation > 0 ? <CareerMetric value={`${nf(d.footElevation)} m`} label={t("progress.career.elevationGain")} /> : null}
          </View>
        </Lens>
      ) : null}
      {c.lenses.includes("bike") && d.bikeKm > 0 ? (
        <Lens icon="bike" title={t("progress.career.bike")} color={colors.am}>
          <View style={styles.grid}>
            <CareerMetric value={Format.distance(d.bikeKm)} label={t("progress.career.coveredInSessions")} tone="amber" />
            <CareerMetric value={String(d.bikeSessions)} label={d.bikeSessions > 1 ? t("progress.career.ridesWithDistanceMany") : t("progress.career.ridesWithDistanceOne")} />
            {d.bikeKmh ? <CareerMetric value={`${Format.number(d.bikeKmh, 1)} km/h`} label={t("progress.career.avgSpeed")} /> : null}
            {d.bikeMinutes ? <CareerMetric value={Format.hours(d.bikeMinutes)} label={t("progress.career.inSaddle")} /> : null}
            {d.bikeElevation > 0 ? <CareerMetric value={`${nf(d.bikeElevation)} m`} label={t("progress.career.elevationGain")} /> : null}
          </View>
        </Lens>
      ) : null}
      {c.lenses.includes("swim") && d.swimMeters > 0 ? (
        <Lens icon="wave" title={t("progress.career.swim")} color="#5AB8FF">
          <View style={styles.grid}>
            <CareerMetric value={d.swimMeters >= 1000 ? `${Format.number(d.swimMeters / 1000, 1)} km` : `${nf(d.swimMeters)} m`} label={t("progress.career.swumInSessions")} />
            <CareerMetric value={String(d.swimSessions)} label={d.swimSessions > 1 ? t("progress.career.sessionsMany") : t("progress.career.sessionsOne")} />
            {d.swimMinutes ? <CareerMetric value={Format.duration(d.swimMinutes)} label={t("progress.career.inWater")} /> : null}
          </View>
        </Lens>
      ) : null}
      {c.lenses.includes("strength") && c.strength.sessions > 0 ? (
        <Lens icon="weight" title={t("progress.career.strength")} color={familyColors.force}>
          <View style={styles.grid}>
            <CareerMetric value={String(c.strength.sessions)} label={c.strength.sessions > 1 ? t("progress.career.detailedMany") : t("progress.career.detailedOne")} />
            <CareerMetric value={nf(c.strength.sets)} label={t("progress.career.sets")} />
            <CareerMetric value={nf(c.strength.reps)} label={t("progress.career.reps")} />
            {c.strength.loadedSets > 0 ? <CareerMetric value={`${nf(c.strength.volumeKg)} kg`} label={t("progress.career.volume")} tone="accent" /> : null}
          </View>
        </Lens>
      ) : null}
      {c.lenses.includes("multi") ? (
        <Lens icon="layers" title={t("progress.career.practices")} color={colors.cy}>
          <ShareBar parts={c.families.map((f) => ({ id: f.id, label: familyName(f.id, f.label), share: f.share || 1 / c.families.length, color: familyColors[f.id] ?? colors.cy }))} />
          {c.sports.slice(0, 5).map((s) => (
            <View key={s.sport} style={styles.rowLine}>
              <T variant="small" tone="default" style={{ flex: 1 }} numberOfLines={1}>
                {sportName(s.sport, s.label)}
              </T>
              <T variant="small">
                {t("common.sessions", { count: s.sessions })}
                {s.minutes ? ` · ${Format.duration(s.minutes)}` : ""}
              </T>
            </View>
          ))}
        </Lens>
      ) : null}
    </>
  );
}

/** « Ma carrière sportive »: everything the account has accomplished, from its own journal. Only what the data proves is shown: no calories
    (TITAN records none), no distance for a sport that measured none, steps apart from session distances, one count per session. */
export function CareerScreen() {
  const navigation = useNavigation();
  useLocale();
  const ranges = RANGES();
  const [range, setRange] = useState<CareerRange>("all");
  const { career: c, loading, stepsLoading, error } = useCareer(range);
  const level = c.rpg.level;
  const rank = level ? rankIdOf(level) : null;
  const accent = rank ? RANK_ACCENT[rank] : colors.cy;

  return (
    <Screen>
      {rank ? (
        <Card tone="accent" style={styles.hero} testID="career-hero">
          <RankCrest rank={rank} size={150} />
          <T variant="eyebrow" color={accent}>
            {t("progress.career.levelRank", { level, name: level && c.rpg.name ? rankName(EffortRules.rank(level).level, c.rpg.name) : c.rpg.name ?? "" })}
          </T>
          <T variant="h2" center>
            {t("progress.career.title")}
          </T>
          {c.first ? (
            <T variant="small" center>
              {t("progress.career.since", { date: when(c.first) })}
            </T>
          ) : null}
        </Card>
      ) : (
        <T variant="h1">{t("progress.career.title")}</T>
      )}
      <View style={styles.ranges} accessibilityRole="tablist" accessibilityLabel={t("progress.career.period")} testID="career-ranges">
        {ranges.map((r) => (
          <Tap key={r.value} haptics={false} accessibilityRole="tab" accessibilityLabel={r.label} accessibilityState={{ selected: range === r.value }} onPress={() => setRange(r.value)} style={[styles.range, range === r.value && styles.rangeOn]}>
            <T variant="caption" color={range === r.value ? spaces.progres.ink : colors.tx2} center>
              {r.label}
            </T>
          </Tap>
        ))}
      </View>
      {loading ? (
        <LoadingCards />
      ) : error ? (
        <ErrorState error={error} onRetry={() => navigation.goBack()} />
      ) : c.empty ? (
        <EmptyState brand icon="trophy" title={range === "all" ? t("progress.career.emptyAllTitle") : t("progress.career.emptyRangeTitle")} text={range === "all" ? t("progress.career.emptyAllText") : t("progress.career.emptyRangeText")} />
      ) : (
        <>
          <Card style={{ gap: space.s3 }}>
            <View style={styles.grid}>
              <CareerMetric value={nf(c.totals.sessions)} label={c.totals.sessions > 1 ? t("progress.career.sessionsMany") : t("progress.career.sessionsOne")} tone="accent" testID="career-sessions" />
              <CareerMetric value={Format.hours(c.totals.minutes)} label={t("progress.career.ofPractice")} testID="career-time" />
              <CareerMetric value={String(c.totals.sports)} label={c.totals.sports > 1 ? t("progress.career.sportsMany") : t("progress.career.sportsOne")} />
              <CareerMetric value={String(c.totals.activeDays)} label={c.totals.activeDays > 1 ? t("progress.career.activeDaysMany") : t("progress.career.activeDaysOne")} />
            </View>
            {c.totals.unmeasuredSessions > 0 ? (
              <T variant="caption" tone="faint">
                {t("progress.career.unmeasured", { count: c.totals.unmeasuredSessions })}
              </T>
            ) : null}
            <Button small kind="secondary" icon="share" label={t("progress.career.yearInPictures", { year: String(new Date().getFullYear()) })} onPress={() => navigation.navigate("Retro", { year: new Date().getFullYear() })} testID="career-retro" />
            <Button small kind="ghost" icon="calendar" label={t("progress.career.monthInPictures")} onPress={() => navigation.navigate("Retro", { year: new Date().getFullYear(), month: new Date().getMonth() })} testID="career-retro-month" />
          </Card>

          {c.distance.footKm + c.distance.bikeKm + c.distance.swimMeters + c.elevation.meters > 0 ? (
            <Card style={{ gap: space.s3 }} testID="career-distances">
              <T variant="eyebrow">{t("progress.career.distances")}</T>
              <View style={styles.grid}>
                {c.distance.footKm > 0 ? <CareerMetric value={Format.distance(c.distance.footKm)} label={t("progress.career.onFoot")} /> : null}
                {c.distance.bikeKm > 0 ? <CareerMetric value={Format.distance(c.distance.bikeKm)} label={t("progress.career.byBike")} /> : null}
                {c.distance.swimMeters > 0 ? <CareerMetric value={c.distance.swimMeters >= 1000 ? `${Format.number(c.distance.swimMeters / 1000, 1)} km` : `${nf(c.distance.swimMeters)} m`} label={t("progress.career.swimming")} /> : null}
                {c.elevation.meters > 0 ? <CareerMetric value={`${nf(c.elevation.meters)} m`} label={t("progress.career.elevationGain")} tone="amber" /> : null}
              </View>
              <T variant="caption" tone="faint">
                {t("progress.career.distancesNote")}
              </T>
            </Card>
          ) : null}

          <Card style={{ gap: space.s2 }} testID="career-steps">
            {/* B1 6.1 / B2 SIM-11: cumulated steps are an estimate, over the period chosen above. */}
            <T variant="eyebrow">{t("progress.career.stepsTitle")}</T>
            {c.steps ? (
              <>
                <T variant="h2">{t("progress.career.stepsTotal", { steps: nf(c.steps.total) })}</T>
                <T variant="caption" tone="faint" testID="career-steps-estimate">
                  {t("progress.career.stepsEstimate", { period: inSentence((ranges.find((r) => r.value === range) ?? ranges[ranges.length - 1]).label) })}
                </T>
                <T variant="small">
                  {/* E3 (C2-P2-7): the iPhone names no Android counter or connector. */}
                  {t(Platform.OS === "ios" ? "progress.career.stepsDaysIos" : "progress.career.stepsDays", { count: c.steps.days })}
                </T>
                <T variant="caption" tone="faint">
                  {t("progress.career.stepsKm", { km: Format.number(c.steps.estimatedKm, 0) })}
                </T>
              </>
            ) : (
              <T variant="small">{stepsLoading ? t("progress.career.stepsLoading") : t("progress.career.stepsNone")}</T>
            )}
          </Card>

          <Lenses c={c} />

          {c.records.length ? (
            <Section title={t("progress.career.records")}>
              <Card style={{ gap: space.s2 }} testID="career-records">
                {c.records.slice(0, 6).map((r) => (
                  <View key={r.id} style={styles.rowLine}>
                    <Icon name="trophy" size={16} color={colors.am} />
                    <T variant="small" tone="default" style={{ flex: 1 }}>
                      {recordLabel(r)} · {sportName(r.sport, r.sportLabel)}
                    </T>
                    <T variant="bodyStrong">{typeof r.value === "number" ? Format.recordValue(r.unit, r.value) : r.value}</T>
                  </View>
                ))}
                <Tap onPress={() => navigation.navigate("Records")} accessibilityLabel={t("progress.career.allRecordsA11y")} style={styles.more}>
                  <T variant="small" tone="accent">
                    {t("progress.career.allRecords")}
                  </T>
                  <Icon name="chevron" size={16} color={spaces.progres.accent} />
                </Tap>
              </Card>
            </Section>
          ) : null}

          <LifeChapters />
          <Section title={t("progress.career.milestones")}>
            {c.milestones.length ? (
              <Card style={{ gap: space.s3 }} testID="career-milestones">
                {c.milestones.slice(0, 8).map((m) => {
                  const text = milestoneText(m);
                  return (
                  <View key={m.id} style={styles.moment}>
                    <View style={[styles.dot, { backgroundColor: m.tone === "amber" ? colors.am : colors.cy }]} />
                    <View style={{ flex: 1 }}>
                      <T variant="bodyStrong">{text.title}</T>
                      <T variant="caption" tone="faint">
                        {when(m.date)} · {text.detail}
                      </T>
                    </View>
                  </View>
                  );
                })}
              </Card>
            ) : (
              <T variant="small">{t("progress.career.milestonesEmpty")}</T>
            )}
          </Section>

          <Section title={t("progress.career.latest")}>
            <Card style={{ gap: space.s1 }} testID="career-timeline">
              {c.timeline.map((s) => (
                <Tap key={s.id} onPress={() => navigation.navigate("SessionDetail", { id: s.id })} accessibilityLabel={`${sportName(s.sport, s.label)}, ${Format.relativeDay(s.date)}`} style={styles.session}>
                  <View style={{ flex: 1 }}>
                    <T variant="bodyStrong" numberOfLines={1}>
                      {sportName(s.sport, s.label)}
                    </T>
                    <T variant="caption" tone="faint">
                      {Format.relativeDay(s.date)}
                    </T>
                  </View>
                  <T variant="small">{[s.km ? Format.distance(s.km) : null, s.minutes ? Format.duration(s.minutes) : null].filter(Boolean).join(" · ") || "—"}</T>
                </Tap>
              ))}
            </Card>
          </Section>

          <T variant="caption" tone="faint">
            {t(Platform.OS === "ios" ? "progress.career.caloriesIos" : "progress.career.calories")}
            {c.excluded > 0 ? ` ${t("progress.career.excluded", { count: c.excluded })}` : ""}
          </T>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: "center", gap: space.s2, paddingVertical: space.s5 },
  grid: { flexDirection: "row", flexWrap: "wrap", rowGap: space.s4, columnGap: space.s3 },
  big: { flexBasis: "47%", flexGrow: 1, flexShrink: 1, minWidth: 120, maxWidth: "100%", gap: 2 },
  lensHead: { flexDirection: "row", alignItems: "center", gap: space.s3 },
  lensIcon: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg3 },
  rowLine: { flexDirection: "row", alignItems: "center", gap: space.s2, minHeight: 28 },
  more: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-end", minHeight: 48, paddingHorizontal: space.s2 },
  ranges: { flexDirection: "row", flexWrap: "wrap", gap: space.s2 },
  range: { flexGrow: 1, flexBasis: "22%", minWidth: 84, minHeight: 44, paddingHorizontal: space.s3, borderRadius: radius.r2, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg2 },
  // The selected period is a selection, not a progression: it takes the colour of the space (Progrès), not cyan.
  rangeOn: { backgroundColor: spaces.progres.accent, borderColor: spaces.progres.accent },
  moment: { flexDirection: "row", alignItems: "flex-start", gap: space.s3 },
  dot: { width: 10, height: 10, borderRadius: 5, marginTop: 6 },
  session: { flexDirection: "row", alignItems: "center", gap: space.s3, minHeight: 48, borderRadius: radius.r2 },
});
