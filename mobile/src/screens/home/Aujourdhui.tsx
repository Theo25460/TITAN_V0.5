/* Le bloc d'aujourd'hui (ACC-04, ACC-05, ACC-17) : une seule proposition, deux boutons au plus. Le bouton citron est le seul de l'écran.
   Ce qui est proposé vient de core/planning.ts (Accueil.aujourdhui) : une séance commencée, puis la séance prévue, puis une habitude. */
import { useNavigation } from "@react-navigation/native";
import type { ComponentProps } from "react";
import { View } from "react-native";
import { ask } from "../../components/Dialog";
import { Format, Progress, Sports, Training } from "../../core";
import type { Aujourdhui as Proposition } from "../../core/planning";
import type { TrainingLog } from "../../core/types";
import { useOwner } from "../../data/auth";
import { discardDraft } from "../../data/drafts";
import { formatNumber, t } from "../../i18n";
import { useDemarrer } from "../../lib/demarrer";
import { mesureDite } from "../../lib/prevoir";
import { minuscule } from "../../lib/progresPhrases";
import { Button, ButtonRow } from "../../ui/Button";
import { useMessage } from "../../ui/Message";
import { Block, Sport } from "../../ui/Rows";
import { Txt } from "../../ui/Txt";

type ButtonProps = Omit<ComponentProps<typeof Button>, "style">;
const COURT = 10;
/** « 8 km, 44 min » : la mesure et le temps d'une séance faite. */
function resume(log: TrainingLog): string {
  const { minutes, estimated } = Progress.minutesOf(log), temps = minutes && !estimated ? Format.duration(minutes) : "";
  const mesure = log.unit === "km" ? Format.distance(Number(log.val)) : log.unit === "m" ? `${formatNumber(Number(log.val))} m` : "";
  if (mesure) return [mesure, temps].filter(Boolean).join(", ");
  const exercices = log.details?.exercises?.length;
  return exercices ? t("session.row.exercises", { count: exercices }) : temps || (minutes ? Format.duration(minutes) : "");
}

export function Aujourdhui({ propose: r }: { propose: Proposition }) {
  const navigation = useNavigation();
  const owner = useOwner();
  const message = useMessage();
  const { demarrer, dejaFait } = useDemarrer();
  if (!r) return null;
  if (r.etat === "premiere")
    return (
      <View style={{ gap: 12 }} testID="accueil-premiere">
        <View style={{ gap: 4 }}><Txt as="section">{t("accueil.premiere")}</Txt><Txt as="secondary">{t("accueil.premierePhrase")}</Txt></View>
        <Button session icon="plus" label={t("accueil.noter")} onPress={() => navigation.navigate("NewSession")} testID="accueil-noter" />
        <Button kind="secondary" icon="upload" label={t("accueil.historique")} onPress={() => navigation.navigate("HistoryImport")} testID="accueil-importer" />
      </View>
    );
  const bloc = (sport: string, titre: string, detail: string, boutons: ButtonProps[]) => (
    <View testID="accueil-aujourdhui" style={{ gap: 12 }}>{"absent" in r && r.absent ? <Txt testID="accueil-retour">{t("accueil.retourPrevu")}</Txt> : null}<Block><View style={{ gap: 16 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Sport icon={Sports.iconOf(sport)} family={Sports.familyOf(sport)} framed />
        <View style={{ flex: 1, minWidth: 0 }}><Txt as="section" beside={56}>{titre}</Txt>{detail ? <Txt as="secondary" beside={56}>{detail}</Txt> : null}</View>
      </View>
      {boutons.length > 1 ? <ButtonRow buttons={boutons} /> : <Button {...boutons[0]!} />}
    </View></Block></View>
  );
  if (r.etat === "reprendre") {
    const nom = Sports.label(r.sport);
    const titre = r.quoi === "brouillon" ? t("entry.waiting.draft") : t(r.statut === "ended" ? "entry.waiting.ended" : r.statut === "paused" ? "entry.waiting.paused" : "entry.waiting.running");
    const ouvrir = () => (r.quoi === "sortie" ? navigation.navigate("GpsRecord", { sport: r.sport }) : r.quoi === "direct" ? navigation.navigate("LiveSession", { sport: r.sport }) : navigation.navigate("SessionForm", { sport: r.sport }));
    const effacer = async () => {
      if (!(await ask(t("accueil.ecarterTitre"), t("accueil.ecarterPhrase", { sport: minuscule(nom) }), { confirmLabel: t("accueil.ecarter") }))) return;
      await discardDraft(owner, { resetTimer: true });
      message({ text: t("accueil.ecartee") });
    };
    return bloc(r.sport, titre, nom, [
      { session: true, label: t("accueil.reprendre"), onPress: ouvrir, testID: "accueil-reprendre" },
      ...(r.quoi === "brouillon" ? [{ kind: "secondary" as const, label: t("accueil.ecarter"), onPress: () => void effacer(), testID: "accueil-effacer" }] : []),
    ]);
  }
  if (r.etat === "refaire") {
    const dit = Format.relativeDay(Training.at(r.log)), jour = /^\d/.test(dit) ? t("accueil.le", { jour: dit }) : dit;
    return bloc(r.log.sport, Sports.label(r.log.sport), t("accueil.comme", { jour, mesures: resume(r.log) }), [
      { session: true, label: t("accueil.refaire"), onPress: () => navigation.navigate("SessionForm", { sport: r.log.sport, duplicateOf: r.log.id }), testID: "accueil-refaire" },
      // Peu de temps : le même sport, dix minutes pour but.
      { kind: "secondary", label: t("accueil.courtBouton", { duree: Format.duration(COURT) }), accessibilityLabel: t("accueil.courtNom", { sport: minuscule(Sports.label(r.log.sport)) }), onPress: () => demarrer({ sport: r.log.sport, minutes: COURT }), testID: "accueil-court" },
    ]);
  }
  // Prévue, par la personne ou par son coach, ou une reprise courte : la même séance se démarre ou se note.
  const p = r.etat === "retour" ? { sport: r.sport, minutes: r.minutes, km: null, note: "" } : r.etat === "coach" ? { sport: r.seance.sport, minutes: null, km: null, note: r.seance.titre } : r.prevue, nom = Sports.label(p.sport);
  const avec = (dit: string) => [dit, mesureDite(p)].filter(Boolean).join(", ");
  const boutons: ButtonProps[] = [
    { session: true, icon: "play", label: t("accueil.demarrer"), onPress: () => demarrer(p), testID: "accueil-demarrer" },
    { kind: "secondary", label: t("accueil.dejaFait"), onPress: () => dejaFait(p), testID: "accueil-deja" },
  ];
  const prevue = r.etat === "coach" && r.seance.coach ? t("accueil.prevuePar", { nom: r.seance.coach }) : t("accueil.prevue");
  return r.etat === "retour" ? bloc(p.sport, t("accueil.retour"), avec(nom), boutons)
    : bloc(p.sport, avec(p.note || nom), p.note ? `${prevue}, ${minuscule(nom)}` : prevue, boutons);
}
