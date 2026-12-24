/* The call that lights a beacon (L2, SEA-22): lit elsewhere at the same time, the server answers with a conflict. The adventure is read
   again, nothing is said, and a second call of the same session never leaves by itself. */
import { act, renderHook, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useAdventure, useAdventureAction } from "../src/data/hooks";

const mockRead = jest.fn(async () => ({ owner: "owner-a", revision: 1, campaigns: [] }));
const mockAction = jest.fn(async () => { throw new Error("ADVENTURE_CONFLICT"); });
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a", status: "signedIn" }) }));
jest.mock("../src/data/api", () => ({ ...jest.requireActual("../src/data/api"), fetchAdventure: () => mockRead(), adventureAction: () => mockAction() }));

test("a conflict reads the adventure again and is not tried twice", async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const { result } = renderHook(() => ({ adventure: useAdventure(), action: useAdventureAction() }), { wrapper });
  await waitFor(() => expect(result.current.adventure.data).toBeTruthy());
  const before = mockRead.mock.calls.length;
  await act(async () => { await result.current.action.mutateAsync({ action: "claim", params: { world: "aube", chapter: 1 } }).catch(() => {}); });
  await waitFor(() => expect(mockRead.mock.calls.length).toBe(before + 1));
  expect(mockAction).toHaveBeenCalledTimes(1);
});
