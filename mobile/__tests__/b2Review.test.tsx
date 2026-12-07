/* B2 FF-08: an open check asked by the team, or a measure that can be contested, is said on the QG with a door to the website's Recours
   page; nothing otherwise, and nothing when the server lacks the reads or fails (as on the website). */
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Linking } from "react-native";
import { reviewNotice, VerificationBanner } from "../src/screens/home/VerificationBanner";

const mockRpc = jest.fn();
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: "owner-a" }, access_token: "t" } } }) }, rpc: (...a: unknown[]) => mockRpc(...a) } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a" }));

function answers(map: Record<string, unknown>) {
  mockRpc.mockImplementation((name: string) => {
    const v = map[name];
    const r = v instanceof Error ? { data: null, error: v } : { data: v ?? null, error: null };
    return { setHeader: () => Promise.resolve(r) };
  });
}
function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  return render(<QueryClientProvider client={client}><VerificationBanner /></QueryClientProvider>);
}

test("the notice: an open check first with the website's words, then a suspension, then sessions set aside", () => {
  expect(reviewNotice({ open: 1 }, { account: { suspended: true } })).toEqual({ kind: "verify", text: "Une vérification t’est demandée par l’équipe TITAN. Aucune sanction automatique : lis la demande et réponds.", cta: "Lire et répondre", url: "https://titan-app.fr/recours#verification" });
  expect(reviewNotice({ open: 2 }, null)!.text).toMatch(/^Des vérifications te sont demandées/);
  expect(reviewNotice({ open: 0 }, { account: { suspended: true, banned: false } })!.text).toMatch(/^Ton compte est actuellement suspendu\./);
  expect(reviewNotice(null, { account: { suspended: true, banned: true } })!.text).toMatch(/bloqué/);
  const one = reviewNotice(null, { account: { suspended: false }, excludedSessions: [{ id: "s1" }] })!;
  expect(one.text).toMatch(/^Une de tes séances est mise à l’écart des classements et des défis le temps d’une vérification\. Rien n’est supprimé\./);
  expect(one.cta).toBe("Voir et contester");
  expect(one.url).toBe("https://titan-app.fr/recours");
  const appealed = reviewNotice(null, { excludedSessions: [{ id: "s1", hasOpenAppeal: true }, { id: "s2", hasOpenAppeal: true }] })!;
  expect(appealed.text).toMatch(/^2 de tes séances sont mises à l’écart.*Recours en cours/);
  expect(reviewNotice({ open: 0 }, { account: { suspended: false }, excludedSessions: [] })).toBeNull();
  expect(reviewNotice(null, null)).toBeNull();
});

test("an open check is said on the QG and opens the website's Recours page at the check", async () => {
  const open = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
  answers({ titan_my_verification_requests_v1: { open: 1, requests: [] }, titan_my_review_state_v1: { account: { suspended: false }, excludedSessions: [] } });
  show();
  expect((await screen.findByTestId("qg-review-text")).props.children).toMatch(/Une vérification t’est demandée/);
  expect(screen.getByTestId("qg-review").props.accessibilityRole).toBe("alert");
  fireEvent.press(screen.getByTestId("qg-review-open"));
  expect(open).toHaveBeenCalledWith("https://titan-app.fr/recours#verification");
  open.mockRestore();
});

test("a server without the check still tells a session set aside; a server without either says nothing", async () => {
  answers({ titan_my_verification_requests_v1: new Error("Could not find the function"), titan_my_review_state_v1: { account: { suspended: false }, excludedSessions: [{ id: "s1" }] } });
  const view = show();
  expect((await screen.findByTestId("qg-review-text")).props.children).toMatch(/Une de tes séances est mise à l’écart/);
  view.unmount();
  answers({ titan_my_verification_requests_v1: new Error("x"), titan_my_review_state_v1: new Error("y") });
  show();
  await waitFor(() => expect(mockRpc).toHaveBeenCalledWith("titan_my_review_state_v1", {}));
  await new Promise((r) => setTimeout(r, 50));
  expect(screen.queryByTestId("qg-review")).toBeNull();
});

test("nothing open and nothing set aside: no notice", async () => {
  answers({ titan_my_verification_requests_v1: { open: 0, requests: [] }, titan_my_review_state_v1: { account: { suspended: false }, excludedSessions: [] } });
  show();
  await waitFor(() => expect(mockRpc).toHaveBeenCalledWith("titan_my_verification_requests_v1", {}));
  await new Promise((r) => setTimeout(r, 50));
  expect(screen.queryByTestId("qg-review")).toBeNull();
});
