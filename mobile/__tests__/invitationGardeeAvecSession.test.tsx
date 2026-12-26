/* R10, point 8 : le lien qui a démarré l'application avec une session a déjà été ouvert. Se déconnecter ensuite ne le remet pas en attente.
   Un fichier à part : le lien de démarrage ne se lit qu'une fois par démarrage. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, renderHook } from "@testing-library/react-native";
import { Linking } from "react-native";
import { useInvitationSansSession } from "../src/navigation/invitationGardee";

const turn = () => act(async () => { await new Promise((go) => setTimeout(go, 20)); });

test("started with a session by an invitation, then signed out: nothing waits", async () => {
  jest.spyOn(Linking, "getInitialURL").mockResolvedValue("https://titan-app.fr/social?ami=TN-AB12");
  const { rerender } = renderHook(({ status }: { status: string }) => useInvitationSansSession(status), { initialProps: { status: "loading" } });
  await turn();
  rerender({ status: "signedIn" });
  await turn();
  rerender({ status: "signedOut" });
  await turn();
  expect(await AsyncStorage.getAllKeys()).toEqual([]);
});
