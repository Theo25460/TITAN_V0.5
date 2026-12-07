import { useNavigation } from "@react-navigation/native";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { useOwner } from "../data/auth";
import { t } from "../i18n";
import { dismiss, loadTour, peekTour, progressLabel, saveTour, shouldOffer, TOUR_STEPS, type TourState } from "../lib/tour";
import { Button } from "./Button";
import { Card } from "./Card";
import { T } from "./Text";

/** A quiet invitation on the QG until the tour is finished or dismissed: start, or resume where it stopped. Never a forced screen. */
export function TourCard() {
  const owner = useOwner();
  const navigation = useNavigation();
  const [tour, setTour] = useState<TourState | null>(() => peekTour(owner));
  useEffect(() => {
    let alive = true;
    loadTour(owner).then((s) => alive && setTour(s));
    return () => {
      alive = false;
    };
  }, [owner]);
  if (!tour || !shouldOffer(tour)) return null;
  const started = tour.step > 0;
  return (
    <Card tone="accent" style={{ gap: 8 }} testID="tour-card">
      <T variant="bodyStrong">{started ? t("home.tourCard.resumeTitle") : t("home.tourCard.discoverTitle")}</T>
      <T variant="small" tone="muted">
        {started ? t("home.tourCard.resumeText", { progress: progressLabel(tour) }) : t("home.tourCard.discoverText", { steps: TOUR_STEPS.length })}
      </T>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Button small label={started ? t("home.tourCard.resume") : t("home.tourCard.start")} onPress={() => (navigation as unknown as { navigate: (n: string) => void }).navigate("Guide")} testID="tour-start" />
        <Button
          small
          kind="ghost"
          label={t("common.later")}
          onPress={() => {
            const next = dismiss(tour);
            setTour(next);
            saveTour(owner, next);
          }}
          testID="tour-later"
        />
      </View>
    </Card>
  );
}
