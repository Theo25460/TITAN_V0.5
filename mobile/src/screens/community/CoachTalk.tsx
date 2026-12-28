/* The conversation of a follow (L8, COA-01 and COA-05): the same bubbles on both sides, a field that answers. « Mon coach » shows the last
   two messages, their own screen shows them all. A message of the other one can be reported to TITAN; stopping the follow ends the
   conversation for good. */
import { useQueryClient } from "@tanstack/react-query";
import { type Ref, useState } from "react";
import { type TextInput, View } from "react-native";
import { Accords } from "../../core";
import { ownerRpc } from "../../data/api";
import { t } from "../../i18n";
import { useSpace } from "../../theme/space";
import { feuille } from "../../theme/mode";
import { colors, radius } from "../../theme/tokens";
import { Button, IconButton } from "../../ui/Button";
import { TextField } from "../../ui/Controls";
import { sheetsClosed } from "../../ui/modalTurn";
import { ListRow } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";
import { Confirmer, type DemandeConfirmer } from "../planning/Commun";
import { Waiting, Words } from "./CoachParts";
import { type CoachLink, type CoachMessage, momentOf, nameOf, otherOf, sendWords, type Side, useGesture, type useMessages } from "./coachReads";
import { Face, Failed, useLast } from "./parts";

const LAST = 2, CLOSE = 5 * 60_000;
type Read = ReturnType<typeof useMessages>;
/** The last two messages, and every one that was new on arrival. */
export const shownOf = ({ rows = [], from }: Read) => { const i = rows.findIndex((m) => m.id === from); return i < 0 ? LAST : Math.max(LAST, rows.length - i); };

export function Talk({ owner, link, side, read, all = false }: { owner: string; link: CoachLink; side: Side; read: Read; all?: boolean }) {
  const space = useSpace(), name = nameOf(link, side), { run, busy } = useGesture(owner);
  const [about, setAbout] = useState<CoachMessage | null>(null), message = useLast(about);
  const [asked, setAsked] = useState<DemandeConfirmer | null>(null);
  if (!read.rows) return read.failed ? <Failed text={t("coach.messages.panne")} onRetry={() => { void read.refetch(); }} /> : <Waiting away={read.away} rows={2} />;
  const rows = all ? read.rows : read.rows.slice(-shownOf(read)), last = read.rows.at(-1);
  // The server takes four reasons; no free text is sent.
  const report = async (m: CoachMessage) => {
    setAbout(null);
    await sheetsClosed();
    setAsked({ titre: t("coach.messages.signalerTitre"), phrase: t("coach.messages.signalerPhrase", { h: Accords.SIGNALEMENT_HEURES }), oui: t("coach.messages.signaler"), danger: true, faire: () => run(`report ${m.id}`, () => ownerRpc(owner, "titan_coach_message_report_v1", { p_message: m.id, p_reason: "other" }), { done: t("coach.messages.signale", { h: Accords.SIGNALEMENT_HEURES }), read: [] }) });
  };
  return (
    /* A message shares its line with a face (36), a menu (52) and the two sides of its bubble (28): 116 points. */
    <View style={styles.talk} accessibilityLabel={t("coach.messages.avec", { nom: name })} testID="coach-messages">
      {all && read.more ? <Button kind="text" label={t("coach.messages.avant")} loading={read.loadingMore} onPress={read.next} testID="coach-messages-older" /> : null}
      {rows.length ? rows.map((m, i) => {
        const before = rows[i - 1], follows = !!before && before.mine === m.mine && Date.parse(m.at) - Date.parse(before.at) < CLOSE, when = momentOf(m.at);
        return (
          <View key={m.id} style={[styles.line, m.mine && styles.mine, !follows && i > 0 && styles.start]} testID={`coach-message-${m.id}`}>
            {m.mine ? null : <View style={styles.face}>{follows ? null : <Face who={otherOf(link, side)} name={name} size={28} />}</View>}
            <View style={[styles.words, m.mine && styles.right]}>
              {follows ? null : <Txt as="secondary" accessibilityLabel={`${m.mine ? t("coach.messages.toi") : name}, ${when}`}>{when}</Txt>}
              {m.feedback_id ? <Words>{t("coach.retours.surSeance")}</Words> : null}
              <View style={[styles.bubble, m.mine && { backgroundColor: space.soft }]}><Txt selectable beside={116}>{m.body}</Txt></View>
            </View>
            {m.mine ? null : <IconButton icon="more" color={colors.tx2} label={t("coach.messages.autour", { nom: name })} onPress={() => setAbout(m)} testID={`coach-message-options-${m.id}`} />}
          </View>
        );
      }) : <Words testID="coach-no-message">{t("coach.messages.aucun")}</Words>}
      {last?.mine && last.read ? <View style={styles.right}><Words testID="coach-read">{t("coach.messages.lu")}</Words></View> : null}
      <LocalSheet visible={!!about} onClose={() => setAbout(null)} title={t("coach.messages.titreMessage")}>
        {message ? <ListRow title={t("coach.messages.signaler")} chevron={false} last onPress={() => { void report(message); }} testID={`coach-report-${message.id}`} /> : null}
      </LocalSheet>
      <Confirmer demande={asked} occupe={busy === "report"} onClose={() => setAsked(null)} />
    </View>
  );
}

/** The field that answers. What was typed stays until the server has it. */
export function Reply({ owner, link, side, text, onChange, inputRef, onSent }: { owner: string; link: CoachLink; side: Side; text: string; onChange: (v: string) => void; inputRef?: Ref<TextInput>; onSent?: () => void }) {
  const { run, busy } = useGesture(owner), qc = useQueryClient(), [error, setError] = useState("");
  const send = async () => {
    const body = text.trim();
    if (!body) return;
    setError("");
    const refused = await run("send", () => sendWords(qc, owner, link.id, body), { read: [[link.id, "messages"], ["traiter"]] });
    if (refused) return setError(refused);
    onChange("");
    onSent?.();
  };
  return (
    <View style={styles.write}>
      <View style={styles.field}><TextField inline label={t("coach.messages.ecrire", { nom: nameOf(link, side) })} placeholder={t("coach.messages.gris")} value={text} onChangeText={onChange} inputRef={inputRef} multiline maxLength={1000} editable={busy !== "send"} error={error || undefined} testID="coach-message" /></View>
      <IconButton icon="send" label={t("coach.messages.envoyer")} disabled={!text.trim() || busy === "send"} onPress={() => { void send(); }} testID="coach-send" />
    </View>
  );
}

const styles = feuille(() => ({
  talk: { gap: 4 },
  start: { marginTop: 12 },
  line: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  mine: { justifyContent: "flex-end" },
  face: { width: 28 },
  words: { flexShrink: 1, maxWidth: "80%", gap: 4 },
  right: { alignItems: "flex-end" },
  bubble: { backgroundColor: colors.bg2, borderRadius: radius.r3, paddingHorizontal: 14, paddingVertical: 10 },
  write: { flexDirection: "row", alignItems: "flex-end", gap: 4 },
  field: { flex: 1 },
}));
