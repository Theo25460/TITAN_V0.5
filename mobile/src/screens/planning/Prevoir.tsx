/* La feuille « Prévoir » (PLA-02) et « Déplacée ? » (PLA-06). Mêmes règles et mêmes phrases que le site (js/app/prevoir-seance.js) : la mesure
   d'habitude est déjà choisie, un second toucher la retire, le jour et la répétition se changent sur place. core/planning.ts décide de ce qui
   s'écrit ; un programme utilise la même feuille et garde lui-même la réponse. */
import { useState } from "react";
import { View } from "react-native";
import { Format, Sports, Training, WeekPlan, type Schedule } from "../../core";
import { Prevision, type Demande, type Mesure, type Prevue } from "../../core/planning";
import type { TrainingLog } from "../../core/types";
import { formatDate, t } from "../../i18n";
import type { MessageKey } from "../../i18n/messages";
import { mesureSeance } from "../../lib/ligneSeance";
import { connu, dateDe, depart, detailPrevue, habituelle, jourLong, jourNom, majuscule, mesures, nomDansPhrase, nomPrevue, phrasePoser, verifier, type Champ, type Reponse } from "../../lib/prevoir";
import { momentsDe } from "../../lib/rappelSeance";
import { Button, ButtonRow } from "../../ui/Button";
import { Chip, FieldRow, MeasureField, TextField } from "../../ui/Controls";
import type { Message } from "../../ui/Message";
import { ListRow } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";
import { Bascule, Choisir, Erreur, RangeeJour, TuilesSports, VisuelSport, ecrit, nombre, useDemande } from "./Commun";
import type { Planning } from "./donnees";
import type { ARappeler } from "./RappelFeuille";
import { nomSeance } from "../../lib/structure";

export type SeanceChoisie = Mesure & { sport: string };
export type DemandePrevoir = {
  jour: string; /** Le sport proposé, celui d'un objectif. */ sport?: string; /** La séance du planning qu'on change. */ prevue?: Prevue | null;
  /** N2 : un modèle à prévoir. Son nom devient celui de la séance ; le jour venu, c'est lui qui s'ouvre. */ modele?: { sport: string; note: string; minutes: number | null; km: number | null };
  /** Un jour d'un programme : ni date ni répétition, l'appelant garde la réponse. `null` : le jour redevient libre. */
  jourDe?: { titre: string; seance: SeanceChoisie | null; sport: string; garder: (s: SeanceChoisie | null) => void };
};

// i18n-dynamic: "planning.erreurs."
const refusDe = (e: unknown) => t(`planning.erreurs.${/PLEINE/.test(String((e as Error)?.message)) ? "pleine" : "non"}` as MessageKey);

/** « Annuler » : la séance prévue retrouve ce qu'elle avait avant ce geste ; `apres` est le planning qui vient d'être écrit. */
const annuler = (plan: Planning, id: string, apres: Schedule): Message["action"] => ({
  label: t("common.cancel"),
  onPress: () => { void plan.ecrire({ schedule: Prevision.retablir(apres, id, plan.schedule, { today: plan.today }).schedule }, "").then((phrase) => { if (phrase) plan.message({ text: phrase }); }); },
});

/** `onPosee` : la séance posée une fois, pas « chaque semaine » ; `rappel` : ce que le message propose ensuite pour elle. */
type Suites = { onPosee?: (p: ARappeler) => void; rappel?: (p: ARappeler) => void };
export function Prevoir({ demande, plan, onClose, onPosee, rappel }: { demande: DemandePrevoir | null; plan: Planning; onClose: () => void } & Suites) {
  const d = useDemande(demande);
  return d ? <Feuille key={d.numero} visible={Boolean(demande)} d={d.quoi} plan={plan} onClose={onClose} onPosee={onPosee} rappel={rappel} /> : null;
}

function Feuille({ visible, d, plan, onClose, onPosee, rappel }: { visible: boolean; d: DemandePrevoir; plan: Planning; onClose: () => void } & Suites) {
  const { today, schedule, logs, favoris } = plan, { prevue = null, jourDe } = d;
  const manquee = Boolean(prevue && prevue.jour < today), aChanger = prevue ?? jourDe?.seance ?? null;
  const [v, setV] = useState<Reponse>(() => depart({ jour: manquee ? today : d.jour, prevue: aChanger ?? d.modele, sport: jourDe?.sport ?? d.sport, logs, favoris, chaque: Boolean(prevue) && !manquee && Prevision.chaqueSemaine(schedule, prevue!.id) }));
  const [champs, setChamps] = useState({ minutes: ecrit(v.minutes), km: ecrit(v.km) });
  const [refus, setRefus] = useState<{ champ: Champ | ""; phrase: string } | null>(null);
  const [question, setQuestion] = useState(false);
  /** « Chaque jeudi » a déjà sa séance : ce qu'on allait écrire attend la réponse. */
  const [place, setPlace] = useState<{ choix: Demande; quoi: string } | null>(null);
  // Dans une semaine de programme, ses jours sont écrits : « chaque semaine » n'y changerait rien.
  const repetable = !jourDe && !Prevision.enProgramme(schedule, v.jour);
  const liste = connu(v.sport) ? mesures(v.sport, logs) : [], enKm = connu(v.sport) && Sports.unitOf(v.sport) === "km";
  const changer = (plus: Partial<Reponse>) => { setRefus(null); setV((x) => ({ ...x, ...plus })); };
  const dHabitude = (sport: string) => ({ minutes: habituelle(mesures(sport, logs)).minutes, km: null, autre: false });
  const choisirSport = (sport: string) => {
    // Une mesure gardée ne convient peut-être plus au nouveau sport : l'habitude de ce sport la remplace, sauf si elle a été écrite.
    if (!v.autre || !(v.minutes || v.km)) return changer({ sport, ...dHabitude(sport) });
    changer({ sport, ...(Sports.unitOf(sport) === "km" ? {} : { km: null }) });
  };
  const ouvrirAutre = () => { if (v.autre) return changer(dHabitude(v.sport)); setChamps({ minutes: ecrit(v.minutes), km: ecrit(v.km) }); changer({ autre: true }); };
  const ecrire = (nom: "minutes" | "km") => (texte: string) => { setChamps((x) => ({ ...x, [nom]: texte })); changer({ [nom]: nombre(texte) }); };
  const poser = async () => {
    const faute = verifier(v, jourDe ? "" : today);
    if (faute) return setRefus(faute);
    const seance: SeanceChoisie = { sport: v.sport, minutes: v.minutes, km: v.km, note: v.note.trim() };
    if (jourDe) { onClose(); return jourDe.garder(seance); }
    const choix: Demande = { jour: v.jour, ...seance, chaque: v.chaque && repetable, remplace: prevue?.id ?? "" };
    const tenue = choix.chaque ? Prevision.occupante(schedule, choix) : null;
    if (tenue) return setPlace({ choix, quoi: nomDansPhrase({ sport: tenue.sport, ...Prevision.lireMesure(tenue) }) });
    await poserAvec(choix);
  };
  const poserAvec = async (choix: Demande) => {
    let suite: Schedule, id: string;
    try { ({ schedule: suite, id } = Prevision.prevoir(schedule, choix, { today })); }
    catch (e) { return setRefus({ champ: "", phrase: refusDe(e) }); }
    const jour = jourNom(choix.jour), posee: ARappeler | null = choix.chaque ? null : { id, jour: choix.jour, sport: choix.sport, minutes: choix.minutes ?? null, km: choix.km ?? null, note: choix.note ?? "" };
    if (posee) onPosee?.(posee);
    await envoyer(suite, !choix.chaque ? t("planning.posee", { jour: jourLong(choix.jour) }) : Prevision.programmeApres(suite, choix.jour) ? t("planning.poseeChaqueSauf", { jour }) : t("planning.poseeChaque", { jour }),
      posee && rappel && momentsDe(posee.jour).length ? { label: t("accueil.rappel.bouton"), onPress: () => rappel(posee) } : undefined);
  };
  const envoyer = async (suite: Schedule, texte: string, action?: Message["action"]) => {
    const phrase = await plan.ecrire({ schedule: suite }, texte, action);
    if (phrase) setRefus({ champ: "", phrase }); else onClose();
  };
  const retirer = (chaque: boolean) => {
    const suite = Prevision.retirer(schedule, prevue!.id, { today, chaque }).schedule;
    return envoyer(suite, t("planning.retiree"), chaque ? undefined : annuler(plan, prevue!.id, suite));
  };
  const demanderRetrait = () => {
    if (jourDe) { onClose(); return jourDe.garder(null); }
    // Celle de chaque semaine demande laquelle : cette fois, ou toutes.
    if (Prevision.chaqueSemaine(schedule, prevue!.id)) return setQuestion(true);
    return retirer(false);
  };
  const fauteDe = (champ: Champ) => (refus?.champ === champ ? refus.phrase : "");
  return (
    <LocalSheet
      visible={visible} onClose={onClose} title={jourDe?.titre ?? majuscule(jourLong(v.jour))}
      footer={
        <View style={{ gap: 4 }}>
          <Erreur>{refus && !refus.champ ? refus.phrase : ""}</Erreur>
          <Button label={aChanger || jourDe ? t("planning.enregistrer") : phrasePoser(v)} loading={plan.occupe} onPress={poser} testID="pv-poser" />
          {aChanger ? <Button kind="text" label={t("planning.retirer")} disabled={plan.occupe} onPress={demanderRetrait} testID="pv-retirer" /> : null}
        </View>
      }
    >
      <View style={{ gap: 20 }}>
        <View style={{ gap: 6 }}>
          <TuilesSports choisi={v.sport} logs={logs} favoris={favoris} onChoisir={choisirSport} />
          <Erreur testID="pv-sport-error">{fauteDe("sport")}</Erreur>
        </View>
        {liste.length ? (
          <View style={{ gap: 12 }}>
            <View accessibilityLabel={t("planning.mesure")} style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 8 }} testID="pv-mesures">
              {liste.map((m) => {
                const choisie = !v.autre && m.minutes === v.minutes && m.km === v.km;
                // Toucher la mesure déjà choisie la retire : une séance peut se prévoir sans mesure.
                return <Chip key={m.libelle} label={m.libelle} selected={choisie} onPress={() => changer(choisie ? { minutes: null, km: null } : { minutes: m.minutes, km: m.km, autre: false })} testID={m.km ? `pv-mesure-km-${m.km}` : `pv-mesure-min-${m.minutes}`} />;
              })}
              <Chip label={t("planning.autre")} selected={v.autre} onPress={ouvrirAutre} testID="pv-autre" />
            </View>
            {v.autre ? (
              <FieldRow>
                <MeasureField label={t("planning.minutes")} unit="min" keyboardType="number-pad" value={champs.minutes} onChangeText={ecrire("minutes")} maxLength={3} error={fauteDe("minutes") || undefined} testID="pv-minutes" />
                {enKm ? <MeasureField label={t("planning.distance")} unit="km" value={champs.km} onChangeText={ecrire("km")} maxLength={6} error={fauteDe("km") || undefined} testID="pv-km" /> : null}
              </FieldRow>
            ) : null}
          </View>
        ) : null}
        {jourDe ? null : (
          <View>
            <RangeeJour libelle={t("planning.jour")} jour={v.jour} min={today} erreur={fauteDe("jour")} onChange={(jour) => changer({ jour })} testID="pv-jour" />
            {repetable ? <Bascule label={t("planning.chaque")} hint={t("planning.tousLes", { jour: jourNom(v.jour) })} value={v.chaque} onChange={(chaque) => changer({ chaque })} last testID="pv-chaque" /> : null}
          </View>
        )}
        <TextField label={t("planning.nom")} placeholder={t("planning.nomExemple")} value={v.note} onChangeText={(note) => changer({ note })} maxLength={80} testID="pv-note" />
      </View>
      <Choisir visible={question} titre={t("planning.retirerTitre")} onClose={() => setQuestion(false)} testID="pv-retirer"
        options={[{ id: "une", libelle: t("planning.cetteFois") }, { id: "toutes", libelle: t("planning.chaqueFois", { jour: jourNom(prevue?.jour ?? v.jour) }) }]} onChoisir={(id) => { void retirer(id === "toutes"); }} />
      <Choisir visible={Boolean(place)} titre={place ? t("planning.dejaChaque", { jour: jourNom(place.choix.jour), quoi: place.quoi }) : ""} onClose={() => setPlace(null)} testID="pv-place"
        options={[{ id: "remplacer", libelle: t("planning.remplacerChaque", { jour: jourNom(v.jour) }) }, { id: "une", libelle: t("planning.uneSeuleFois") }]}
        onChoisir={(id) => { if (place) void poserAvec({ ...place.choix, ...(id === "remplacer" ? { remplacer: true } : { chaque: false }) }); }} />
    </LocalSheet>
  );
}

export type DemandeDeplacee = { prevue: Prevue; /** Les séances de la semaine qui ne sont reliées à rien. */ seances: TrainingLog[] };
/** Une séance prévue qui n'a pas eu lieu : deux boutons, et rien si la personne ne touche pas. */
export function Deplacee({ demande, plan, onReporter, onClose }: { demande: DemandeDeplacee | null; plan: Planning; onReporter: (p: Prevue) => void; onClose: () => void }) {
  const d = useDemande(demande);
  const [refus, setRefus] = useState("");
  if (!d) return null;
  const { prevue, seances } = d.quoi, { schedule, today } = plan;
  const fermer = () => { setRefus(""); onClose(); };
  const envoyer = async (calculer: () => Schedule, texte: string) => {
    let suite: Schedule;
    try { suite = calculer(); } catch (e) { return setRefus(refusDe(e)); }
    const phrase = await plan.ecrire({ schedule: suite }, texte, annuler(plan, prevue.id, suite));
    if (phrase) setRefus(phrase); else fermer();
  };
  return (
    <LocalSheet
      visible={Boolean(demande)} onClose={fermer} title={t("planning.deplaceeTitre")}
      footer={<View style={{ gap: 8 }}><Erreur testID="dp-erreur">{refus}</Erreur><ButtonRow buttons={[
        { label: t("planning.reporter"), onPress: () => { fermer(); onReporter(prevue); }, disabled: plan.occupe, testID: "dp-reporter" },
        { label: t("planning.ignorer"), kind: "secondary", onPress: () => envoyer(() => Prevision.retirer(schedule, prevue.id, { today }).schedule, t("planning.retiree")), loading: plan.occupe, testID: "dp-ignorer" },
      ]} /></View>}
    >
      <ListRow visual={<VisuelSport sport={prevue.sport} />} title={nomPrevue(prevue)} detail={[jourLong(prevue.jour), detailPrevue(prevue)].filter(Boolean).join(", ")} last />
      {seances.length ? (
        <View style={{ marginTop: 16 }}>
          <Txt as="row" accessibilityRole="header">{t("planning.cetait")}</Txt>
          {seances.map((l, i) => {
            const id = WeekPlan.sessionId(l), m = mesureSeance(l);
            return <ListRow key={id} visual={<VisuelSport sport={l.sport} />} title={nomSeance(l)} chevron={false} last={i === seances.length - 1} testID={`relier-${id}`}
              detail={[majuscule(formatDate(dateDe(Training.dayOf(l)), { weekday: "long", day: "numeric" })), m.valeur, m.duree].filter(Boolean).join(", ")}
              onPress={() => envoyer(() => WeekPlan.decide(schedule, prevue.id, { kind: "link", session: id }, { today }), t("planning.reliee"))} />;
          })}
        </View>
      ) : null}
    </LocalSheet>
  );
}
