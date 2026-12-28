/* « À traiter » (N9), for the coach on the phone: who waits, one reason counted in what the athlete shares, one gesture. The rules are
   core/coachTraiter.ts; the words are the website's (js/app/coach-traiter.js). A message is prepared from the facts, read again and sent by the
   coach. How hard a session felt is never here, and no line is a medical opinion. */
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { View } from "react-native";
import { Format } from "../../core";
import { CoachBoard } from "../../core/coachTableau";
import { CoachToDo, type Kind, type Known, type Reason, type ReasonName } from "../../core/coachTraiter";
import { t } from "../../i18n";
import { jourLong, jourNom } from "../../lib/prevoir";
import { enListe } from "../../lib/programmePhrases";
import { minuscule } from "../../lib/progresPhrases";
import { feuille } from "../../theme/mode";
import { colors, radius } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { Chip } from "../../ui/Controls";
import { ListRow, Section } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";
import { Actions, Words } from "./CoachParts";
import { type CoachLink, dayOf, nameOf, otherOf, seenSignal, useGesture } from "./coachReads";
import { Chips, Face } from "./parts";

export type Signal = Known<CoachLink> & { raison: Reason };
const FIRST = 5;

const daysSaid = (days: readonly string[]) => { const all = [...new Set(days)]; return all.length > 3 ? t("coach.traiter.depuis", { jour: jourLong(all[0]!) }) : enListe(all.map(jourNom)); };
/** The figure and what it counts, in one sentence. */
export function reasonSaid({ lien, raison: r }: Signal, now = new Date()): string {
  const duree = Format.duration(r.minutes ?? 0), habitude = Format.duration(r.habitude ?? 0);
  switch (r.quoi) {
    case "message": return t((r.n ?? 1) > 1 ? "coach.traiter.messages" : "coach.traiter.message", { n: r.n ?? 1, jour: r.at ? minuscule(Format.relativeDay(r.at)) : t("coach.traiter.recent") });
    case "decision": return t("coach.traiter.decision", { seance: r.seance || t("coach.seance.une") });
    case "refus": return (r.n ?? 1) > 1 ? t("coach.traiter.refusPlusieurs", { n: r.n ?? 1, jour: dayOf(r.jour) }) : t("coach.traiter.refus", { seance: r.seance || t("coach.seance.une"), jour: jourLong(r.jour!) });
    case "manquees": return t("coach.traiter.manquees", { n: r.n ?? 0, jours: daysSaid(r.jours ?? []) });
    case "silence": return r.derniere ? t("coach.tableau.silence", { n: r.n ?? 0 }) : t("coach.traiter.jamais", { jour: dayOf(lien.accepted_at) });
    case "charge": return t(CoachBoard.passee(now) ? "coach.traiter.chargePassee" : "coach.traiter.charge", { duree, habitude });
    case "fin": return t(r.jour! < Format.dateKey(now) ? "coach.traiter.finPassee" : "coach.traiter.fin", { jour: jourLong(r.jour!) });
    case "nouveau": return t("coach.traiter.nouveau", { jour: dayOf(r.depuis) });
  }
}
/** The message suggested: the facts of the signal and a question, never an advice. Empty: the coach finds the words. */
export function draftOf({ lien, raison: r }: Signal, now = new Date()): string {
  const prenom = CoachToDo.prenom(nameOf(lien, "coach")), duree = Format.duration(r.minutes ?? 0), habitude = Format.duration(r.habitude ?? 0);
  const words = r.quoi === "manquees" ? t("coach.traiter.mots.manquees", { jours: daysSaid(r.jours ?? []) })
    : r.quoi === "silence" ? (r.derniere ? t("coach.traiter.mots.silence", { jour: jourLong(Format.dateKey(r.derniere)) }) : t("coach.traiter.mots.jamais"))
      : r.quoi === "charge" ? t(CoachBoard.passee(now) ? "coach.traiter.mots.chargePassee" : "coach.traiter.mots.charge", { duree, habitude }) : "";
  return words && `${prenom ? t("coach.traiter.mots.bonjour", { prenom }) : t("coach.traiter.mots.bonjourSans")}\n${words}`;
}
/** « 1 h 31, 1 h 35 d'habitude »: the week and the habit of one athlete, up to the same day; the line above the list says so once. */
export function weekSaid(x: Known<CoachLink>): string {
  if (x.lien.paused) return t("coach.pause");
  if (!x.lu || !x.semaine) return "";
  const { minutes, seances } = x.semaine;
  return [!seances ? t("coach.traiter.rienEncore") : minutes ? Format.duration(minutes) : t("coach.bilan.seances", { count: seances }), !x.habitude || !x.repere ? "" : x.repere.minutes ? t("coach.traiter.habitude", { duree: Format.duration(x.repere.minutes) }) : t("coach.traiter.parSemaine", { duree: Format.duration(x.habitude) })].filter(Boolean).join(", ");
}

/* i18n-dynamic: "coach.traiter.gestes." (repondre, decision, proposer, nouvelles, ecrire) */
/** can: the gesture this phone offers for that signal; a session is suggested from the website, or sent again from the conversation. */
/* i18n-dynamic: "coach.traiter.sortes." (message, decision, refus, manquees, silence, charge, proposer) */
export function ToDo({ owner, known, onAct, gesture }: { owner: string; known: readonly Known<CoachLink>[]; onAct: (x: Signal) => void; gesture: (x: Signal) => Reason["geste"] }) {
  const qc = useQueryClient(), { run, busy, say } = useGesture(owner), [all, setAll] = useState(false), [why, setWhy] = useState(false);
  // One count for each reason, one touch to read it alone: nothing hides behind « see more », nor behind a more pressing reason of the same person.
  const [kind, setKind] = useState<Kind | "">(""), total = CoachToDo.traiter(known).length, counts = total > FIRST ? CoachToDo.compter(known) : [], sorted = counts.length > 1;
  const only = sorted && counts.some(([k]) => k === kind) ? kind : "", list: Signal[] = CoachToDo.traiter(known, only);
  const pick = (k: Kind | "") => { setKind(k); setAll(false); };
  const shown = all ? list : list.slice(0, FIRST), left = list.length - shown.length;
  const seen = async (x: Signal) => {
    const { id } = x.lien, { cle } = x.raison, refused = await run(`seen ${id}`, () => seenSignal(qc, owner, id, cle), { read: [] });
    if (refused) return say({ text: refused });
    say({ text: t("coach.traiter.ecarte", { nom: nameOf(x.lien, "coach") }), action: { label: t("common.cancel"), onPress: () => { void run(`back ${id}`, () => seenSignal(qc, owner, id, cle, false), { read: [] }).then((no) => { if (no) say({ text: no }); }); } } });
  };
  return (
    <Section title={total ? t("coach.traiter.titreN", { n: total }) : t("coach.traiter.titre")} first>
      {sorted ? (
        <Chips label={t("coach.traiter.filtrer")}>
          <Chip label={t("coach.traiter.sortes.tout", { n: total })} selected={!only} onPress={() => pick("")} testID="coach-todo-kind-all" />
          {counts.map(([k, n]) => <Chip key={k} label={t(`coach.traiter.sortes.${k}`, { n })} selected={only === k} onPress={() => pick(k)} testID={`coach-todo-kind-${k}`} />)}
        </Chips>
      ) : null}
      <View testID="coach-todo">
        {list.length ? shown.map((x, i) => {
          const nom = nameOf(x.lien, "coach"), word = t(`coach.traiter.gestes.${gesture(x)}`);
          return (
            <View key={x.lien.id} style={i < shown.length - 1 && styles.under} testID={`coach-todo-${x.lien.id}`}>
              <ListRow visual={<Face who={otherOf(x.lien, "coach")} name={nom} />} title={nom} detail={reasonSaid(x)} last />
              <View style={styles.acts}>
                <Actions>
                  <Button kind="text" label={word} accessibilityLabel={`${word}, ${nom}`} onPress={() => onAct(x)} testID={`coach-todo-act-${x.lien.id}`} />
                  {x.raison.cle ? <Button kind="text" label={t("coach.traiter.vu")} accessibilityLabel={`${t("coach.traiter.vu")}, ${nom}`} loading={busy === `seen ${x.lien.id}`} onPress={() => seen(x)} testID={`coach-todo-seen-${x.lien.id}`} /> : null}
                </Actions>
              </View>
            </View>
          );
        }) : <Words testID="coach-todo-none">{t("coach.traiter.rien")}</Words>}
      </View>
      <View style={styles.more}>
        {left > 0 ? <Button kind="text" label={t("coach.traiter.autres", { count: left })} onPress={() => setAll(true)} testID="coach-todo-more" /> : null}
        <Button kind="text" label={t("coach.traiter.source")} onPress={() => setWhy(true)} testID="coach-todo-why" />
      </View>
      <Sources visible={why} onClose={() => setWhy(false)} />
    </Section>
  );
}

/** What the first athlete will bring, said as an example: an invented person, nothing to touch, nothing sent. */
export function Example({ now = new Date() }: { now?: Date }) {
  const nom = t("coach.traiter.exemple.nom"), lien = { id: "exemple", athlete_id: "exemple", athlete_name: nom } as unknown as CoachLink, face = <Face who={otherOf(lien, "coach")} name={nom} />;
  const at = new Date(now.getTime() - 86400000).toISOString(), waits = reasonSaid({ lien, raison: { quoi: "message", geste: "repondre", cle: "", n: 1, at } } as unknown as Signal, now);
  const week = [Format.duration(95), t("coach.traiter.habitude", { duree: Format.duration(90) })].join(", ");
  return (
    <Section title={t("coach.traiter.exemple.titre")}>
      <Words>{t("coach.traiter.exemple.phrase")}</Words>
      <View style={styles.example} testID="coach-example">
        <Txt as="legend">{t("coach.traiter.exemple.mot")}</Txt>
        <Txt as="row">{t("coach.traiter.titreN", { n: 1 })}</Txt>
        <ListRow visual={face} title={nom} detail={waits} last />
        <Txt as="row">{t("coach.traiter.tous")}</Txt>
        <ListRow visual={face} title={nom} detail={week} last />
      </View>
    </Section>
  );
}

/* i18n-dynamic: "coach.traiter.regles." (message, decision, refus, manquees, silence, charge, fin, nouveau) */
const RULES: readonly ReasonName[] = ["message", "decision", "refus", "manquees", "silence", "charge", "fin", "nouveau"];
/** Where each signal comes from, word for word. */
function Sources({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <LocalSheet visible={visible} onClose={onClose} title={t("coach.traiter.source")} tall>
      <View style={styles.rules} testID="coach-todo-sources">
        <Txt>{t("coach.traiter.sourcePhrase")}</Txt>
        <Words>{t("coach.traiter.sourceOrdre")}</Words>
        <View>{RULES.map((r, i) => <ListRow key={r} title={t(`coach.traiter.regles.${r}.nom`)} detail={t(`coach.traiter.regles.${r}.dit`, { n: CoachBoard.SILENCE })} last={i === RULES.length - 1} />)}</View>
      </View>
    </LocalSheet>
  );
}

const styles = feuille(() => ({
  under: { borderBottomWidth: 1, borderBottomColor: colors.line2 },
  acts: { marginLeft: 46, marginTop: -8, paddingBottom: 4 },
  more: { alignItems: "flex-start", marginLeft: -12 },
  example: { gap: 4, padding: 16, borderWidth: 1, borderStyle: "dashed", borderColor: colors.line2, borderRadius: radius.r3 },
  rules: { gap: 12, paddingBottom: 8 },
}));
