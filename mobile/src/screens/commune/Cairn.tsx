/* « Pierre après pierre » (F15) : chacun choisit une mesure de son sport, la noter pose une pierre, la même pour tous les résultats. Les autres
   lisent un mot, jamais un chiffre sans accord, personne par personne. L'ordre des gens est celui des prénoms, tous les mots ont la même couleur :
   rien ne désigne quelqu'un. Derrière « screens.cairn », fermé ; un serveur sans titan_cairn_v1 n'affiche rien. Mêmes phrases que js/app/cairn.js. */
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Image, StyleSheet, useWindowDimensions, View } from "react-native";
import { ask } from "../../components/Dialog";
import { Screen } from "../../components/Screen";
import { Shade } from "../../components/Shade";
import { Format, Sports } from "../../core";
import { ATLAS_IMAGES } from "../../core/atlasImages.generated";
import { Cairn, CairnImage, type LeCairn, type MesureCairn, type MienneCairn, type PersonneCairn, type PlanCairn, uniteCairn } from "../../core/cairn";
import type { TrainingLog } from "../../core/types";
import { useOwner } from "../../data/auth";
import { agirCairn, type LuCairn, suiviCairn, useCairn, useEnvoiCairn, useRetenirCairn } from "../../data/cairn";
import { useGeste } from "../../data/commune";
import { useLogs, usePrefs } from "../../data/hooks";
import { formatDate, t, useLocale } from "../../i18n";
import { reducedMotion } from "../../lib/motion";
import { ecrireValeur, minuscule } from "../../lib/progresPhrases";
import { nommerChamps, R } from "../../lib/repereNoms";
import type { RootParams } from "../../navigation/types";
import { SpaceProvider } from "../../theme/space";
import { colors, layout } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { sheetsClosed } from "../../ui/modalTurn";
import { Empty, ListRow } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Skeleton } from "../../ui/Skeleton";
import { Txt } from "../../ui/Txt";
import { Failed, Mark } from "../community/parts";
import { Bascule } from "../planning/Commun";
import { jourMois, nomDe, siens } from "./mots";
import { ChoixSport, Refus, Visage } from "./pieces";

/* i18n-dynamic: "cairn.etat." (les trois mots, et « Choisie » avant la première note) */
type Nav = { navigate: (name: string, params?: object) => void };

/* ---------- Les mots ---------- */
const nomMesure = (m: string, nom = "") => (m === Cairn.SEANCE ? t("cairn.seance") : nom ? R("avecNom", { nom, mesure: minuscule(R(`mesures.${m}`)) }) : minuscule(R(`mesures.${m}`)));
/** « Escalade », sans la parenthèse du catalogue : la ligne dit déjà la mesure. */
const nomSport = (id = "") => Sports.label(id).replace(/ \([^)]*\)$/, "");
const mesureDite = (p: { sport?: string; measure?: string }, nom = "") => t("cairn.mesure", { sport: nomSport(p.sport), mesure: nomMesure(p.measure ?? Cairn.SEANCE, nom) });
/** « 1:52 /100 m », « 6a », « 82 kg ». */
const valeur = (p: { sport?: string; measure?: string }, v: number, texte?: string | null) => texte || ecrireValeur(uniteCairn(p.sport ?? "", p.measure ?? ""), v);
/** L'exercice garde le nom que la personne lui a donné. */
const nomExercice = (m: MienneCairn | null, logs: TrainingLog[]) => (m?.exercise ? Cairn.mesures(m.sport, logs).find((x) => x.mesure === m.measure && x.exercice === m.exercise)?.nom || m.exercise : "");
/** Avant sa première note : quoi faire, et quoi écrire dans la séance pour que la mesure s'y lise. */
const geste = (m: MienneCairn, exercice: string) => {
  const b = Cairn.besoins({ sport: m.sport, mesure: m.measure, exercice: m.exercise });
  return [t("cairn.geste", { sport: nomSport(m.sport) }), b.length ? t("cairn.gesteNoter", { champs: exercice || nommerChamps(b, m.sport) }) : "", t("cairn.gesteTous")].filter(Boolean).join(" ");
};
const etat = (p: PersonneCairn) => (p.resting ? "" : t(`cairn.etat.${p.word ?? "choisie"}`));
const midi = (iso: string) => new Date(`${iso}T12:00:00`);

/* ---------- L'image ---------- */
/** Le cairn au bord du sentier, d'un bord à l'autre du téléphone ; il se fond dans la page. `neuves` : les pierres qui viennent d'arriver. */
function Lieu({ pierres, neuves }: { pierres: number; neuves: number }) {
  const { width, height } = useWindowDimensions(), h = Math.round(Math.max(300, Math.min(width * 1.12, height * 0.56)));
  const plan = useMemo(() => CairnImage.plan(pierres, CairnImage.lumiere(new Date())), [pierres]);
  if (!plan) return null;
  const e = Math.max(width / plan.largeur, h / plan.hauteur), gauche = (width - plan.largeur * e) / 2, haut = h - plan.hauteur * e;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={pierres ? t("cairn.image", { count: pierres }) : t("cairn.imageVide")} style={{ height: h, overflow: "hidden", backgroundColor: colors.bg }} testID="cairn-lieu">
      <View style={{ position: "absolute", left: gauche, top: haut, width: plan.largeur * e, height: plan.hauteur * e }} accessible={false} importantForAccessibility="no-hide-descendants">
        <Image source={ATLAS_IMAGES[`cairn/${plan.fond}`]} style={{ position: "absolute", left: 0, top: 0, width: plan.largeur * e, height: plan.hauteur * e }} resizeMode="stretch" fadeDuration={0} accessibilityIgnoresInvertColors />
        {plan.morceaux.map((m) => <Pierre key={m.pierre} m={m} planche={plan.planche!} e={e} tombe={!m.socle && m.pierre > pierres - neuves} />)}
      </View>
      <Shade from={0} to={1} start={0.84} end={1} />
      <View style={styles.haut}><Shade from={1} to={0} start={0} end={1} /></View>
    </View>
  );
}
type Morceau = PlanCairn["morceaux"][number];
/** Un morceau de la planche, à sa place. La pierre qui vient d'arriver se pose, une fois. */
function Pierre({ m, planche, e, tombe }: { m: Morceau; planche: { fichier: string; l: number; h: number }; e: number; tombe: boolean }) {
  const a = useRef(new Animated.Value(tombe && !reducedMotion() ? 0 : 1)).current;
  useEffect(() => { const x = Animated.timing(a, { toValue: 1, duration: 500, delay: 250, easing: Easing.bezier(0.3, 0.7, 0.4, 1), useNativeDriver: true }); x.start(); return () => x.stop(); }, [a]);
  return (
    <Animated.View testID={`pierre-${m.pierre}`} style={{ position: "absolute", left: m.x * e, top: m.y * e, width: m.l * e, height: m.h * e, overflow: "hidden", opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [-26, 0] }) }] }}>
      <Image source={ATLAS_IMAGES[`cairn/${planche.fichier}`]} style={{ position: "absolute", left: -m.dx * e, top: -m.dy * e, width: planche.l * e, height: planche.h * e }} resizeMode="stretch" fadeDuration={0} accessibilityIgnoresInvertColors />
    </Animated.View>
  );
}
/** Les pierres arrivées depuis la dernière réponse lue sur cet écran ; à l'ouverture, elles sont déjà là. */
function useNeuves(c: LeCairn | null): number {
  const [v, setV] = useState<{ id: string; n: number; neuves: number } | null>(null);
  if (c && (v?.id !== c.id || v.n !== c.stones)) setV({ id: c.id, n: c.stones, neuves: v?.id === c.id ? Math.max(0, c.stones - v.n) : 0 });
  return v && c && v.id === c.id ? v.neuves : 0;
}

/* ---------- La page ---------- */
export function CairnScreen({ navigation }: NativeStackScreenProps<RootParams, "Cairn">) {
  useLocale();
  const owner = useOwner(), titre = t("cairn.titre");
  useLayoutEffect(() => { navigation.setOptions({ title: titre }); }, [navigation, titre]);
  return <SpaceProvider space="cercle"><PageCairn key={owner} owner={owner} navigation={navigation as unknown as Nav} /></SpaceProvider>;
}
function PageCairn({ owner, navigation }: { owner: string; navigation: Nav }) {
  const lu = useCairn(owner), { logs } = useLogs(), { cairn: c, groupe } = lu, neuves = useNeuves(c);
  const [feuille, setFeuille] = useState<"mienne" | "choix" | null>(null), [nouveau, setNouveau] = useState(false);
  useEnvoiCairn(owner, lu.data, logs);
  if (lu.ferme || !lu.lue) return (
    <Screen padded={false} space="cercle"><View style={styles.page}>
      {lu.ferme ? <Empty sentence={t("cairn.pasEncore")} action={t("community.views.defis")} onAction={() => navigation.navigate("Tabs", { screen: "Community", params: { vue: "defis" } })} />
        : lu.panne ? <Failed text={t("cairn.erreur")} onRetry={() => { void lu.relire(); }} /> : <Skeleton rows={4} />}
    </View></Screen>
  );
  const choisir = (neuf = false) => () => { setNouveau(neuf); setFeuille("choix"); };
  const moi = c?.mine ?? null;
  return (
    <>
      <Screen padded={false} space="cercle" onRefresh={() => { void lu.relire(); }} testID="cairn-page">
        <Lieu key={c?.id ?? "rien"} pierres={c?.stones ?? 0} neuves={neuves} />
        <View style={styles.page}>
          {c ? (
            <>
              <View style={styles.tete}>
                <Txt as="screen" accessibilityRole="header" testID="cairn-pierres">{c.stones || c.over ? t("cairn.pierres", { count: c.stones }) : t("cairn.debut")}</Txt>
                <Txt as="secondary">{t(c.over ? "cairn.fini" : "cairn.jusquau", { jour: jourMois(c.endsOn) })}</Txt>
                <Txt style={styles.regle} testID="cairn-regle">{c.over ? t("cairn.finiPhrase") : moi && !moi.days.length ? geste(moi, nomExercice(moi, logs)) : t("cairn.regle")}</Txt>
                {c.over ? null : <Txt as="secondary">{t(c.alone ? "cairn.pourToi" : "cairn.autres")}</Txt>}
              </View>
              {c.over ? <Button label={t("cairn.recommencer")} onPress={choisir(true)} testID="cairn-recommencer" /> : moi ? null : <Button label={t("cairn.choisir")} onPress={choisir()} testID="cairn-choisir" />}
              {c.people.length ? <Groupe titre={t(c.alone ? "cairn.mienne.titre" : "cairn.gens")}>{c.people.map((p, i) => <Personne key={p.id} p={p} nom={p.me ? nomExercice(moi, logs) : ""} last={i === c.people.length - 1} onPress={p.me ? () => setFeuille("mienne") : undefined} />)}</Groupe> : null}
              {c.before.length ? <Groupe titre={t("cairn.avant.titre")}>{c.before.map((x, i) => <ListRow key={x.endsOn} visual={<Mark icon="cairn" />} title={t("cairn.pierres", { count: x.stones })} detail={t("cairn.avant.ligne", { mois: formatDate(midi(x.endsOn), { month: "long", year: "numeric" }) })} last={i === c.before.length - 1} />)}</Groupe> : null}
            </>
          ) : (
            <>
              <View style={styles.tete}>
                <Txt>{t("cairn.intro")}</Txt>
                <Txt as="secondary">{groupe ? t("cairn.introCordee", { cordee: groupe.name }) : t("cairn.introSeul")}</Txt>
              </View>
              <Button label={t("cairn.commencer")} onPress={choisir()} testID="cairn-commencer" />
            </>
          )}
        </View>
      </Screen>
      <MienneSheet owner={owner} lu={lu} logs={logs} visible={feuille === "mienne" && !!moi} onClose={() => setFeuille(null)} onChanger={() => { setFeuille(null); void sheetsClosed().then(choisir()); }} />
      <ChoixSheet owner={owner} lu={lu} logs={logs} nouveau={nouveau} visible={feuille === "choix"} onClose={() => setFeuille(null)} />
    </>
  );
}
const Groupe = ({ titre, children }: { titre: string; children: ReactNode }) => <View style={styles.groupe}><Txt as="section" accessibilityRole="header">{titre}</Txt><View>{children}</View></View>;

/** Une personne, sa mesure et son mot. Un chiffre partagé se lit comme le reste de la ligne : il n'attend rien de personne. */
function Personne({ p, nom, last, onPress }: { p: PersonneCairn; nom: string; last: boolean; onPress?: () => void }) {
  const qui = { id: p.id, name: p.name, me: p.me }, detail = p.resting ? t("cairn.auRefuge") : mesureDite(p, nom), partage = !p.me && p.figure ? t("cairn.partage", { valeur: valeur(p, p.figure.v, p.figure.text) }) : "";
  return <ListRow visual={<Visage p={qui} />} title={nomDe(qui)} detail={[detail, partage].filter(Boolean).join("\n")} note={etat(p) || undefined} onPress={onPress} last={last} testID={p.me ? "cairn-moi" : `cairn-personne-${p.id}`} />;
}

/* ---------- Ma mesure ---------- */
function lignesDe(m: MienneCairn, b: NonNullable<ReturnType<typeof suiviCairn>>["bilan"]): string[] {
  const l: string[] = [];
  if (m.measure === Cairn.SEANCE) l.push(t("cairn.mienne.sansChiffre"));
  else {
    if (!b.entier) l.push(t("cairn.mienne.partiel"));
    else if (b.depart?.pret) l.push(t("cairn.mienne.depart", { valeur: valeur(m, b.depart.v!, b.depart.texte) }));
    else l.push(t("cairn.mienne.attend", { count: Cairn.REGLES.seances - (b.depart?.n ?? 0) }));
    if (b.derniere && b.derniere.v !== null) l.push(t("cairn.mienne.derniere", { valeur: valeur(m, b.derniere.v, b.derniere.texte), jour: Format.relativeDay(midi(b.derniere.jour)) }));
    if (b.manque.length) l.push(t("cairn.mienne.noter", { champs: nommerChamps(b.manque, m.sport) }));
  }
  if (b.enAttente.length) l.push(t("cairn.mienne.reseau", { count: b.enAttente.length }));
  return l;
}
function MienneSheet({ owner, lu, logs, visible, onClose, onChanger }: { owner: string; lu: LuCairn; logs: TrainingLog[]; visible: boolean; onClose: () => void; onChanger: () => void }) {
  const { geste, busy, notice, forget } = useGeste(owner), c = lu.cairn, m = c?.mine ?? null, suivi = visible ? suiviCairn(owner, lu.data, logs) : null;
  useEffect(() => { if (visible) forget(); }, [visible, forget]);
  const chiffre = !!m && m.measure !== Cairn.SEANCE, montre = new Set(m?.shows ?? []), autres = (c?.people ?? []).filter((p) => !p.me && !p.resting);
  const montrer = (id: string) => (oui: boolean) => { void agirCairn(geste, oui ? "show" : "hide", { cairn: c!.id, person: id }, { feuille: true, social: oui, nomme: oui, dit: oui ? undefined : t("cairn.montrer.retire") }); };
  const quitter = async () => {
    onClose();
    await sheetsClosed();
    if (await ask(t("cairn.quitter.titre"), t("cairn.quitter.phrase"), { confirmLabel: t("cairn.quitter.oui"), cancelLabel: t("common.cancel"), destructive: true })) void agirCairn(geste, "leave", { cairn: c!.id }, { dit: t("cairn.quitter.dit") });
  };
  return (
    <LocalSheet visible={visible} onClose={onClose} title={t("cairn.mienne.titre")}>
      {c && m ? (
        <View style={styles.feuille} testID="cairn-mienne">
          <Txt as="row">{mesureDite(m, nomExercice(m, logs))}</Txt>
          <View style={styles.lignes}>{(suivi ? lignesDe(m, suivi.bilan) : []).map((x) => <Txt key={x}>{x}</Txt>)}</View>
          {chiffre ? <Txt as="secondary">{t(montre.size ? "cairn.mienne.montre" : "cairn.mienne.pour")}</Txt> : null}
          {chiffre && !c.alone ? <Txt as="secondary">{t("cairn.mienne.mots")}</Txt> : null}
          {chiffre && !c.alone && (!c.over || montre.size) ? (
            <View style={styles.groupe} testID="cairn-montrer">
              <Txt as="row">{t("cairn.montrer.titre")}</Txt>
              <Txt as="secondary">{t(autres.length ? "cairn.montrer.phrase" : "cairn.montrer.personne")}</Txt>
              <View>{autres.filter((p) => !c.over || montre.has(p.id)).map((p, i, l) => <Bascule key={p.id} label={nomDe(p)} value={montre.has(p.id)} disabled={!!busy} onChange={montrer(p.id)} last={i === l.length - 1} testID={`cairn-montrer-${p.id}`} />)}</View>
              {montre.size > 1 ? <Button kind="text" label={t("cairn.montrer.tous")} disabled={!!busy} onPress={() => { void agirCairn(geste, "hide", { cairn: c.id }, { feuille: true, dit: t("cairn.montrer.retire") }); }} testID="cairn-cacher" /> : null}
            </View>
          ) : null}
          <Refus>{notice}</Refus>
          {c.over ? null : (
            <View>
              <ListRow title={t("cairn.changer.bouton")} onPress={onChanger} testID="cairn-changer" />
              <ListRow title={t("cairn.quitter.bouton")} chevron={false} onPress={() => { void quitter(); }} last testID="cairn-quitter" />
            </View>
          )}
        </View>
      ) : null}
    </LocalSheet>
  );
}

/* ---------- Choisir ---------- */
const cleDe = (m: MesureCairn) => (m.exercice ? `${m.mesure}:${m.exercice}` : m.mesure);
function ChoixSheet({ owner, lu, logs, nouveau, visible, onClose }: { owner: string; lu: LuCairn; logs: TrainingLog[]; nouveau: boolean; visible: boolean; onClose: () => void }) {
  const { geste, busy, notice, forget } = useGeste(owner), favoris = usePrefs().favoriteSports;
  const c = lu.cairn, m = c?.over ? null : c?.mine ?? null, [v, setV] = useState({ sport: "", cle: "" });
  const premier = m?.sport ?? siens(logs, favoris)[0] ?? "running", depart = m ? (m.exercise ? `${m.measure}:${m.exercise}` : m.measure) : "";
  // À chaque ouverture : ma mesure si j'en ai une, sinon la première de mon sport le plus noté.
  useEffect(() => { if (visible) { setV({ sport: premier, cle: depart }); forget(); } }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  const sport = v.sport || premier, liste = useMemo(() => (visible ? Cairn.mesures(sport, logs) : []), [visible, sport, logs]), x = liste.find((o) => cleDe(o) === v.cle) ?? liste[0];
  const garder = async () => {
    if (!x) return;
    const { ok } = await agirCairn(geste, "choose", { ...(c && !c.over && !nouveau ? { cairn: c.id } : {}), sport, measure: x.mesure, ...(x.exercice ? { exercise: x.exercice } : {}) }, { feuille: true, social: !!lu.groupe, nomme: !!lu.groupe, dit: t("cairn.rejoint") });
    if (ok) onClose();
  };
  return (
    <LocalSheet visible={visible} tall onClose={onClose} title={t("cairn.choix.titre")} footer={<View style={styles.pied}><Refus>{notice}</Refus><Button label={t("cairn.choix.garder")} loading={!!busy} onPress={() => { void garder(); }} testID="cairn-garder" /></View>}>
      <View style={styles.feuille} testID="cairn-choix">
        <Txt>{t("cairn.choix.phrase")}</Txt>
        {m ? <Txt as="secondary">{t("cairn.changer.phrase")}</Txt> : null}
        <ChoixSport nom={t("cairn.choix.sport")} sports={siens(logs, favoris, sport)} actif={sport} onChange={(id) => setV({ sport: id, cle: "" })} testID="cairn-sport" />
        <View style={styles.groupe}>
          <Txt as="secondary">{t("cairn.choix.mesures")}</Txt>
          <View accessibilityRole="radiogroup" accessibilityLabel={t("cairn.choix.mesures")}>
            {liste.map((o, i) => {
              const seance = o.mesure === Cairn.SEANCE, dit = seance ? t("cairn.choix.seance") : nomMesure(o.mesure, o.nom || o.exercice);
              return <ListRow key={cleDe(o)} title={dit.charAt(0).toLocaleUpperCase() + dit.slice(1)} detail={seance ? t("cairn.choix.seanceDetail") : undefined} selected={o === x} circle onPress={() => setV({ sport, cle: cleDe(o) })} last={i === liste.length - 1} testID={`cairn-mesure-${cleDe(o)}`} />;
            })}
          </View>
        </View>
      </View>
    </LocalSheet>
  );
}

/* ---------- Depuis la Cordée et les Défis ---------- */
/** La rangée du cairn, sans lire le journal : ce qui manque au serveur part ailleurs. `enCours` : ma mesure est choisie et les quatre semaines courent ; sinon elle se lit avec ce qui se lance. */
export function useRangCairn(owner: string, navigation: Nav) {
  const lu = useCairn(owner), c = lu.cairn;
  useRetenirCairn(owner, lu.data);
  if (!lu.ouverte) return null;
  const detail = c ? t(c.over ? "cairn.rangee.fini" : "cairn.rangee.detail", { count: c.stones, jour: jourMois(c.endsOn) }) : t("cairn.rangee.rien");
  const el = (last: boolean, ouvrir: (next: () => void) => void = (next) => next()) => <ListRow key="cairn" visual={<Mark icon="cairn" framed={!!c} />} title={t("cairn.titre")} detail={detail} onPress={() => ouvrir(() => navigation.navigate("Cairn"))} last={last} testID="cairn-rangee" />;
  return { enCours: !!c?.mine && !c.over, el };
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: layout.margin, paddingTop: 8, gap: layout.section },
  haut: { position: "absolute", left: 0, right: 0, top: 0, height: "12%" },
  tete: { gap: 4 },
  regle: { marginTop: 8 },
  groupe: { gap: 4 },
  feuille: { gap: 16, paddingTop: 8 },
  lignes: { gap: 8 },
  pied: { gap: 8 },
});
