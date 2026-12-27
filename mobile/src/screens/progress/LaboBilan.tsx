/* N7 : le bilan. Quelle période, quelle question, quel mot ; puis un PDF, écrit sur le téléphone et confié à la feuille de partage. Rien n'est
   envoyé. Son contenu est celui du site (core/web/laboratoire-bilan.js) ; le bilan suivant s'ouvre sur la même question. */
import { useMemo, useState } from "react";
import { View } from "react-native";
import type { Bilan, Periode } from "../../core/laboratoire";
import { creerBilan, Laboratoire } from "../../core/laboratoire";
import { changerLabo, contexteLabo, type Labo, type SourceLabo } from "../../data/laboratoire";
import { getLocale } from "../../i18n";
import { shareFile } from "../../lib/exportFile";
import { hote, Mots, T } from "../../lib/laboratoirePhrases";
import { Button } from "../../ui/Button";
import { TextField } from "../../ui/Controls";
import { keepTogether } from "../../ui/keepTogether";
import { ListRow } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";

type Props = { source: SourceLabo; labo: Labo; sport: string | null; /** les analyses à l'écran */ ids: string[]; visible: boolean; onClose: () => void };
export function BilanLabo({ visible, onClose, ...suite }: Props) {
  // La feuille repart de la même question à chaque ouverture ; elle change de titre quand la question se choisit.
  const [choix, setChoix] = useState(false), fermer = () => { setChoix(false); onClose(); };
  return (
    <LocalSheet visible={visible} onClose={fermer} tall title={T(choix ? "bilan.choisirQuestion" : "bilan.titre")}>
      {visible ? <Contenu {...suite} choix={choix} onChoix={setChoix} onClose={fermer} /> : null}
    </LocalSheet>
  );
}
function Contenu({ source, labo, sport, ids, choix, onChoix, onClose }: Omit<Props, "visible"> & { choix: boolean; onChoix: (v: boolean) => void }) {
  const b: Bilan = useMemo(() => creerBilan({
    h: hote, M: Mots, langue: getLocale(), insecables: keepTogether,
    c: { logs: () => source.logs, disposition: () => labo.d, plus: () => true, cycles: () => source.cycles, contexte: (d) => contexteLabo(source, d) },
  }), [source, labo]);
  const liste = useMemo(() => b.periodes(), [b]);
  const [p, setP] = useState<Periode>(() => b.premiere(sport, liste)), [voulue, setVoulue] = useState(""), [mot, setMot] = useState(() => b.motDe(sport, p));
  const [refus, setRefus] = useState(""), [occupe, setOccupe] = useState(false);
  const question = voulue || b.questionDe(sport, p, ids);
  const choisir = (x: Periode) => { if (mot === b.motDe(sport, p)) setMot(b.motDe(sport, x)); setP(x); setRefus(""); };
  const creer = async () => {
    if (!Laboratoire.enBref(source.logs, { du: p.du, au: p.au, sport }).seances) return setRefus(T("bilan.vide"));
    setOccupe(true); setRefus("");
    try {
      const f = b.faire({ sport, periode: p, question, mot, ids });
      await shareFile(f.nom, f.octets, "application/pdf");
      // Un téléphone plein ne garde pas la question ; le PDF, lui, est fait.
      await changerLabo(source.owner, (d) => Laboratoire.disposition.noterBilan(d, { question, sport: sport || "tous", commentaire: mot, le: p.du })).catch(() => {});
      onClose();
    } catch { setRefus(T("bilan.rate")); } finally { setOccupe(false); }
  };
  if (choix) return (
    <View testID="labo-bilan-questions">
      {b.questions(sport).map((id, k, tous) => <ListRow key={id} title={b.nomDe(id)} selected={id === question} onPress={() => { setVoulue(id); onChoix(false); }} last={k === tous.length - 1} testID={`labo-question-${id}`} />)}
    </View>
  );
  return (
    <View style={{ gap: 16 }} testID="labo-bilan">
      <View accessibilityRole="radiogroup" accessibilityLabel={T("bilan.quel")}>
        {liste.map((x, k) => <ListRow key={x.id} title={x.nom} detail={b.dates(x)} selected={x.id === p.id} onPress={() => choisir(x)} last={k === liste.length - 1} testID={`labo-periode-${x.id}`} />)}
      </View>
      <ListRow title={T("bilan.question")} detail={b.nomDe(question)} onPress={() => onChoix(true)} testID="labo-bilan-question" />
      <View style={{ gap: 6 }}>
        <TextField label={T("bilan.commentaire")} value={mot} onChangeText={setMot} multiline maxLength={Laboratoire.MAX.commentaire} testID="labo-mot" />
        <Txt as="secondary">{T("bilan.commentaireAide")}</Txt>
      </View>
      {refus ? <Txt accessibilityRole="alert" testID="labo-bilan-refus">{refus}</Txt> : null}
      <Button label={T("bilan.creer")} icon="download" loading={occupe} onPress={creer} testID="labo-bilan-creer" />
    </View>
  );
}
