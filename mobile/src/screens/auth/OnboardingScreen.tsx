import { useNavigation } from "@react-navigation/native";
import { useEffect, useRef, useState } from "react";
import { BackHandler, Platform, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Icon, type IconName } from "../../components/Icon";
import { ListRow } from "../../components/ListRow";
import { Tap } from "../../components/Pressable";
import { Screen } from "../../components/Screen";
import { SportGrid, SportSearch } from "../../components/SportPicker";
import { T } from "../../components/Text";
import { useToast } from "../../components/Toast";
import { Sports } from "../../core";
import { usePrefs, useSavePrefs } from "../../data/hooks";
import { t } from "../../i18n";
import { errorMessage } from "../../lib/errors";
import { colors, radius, space } from "../../theme/tokens";

const promises = (): [IconName, string, string][] => [
  ["lock", t("auth.onboarding.promisePrivateTitle"), t("auth.onboarding.promisePrivateText")],
  ["shield", t("auth.onboarding.promiseNoPayTitle"), t("auth.onboarding.promiseNoPayText")],
  ["download", t("auth.onboarding.promiseDataTitle"), t("auth.onboarding.promiseDataText")],
];

type Intent = "session" | "start" | "import";

/** First run. B2 SIM-03: it opens on what the person came to do — « J'ai fini une séance » (a sport, then the real form),
    « Démarrer une séance » (the Séance tab: live, GPS, stopwatch), « Importer » (the history import). Each one ends the first-run
    flow without asking anything else; favourites and rhythm are kept as they are and stay in Mes sports and Ma semaine type.
    The former steps (sports, optional weekly rhythm, a preview before the real session) are one touch away, unchanged. */
export function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const prefs = usePrefs();
  const save = useSavePrefs();
  const toast = useToast();
  const navigation = useNavigation();
  const [intent, setIntent] = useState(true);
  const [step, setStep] = useState(0);
  const [previewBack, setPreviewBack] = useState(1);
  const [picked, setPicked] = useState<string[]>(prefs.favoriteSports.slice(0, 5));
  const [target, setTarget] = useState(prefs.weeklyGoalSessions);
  const [limitHit, setLimitHit] = useState(false);
  const saving = useRef<"record" | "home" | Intent | null>(null);
  const firstSport = picked.find((id) => Sports.conf(id));
  const firstLabel = firstSport ? Sports.label(firstSport) : null;

  useEffect(() => {
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      if (saving.current) return true;
      if (intent) return false;
      if (step === 0) {
        setIntent(true);
        return true;
      }
      setStep(step === 2 ? previewBack : 0);
      return true;
    });
    return () => back.remove();
  }, [intent, step, previewBack]);

  /** The first useful action, at once: the first-run flow is marked done with the preferences as they are, then the action opens. */
  async function go(kind: Intent, sport?: string) {
    if (saving.current) return;
    saving.current = kind;
    try {
      await save.mutateAsync({ prefs: { favoriteSports: prefs.favoriteSports.slice(0, 5), weeklyGoalSessions: prefs.weeklyGoalSessions, onboardedAt: new Date().toISOString() } });
      if (kind === "session" && sport) navigation.reset({ index: 1, routes: [{ name: "Tabs" }, { name: "SessionForm", params: { sport } }] });
      else if (kind === "import") navigation.reset({ index: 1, routes: [{ name: "Tabs" }, { name: "HistoryImport" }] });
      else navigation.reset({ index: 0, routes: [{ name: "Tabs", params: { screen: "Record" } }] });
    } catch (e) {
      toast({ kind: "err", title: t("auth.onboarding.saveError"), message: errorMessage(e) });
    } finally {
      saving.current = null;
    }
  }

  const toggle = (id: string) => {
    setLimitHit(false);
    setPicked((p) => (p.includes(id) ? p.filter((s) => s !== id) : p.length >= 5 ? (setLimitHit(true), p) : [...p, id]));
  };

  function showPreview(from: number) {
    setPreviewBack(from);
    setStep(2);
  }

  async function finish(next: "record" | "home") {
    if (saving.current) return;
    saving.current = next;
    try {
      // The four steps chose sports and a cadence: the optional heading after the first session is not offered (E4.1, B2-05).
      await save.mutateAsync({ prefs: { favoriteSports: picked.slice(0, 5), weeklyGoalSessions: target, onboardedAt: new Date().toISOString(), onboardingComplete: true } });
      if (next === "home") {
        navigation.reset({ index: 0, routes: [{ name: "Tabs" }] });
      } else if (firstSport) {
        navigation.reset({ index: 1, routes: [{ name: "Tabs" }, { name: "SessionForm", params: { sport: firstSport } }] });
      } else {
        navigation.reset({ index: 0, routes: [{ name: "Tabs", params: { screen: "Record" } }] });
      }
    } catch (e) {
      toast({ kind: "err", title: t("auth.onboarding.saveError"), message: errorMessage(e) });
    } finally {
      saving.current = null;
    }
  }

  const popular = [...new Set([...picked, ...Sports.POPULAR])];
  // iOS has no hardware Back (C1 P2-7): step 1 shows a visible way back to the first choice, where Android uses the Back key.
  const iosBack = Platform.OS === "ios" && step === 0 ? <Button label={t("common.back")} kind="secondary" onPress={() => setIntent(true)} style={{ flex: 1 }} testID="onboarding-back-intent" /> : null;
  if (intent)
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top }}>
        <Screen>
          <T variant="h1">{t("auth.onboarding.intentTitle")}</T>
          <T tone="muted">{t("auth.onboarding.intentIntro")}</T>
          <View style={styles.intent}>
            <T variant="h3" accessibilityRole="header">{t("auth.onboarding.intentDone")}</T>
            <T variant="small">{t("auth.onboarding.intentDoneHint")}</T>
            <SportSearch onPick={(id) => go("session", id)} />
            <SportGrid ids={Sports.POPULAR.slice(0, 8)} onPick={(id) => go("session", id)} />
          </View>
          <View>
            <ListRow icon="play" title={t("auth.onboarding.intentStart")} subtitle={t("auth.onboarding.intentStartHint")} onPress={() => go("start")} testID="onboarding-intent-start" />
            <ListRow icon="upload" title={t("auth.onboarding.intentImport")} subtitle={t("auth.onboarding.intentImportHint")} onPress={() => go("import")} testID="onboarding-intent-import" last />
          </View>
          <Button label={t("auth.onboarding.customize")} kind="ghost" disabled={save.isPending} onPress={() => setIntent(false)} testID="onboarding-customize" />
        </Screen>
      </View>
    );
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top }}>
      <View style={styles.steps} accessibilityRole="progressbar" accessibilityValue={{ min: 1, max: 3, now: step + 1 }} accessibilityLabel={t("common.stepOf", { step: step + 1, total: 3 })}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={[styles.stepBar, i <= step && { backgroundColor: colors.cy }]} />
        ))}
      </View>
      <Screen
        key={step}
        footer={
          step === 0 && firstSport ? (
            <View style={styles.actions}>
              {iosBack}
              <Button label={t("auth.onboarding.preview")} onPress={() => showPreview(0)} style={{ flex: 2 }} testID="onboarding-preview" />
              <Button label={t("auth.onboarding.setRhythm")} kind="secondary" onPress={() => setStep(1)} style={{ flex: 2 }} testID="onboarding-next" />
            </View>
          ) : step < 2 ? (
            <View style={styles.actions}>
              {step === 1 ? <Button label={t("common.back")} kind="secondary" onPress={() => setStep(0)} style={{ flex: 1 }} /> : iosBack}
              <Button label={step === 0 ? t("common.skip") : t("common.continue")} onPress={() => step === 0 ? setStep(1) : showPreview(1)} style={{ flex: 2 }} testID="onboarding-next" />
            </View>
          ) : null
        }
      >
        {step === 0 ? (
          <>
            <T variant="eyebrow" tone="accent">
              {t("auth.onboarding.step1Eyebrow")}
            </T>
            <T variant="h1">{t("auth.onboarding.step1Title")}</T>
            <T tone="muted">{t("auth.onboarding.step1Intro")}</T>
            <SportSearch onPick={toggle} selected={picked} />
            <SportGrid ids={popular} selected={picked} onPick={toggle} />
            <T variant="small" accessibilityLiveRegion="polite">
              {limitHit ? `${t("auth.onboarding.limitHit")} ` : ""}
              {firstLabel ? t("auth.onboarding.firstPick", { sport: firstLabel, picked: picked.length }) : t("auth.onboarding.noneYet")}
            </T>
          </>
        ) : step === 1 ? (
          <>
            <T variant="eyebrow" tone="accent">
              {t("auth.onboarding.step2Eyebrow")}
            </T>
            <T variant="h1">{t("auth.onboarding.step2Title")}</T>
            <T tone="muted">{t("auth.onboarding.step2Intro")}</T>
            <View style={styles.targets} accessibilityRole="radiogroup">
              {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                <Tap key={n} onPress={() => setTarget(n)} accessibilityRole="radio" accessibilityState={{ checked: target === n }} accessibilityLabel={t("auth.onboarding.daysPerWeek", { count: n })} style={[styles.target, target === n && styles.targetOn]}>
                  <T variant="h2" color={target === n ? colors.cyInk : colors.tx}>
                    {n}
                  </T>
                </Tap>
              ))}
            </View>
            <T variant="small">{target <= 2 ? t("auth.onboarding.rhythmLow") : target <= 4 ? t("auth.onboarding.rhythmMid") : t("auth.onboarding.rhythmHigh")} {t("auth.onboarding.changeable")}</T>
          </>
        ) : (
          <>
            <T variant="eyebrow" tone="accent">
              {t("auth.onboarding.step3Eyebrow")}
            </T>
            <T variant="h1">{t("auth.onboarding.step3Title")}</T>
            <T tone="muted">{t("auth.onboarding.step3Intro")}</T>
            {firstLabel ? (
              <Card tone="amber" style={styles.demo} testID="onboarding-adventure-demo">
                <Icon name="compass" color={colors.am} />
                <View style={styles.demoCopy}>
                  <T variant="eyebrow" tone="amber">{t("auth.onboarding.demoEyebrow")}</T>
                  <T variant="bodyStrong">{t("auth.onboarding.demoSport", { sport: firstLabel })}</T>
                  <T variant="small">{t("auth.onboarding.demoText")}</T>
                </View>
              </Card>
            ) : null}
            <View style={styles.destinations}>
              <Button label={firstLabel ? t("auth.onboarding.finishWithSport", { sport: firstLabel }) : t("auth.onboarding.finishNoSport")} icon="plus" loading={save.isPending && saving.current === "record"} disabled={save.isPending} onPress={() => finish("record")} testID="onboarding-finish" />
              <Button label={t("auth.onboarding.goHome")} kind="secondary" loading={save.isPending && saving.current === "home"} disabled={save.isPending} onPress={() => finish("home")} testID="onboarding-later" />
              <Button label={t("common.back")} kind="ghost" disabled={save.isPending} onPress={() => setStep(previewBack)} />
            </View>
            {promises().map(([icon, title, text]) => (
              <View key={title} style={styles.promise}>
                <Icon name={icon} size={22} color={colors.cy} />
                <View style={{ flex: 1 }}>
                  <T variant="bodyStrong">{title}</T>
                  <T variant="small">{text}</T>
                </View>
              </View>
            ))}
          </>
        )}
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  steps: { flexDirection: "row", gap: 6, paddingHorizontal: space.s4, paddingVertical: space.s3 },
  stepBar: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.bg4 },
  actions: { flexDirection: "row", gap: space.s3 },
  destinations: { gap: space.s2 },
  intent: { gap: space.s3, paddingTop: space.s3, borderTopWidth: 2, borderTopColor: colors.tx },
  demo: { flexDirection: "row", alignItems: "flex-start", gap: space.s3 },
  demoCopy: { flex: 1, gap: space.s1 },
  targets: { flexDirection: "row", gap: 6 },
  target: { flex: 1, aspectRatio: 0.8, minHeight: 48, borderRadius: radius.r2, backgroundColor: colors.bg2, borderWidth: 1, borderColor: colors.line2, alignItems: "center", justifyContent: "center" },
  targetOn: { backgroundColor: colors.cy, borderColor: colors.cy },
  promise: { flexDirection: "row", gap: space.s3, padding: space.s4, borderRadius: radius.r3, backgroundColor: colors.bg2 },
});
