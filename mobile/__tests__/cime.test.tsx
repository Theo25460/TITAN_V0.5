/* F5 : une personne qui n'a pas choisi de portrait a sa montagne, le même dessin que sur le site ; un écran vide montre ce qu'il contiendra. */
import { act, render, screen, within } from "@testing-library/react-native";
import { AmisAVenir, FilAVenir, RecordsAVenir, SeancesAVenir } from "../src/components/AVenir";
import { Avatar } from "../src/components/Avatar";
import { Cime as Dessins } from "../src/core";
import { Face } from "../src/screens/community/parts";

const A = "11111111-1111-4111-8111-111111111111", B = "2f6c1d1e-8a50-4b8e-9d0c-3f1f0a7be201";
const traces = () => screen.UNSAFE_getAllByType("RNSVGPath" as never).map((p) => (p as unknown as { props: { d: string } }).props.d);
beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });
const dessiner = () => act(() => { jest.runAllTimers(); });

test("sans portrait choisi, « scout » compris : la montagne de l'identifiant ; un portrait peint reste", () => {
  for (const id of ["scout", null, undefined, "../x"]) {
    const vue = render(<Avatar id={id} person={A} />);
    dessiner();
    expect(traces()).toEqual(Dessins.dessin(A).formes.map((f) => f.d));
    vue.unmount();
  }
  render(<Avatar id="ranger" person={A} />);
  dessiner();
  expect(screen.queryByTestId("cime")).toBeNull();
});

test("en attendant le dessin, un disque à sa place ; une seconde fois, la montagne est là tout de suite", () => {
  render(<Avatar person={B} size={44} />);
  expect(within(screen.getByTestId("cime")).UNSAFE_queryAllByType("RNSVGPath" as never)).toHaveLength(0);
  dessiner();
  expect(traces().length).toBeGreaterThan(5);
  screen.unmount();
  render(<Avatar person={B} size={44} />);
  expect(traces().length).toBeGreaterThan(5);
});

test("changer de personne change la montagne ; la quitter avant son tour ne dessine rien", () => {
  const vue = render(<Avatar person={A} />);
  dessiner();
  const avant = traces();
  vue.rerender(<Avatar person="33333333-3333-4333-8333-333333333333" />);
  dessiner();
  expect(traces()).not.toEqual(avant);
  const calcul = jest.spyOn(Dessins, "dessin");
  render(<Avatar person="44444444-4444-4444-8444-444444444444" />).unmount();
  dessiner();
  expect(calcul).not.toHaveBeenCalled();
  calcul.mockRestore();
});

test("un visage : le portrait choisi, sinon la montagne, sinon l'initiale", () => {
  const vue = render(<Face id="scout" who={A} name="Léa" />);
  expect(screen.getByTestId("cime")).toBeTruthy();
  vue.rerender(<Face id="scout" name="Léa" />);
  expect(screen.queryByTestId("cime")).toBeNull();
  expect(screen.getByText("L", { includeHiddenElements: true })).toBeTruthy();
});

test("les formes à venir ne se lisent pas ; un chiffre n'y est écrit que sous « Exemple »", () => {
  render(<><SeancesAVenir /><RecordsAVenir noms={["5 km"]} /><FilAVenir moi={A} /><AmisAVenir moi={A} /></>);
  dessiner();
  for (const id of ["seances-a-venir", "records-a-venir", "fil-a-venir", "amis-a-venir"]) {
    expect(screen.queryByTestId(id)).toBeNull();
    expect(screen.getByTestId(id, { includeHiddenElements: true }).props.pointerEvents).toBe("none");
  }
  // Changé exprès : les séances à venir étaient des barres grises, lues comme un chargement sans fin. Elles sont un exemple, et c'est écrit.
  const dits = screen.getAllByText(/./, { includeHiddenElements: true }).map((x) => String(x.props.children).replace(/\s/g, " ")).filter((x) => x.trim());
  expect(dits[0]).toBe("Exemple");
  expect(dits.slice(1)).toEqual(["Course à pied", "Dimanche, 28 min", "5 km", "Musculation en salle", "Vendredi, 45 min", "12 séries", "Natation", "Mercredi, 40 min", "1 500 m", "5 km"]);
  // Des montagnes grises : personne n'est en train de charger.
  const encres = screen.UNSAFE_getAllByType("RNSVGPath" as never).map((p) => (p as unknown as { props: { fill?: { payload?: number } } }).props.fill?.payload).filter((v): v is number => typeof v === "number");
  expect(encres.length).toBeGreaterThan(10);
  for (const v of encres) expect([(v >> 16) & 255, (v >> 8) & 255]).toEqual([v & 255, v & 255]);
});
