/* « waitFor(() => expect(élément).toBeNull()) » repose la question jusqu'à la disparition. Jest écrivait, à chaque « pas encore », toute la structure
   interne de l'écran dans son message : plus d'une seconde par question, et l'attente expirait sur une machine chargée. Voir jest.setup-attentes.js. */
import { render, screen } from "@testing-library/react-native";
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
