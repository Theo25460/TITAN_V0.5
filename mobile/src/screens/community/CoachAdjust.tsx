/* One suggested session, adjusted from the phone (N9). An accepted or declined one: a change the athlete answers, their version staying in
   force until then (titan_coach_followup_v1). One that waits for its answer: the new version leaves, then the old one is cancelled; tried again after a
   cut, it does not leave twice. Nothing is ever added to a log from here. */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { CoachFollowup, type FollowRow } from "../../core/coachFollowup";
import type { Suggested } from "../../core/coachReprise";
import { coachFollowup } from "../../data/api";
import { t } from "../../i18n";
import { useOnline } from "../../lib/network";
import { jourLong, majuscule } from "../../lib/prevoir";
import { Button } from "../../ui/Button";
import { TextField } from "../../ui/Controls";
import { LocalSheet } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";
import { Erreur } from "../planning/Commun";
import { SessionFields } from "./CoachAgain";
import { Values, Waiting, Words } from "./CoachParts";
import { type CoachLink, coachingKey, everyTask, nameOf, portal, sportName, useGesture } from "./coachReads";
import { Failed, useLast } from "./parts";

export type ToAdjust = { link: CoachLink; /** The session. */ id: string };
type Row = FollowRow & { discuss_note?: string | null };
const can = (r: Row) => (CoachFollowup as unknown as { forCoach: (r: Row) => { can: string[] } }).forCoach(r).can;
const FIELDS = ["title", "sport", "planned_date", "instructions"] as const;
const fieldsOf = (r: Row): Suggested => ({ title: r.title, sport: r.sport, planned_date: r.planned_date, instructions: r.instructions ?? "" });
const clean = (v: Suggested): Suggested => ({ ...v, title: v.title.trim(), instructions: v.instructions.trim() });

/** The new version first, the old one after: cut in between, the athlete has one session too many, never none. */
async function replace(owner: string, link: string, old: Row, next: Suggested) {
  const rows = (await everyTask(owner, link)).rows, now = rows.find((r) => r.id === old.id);
  if (!now || now.status !== "proposed" || now.revision !== old.revision) throw new Error("COACH_CONFLICT");
  const there = rows.some((r) => r.id !== old.id && r.status === "proposed" && FIELDS.every((k) => (r[k] ?? "").trim() === next[k]));
  if (!there) await portal(owner, "assign", { link_id: link, ...next });
  await portal(owner, "cancel_assignment", { id: old.id, revision: old.revision, status: "cancelled" });
}

/** onDone: once the server has it. onTalk: the coach would rather answer with words. */
export function AdjustSheet({ owner, asked, onClose, onDone, onTalk }: { owner: string; asked: ToAdjust | null; onClose: () => void; onDone?: () => void; onTalk?: (l: CoachLink) => void }) {
  const last = useLast(asked), link = last?.link, id = last?.id ?? "", online = useOnline(), qc = useQueryClient(), { run, busy } = useGesture(owner);
  const key = coachingKey(owner, link?.id ?? "", "dossier", id);
  const q = useQuery({ queryKey: key, enabled: !!asked && online && !!id, retry: false, staleTime: 0, gcTime: 60_000, queryFn: () => coachFollowup<Row>(owner, "detail", { id }) });
  const [form, setForm] = useState<{ row: Row; v: Suggested } | null>(null), [note, setNote] = useState(""), [error, setError] = useState(""), [name, setName] = useState(""), opened = useRef(0);
  const { data, dataUpdatedAt } = q, row = form?.row, v = form?.v ?? null, set = (what: Partial<Suggested>) => setForm((f) => f && { ...f, v: { ...f.v, ...what } });
  useEffect(() => { opened.current = asked ? Date.now() : Infinity; setForm(null); setNote(""); setError(""); setName(""); }, [asked]);
  // Read after the opening, never what was remembered. Read again behind the open sheet: what the coach typed stays, the rest follows the server.
  useEffect(() => {
    if (!data || dataUpdatedAt < opened.current) return;
    setForm((f) => { const now = fieldsOf(data), was = f && fieldsOf(f.row); return { row: data, v: f && was ? Object.fromEntries(FIELDS.map((k) => [k, f.v[k] === was[k] ? now[k] : f.v[k]])) as Suggested : now }; });
  }, [data, dataUpdatedAt, asked]);
  if (!last || !link) return null;
  const who = nameOf(link, "coach"), rights = row ? can(row) : [], waits = row?.status === "proposed" && row.can_act !== false, change = rights.includes("propose_change"), editable = waits || change;
  const read = [[link.id, "seances"], [link.id, "dossier"], ["decisions"], ["prevues"], ["traiter"]];
  const send = async () => {
    if (!row || !v) return;
    const next = clean(v), before = clean(fieldsOf(row)), moved = FIELDS.filter((k) => next[k] !== before[k]);
    setError("");
    if (!next.title) return setName(t("coach.erreurs.nom"));
    if (!moved.length) return setError(t("coach.app.rienChange"));
    const refused = await run("adjust", () => (waits ? replace(owner, link.id, row, next)
      : coachFollowup(owner, "propose_change", { id: row.id, revision: row.revision, ...Object.fromEntries(moved.map((k) => [k, next[k]])), ...(note.trim() ? { note: note.trim() } : {}) })), { done: t("coach.suivi.envoye"), read });
    if (refused) { void q.refetch(); return setError(refused); }
    qc.removeQueries({ queryKey: key });
    onClose();
    onDone?.();
  };
  const withdraw = async () => {
    if (!row) return;
    setError("");
    const refused = await run("withdraw", () => coachFollowup(owner, "withdraw_change", { id: row.id, revision: row.revision }), { done: t("coach.suivi.retire"), read });
    if (refused) setError(refused); else onClose();
  };
  const said = !row ? "" : row.state === "to_discuss" ? t("coach.app.veutParler", { nom: who }) : row.pending_change ? t("coach.suivi.changementAttend") : row.status === "declined" ? t("coach.app.aRefuse", { nom: who }) : row.status === "accepted" ? t("coach.app.aAccepte", { nom: who }) : row.status === "proposed" ? t("coach.app.pasRepondu", { nom: who }) : t("coach.suivi.rien");
  const pending = row?.pending_change;
  return (
    <LocalSheet visible={!!asked} onClose={onClose} title={t("coach.app.ajuster")} tall footer={row ? (
      <View style={styles.foot}>
        <Erreur testID="coach-adjust-error">{error}</Erreur>
        {editable ? <Button label={t("coach.suivi.envoyerChangement")} loading={busy === "adjust"} onPress={send} testID="coach-adjust-send" /> : null}
        {rights.includes("withdraw_change") ? <Button kind="secondary" label={t("coach.suivi.retirer")} loading={busy === "withdraw"} onPress={withdraw} testID="coach-adjust-withdraw" /> : null}
        {onTalk && row.state === "to_discuss" ? <Button kind="secondary" label={t("coach.traiter.gestes.repondre")} onPress={() => onTalk(link)} testID="coach-adjust-talk" /> : null}
      </View>
    ) : undefined}>
      <View style={styles.body} testID="coach-adjust">
        {!row ? (q.isError ? <Failed text={t("coach.app.panne")} onRetry={() => { void q.refetch(); }} /> : <Waiting away={!online} rows={3} />) : (
          <>
            <View style={styles.said}>
              <Txt testID="coach-adjust-said">{said}</Txt>
              {row.state === "to_discuss" && row.discuss_note ? <Txt selectable testID="coach-adjust-note">{t("coach.app.citation", { mot: row.discuss_note })}</Txt> : null}
              {change ? <Words>{t("coach.suivi.aideChangement")}</Words> : waits ? <Words>{t("coach.app.remplace")}</Words> : null}
            </View>
            {editable && v ? (
              <>
                <SessionFields v={v} error={name} onChange={(what) => { set(what); setName(""); setError(""); }} />
                {change ? <TextField label={t("coach.suivi.mot")} placeholder={t("coach.suivi.motExemple")} value={note} onChangeText={setNote} maxLength={300} testID="coach-adjust-word" /> : null}
              </>
            ) : <Values rows={[[t("coach.seance.nom"), pending?.title ?? row.title], [t("coach.seance.sport"), sportName(pending?.sport ?? row.sport)], [t("coach.seance.jour"), majuscule(jourLong(pending?.planned_date ?? row.planned_date))]]} testID="coach-adjust-facts" />}
          </>
        )}
      </View>
    </LocalSheet>
  );
}

const styles = StyleSheet.create({ body: { gap: 16, paddingBottom: 8 }, foot: { gap: 8 }, said: { gap: 4 } });
