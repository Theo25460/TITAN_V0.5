/* The engine of a live session, for every sport (L2): started with the settings, stepped once a second, written on the phone after every
   meaningful step so that a killed app or a flat battery loses nothing. The engine itself does not change; what it says is put into
   plain words by lib/liveCompanion, and only what helps the effort is said. */
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { Sports } from "../../core";
import { LiveEngine, LivePrepare, LiveVoies, type LiveInput, type LiveOut, type LiveState } from "../../core/live";
import type { TrainingLog } from "../../core/types";
import { loadLive, saveLive } from "../../data/live";
import type { DirectSettings } from "../../lib/direct";
import { haptic } from "../../lib/haptics";
import { clearLiveNotification, deliver } from "../../lib/liveCompanion";

const PERSIST_EVERY_MS = 10000;
const uuid = () => "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === "x" ? r : (r & 0x3) | 0x8).toString(16); });

/** What « Démarrer » creates: « atteindre » without a goal unless the settings say otherwise, compared only with sessions the server
    counted, and the voice only when it was asked for. */
export function firstState(owner: string, sport: string, settings: DirectSettings, confirmed: TrainingLog[], now = Date.now()): LiveState {
  const config = LiveVoies.resolve(sport);
  const ctx = LivePrepare.context(sport, confirmed, { now });
  const free = settings.intent === "explorer"; // exploring carries no figure: neither goal nor comparison
  return LiveEngine.create({
    sportId: sport, intent: settings.intent, seed: uuid(), owner,
    immersion: settings.voice && config.maxImmersion >= LiveVoies.IMMERSION.audio.level ? "audio" : config.defaultImmersion,
    baseline: ctx.baseline, echo: settings.intent === "depasser" ? ctx.echo : null, reference: free ? null : ctx.reference,
    goal: free ? null : settings.goal, plan: (settings.count ?? config.plan.count) ? { count: settings.count ?? config.plan.count } : undefined,
    knownExercises: ctx.knownExercises,
  });
}

export function useLive(owner: string, on: boolean) {
  const [state, setState] = useState<LiveState | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [said, setSaid] = useState<{ text: string; at: number } | null>(null);
  /** The app was closed while the session ran: the time between can be kept or taken out. */
  const [gap, setGap] = useState<{ gapS: number; since: number } | null>(null);
  const stateRef = useRef<LiveState | null>(null);
  const lastPersist = useRef(0);

  const put = useCallback((s: LiveState | null) => { stateRef.current = s; setState(s); }, []);
  const persist = useCallback((s: LiveState | null, force = false) => {
    const at = Date.now();
    if (!force && at - lastPersist.current < PERSIST_EVERY_MS) return Promise.resolve();
    lastPersist.current = at;
    return saveLive(owner, s);
  }, [owner]);

  // A running session is found again after a crash, a restart of the phone, or a change of account and back.
  useEffect(() => {
    if (!on) { setLoaded(true); return; }
    let alive = true;
    void loadLive(owner).then((s) => {
      if (!alive) return;
      const r = s ? LiveEngine.resume(s, Date.now()) : null;
      if (r) {
        put(r.state);
        setNow(Date.now());
        const cut = r.out.find((o) => o.type === "interrupted") as { gapS: number; since: number } | undefined;
        if (cut) setGap(cut);
      }
      setLoaded(true);
    }, () => alive && setLoaded(true));
    return () => { alive = false; };
  }, [owner, on, put]);

  const hear = useCallback((outs: LiveOut[], s: LiveState) => {
    const lines = deliver(outs, { title: Sports.label(s.sport), state: s });
    if (lines.length) setSaid({ text: lines[lines.length - 1]!, at: Date.now() });
  }, []);

  const send = useCallback((input: LiveInput) => {
    const s = stateRef.current;
    if (!s) return;
    const r = LiveEngine.step(s, input, Date.now());
    put(r.state);
    hear(r.out, r.state);
    void persist(r.state, input.type !== "tick" && input.type !== "gps");
    if (input.type === "beat") haptic("light");
  }, [hear, persist, put]);

  // One tick per second while active: the bell, the rest and the goal follow active time.
  const running = state?.status === "active";
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => { setNow(Date.now()); send({ type: "tick" }); }, 1000);
    return () => clearInterval(id);
  }, [running, send]);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (a) => { if (a === "active") { setNow(Date.now()); send({ type: "tick" }); } });
    return () => sub.remove();
  }, [send]);

  const begin = (sport: string, settings: DirectSettings, confirmed: TrainingLog[]) => {
    const at = Date.now();
    const r = LiveEngine.step(firstState(owner, sport, settings, confirmed, at), { type: "start", missions: [] }, at);
    put(r.state);
    setNow(at);
    hear(r.out, r.state);
    void persist(r.state, true);
  };
  /** The time the app was closed is taken out of the session. */
  const cutGap = () => {
    const s = stateRef.current;
    if (!s || !gap) return;
    const cut = LiveEngine.trimGap(s, gap.since, Date.now());
    put(cut);
    setGap(null);
    void persist(cut, true);
  };
  const clear = async () => {
    await saveLive(owner, null);
    clearLiveNotification();
    put(null);
  };
  return { state, stateRef, loaded, now, said, gap, keepGap: () => setGap(null), cutGap, send, begin, clear };
}
export type LiveHook = ReturnType<typeof useLive>;
