import { useNavigation } from "@react-navigation/native";
import { useEffect, useRef, useState } from "react";
import { BackHandler, StyleSheet, View } from "react-native";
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
import { errorMessage } from "../../lib/errors";
import { colors, radius, space } from "../../theme/tokens";

const PROMISES: [IconName, string, string][] = [
  ["lock", "Profil privé par défaut.", "Rien n’est visible des autres tant que tu ne le partages pas."],
  ["shield", "Aucune progression à acheter.", "L’XP vient uniquement de tes séances réelles."],
  ["download", "Tes données t’appartiennent.", "Export et suppression du compte à tout moment depuis les réglages."],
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
      toast({ kind: "err", title: "Préférences non enregistrées", message: errorMessage(e) });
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
      await save.mutateAsync({ prefs: { favoriteSports: picked.slice(0, 5), weeklyGoalSessions: target, onboardedAt: new Date().toISOString() } });
      if (next === "home") {
        navigation.reset({ index: 0, routes: [{ name: "Tabs" }] });
      } else if (firstSport) {
        navigation.reset({ index: 1, routes: [{ name: "Tabs" }, { name: "SessionForm", params: { sport: firstSport } }] });
      } else {
        navigation.reset({ index: 0, routes: [{ name: "Tabs", params: { screen: "Record" } }] });
      }
    } catch (e) {
      toast({ kind: "err", title: "Préférences non enregistrées", message: errorMessage(e) });
    } finally {
      saving.current = null;
    }
  }

  const popular = [...new Set([...picked, ...Sports.POPULAR])];
  if (intent)
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top }}>
        <Screen>
          <T variant="h1">Par quoi commences-tu ?</T>
          <T tone="muted">Ta séance d’abord. Tes sports, ton rythme et le reste se règlent ensuite, quand tu veux.</T>
          <View style={styles.intent}>
            <T variant="h3" accessibilityRole="header">J’ai fini une séance</T>
            <T variant="small">Choisis le sport : le formulaire s’ouvre, prêt à remplir.</T>
            <SportSearch onPick={(id) => go("session", id)} />
            <SportGrid ids={Sports.POPULAR.slice(0, 8)} onPick={(id) => go("session", id)} />
          </View>
          <View>
            <ListRow icon="play" title="Démarrer une séance" subtitle="En direct, au GPS ou au chrono : choisis ton sport dans Séance." onPress={() => go("start")} testID="onboarding-intent-start" />
            <ListRow icon="upload" title="Importer des séances" subtitle="Ton historique : un export TITAN, un CSV ou une archive Strava." onPress={() => go("import")} testID="onboarding-intent-import" last />
          </View>
          <Button label="Régler d’abord mes sports et mon rythme" kind="ghost" disabled={save.isPending} onPress={() => setIntent(false)} testID="onboarding-customize" />
        </Screen>
      </View>
    );
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top }}>
      <View style={styles.steps} accessibilityRole="progressbar" accessibilityValue={{ min: 1, max: 3, now: step + 1 }} accessibilityLabel={`Étape ${step + 1} sur 3`}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={[styles.stepBar, i <= step && { backgroundColor: colors.cy }]} />
        ))}
      </View>
      <Screen
        key={step}
        footer={
          step === 0 && firstSport ? (
            <View style={styles.actions}>
              <Button label="Préparer ma séance" onPress={() => showPreview(0)} style={{ flex: 2 }} testID="onboarding-preview" />
              <Button label="Régler mon rythme" kind="secondary" onPress={() => setStep(1)} style={{ flex: 2 }} testID="onboarding-next" />
            </View>
          ) : step < 2 ? (
            <View style={styles.actions}>
              {step === 1 ? <Button label="Retour" kind="secondary" onPress={() => setStep(0)} style={{ flex: 1 }} /> : null}
              <Button label={step === 0 ? "Passer" : "Continuer"} onPress={() => step === 0 ? setStep(1) : showPreview(1)} style={{ flex: 2 }} testID="onboarding-next" />
            </View>
          ) : null
        }
      >
        {step === 0 ? (
          <>
            <T variant="eyebrow" tone="accent">
              1 · Tes sports
            </T>
            <T variant="h1">Qu’est-ce que tu pratiques ?</T>
            <T tone="muted">Choisis ton sport pour ta première séance. Tu peux garder jusqu’à 5 sports en favoris.</T>
            <SportSearch onPick={toggle} selected={picked} />
            <SportGrid ids={popular} selected={picked} onPick={toggle} />
            <T variant="small" accessibilityLiveRegion="polite">
              {limitHit ? "5 sports maximum : retire-en un pour en choisir un autre. " : ""}
              {firstLabel ? `Première séance · ${firstLabel}. ${picked.length}/5 favoris.` : "Aucun sport choisi pour l’instant."}
            </T>
          </>
        ) : step === 1 ? (
          <>
            <T variant="eyebrow" tone="accent">
              2 · Ton rythme
            </T>
            <T variant="h1">Combien de jours actifs par semaine ?</T>
            <T tone="muted">C’est ta cadence. Une semaine où tu l’atteins est une semaine tenue. Pas de série à casser : une semaine calme ne t’enlève rien.</T>
            <View style={styles.targets} accessibilityRole="radiogroup">
              {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                <Tap key={n} onPress={() => setTarget(n)} accessibilityRole="radio" accessibilityState={{ checked: target === n }} accessibilityLabel={`${n} jour${n > 1 ? "s" : ""} par semaine`} style={[styles.target, target === n && styles.targetOn]}>
                  <T variant="h2" color={target === n ? colors.cyInk : colors.tx}>
                    {n}
                  </T>
                </Tap>
              ))}
            </View>
            <T variant="small">{target <= 2 ? "Un départ solide, facile à tenir dans une semaine chargée." : target <= 4 ? "Le rythme le plus courant pour progresser durablement." : "Un rythme soutenu : pense aux jours de récupération."} Modifiable à tout moment.</T>
          </>
        ) : (
          <>
            <T variant="eyebrow" tone="accent">
              3 · Première séance
            </T>
            <T variant="h1">Ta première séance</T>
            <T tone="muted">Note une séance que tu as faite, même courte. Elle te servira de repère dans ton journal.</T>
            {firstLabel ? (
              <Card tone="amber" style={styles.demo} testID="onboarding-adventure-demo">
                <Icon name="compass" color={colors.am} />
                <View style={styles.demoCopy}>
                  <T variant="eyebrow" tone="amber">Aperçu · ce qui se passe ensuite</T>
                  <T variant="bodyStrong">Séance · {firstLabel}</T>
                  <T variant="small">TITAN vérifie ta séance, calcule ton XP et fait avancer ton niveau. Quand tu auras choisi un monde, tes séances feront aussi avancer son histoire. Rien n’est gagné avant cette vérification.</T>
                </View>
              </Card>
            ) : null}
            <View style={styles.destinations}>
              <Button label={firstLabel ? `Saisir ma séance · ${firstLabel}` : "Choisir un sport pour ma séance"} icon="plus" loading={save.isPending && saving.current === "record"} disabled={save.isPending} onPress={() => finish("record")} testID="onboarding-finish" />
              <Button label="Aller au QG" kind="secondary" loading={save.isPending && saving.current === "home"} disabled={save.isPending} onPress={() => finish("home")} testID="onboarding-later" />
              <Button label="Retour" kind="ghost" disabled={save.isPending} onPress={() => setStep(previewBack)} />
            </View>
            {PROMISES.map(([icon, title, text]) => (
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
