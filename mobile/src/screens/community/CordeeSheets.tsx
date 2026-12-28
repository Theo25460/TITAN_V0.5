/* The sheets of a cordée: forming one, setting off again, handing the relay over, its story and its rules. The server counts; the words of
   a route, a pace or a step come from the shared module (src/core/cordee.ts). */
import { useEffect, useState } from "react";
import { Image, View } from "react-native";
import { ChoisirNom } from "../../components/ChoisirNom";
import { Cordee, type CordeePace, type CordeeRouteId, type CordeeState } from "../../core/cordee";
import { worldImages } from "../../core/images";
import * as api from "../../data/api";
import { t } from "../../i18n";
import { feuille } from "../../theme/mode";
import { colors, radius } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { Chip } from "../../ui/Controls";
import { useMessage } from "../../ui/Message";
import { ListRow } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";
import { Chips, Group, Notes } from "./parts";
import { cordeeKey, refusal } from "./reads";
import { useAct } from "./useAct";
import { longDay, lower } from "./words";

/** The module's sentences separate with middle dots; on screen, a comma. */
export const plain = (s: string) => s.replace(/ · /g, ", ");
export const cordeeRefusal = (e: unknown) => Cordee.relayMessage(e) ?? Cordee.suiteMessage(e) ?? refusal(e);
export const pitches = (c: CordeeState) => t("community.cordee.pitches", { n: c.total, total: c.target });

/** Each route crosses a world of the Aventure: its landscape is the view of the route. */
const VIEW: Record<CordeeRouteId, string> = { aube: "valley", marees: "archipelago", forge: "forge", aurores: "aurora" };
export const Landscape = ({ route, wide = false }: { route: CordeeRouteId; wide?: boolean }) =>
  <View style={wide ? styles.wide : styles.small}><Image source={worldImages[VIEW[route] ?? "valley"]} resizeMode="cover" accessible={false} accessibilityIgnoresInvertColors style={styles.fill} /></View>;

type Choice = { route: CordeeRouteId; pace: CordeePace; days: number };
function Way({ value, onChange, suggested, id }: { value: Choice; onChange: (v: Choice) => void; suggested?: CordeePace; id: string }) {
  const routes = Object.values(Cordee.ROUTES), paces = Object.values(Cordee.PACES);
  return (
    <>
      <Group title={t("community.cordee.route")}>
        <View accessibilityRole="radiogroup">{routes.map((r, i) => <ListRow key={r.id} title={r.name} selected={value.route === r.id} onPress={() => onChange({ ...value, route: r.id })} last={i === routes.length - 1} testID={`${id}-route-${r.id}`} />)}</View>
      </Group>
      <Group title={t("community.cordee.pace")}>
        <View accessibilityRole="radiogroup">{paces.map((p, i) => <ListRow key={p.id} title={p.label} detail={[t("community.cordee.perWeek", { n: p.perWeek }), p.id === suggested ? t("community.cordee.advised") : ""].filter(Boolean).join(", ")} selected={value.pace === p.id} onPress={() => onChange({ ...value, pace: p.id })} last={i === paces.length - 1} testID={`${id}-pace-${p.id}`} />)}</View>
      </Group>
      <Group title={t("community.cordee.duration")}>
        <Chips>{Cordee.DAYS.map((d) => <Chip key={d} label={t("common.days", { count: d })} selected={value.days === d} onPress={() => onChange({ ...value, days: d })} testID={`${id}-days-${d}`} />)}</Chips>
      </Group>
      <Txt as="secondary" testID={`${id}-preview`}>{t("community.cordee.each", { n: Cordee.share(value.pace, value.days) })}</Txt>
    </>
  );
}

const MOST = 7;
export function CordeeFormSheet({ owner, friends, visible, onClose }: { owner: string; friends: { id: string; name: string }[]; visible: boolean; onClose: () => void }) {
  const { act, busy, notice, forget } = useAct(owner, cordeeRefusal);
  const [way, setWay] = useState<Choice>({ route: "aube", pace: "reguliere", days: 14 });
  const [who, setWho] = useState<string[]>([]);
  useEffect(() => { if (visible) { setWay({ route: "aube", pace: "reguliere", days: 14 }); setWho([]); forget(); } }, [visible, forget]);
  const submit = async () => {
    const r = await act("create", () => api.cordeeCreate(owner, { ...way, invitees: who }), { sheet: true, social: false, read: [cordeeKey(owner)], done: t("community.cordee.formed"), named: true });
    if (r.ok) onClose();
  };
  return (
    <LocalSheet visible={visible} tall onClose={onClose} title={t("community.cordee.form")} footer={
      <View style={styles.foot}>
        {notice ? <Txt as="secondary" tone="error" accessibilityLiveRegion="polite">{notice}</Txt> : null}
        <Button label={t("community.cordee.form")} loading={busy === "create"} onPress={submit} testID="cordee-submit" />
      </View>
    }>
      <View style={styles.body} testID="cordee-form">
        {friends.length ? (
          <Group title={t("community.cordee.inviteFriends")}>
            <Chips>{friends.map((f) => <Chip key={f.id} label={f.name} selected={who.includes(f.id)} onPress={() => setWho((l) => (l.includes(f.id) ? l.filter((x) => x !== f.id) : l.length >= MOST ? l : [...l, f.id]))} testID={`cordee-invite-${f.id}`} />)}</Chips>
            <Txt as="secondary">{t("community.cordee.seven")}</Txt>
          </Group>
        ) : <Txt as="secondary">{t("community.cordee.inviteLater")}</Txt>}
        <Way value={way} onChange={setWay} id="cordee" />
      </View>
      <ChoisirNom />
    </LocalSheet>
  );
}

/** « Repartir ensemble »: another route, at a pace that was held; everybody accepts or refuses, and everything starts from zero. */
export function ProposeSheet({ owner, c, visible, onClose }: { owner: string; c: CordeeState; visible: boolean; onClose: () => void }) {
  const say = useMessage();
  const { act, busy, notice, forget } = useAct(owner, cordeeRefusal);
  const suite = Cordee.suite(c), before = c.suite?.previous;
  const start = (): Choice => ({ route: c.route === "aube" ? "marees" : "aube", pace: suite?.pace ?? "reguliere", days: before?.days && Cordee.DAYS.includes(before.days) ? before.days : 14 });
  const [way, setWay] = useState<Choice>(start);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (visible) { setWay(start()); forget(); } }, [visible, forget]);
  const submit = async () => {
    const r = await act("propose", () => api.cordeeSuite(owner, c.id, "propose", way), { sheet: true, social: false, read: [cordeeKey(owner)], named: true });
    if (!r.ok) return;
    onClose();
    const words = Cordee.suiteResult(r.value ?? null, "propose");
    say({ text: [words.title, words.message].filter(Boolean).join(". ") });
  };
  return (
    <LocalSheet visible={visible} tall onClose={onClose} title={t("community.cordee.suite")} footer={
      <View style={styles.foot}>
        {notice ? <Txt as="secondary" tone="error" accessibilityLiveRegion="polite">{notice}</Txt> : null}
        <Button label={t("community.cordee.propose")} loading={busy === "propose"} onPress={submit} testID={`cordee-suite-submit-${c.id}`} />
      </View>
    }>
      <View style={styles.body} testID="cordee-propose">
        <Txt>{t("community.cordee.suiteText")}</Txt>
        {before ? <Txt as="secondary">{t("community.cordee.lastTime", { route: Cordee.ROUTES[c.route].name, pace: lower(Cordee.PACES[before.pace]?.label ?? "") })}</Txt> : null}
        <Way value={way} onChange={setWay} suggested={suite?.pace} id="cordee-suite" />
      </View>
      <ChoisirNom />
    </LocalSheet>
  );
}

/** Handing the relay over: to somebody the server allows, or to the whole cordée. No reason is asked. */
export function HandoverSheet({ choices, busy, notice, visible, onClose, onSubmit, id }: { choices: { id: string; name: string }[]; busy: boolean; notice: string; visible: boolean; onClose: () => void; onSubmit: (to: string | null) => void; id: string }) {
  const [to, setTo] = useState<string | null>(null);
  useEffect(() => { if (visible) setTo(null); }, [visible]);
  return (
    <LocalSheet visible={visible} onClose={onClose} title={t("community.cordee.handover")} footer={
      <View style={styles.foot}>
        {notice ? <Txt as="secondary" tone="error" accessibilityLiveRegion="polite">{notice}</Txt> : null}
        <Button label={t("community.cordee.handover")} loading={busy} onPress={() => onSubmit(to)} testID={`cordee-handover-submit-${id}`} />
      </View>
    }>
      <View style={styles.body}>
        <View accessibilityRole="radiogroup">
          <ListRow title={t("community.cordee.everyone")} detail={t("community.cordee.handoverText")} selected={to === null} onPress={() => setTo(null)} last={!choices.length} testID={`cordee-handover-all-${id}`} />
          {choices.map((m, i) => <ListRow key={m.id} title={m.name} selected={to === m.id} onPress={() => setTo(m.id)} last={i === choices.length - 1} testID={`cordee-handover-to-${m.id}`} />)}
        </View>
      </View>
    </LocalSheet>
  );
}

/** What the server tells of a finished cordée: shareable steps and decisions of the group, nothing else. */
export function StorySheet({ c, visible, onClose }: { c: CordeeState; visible: boolean; onClose: () => void }) {
  const lines = Cordee.story(c);
  return (
    <LocalSheet visible={visible} onClose={onClose} title={t("community.cordee.story")}>
      <View testID={`cordee-story-${c.id}`}>
        {lines.map((l, i) => <View key={`${l.kind}-${i}`} style={[styles.line, i < lines.length - 1 && styles.under]}><Txt testID={`cordee-story-${c.id}-${i}`}>{plain(l.text)}</Txt>{l.at ? <Txt as="secondary">{longDay(l.at)}</Txt> : null}</View>)}
      </View>
    </LocalSheet>
  );
}

export function RulesSheet({ c, visible, onClose }: { c: CordeeState; visible: boolean; onClose: () => void }) {
  const followed = Cordee.follows(c);
  return (
    <LocalSheet visible={visible} onClose={onClose} title={t("community.cordee.count")}>
      <View style={styles.body} testID="cordee-rules">
        <Notes lines={[t("community.cordee.count1", { minutes: Cordee.RULE.oneLongueur }), t("community.cordee.count2", { minutes: Cordee.RULE.twoLongueurs }), t("community.cordee.count3"), t("community.cordee.count4"), t("community.cordee.count5")]} />
        {c.variety ? <Txt as="secondary" testID={`cordee-variety-${c.id}`}>{t("community.cordee.variety", { count: c.variety })}</Txt> : null}
        {followed ? <Txt as="secondary" testID={`cordee-follows-${c.id}`}>{plain(followed)}</Txt> : null}
      </View>
    </LocalSheet>
  );
}

const styles = feuille(() => ({
  small: { width: 44, height: 44, borderRadius: radius.r2, overflow: "hidden" },
  wide: { aspectRatio: 16 / 9, borderRadius: radius.r3, overflow: "hidden" },
  fill: { width: "100%", height: "100%" },
  body: { gap: 20, paddingTop: 8, paddingBottom: 8 },
  foot: { gap: 8 },
  line: { gap: 4, paddingVertical: 14 },
  under: { borderBottomWidth: 1, borderBottomColor: colors.line2 },
}));
