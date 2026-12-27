/* « waitFor(() => expect(élément).toBeNull()) » repose la question jusqu'à la disparition. Jest écrivait, à chaque « pas encore », toute la structure
   interne de l'écran dans son message : plus d'une seconde par question, et l'attente expirait sur une machine chargée. Voir jest.setup-attentes.js. */
import { act, render, screen } from "@testing-library/react-native";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";

const message = (faire: () => void) => { try { faire(); } catch (e) { return String((e as Error).message); } return null; };

test("un élément encore là : l'échec est court et nomme l'élément", () => {
  render(<View><Text testID="ma-note">Genou</Text></View>);
  const dit = message(() => expect(screen.queryByTestId("ma-note")).toBeNull());
  expect(dit).toMatch(/ma-note/);
  expect(dit).not.toMatch(/_fiber/);
  expect(dit!.length).toBeLessThan(300);
});

test("la règle ne change pas : seul null est null", () => {
  render(<View />);
  expect(null).toBeNull();
  expect(screen.queryByTestId("absente")).toBeNull();
  for (const valeur of [undefined, 0, "", false, {}, []]) { expect(valeur).not.toBeNull(); expect(message(() => expect(valeur).toBeNull())).toMatch(/toBeNull/); }
  expect(message(() => expect({ note: "Genou" }).toBeNull())).toMatch(/Genou/);
  expect(message(() => expect(null).not.toBeNull())).toMatch(/not.*toBeNull/);
});

/* Une animation qui ne finit pas (l'horloge d'un essai est souvent arrêtée), sur une machine qui met 3 ms par image. React attendait, pour
   ranger l'écran, un instant sans mise à jour qui ne venait jamais : l'essai suivant tombait aussi. Deux écrans, car le premier rangé attend
   pendant que le second s'anime encore. */
function SansFin() {
  const [n, setN] = useState(0);
  useEffect(() => {
    let la = true;
    const image = () => { if (la) { setN((x) => x + 1); requestAnimationFrame(image); } };
    requestAnimationFrame(image);
    return () => { la = false; };
  }, []);
  for (const fin = performance.now() + 3; performance.now() < fin;);
  return <Text>{`image ${n}`}</Text>;
}
describe("une animation sans fin", () => {
  const dites = jest.spyOn(console, "error").mockImplementation(() => {});
  afterAll(() => dites.mockRestore());
  test("n'empêche pas de ranger l'écran, même sur une machine lente", () => {
    render(<SansFin />);
    render(<SansFin />);
    expect(screen.getByText(/image/)).toBeTruthy();
  });
  test("n'empêche pas « await act » de finir", async () => {
    render(<SansFin />);
    await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
    expect(screen.getByText(/image [1-9]/)).toBeTruthy();
  });
  test("s'anime toujours à l'essai suivant", async () => {
    render(<SansFin />);
    expect(await screen.findByText(/image [2-9]/)).toBeTruthy();
  });
});
