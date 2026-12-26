/* « Mets TITAN à jour » (audit 05, F11): shown when the server no longer understands this build (lib/appVersion.ts). It never blocks: « Plus
   tard » gives the application back until its next start, sessions are still written on the phone and the queue is untouched. It waits
   for the tabs, so that it never covers a form, and for the end of a GPS outing, which an update would cut. */
import { NavigationContainerRefContext } from "@react-navigation/native";
import { useQuery } from "@tanstack/react-query";
import { useContext, useEffect, useState } from "react";
import { Linking, View } from "react-native";
import { useAuth } from "../data/auth";
import { flagsQuery } from "../data/flags";
import { useQueue } from "../data/queue";
import { t } from "../i18n";
import { PLAY_URL, updateNeeded } from "../lib/appVersion";
import { useGpsRecording } from "../lib/useGpsRecording";
import { Button } from "../ui/Button";
import { LocalSheet } from "../ui/Sheet";
import { Txt } from "../ui/Txt";

let postponed = false;
export const resetUpdateNoticeForTests = () => { postponed = false; };

/** At the root of the application, for the signed-in account; before the sign-in, the welcome screen says it. */
export function UpdateNotice() {
  const { status, owner } = useAuth();
  return status === "signedIn" && owner ? <ForOwner owner={owner} /> : null;
}

function ForOwner({ owner }: { owner: string }) {
  const flags = useQuery(flagsQuery(owner)).data?.flags;
  return updateNeeded(flags) && !postponed ? <Waiting owner={owner} /> : null;
}

function Waiting({ owner }: { owner: string }) {
  const container = useContext(NavigationContainerRefContext);
  const outing = useGpsRecording();
  const [quiet, setQuiet] = useState(false);
  const [closed, setClosed] = useState(false);
  useEffect(() => {
    const look = () => { const routes = container?.getRootState()?.routes; setQuiet(!routes || routes[routes.length - 1]?.name === "Tabs"); };
    look();
    return container?.addListener("state", look);
  }, [container]);
  if (closed || !quiet || !outing || outing.rec) return null;
  return <Notice owner={owner} onLater={() => { postponed = true; setClosed(true); }} />;
}

function Notice({ owner, onLater }: { owner: string; onLater: () => void }) {
  const queue = useQueue();
  const count = queue.owner === owner ? queue.items.length : 0;
  const [failed, setFailed] = useState(false);
  return (
    <LocalSheet visible onClose={onLater} title={t("common.update.title")} footer={
      <View style={{ gap: 8 }}>
        <Button label={t("common.update.open")} onPress={() => void Linking.openURL(PLAY_URL).catch(() => setFailed(true))} testID="update-open" />
        <Button kind="secondary" label={t("common.later")} onPress={onLater} testID="update-later" />
      </View>
    }>
      <View style={{ paddingTop: 8, paddingBottom: 16, gap: 12 }}>
        <Txt>{t("common.update.text")}</Txt>
        {count ? <Txt testID="update-waiting">{count === 1 ? t("common.update.waitingOne") : t("common.update.waitingMany", { n: count })}</Txt> : null}
        {failed ? <Txt tone="attention" accessibilityRole="alert">{t("common.update.openFailed")}</Txt> : null}
      </View>
    </LocalSheet>
  );
}
