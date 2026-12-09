/* B1 § 6.1 / B2 SIM-03 on Android (E4.1, B2-05, REPO-B2-04, E2 R-20). After a confirmed session of an athlete who went straight to
   the session from the first screen (onboardedAt set, the four steps skipped), the optional heading of the website
   (js/app/onboarding.js capView): a main sport, active days per week, « Garder ce cap » or « Plus tard ». Both end the offer for the
   ACCOUNT (owner's decision of 09/12/2026): onboardingComplete is a field the server already keeps, so another phone or the website
   do not offer it again by themselves. Nothing is saved before a choice; the cadence can be changed later in the profile. */
import { useState } from "react";
import { View } from "react-native";
import { Sports } from "../core";
import type { TrainingLog } from "../core/types";
import { usePrefs, useSavePrefs } from "../data/hooks";
import { t } from "../i18n";
import { errorMessage } from "../lib/errors";
import { space } from "../theme/tokens";
import { Button } from "./Button";
import { Card } from "./Card";
import { Chip } from "./Chip";
import { T } from "./Text";
import { useToast } from "./Toast";

/** Offered once the first-run doors were used without the four steps, until the account keeps a heading or puts it off. */
export function capOffered(user: Record<string, unknown> | null | undefined) {
  return !!user && typeof user.onboardedAt === "string" && user.onboardedAt !== "legacy" && user.onboardingComplete !== true;
}

type Props = { log: TrainingLog; logs: TrainingLog[]; user: Record<string, unknown> | null | undefined };
/** Nothing is mounted (and no save is prepared) unless the heading is offered. */
export function CapCard(props: Props) {
  return capOffered(props.user) ? <CapOffer {...props} /> : null;
}

function CapOffer({ log, logs }: Props) {
  const prefs = usePrefs();
  const save = useSavePrefs();
  const toast = useToast();
  const [done, setDone] = useState(false);
  const own = [log.sport, ...logs.map((l) => l.sport)];
  const choices = [...new Set([...own, ...prefs.favoriteSports, ...Sports.POPULAR])].filter((s): s is string => typeof s === "string" && s.length > 0).slice(0, 8);
  const [sport, setSport] = useState<string>(log.sport);
  const [target, setTarget] = useState<number>(prefs.weeklyGoalSessions);
  if (done) return null;

  async function choose(keep: boolean) {
    try {
      await save.mutateAsync({ prefs: keep
        ? { favoriteSports: [sport, ...prefs.favoriteSports.filter((s) => s !== sport)].slice(0, 5), weeklyGoalSessions: target, onboardingComplete: true }
        : { onboardingComplete: true } });
      setDone(true);
      toast({ kind: "ok", title: keep ? t("session.cap.kept") : t("session.cap.later"), message: keep ? t("session.cap.keptText") : t("session.cap.laterText") });
    } catch (e) {
      toast({ kind: "err", title: t("session.cap.notSaved"), message: errorMessage(e) });
    }
  }

  return (
    <Card testID="session-cap" style={{ gap: space.s3 }}>
      <T variant="h3" accessibilityRole="header">{t("session.cap.title")}</T>
      <T variant="small" tone="muted">{t("session.cap.text")}</T>
      <T variant="bodyStrong">{t("session.cap.sport")}</T>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }} accessibilityRole="radiogroup">
        {choices.map((id) => <Chip key={id} label={Sports.label(id)} selected={sport === id} onPress={() => setSport(id)} testID={`cap-sport-${id}`} />)}
      </View>
      <T variant="bodyStrong">{t("session.cap.days")}</T>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }} accessibilityRole="radiogroup">
        {[1, 2, 3, 4, 5, 6, 7].map((n) => <Chip key={n} label={String(n)} selected={target === n} onPress={() => setTarget(n)} testID={`cap-days-${n}`} />)}
      </View>
      <T variant="caption" tone="faint">{t("session.cap.calm")}</T>
      <Button label={t("session.cap.keep")} onPress={() => choose(true)} loading={save.isPending} disabled={save.isPending} testID="cap-keep" />
      <Button label={t("session.cap.laterButton")} kind="ghost" onPress={() => choose(false)} disabled={save.isPending} testID="cap-later" />
    </Card>
  );
}
