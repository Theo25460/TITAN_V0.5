/* N2 : une séance de plusieurs sports, dans le formulaire. Chaque partie a sa durée, sa distance ou ses exercices ; une transition est une
   partie. Ce qui était prévu reste une cible, en gris, jusqu'à ce qu'on le touche. */
import { useMemo, type ReactNode, type Ref } from "react";
import { type LayoutChangeEvent, type TextInput, View } from "react-native";
import { Sports, Structure } from "../../core";
import { aDesExercices, aUneDistance, enMetres, lastPerformance, num, type ExerciseDraft, type PartieDraft, type SessionDraft } from "../../core/session";
import type { Bloc, Mesures } from "../../core/structureTypes";
import type { TrainingLog } from "../../core/types";
import { t } from "../../i18n";
import { cocherEffort, combinee, direBloc, direMesures, direRepos, effortFait, monterPartie, nomPartie, reprendreMesures, totalDit, TRANSITION } from "../../lib/structure";
import { ButtonRow, IconButton } from "../../ui/Button";
import { Chip, DurationField, MeasureField } from "../../ui/Controls";
import { Txt } from "../../ui/Txt";
import { Bascule, Signe, VisuelSport } from "../planning/Commun";
import { ExerciseEditor } from "./ExerciseEditor";
import type { Rest } from "./RestBar";

/** « Prévu : 8 km, 45 min » : un toucher l'écrit dans les cases. Dès qu'une mesure est écrite, ce n'est plus qu'un rappel. */
export function Prevu({ plan, ecrit, onPress, testID }: { plan?: Mesures; ecrit: boolean; onPress: () => void; testID: string }) {
  const v = direMesures(plan);
  if (!v) return null;
  if (ecrit) return <Txt as="secondary" testID={`${testID}-rappel`}>{t("modeles.ditPrevu", { v })}</Txt>;
  return <View style={{ alignSelf: "flex-start", maxWidth: "100%" }}><Chip icon="copy" label={t("modeles.ditPrevu", { v })} accessibilityLabel={t("modeles.reprendre", { v })} onPress={onPress} testID={testID} /></View>;
}

/** « 6 × 400 m » : coché, c'est fait comme prévu. */
export const Efforts = ({ efforts, onChange, testID }: { efforts?: Bloc[]; onChange: (e: Bloc[]) => void; testID: string }): ReactNode => (efforts?.length ? (
  <View>{efforts.map((b, i, tous) => <Bascule key={i} label={direBloc(b)} hint={[t("modeles.commePrevu"), direRepos(b.rest)].filter(Boolean).join(", ")} value={effortFait(b)} last={i === tous.length - 1} onChange={(fait) => onChange(cocherEffort(tous, i, fait))} testID={`${testID}-effort-${i}`} />)}</View>
) : null);

type Commun = { draft: SessionDraft; onChange: (f: (d: SessionDraft) => SessionDraft) => void; logs: TrainingLog[]; rest: Rest; fault: (id: string) => string | undefined; input: (id: string) => Ref<TextInput>; place: (id: string) => (e: LayoutChangeEvent) => void };

function ExercicesDePartie({ k, sport, draft, onChange, logs, rest, error }: Pick<Commun, "draft" | "onChange" | "logs" | "rest"> & { k: number; sport: string; error?: string }) {
  const siens = useMemo(() => Structure.duSport(logs, sport), [logs, sport]);
  const noms = useMemo(() => [...new Set(siens.flatMap((l) => (l.details?.exercises ?? []).map((e) => e.name)))].slice(0, 12), [siens]);
  const poser = (liste: ExerciseDraft[]) => onChange((d) => ({ ...d, exercises: [...d.exercises.filter((e) => (e.partie ?? 0) < k), ...liste.map((e) => ({ ...e, partie: k })), ...d.exercises.filter((e) => (e.partie ?? 0) > k)] }));
  return <ExerciseEditor exercises={draft.exercises.filter((e) => (e.partie ?? 0) === k)} onChange={poser} bodyweight={Sports.formOf(sport) === "bodyweight"} error={error} suggestions={noms} lastFor={(nom) => lastPerformance(siens, nom)} rest={rest} structure={{ origine: draft.structure?.origine }} testID={`partie-${k}-`} />;
}

export function Parties({ onAjouter, onTransition, onRetirer, ...commun }: Commun & { onAjouter: () => void; onTransition: () => void; onRetirer: (k: number) => void }) {
  const { draft, onChange, fault, input, place } = commun, parties = draft.structure?.parties ?? [];
  const changer = (k: number, patch: Partial<PartieDraft>) => onChange((d) => (combinee(d) ? { ...d, structure: { ...d.structure, parties: d.structure!.parties!.map((p, i) => (i === k ? { ...p, ...patch } : p)) } } : d));
  const premiere = parties.findIndex((p) => aDesExercices(p.sport)), total = totalDit(parties), plein = parties.length >= Structure.MAX.parts;
  return (
    <View style={{ gap: 28 }} testID="parties">
      {parties.map((p, k) => {
        const nom = nomPartie(p.sport), transition = p.sport === TRANSITION, vise = p.plan ? reprendreMesures(p.plan, p.sport) : {};
        return (
          <View key={k} style={{ gap: 12 }} onLayout={place(`parties.${k}`)} testID={`partie-${k}`}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              {transition ? <Signe icone="timer" /> : <VisuelSport sport={p.sport} />}
              <Txt as="section" style={{ flex: 1 }} testID={`partie-${k}-nom`}>{nom}</Txt>
              {k ? <IconButton icon="up" label={t("modeles.monter", { nom })} onPress={() => onChange((d) => monterPartie(d, k))} testID={`partie-${k}-monter`} /> : null}
              <IconButton icon="trash" label={t("modeles.retirerSport", { sport: nom })} onPress={() => onRetirer(k)} testID={`partie-${k}-retirer`} />
            </View>
            {aDesExercices(p.sport) ? <ExercicesDePartie {...commun} k={k} sport={p.sport} error={k === premiere ? fault("exercises") : undefined} /> : null}
            {aUneDistance(p.sport) ? <MeasureField label={t("session.gpx.distance")} unit={enMetres(p.sport) ? "m" : "km"} keyboardType={enMetres(p.sport) ? "number-pad" : "decimal-pad"} value={p.distance} placeholder={vise.distance || "0"} error={fault(`parties.${k}.distance`)} inputRef={input(`parties.${k}.distance`)} onChangeText={(distance) => changer(k, { distance })} testID={`partie-${k}-distance`} /> : null}
            <DurationField
              label={t("session.form.duration")} seconds={transition ? "always" : aUneDistance(p.sport)} value={{ h: p.durH, m: p.durM, s: p.durS }} error={fault(`parties.${k}`)} inputRef={input(`parties.${k}`)} testID={`partie-${k}-duree`}
              last={gris(vise)} onChange={(v) => changer(k, { ...("h" in v ? { durH: v.h } : {}), ...("m" in v ? { durM: v.m } : {}), ...("s" in v ? { durS: v.s } : {}) })}
            />
            <Prevu plan={p.plan} ecrit={[p.durH, p.durM, p.durS, p.distance].some((v) => num(v) !== null)} onPress={() => changer(k, vise)} testID={`partie-${k}-prevu`} />
            <Efforts efforts={p.efforts} onChange={(efforts) => changer(k, { efforts })} testID={`partie-${k}`} />
          </View>
        );
      })}
      <View style={{ gap: 12 }}>
        <ButtonRow buttons={[
          { kind: "secondary", icon: "plus", label: t("planning.sport"), accessibilityLabel: t("modeles.ajouterSport"), disabled: plein, onPress: onAjouter, testID: "ajouter-sport" },
          ...(parties.at(-1)?.sport === TRANSITION ? [] : [{ kind: "secondary", icon: "plus", label: t("modeles.transition"), accessibilityLabel: t("modeles.ajouterTransition"), disabled: plein, onPress: onTransition, testID: "ajouter-transition" } as const]),
        ]} />
        {total ? <Txt as="row" accessibilityLiveRegion="polite" testID="total-parties">{t("modeles.total", { v: total })}</Txt> : null}
      </View>
    </View>
  );
}

/** La durée prévue, en gris dans les cases vides. */
export const gris = (v: Partial<PartieDraft>) => (v.durM === undefined ? null : { h: v.durH ?? "", m: v.durM.padStart(v.durH ? 2 : 1, "0"), s: (v.durS ?? "").padStart(2, "0") });
