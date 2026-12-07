import { DateTimePickerAndroid } from "../../components/Picker";
import { useMemo, useState } from "react";
import { View } from "react-native";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Chip } from "../../components/Chip";
import { Field } from "../../components/Field";
import { ProgressBar } from "../../components/Progress";
import { Screen } from "../../components/Screen";
import { Section } from "../../components/Section";
import { Segmented } from "../../components/Segmented";
import { Sheet } from "../../components/Sheet";
import { SportSearch } from "../../components/SportPicker";
import { EmptyState, ErrorState, LoadingCards } from "../../components/States";
import { T } from "../../components/Text";
import { useToast } from "../../components/Toast";
import { Format, Insights, Sports } from "../../core";
import { localDateKey, num } from "../../core/session";
import { formatDate, t, useLocale } from "../../i18n";
import type { Goal } from "../../core/types";
import { useGoals, useLogs, useSaveGoal } from "../../data/hooks";
import { errorMessage } from "../../lib/errors";
import { useOnline } from "../../lib/network";
import { colors, space } from "../../theme/tokens";

const DAY = 86400000;
const METRICS = (): Record<Goal["metric"], { label: string; unit: (n: number) => string; fmt: (v: number) => string }> => ({
  sessions: { label: t("progress.goals.metricSessions"), unit: (n) => (n > 1 ? t("progress.goals.unitSessionsMany") : t("progress.goals.unitSessionsOne")), fmt: (v) => Format.number(v) },
  days: { label: t("progress.goals.metricDays"), unit: (n) => (n > 1 ? t("progress.goals.unitDaysMany") : t("progress.goals.unitDaysOne")), fmt: (v) => Format.number(v) },
  minutes: { label: t("progress.goals.metricTime"), unit: () => "min", fmt: (v) => (v > 0 ? Format.duration(v) : "0 min") },
  distance: { label: t("progress.goals.metricDistance"), unit: () => "km", fmt: (v) => (v > 0 ? Format.distance(v) : "0 km") },
});
const TEMPLATES = () => [
  { title: t("progress.goals.tplMonthTitle"), metric: "days" as const, target: 12, days: 28, sport: null, text: t("progress.goals.tplMonthText") },
  { title: t("progress.goals.tpl100kmTitle"), metric: "distance" as const, target: 100, days: 30, sport: "running", text: t("progress.goals.tpl100kmText") },
  { title: t("progress.goals.tplHoursTitle"), metric: "minutes" as const, target: 600, days: 30, sport: null, text: t("progress.goals.tplHoursText") },
  { title: t("progress.goals.tplRegularTitle"), metric: "sessions" as const, target: 8, days: 28, sport: null, text: t("progress.goals.tplRegularText") },
];
type Template = ReturnType<typeof TEMPLATES>[number];

type EditorState = { old: Goal | null; title: string; metric: Goal["metric"]; sport: string | null; target: string; start: string; end: string };

export function GoalsScreen() {
  useLocale();
  const metrics = METRICS();
  const goals = useGoals();
  const { logs } = useLogs();
  const save = useSaveGoal();
  const toast = useToast();
  const online = useOnline();
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pickSport, setPickSport] = useState(false);
  const list = goals.data ?? [];
  const active = list.filter((g) => !g.archived_at);
  const archived = list.filter((g) => g.archived_at);

  const progress = useMemo(() => new Map(list.map((g) => [g.id, Insights.goalProgress(g, logs, new Date())])), [list, logs]);

  function openNew(tpl?: Template) {
    const start = new Date();
    setError(null);
    setEditor({ old: null, title: tpl?.title ?? "", metric: tpl?.metric ?? "sessions", sport: tpl?.sport ?? null, target: tpl ? String(tpl.target) : "", start: localDateKey(start), end: localDateKey(new Date(start.getTime() + ((tpl?.days ?? 28) - 1) * DAY)) });
  }
  function openEdit(g: Goal) {
    setError(null);
    setEditor({ old: g, title: g.title, metric: g.metric, sport: g.sport, target: String(g.target), start: g.start_date, end: g.end_date });
  }
  function pickDate(which: "start" | "end") {
    if (!editor) return;
    DateTimePickerAndroid.open({
      value: new Date(`${editor[which]}T12:00:00`),
      mode: "date",
      onChange: (e, d) => {
        if (e.type === "set" && d) setEditor((s) => (s ? { ...s, [which]: localDateKey(d) } : s));
      },
    });
  }

  async function submit() {
    if (!editor) return;
    const title = editor.title.replace(/\s+/g, " ").trim().slice(0, 80);
    const target = num(editor.target);
    if (title.length < 2) return setError(t("progress.goals.errName"));
    if (!(target && target > 0) || target > 1000000) return setError(t("progress.goals.errTarget", { max: Format.number(1000000) }));
    if (editor.metric === "distance" && editor.sport && Sports.unitOf(editor.sport) !== "km") return setError(t("progress.goals.errDistance"));
    if (editor.end < editor.start) return setError(t("progress.goals.errOrder"));
    if ((new Date(editor.end).getTime() - new Date(editor.start).getTime()) / DAY > 730) return setError(t("progress.goals.errLength"));
    if (!editor.old && active.length >= 50) return setError(t("progress.goals.errMany"));
    if (!online) return setError(t("progress.goals.errOffline"));
    try {
      await save.mutateAsync({ fields: { title, metric: editor.metric, sport: editor.sport, target, start_date: editor.start, end_date: editor.end }, old: editor.old });
      setEditor(null);
      toast({ kind: "ok", title: editor.old ? t("progress.goals.toastAdjusted") : t("progress.goals.toastCreated") });
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  /* Reversible: archive/restore at once, with an "Annuler" in the toast instead of a confirmation (V12-17). */
  async function toggleArchive(g: Goal) {
    const archiving = !g.archived_at;
    try {
      const row = await save.mutateAsync({ fields: { archived_at: archiving ? new Date().toISOString() : null }, old: g });
      toast({
        kind: "ok",
        title: archiving ? t("progress.goals.toastArchived") : t("progress.goals.toastRestored"),
        message: archiving ? t("progress.goals.toastArchivedText") : undefined,
        action: {
          label: t("common.cancel"),
          onPress: () => save.mutateAsync({ fields: { archived_at: g.archived_at ?? null }, old: row }).catch((e) => toast({ kind: "err", title: t("progress.goals.toastChangeFailed"), message: errorMessage(e) })),
        },
      });
    } catch (e) {
      toast({ kind: "err", title: t("progress.goals.toastChangeFailed"), message: errorMessage(e) });
    }
  }

  const card = (g: Goal) => {
    const p = progress.get(g.id)!;
    const m = metrics[g.metric];
    const remainingDays = Math.max(0, Math.ceil((new Date(`${g.end_date}T23:59:59`).getTime() - Date.now()) / DAY));
    return (
      <Card key={g.id} tone={p.complete ? "accent" : "default"} style={{ gap: space.s3 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
          <Chip label={g.sport ? Sports.label(g.sport) : t("progress.journal.allSports")} />
          <T variant="caption" tone="faint">
            {g.archived_at ? t("progress.goals.archived") : p.ended ? t("progress.goals.ended") : p.upcoming ? t("progress.goals.startsOn", { date: formatDate(new Date(`${g.start_date}T12:00:00`), { day: "numeric", month: "short" }) }) : t("progress.goals.daysLeft", { count: remainingDays })}
          </T>
        </View>
        <T variant="h3">{g.title}</T>
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: 6 }}>
          <T variant="num" tone={p.complete ? "accent" : "default"}>
            {m.fmt(p.value)}
          </T>
          <T variant="small">
            / {m.fmt(Number(g.target))} {g.metric === "sessions" || g.metric === "days" ? m.unit(Number(g.target)) : ""}
          </T>
        </View>
        <ProgressBar value={p.ratio} color={p.complete ? colors.ok : colors.cy} accessibilityLabel={t("progress.goals.progressA11y", { title: g.title, pct: Math.round(p.ratio * 100) })} />
        {p.complete ? <T variant="small" tone="ok">{t("progress.goals.reached")}</T> : g.metric === "minutes" && p.measured < p.sources.length ? <T variant="caption" tone="faint">{t("progress.goals.unmeasured", { count: p.sources.length - p.measured })}</T> : null}
        <View style={{ flexDirection: "row", gap: space.s2 }}>
          {!g.archived_at ? <Button small kind="secondary" icon="edit" label={t("progress.goals.adjust")} onPress={() => openEdit(g)} style={{ flex: 1 }} /> : null}
          <Button small kind="ghost" icon={g.archived_at ? "restore" : "archive"} label={g.archived_at ? t("progress.goals.restore") : t("progress.goals.archive")} onPress={() => toggleArchive(g)} style={{ flex: 1 }} disabled={!online} />
        </View>
      </Card>
    );
  };

  return (
    <>
      <Screen refreshing={goals.isRefetching} onRefresh={() => goals.refetch()} footer={<Button label={t("progress.goals.new")} icon="plus" onPress={() => openNew()} testID="goal-new" />}>
        {goals.isLoading && !goals.data ? (
          <LoadingCards />
        ) : goals.error && !goals.data ? (
          <ErrorState error={goals.error} onRetry={() => goals.refetch()} />
        ) : !active.length ? (
          <>
            <EmptyState brand icon="target" title={t("progress.goals.emptyTitle")} text={t("progress.goals.emptyText")} />
            <Section title={t("progress.goals.ideas")}>
              {TEMPLATES().map((tpl) => (
                <Card key={tpl.title} onPress={() => openNew(tpl)} accessibilityLabel={t("progress.goals.createNamed", { title: tpl.title })} style={{ gap: 4 }}>
                  <T variant="bodyStrong">{tpl.title}</T>
                  <T variant="small">{tpl.text}</T>
                </Card>
              ))}
            </Section>
          </>
        ) : (
          <Section title={t("progress.goals.current", { count: active.length })}>{active.map(card)}</Section>
        )}
        {archived.length ? <Section title={t("progress.goals.archives", { count: archived.length })}>{archived.slice(0, 20).map(card)}</Section> : null}
      </Screen>

      <Sheet
        visible={!!editor}
        onClose={() => setEditor(null)}
        title={editor?.old ? t("progress.goals.editTitle") : t("progress.goals.new")}
        footer={
          <View style={{ gap: 6 }}>
            {error ? <T variant="small" tone="err" accessibilityRole="alert">{error}</T> : null}
            <Button label={editor?.old ? t("common.save") : t("progress.goals.create")} loading={save.isPending} onPress={submit} testID="goal-save" />
          </View>
        }
      >
        {editor ? (
          <>
            <Field label={t("progress.goals.name")} value={editor.title} onChangeText={(title) => setEditor({ ...editor, title })} maxLength={80} placeholder={t("progress.goals.namePlaceholder")} testID="goal-title" />
            <Segmented value={editor.metric} onChange={(metric) => setEditor({ ...editor, metric })} options={(Object.keys(metrics) as Goal["metric"][]).map((k) => ({ value: k, label: metrics[k].label }))} accessibilityLabel={t("progress.goals.measure")} />
            <Field label={t("progress.goals.targetLabel", { unit: editor.metric === "minutes" ? "minutes" : editor.metric === "distance" ? "km" : metrics[editor.metric].unit(2) })} value={editor.target} onChangeText={(target) => setEditor({ ...editor, target })} keyboardType="decimal-pad" testID="goal-target" />
            <View style={{ gap: 6 }}>
              <T variant="caption" tone="muted">
                {t("progress.goals.sport")}
              </T>
              <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
                <Chip label={t("progress.journal.allSports")} selected={!editor.sport} onPress={() => setEditor({ ...editor, sport: null })} />
                {editor.sport ? <Chip label={Sports.label(editor.sport)} selected onPress={() => setPickSport(true)} /> : <Chip label={t("progress.goals.chooseSport")} icon="search" onPress={() => setPickSport(true)} />}
              </View>
              {pickSport ? (
                <SportSearch
                  onPick={(s) => {
                    setEditor({ ...editor, sport: s });
                    setPickSport(false);
                  }}
                />
              ) : null}
            </View>
            <View style={{ flexDirection: "row", gap: space.s2 }}>
              <Button kind="secondary" small icon="calendar" label={t("progress.goals.from", { date: formatDate(new Date(`${editor.start}T12:00:00`), { day: "numeric", month: "short" }) })} onPress={() => pickDate("start")} style={{ flex: 1 }} />
              <Button kind="secondary" small icon="flag" label={t("progress.goals.to", { date: formatDate(new Date(`${editor.end}T12:00:00`), { day: "numeric", month: "short", year: "2-digit" }) })} onPress={() => pickDate("end")} style={{ flex: 1 }} />
            </View>
          </>
        ) : null}
      </Sheet>
    </>
  );
}
