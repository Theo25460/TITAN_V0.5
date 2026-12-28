/* The sheet of a place: what it is, the one thing to do first, then the rest. Closed things say what they wait for. */
import type { ReactNode } from "react";
import { View } from "react-native";
import { Tap } from "../../components/Pressable";
import { Atlas, AtlasPartie, decrire, dit, type AtlasChose, type AtlasEtatJeu, type AtlasPack } from "../../core/atlas";
import type { AtlasVue } from "../../data/atlas";
import { t } from "../../i18n";
import { feuille } from "../../theme/mode";
import { colors, layout, radius, spaces } from "../../theme/tokens";
import { Button, IconButton } from "../../ui/Button";
import { ListRow } from "../../ui/Rows";
import { Txt } from "../../ui/Txt";
import { nommer } from "./Carte";
import { cout, elan } from "./jeu";

export type Geste = AtlasChose | { k: "halte" } | { k: "voyager"; id: string; vers: string } | { k: "rejoindre"; vers: string };
type Props = { vue: AtlasVue; choisi: string; /** The camp of a day without a session. */ halte: { dabord: boolean } | null; semaine: { prochain: number } | null; objectif: (id: string) => string; /** Every way out in a list, for a screen reader. */ liste: boolean; /** Ce que les relations et la Cordée ont laissé ici (N8). */ cordee?: ReactNode; onGeste: (g: Geste) => void; onIci: () => void; onLieu: (lieu: string) => void };

/** The green button: what it does on the left, what it costs on the right. */
function Grand({ label, prix = 0, disabled = false, onPress, testID }: { label: string; prix?: number; disabled?: boolean; onPress: () => void; testID?: string }) {
  const ink = disabled ? colors.tx2 : spaces.aventure.ink;
  return (
    <Tap onPress={disabled ? undefined : onPress} disabled={disabled} accessibilityLabel={prix ? `${label}, ${elan(prix)}` : label} accessibilityState={{ disabled }} style={[styles.grand, { backgroundColor: disabled ? colors.bg4 : spaces.aventure.accent, justifyContent: prix ? "space-between" : "center" }]} testID={testID}>
      <Txt as="button" color={ink} beside={prix ? 90 : 0} style={{ flexShrink: 1 }}>{label}</Txt>
      {prix ? <Txt as="button" color={ink}>{elan(prix)}</Txt> : null}
    </Tap>
  );
}
const nomDeLaChose = (x: AtlasChose, objectif: Props["objectif"]) => {
  switch (x.k) {
    case "scene": return x.qui ? dit(`parler.${x.qui}`) : dit("feuilleBas.regarder");
    case "epreuve": return dit("feuilleBas.tenter");
    case "balise": return dit("feuilleBas.allumer");
    case "ouvrage": return x.refaire ? dit("feuilleBas.refaire") : dit(`ouvrage.${x.id}`);
    case "libre": return dit("feuilleBas.libre");
    case "raccourci": return dit("feuilleBas.raccourci");
    case "serment": return x.id ? dit("serment.enCours", { nom: objectif(x.id) }) : dit("serment.graver");
  }
};

export function Feuille(props: Props) { return props.choisi ? <Ailleurs {...props} /> : <Ici {...props} />; }

function Ici({ vue: { pack, etat }, halte, semaine, objectif, liste, cordee, onGeste, onLieu }: Props) {
  const lieu = Atlas.ici(pack, etat).lieu, choses = AtlasPartie.choses(pack, etat), first = choses[0];
  const suite = first && first.ok && ["scene", "epreuve", "ouvrage", "balise"].includes(first.k) && !first.refaire ? first : null, autres = choses.filter((x) => x !== suite);
  const neufs = Atlas.sorties(pack, etat).filter((s) => s.ok && !s.ouvert), moins = Math.min(...neufs.map((s) => s.cout));
  const rows = [
    ...(halte && !halte.dabord ? [{ key: "halte", title: dit("halte.ouvrir"), onPress: () => onGeste({ k: "halte" }) }] : []),
    ...autres.map((x) => ({
      key: `${x.k}-${x.id ?? ""}`, title: nomDeLaChose(x, objectif), ...cout(x.cout),
      detail: !x.ok ? AtlasPartie.pourquoi(pack, etat, x.raison, dit) : x.riche ? undefined : dit("ferme.elan", { count: x.cout - etat.elan }), onPress: x.ok && x.riche ? () => onGeste(x) : undefined,
    })),
  ];
  return (
    <View style={styles.pile} testID="feuille-ici">
      <Txt as="section">{dit(`lieu.${lieu}`)}</Txt>
      <Txt style={styles.dessous}>{decrire(pack, etat, lieu)}</Txt>
      {halte?.dabord ? <><Txt as="secondary">{dit("halte.charge")}</Txt><Grand label={dit("halte.ouvrir")} onPress={() => onGeste({ k: "halte" })} testID="geste-halte" /></> : null}
      {suite ? <Grand label={nomDeLaChose(suite, objectif)} prix={suite.cout} disabled={!suite.riche} onPress={() => onGeste(suite)} testID={`geste-${suite.k}`} /> : null}
      {suite && !suite.riche ? <Manque n={suite.cout - etat.elan} prochain={semaine?.prochain ?? 0} /> : null}
      {suite || halte?.dabord ? null : !neufs.length ? <Txt as="secondary">{dit("feuilleBas.rien")}</Txt> : moins > etat.elan ? <Manque n={moins - etat.elan} prochain={semaine?.prochain ?? 0} /> : <Txt as="secondary">{dit("feuilleBas.sorties")}</Txt>}
      {rows.length ? <View>{rows.map(({ key, ...row }, i) => <ListRow key={key} {...row} dense last={i === rows.length - 1} testID={`ligne-${key}`} />)}</View> : null}
      {cordee}
      {liste ? <View testID="feuille-sorties">{AtlasPartie.points(pack, etat).filter((q) => !q.ici && q.etat !== "loin" && (q.chemin || q.relais)).map((q, i, all) => { const { mots } = nommer(pack, q); return <ListRow key={q.lieu} title={mots} dense last={i === all.length - 1} onPress={() => onLieu(q.lieu)} testID={`sortie-${q.lieu}`} />; })}</View> : null}
    </View>
  );
}
function Ailleurs({ vue: { pack, etat }, choisi, semaine, cordee, onGeste, onIci }: Props) {
  const s = Atlas.sorties(pack, etat).find((x) => x.vers === choisi), vu = Atlas.vrai(pack, etat, `vu.${choisi}`), relais = Atlas.relais(pack, etat).includes(choisi);
  const ferme = s && !s.ok ? AtlasPartie.pourquoi(pack, etat, s.raisons[0], dit) : "", prix = s && !s.ouvert ? s.cout : 0;
  return (
    <View style={styles.pile} testID="feuille-ailleurs">
      <View style={styles.tete}><Txt as="section" beside={56} style={{ flex: 1 }}>{vu ? dit(`lieu.${choisi}`) : dit(`type.${pack.lieux[choisi]!.type}`)}</Txt><IconButton icon="close" label={dit("feuilleBas.fermer")} onPress={onIci} testID="feuille-fermer" /></View>
      <Txt style={styles.dessous}>{vu ? decrire(pack, etat, choisi) : ferme || dit("carte.inconnu")}</Txt>
      {vu && ferme ? <Txt as="secondary">{ferme}</Txt> : null}
      {s?.ok ? <Grand label={dit(s.ouvert ? "feuilleBas.aller" : "feuilleBas.ouvrir")} prix={prix} disabled={prix > etat.elan} onPress={() => onGeste({ k: "voyager", id: s.id, vers: s.vers })} testID="geste-voyager" />
        : relais ? <Grand label={dit("feuilleBas.rejoindre")} onPress={() => onGeste({ k: "rejoindre", vers: choisi })} testID="geste-rejoindre" /> : null}
      {s?.ok && prix > etat.elan ? <Manque n={prix - etat.elan} prochain={semaine?.prochain ?? 0} /> : null}
      {cordee}
    </View>
  );
}
/** What is missing, then what the next active day gives. */
const Manque = ({ n, prochain }: { n: number; prochain: number }) => <Txt as="secondary" testID="feuille-manque">{`${dit("ferme.elan", { count: n })} ${prochain ? dit("carte.jourSuivant", { n: prochain }) : dit("carte.jourPlein")}`}</Txt>;

/** The week: what each active day gives, those already counted. */
export function Semaine({ jours, prochain, onSession }: { jours: number; prochain: number; onSession: () => void }) {
  return (
    <View style={styles.pile}>
      <Txt>{prochain ? dit("carte.jourSuivant", { n: prochain }) : dit("carte.jourPlein")}</Txt>
      <View style={styles.semaine} testID="atlas-semaine">
        {Atlas.SEMAINE.map((n, i) => <View key={i} style={[styles.jour, i < jours && { backgroundColor: spaces.aventure.soft }]}><Txt as="figureRow" color={i < jours ? spaces.aventure.accent : colors.tx2}>{`+${n}`}</Txt></View>)}
      </View>
      <Txt as="secondary">{dit("carte.elanAide")}</Txt>
      <Button session label={t("adventure.mission.go")} onPress={onSession} testID="atlas-seance" />
    </View>
  );
}
export const choixDe = (pack: AtlasPack, etat: AtlasEtatJeu, x: AtlasChose) => {
  const fait = Atlas.faits(pack, etat)[`ouvrage.${x.id}`], o = pack.ouvrages[x.id!]!;
  return Object.keys(o.choix ?? {}).filter((c) => c !== fait && Atlas.si(pack, etat, o.choix![c]!.si));
};

const styles = feuille(() => ({
  pile: { gap: 12 },
  dessous: { marginTop: -6 },
  tete: { flexDirection: "row", alignItems: "center", marginTop: -8, marginRight: -10 },
  grand: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: layout.button, paddingHorizontal: 20, paddingVertical: 12, borderRadius: radius.r2, overflow: "hidden" },
  semaine: { flexDirection: "row", gap: 6 },
  jour: { flex: 1, minHeight: 48, alignItems: "center", justifyContent: "center", borderRadius: radius.r2, backgroundColor: colors.bg2 },
}));
