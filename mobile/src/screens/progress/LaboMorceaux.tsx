/* N7 : les morceaux d'une réponse du laboratoire : la question et son dessin, le chiffre, sur combien de séances il repose, ce qui manque et ce
   qui peut le fausser. Les phrases viennent du module commun (lib/laboratoirePhrases.ts), les mêmes que sur le site. */
import { useMemo, useState, type ReactNode } from "react";
import { View } from "react-native";
import { Sports } from "../../core";
import { Laboratoire, type Choix, type Cycle, type Dit, type Resultat } from "../../core/laboratoire";
import type { Lecture } from "../../data/lectureLabo";
import { t } from "../../i18n";
import { Mots, T } from "../../lib/laboratoirePhrases";
import { direRepere } from "../../lib/progresPhrases";
import { useOnline } from "../../lib/network";
import { feuille } from "../../theme/mode";
import { colors, layout, radius } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { Heading } from "../../ui/Charts";
import { DessinLabo } from "../../ui/ChartsLabo";
import { Chip } from "../../ui/Controls";
import { ListRow, Progress, Sport } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";

/** Ces trois analyses suivent une mesure dans le temps : le début d'un programme s'y pose. */
const AVEC_PROGRAMMES = ["coeur", "force", "nage"];
const joindre = (...phrases: (string | undefined)[]) => phrases.filter(Boolean).join(" ");

/** La question, son dessin, et ce qui les ouvre. Sans dessin, la question reste. */
export function FigureLabo({ r, cycles, titre, action }: { r: Resultat; cycles: Cycle[]; /** le nom d'une composition */ titre?: string; action?: ReactNode }) {
  const d = Mots.dire(r), m = Mots.modele(r, { cycles: AVEC_PROGRAMMES.includes(r.id) ? cycles : [] }), tete = { sentence: d.question || titre || "", detail: d.detail || undefined, action };
  return m ? <DessinLabo m={m} {...tete} /> : <Heading {...tete} />;
}

/** Une analyse fermée montre à quoi elle ressemble, sur des séances inventées : rien du compte n'est lu. L'exemple se dit deux fois comme tel,
    ne se touche pas, et un lecteur d'écran l'entend d'un bloc, sans ses valeurs. */
export function ExempleLabo({ id, sport }: { id: Resultat["id"]; sport: string | null }) {
  const m = useMemo(() => Mots.modele(Laboratoire.exemple(id, { sport })), [id, sport]), titre = T("exemple.titre"), note = T("exemple.note");
  return m ? (
    <View accessible accessibilityRole="image" accessibilityLabel={`${titre}. ${note}`} pointerEvents="none" style={styles.exemple} testID="labo-exemple">
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><DessinLabo m={m} sentence={titre} detail={note} /></View>
    </View>
  ) : null;
}

export type Gestes = { accord: () => void; noter: () => void; planning: () => void };
/** La réponse : un chiffre, une phrase, sa base, ce qui manque et ce qui peut la fausser. */
export function ReponseLabo({ r, lecture, gestes }: { r: Resultat; /** où en est la lecture des traces, quand cette analyse en attend */ lecture?: Lecture | null; gestes: Gestes }) {
  const d = Mots.dire(r), vide = r.etat === "rien" || r.etat === "refus", lit = d.manque?.action !== "accord" && lecture?.etat ? lecture : null;
  const reste = vide ? "" : joindre(d.manque?.phrase, d.detailManque), suite = joindre(...d.suite, d.base), prudence = joindre(...d.prudence);
  return (
    <View style={styles.reponse} testID={`labo-reponse-${r.etat}`}>
      {d.chiffre ? <Txt as="figureMid" tone="space" testID="labo-chiffre">{d.chiffre}</Txt> : null}
      {d.phrase ? <Txt as={vide ? undefined : "row"}>{d.phrase}</Txt> : null}
      {suite ? <Txt as="secondary" testID="labo-base">{suite}</Txt> : null}
      {reste ? <Txt as="secondary">{reste}</Txt> : null}
      {lit ? <EtatLecture l={lit} /> : <Manque d={d} gestes={gestes} />}
      <Contre c={d.comparaison} />
      {prudence ? <Txt as="legend" testID="labo-prudence">{prudence}</Txt> : null}
    </View>
  );
}
function Manque({ d, gestes }: { d: Dit; gestes: Gestes }) {
  const action = d.manque?.action;
  if (action !== "accord" && action !== "noter" && action !== "planning") return null;
  return <Button kind="secondary" label={T(`action.${action}`)} onPress={gestes[action]} testID={`labo-${action}`} />;
}
/** Où en est la lecture des traces, et le bouton qui va avec. */
export function EtatLecture({ l }: { l: Lecture }) {
  const online = useOnline();
  if (l.etat === "lit") {
    const nom = T("lecture.encours", { n: l.n, total: l.total });
    return (
      <View style={styles.lecture} testID="labo-lecture">
        <Txt as="secondary">{nom}</Txt>
        <Progress value={l.n} max={l.total} label={nom} tone="space" />
        <Button kind="secondary" label={T("action.arreter")} onPress={l.arreter} testID="labo-arreter" />
      </View>
    );
  }
  if (l.etat === "prepare") return <Txt as="secondary" accessibilityLiveRegion="polite">{T("chargement")}</Txt>;
  if (l.etat === "rate") return (
    <View style={styles.lecture} accessibilityLiveRegion="polite" testID="labo-lecture-ratee">
      <Txt as="secondary">{T(online ? "lecture.rate" : "lecture.horsLigne")}</Txt>
      <Button kind="secondary" label={T("reessayer")} onPress={l.relire} testID="labo-relire" />
    </View>
  );
  return l.etat === "liste" ? <Button kind="secondary" label={T("action.lire", { n: l.total })} onPress={l.lire} testID="labo-lire" /> : null;
}
/** Deux périodes, en deux lignes et une phrase. */
function Contre({ c }: { c: Dit["comparaison"] }) {
  if (!c) return null;
  return (
    <View style={styles.contre} testID="labo-contre">
      <Txt as="row">{T("comparaison.titre")}</Txt>
      {c.lignes.length ? <View>{c.lignes.map(([nom, valeur], k) => <ListRow key={nom} dense title={nom} note={valeur} last={k === c.lignes.length - 1} />)}</View> : null}
      {c.phrase ? <Txt as="secondary">{c.phrase}</Txt> : null}
    </View>
  );
}

/** Une analyse complémentaire : sa question, son dessin, sa réponse en une ligne. */
export function AutreReponse({ r, cycles, lecture, action }: { r: Resultat; cycles: Cycle[]; lecture: Lecture | null; action: ReactNode }) {
  const d = Mots.dire(r);
  return (
    <View style={styles.autre} testID={`labo-autre-${r.id}`}>
      <FigureLabo r={r} cycles={cycles} action={action} />
      <View accessible style={styles.ligne}>
        {d.chiffre ? <Txt as="row">{d.chiffre}</Txt> : null}
        {d.phrase ? <Txt as="secondary">{d.phrase}</Txt> : null}
      </View>
      {lecture?.etat ? <EtatLecture l={lecture} /> : null}
    </View>
  );
}

/** Ce qu'une analyse ou une composition laisse choisir : une étiquette ou une rangée, et la feuille de ses choix. */
export function ChoixLabo({ c, rangee = false, last = false, onChange }: { c: Choix; rangee?: boolean; last?: boolean; onChange: (id: string, valeur: string) => void }) {
  const [ouvert, setOuvert] = useState(false), id = `labo-choix-${c.id}`, ouvrir = () => setOuvert(true);
  return (
    <>
      {rangee ? <ListRow title={c.nom ?? c.titre} note={c.libelle} onPress={ouvrir} last={last} testID={id} /> : <Chip label={c.libelle} selected={c.rempli === true} opens onPress={ouvrir} testID={id} />}
      <LocalSheet visible={ouvert} onClose={() => setOuvert(false)} title={c.titre} tall={c.options.length > 7}>
        {ouvert ? c.options.map((o, k) => (
          <ListRow key={o.id} visual={o.sport ? <Sport icon={Sports.iconOf(o.sport)} family={Sports.familyOf(o.sport)} /> : undefined} title={o.libelle} detail={o.note} selected={o.id === c.actif}
            onPress={() => { setOuvert(false); onChange(c.id, o.id); }} last={k === c.options.length - 1} testID={`${id}-${o.id || "tout"}`} />
        )) : null}
      </LocalSheet>
    </>
  );
}

/** Ce qui a été laissé de côté, et pourquoi : jamais en silence. */
export function Ecartees({ d }: { d: Dit }) {
  if (!d.ecartees.length) return null;
  return (
    <View testID="labo-ecartees">
      <Txt as="row" style={styles.ecartees}>{d.titreEcartees}</Txt>
      {d.ecartees.map((e, k) => <ListRow key={e.nom} dense title={e.nom} note={String(e.n)} last={k === d.ecartees.length - 1} />)}
    </View>
  );
}

/** F6 : le repère de progrès propre à chaque sport (js/core/repere.js), dans les mots de Progrès. Il dit aussi pourquoi un sport ne se compare pas. */
export function RepereLabo({ sport, logs }: { sport: string | null; logs: Parameters<typeof Laboratoire.repere>[1] }) {
  const x = sport ? direRepere(Laboratoire.repere(sport, logs), sport) : null;
  return x ? <View style={styles.repere} testID="labo-repere"><Txt as="section">{t("laboratoire.repere.titre")}</Txt><Txt as="row">{x.titre}</Txt>{x.detail ? <Txt as="secondary">{x.detail}</Txt> : null}</View> : null;
}

const styles = feuille(() => ({
  reponse: { gap: 8 },
  exemple: { marginVertical: 8, padding: 12, borderWidth: 1, borderStyle: "dashed", borderColor: colors.line4, borderRadius: radius.r2 },
  lecture: { gap: 8 },
  contre: { gap: 4, marginTop: 8 },
  autre: { gap: 8, marginTop: layout.section },
  ligne: { gap: 2 },
  ecartees: { paddingTop: 8 },
  repere: { gap: 8, marginTop: layout.section },
}));
