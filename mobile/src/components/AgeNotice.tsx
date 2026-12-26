/* R7: an account older than the question can say its age, once and without being held back: « Plus tard » closes it for good, and the row
   stays in Réglages, Confidentialité. It waits for the tabs and for the end of an outing, like « Mets TITAN à jour ». */
import { NavigationContainerRefContext } from "@react-navigation/native";
import { useContext, useEffect, useState } from "react";
import { View } from "react-native";
import type { AgeBand } from "../core";
import { declareAge, useAccords } from "../data/accords";
import { t } from "../i18n";
import { useOnline } from "../lib/network";
import { ownerKey, readJSON, writeJSON } from "../lib/storage";
import { useGpsRecording } from "../lib/useGpsRecording";
import { Button } from "../ui/Button";
import { LocalSheet } from "../ui/Sheet";
import { AgeChoice } from "./AgeChoice";

const key = (owner: string) => ownerKey("age-asked", owner);

export function AgeNotice() {
  const { owner, ageMissing, ageRequired } = useAccords();
  const online = useOnline();
  return owner && ageMissing && !ageRequired && online ? <Waiting key={owner} owner={owner} /> : null;
}

function Waiting({ owner }: { owner: string }) {
  const container = useContext(NavigationContainerRefContext);
  const outing = useGpsRecording();
  const [asked, setAsked] = useState(true);
  const [quiet, setQuiet] = useState(false);
  useEffect(() => { let here = true; void readJSON<boolean>(key(owner), false).then((v) => { if (here) setAsked(v); }); return () => { here = false; }; }, [owner]);
  useEffect(() => {
    const look = () => { const routes = container?.getRootState()?.routes; setQuiet(!routes || routes[routes.length - 1]?.name === "Tabs"); };
    look();
    return container?.addListener("state", look);
  }, [container]);
  if (asked || !quiet || !outing || outing.rec) return null;
  return <Question onDone={() => { setAsked(true); void writeJSON(key(owner), true).catch(() => {}); }} />;
}

function Question({ onDone }: { onDone: () => void }) {
  const [band, setBand] = useState<AgeBand | null>(null), [error, setError] = useState<string>(), [busy, setBusy] = useState(false);
  const save = async () => {
    if (!band) return setError(t("accords.age.missing"));
    setBusy(true);
    try { await declareAge(band); onDone(); } catch { setError(t("accords.age.failed")); setBusy(false); }
  };
  return (
    <LocalSheet visible onClose={onDone} title={t("accords.age.title")} footer={
      <View style={{ gap: 8 }}>
        <Button label={t("accords.age.save")} loading={busy} onPress={save} testID="age-save" />
        <Button kind="secondary" label={t("common.later")} onPress={onDone} testID="age-later" />
      </View>
    }>
      <View style={{ paddingTop: 8, paddingBottom: 16 }}><AgeChoice titled={false} value={band} onChange={(b) => { setBand(b); setError(undefined); }} error={error} /></View>
    </LocalSheet>
  );
}
