/* The demonstration screen of the shared components (lot L0): three views in the six colours of the spaces, the native twin of
   design/demonstration. Everything is invented, nothing is read or sent. It exists only in test builds (demo/Gate.tsx). */
import { DarkTheme, NavigationContainer, type Theme } from "@react-navigation/native";
import { createNativeStackNavigator, type NativeStackScreenProps } from "@react-navigation/native-stack";
import { StatusBar } from "expo-status-bar";
import { useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ToastProvider } from "../src/components/Toast";
import { Format } from "../src/core";
import { SpaceProvider } from "../src/theme/space";
import { colors, fonts, layout, type SpaceId } from "../src/theme/tokens";
import { Button, ButtonRow, IconButton } from "../src/ui/Button";
import { Bars, GhostRidge, LineChart, Programme, Ridge } from "../src/ui/Charts";
import { Chip, EffortSlider, FieldRow, MeasureField, Segmented, SeriesHead, SeriesRow, WeekStrip } from "../src/ui/Controls";
import { useMessage } from "../src/ui/Message";
import { Banner, Block, Empty, ListRow, Progress, ScreenHead, Section, Sport } from "../src/ui/Rows";
import { SheetBody, sheetOptions } from "../src/ui/Sheet";
import { Skeleton } from "../src/ui/Skeleton";
import { Figure, Txt } from "../src/ui/Txt";
import { DemoVillage, VUES, type DemoVue } from "./Village";

export type View3 = "commandes" | "contenu" | "graphiques";
/** `page`: how many screen heights down, so that a robot photographs the whole screen without a gesture. */
export type Place = { space: SpaceId; view: View3; page?: number; sheet?: boolean; /** The isolated view of the village: the game, or a page that tries to get out; then, for the memory only: an empty page, and the game kept while something else is shown. */ village?: DemoVue };
const SPACES: [SpaceId, string][] = [["qg", "Accueil"], ["seance", "Séance"], ["progres", "Progrès"], ["aventure", "Aventure"], ["cercle", "Communauté"], ["profil", "Profil"]];
const VIEWS: { value: View3; label: string }[] = [{ value: "commandes", label: "Commandes" }, { value: "contenu", label: "Contenu" }, { value: "graphiques", label: "Graphiques" }];

/** « qg/commandes/1 » or « qg/feuille »: the same words as the address of the Web page. */
export function readPlace(path: string | null | undefined): Place | null {
  const m = /^(?:titan:\/\/demonstration\/)?([a-z]+)\/([a-z]+)(?:\/(\d))?\/?$/.exec(path ?? "");
  const space = SPACES.find(([id]) => id === m?.[1])?.[0];
  if (!m || !space) return null;
  const vue = m[2] === "village" ? "jeu" : VUES.find((v) => v === m[2]);
  if (space === "aventure" && vue) return { space, view: "commandes", village: vue };
  if (m[2] === "feuille") return { space, view: "commandes", sheet: true };
  const view = VIEWS.find((v) => v.value === m[2])?.value;
  return view ? { space, view, page: Number(m[3] ?? 0) } : null;
}

const WEEKS = ["5 oct.", "12 oct.", "19 oct.", "26 oct.", "2 nov.", "9 nov.", "16 nov.", "23 nov.", "30 nov.", "7 déc.", "14 déc.", "21 déc."].map((s) => `Semaine du ${s}`);
const MONTHS = [{ index: 0, text: "oct." }, { index: 4, text: "nov." }, { index: 8, text: "déc." }];
const pace = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
type Go = { sheet: () => void; screen: () => void };

function Controls({ go }: { go: Go }) {
  const say = useMessage();
  const [mode, setMode] = useState("faite");
  const [effort, setEffort] = useState<number | null>(6);
  const [empty, setEmpty] = useState<number | null>(null);
  const [done, setDone] = useState([true, false, false]);
  const message = () => say({ text: "Séance enregistrée", action: { label: "Annuler", onPress: () => {} } });
  return (
    <>
      <View style={{ gap: 10, marginTop: 20 }}>
        <Button label="Créer un objectif" onPress={message} testID="demo-message" />
        <ButtonRow buttons={[{ kind: "secondary", icon: "upload", label: "Importer", onPress: () => {} }, { kind: "danger", label: "Supprimer", onPress: () => {} }]} />
        <Button kind="text" label="Tout voir" onPress={() => {}} />
      </View>
      <Section title="Choisir">
        <Segmented label="Mode de saisie" value={mode} onChange={setMode} options={[{ value: "faite", label: "Déjà faite" }, { value: "direct", label: "En direct" }]} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 8 }}>
          <Chip label="Course" icon="sport-running" selected opens onPress={go.sheet} testID="demo-filtre" />
          <Chip label="3 mois" opens onPress={go.sheet} />
          <Chip label="Muscu" icon="sport-weightlifting" onPress={() => {}} />
        </View>
      </Section>
      <Section title="Course à pied">
        <MeasureField label="Distance" unit="km" size="big" defaultValue="8,2" />
        <View style={{ marginTop: 12 }}>
          <FieldRow>
            <MeasureField label="Durée" defaultValue="45:10" />
            <MeasureField label="Poids" unit="kg" defaultValue="8a" error="Écris un nombre." />
          </FieldRow>
        </View>
        <View style={{ gap: 20, marginTop: 12 }}>
          <EffortSlider value={effort} onChange={setEffort} />
          <EffortSlider value={empty} onChange={setEmpty} />
        </View>
      </Section>
      <Section title="Développé couché">
        <View>
          <SeriesHead />
          {[["80 × 8", "82,5", "8"], ["80 × 7", "82,5", "8"], ["77,5 × 8", "80", "8"]].map(([last, load, reps], i) => (
            <SeriesRow key={i} n={i + 1} last={last} load={load} reps={reps} done={done[i]} active={i === done.indexOf(false)} onDone={(v) => setDone(done.map((d, k) => (k === i ? v : d)))} />
          ))}
        </View>
      </Section>
      <Section title="Ouvrir">
        <View>
          <ListRow title="Une feuille" detail="Le retour la ferme d’abord" onPress={go.sheet} testID="demo-feuille" />
          <ListRow title="Un écran complet" detail="Le retour rend ta place" onPress={go.screen} testID="demo-ecran" />
          <ListRow title="Un message court" onPress={message} last />
        </View>
      </Section>
    </>
  );
}

function Content({ go }: { go: Go }) {
  return (
    <>
      <View style={{ marginHorizontal: -layout.margin, marginTop: 16 }}><Banner text="1 séance en attente" action="Voir" onAction={() => {}} /></View>
      <View style={{ marginVertical: 20 }}><Figure value="2" unit="jours sur 4" size="big" /></View>
      <WeekStrip onPress={go.screen} days={[
        { key: "1", letter: "L", name: "Lundi 21", number: 21, state: "done", family: "force", icon: "sport-weightlifting", detail: "musculation" },
        { key: "2", letter: "M", name: "Mardi 22", number: 22, state: "done", family: "endurance", icon: "sport-running", detail: "course" },
        { key: "3", letter: "M", name: "Mercredi 23", number: 23 },
        { key: "4", letter: "J", name: "Jeudi 24", number: 24, state: "planned", family: "endurance", icon: "sport-running", detail: "course", today: true },
        { key: "5", letter: "V", name: "Vendredi 25", number: 25 },
        { key: "6", letter: "S", name: "Samedi 26", number: 26, state: "planned", family: "endurance", icon: "sport-trail", detail: "trail" },
        { key: "7", letter: "D", name: "Dimanche 27", number: 27 }]} />
      <Section title="Dernières séances">
        <View>
          <ListRow visual={<Sport icon="sport-running" family="endurance" />} title="Course à pied" detail="Mardi 22" value="11,3" unit="km" onPress={go.screen} />
          <ListRow visual={<Sport icon="sport-weightlifting" family="force" />} title="Haut du corps" detail="Lundi 21" value="1 h 05" onPress={go.screen} />
          <ListRow visual={<Sport icon="sport-bouldering" family="technique" />} title="Bloc" detail="Samedi 19" note="12 blocs" onPress={go.screen} last />
        </View>
      </Section>
      <Section title="100 km en décembre">
        <Progress value={72} max={100} label="100 km en décembre" />
        <Txt as="secondary">72 km, encore 28 en 8 jours</Txt>
        <Progress value={1} max={2} label="Mission de la balise 4" tone="space" />
        <Progress value={3} max={5} label="Lucas" tone="other" />
      </Section>
      <Section><Block tone="record"><Txt as="row">Nouveau, dimanche</Txt><Figure value="15,8" unit="km" size="big" /><Txt>Ta plus longue sortie. L’ancienne : 14,2 km.</Txt></Block></Section>
      <Section title="Statistiques">
        <Empty image={<GhostRidge />} sentence="Encore une course pour tracer ta première courbe." action="Noter une course" onAction={() => {}} />
      </Section>
      <Section title="En chargement"><Skeleton rows={2} /></Section>
    </>
  );
}

function Charts() {
  return (
    <>
      <Section first><Ridge sentence="Tu bouges chaque semaine" minutes={[142, 205, 96, 188, 240, 171, 263, 120, 214, 287, 246, 127]} labels={WEEKS} marks={MONTHS} /></Section>
      <Section><Bars sentence="Tu cours plus : 18 km par semaine, contre 13 cet été" values={[14, 19, 8, 17, 22, 18, 26, 12, 17, 28, 16, 20]} labels={WEEKS} marks={MONTHS} average={18} family="endurance" format={(v) => `${Format.number(v, 1)} km`} /></Section>
      <Section><LineChart sentence="Et un peu plus vite" detail="Allure moyenne de tes sorties de 7 à 13 km" values={[352, 349, 351, 344, 346, 341, 342, 339, 335, 336, 332, 329]} labels={WEEKS} marks={[MONTHS[0], MONTHS[1], { index: 11, text: "déc." }]} family="endurance" inverse format={pace} /></Section>
      <Section><Programme sentence="Tes sports, semaine après semaine" labels={WEEKS} marks={MONTHS} rows={[
        { name: "Course", family: "endurance", strengths: [2, 3, 1, 3, 4, 3, 4, 2, 3, 4, 3, 2] }, { name: "Muscu", family: "force", strengths: [2, 2, 1, 2, 2, 3, 2, 0, 2, 2, 3, 1] },
        { name: "Bloc", family: "technique", strengths: [0, 2, 0, 2, 1, 2, 2, 0, 2, 2, 1, 0] }, { name: "Tennis", family: "jeu", strengths: [0, 0, 1, 0, 2, 0, 3, 0, 0, 3, 2, 0] },
        { name: "Yoga", family: "mobilite", strengths: [1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1] }]} /></Section>
    </>
  );
}

type Params = { Accueil: Place; Feuille: { space: SpaceId }; Ecran: { space: SpaceId } };
const Stack = createNativeStackNavigator<Params>();

function Home({ route, navigation }: NativeStackScreenProps<Params, "Accueil">) {
  const insets = useSafeAreaInsets();
  const [place, setPlace] = useState<Place>(route.params);
  const scroll = useRef<ScrollView>(null);
  const size = useRef(0);
  const { space, view, page = 0 } = place;
  // Opened as the app opens it, once this screen has its height: laid down at the very start, a sheet stays under the edge on Android
  // (react-native-screens measures it against a container that is still zero high).
  const asked = useRef(Boolean(place.sheet));
  const opened = () => { if (asked.current) { asked.current = false; navigation.navigate("Feuille", { space }); } };
  const go: Go = { sheet: () => navigation.navigate("Feuille", { space }), screen: () => navigation.navigate("Ecran", { space }) };
  return (
    <SpaceProvider space={space}>
      <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top }} onLayout={opened}>
        <ScreenHead title="Composants">
          <IconButton icon="bell" label="Notifications, du nouveau" dot onPress={() => {}} />
          <IconButton icon="settings" label="Réglages" onPress={() => {}} />
        </ScreenHead>
        <ScrollView ref={scroll} testID="titan-demonstration" keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: layout.margin, paddingBottom: insets.bottom + 96 }}
          onLayout={(e) => { size.current = e.nativeEvent.layout.height; }}
          onContentSizeChange={() => { if (page) scroll.current?.scrollTo({ y: page * (size.current - 40), animated: false }); }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 8, marginBottom: 12 }}>
            {SPACES.map(([id, name]) => <Chip key={id} label={name} selected={id === space} onPress={() => setPlace({ space: id, view })} />)}
          </View>
          <Segmented label="Vue" options={VIEWS} value={view} onChange={(v) => setPlace({ space, view: v })} />
          {view === "commandes" ? <Controls go={go} /> : view === "contenu" ? <Content go={go} /> : <View style={{ marginTop: 20 }}><Charts /></View>}
        </ScrollView>
      </View>
    </SpaceProvider>
  );
}

const CHOICES = [["running", "endurance", "Course"], ["weightlifting", "force", "Muscu"], ["bouldering", "technique", "Bloc"], ["trail", "endurance", "Trail"], ["tennis", "jeu", "Tennis"], ["yoga", "mobilite", "Yoga"]] as const;
function Choices({ route, navigation }: NativeStackScreenProps<Params, "Feuille">) {
  const [sport, setSport] = useState("running");
  return (
    <SpaceProvider space={route.params.space}>
      <SheetBody title="Choisir un sport" onClose={navigation.goBack} footer={<Button session label="Démarrer la séance" onPress={navigation.goBack} />}>
        {CHOICES.map(([id, family, name], k) => <ListRow key={id} visual={<Sport icon={`sport-${id}`} family={family} framed />} title={name} selected={id === sport} onPress={() => setSport(id)} last={k === CHOICES.length - 1} />)}
      </SheetBody>
    </SpaceProvider>
  );
}

function Detail({ route, navigation }: NativeStackScreenProps<Params, "Ecran">) {
  const insets = useSafeAreaInsets();
  return (
    <SpaceProvider space={route.params.space}>
      <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top }}>
        <ScreenHead title="Course à pied" before={<IconButton icon="chevronLeft" label="Retour" onPress={navigation.goBack} />} />
        <View style={{ paddingHorizontal: layout.margin, gap: 4 }}><Figure value="11,3" unit="km" size="big" /><Txt>Mardi 22 décembre, 7:10</Txt></View>
      </View>
    </SpaceProvider>
  );
}

const theme = (): Theme => ({
  ...DarkTheme, colors: { ...DarkTheme.colors, background: colors.bg, card: colors.bg },
  fonts: { regular: { fontFamily: fonts.text, fontWeight: "400" }, medium: { fontFamily: fonts.textSemi, fontWeight: "600" }, bold: { fontFamily: fonts.textSemi, fontWeight: "700" }, heavy: { fontFamily: fonts.textSemi, fontWeight: "800" } },
});

export function Demonstration({ place }: { place: Place }) {
  if (place.village) return <DemoVillage key={place.village === "cache" ? "garde" : place.village} vue={place.village} />;
  return (
    <ToastProvider>
      <NavigationContainer key={JSON.stringify(place)} theme={theme()}>
        <StatusBar style="auto" />
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          <Stack.Screen name="Accueil" component={Home} initialParams={place} />
          <Stack.Screen name="Feuille" component={Choices} options={sheetOptions()} />
          <Stack.Screen name="Ecran" component={Detail} />
        </Stack.Navigator>
      </NavigationContainer>
    </ToastProvider>
  );
}
