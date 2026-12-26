/* Aventure (L5, AVE-01): the map of one world over the whole screen, one mission, one button. A beacon, the worlds, the quests and the
   places are one touch away, in a sheet; the notebook is a screen. Everything earned comes from the server: this screen shows and asks.
   The adventure starts by itself (data/depart.ts), and a beacon that is ready lights by itself (components/BeaconMoment.tsx). */
import { useIsFocused, useNavigation } from "@react-navigation/native";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BeaconMoment, type Beacon } from "../../components/BeaconMoment";
import { OfflineBanner } from "../../components/OfflineBanner";
import { AdventureRules, Carte, Progress } from "../../core";
import { useOwner } from "../../data/auth";
import { atOpening, type Departure } from "../../data/depart";
import { adventureQuery, useAdventure, useAdventureAction, useLogs, usePrefs } from "../../data/hooks";
import type { AdventureWorld } from "../../data/adventureRpg";
import { useJourney } from "../../data/journey";
import { usePeriodicQuests } from "../../data/periodicQuests";
import { t, useLocale } from "../../i18n";
import { localWorlds, worldAccess } from "../../lib/adventureAccess";
import { errorMessage } from "../../lib/errors";
import { useOnline } from "../../lib/network";
import { SpaceProvider } from "../../theme/space";
import { colors, layout, radius, textStyles } from "../../theme/tokens";
import { Button, IconButton, TARGET } from "../../ui/Button";
import { useMessage } from "../../ui/Message";
import { InsetContext, LARGE, Txt } from "../../ui/Txt";
import { Skeleton } from "../../ui/Skeleton";
import { BeaconSheet, PlacesSheet, questName, QuestsSheet, WorldsSheet } from "./sheets";
import { Mission } from "./Mission";
import { useArrivals, useReadyEncounter } from "./useNotebook";
import { WIDE, WorldMap, type Frame } from "./WorldMap";

type Sheet = { name: "worlds" | "quests" | "places" } | { name: "beacon"; n: number } | null;
/** What the server answers in its own codes, said for this screen; anything else keeps the sentence of the app. */
const refusalOf = (e: unknown) => {
  const code = (e as Error)?.message;
  if (code === "ADVENTURE_CONFLICT") return t("adventure.refusal.elsewhere");
  if (code === "TITAN_PLUS_REQUIRED") return t("adventure.refusal.closed");
  if (code === "QUEST_INCOMPLETE") return t("adventure.refusal.early");
  if (code === "GUARDIAN_EFFORT_INCOMPLETE") return t("adventure.refusal.guardian");
  return errorMessage(e);
};

/** `opened`: the world a link asked for. `before`: the way back, on the screen of a link. `after`: the bell and the portrait, on the tab. */
export function AdventureMap({ opened, places = false, before, after }: { opened?: string; places?: boolean; before?: ReactNode; after?: ReactNode }) {
  useLocale();
  const owner = useOwner(), qc = useQueryClient(), navigation = useNavigation(), focused = useIsFocused(), online = useOnline();
  const q = useAdventure(), journey = useJourney(), action = useAdventureAction(), say = useMessage();
  const { active: logs } = useLogs(), prefs = usePrefs();
  const [chosen, setChosen] = useState<string | null>(opened ?? null);
  const [sheet, setSheet] = useState<Sheet>(places ? { name: "places" } : null);
  const [refusal, setRefusal] = useState<{ key: string; text: string } | null>(null);
  const [lit, setLit] = useState<Beacon | null>(null);
  const [departure, setDeparture] = useState<{ owner: string; state: Departure | "asking" } | null>(null);
  /** The starts that failed in a row, and the turn of the next try. */
  const [misses, setMisses] = useState(0), [turn, setTurn] = useState(0);
  const [frame, setFrame] = useState<Frame>({ width: 0, height: 0, top: 0, bottom: 0 });
  const tried = useRef(new Set<string>()), front = useRef(owner);
  front.current = owner;
  // Another account: nothing of the first one stays, neither its world, nor an open sheet, nor an answer still on its way.
  const [shown, setShown] = useState(owner);
  if (shown !== owner) { setShown(owner); setChosen(null); setSheet(null); setRefusal(null); setLit(null); setDeparture(null); setMisses(0); }

  const s = q.data ?? null, worlds = localWorlds();
  const world = worlds.find((w) => w.id === chosen) ?? worlds.find((w) => w.id === s?.selected_world) ?? worlds[0]!;
  const partOf = useCallback((id: string) => s?.campaigns.find((c) => c.id === id), [s]);
  const part = partOf(world.id), started = !!s?.campaigns.some((c) => c.chapter > 0), key = `${owner}:${world.id}:${part?.chapter ?? 0}`;
  const access = s ? worldAccess(s, world.id).state : "unavailable";
  const mission = s ? Carte.mission({ monde: world, p: part, acces: access, lancee: started }) : null;
  const others = s ? worlds.filter((w) => w.id !== world.id && (partOf(w.id)?.chapter ?? 0) < 10 && worldAccess(s, w.id).state === "open") : [];
  const next = others.find((w) => (partOf(w.id)?.chapter ?? 0) > 0) ?? others[0] ?? null;

  /* The adventure starts at the first opening of the tab; an account already on its way asks for nothing more. */
  const missed = departure?.owner === owner && (departure.state === "failed" || departure.state === "unavailable");
  const starts = focused && online && q.isSuccess && !!s && !started && (departure?.owner !== owner || missed);
  useEffect(() => {
    if (!starts) return;
    setDeparture({ owner, state: "asking" });
    void atOpening(qc, owner, adventureQuery(owner)).then((state) => { if (front.current !== owner) return; setDeparture({ owner, state }); setMisses((n) => (state === "failed" || state === "unavailable" ? n + 1 : 0)); });
    // One try per opening, return of the network, gesture or turn below: a refusal does not loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focused, online, owner, q.isSuccess, !!s, started, turn]);
  // The next try by itself: after 30 seconds, 2 minutes, then every 10 minutes, as on the website (js/app/aventure.js).
  const again = missed && focused && online && !started;
  useEffect(() => {
    if (!again) return;
    const next = setTimeout(() => setTurn((n) => n + 1), Carte.attente(misses));
    return () => clearTimeout(next);
  }, [again, misses]);

  /* ---------- Asking the server ---------- */
  async function ask(what: "claim" | "start", params: { world: string; chapter?: number; route?: string }) {
    if (action.isPending) return false;
    setRefusal(null);
    try { await action.mutateAsync({ action: what, params }); return front.current === owner; }
    catch (e) { if (front.current === owner) setRefusal({ key, text: refusalOf(e) }); return false; }
  }
  async function light() {
    const number = part?.chapter ?? 0;
    tried.current.add(key);
    if (await ask("claim", { world: world.id, chapter: number })) setLit({ world: world.id, number });
  }
  const ready = mission?.etat === "pret" && focused && online && q.isSuccess && !q.isFetching && !action.isPending;
  useEffect(() => {
    if (ready && !tried.current.has(key)) void light();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, key]);

  /** The map right away; the server keeps the choice for Accueil and the result of a session, when this world has begun. */
  function choose(id: string) {
    setSheet(null); setRefusal(null); setChosen(id);
    if (s && (partOf(id)?.chapter ?? 0) > 0 && s.selected_world !== id && online) action.mutate({ action: "select", params: { world: id } });
  }

  /* ---------- The quests of the week and the places ---------- */
  const { quests, ...reading } = usePeriodicQuests({ claiming: focused, onKept: (kind) => { if (front.current === owner) say({ text: t("adventure.week.kept", { name: questName({ genre: kind, recompense: true }) }) }); } });
  const lines = useMemo(() => {
    const cadence = Progress.cadence(logs, { target: prefs.weeklyGoalSessions ?? undefined, pauses: prefs.cadencePauses, now: new Date() });
    const free = s ? AdventureRules.weeklyQuestPaths(logs, prefs.weeklyGoalSessions ?? undefined, new Date(), { favoriteSports: prefs.favoriteSports, cadencePaused: cadence.currentPaused }).main : null;
    return Carte.quetes({ semaine: quests?.week, mois: quests?.month, libre: free });
  }, [quests, logs, prefs.weeklyGoalSessions, prefs.cadencePauses, prefs.favoriteSports, s]);
  const model = useArrivals(owner, focused, journey, (place) => say({ text: t("adventure.places.fresh", { name: place.name }) }));

  /* ---------- The screen ---------- */
  const waits = useReadyEncounter(owner, world.id as AdventureWorld, (part?.chapter ?? 0) > 0);
  const insets = useSafeAreaInsets(), { fontScale, width } = useWindowDimensions(), wide = width >= WIDE.from;
  const name = s ? world.name : t("common.tab.adventure"), beside = before ? 36 : 0;
  /** The longest word of the title is never cut: beside the icons at 28, else at 20, else on its own line under them. */
  const longest = Math.max(...name.split(" ").map((w) => w.length)), room = (size: number) => longest * size * 0.5 * fontScale < width - insets.left - insets.right - 220 - beside;
  const large = fontScale > LARGE || !room(textStyles.section.fontSize), title = <Title name={name} small={!large && !room(textStyles.screen.fontSize)} count={s ? Carte.allumees(part) : null} />;
  const size = (change: Partial<Frame>) => setFrame((f) => (Object.entries(change).every(([k, v]) => Math.abs(f[k as keyof Frame] - v) < 1) ? f : { ...f, ...change }));
  const session = () => navigation.navigate("NewSession");
  const tools = (
    <>
      {s ? <IconButton icon="map" label={t("adventure.map.change")} onPress={() => setSheet({ name: "worlds" })} testID="map-worlds" /> : null}
      {s ? <IconButton icon="journal" label={t(waits ? "adventure.map.carnetDot" : "adventure.map.carnet")} dot={waits} onPress={() => navigation.navigate("Carnet")} testID="map-carnet" dotTestID="carnet-dot" /> : null}
    </>
  );
  return (
    <SpaceProvider space="aventure">
      <View style={styles.root} onLayout={(e) => size({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })} testID="adventure-map">
        {s ? <WorldMap world={world} part={part} journey={model} frame={wide ? { ...frame, bottom: 24 } : frame} onBeacon={(n) => setSheet({ name: "beacon", n })} onPlaces={() => setSheet({ name: "places" })} /> : null}
        <View style={[styles.head, { paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }]} pointerEvents="box-none" onLayout={(e) => size({ top: e.nativeEvent.layout.height })} testID="adventure-head">
          <View style={[styles.bar, before ? { paddingLeft: 8 } : null]} pointerEvents="box-none">
            {before}
            {large ? <View style={{ flex: 1 }} /> : title}
            {tools}
            {after}
          </View>
          {large ? <View style={{ paddingLeft: layout.margin, paddingRight: layout.margin }}>{title}</View> : null}
          <OfflineBanner />
        </View>
        <View style={[styles.mission, wide && [styles.aside, { width: WIDE.aside(width) }], { maxHeight: Math.max(0, frame.height - frame.top - 24) }]} onLayout={(e) => size({ bottom: e.nativeEvent.layout.height + 12 })} testID="adventure-main">
          {/* The card is narrower than the screen: its words grow to its own width. */}
          <InsetContext.Provider value={wide ? width - WIDE.aside(width) : 24}>
            <ScrollView bounces={false} contentContainerStyle={styles.panel}>
              {s ? (
                <>
                  {q.isError && online ? <Txt as="legend" testID="map-old">{t("adventure.map.old")}</Txt> : null}
                  <Mission world={world} part={part} access={access} started={started} waiting={misses > 0 || !online} restart={misses > 0 && online ? { busy: !missed, go: () => setTurn((n) => n + 1) } : null}
                    asked={{ busy: action.isPending, refusal: refusal?.key === key ? refusal.text : null }} next={next} quests={Carte.ouvertes(lines)}
                    onSession={session} onQuests={() => setSheet({ name: "quests" })} onStart={(route) => void ask("start", { world: world.id, route })} onLight={() => void light()} onWorld={choose} onRetry={() => void q.refetch()} />
                </>
              ) : q.isLoading && !q.isPaused ? <Skeleton rows={2} /> : (
                <>
                  <Txt accessibilityRole="alert">{t("adventure.map.missing")}</Txt>
                  <Button label={t("common.retry")} onPress={() => void q.refetch()} testID="map-retry" style={{ marginTop: 16 }} />
                </>
              )}
            </ScrollView>
          </InsetContext.Provider>
        </View>
        {s && sheet?.name === "worlds" ? <WorldsSheet snapshot={s} here={world.id} onClose={() => setSheet(null)} onChoose={choose} /> : null}
        {s && sheet?.name === "beacon" ? <BeaconSheet snapshot={s} world={world} n={sheet.n} onClose={() => setSheet(null)} onSession={(id) => { setSheet(null); navigation.navigate("SessionDetail", { id }); }} /> : null}
        {sheet?.name === "quests" ? <QuestsSheet lines={lines} {...reading} onClose={() => setSheet(null)} onSession={() => { setSheet(null); session(); }} /> : null}
        {sheet?.name === "places" ? <PlacesSheet model={model} loading={journey.loading} onRetry={journey.refresh} onClose={() => setSheet(null)} onSources={() => { setSheet(null); navigation.navigate("Sources"); }} /> : null}
        {lit ? <BeaconMoment beacon={lit} onContinue={() => setLit(null)} onClose={() => setLit(null)} /> : null}
      </View>
    </SpaceProvider>
  );
}

const Title = ({ name, small, count }: { name: string; small: boolean; count: number | null }) => (
  <View style={styles.title} pointerEvents="none">
    <Txt as={small ? "section" : "screen"} testID="map-title">{name}</Txt>
    {count === null ? null : <Txt as="label" testID="map-count">{t("adventure.map.count", { count })}</Txt>}
  </View>
);

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, overflow: "hidden" },
  head: { position: "absolute", left: 0, right: 0, top: 0 },
  // The first line of the title, the bell and the portrait stand where they stand on the other tabs (ui/Rows.tsx ScreenHead).
  bar: { flexDirection: "row", alignItems: "flex-start", gap: 4, minHeight: 56, paddingLeft: layout.margin, paddingRight: 8, paddingTop: (56 - TARGET) / 2 },
  title: { flex: 1, gap: 2, paddingTop: (TARGET - 31) / 2 },
  mission: { position: "absolute", left: 12, right: 12, bottom: 12, borderRadius: radius.r3, backgroundColor: colors.bg, overflow: "hidden" },
  aside: { left: "auto", right: 24, bottom: 24 },
  panel: { padding: 20, paddingBottom: 12 },
});
