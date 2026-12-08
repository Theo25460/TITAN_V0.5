/* AUD-48: « Mes chapitres » — named periods of one's sporting life, each told in figures (days, effort, sessions). */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { View } from "react-native";
import { Format } from "../core";
import * as api from "../data/api";
import { useOwner } from "../data/auth";
import { formatDate, t, useLocale } from "../i18n";
import { errorMessage } from "../lib/errors";
import { useOnline } from "../lib/network";
import { space } from "../theme/tokens";
import { Button } from "./Button";
import { Card } from "./Card";
import { Field } from "./Field";
import { T } from "./Text";
import { useToast } from "./Toast";

const d = (iso: string) => formatDate(new Date(`${iso.slice(0, 10)}T12:00:00`), { day: "numeric", month: "short", year: "numeric" });

export function LifeChapters() {
  const owner = useOwner();
  useLocale();
  const qc = useQueryClient();
  const toast = useToast();
  const online = useOnline();
  const [title, setTitle] = useState("");
  const q = useQuery({ queryKey: ["chapters", owner], queryFn: () => api.fetchChapters(owner).catch(() => null), staleTime: 5 * 60_000 });
  const act = useMutation({
    mutationFn: async ({ fn }: { fn: () => Promise<unknown>; ok: string }) => {
      if (!online) throw new Error(t("progress.chapters.needConnection"));
      return fn();
    },
    onSuccess: (_r, v) => {
      toast({ kind: "ok", title: v.ok });
      setTitle("");
      qc.invalidateQueries({ queryKey: ["chapters", owner] });
    },
    onError: (e) => toast({ kind: "err", title: t("progress.chapters.actionFailed"), message: errorMessage(e) }),
  });
  if (q.data === null) return null;
  const list = q.data ?? [];
  return (
    <Card style={{ gap: space.s3 }} testID="life-chapters">
      <T variant="eyebrow" tone="accent">{t("progress.chapters.title")}</T>
      <T variant="small" tone="muted">{t("progress.chapters.intro")}</T>
      {list.map((c) => (
        <View key={c.id} style={{ gap: 2 }} testID={`chapter-${c.id}`}>
          <T variant="bodyStrong">{c.title}</T>
          <T variant="caption" tone="muted">
            {d(c.startsOn)} → {c.open ? t("progress.plan.today") : d(c.endsOn!)} · {t("progress.recap.activeDays", { count: c.days })} · {Format.duration(c.minutes)} · {t("common.sessions", { count: c.sessions })}
          </T>
          {c.open ? <Button small kind="ghost" label={t("progress.chapters.close")} onPress={() => act.mutate({ fn: () => api.chapterClose(owner, c.id), ok: t("progress.chapters.closed") })} /> : null}
        </View>
      ))}
      <Field label={t("progress.chapters.new")} value={title} onChangeText={setTitle} maxLength={60} placeholder={t("progress.chapters.placeholder")} testID="chapter-title" />
      <Button small kind="secondary" label={t("progress.chapters.start")} disabled={title.trim().length < 2 || !online} loading={act.isPending} onPress={() => act.mutate({ fn: () => api.chapterStart(owner, title.trim()), ok: t("progress.chapters.opened") })} testID="chapter-start" />
    </Card>
  );
}
