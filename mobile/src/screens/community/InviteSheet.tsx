/* Inviting somebody: a personal link first (one person, seven days), my friend code, and the code I was given. A code only works for a
   profile that can be found: it is not shared before the person has chosen to be found, knowing what it shows. */
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Share, StyleSheet, View } from "react-native";
import { ChoisirNom } from "../../components/ChoisirNom";
import * as api from "../../data/api";
import { useOwner } from "../../data/auth";
import { useServerFlag } from "../../data/flags";
import { keys, useSavePrefs, useSocial } from "../../data/hooks";
import { t } from "../../i18n";
import { friendInviteMessage, friendLinkMessage, isFriendCode } from "../../lib/invite";
import { Button, IconButton } from "../../ui/Button";
import { TextField } from "../../ui/Controls";
import { useMessage } from "../../ui/Message";
import { ListRow, Section } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Skeleton } from "../../ui/Skeleton";
import { Txt } from "../../ui/Txt";
import { Face } from "./parts";
import { useAct } from "./useAct";
import { longDay } from "./words";

/** The code of somebody: typed, or brought by a link. A code that is not one is said before anything is asked. */
function AddByCode({ code: given = "", primary, onDone }: { code?: string; primary: boolean; onDone: () => void }) {
  const owner = useOwner();
  const say = useMessage();
  const { act, busy, notice } = useAct(owner);
  const [code, setCode] = useState(given);
  const [error, setError] = useState("");
  async function ask() {
    if (!isFriendCode(code)) return setError(t("common.error.invalidFriendCode"));
    setError("");
    const r = await act("add", () => api.friendRequest(code.trim().toUpperCase()), { sheet: true, named: true });
    if (!r.ok) return;
    onDone();
    say({ text: r.value?.status === "friends" ? t("community.code.friends") : t("community.code.sent") });
  }
  return (
    <View style={styles.form}>
      <TextField testID="community-friend-code" label={t("community.code.field")} value={code} onChangeText={(v) => setCode(v.toUpperCase())} placeholder="TN-AB12" autoCapitalize="characters" autoCorrect={false} maxLength={13} error={error || notice || undefined} onSubmitEditing={ask} />
      <Button kind={primary ? "primary" : "secondary"} label={t("community.code.ask")} loading={busy === "add"} onPress={ask} testID="community-friend-request" />
    </View>
  );
}

export function InviteSheet({ visible, onClose, code }: { visible: boolean; onClose: () => void; code?: string }) {
  const owner = useOwner();
  const qc = useQueryClient();
  const linksOn = useServerFlag("screens.friendlinks");
  const savePrefs = useSavePrefs();
  const me = useSocial().data?.me;
  const { act, busy, notice, forget } = useAct(owner);
  const [typing, setTyping] = useState(!!code);
  useEffect(() => { if (visible) { setTyping(!!code); forget(); } }, [visible, code, forget]);

  const link = () => act("link", async () => {
    const r = await api.friendLinkCreate(owner);
    await Share.share({ message: friendLinkMessage(r.token) }).catch(() => {});
  }, { sheet: true, social: false, named: true });
  const shareCode = () => { if (me) Share.share({ message: friendInviteMessage(me.friend_code) }).catch(() => {}); };
  const findable = () => act("findable", async () => {
    const privacy = { publicProfile: false, showStats: false, socialPresence: false, friendRankings: false, ...(qc.getQueryData<{ privacy?: Record<string, boolean> } | null>(keys.profile(owner))?.privacy || {}) };
    await savePrefs.mutateAsync({ prefs: {}, privacy: { ...privacy, publicProfile: true } });
  }, { sheet: true });

  return (
    <LocalSheet visible={visible} onClose={onClose} title={t("community.invite.title")}>
      <View style={styles.body} testID="invite-sheet">
        {typing ? <AddByCode code={code} primary onDone={onClose} /> : null}
        {linksOn ? (
          <>
            <Txt>{t("community.invite.link")}</Txt>
            <Button kind={typing ? "secondary" : "primary"} icon="share" label={t("community.invite.send")} loading={busy === "link"} onPress={link} testID="friend-link-create" />
          </>
        ) : null}
        {!me ? <Skeleton rows={1} /> : (
          <View>
            <View style={styles.code}>
              <View style={styles.main}>
                <Txt as="secondary">{t("community.invite.code")}</Txt>
                <Txt as="section" accessibilityRole="text" selectable testID="my-friend-code">{me.friend_code}</Txt>
              </View>
              {me.findable ? <IconButton icon="share" label={t("community.invite.shareCode")} onPress={shareCode} testID="share-friend-code" /> : null}
            </View>
            {me.findable ? null : (
              <View style={styles.form}>
                <Txt as="secondary">{t("community.invite.hidden")}</Txt>
                <Button kind="secondary" label={t("community.invite.findable")} loading={busy === "findable"} onPress={findable} testID="become-findable" />
              </View>
            )}
          </View>
        )}
        {notice ? <Txt as="secondary" tone="error" accessibilityLiveRegion="polite" testID="invite-notice">{notice}</Txt> : null}
        {typing ? null : <ListRow title={t("community.invite.haveCode")} onPress={() => setTyping(true)} last testID="invite-have-code" />}
      </View>
      <ChoisirNom />
    </LocalSheet>
  );
}

/** Looking for somebody: their code, and the requests I sent that wait for an answer. */
export function SearchSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const owner = useOwner();
  const sent = useSocial().data?.requests_out ?? [];
  const { act, busy, notice } = useAct(owner);
  return (
    <LocalSheet visible={visible} onClose={onClose} title={t("community.friends.search")}>
      <View style={styles.body}>
        <AddByCode primary onDone={onClose} />
        <Txt as="secondary">{t("community.code.link")}</Txt>
        {sent.length ? (
          <Section title={t("community.friends.sent")} first>
            <View>
              {sent.map((r, i) => (
                <ListRow key={r.id} visual={<Face name={r.name} />} title={r.name} detail={r.expires_at ? t("community.friends.waitingUntil", { date: longDay(r.expires_at) }) : t("community.friends.waiting")} last={i === sent.length - 1}
                  control={<Button kind="secondary" label={t("community.friends.cancel")} accessibilityLabel={t("community.friends.cancelA11y", { name: r.name })} loading={busy === r.id} onPress={() => act(r.id, () => api.friendRemove(r.id), { sheet: true })} testID={`cancel-request-${r.id}`} />} />
              ))}
            </View>
          </Section>
        ) : null}
        {notice ? <Txt as="secondary" tone="error" accessibilityLiveRegion="polite">{notice}</Txt> : null}
      </View>
      <ChoisirNom />
    </LocalSheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: 16, paddingTop: 8 },
  form: { gap: 12 },
  code: { flexDirection: "row", alignItems: "center", gap: 12 },
  main: { flex: 1, gap: 2 },
});
