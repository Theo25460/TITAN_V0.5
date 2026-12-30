/* What the administration announces, on the phone: read once an hour at most, kept without a network, in the bell without its dot, and one
   line on the day of a maintenance. Same rule as the website (tests/annonces.test.mjs). */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { NavigationContext } from "@react-navigation/native";
import { Linking } from "react-native";
import { AnnonceBanner } from "../src/components/AnnonceBanner";
import { annonces, cacherAnnonces, oublierAnnoncesPourLesEssais, relireAnnonces } from "../src/data/annonces";
import { inboxItems } from "../src/data/inbox";
import { setLocaleForTests } from "../src/i18n";
import { ouvrirPageDeTitan } from "../src/lib/pageDeTitan";

let mockOnline = true, mockLues = 0, mockReponse: { data: unknown; error: unknown } = { data: [], error: null };
jest.mock("../src/lib/network", () => ({ isOnline: () => mockOnline, useOnline: () => mockOnline, onReconnect: () => () => undefined }));
jest.mock("../src/lib/supabase", () => ({ supabase: { from: () => { mockLues++; const q: Record<string, unknown> = { limit: async () => mockReponse }; for (const k of ["select", "eq", "order"]) q[k] = () => q; return q; } } }));

const ligne = (o = {}) => ({ id: "a", title: "Mise à jour", message: "Les nouveautés du mois.", type: "info", placement: "all", starts_at: new Date(Date.now() - 60_000).toISOString(), is_active: true, ...o });
const TRAVAUX = ligne({ id: "m", type: "maintenance", placement: "mailbox", title: "Coupure ce soir", message: "Dix minutes, vers 22 h.", translations: { de: { title: "Pause heute Abend", message: "Zehn Minuten." } } });
beforeEach(async () => { await AsyncStorage.clear(); oublierAnnoncesPourLesEssais(); mockOnline = true; mockLues = 0; mockReponse = { data: [ligne()], error: null }; setLocaleForTests("fr"); });

test("one read an hour; a failure and a closed network keep the last ones; the village closed, nothing stays", async () => {
  await relireAnnonces(); await relireAnnonces();
  expect(mockLues).toBe(1);
  expect(annonces("fr")).toMatchObject([{ titre: "Mise à jour", cloche: true, boite: false }]);
  oublierAnnoncesPourLesEssais(); mockOnline = false;
  await relireAnnonces();
  expect(annonces("fr")).toHaveLength(1);
  cacherAnnonces();
  expect(annonces("fr")).toEqual([]);
  oublierAnnoncesPourLesEssais(); await AsyncStorage.clear(); mockOnline = true; mockReponse = { data: null, error: { code: "500" } };
  await relireAnnonces();
  expect(annonces("fr")).toEqual([]);
});
test("the bell: a maintenance first, the news last, and neither puts the dot; what is only for the mailbox is not there", () => {
  const la = inboxItems({ owner: "a", annonces: annonces("fr", [ligne(), TRAVAUX, ligne({ id: "b", placement: "mailbox" })]), social: { requests_in: [{ id: "f", name: "Ana", at: "2026-12-01T00:00:00Z", avatar: "" }] } as never });
  expect(la.map((i) => i.id)).toEqual(["annonce/m", "friend-f", "annonce/a"]);
  expect(la.filter((i) => i.waits).map((i) => i.id)).toEqual(["friend-f"]);
});
test("the day of a maintenance, one line leads to the bell; the other days, and for anything else, no line", () => {
  const navigate = jest.fn(), vue = () => render(<NavigationContext.Provider value={{ navigate } as never}><AnnonceBanner /></NavigationContext.Provider>);
  act(() => oublierAnnoncesPourLesEssais([ligne()]));
  vue();
  expect(screen.queryByTestId("annonce-bandeau")).toBeNull();
  act(() => oublierAnnoncesPourLesEssais([TRAVAUX]));
  expect(screen.getByText("Coupure ce soir")).toBeTruthy();
  fireEvent.press(screen.getByTestId("annonce-bandeau"));
  expect(navigate).toHaveBeenCalledWith("Inbox");
  act(() => setLocaleForTests("de"));
  expect(screen.getByText("Pause heute Abend")).toBeTruthy();
});
test("a page of TITAN opens its screen; the website opens for the others", () => {
  const navigate = jest.fn(), openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
  ouvrirPageDeTitan({ navigate }, "/adventure"); ouvrirPageDeTitan({ navigate }, "/titan-plus"); ouvrirPageDeTitan({ navigate }, "/constructor");
  expect(navigate.mock.calls).toEqual([["Tabs", { screen: "Adventure" }], ["TitanPlus"]]);
  expect(openURL).toHaveBeenCalledWith(expect.stringMatching(/^https:\/\/[^/]+\/constructor$/));
});
