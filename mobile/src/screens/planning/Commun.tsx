/* Les pièces communes aux écrans du Planning, des objectifs et des programmes (L4) : l'en-tête, une liste de réponses, le choix du sport,
   le jour, la phrase d'un refus. */
import { useNavigation } from "@react-navigation/native";
import { useMemo, useState, type ComponentProps, type ReactNode } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon, type IconName } from "../../components/Icon";
import { DateSheet } from "../../components/Picker";
import { Tap } from "../../components/Pressable";
import { ToggleRow } from "../../components/Toggle";
import { Format, Sports } from "../../core";
import type { TrainingLog } from "../../core/types";
import { getLocale, t, useLocale } from "../../i18n";
import { dateDe, jourLong, majuscule, septSports } from "../../lib/prevoir";
import { shortSport } from "../../lib/repeat";
import { SpaceProvider } from "../../theme/space";
import { colors, familyColors, fonts, layout, radius } from "../../theme/tokens";
import { Button, IconButton, TARGET } from "../../ui/Button";
import { Chip, SearchField } from "../../ui/Controls";
import { ListRow, ScreenHead, Sport } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { fits, LARGE, Txt } from "../../ui/Txt";
import { searchSports } from "../session/AllSportsScreen";

/** Un écran du planning et ses feuilles : une feuille est posée hors de la page, elle prend ici la même couleur qu'elle. */
export const Page = ({ children }: { children: ReactNode }) => <SpaceProvider space="progres"><View style={styles.page}>{children}</View></SpaceProvider>;
/** L'interrupteur, aligné sur les autres rangées d'une feuille. */
export const Bascule = (p: ComponentProps<typeof ToggleRow>) => <View style={styles.bascule}><ToggleRow {...p} /></View>;

/** L'en-tête de ces écrans : le retour, le titre, un ou deux boutons. Il reste en place quand la page défile. */
export function Tete({ titre, children }: { titre: string; children?: ReactNode }) {
  const navigation = useNavigation(), insets = useSafeAreaInsets();
  const retour = () => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate("Tabs", { screen: "QG" }));
  return (
    <View style={{ paddingTop: insets.top, backgroundColor: colors.bg }}>
      <View style={styles.colonne}><ScreenHead title={titre} before={<IconButton icon="chevronLeft" label={t("common.back")} onPress={retour} testID="retour" />}>{children}</ScreenHead></View>
    </View>
  );
}

/** Une feuille qui se ferme garde ce qu'elle montrait. Une nouvelle demande repart de zéro : son numéro sert de clé. */
export function useDemande<T extends object>(demande: T | null): { quoi: T; numero: number } | null {
  const [garde, setGarde] = useState<{ quoi: T; numero: number } | null>(null);
  if (demande && demande !== garde?.quoi) { const suite = { quoi: demande, numero: (garde?.numero ?? 0) + 1 }; setGarde(suite); return suite; }
  return garde;
}

/** Une icône seule, à la place du signe d'un sport. */
export const Signe = ({ icone, couleur = colors.tx2 }: { icone: IconName; couleur?: string }) => <View style={styles.signe}><Icon name={icone} size={24} color={couleur} /></View>;
export const VisuelSport = ({ sport, cadre = false }: { sport: string; cadre?: boolean }) => <Sport icon={Sports.iconOf(sport)} family={Sports.familyOf(sport)} framed={cadre} />;
/** La phrase d'un refus, dite aussi par le lecteur d'écran. */
export const Erreur = ({ children, testID = "pv-erreur" }: { children: string; testID?: string }) => (children ? <Txt as="secondary" tone="error" accessibilityRole="alert" accessibilityLiveRegion="assertive" testID={testID}>{children}</Txt> : null);

export type Option = { id: string; libelle: string; detail?: string; danger?: boolean };
/** Une question, une réponse par rangée. Toucher une réponse ferme la feuille. `actif` : la réponse en cours porte une coche. */
export function Choisir({ visible, titre, options, actif, onChoisir, onClose, testID }: { visible: boolean; titre: string; options: Option[]; actif?: string; onChoisir: (id: string) => void; onClose: () => void; testID: string }) {
  return (
    <LocalSheet visible={visible} onClose={onClose} title={titre}>
      <View accessibilityRole={actif === undefined ? undefined : "radiogroup"}>{options.map((x, i) => <ListRow key={x.id} title={x.libelle} detail={x.detail} danger={x.danger} selected={actif === undefined ? undefined : x.id === actif} chevron={false} last={i === options.length - 1} onPress={() => { onClose(); onChoisir(x.id); }} testID={`${testID}-${x.id}`} />)}</View>
    </LocalSheet>
  );
}

/** Des réponses courtes, côte à côte : une durée, un nombre de fois, une semaine. */
export const Puces = ({ nom, options, actif, onChange, testID }: { nom: string; options: { id: string; libelle: string }[]; actif: string; onChange: (id: string) => void; testID: string }) => (
  <View accessibilityLabel={nom} style={styles.puces} testID={testID}>{options.map((x) => <Chip key={x.id} label={x.libelle} selected={x.id === actif} onPress={() => onChange(x.id)} testID={`${testID}-${x.id}`} />)}</View>
);

export type DemandeConfirmer = { titre: string; phrase?: string; /** Ce que le geste va changer, une phrase par ligne. */ lignes?: string[]; oui: string; danger?: boolean; /** Rend la phrase d'un refus, vide quand c'est fait. */ faire: () => Promise<string> };
/** Dit ce qu'un geste va faire avant de l'écrire. « Annuler » n'écrit rien ; un refus se lit ici, sans rien fermer. */
export function Confirmer({ demande, occupe, onClose }: { demande: DemandeConfirmer | null; occupe: boolean; onClose: () => void }) {
  const d = useDemande(demande);
  return d ? <Confirmation key={d.numero} visible={Boolean(demande)} d={d.quoi} occupe={occupe} onClose={onClose} /> : null;
}
function Confirmation({ visible, d, occupe, onClose }: { visible: boolean; d: DemandeConfirmer; occupe: boolean; onClose: () => void }) {
  const [refus, setRefus] = useState("");
  const oui = async () => { const phrase = await d.faire(); if (phrase) setRefus(phrase); else onClose(); };
  return (
    <LocalSheet visible={visible} onClose={onClose} title={d.titre} footer={
      <View style={{ gap: 4 }}>
        <Erreur testID="confirmer-erreur">{refus}</Erreur>
        <Button label={d.oui} kind={d.danger ? "danger" : "primary"} loading={occupe} onPress={oui} testID="confirmer-oui" />
        <Button label={t("common.cancel")} kind="text" onPress={onClose} testID="confirmer-non" />
      </View>
    }>
      <View style={{ gap: 8 }} testID="confirmer">
        {d.phrase ? <Txt>{d.phrase}</Txt> : null}
        {d.lignes?.map((x) => <Txt key={x}>{x}</Txt>)}
      </View>
    </LocalSheet>
  );
}

/** Tous les sports, par famille ou par nom : la même recherche que « Nouvelle séance ». */
/** `phrase`: why the list opens. `autre`: a session is being recorded, so a sport the catalogue does not have is « Autre sport » (F36). */
export function TousSports({ visible, onClose, onChoisir, phrase, autre = false }: { visible: boolean; onClose: () => void; onChoisir: (id: string, mot?: string) => void; phrase?: string; autre?: boolean }) {
  const langue = useLocale();
  const [mots, setMots] = useState("");
  const cherche = mots.trim(), trouves = useMemo(() => (cherche ? searchSports(cherche) : null), [cherche]);
  const familles = useMemo(() => {
    const m = new Map<string, { id: string; label: string; family: string }[]>();
    for (const s of Sports.all().sort((a, b) => a.label.localeCompare(b.label, getLocale()))) m.set(s.family, [...(m.get(s.family) ?? []), s]);
    return Object.entries(Sports.FAMILY_LABEL).filter(([f]) => m.has(f)).map(([f, nom]) => ({ cle: f, nom, sports: m.get(f)! }));
  }, [langue]); // eslint-disable-line react-hooks/exhaustive-deps
  const groupes = trouves ? [{ cle: "trouves", nom: !trouves.items.length ? t("entry.all.none") : trouves.near ? t("entry.all.near") : "", sports: trouves.items }] : familles;
  const choisir = (id: string, mot?: string) => { setMots(""); onClose(); onChoisir(id, mot); };
  return (
    <LocalSheet visible={visible} onClose={onClose} title={t("planning.sport")} tall>
      {phrase ? <Txt style={{ paddingBottom: 12 }} testID="pv-phrase">{phrase}</Txt> : null}
      <SearchField label={t("entry.all.search")} value={mots} onChangeText={setMots} testID="pv-recherche" />
      {groupes.map((f) => (
        <View key={f.cle} style={{ marginTop: 20 }}>
          {f.nom ? <Txt as={trouves ? "text" : "section"} style={{ paddingBottom: 4 }} accessibilityLiveRegion={trouves ? "polite" : undefined}>{f.nom}</Txt> : null}
          {f.sports.map((s, i) => <ListRow key={s.id} visual={<Sport icon={Sports.iconOf(s.id)} family={s.family} />} title={s.label} chevron={false} last={i === f.sports.length - 1} onPress={() => choisir(s.id)} testID={`pv-tous-${s.id}`} />)}
        </View>
      ))}
      {autre && trouves && (trouves.near || !trouves.items.length) ? <ListRow visual={<Sport icon={Sports.iconOf(Sports.OTHER)} family={Sports.familyOf(Sports.OTHER)} />} title={Sports.label(Sports.OTHER)} detail={t("entry.all.other", { word: cherche })} chevron={false} last onPress={() => choisir(Sports.OTHER, cherche)} testID="pv-autre" /> : null}
    </LocalSheet>
  );
}

/** Sept sports et « Tous ». Le sport choisi porte un cadre et un nom plus gras : la couleur ne le dit pas seule. */
export function TuilesSports({ choisi, logs, favoris, onChoisir }: { choisi: string; logs: TrainingLog[]; favoris: string[]; onChoisir: (id: string) => void }) {
  const { fontScale, width } = useWindowDimensions();
  const [tous, setTous] = useState(false);
  const sept = septSports(choisi, { logs, favoris }), colonnes = fontScale > 1.6 ? 2 : fontScale > LARGE ? 3 : 4;
  const place = (Math.min(width, 560) - 2 * layout.margin) / colonnes, large = { width: `${100 / colonnes}%` as const };
  const nom = (texte: string, plein: boolean) => { const juste = fits("label", texte, place); return <Txt as={juste < 1 ? "legend" : "label"} tone="default" center maxFontSizeMultiplier={Math.max(1, juste)} style={plein ? styles.plein : undefined}>{texte}</Txt>; };
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={t("planning.sport")} style={styles.tuiles} testID="pv-sports">
      {sept.map((id) => (
        <Tap key={id} onPress={() => onChoisir(id)} accessibilityRole="radio" accessibilityState={{ checked: id === choisi }} accessibilityLabel={Sports.label(id)} style={[styles.tuile, large]} testID={`pv-sport-${id}`}>
          <View style={[styles.carre, id === choisi && styles.choisi]}><Icon name={Sports.iconOf(id)} size={26} color={familyColors[Sports.familyOf(id)] ?? colors.tx2} /></View>
          {nom(shortSport(id), id === choisi)}
        </Tap>
      ))}
      <Tap onPress={() => setTous(true)} accessibilityLabel={t("entry.new.allA11y")} style={[styles.tuile, large]} testID="pv-tous">
        <View style={styles.carre}><Icon name="search" size={26} color={colors.tx} /></View>
        {nom(t("planning.tous"), false)}
      </Tap>
      <TousSports visible={tous} onClose={() => setTous(false)} onChoisir={onChoisir} />
    </View>
  );
}

/** Un jour, sur une rangée : le toucher ouvre le calendrier. */
export function RangeeJour({ libelle, jour, min, max, erreur = "", last = false, onChange, testID }: { libelle: string; jour: string; min?: string; max?: string; erreur?: string; last?: boolean; onChange: (jour: string) => void; testID: string }) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <View>
      <ListRow title={libelle} note={jour ? majuscule(jourLong(jour)) : undefined} last={last} onPress={() => setOuvert(true)} testID={testID} />
      <Erreur testID={`${testID}-error`}>{erreur}</Erreur>
      {ouvert ? <DateSheet req={{ value: dateDe(jour || Format.dateKey(new Date())), mode: "date", minimumDate: min ? dateDe(min) : undefined, maximumDate: max ? dateDe(max) : undefined, onChange: () => {} }} onDone={(d) => { setOuvert(false); if (d) onChange(Format.dateKey(d)); }} /> : null}
    </View>
  );
}

/** « 1 200 », « 7,5 » : un nombre écrit à la main ; null quand il est vide, NaN quand il ne se lit pas. */
export const nombre = (s: string): number | null => { const net = s.replace(/[\s\u00a0\u202f]/g, "").replace(",", "."); return net === "" ? null : Number(net); };
/** Le même nombre, tel qu'on l'écrit dans un champ. */
export const ecrit = (v: number | null | undefined): string => (v ? String(v).replace(".", getLocale() === "en" ? "." : ",") : "");

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  bascule: { marginHorizontal: -16 },
  colonne: { width: "100%", maxWidth: 720, alignSelf: "center" },
  signe: { width: 32, height: TARGET, alignItems: "center", justifyContent: "center" },
  tuiles: { flexDirection: "row", flexWrap: "wrap", rowGap: 8 },
  tuile: { minHeight: layout.targetAndroid, alignItems: "center", gap: 6, paddingVertical: 4, borderRadius: radius.r2 },
  carre: { width: 64, height: 56, borderRadius: radius.r2, borderWidth: 2, borderColor: colors.bg2, backgroundColor: colors.bg2, alignItems: "center", justifyContent: "center" },
  choisi: { borderColor: colors.tx },
  plein: { fontFamily: fonts.textBold },
  puces: { flexDirection: "row", flexWrap: "wrap", columnGap: 8 },
});
