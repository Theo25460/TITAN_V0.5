/* Beaucoup de suites figent l'heure et gardent les vraies minuteries. Une animation lit l'heure pour savoir quand finir : figée, elle ne finissait
   jamais et redessinait à chaque tour ; sur une machine lente, le nettoyage d'un essai attendait soixante secondes pour rien. Voir
   jest.setup-attentes.js. */
import { act, render, screen, waitFor } from "@testing-library/react-native";
import { StyleSheet, View } from "react-native";
import { CountUp } from "../src/components/Motion";
import { ProgressBar } from "../src/components/Progress";

const SOIR = new Date(2026, 11, 24, 21);
beforeAll(() => {
  jest.useFakeTimers({ now: SOIR, doNotFake: ["nextTick", "setImmediate", "clearImmediate", "setTimeout", "clearTimeout", "setInterval", "clearInterval", "queueMicrotask", "requestAnimationFrame", "cancelAnimationFrame", "performance", "hrtime"] });
});
afterAll(() => { jest.useRealTimers(); });

/** La largeur affichée par la barre, lue sur la vue elle-même. */
const largeur = () => { const barre = screen.toJSON() as unknown as { children: { props: { style: object } }[] }; return (StyleSheet.flatten(barre.children[0]!.props.style) as { width?: string }).width; };

test("heure figée : une barre arrive à sa valeur, puis ne redessine plus", async () => {
  const image = jest.spyOn(globalThis, "requestAnimationFrame");
  render(<ProgressBar value={0.4} />);
  await waitFor(() => expect(largeur()).toBe("40%"));
  const demandees = image.mock.calls.length;
  await act(async () => { await new Promise((fin) => setTimeout(fin, 60)); });
  expect(image.mock.calls.length).toBe(demandees);
  image.mockRestore();
});

test("heure figée : un nombre qui monte arrive à sa valeur", async () => {
  render(<View><CountUp value={120} delay={0} format={(n) => `${n} XP`} /></View>);
  expect(await screen.findByText("120 XP")).toBeTruthy();
});

test("l'heure lue par l'application reste figée", async () => {
  await act(async () => { await new Promise((fin) => requestAnimationFrame(fin)); });
  expect(Date.now()).toBe(SOIR.getTime());
  expect(new Date().getTime()).toBe(SOIR.getTime());
});
