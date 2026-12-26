import { NavigationContainerRefContext } from "@react-navigation/native";
import { useContext, useEffect } from "react";
import { AppState, Linking } from "react-native";
import { Sports } from "../core";
import { useLogs, usePrefs } from "../data/hooks";
import { t } from "../i18n";
import { gpsShortcutSport } from "../lib/gpsTrack";
import { isShareUrl, shareWaiting, takeShared } from "../lib/sharedFile";
import { useToast } from "./Toast";

/** Renders nothing. A watch file shared with TITAN opens the session form, which reads its sport in it. It lives beside the screens of a
    signed-in account: before that, the file waits. */
export function SharedFileGate() {
  const container = useContext(NavigationContainerRefContext);
  const toast = useToast();
  const { active } = useLogs(), { favoriteSports } = usePrefs();
  const sport = gpsShortcutSport(favoriteSports, [...new Set(active.map((l) => l.sport))].filter((s) => Sports.conf(s)));
  useEffect(() => {
    let alive = true, busy = false;
    const look = async () => {
      // During the first visit the file stays where it is, and the next change of screen looks again.
      if (busy || !alive || !shareWaiting() || !container?.isReady() || container.getCurrentRoute()?.name === "Onboarding") return;
      busy = true;
      const file = await takeShared();
      busy = false;
      if (!alive) return;
      if (!file) return toast({ kind: "warn", title: t("session.file.unreadable"), message: t("session.form.gpxReadFailed") });
      // A form already open keeps its sport and what is typed; the file is read over it.
      const here = container.getCurrentRoute(), open = here?.name === "SessionForm" ? (here.params as { sport?: string } | undefined) : undefined;
      (container.navigate as (name: string, params: object) => void)("SessionForm", { ...(open ?? {}), sport: open?.sport ?? sport, importGpx: true, file });
    };
    void look();
    const state = AppState.addEventListener("change", (s) => { if (s === "active") void look(); });
    const link = Linking.addEventListener("url", ({ url }) => { if (isShareUrl(url)) void look(); });
    const screens = container?.addListener("state", () => { void look(); });
    return () => { alive = false; state.remove(); link.remove(); screens?.(); };
  }, [container, toast, sport]);
  return null;
}
