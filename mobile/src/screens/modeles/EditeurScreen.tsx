/* N2 : créer ou modifier un modèle. Un nom, puis par sport une durée, une distance, des exercices ou des répétitions. Rien ne part avant
   « Garder le modèle » ; partir avec des changements pose la question. */
import { usePreventRemove } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { randomUUID } from "expo-crypto";
import { useEffect, useMemo, useRef, useState } from "react";
import { type TextInput, View } from "react-native";
import { Alert } from "../../components/Dialog";
import { Screen } from "../../components/Screen";
import { Modeles, Sports, Structure } from "../../core";
import { aDesExercices, aUneDistance, enMetres } from "../../core/session";
import type { Structuree } from "../../core/structureTypes";
import { garderModele, useChangerModeles, useModeles, useStructure } from "../../data/modeles";
import { useLogs } from "../../data/hooks";
import { getLocale, t, useLocale } from "../../i18n";
import { nomExercice } from "../../lib/bibliotheque";
import { chaqueSerie, deEdition, effortNeuf, enEdition, exerciceNeuf, partieNeuve, sansCible, type BlocEdite, type Cases, type Edition, type PartieEditee } from "../../lib/edition";
import { nomPartie, TRANSITION } from "../../lib/structure";
import type { RootParams } from "../../navigation/types";
import { Button, ButtonRow, IconButton } from "../../ui/Button";
import { DurationField, FieldRow, MeasureField, TextField } from "../../ui/Controls";
import { useMessage } from "../../ui/Message";
import { Lac } from "../../ui/Lac";
import { Empty } from "../../ui/Rows";
import { Skeleton } from "../../ui/Skeleton";
import { Txt } from "../../ui/Txt";
import { Erreur, Puces, TousSports } from "../planning/Commun";
import { ChoixExercice } from "./ChoixExercice";
import { LigneTitre, TitrePartie } from "./Lecture";

type Props = NativeStackScreenProps<RootParams, "ModeleEdit">;
export function EditeurScreen({ navigation, route }: Props) {
  const ouvert = useStructure(), lib = useModeles(), { id, sport } = route.params ?? {};
  const m = lib?.templates.find((x) => x.id === id), connu = sport && Sports.conf(sport) ? sport : "";
  if (ouvert && !lib) return <Screen><Skeleton /></Screen>;
  if (!ouvert || (id ? !m : !connu)) return <Screen><Empty image={<Lac />} sentence={t("modeles.introuvable")} /></Screen>;
  return <Editeur key={id ?? connu} id={id} titre={m?.title ?? ""} structure={m?.structure ?? { v: 1, parts: [{ sport: connu }] }} navigation={navigation} />;
}

/** « Monter » et « Retirer », à côté d'un nom. */
const Ordre = ({ nom, rang, monter, retirer, testID }: { nom: string; rang: number; monter: () => void; retirer: () => void; testID: string }) => (
  <>
    {rang ? <IconButton icon="up" label={t("modeles.monter", { nom })} onPress={monter} testID={`${testID}-monter`} /> : null}
    <IconButton icon="trash" label={t("modeles.retirerSport", { sport: nom })} onPress={retirer} testID={`${testID}-retirer`} />
  </>
);
const remonter = <T,>(liste: T[], i: number) => liste.map((x, k) => (k === i - 1 ? liste[i]! : k === i ? liste[i - 1]! : x));
const sansRang = <T,>(liste: T[], i: number) => liste.filter((_, k) => k !== i);
/** Au milieu d'une phrase ; l'allemand garde la majuscule de ses noms. */
const dansPhrase = (nom: string) => (getLocale() === "de" ? nom : nom.toLocaleLowerCase(getLocale()));

function Editeur({ id, titre, structure, navigation }: { id?: string; titre: string; structure: Structuree; navigation: Props["navigation"] }) {
  useLocale();
  const changer = useChangerModeles(), say = useMessage(), { active } = useLogs();
  const [e, setE] = useState<Edition>(() => enEdition(structure, titre));
  const [depart] = useState(() => JSON.stringify(e)), [neuf] = useState(randomUUID);
  const [refus, setRefus] = useState<{ champ: string; phrase: string } | null>(null), [occupe, setOccupe] = useState(false);
  const [ajout, setAjout] = useState(false), [exercice, setExercice] = useState<number | null>(null);
  const cases = useRef<Record<string, TextInput | null>>({}), garde = useRef(false);
  const journal = useMemo(() => [...new Set(active.flatMap((l) => (l.details?.exercises ?? []).map((x) => x.name)).filter(Boolean))].slice(0, 30), [active]);
  useEffect(() => { navigation.setOptions({ title: titre || t("modeles.creer") }); }, [navigation, titre]);

  const changerE = (f: (e: Edition) => Edition) => { setRefus(null); setE(f); };
  const partie = (k: number, f: (p: PartieEditee) => PartieEditee) => changerE((x) => ({ ...x, parts: x.parts.map((p, i) => (i === k ? f(p) : p)) }));
  const bloc = (k: number, j: number, f: (b: BlocEdite) => BlocEdite) => partie(k, (p) => ({ ...p, blocs: p.blocs.map((b, i) => (i === j ? f(b) : b)) }));
  const erreur = (champ: string, phrase: string) => { setRefus({ champ, phrase }); cases.current[champ]?.focus(); };
  const faute = (champ: string) => (refus?.champ === champ ? refus.phrase : undefined);
  const ref = (champ: string) => (n: TextInput | null) => { cases.current[champ] = n; };

  async function enregistrer() {
    if (garde.current || occupe) return;
    if (!e.titre.trim()) return erreur("titre", t("modeles.refus.sansNom"));
    const manque = sansCible(e);
    if (manque) return erreur(manque.champ, t("modeles.refus.sansCible", { nom: dansPhrase(nomExercice(manque.nom)) }));
    const s = deEdition(e);
    if (!s) return erreur("titre", t("modeles.refus.vide"));
    setOccupe(true);
    const non = await changer(garderModele(e.titre.replace(/\s+/g, " "), s, id ?? neuf));
    setOccupe(false);
    if (non) return erreur("titre", non);
    garde.current = true;
    if (id) navigation.goBack(); else navigation.replace("Modele", { id: neuf });
    say({ text: t("modeles.garde") });
  }
  usePreventRemove(JSON.stringify(e) !== depart, ({ data }) => {
    if (garde.current) return navigation.dispatch(data.action);
    Alert.alert(t("modeles.quitter.titre"), undefined, [
      { text: t("modeles.quitter.jeter"), style: "cancel", onPress: () => { garde.current = true; navigation.dispatch(data.action); } },
      { text: t("modeles.quitter.garder"), onPress: () => void enregistrer() },
    ]);
  });

  /** Une petite case : son nom, son unité. */
  const petit = (champ: string, label: string, value: string, ecrire: (v: string) => void, unit?: string, decimal = false) => (
    <MeasureField key={champ} label={label} unit={unit} value={value} onChangeText={ecrire} keyboardType={decimal ? "decimal-pad" : "number-pad"} maxLength={6} inputRef={ref(champ)} error={faute(champ)} testID={`e-${champ}`} />
  );
  function Bloc(b: BlocEdite, k: number, j: number) {
    const cle = `${k}-${j}`, effort = b.kind === "effort", nom = effort ? t("modeles.effortNom") : nomExercice(b.name);
    const repos = petit(`${cle}-repos`, t("modeles.repos"), b.rest, (rest) => bloc(k, j, (x) => ({ ...x, rest })), "s");
    const cible = (v: Cases, champ: string, ecrire: (v: Partial<Cases>) => void, n = 0) => (
      <FieldRow>
        {petit(`${champ}-reps`, n ? t("modeles.serieNumero", { n }) : t(b.kind === "hold" ? "modeles.secondes" : "modeles.repetitions"), v.reps, (reps) => ecrire({ reps }), b.kind === "hold" ? "s" : n ? "×" : undefined)}
        {petit(`${champ}-kg`, t("modeles.charge"), v.kg, (kg) => ecrire({ kg }), "kg", true)}
      </FieldRow>
    );
    return (
      <View key={cle} style={{ gap: 12 }} testID={`e-${cle}`}>
        <View style={LigneTitre}>
          <Txt as="row" accessibilityRole="header" style={{ flex: 1 }}>{nom}</Txt>
          <Ordre nom={nom} rang={j} testID={`e-${cle}`} monter={() => partie(k, (p) => ({ ...p, blocs: remonter(p.blocs, j) }))} retirer={() => partie(k, (p) => ({ ...p, blocs: sansRang(p.blocs, j) }))} />
        </View>
        {b.kind === "effort" ? (
          <>
            <FieldRow>
              {petit(`${cle}-fois`, t("modeles.fois"), b.fois, (fois) => bloc(k, j, (x) => ({ ...x, fois }) as BlocEdite))}
              {petit(`${cle}-n`, t("modeles.effortEn"), b.n, (n) => bloc(k, j, (x) => ({ ...x, n }) as BlocEdite), b.unite, true)}
            </FieldRow>
            <Puces nom={t("modeles.effortEn")} actif={b.unite} onChange={(unite) => bloc(k, j, (x) => ({ ...x, unite }) as BlocEdite)} testID={`e-${cle}-unite`}
              options={[{ id: "m", libelle: t("modeles.metres") }, { id: "s", libelle: t("modeles.secondes") }, { id: "min", libelle: t("ui.duration.minutes") }]} />
            {repos}
          </>
        ) : b.chaque ? (
          <>
            {b.sets.map((s, i) => (
              <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <View style={{ flex: 1 }}>{cible(s, `${cle}-${i}`, (v) => bloc(k, j, (x) => (x.kind === "effort" ? x : { ...x, sets: x.sets.map((y, m) => (m === i ? { ...y, ...v } : y)) })), i + 1)}</View>
                {b.sets.length > 1 ? <IconButton icon="minus" label={t("session.exEditor.removeSet", { n: i + 1 })} onPress={() => bloc(k, j, (x) => (x.kind === "effort" ? x : { ...x, sets: sansRang(x.sets, i) }))} testID={`e-${cle}-${i}-retirer`} /> : null}
              </View>
            ))}
            <Button kind="text" icon="plus" label={t("session.exEditor.addSet")} disabled={b.sets.length >= Structure.MAX.sets} onPress={() => bloc(k, j, (x) => (x.kind === "effort" ? x : { ...x, sets: [...x.sets, { ...x.sets.at(-1)! }] }))} style={{ alignSelf: "flex-start", paddingHorizontal: 0 }} testID={`e-${cle}-serie`} />
            {repos}
          </>
        ) : (
          <>
            <FieldRow>{petit(`${cle}-series`, t("modeles.series"), b.series, (series) => bloc(k, j, (x) => ({ ...x, series }) as BlocEdite))}{repos}</FieldRow>
            {cible(b, cle, (v) => bloc(k, j, (x) => ({ ...x, ...v }) as BlocEdite))}
            <Button kind="text" label={t("modeles.chaque")} onPress={() => bloc(k, j, (x) => (x.kind === "effort" ? x : chaqueSerie(x)))} style={{ alignSelf: "flex-start", paddingHorizontal: 0 }} testID={`e-${cle}-chaque`} />
          </>
        )}
      </View>
    );
  }

  const plein = e.parts.length >= Structure.MAX.parts, corporel = exercice !== null && Sports.formOf(e.parts[exercice]!.sport) === "bodyweight";
  const ajouter = (sport: string) => changerE((x) => (x.parts.length < Structure.MAX.parts ? { ...x, parts: [...x.parts, partieNeuve(sport)] } : x));
  return (
    <Screen keyboard footer={<Button label={t("modeles.enregistrer")} loading={occupe} onPress={enregistrer} testID="modele-garder" />}>
      <View style={{ gap: 28 }}>
        <TextField label={t("modeles.nom")} placeholder={t("modeles.nomExemple")} value={e.titre} onChangeText={(titre) => changerE((x) => ({ ...x, titre }))} maxLength={Modeles.TITRE} autoFocus={!titre} returnKeyType="done" error={faute("titre")} inputRef={ref("titre")} testID="e-titre" />
        {e.parts.map((p, k) => {
          const transition = p.sport === TRANSITION, charges = aDesExercices(p.sport), blocs = p.blocs.length >= Structure.MAX.blocks;
          return (
            <View key={k} style={{ gap: 20 }} testID={`e-partie-${k}`}>
              <View style={LigneTitre}>
                <TitrePartie sport={p.sport} testID={`e-partie-${k}-nom`} />
                {e.parts.length > 1 ? <Ordre nom={nomPartie(p.sport)} rang={k} testID={`e-partie-${k}`} monter={() => changerE((x) => ({ ...x, parts: remonter(x.parts, k) }))} retirer={() => changerE((x) => ({ ...x, parts: sansRang(x.parts, k) }))} /> : null}
              </View>
              {p.blocs.map((b, j) => Bloc(b, k, j))}
              {transition ? null : charges
                ? <Button kind="secondary" icon="plus" label={t(Sports.formOf(p.sport) === "bodyweight" ? "session.exEditor.addMove" : "session.exEditor.add")} disabled={blocs} onPress={() => setExercice(k)} testID={`e-partie-${k}-exercice`} />
                : <Button kind="secondary" icon="plus" label={t("modeles.effort")} disabled={blocs} onPress={() => partie(k, (x) => ({ ...x, blocs: [...x.blocs, effortNeuf(t("modeles.effortNom"))] }))} testID={`e-partie-${k}-effort`} />}
              {aUneDistance(p.sport) ? petit(`${k}-distance`, t("modeles.distance"), p.distance, (distance) => partie(k, (x) => ({ ...x, distance })), enMetres(p.sport) ? "m" : "km", !enMetres(p.sport)) : null}
              <DurationField label={t("modeles.duree")} seconds={transition ? "always" : aUneDistance(p.sport) || !!p.durS} value={{ h: p.durH, m: p.durM, s: p.durS }} testID={`e-${k}-duree`}
                onChange={(v) => partie(k, (x) => ({ ...x, ...("h" in v ? { durH: v.h } : {}), ...("m" in v ? { durM: v.m } : {}), ...("s" in v ? { durS: v.s } : {}) }))} />
            </View>
          );
        })}
        <ButtonRow buttons={[
          { kind: "secondary", icon: "plus", label: t("planning.sport"), accessibilityLabel: t("modeles.ajouterSport"), disabled: plein, onPress: () => setAjout(true), testID: "e-ajouter-sport" },
          ...(e.parts.at(-1)?.sport === TRANSITION ? [] : [{ kind: "secondary", icon: "plus", label: t("modeles.transition"), accessibilityLabel: t("modeles.ajouterTransition"), disabled: plein, onPress: () => ajouter(TRANSITION), testID: "e-ajouter-transition" } as const]),
        ]} />
      </View>
      <TousSports visible={ajout} onClose={() => setAjout(false)} onChoisir={ajouter} />
      {exercice !== null ? (
        <ChoixExercice titre={t(corporel ? "entry.sets.chooseMove" : "entry.sets.choose")} corporel={corporel} journal={journal} onClose={() => setExercice(null)}
          onPick={({ name, ex, kind }) => { const k = exercice; setExercice(null); partie(k, (p) => ({ ...p, blocs: [...p.blocs, exerciceNeuf({ name, ex, kind: kind || (corporel ? "bodyweight" : "weighted") })] })); }} />
      ) : null}
    </Screen>
  );
}
