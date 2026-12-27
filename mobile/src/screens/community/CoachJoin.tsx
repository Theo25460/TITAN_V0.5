/* Accepting a coach (L8, COA-04): their private code, then one question with two answers, none ticked beforehand. Nothing is shared before
   the last button; what each answer opens is SHARES (coachReads.ts), and acceptCoach is the only way in. */
import { useEffect, useRef, useState } from "react";
import { Share as ShareSheet, StyleSheet, View } from "react-native";
import { ChoisirNom, useNomAvant } from "../../components/ChoisirNom";
import { t } from "../../i18n";
import { webUrl } from "../../lib/webHub";
import { Button } from "../../ui/Button";
import { TextField } from "../../ui/Controls";
import { ListRow } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";
import { Erreur } from "../planning/Commun";
import { Words } from "./CoachParts";
import { acceptCoach, dayOf, portal, serverDay, type Share, useFollows, useGesture } from "./coachReads";
import { useLast } from "./parts";

const CODE = /[0-9a-z]{48}/i, ALONE = new RegExp(`^${CODE.source}$`, "i");
export type Invited = { token: string; name: string };

/** The code of a coach. A whole one is checked as soon as it is pasted; a code that is not one is said before anything is asked. The code
    names the gesture: a second one, pasted while the first is on its way, is checked too, and only the last one answers. */
export function CodeForm({ owner, onKnown }: { owner: string; onKnown: (c: Invited) => void }) {
  const { run, busy } = useGesture(owner);
  const [code, setCode] = useState(""), [error, setError] = useState("");
  const here = useRef(true), last = useRef("");
  useEffect(() => { here.current = true; return () => { here.current = false; }; }, []);
  const check = async (typed: string) => {
    const token = CODE.exec(typed)?.[0];
    if (!token) return setError(t("coach.inviter.pasUnCode"));
    setError("");
    last.current = token;
    let name = "";
    const refused = await run(`preview ${token}`, async () => { name = (await portal<{ coach_name?: string } | null>(owner, "preview", { token }))?.coach_name ?? ""; }, { read: [] });
    if (!here.current || last.current !== token) return;
    if (refused) setError(refused); else onKnown({ token, name: name || t("coach.ceCoach") });
  };
  const type = (v: string) => { setCode(v); setError(""); last.current = ""; if (ALONE.test(v.trim())) void check(v); };
  return (
    <View style={styles.form} testID="coach-join">
      <TextField label={t("coach.inviter.code")} value={code} onChangeText={type} placeholder={t("coach.inviter.codeExemple")} autoCapitalize="none" autoCorrect={false} spellCheck={false} maxLength={400} error={error || undefined} testID="coach-join-token" />
      <Button label={t("coach.app.verifier")} loading={!!busy} onPress={() => check(code)} testID="coach-join-check" />
    </View>
  );
}

/** Without a coach: the code first, then a word to ask for one. */
export function InviteCoach({ owner, onKnown }: { owner: string; onKnown: (c: Invited) => void }) {
  const ask = () => { ShareSheet.share({ message: `${t("coach.inviter.message")} ${webUrl("/coaching?vue=coach")}` }).catch(() => {}); };
  return (
    <View style={styles.form} testID="coach-invite">
      <Txt>{t("coach.inviter.phrase")}</Txt>
      <CodeForm owner={owner} onKnown={onKnown} />
      <Button kind="secondary" icon="share" label={t("coach.inviter.demander")} onPress={ask} testID="coach-ask-code" />
      <Words>{t("coach.inviter.prive")}</Words>
    </View>
  );
}

/* i18n-dynamic: "coach.accepter." (seances, seancesDetail, ressenti, ressentiDetail) */
const CHOICES: readonly Share[] = ["seances", "ressenti"];
/** onAccepted: the follow the server made, when it named it. */
export function AcceptSheet({ owner, invited, onClose, onAccepted }: { owner: string; invited: Invited | null; onClose: () => void; onAccepted: (id: string) => void }) {
  const { run, busy } = useGesture(owner), who = useLast(invited), nommer = useNomAvant(owner), served = useFollows(owner).data?.effort === true;
  const [choice, setChoice] = useState<Share | null>(null), [error, setError] = useState("");
  useEffect(() => { setChoice(null); setError(""); }, [invited]);
  if (!who) return null;
  const since = serverDay();
  const share = async () => {
    if (!choice) return setError(t("coach.accepter.choisis"));
    setError("");
    // The coach reads this name: one nobody chose is asked for first. Closed, nothing leaves and the agreement waits (ENT-02).
    if (!(await nommer())) return;
    let id = "";
    const refused = await run(`accept ${who.token}`, async () => { id = (await acceptCoach(owner, who.token, choice, since))?.id ?? ""; }, { done: t("coach.accepter.fait", { nom: who.name }) });
    if (refused) return setError(refused);
    onAccepted(id);
    onClose();
  };
  return (
    <LocalSheet visible={!!invited} onClose={onClose} title={t("coach.accepter.titre", { nom: who.name })} footer={
      <View style={styles.foot}>
        <Erreur testID="coach-join-error">{error}</Erreur>
        <Button label={t("coach.accepter.oui", { nom: who.name })} loading={!!busy} onPress={share} testID="coach-join-accept" />
      </View>
    }>
      <View style={styles.form} testID="coach-join-scope">
        <View accessibilityRole="radiogroup" accessibilityLabel={t("coach.accepter.quoi")}>
          {CHOICES.map((c, i) => <ListRow key={c} title={t(`coach.accepter.${c}`)} detail={t(`coach.accepter.${c}Detail`)} circle selected={choice === c} last={i === CHOICES.length - 1} onPress={() => { setChoice(c); setError(""); }} testID={`coach-join-${c}`} />)}
        </View>
        <View style={{ gap: 4 }}>
          <Words>{t("coach.accepter.depuis", { jour: dayOf(since) })}</Words>
          <Words>{t(served ? "coach.accepter.effortFerme" : "coach.accepter.effort")}</Words>
          <Words>{t("coach.accepter.accord", { nom: who.name })}</Words>
          <Words>{t("coach.accepter.verifie")}</Words>
        </View>
      </View>
      <ChoisirNom />
    </LocalSheet>
  );
}

const styles = StyleSheet.create({ form: { gap: 16 }, foot: { gap: 8 } });
