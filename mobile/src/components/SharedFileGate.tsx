import { NavigationContainerRefContext } from "@react-navigation/native";
import { useContext, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { Sports } from "../core";
import { useLogs, usePrefs } from "../data/hooks";
import { t } from "../i18n";
import { gpsShortcutSport } from "../lib/gpsTrack";
import { onShare, shareWaiting, takeShared } from "../lib/sharedFile";
import { useToast } from "./Toast";

/** Renders nothing. A watch file shared with TITAN opens the session form, which reads its sport in it. It lives beside the screens of a
    signed-in account: before that, the file waits. The journal is read only once there is a file. */
export function SharedFileGate() {
  const container = useContext(NavigationContainerRefContext);
  const [waiting, setWaiting] = useState(false);
  useEffect(() => {
    // During the first visit the file stays where it is, and the next change of screen looks again.
    const look = () => { if (shareWaiting() && container?.isReady() && container.getCurrentRoute()?.name !== "Onboarding") setWaiting(true); };
    look();
    const state = AppState.addEventListener("change", (s) => { if (s === "active") look(); });
    const heard = onShare(look), screens = container?.addListener("state", look);
    return () => { state.remove(); heard(); screens?.(); };
  }, [container]);
  return waiting ? <OpenShared onDone={() => setWaiting(false)} /> : null;
}

function OpenShared({ onDone }: { onDone: () => void }) {
  const container = useContext(NavigationContainerRefContext);
  const toast = useToast();
  const { active } = useLogs(), { favoriteSports } = usePrefs();
  const sport = gpsShortcutSport(favoriteSports, [...new Set(active.map((l) => l.sport))].filter((s) => Sports.conf(s)));
  const now = useRef({ sport, onDone });
  now.current = { sport, onDone };
  useEffect(() => {
    let alive = true;
    void takeShared().then((file) => {
      if (!alive) return;
      now.current.onDone();
      if (!file) return toast({ kind: "warn", title: t("session.file.unreadable"), message: t("session.form.gpxReadFailed") });
      // A form already open keeps its sport and what is typed; the file is read over it.
      const here = container?.getCurrentRoute(), open = here?.name === "SessionForm" ? (here.params as { sport?: string } | undefined) : undefined;
      (container?.navigate as (name: string, params: object) => void)("SessionForm", { ...(open ?? {}), sport: open?.sport ?? now.current.sport, importGpx: true, file });
    });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one file, one reading
  }, []);
  return null;
}
