/* AUD-18: keeps what this phone will say in step with the account. Whenever the active days change (a session saved, synced or edited) or the
   app comes back to the foreground on a new day, the next two weeks of reminders are re-planned so that none rings on a day already trained.
   The letters to oneself are planned again from the server (R8), and the reminder of a planned session leaves with it. Nothing happens for a
   person who never turned anything on, and nothing is ever asked here. */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as Notifications from "expo-notifications";
import { useEffect, useMemo, useState } from "react";
import { AppState } from "react-native";
import { Prochaine } from "../core/planning";
import type { Schedule } from "../core";
import { quand, rappelQuery, retirerRappel } from "../lib/rappelSeance";
import { suivreTelephone } from "../lib/avis";
import { ConvalescenceRegles } from "../core/convalescence";
import { localDayOf, planLetters, planNouvelles, planSession, readReminders } from "../lib/reminders";
import { deviceZone } from "../lib/weekPlan";
import { useOwner } from "./auth";
import { capsulesQuery } from "./capsules";
import { ConvalescenceSync, useConvalescence } from "./convalescence";
import { COMMUNE_FLAG } from "./commune";
import { useServerFlag } from "./flags";
import { prefsOf, useLogs, useProfile } from "./hooks";
import { useReminderPlan } from "./reminderPlan";

export function ReminderSync() {
  const owner = useOwner(), garde = useQueryClient();
  const profile = useProfile().data, journal = useLogs();
  const prefs = useMemo(() => prefsOf(profile), [profile]);
  const [today, setToday] = useState(() => localDayOf(new Date()));
  // Without the permission of the phone nothing would ring: the letters are not even asked for.
  const [allowed, setAllowed] = useState(false);
  useEffect(() => {
    const look = () => { void Notifications.getPermissionsAsync().then((p) => setAllowed(p?.granted === true), () => {}); };
    look();
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active") return;
      setToday(localDayOf(new Date()));
      look();
    });
    return () => sub.remove();
  }, []);

  const { depuis, su } = useConvalescence();
  const plan = useReminderPlan(today), account = JSON.stringify(prefs.notifications), known = Boolean(profile);
  useEffect(() => {
    if (!su) return;
    let alive = true;
    readReminders(owner, known ? (JSON.parse(account) as Record<string, unknown>) : null)
      .then((s) => (alive && (s.training || s.weeklyRecap) ? plan.apply(s) : undefined))
      .catch(() => {});
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan.key, account, known, su]);

  // N8: a phone that receives the notices of the Cordée says when its address or its language changed, or when it no longer allows them.
  const commune = useServerFlag(COMMUNE_FLAG);
  useEffect(() => { if (commune) void suivreTelephone(owner).catch(() => {}); }, [owner, commune, today, allowed]);

  const letters = useQuery({ ...capsulesQuery(owner), staleTime: 12 * 3600_000, enabled: allowed }).data;
  useEffect(() => {
    // The one of today has already arrived for the server: until nine, its notification still waits.
    if (allowed && letters && su) void planLetters(depuis ? [] : [...letters.waiting, ...letters.delivered.filter((l) => !l.opened)]).catch(() => {});
  }, [allowed, letters, today, depuis, su]);

  // Lot K: during a convalescence the only thing this phone says is « Des nouvelles du village », after two weeks then once a month.
  useEffect(() => { if (allowed && su) void planNouvelles(depuis ? ConvalescenceRegles.nouvelles(depuis, today) : []).catch(() => {}); }, [allowed, depuis, su, today]);

  const rappel = useQuery(rappelQuery(owner)).data, sait = Boolean(profile && journal.data);
  const tient = useMemo(() => {
    if (!rappel || !sait) return true;
    return Prochaine.avenir(prefs.schedule as Schedule, journal.active, { today, zone: deviceZone(), pauses: prefs.cadencePauses }).some((p) => p.id === rappel.id);
  }, [rappel, sait, prefs, journal.active, today]);
  useEffect(() => {
    if (!rappel || !su) return;
    if (depuis) void planSession(null).catch(() => {});
    else if (!tient || rappel.jour < today) void retirerRappel(garde, owner).catch(() => {});
    else if (quand(rappel).getTime() > Date.now()) void planSession({ at: quand(rappel), title: rappel.titre }).catch(() => {});
  }, [rappel, tient, today, garde, owner, depuis, su]);
  return <ConvalescenceSync />;
}
