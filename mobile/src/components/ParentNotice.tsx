/* 13 and 14: the ads of the free version wait for a parent. One screen, shown once, a day after the age was said at the earliest and never
   around a session. Closed without an answer, or answered « Non »: no ad, and it does not come back by itself; Réglages, Confidentialité holds
   the choice. What is kept is an answer given on this phone: TITAN does not know who gave it, and says so nowhere. */
import { useEffect, useState } from "react";
import { Linking, Platform, View } from "react-native";
import { useAdContext, useParentAsked } from "../ads/useAds";
import { answerParent, carryRefusal, useAccords } from "../data/accords";
import { useAuth } from "../data/auth";
import { t } from "../i18n";
import { SITE_URL } from "../lib/config";
import { useOnline } from "../lib/network";
import { ownerKey, readJSON, writeJSON } from "../lib/storage";
import { useCalm } from "../lib/useCalm";
import { localizedWebUrl } from "../lib/webHub";
import { Button } from "../ui/Button";
import { LocalSheet } from "../ui/Sheet";
import { T } from "./Text";

const DAY = 24 * 3600_000, key = (owner: string) => ownerKey("parent-asked", owner);

/** Mounted with the application, so before anybody is signed in too. The accords know an account before its screens are ready: both must say it. */
export function ParentNotice() {
  const signedIn = useAuth().owner, { owner } = useAccords();
  return signedIn && signedIn === owner ? <Asked key={owner} owner={owner} /> : null;
}

function Asked({ owner }: { owner: string }) {
  const { parentAds, ageSaidAt } = useAccords(), waits = useParentAsked(), online = useOnline();
  useEffect(() => { if (online) void carryRefusal(); }, [owner, online]);
  const settled = !ageSaidAt || Date.now() - Date.parse(ageSaidAt) >= DAY;
  return waits && !parentAds && settled && online ? <Waiting owner={owner} /> : null;
}

function Waiting({ owner }: { owner: string }) {
  const calm = useCalm(), { sessionActive } = useAdContext();
  const [asked, setAsked] = useState(true), [open, setOpen] = useState(false);
  useEffect(() => { let here = true; void readJSON<boolean>(key(owner), false).then((v) => { if (here) setAsked(v); }); return () => { here = false; }; }, [owner]);
  const now = !asked && calm && !sessionActive;
  // Shown once is shown for good, even when the application closes before an answer.
  useEffect(() => { if (now) { setOpen(true); setAsked(true); void writeJSON(key(owner), true).catch(() => {}); } }, [now, owner]);
  return <ParentSheet visible={open} onClose={() => setOpen(false)} />;
}

/** The screen a parent reads. The two answers weigh the same. */
export function ParentSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState(false);
  const say = async (agreed: boolean) => {
    setBusy(true);
    setError(false);
    try { await answerParent(agreed); onClose(); } catch { setError(true); } finally { setBusy(false); }
  };
  return (
    <LocalSheet visible={visible} onClose={onClose} title={t("accords.parent.title")} footer={
      <View style={{ gap: 8 }}>
        <Button kind="secondary" label={t("accords.parent.yes")} disabled={busy} onPress={() => say(true)} testID="parent-yes" />
        <Button kind="secondary" label={t("accords.parent.no")} disabled={busy} onPress={() => say(false)} testID="parent-no" />
      </View>
    }>
      <View style={{ gap: 12, paddingTop: 8, paddingBottom: 16 }}>
        <T>{t("accords.parent.text")}</T>
        <T>{t(Platform.OS === "ios" ? "accords.parent.dataIos" : "accords.parent.dataAndroid")}</T>
        <T tone="muted">{t("settings.privacy.adsParentAfter")}</T>
        <Button kind="text" label={t("settings.legal.privacy")} onPress={() => Linking.openURL(localizedWebUrl(`${SITE_URL}/legal_privacy`)).catch(() => {})} testID="parent-privacy" />
        {error ? <T variant="small" tone="err">{t("accords.parent.failed")}</T> : null}
      </View>
    </LocalSheet>
  );
}
