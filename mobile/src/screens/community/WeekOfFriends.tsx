/* F11: at the head of the Fil, who moved this week, even when nobody published, and « Encourager » in one gesture. Only friends who chose to
   show their active days, in alphabetical order: no rank, no number of days, not a word on who is absent. On a server without
   titan_week_cheers_v1, a face opens the person. Same rules and same words as js/app/communaute-semaine.js. */
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { Icon } from "../../components/Icon";
import { Tap } from "../../components/Pressable";
import { Format } from "../../core";
import { SemaineAmis } from "../../core/semaineAmis";
import * as api from "../../data/api";
import { useSansCompte } from "../../data/commune";
import { keys } from "../../data/hooks";
import { t } from "../../i18n";
import { useSpace } from "../../theme/space";
import { feuille } from "../../theme/mode";
import { colors, layout } from "../../theme/tokens";
import { TARGET } from "../../ui/Button";
import { sheetsClosed } from "../../ui/modalTurn";
import { LocalSheet } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";
import { Face } from "./parts";
import type { Person } from "./PersonSheet";
import { useWeekCheers, weekCheer, type WeekCheers, weekCheersKey } from "./reads";
import { useAct } from "./useAct";
import { capital } from "./words";

/** The narrowest place where « Encourager » stays on one line, at the normal text size. */
const PLACE = 78, GAP = 4;
type Friend = api.SocialOverview["friends"][number];

/** The friends of the strip. The Fil asks it too: with them on the screen, one share less, and an empty feed says less. */
export function useMoved(owner: string, friends: Friend[]) {
  const shown = useSansCompte(owner, friends);
  return useMemo(() => SemaineAmis.bouge(shown), [shown]);
}

/** What an empty feed says: my friends moved; they show their week and it has just begun; or nothing was shared. */
export const emptyFeed = (moved: Friend[], friends: Friend[]) => t(moved.length ? "community.week.noShare" : friends.some((f) => Number.isFinite(f.week_days)) ? "community.week.toCome" : "community.shares.empty");

export function WeekOfFriends({ owner, friends, moved, refreshing, onPerson, onInvite }: { owner: string; friends: Friend[]; moved: Friend[]; refreshing: boolean; onPerson: (p: Person) => void; onInvite: () => void }) {
  const qc = useQueryClient(), space = useSpace(), { data: cheers, refetch } = useWeekCheers(owner, friends.length > 0), { act, busy, notice, forget } = useAct(owner);
  const [all, setAll] = useState(false);
  // Whole faces on a row that never slides under the finger; « Voir les 20 » opens the rest. A larger text takes more room.
  const { width, fontScale } = useWindowDimensions(), fit = Math.min(6, Math.max(2, Math.floor((width - 2 * layout.margin + 8 + GAP) / (PLACE * Math.max(1, fontScale) + GAP))));
  // Le reste tient dans un dernier rond, à la suite des visages.
  const tient = moved.length > fit ? fit - 1 : fit, names = SemaineAmis.courts(moved), given = new Set(cheers?.given ?? []), { noms, autres } = SemaineAmis.recus(cheers?.received);
  useEffect(() => { if (refreshing) void refetch(); }, [refreshing, refetch]);
  if (!moved.length && !noms.length) return null;

  const day = (f: Friend) => capital((f.last_active && Format.relativeDay(f.last_active)) || t("community.week.moved"));
  const cheer = async (f: Friend, on: boolean, sheet: boolean) => {
    const r = await act(`week-${f.id}`, () => weekCheer(owner, f.id, on), { social: false, named: true, sheet });
    if (r.ok && r.value) qc.setQueryData<WeekCheers | null>(weekCheersKey(owner), r.value);
    // A refusal often means that something changed: the screen reads it again.
    else if (!r.ok) for (const queryKey of [weekCheersKey(owner), keys.social(owner)]) void qc.invalidateQueries({ queryKey });
  };
  const encourage = (f: Friend, sheet = false) => {
    const done = given.has(f.id), color = done ? colors.tx2 : space.accent, word = t(done ? "community.week.sent" : "community.week.encourage");
    return (
      <Tap style={styles.cheer} accessibilityLabel={`${word}, ${f.name}`} accessibilityState={{ selected: done }} onPress={busy ? undefined : () => { void cheer(f, !done, sheet); }} testID={`week-cheer-${sheet ? "all-" : ""}${f.id}`}>
        {done ? <Icon name="check" size={18} color={color} /> : null}<Txt as="label" color={color}>{word}</Txt>
      </Tap>
    );
  };
  const open = (f: Friend) => onPerson({ id: f.id, name: f.name, avatar: f.avatar });
  return (
    <View style={styles.section} testID="week-friends" accessibilityLabel={t("community.week.title")}>
      {noms.length ? <Txt testID="week-received">{autres ? t("community.week.fromMany", { names: noms.join(", "), count: autres }) : noms.length > 1 ? t("community.week.fromTwo", { a: noms[0]!, b: noms[1]! }) : t("community.week.fromOne", { name: noms[0]! })}</Txt> : null}
      {moved.length ? (
        <View style={styles.faces} testID="week-strip">
          {moved.slice(0, tient).map((f) => {
            const who = <><Face id={f.avatar} who={f.id} name={f.name} size={56} /><Txt as="label" numberOfLines={1} center>{names.get(f.id)}</Txt><Txt as="secondary" center>{day(f)}</Txt></>;
            return (
              <View key={f.id} style={[styles.one, { width: `${100 / fit}%` }]} testID={`week-${f.id}`}>
                {cheers ? <><View style={styles.who} accessible accessibilityLabel={`${f.name}, ${day(f)}`}>{who}</View>{encourage(f)}</>
                  : <Tap style={styles.who} accessibilityLabel={`${f.name}, ${day(f)}`} onPress={() => open(f)} testID={`week-who-${f.id}`}>{who}</Tap>}
              </View>
            );
          })}
          {moved.length > fit ? <View style={[styles.one, { width: `${100 / fit}%` }]}><Tap style={styles.who} accessibilityLabel={t("community.week.see", { n: moved.length })} onPress={() => { forget(); setAll(true); }} testID="week-all"><View style={styles.free}><Txt as="row">{`+${moved.length - tient}`}</Txt></View><Txt as="label" center>{t("community.week.see", { n: moved.length })}</Txt></Tap></View> : null}
          {/* One or two friends in all: the free place invites somebody. */}
          {friends.length < 3 ? <View style={[styles.one, { width: `${100 / fit}%` }]}><Tap style={styles.who} accessibilityLabel={t("community.friends.inviteSomebody")} onPress={onInvite} testID="week-invite"><View style={styles.free}><Icon name="plus" size={22} color={colors.tx2} /></View><Txt as="label" center>{t("community.friends.invite")}</Txt></Tap></View> : null}
        </View>
      ) : null}
      <LocalSheet visible={all} onClose={() => setAll(false)} title={t("community.week.title")}>
        <View testID="week-sheet">
          {notice ? <Txt as="secondary" tone="error" accessibilityLiveRegion="polite">{notice}</Txt> : null}
          {moved.map((f, i) => (
            <View key={f.id} style={[styles.row, i > 0 && styles.line]}>
              <Tap style={styles.person} accessibilityLabel={`${f.name}, ${day(f)}`} onPress={async () => { setAll(false); await sheetsClosed(); open(f); }} testID={`week-row-${f.id}`}><Face id={f.avatar} who={f.id} name={f.name} /><View style={styles.grow}><Txt as="row" beside={170}>{f.name}</Txt><Txt as="secondary">{day(f)}</Txt></View></Tap>
              {cheers ? encourage(f, true) : null}
            </View>
          ))}
        </View>
      </LocalSheet>
    </View>
  );
}

const styles = feuille(() => ({
  section: { gap: 12 },
  grow: { flex: 1 },
  faces: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -4, rowGap: 8 },
  one: { paddingHorizontal: GAP / 2, justifyContent: "space-between" },
  who: { alignItems: "center", gap: 4, minHeight: TARGET },
  free: { width: 56, height: 56, borderRadius: 28, borderWidth: 1.5, borderStyle: "dashed", borderColor: colors.line4, alignItems: "center", justifyContent: "center" },
  cheer: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, minHeight: TARGET, minWidth: TARGET },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 64 },
  line: { borderTopWidth: 1, borderTopColor: colors.line2 },
  person: { flex: 1, flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 8 },
}));
