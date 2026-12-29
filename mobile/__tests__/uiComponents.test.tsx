/* HUMAN DESIGN III, lot L0 — the shared components: what a person touches, what a screen reader says, in the three languages. */
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import { readdirSync, readFileSync } from "fs";
import { join } from "path";
import { useState, type ReactNode } from "react";
import * as RN from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { NavigationContext } from "@react-navigation/native";
import { Path } from "react-native-svg";
import { Icon } from "../src/components/Icon";
import { T } from "../src/components/Text";
import { ToastProvider } from "../src/components/Toast";
import { setLocaleForTests } from "../src/i18n";
import { BackButton, Button, ButtonRow, IconButton } from "../src/ui/Button";
import { Chip, DurationField, EffortSlider, effortName, FieldRow, MeasureField, Segmented, SeriesRow, TextField, WeekStrip } from "../src/ui/Controls";
import { useMessage } from "../src/ui/Message";
import { Banner, Block, Empty, ListRow, Progress, ScreenHead } from "../src/ui/Rows";
import { SheetBody, sheetOptions } from "../src/ui/Sheet";
import { Skeleton } from "../src/ui/Skeleton";
import { Txt } from "../src/ui/Txt";
import { SpaceProvider } from "../src/theme/space";
import { colors, radius, spaces, textStyles } from "../src/theme/tokens";
import { readPlace } from "../demo/Demonstration";

const flat = (node: { props: { style?: unknown } }) => RN.StyleSheet.flatten(node.props.style as never) as Record<string, unknown>;
const Phone = ({ children }: { children: ReactNode }) => <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, bottom: 34, left: 0, right: 0 } }}>{children}</SafeAreaProvider>;
// The module itself, not the copy that `import *` makes: a spy on the copy never reaches the components.
const scale = (fontScale: number, width = 412) => jest.spyOn(jest.requireActual<typeof RN>("react-native"), "useWindowDimensions").mockReturnValue({ width, height: 915, scale: 2, fontScale });
afterEach(() => { jest.restoreAllMocks(); setLocaleForTests("fr"); });

describe("F38: one sign to go back", () => {
  const { Platform } = RN, os = Platform.OS;
  afterEach(() => { Platform.OS = os; });
  it.each([["ios", "chevronLeft"], ["android", "arrow"]] as const)("on %s, the pages that draw their own bar take the sign of the system's bar", (system, icon) => {
    Platform.OS = system;
    const back = jest.fn();
    render(<BackButton onPress={back} testID="retour" />);
    expect(screen.UNSAFE_getAllByProps({ name: icon, size: 24 }).length).toBeGreaterThan(0);
    fireEvent.press(screen.getByRole("button", { name: "Retour" }));
    expect(back).toHaveBeenCalledTimes(1);
  });
  it("no page draws another one", () => {
    const files = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(d, f.name)) : f.name.endsWith(".tsx") ? [join(d, f.name)] : []));
    expect(files(join(__dirname, "../src")).filter((f) => !f.endsWith("ui/Button.tsx") && /<IconButton[^>]*common\.back/.test(readFileSync(f, "utf8")))).toEqual([]);
  });
});

describe("words", () => {
  it("shows its label above, unless it sits in the bar of a conversation, where it is still named and says its error below", () => {
    const view = render(<Phone><TextField label="Message" multiline testID="field" /></Phone>);
    expect(screen.getByText("Message")).toBeTruthy();
    expect(flat(screen.getByTestId("field")).minHeight).toBe(84);
    view.rerender(<Phone><TextField label="Message" inline multiline error="Envoi non confirmé." testID="field" /></Phone>);
    expect(screen.queryByText("Message")).toBeNull();
    const field = screen.getByLabelText("Message"), style = flat(field) as Record<string, number>;
    expect(field.props.placeholder).toBe("Message");
    expect(screen.getByTestId("field-error").props.children).toBe("Envoi non confirmé.");
    // One line of 48 points or more at rest; at 200 % of text, two whole lines before it scrolls.
    expect(style.minHeight).toBeGreaterThanOrEqual(48);
    expect(style.maxHeight! - 2 * (style.paddingVertical! + style.borderWidth!)).toBeGreaterThanOrEqual(2 * field.props.maxFontSizeMultiplier * textStyles.text.lineHeight);
  });
});

describe("button", () => {
  it("runs a slow action once, even on a double tap, then can run again", async () => {
    let end = () => {};
    const save = jest.fn(() => new Promise<void>((r) => { end = r; }));
    render(<Button label="Enregistrer la séance" onPress={save} />);
    const b = screen.getByRole("button", { name: "Enregistrer la séance" });
    fireEvent.press(b); fireEvent.press(b);
    expect(save).toHaveBeenCalledTimes(1);
    await act(async () => end());
    fireEvent.press(b);
    expect(save).toHaveBeenCalledTimes(2);
  });
  it("takes the colour of the space, and lime only for a session", () => {
    render(<SpaceProvider space="aventure"><Button label="Voir la carte" testID="a" /><Button session label="Démarrer la séance" testID="b" /></SpaceProvider>);
    expect(flat(screen.getByTestId("a")).backgroundColor).toBe(spaces.aventure.accent);
    expect(flat(screen.getByTestId("b")).backgroundColor).toBe(spaces.seance.accent);
  });
  it("does nothing while loading or disabled, and says so", () => {
    const press = jest.fn();
    render(<RN.View><Button label="Un" onPress={press} loading /><Button label="Deux" onPress={press} disabled /></RN.View>);
    for (const name of ["Un", "Deux"]) { const b = screen.getByLabelText(name); fireEvent.press(b); expect(b.props.accessibilityState.disabled).toBe(true); }
    expect(press).not.toHaveBeenCalled();
  });
  it("an icon alone has a name and a full target", () => {
    render(<IconButton icon="bell" label="Notifications" testID="i" />);
    expect(screen.getByRole("button", { name: "Notifications" })).toBeTruthy();
    expect(flat(screen.getByTestId("i"))).toMatchObject(RN.Platform.OS === "android" ? { width: 48, height: 48 } : { width: 44, height: 44 });
  });
});

/* Seen on the iPhone simulator at its largest text: « Comp-osant-s », « Imp-ort-er ». A word is never cut in two. */
describe("the largest text of the phone", () => {
  const LARGEST = 3.571;
  const biggest = (text: string) => Number(screen.getByText(text).props.maxFontSizeMultiplier ?? Infinity);
  it("a title stops growing when its longest word fills the line, and a short one follows the setting", () => {
    scale(LARGEST);
    render(<><Txt as="screen">Composants</Txt><Txt as="section">Confidentialité et données</Txt><Txt as="screen">Aide</Txt></>);
    // Widths of the longest words, read in the font files: « Composants » 0.60 em a letter in a screen title, « Confidentialité » 0.453 in a section title.
    expect(24 * biggest("Composants") * 10 * 0.597).toBeLessThanOrEqual(412 - 40);
    expect(24 * biggest("Composants")).toBeGreaterThan(50);
    expect(20 * biggest("Confidentialité et données") * 15 * 0.453).toBeLessThanOrEqual(412 - 40);
    expect(biggest("Aide")).toBeGreaterThanOrEqual(LARGEST);
  });
  it("beside a mark and a switch, a name keeps its words whole; at the normal size nothing changes", () => {
    // « haptiques » : 0.56 em a letter; margins of the screen and of the block, the mark, the switch and their gaps take 178 points.
    const row = <Block><ListRow visual={<RN.View />} title="Retours haptiques" control={<RN.View />} testID="r" /></Block>;
    scale(2, 320);
    const big = render(row);
    expect(16 * Math.min(2, biggest("Retours haptiques")) * 9 * 0.56).toBeLessThanOrEqual(320 - 178);
    big.unmount(); scale(1, 320);
    render(row);
    expect(biggest("Retours haptiques")).toBe(Infinity);
  });
  it("a chip never pushes its words out of the screen: they go to the line inside it", () => {
    render(<Chip label="Tous les sports" opens testID="c" />);
    expect(flat(screen.getByText("Tous les sports")).flexShrink).toBe(1);
    expect(flat(screen.getByTestId("c")).maxWidth).toBe("100%");
  });
  it("the older texts stop growing before a word is cut, and stay at 200 % at most", () => {
    scale(2, 320);
    render(<><T variant="bodyStrong">Datenschutzeinstellungen öffnen</T><T variant="bodyStrong" beside={104}>Compétences et classements</T><T variant="body">Un mot court</T></>);
    // « Datenschutzeinstellungen » : 0.51 em a letter; it does not fit at 200 %. « classements » does, alone on its line, and not beside a mark and a chevron.
    expect(textStyles.row.fontSize * biggest("Datenschutzeinstellungen öffnen") * 24 * 0.508).toBeLessThanOrEqual(280);
    expect(biggest("Compétences et classements")).toBeLessThan(2);
    for (const text of ["Datenschutzeinstellungen öffnen", "Compétences et classements"]) expect(biggest(text)).toBeGreaterThanOrEqual(1.3);
    expect(biggest("Un mot court")).toBe(2);
  });
  it("no text is ever held below its normal size", () => {
    scale(LARGEST);
    render(<Txt as="opening">Anticonstitutionnellement</Txt>);
    expect(biggest("Anticonstitutionnellement")).toBeGreaterThanOrEqual(1);
  });
  it("two buttons side by side go one under the other, at full width", () => {
    const pair = [{ label: "Importer", kind: "secondary", testID: "a" }, { label: "Supprimer", kind: "danger", testID: "b" }] as const;
    scale(1);
    const row = render(<ButtonRow testID="r" buttons={pair} />);
    expect(flat(screen.getByTestId("r")).flexDirection).toBe("row");
    expect(flat(screen.getByTestId("a")).flex).toBe(1);
    row.unmount(); scale(LARGEST);
    render(<ButtonRow testID="r" buttons={pair} />);
    expect(flat(screen.getByTestId("r")).flexDirection).toBe("column");
    expect(flat(screen.getByTestId("a")).flex).toBeUndefined();
  });
  it("the title of a screen leaves the line of its icons and takes the whole width", () => {
    const head = <ScreenHead title="Composants"><IconButton icon="bell" label="Notifications" testID="i" /></ScreenHead>;
    scale(1);
    const small = render(head);
    expect(screen.getByRole("header", { name: "Composants" })).toBeTruthy();
    expect(flat(screen.getByText("Composants")).flex).toBe(1);
    small.unmount(); scale(LARGEST);
    render(head);
    expect(flat(screen.getByText("Composants")).flex).toBeUndefined();
    expect(screen.getByRole("button", { name: "Notifications" })).toBeTruthy();
  });
  it("on a small phone it leaves that line sooner: « Communauté » is never cut in two", () => {
    for (const [fontScale, width, under] of [[1, 320, false], [1.4, 320, true], [1.25, 412, false]] as const) {
      scale(fontScale, width);
      const head = render(<ScreenHead title="Communauté"><IconButton icon="bell" label="Notifications" testID="i" /><IconButton icon="user" label="Profil" testID="p" /></ScreenHead>);
      expect([fontScale, width, flat(screen.getByText("Communauté")).flex === undefined]).toEqual([fontScale, width, under]);
      head.unmount();
    }
  });
});

describe("rows", () => {
  it("the whole row is one target that says its name, its detail and its value", () => {
    const open = jest.fn();
    render(<ListRow title="Course à pied" detail="Mardi 22" value="11,3" unit="km" onPress={open} />);
    fireEvent.press(screen.getByRole("button", { name: "Course à pied, Mardi 22, 11,3 km" }));
    expect(open).toHaveBeenCalledTimes(1);
  });
  it("une séance dit sa seconde mesure, son signe et ce qu'elle attend, à l'œil comme à l'oreille", () => {
    render(<ListRow title="Course à pied" detail="Mardi 22, 1 h 02" value="11,3 km" under="5:29 /km" mark={{ icon: "trophy", label: "record" }} alert="À vérifier" onPress={() => {}} />);
    expect(screen.getByRole("button", { name: "Course à pied, record, Mardi 22, 1 h 02, 11,3 km, 5:29 /km, À vérifier" })).toBeTruthy();
    expect([screen.getByText("5:29 /km"), screen.getByText("À vérifier")]).toHaveLength(2);
    expect(screen.getByTestId("row-mark")).toBeTruthy();
  });
  it("a long figure is never cut by the edge: the name gives way down to its longest word, then the figure goes under it", () => {
    // Comparer en allemand : « 8 Std. 36 Min. » fait 139 points, « vorher 3 Std. 10 Min. » 131 ; le signe et les écarts en prennent 72.
    const rang = (largeur: number, reglage = 1, title = "Laufen", value = "8\u00a0Std.\u00a036\u00a0Min.", under = "vorher 3\u00a0Std. 10\u00a0Min.") => {
      scale(reglage, largeur);
      const vue = render(<ListRow visual={<RN.View />} title={title} detail="8 Einheiten" value={value} under={under} />);
      const nom = screen.getByTestId("row-main"), dessous = within(nom).queryByText(value) !== null, mini = flat(nom).minWidth;
      vue.unmount();
      return { dessous, mini };
    };
    // 430 points : la place suffit, rien ne change. 360 : le nom cède ce que son mot le plus long n'occupe pas. 320 : le chiffre passe dessous.
    expect(rang(430)).toEqual({ dessous: false, mini: "45%" });
    for (const nom of ["Laufen", "Krafttraining (Studio)"]) {
      const { dessous, mini } = rang(360, 1, nom);
      expect([nom, dessous, typeof mini]).toEqual([nom, false, "number"]);
      expect(Number(mini)).toBeLessThanOrEqual(320 - 72 - 139);
    }
    expect(rang(320, 1, "Krafttraining (Studio)")).toEqual({ dessous: true, mini: "45%" });
    // Sans signe devant, « 15 Std. 34 Min. » a sa place à 320 points : aucune borne ne le coupe en deux lignes.
    scale(1, 320);
    const seul = render(<ListRow title="Trainingszeit" value={"15 Std. 34 Min."} under="vorher 9 Std. 56 Min." />);
    expect(flat(screen.getByTestId("row-figure")).maxWidth).toBeUndefined();
    seul.unmount();
    // Un texte un peu agrandi prend plus de place, sans attendre les 130 % où tout passe dessous.
    expect(rang(360, 1.3, "Krafttraining (Studio)").dessous).toBe(true);
    // Un chiffre court reste à droite, même sur le plus petit téléphone.
    expect(rang(320, 1, "Course à pied", "8\u202fh\u202f36", "avant 3\u202fh\u202f10")).toEqual({ dessous: false, mini: "45%" });
  });
  it("a short text at the end goes under the name when both do not fit, instead of being squeezed", () => {
    render(<ListRow title="Notifications" note="Désactivées" onPress={() => {}} />);
    expect(flat(screen.getByTestId("row-names")).flexWrap).toBe("wrap");
    expect(flat(screen.getByText("Désactivées")).flexShrink).toBeUndefined();
  });
  it("a choice of a list says whether it is chosen", () => {
    render(<><ListRow title="Course" selected onPress={() => {}} /><ListRow title="Yoga" selected={false} onPress={() => {}} /></>);
    expect(screen.getByRole("radio", { name: "Course" }).props.accessibilityState).toMatchObject({ checked: true });
    expect(screen.getByRole("radio", { name: "Yoga" }).props.accessibilityState).toMatchObject({ checked: false });
  });
  it("a list without an answer shows an empty circle where it goes; the check takes the place of the chosen one; it is still read as a radio not checked", () => {
    const { rerender } = render(<><ListRow title="Mes séances" circle selected={false} onPress={() => {}} /><ListRow title="Et mon ressenti" circle selected={false} onPress={() => {}} /></>);
    expect(screen.getAllByTestId("row-circle").map((n) => flat(n))).toEqual([expect.objectContaining({ width: 22, height: 22, borderWidth: 2, borderColor: colors.tx2 }), expect.anything()]);
    for (const name of ["Mes séances", "Et mon ressenti"]) expect(screen.getByRole("radio", { name }).props.accessibilityState).toMatchObject({ checked: false });
    rerender(<><ListRow title="Mes séances" circle selected onPress={() => {}} /><ListRow title="Et mon ressenti" circle selected={false} onPress={() => {}} /></>);
    expect(screen.getAllByTestId("row-circle")).toHaveLength(1);
    expect(screen.getByRole("radio", { name: "Mes séances" }).props.accessibilityState).toMatchObject({ checked: true });
    // The other lists do not change.
    rerender(<ListRow title="Yoga" selected={false} onPress={() => {}} />);
    expect(screen.queryByTestId("row-circle")).toBeNull();
  });
  it("progress never leaves its track and is read as a share", () => {
    render(<><Progress value={180} max={100} label="Trop" /><Progress value={3} max={0} label="Rien" /></>);
    expect(screen.getByLabelText("Trop").props.accessibilityValue).toEqual({ min: 0, max: 100, now: 100 });
    expect(screen.getByLabelText("Rien").props.accessibilityValue.now).toBe(0);
  });
  test("on a tinted block, a quiet button is filled with the page, so that its edges are seen (as on the website)", () => {
    const fond = (id: string) => RN.StyleSheet.flatten(screen.getByTestId(id).props.style).backgroundColor;
    render(<><Button kind="secondary" label="Dehors" testID="dehors" /><Block><Button kind="secondary" label="Dedans" testID="dedans" /></Block></>);
    expect(fond("dehors")).toBe(colors.bg2);
    expect(fond("dedans")).toBe(colors.bg);
  });
  it("the text of a record keeps the inks of the screen on its veil of amber", () => {
    render(<Block tone="record"><Txt>Un</Txt><Txt as="secondary">Deux</Txt></Block>);
    expect([flat(screen.getByText("Un")).color, flat(screen.getByText("Deux")).color]).toEqual([colors.tx, colors.tx2]);
  });
  it("a banner and an empty state each offer one action", () => {
    const go = jest.fn();
    render(<><Banner text="1 séance en attente" action="Voir" onAction={go} /><Empty sentence="Encore une course pour tracer ta première courbe." action="Noter une course" onAction={go} /></>);
    fireEvent.press(screen.getByRole("button", { name: "Voir" })); fireEvent.press(screen.getByRole("button", { name: "Noter une course" }));
    expect(go).toHaveBeenCalledTimes(2);
  });
});

describe("controls", () => {
  it("segments: the chosen view is said, and choosing it again changes nothing", () => {
    const change = jest.fn();
    render(<Segmented label="Mode" value="a" onChange={change} options={[{ value: "a", label: "Déjà faite" }, { value: "b", label: "En direct" }]} />);
    expect(screen.getByRole("tab", { name: "Déjà faite" }).props.accessibilityState.selected).toBe(true);
    fireEvent.press(screen.getByRole("tab", { name: "Déjà faite" })); fireEvent.press(screen.getByRole("tab", { name: "En direct" }));
    expect(change.mock.calls).toEqual([["b"]]);
  });
  it("segments: equal while the words fit, then each as wide as its word, on a second line if it must", () => {
    for (const [fontScale, width, equal] of [[1, 360, true], [1, 320, false], [1.15, 360, false], [1.3, 390, false]] as const) {
      scale(fontScale, width);
      const list = render(<Segmented label="Vue" value="a" onChange={() => {}} options={[{ value: "a", label: "Séances" }, { value: "b", label: "Statistiques" }, { value: "c", label: "Records" }]} />);
      const one = flat(screen.getByRole("tab", { name: "Statistiques" }));
      expect([fontScale, width, one.flex === 1, one.flexBasis === "auto"]).toEqual([fontScale, width, equal, !equal]);
      expect(flat(screen.getByLabelText("Vue")).flexWrap).toBe("wrap");
      list.unmount();
    }
  });
  // At 360 points a quarter of the row is 63 points wide: « Ambiance » needs 67, « Übersprungen » 95. Equal shares cut them in two.
  it("segments: from four choices on, each is as wide as its word", () => {
    scale(1, 390);
    render(<Segmented label="Vue" value="a" onChange={() => {}} options={["Portrait", "Cadre", "Ambiance", "Carte"].map((label) => ({ value: label, label }))} />);
    const one = flat(screen.getByRole("tab", { name: "Ambiance" }));
    expect([one.flex, one.flexGrow, one.flexBasis]).toEqual([undefined, 1, "auto"]);
  });
  it("a filter says that it is active", () => {
    render(<Chip label="Course" selected opens />);
    expect(screen.getByLabelText("Course").props.accessibilityState.selected).toBe(true);
  });
  it("a measure is read with its unit, and its error", () => {
    render(<MeasureField label="Poids" unit="kg" value="8a" error="Écris un nombre." onChangeText={() => {}} />);
    const f = screen.getByLabelText("Poids, kg");
    expect(f.props).toMatchObject({ keyboardType: "decimal-pad", accessibilityHint: "Écris un nombre." });
    expect(screen.getByText("Écris un nombre.")).toBeTruthy();
  });
  // Android selects again at the first layout after the focus (ReactEditText.onLayout), and a figure of the duration is as wide as its
  // digits: with `selectTextOnFocus`, « 20 » became « 0 » (seen on the emulator). There, the selection is asked once, at the focus.
  it("Android: the minutes are selected once, when the field opens, never while they are typed", () => {
    const { Platform, TextInput } = jest.requireActual<typeof RN>("react-native"), os = Platform.OS, picked = jest.fn();
    Object.assign((TextInput as unknown as { prototype: object }).prototype, { setSelection: picked });
    try {
      Platform.OS = "android";
      const Typed = () => { const [v, setV] = useState({ h: "", m: "45", s: "" }); return <DurationField label="Durée" value={v} onChange={(p) => setV((b) => ({ ...b, ...p }))} />; };
      render(<Typed />);
      const m = () => screen.getByTestId("duration-m");
      expect(m().props.selectTextOnFocus).toBeFalsy();
      fireEvent(m(), "focus");
      expect(picked.mock.calls).toEqual([[0, 2]]);
      fireEvent.changeText(m(), "2");
      fireEvent.changeText(m(), "20");
      expect(m().props.value).toBe("20");
      expect(picked).toHaveBeenCalledTimes(1);
    } finally { Platform.OS = os; }
  });
  it("F38: what was done last time is fainter than a typed value and than a secondary text, as on the website", () => {
    render(<><MeasureField label="Distance" unit="km" value="" placeholder="15,8" testID="km" /><DurationField label="Durée" value={{ h: "", m: "", s: "" }} last={{ h: "1", m: "22", s: "" }} onChange={() => {}} /></>);
    for (const id of ["km", "duration-h", "duration-m"]) expect(screen.getByTestId(id).props.placeholderTextColor).toBe(`${colors.tx2}8C`); // 55 %
  });
  it("elsewhere the system selects the minutes by itself", () => {
    render(<DurationField label="Durée" value={{ h: "", m: "45", s: "" }} onChange={() => {}} />);
    expect(screen.getByTestId("duration-m").props.selectTextOnFocus).toBe(true);
  });
  it("the duration is as wide as its digits, typed or waiting: none is cut (F39)", () => {
    // TitanNumber, the aligned digit: 543 thousandths of its size, whatever the digit.
    const width = (id: string) => flat(screen.getByTestId(id)).width as number, digit = textStyles.figureMid.fontSize * 0.543;
    render(<DurationField label="Durée" value={{ h: "1", m: "", s: "" }} onChange={() => {}} />);
    expect(width("duration-h")).toBeGreaterThanOrEqual(digit);
    expect(width("duration-m")).toBeGreaterThanOrEqual(2 * digit);
  });
  it("the ten efforts keep the five names of the charter", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(effortName)).toEqual(["très facile", "très facile", "facile", "facile", "soutenu", "soutenu", "dur", "dur", "maximal", "maximal"]);
  });
  it("the effort is set by a touch, by a drag, and by the actions of a screen reader; it never leaves 1 to 10", () => {
    const change = jest.fn();
    render(<EffortSlider value={null} onChange={change} />);
    const s = screen.getByTestId("effort");
    expect(s.props.accessibilityValue.text).toBe("À régler");
    fireEvent(s, "layout", { nativeEvent: { layout: { width: 332 } } });
    fireEvent(s, "responderGrant", { nativeEvent: { locationX: 16 } });
    fireEvent(s, "responderMove", { nativeEvent: { locationX: 316 } });
    fireEvent(s, "responderMove", { nativeEvent: { locationX: 900 } });
    expect(change.mock.calls.flat()).toEqual([1, 10]);
    change.mockClear();
    screen.rerender(<EffortSlider value={10} onChange={change} />);
    fireEvent(screen.getByTestId("effort"), "accessibilityAction", { nativeEvent: { actionName: "increment" } });
    fireEvent(screen.getByTestId("effort"), "accessibilityAction", { nativeEvent: { actionName: "decrement" } });
    expect(change.mock.calls.flat()).toEqual([9]);
    expect(screen.getByTestId("effort").props.accessibilityValue).toMatchObject({ now: 10, text: "10, maximal" });
  });
  it("a set: its fields and its tick are named with its number", () => {
    const done = jest.fn(), load = jest.fn();
    render(<SeriesRow n={2} last="80 × 7" load="82,5" reps="8" done={false} onDone={done} onLoad={load} />);
    fireEvent.changeText(screen.getByLabelText("Charge de la série 2, en kilos"), "85");
    fireEvent.press(screen.getByRole("checkbox", { name: "Série 2 faite" }));
    expect(load).toHaveBeenCalledWith("85"); expect(done).toHaveBeenCalledWith(true);
    expect(screen.getByLabelText("Répétitions de la série 2").props.value).toBe("8");
  });
  it("with a large text, « last time » goes above the fields instead of being cut", () => {
    scale(2);
    render(<SeriesRow n={1} last="80 × 8" load="" reps="" done={false} onDone={() => {}} />);
    expect(screen.getByText("Dernière fois 80 × 8")).toBeTruthy();
  });
  it("the week says the day, today, and what was done or planned, without relying on colour", () => {
    render(<WeekStrip days={[
      { key: "1", letter: "L", name: "Lundi 21", number: 21, state: "done", family: "force", icon: "sport-weightlifting", detail: "musculation" },
      { key: "2", letter: "M", name: "Mardi 22", number: 22, state: "planned", family: "endurance", detail: "course", today: true }, { key: "3", letter: "M", name: "Mercredi 23", number: 23 }]} />);
    for (const said of ["Lundi 21, fait : musculation", "Mardi 22, aujourd’hui, prévu : course", "Mercredi 23, repos"]) expect(screen.getByLabelText(said)).toBeTruthy();
  });
});

/* Seen on iPhone with the largest text: the full stop of an error alone on its line, and filters touching each other. */
describe("with a very large text", () => {
  const fields = () => render(<FieldRow testID="r"><MeasureField label="Durée" /><MeasureField label="Poids" error="Écris un nombre." /></FieldRow>);
  it("two fields go one under the other, each with the whole width", () => {
    scale(1);
    const small = fields();
    expect(flat(screen.getByTestId("r")).flexDirection).toBe("row");
    small.unmount(); scale(3.571);
    fields();
    expect(flat(screen.getByTestId("r")).flexDirection).toBe("column");
    expect(screen.getByText("Écris un nombre.")).toBeTruthy();
  });
  it("two rows of filters keep the same space between them at any size", () => {
    render(<Chip label="Course" testID="c" />);
    const target = flat(screen.getByTestId("c"));
    expect(Number(target.paddingVertical) * 2 + 40).toBe(target.minHeight);
  });
});

describe("sheet, message, waiting", () => {
  it("a sheet belongs to the native stack: the back gesture closes it; the cross is always there", () => {
    expect(sheetOptions()).toMatchObject({ presentation: "formSheet", sheetAllowedDetents: [0.5, 0.92], sheetCornerRadius: radius.r3, sheetGrabberVisible: true, contentStyle: { backgroundColor: colors.bg1 } });
    expect(sheetOptions(true).sheetAllowedDetents).toBe("fitToContents");
    const close = jest.fn();
    render(<Phone><SheetBody title="Choisir un sport" onClose={close}><Txt>Course</Txt></SheetBody></Phone>);
    fireEvent.press(screen.getByRole("button", { name: "Fermer" }));
    expect(close).toHaveBeenCalledTimes(1);
  });
  /* Seen at 320 × 640 with a text at 200 %: the title and the button take more room than expected, and the button ended 17 points under the edge. */
  it("a sheet of one screen gives up the room of its choices, never the one of its button", () => {
    render(<Phone><SheetBody short local title="Samedi 26 décembre" onClose={() => {}} footer={<Txt>Prévoir</Txt>}><Txt>Course</Txt></SheetBody></Phone>);
    expect(RN.StyleSheet.flatten(screen.getByTestId("sheet").props.style)).toMatchObject({ flexShrink: 1 });
  });
  /* Seen on Android: the system gives the sheet's content its full height, so at half height the main button stayed under the edge. */
  it("at half height, the button of a sheet is on screen on Android; iOS already sizes the content", () => {
    for (const [os, half] of [["android", 920 * (1 - 0.5 / 0.92)], ["ios", 0]] as const) {
      const previous = RN.Platform.OS;
      Object.defineProperty(RN.Platform, "OS", { value: os, configurable: true });
      try {
        let move = (_: { data: { index: number; stable: boolean } }) => {};
        const navigation = { addListener: (name: string, f: typeof move) => { if (name === "sheetDetentChange") move = f; return () => {}; } };
        const view = render(<Phone><NavigationContext.Provider value={navigation as never}><SheetBody title="Choisir" onClose={() => {}} footer={<Button label="Démarrer la séance" />}><Txt>Course</Txt></SheetBody></NavigationContext.Provider></Phone>);
        const below = () => Number(flat(screen.getByTestId("sheet")).paddingBottom ?? 0);
        fireEvent(screen.getByTestId("sheet"), "layout", { nativeEvent: { layout: { height: 920 } } });
        expect(below()).toBeCloseTo(half, 0);
        act(() => move({ data: { index: 1, stable: false } }));
        expect(below()).toBeCloseTo(half, 0);
        act(() => move({ data: { index: 1, stable: true } }));
        expect(below()).toBe(0);
        act(() => move({ data: { index: 0, stable: true } }));
        expect(below()).toBeCloseTo(half, 0);
        view.unmount();
      } finally { Object.defineProperty(RN.Platform, "OS", { value: previous, configurable: true }); }
    }
  });
  /* Seen on iPhone: react-native-svg forgets the transparency of a shape whose colour is inherited, and the icon became a blot. */
  it("the tinted parts of an icon name their colour, so that they stay transparent on iOS", () => {
    render(<Icon name="sport-bouldering" color="#B78CFF" />);
    const tinted = screen.UNSAFE_getAllByType(Path).filter((p) => p.props.fillOpacity);
    expect(tinted).toHaveLength(1);
    expect(tinted[0].props).toMatchObject({ fill: "#B78CFF", fillOpacity: ".22" });
  });
  it("a message stays five seconds, or until its action is used", async () => {
    jest.useFakeTimers();
    const undo = jest.fn();
    const Say = () => { const say = useMessage(); return <Button label="Dire" onPress={() => say({ text: "Séance enregistrée", action: { label: "Annuler", onPress: undo } })} />; };
    render(<Phone><ToastProvider><Say /></ToastProvider></Phone>);
    fireEvent.press(screen.getByText("Dire"));
    await act(async () => { await Promise.resolve(); });
    act(() => { jest.advanceTimersByTime(4900); });
    expect(screen.getByText("Séance enregistrée")).toBeTruthy();
    act(() => { jest.advanceTimersByTime(200); });
    expect(screen.queryByText("Séance enregistrée")).toBeNull();
    fireEvent.press(screen.getByText("Dire"));
    fireEvent.press(screen.getByRole("button", { name: "Annuler" }));
    expect(undo).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Séance enregistrée")).toBeNull();
    jest.useRealTimers();
  });
  it("nothing is drawn for a wait shorter than 300 ms", () => {
    jest.useFakeTimers();
    render(<Skeleton />);
    expect(screen.toJSON()).toBeNull();
    act(() => { jest.advanceTimersByTime(300); });
    expect(screen.getByLabelText("Chargement")).toBeTruthy();
    jest.useRealTimers();
  });
});

it("the components speak the three languages", () => {
  const seen = (["fr", "en", "de"] as const).map((l) => { setLocaleForTests(l); render(<EffortSlider value={7} onChange={() => {}} />); return screen.getByTestId("effort").props.accessibilityValue.text; });
  expect(seen).toEqual(["7, dur", "7, hard", "7, hart"]);
});

it("the address of the demonstration opens the right place, and nothing else does", () => {
  expect(readPlace("titan://demonstration/cercle/graphiques/2")).toEqual({ space: "cercle", view: "graphiques", page: 2 });
  expect(readPlace("qg/feuille")).toEqual({ space: "qg", view: "commandes", sheet: true });
  for (const other of [null, undefined, "", "titan://qg", "titan://demonstration/lune/contenu", "https://titan-app.fr/social?ami=x"]) expect(readPlace(other)).toBeNull();
});

it("the bar of a conversation follows its words, a prepared message included, then it scrolls; a plain field keeps its size", () => {
  const tall = (id: string, height: number) => { fireEvent(screen.getByTestId(id), "contentSizeChange", { nativeEvent: { contentSize: { width: 280, height } } }); return flat(screen.getByTestId(id)); };
  render(<Phone><TextField inline multiline label="Message" testID="talk" value={"Bonjour Elias,\nComment vas-tu ?"} /><TextField multiline label="Note" testID="note" /></Phone>);
  expect(tall("talk", 20).minHeight).toBe(flat(screen.getByTestId("note")).minHeight === 84 ? 52 : 0);
  expect(tall("talk", 118).minHeight).toBe(122);
  expect(tall("talk", 900)).toMatchObject({ minHeight: 176, maxHeight: 176 });
  // Words taken away: it comes back.
  expect(tall("talk", 44).minHeight).toBe(52);
  expect(flat(screen.getByTestId("note")).minHeight).toBe(84);
});
