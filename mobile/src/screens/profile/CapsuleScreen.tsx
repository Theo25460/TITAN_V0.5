/* AUD-40: « Lettres à moi-même ». TITAN keeps a letter, hides it until its date, then shows it with the month lived then and now. L5: they
   are read from the notebook, the letters that arrived first; writing one stays possible, behind a quiet button. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Notifications from "expo-notifications";
import { useState } from "react";
import { View } from "react-native";
import { Card } from "../../components/Card";
import { Screen } from "../../components/Screen";
import { T } from "../../components/Text";
import { useToast } from "../../components/Toast";
import { Format } from "../../core";
import * as api from "../../data/api";
import { useOwner } from "../../data/auth";
import { errorMessage } from "../../lib/errors";
import { useOnline } from "../../lib/network";
import { ACCENT, CHANNELS, ensureChannels } from "../../lib/notificationChannels";
import { formatDate, t, useLocale } from "../../i18n";
import { layout } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { Chip, TextField } from "../../ui/Controls";
import { ListRow, Section } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Skeleton } from "../../ui/Skeleton";
import { Txt } from "../../ui/Txt";

export const capsulesKey = (owner: string) => ["capsules", owner] as const;
const longDate = (d: string) => formatDate(new Date(`${d.slice(0, 10)}T12:00:00`), { day: "numeric", month: "long", year: "numeric" });

export function useCapsules() {
  const owner = useOwner();
  return useQuery({ queryKey: capsulesKey(owner), queryFn: () => api.fetchCapsules(owner), staleTime: 5 * 60_000 });
}

async function notifyOn(deliverOn: string) {
  try {
    if (!(await Notifications.getPermissionsAsync()).granted) return;
    await ensureChannels();
    const at = new Date(`${deliverOn}T09:00:00`);
    if (at.getTime() <= Date.now()) return;
    await Notifications.scheduleNotificationAsync({
      content: { title: t("progress.capsule.notifTitle"), body: t("progress.capsule.notifBody"), data: { url: "titan://capsules" }, color: ACCENT },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNELS.recap.id },
    });
  } catch {
    // The letter is kept by the server either way; the QG shows it on its date.
  }
}

/** The month lived when the letter was written, then the one of today: two sentences, no judgement. */
// i18n-dynamic: "adventure.letters."
const month = (key: "then" | "now", p: api.Practice) => t(`adventure.letters.${key}`, { days: t("adventure.letters.days", { count: p.days }), time: Format.duration(p.minutes) });
const DELAYS = [3, 6, 12] as const, LENGTH = 500;

/** The words and the day they come back: a sheet, so that nothing asks for a letter on the page itself. */
function WriteSheet({ busy, onSeal, onClose }: { busy: boolean; onSeal: (message: string, months: 3 | 6 | 12) => void; onClose: () => void }) {
  const online = useOnline();
  const [message, setMessage] = useState(""), [months, setMonths] = useState<3 | 6 | 12>(6);
  return (
    <LocalSheet visible title={t("adventure.letters.write")} onClose={onClose}
      footer={<Button label={t("progress.capsule.seal")} loading={busy} disabled={!message.trim() || !online} onPress={() => onSeal(message.trim(), months)} testID="capsule-send" />}>
      <View style={{ gap: 20 }}>
        <View style={{ gap: 6 }}>
          <TextField label={t("progress.capsule.letter")} value={message} onChangeText={(v) => setMessage(v.slice(0, LENGTH))} multiline placeholder={t("progress.capsule.placeholder")} testID="capsule-message" />
          <Txt as="secondary">{t("adventure.letters.left", { n: message.length })}</Txt>
        </View>
        <View style={{ gap: 6 }}>
          <Txt as="secondary">{t("adventure.letters.when")}</Txt>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {DELAYS.map((m) => <Chip key={m} label={m === 12 ? t("progress.capsule.inYear") : t("progress.capsule.inMonths", { months: m })} selected={months === m} onPress={() => setMonths(m)} testID={`capsule-delay-${m}`} />)}
          </View>
        </View>
        <Txt as="secondary">{t("progress.capsule.privacy")}</Txt>
        {online ? null : <Txt as="secondary" tone="attention">{t("progress.capsule.needOnline")}</Txt>}
      </View>
    </LocalSheet>
  );
}

export function CapsuleScreen() {
  useLocale();
  const owner = useOwner(), q = useCapsules(), qc = useQueryClient(), toast = useToast(), online = useOnline();
  const [openedNow, setOpenedNow] = useState<string | null>(null), [writing, setWriting] = useState(false);
  const write = useMutation({
    mutationFn: async ({ message, months }: { message: string; months: 3 | 6 | 12 }) => {
      if (!online) throw new Error(t("progress.capsule.needOnline"));
      return api.capsuleCreate(owner, message, months);
    },
    onSuccess: async (r) => {
      setWriting(false);
      toast({ kind: "ok", title: t("progress.capsule.sealed"), message: t("progress.capsule.sealedText", { date: longDate(r.deliverOn) }) });
      await notifyOn(r.deliverOn);
      qc.invalidateQueries({ queryKey: capsulesKey(owner) });
    },
    onError: (e) => toast({ kind: "err", title: t("progress.capsule.notSent"), message: errorMessage(e) }),
  });
  const open = useMutation({
    mutationFn: (id: string) => api.capsuleOpen(owner, id),
    onSuccess: (_r, id) => {
      setOpenedNow(id);
      qc.invalidateQueries({ queryKey: capsulesKey(owner) });
    },
    onError: (e) => toast({ kind: "err", title: errorMessage(e) }),
  });
  if (!q.data) return (
    <Screen>{q.isLoading ? <Skeleton rows={3} /> : (
      <View style={{ gap: 16 }}><Txt accessibilityRole="alert">{errorMessage(q.error)}</Txt><Button kind="secondary" label={t("common.retry")} onPress={() => void q.refetch()} testID="capsule-retry" /></View>
    )}</Screen>
  );
  const { delivered, waiting } = q.data;
  return (
    <Screen onRefresh={() => void q.refetch()} refreshing={q.isRefetching}>
      <View style={{ gap: layout.section }} testID="capsules">
        {delivered.length ? (
          <Section first title={t("progress.capsule.arrived")}>
            <View style={{ gap: 24 }}>
              {delivered.map((c) => (
                <View key={c.id} style={{ gap: 8 }} testID={`capsule-${c.id}`}>
                  <Txt as="secondary">{t("progress.capsule.writtenOn", { date: longDate(c.writtenOn) })}</Txt>
                  {c.opened || openedNow === c.id ? <>
                    <Txt>{t("progress.capsule.quote", { message: c.message })}</Txt>
                    <Txt as="secondary">{month("then", c.then)}</Txt>
                    <Txt as="secondary">{month("now", c.now)}</Txt>
                  </> : <Button label={t("progress.capsule.open")} loading={open.isPending && open.variables === c.id} onPress={() => open.mutate(c.id)} testID={`capsule-open-${c.id}`} />}
                </View>
              ))}
            </View>
          </Section>
        ) : null}
        {waiting.length ? (
          <Section first title={t("progress.capsule.onTheWay")}>
            <View>{waiting.map((c, i) => <ListRow key={c.id} last={i === waiting.length - 1} title={t("adventure.letters.arrives", { date: longDate(c.deliverOn) })} testID={`capsule-waiting-${c.id}`} />)}</View>
          </Section>
        ) : null}
        {delivered.length || waiting.length ? null : <Txt>{t("adventure.letters.none")}</Txt>}
        <Button kind="secondary" label={t("adventure.letters.write")} onPress={() => setWriting(true)} testID="capsule-write" />
      </View>
      {writing ? <WriteSheet busy={write.isPending} onClose={() => setWriting(false)} onSeal={(message, months) => write.mutate({ message, months })} /> : null}
    </Screen>
  );
}

/** QG: a letter whose date has come and that is not opened yet. */
export function CapsuleArrivedCard({ onPress }: { onPress: () => void }) {
  useLocale();
  const q = useCapsules();
  const waiting = q.data?.delivered.filter((c) => !c.opened) ?? [];
  if (!waiting.length) return null;
  return (
    <Card tone="amber" onPress={onPress} accessibilityLabel={t("progress.capsule.arrivedA11y")} testID="qg-capsule">
      <T variant="eyebrow" tone="amber">{t("progress.capsule.selfLetter")}</T>
      <T variant="bodyStrong">{t("progress.capsule.waiting", { date: longDate(waiting[0].writtenOn) })}</T>
    </Card>
  );
}
