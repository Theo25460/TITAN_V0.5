/* After a session, the one of the coach (F3): « C'est la séance de ton coach ? ». Asked once, when the server has the session and an accepted
   one of the same sport was planned that day, give or take a day. Nothing is linked without a yes, and a no leaves no trace. The rules are the
   website's (js/app/coach-apres.js). */
import { useQueryClient } from "@tanstack/react-query";
import { type MutableRefObject, useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { AfterSession } from "../../core/coachTableau";
import { dayOf, doneWith, useCoachMemory } from "../../data/coachMemory";
import { useServerFlag } from "../../data/flags";
import { t } from "../../i18n";
import { useOnline } from "../../lib/network";
import { jourLong } from "../../lib/prevoir";
import { Button } from "../../ui/Button";
import { ListRow } from "../../ui/Rows";
import { Txt } from "../../ui/Txt";
import { coachRefusal, linkSession, portal, refresh, type Task } from "../community/coachReads";
import { Erreur, VisuelSport } from "../planning/Commun";

type Found = Task & { link: string; coach: string };
const PAGES = 2, SHOWN = 3;
async function proposals(owner: string, link: { id: string; name: string }): Promise<Found[]> {
  const rows: Found[] = [];
  for (let page = 0; page < PAGES; page++) {
    const r = await portal<{ total: number; rows: Task[] } | null>(owner, "assignments", { link_id: link.id, offset: rows.length }), got = r?.rows ?? [];
    rows.push(...got.map((x) => ({ ...x, link: link.id, coach: link.name })));
    if (!got.length || rows.length >= Number(r?.total ?? 0)) break;
  }
  return rows;
}

/** ready: the server has this session. id: its own. sending: « Terminer » waits for the answer that is leaving. */
export function CoachQuestion({ owner, id, sport, date, ready, sending }: { owner: string; id: string; sport: string; date: string; ready: boolean; sending: MutableRefObject<boolean> }) {
  const qc = useQueryClient(), online = useOnline(), coaches = useCoachMemory(owner)?.coaches, followup = useServerFlag("screens.coach_followup");
  const [found, setFound] = useState<Found[]>([]), [linked, setLinked] = useState<Found | null>(null), [error, setError] = useState(""), [busy, setBusy] = useState("");
  const asked = useRef(false), alive = useRef(true), go = ready && online && !!coaches?.length;
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => {
    if (!go || asked.current) return;
    asked.current = true;
    // Without an answer, no question: the person links it from « Mon coach ».
    void Promise.all(coaches!.map((c) => proposals(owner, c).catch(() => []))).then((all) => { if (alive.current) setFound(AfterSession.candidates(all.flat(), { sport, date }).slice(0, SHOWN)); });
  }, [go]); // eslint-disable-line react-hooks/exhaustive-deps
  const yes = async (x: Found) => {
    if (sending.current) return;
    sending.current = true;
    setBusy(x.id);
    setError("");
    try {
      await linkSession(owner, followup, x, id);
      doneWith(qc, owner, x.id);
      if (alive.current) setLinked(x);
    } catch (e) { if (alive.current) setError(coachRefusal(e)); } finally {
      sending.current = false;
      if (alive.current) setBusy("");
      void refresh(qc, owner, x.link, "seances");
    }
  };
  if (linked) return <Txt style={{ marginTop: 14 }} accessibilityLiveRegion="polite" testID="result-coach-linked">{t("coach.seances.reliee", { nom: linked.coach || t("common.inbox.yourCoach") })}</Txt>;
  const one = found.length === 1 ? found[0]! : null;
  if (!found.length) return null;
  return (
    <View style={{ gap: 8, marginTop: 14 }} accessibilityLiveRegion="polite" testID="result-coach">
      <Txt as="row" accessibilityRole="header">{t(one ? "entry.result.coach.question" : "entry.result.coach.questions")}</Txt>
      {one ? <Txt as="secondary">{t("entry.result.coach.planned", { name: one.title, day: jourLong(dayOf(one)) })}</Txt>
        : <View>{found.map((x, i) => <ListRow key={x.id} visual={<VisuelSport sport={x.sport} />} title={x.title} detail={t("entry.result.coach.plannedDay", { day: jourLong(dayOf(x)) })} last={i === found.length - 1} onPress={() => void yes(x)} testID={`result-coach-${x.id}`} />)}</View>}
      <Erreur testID="result-coach-error">{error}</Erreur>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
        {one ? <Button kind="secondary" label={t("entry.result.coach.yes")} loading={busy === one.id} onPress={() => void yes(one)} testID="result-coach-yes" /> : null}
        <Button kind="text" label={t("entry.result.coach.no")} disabled={!!busy} onPress={() => setFound([])} testID="result-coach-no" />
      </View>
    </View>
  );
}
