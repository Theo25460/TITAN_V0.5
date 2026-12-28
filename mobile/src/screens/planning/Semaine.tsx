/* La semaine en sept lignes (PLA-01, PLA-03) : la date à gauche, à droite ce qui est fait, prévu ou libre. Le mois en tableau : un jour
   montre ses sports et ouvre sa semaine. Rien n'est calculé ici : core/planning.ts lit la semaine et le mois. */
import type { ReactNode } from "react";
import { useWindowDimensions, View } from "react-native";
import { Icon } from "../../components/Icon";
import { Tap } from "../../components/Pressable";
import { Sports, WeekPlan } from "../../core";
import type { JourLu, MoisLu, Prevue, SemaineLue } from "../../core/planning";
import type { TrainingLog } from "../../core/types";
import type { CoachPlaces, FromCoach } from "../../data/coachMemory";
import { formatDate, getLocale, t } from "../../i18n";
import { mesureSeance } from "../../lib/ligneSeance";
import { dateDe, detailPrevue, jourLong, majuscule, mesureDite, nomPrevue } from "../../lib/prevoir";
import { useSpace } from "../../theme/space";
import { feuille } from "../../theme/mode";
import { teinte } from "../../theme/teintes";
import { colors, layout, radius } from "../../theme/tokens";
import { Button, TARGET } from "../../ui/Button";
import { fits, LARGE, Txt } from "../../ui/Txt";
import { Face } from "../community/parts";
import { nomSeance } from "../../lib/structure";

/* ---------- Les noms ---------- */
const quantieme = (d: Date) => (getLocale() === "fr" && d.getDate() === 1 ? "1er" : formatDate(d, { day: "numeric" }));
/** `vu` : « 21–27 décembre », « 28 décembre – 3 janvier ». `dit` : « du 21 au 27 décembre », « 21 to 27 December ». */
export function nomSemaine(lundi: string): { vu: string; dit: string } {
  const du = dateDe(lundi), au = dateDe(WeekPlan.addDays(lundi, 6)), mois = (d: Date) => formatDate(d, { month: "long" }), meme = du.getMonth() === au.getMonth();
  const debut = `${quantieme(du)}${meme ? "" : ` ${mois(du)}`}`, fin = `${quantieme(au)} ${mois(au)}`;
  return { vu: `${debut}${meme ? "–" : " – "}${fin}`, dit: t("planning.semaine", { du: debut, au: fin }) };
}
/** « Décembre » ; l'année seulement quand ce n'est pas celle d'aujourd'hui. */
export const nomMois = (cle: string, today: string) => majuscule(formatDate(dateDe(`${cle}-01`), { month: "long", ...(cle.slice(0, 4) === today.slice(0, 4) ? {} : { year: "numeric" }) }));
/** On voit « 2 sur 4 », sous la semaine ; on entend « 2 sur 4 faites ». Jamais un zéro : une semaine sans séance dit ce qui est prévu. */
export function compte(s: SemaineLue): { vu: string; dit: string } {
  const de = s.prevues + s.enPlus;
  if (s.faites && de > s.faites) return { vu: t("planning.sur", { n: s.faites, de }), dit: t("planning.faitesSur", { n: s.faites, de }) };
  const phrase = s.faites ? t("planning.faites", { count: s.faites }) : s.prevues ? t("planning.prevues", { count: s.prevues }) : "";
  return { vu: phrase, dit: phrase };
}
export const compteMois = (m: MoisLu) => [m.faites ? t("planning.faites", { count: m.faites }) : "", m.prevues ? t("planning.prevues", { count: m.prevues }) : ""].filter(Boolean).join(", ");
/** Une séance faite montre une seule mesure, la première de son sport, et sa durée quand elle n'en a pas d'autre. Tout le reste est sur sa fiche. */
const mesureDe = (log: TrainingLog) => mesureSeance(log).valeur;

/* ---------- Les sept jours ---------- */
export type Gestes = { ouvrirSeance: (id: string) => void; ouvrirPrevue: (p: Prevue) => void; demarrer: (p: Prevue) => void; prevoir: (jour: string) => void; ouvrirCoach: (s: FromCoach, p?: Prevue) => void };
/** Le portrait du coach qui a proposé une séance (L8) ; son nom se lit dans la phrase de la ligne. En grandes lettres il prend la place du
    chevron : le titre garde la sienne. */
const Coach = ({ nom }: { nom?: string }) => (nom ? <Face name={nom} size={28} /> : null);
const duCoach = (nom?: string) => (nom ? t("coach.planning.duCoach", { nom }) : "");

/** Le signe d'un sport : sur la teinte de sa famille quand c'est fait, dans un cadre quand c'est prévu, au trait de l'espace quand c'est aujourd'hui. */
function Marque({ sport, etat }: { sport: string; etat: "faite" | Prevue["etat"] }) {
  const space = useSpace();
  const couleur = etat === "manquee" ? colors.tx2 : colors.tx;
  return <View style={[styles.marque, etat === "faite" ? { backgroundColor: teinte(Sports.familyOf(sport)) ?? colors.bg2 } : etat === "manquee" ? null : etat === "aujourdhui" ? { borderWidth: 2, borderColor: space.accent } : styles.prevue]}><Icon name={Sports.iconOf(sport)} size={24} color={couleur} /></View>;
}
/** Ce qui se passe un jour : un signe, un nom, un détail, et un petit signe à droite. */
function Evenement({ sport, etat, titre, detail, dit, fin, serre = false, onPress, testID }: { sport: string; etat: "faite" | Prevue["etat"]; titre: string; detail: string; dit: string; fin?: ReactNode; serre?: boolean; onPress: () => void; testID: string }) {
  const gris = etat === "manquee" ? colors.tx2 : undefined;
  // Ce qui partage la ligne : l'icône, la coche ou la flèche, « Démarrer », et la date tant qu'elle reste à gauche.
  const beside = 40 + 14 + (serre ? 126 : fin ? 36 : 0) + (useWindowDimensions().fontScale > LARGE ? 0 : DATE);
  return (
    <Tap onPress={onPress} accessibilityLabel={dit} style={[styles.evenement, serre && { flex: 1 }]} testID={testID}>
      <Marque sport={sport} etat={etat} />
      <View style={styles.mots}><Txt as="row" beside={beside} color={gris}>{titre}</Txt>{detail ? <Txt as="secondary" beside={beside}>{detail}</Txt> : null}</View>
      {fin}
    </Tap>
  );
}

function Jour({ j, premier, vide, gestes, coachs }: { j: JourLu; premier: boolean; vide: boolean; gestes: Gestes; coachs?: CoachPlaces }) {
  const space = useSpace(), { fontScale, width } = useWindowDimensions();
  const d = dateDe(j.jour), long = jourLong(j.jour), dessous = fontScale > LARGE, chevron = <Icon name="chevron" size={20} color={colors.tx2} />;
  const dit = (...mots: string[]) => [long, ...mots].filter(Boolean).join(", ");
  const demarrer = t("planning.demarrer");
  const prevue = (p: Prevue) => {
    // L'icône montre le sport d'une séance qui a un nom ; TalkBack et VoiceOver l'entendent en toutes lettres.
    const titre = nomPrevue(p), auj = p.etat === "aujourdhui", coach = coachs?.on.get(p.id), sienne = coachs?.sessions.get(p.id);
    // Sur un petit téléphone, « Démarrer » passe sous la séance au lieu d'en couper le nom.
    const place = Math.min(width, 720) - 2 * layout.margin - DATE - (40 + 14) - 36 - 90 - (coach ? 28 + 14 : 0), serre = auj && !dessous && fits("row", titre, place) >= 1;
    const ligne = <Evenement key={p.id} sport={p.sport} etat={p.etat} titre={titre} detail={mesureDite(p)} dit={dit(titre, detailPrevue(p), t(p.etat === "manquee" ? "planning.manquee" : "planning.prevue"), duCoach(coach))} fin={p.etat === "manquee" ? null : <><Coach nom={coach} />{auj || (coach && dessous) ? null : chevron}</>} serre={serre} onPress={() => (sienne ? gestes.ouvrirCoach(sienne, p) : gestes.ouvrirPrevue(p))} testID={`prevue-${p.id}`} />;
    if (!auj) return ligne;
    return (
      <View key={p.id} style={serre ? styles.aujourdhui : { paddingBottom: 12 }}>
        {ligne}
        <Button session label={demarrer} accessibilityLabel={t("planning.demarrerQuoi", { quoi: titre })} onPress={() => gestes.demarrer(p)} style={[styles.demarrer, !serre && { alignSelf: "flex-end" }]} testID={`demarrer-${p.id}`} />
      </View>
    );
  };
  // Une séance du coach sans ligne à elle ouvre aussi sa fiche.
  const seules = coachs?.alone.get(j.jour) ?? [];
  // Un jour à venir où la personne a déjà ce sport, sans avoir encore choisi : une ligne porte les deux noms (js/app/planning.js, ensemble).
  const siennes = seules.length === 1 && !j.aujourdhui && seules[0]!.state === "accepted" ? j.prevues.filter((p) => p.sport === seules[0]!.sport && !coachs?.on.has(p.id)) : [];
  const avec = siennes.length === 1 ? siennes[0] : undefined;
  const seule = (s: FromCoach) => {
    // « À accepter » demande un geste : il se voit. « Acceptée » n'en demande aucun : le portrait suffit à l'œil, TalkBack et VoiceOver l'entendent.
    const etat = t(s.state === "proposed" ? "coach.planning.aAccepter" : "coach.planning.acceptee"), et = avec ? t("coach.planning.avec", { quoi: [nomPrevue(avec), mesureDite(avec)].filter(Boolean).join(", ") }) : "";
    return <Evenement key={s.id} sport={s.sport} etat="avenir" titre={s.title} detail={s.state === "proposed" ? etat : et} dit={dit(s.title, et, etat, duCoach(s.coach))} fin={<><Coach nom={s.coach} />{dessous ? null : chevron}</>} onPress={() => gestes.ouvrirCoach(s)} testID={`coach-${s.id}`} />;
  };
  const rien = !j.faites.length && !j.prevues.length && !seules.length;
  // Un jour passé où rien n'était prévu ne porte aucun geste : une ligne fine, sa date ; « Repos » est dit au lecteur d'écran.
  const fine = rien && j.passe && !vide && !dessous;
  return (
    <View style={[styles.jour, !premier && styles.trait, dessous && styles.dessous]} testID={`planning-jour-${j.jour}`}>
      <View accessible accessibilityLabel={fine ? dit(t("planning.repos")) : long} accessibilityRole="header" style={[styles.date, { width: dessous ? undefined : DATE }, vide && styles.dateVide, fine && styles.dateFine, dessous && { paddingTop: 8, minHeight: 0 }]}>
        <View style={dessous || vide || fine ? styles.dateLigne : { gap: 1 }}>
          <Txt as="secondary" maxFontSizeMultiplier={dessous ? undefined : LARGE}>{majuscule(formatDate(d, { weekday: "short" })).replace(".", "")}</Txt>
          <Txt as="row" color={j.aujourdhui ? space.accent : undefined} maxFontSizeMultiplier={dessous ? undefined : LARGE}>{formatDate(d, { day: "numeric" }).replace(/\D/g, "")}</Txt>
        </View>
      </View>
      <View style={dessous ? undefined : { flex: 1 }}>
        {j.faites.map(({ log }) => <Evenement key={log.id} sport={log.sport} etat="faite" titre={nomSeance(log)} detail={mesureDe(log)} dit={dit(nomSeance(log), mesureDe(log), t("planning.faite"))} fin={<Icon name="check" size={22} color={space.accent} strokeWidth={2} />} onPress={() => gestes.ouvrirSeance(log.id)} testID={`faite-${log.id}`} />)}
        {j.prevues.filter((p) => p !== avec).map(prevue)}
        {seules.map(seule)}
        {!rien || fine ? null : j.passe ? <View style={[styles.repos, vide && styles.reposVide]}><Txt as="secondary">{t("planning.repos")}</Txt></View> : (
          <Tap onPress={() => gestes.prevoir(j.jour)} accessibilityLabel={t("planning.prevoirLe", { jour: long })} style={[styles.repos, vide && styles.reposVide]} testID={`repos-${j.jour}`}>
            <Txt as="secondary" style={{ flex: 1 }}>{t("planning.repos")}</Txt><Icon name="plus" size={22} color={colors.tx2} />
          </Tap>
        )}
      </View>
    </View>
  );
}
/** `vide` : rien de prévu, rien de fait ; les lignes se resserrent pour laisser les programmes prêts sur le même écran (PLA-04). */
export const SeptJours = ({ s, vide = false, gestes, coachs }: { s: SemaineLue; vide?: boolean; gestes: Gestes; coachs?: CoachPlaces }) => <View>{s.jours.map((j, i) => <Jour key={j.jour} j={j} premier={i === 0} vide={vide} gestes={gestes} coachs={coachs} />)}</View>;

/* ---------- Le mois ---------- */
const PLACES = 2;
export function Mois({ m, onSemaine, coachs }: { m: MoisLu; onSemaine: (jour: string) => void; coachs?: CoachPlaces }) {
  const space = useSpace();
  return (
    <View style={styles.mois} testID="planning-mois">
      <View style={styles.rang} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {m.semaines[0]!.map((j) => <Txt key={j.jour} as="legend" center style={styles.nom}>{majuscule(formatDate(dateDe(j.jour), { weekday: "narrow" }))}</Txt>)}
      </View>
      {m.semaines.map((s) => (
        <View key={s[0]!.jour} style={[styles.rang, styles.trait]}>
          {s.map((j) => {
            const tout = [...j.faites.map(({ log }) => ({ sport: log.sport, faite: true })), ...j.prevues.filter((p) => p.etat !== "manquee").map((p) => ({ sport: p.sport, faite: false })), ...(coachs?.alone.get(j.jour) ?? []).map((x) => ({ sport: x.sport, faite: false }))];
            return (
              <Tap key={j.jour} onPress={() => onSemaine(j.jour)} style={styles.case} testID={`mois-${j.jour}`}
                accessibilityLabel={[jourLong(j.jour), ...tout.map((x) => `${Sports.label(x.sport)} ${t(x.faite ? "planning.faite" : "planning.prevue")}`)].join(", ")}>
                <View style={[styles.num, j.aujourdhui && { backgroundColor: space.accent }]}><Txt as="legend" color={j.aujourdhui ? space.ink : j.dehors ? colors.tx2 : colors.tx} maxFontSizeMultiplier={1.3}>{dateDe(j.jour).getDate()}</Txt></View>
                <View style={styles.signes}>
                  {tout.slice(0, PLACES).map((x, k) => <View key={k} style={[styles.carre, x.faite ? { backgroundColor: teinte(Sports.familyOf(x.sport)) ?? colors.bg3 } : { borderWidth: 1, borderColor: colors.line4 }]}><Icon name={Sports.iconOf(x.sport)} size={16} color={j.dehors ? colors.tx2 : colors.tx} /></View>)}
                </View>
              </Tap>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const DATE = 44;
const styles = feuille(() => ({
  jour: { flexDirection: "row", alignItems: "flex-start" },
  dessous: { flexDirection: "column", alignItems: "stretch" },
  trait: { borderTopWidth: 1, borderTopColor: colors.line2 },
  date: { minHeight: layout.row, justifyContent: "center" },
  dateVide: { minHeight: 50, width: 64 },
  dateFine: { minHeight: 28, width: undefined },
  dateLigne: { flexDirection: "row", alignItems: "baseline", gap: 6 },
  evenement: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: layout.row, paddingVertical: 8 },
  mots: { flex: 1, gap: 2 },
  marque: { width: 40, height: 40, borderRadius: radius.r2, alignItems: "center", justifyContent: "center" },
  prevue: { borderWidth: 1, borderColor: colors.line4 },
  aujourdhui: { flexDirection: "row", alignItems: "center", gap: 12 },
  demarrer: { minHeight: TARGET, paddingHorizontal: 16 },
  repos: { flexDirection: "row", alignItems: "center", minHeight: 52, paddingRight: 0 },
  reposVide: { minHeight: 50 },
  // Le tableau déborde de la marge : sept cases de 48 points tiennent sur le plus petit téléphone.
  mois: { marginHorizontal: -8 },
  rang: { flexDirection: "row" },
  nom: { width: `${100 / 7}%`, paddingBottom: 8 },
  case: { width: `${100 / 7}%`, minHeight: 68, alignItems: "center", gap: 4, paddingVertical: 6 },
  num: { minWidth: 26, height: 26, borderRadius: 26 / 2, alignItems: "center", justifyContent: "center" },
  signes: { flexDirection: "row", gap: 2 },
  carre: { width: 22, height: 22, borderRadius: radius.r1, alignItems: "center", justifyContent: "center" },
}));
