/* Preview only: a signed-in account, or signed out when the URL asks for an auth screen. */
import { OWNER } from "../state";
import type { ReactNode } from "react";
import { previewState } from "../state";

const noop = async () => {};
export function useAuth() {
  const signedOut = previewState.signedOut;
  return {
    owner: signedOut ? null : OWNER,
    email: "athlete@titan-app.fr",
    status: signedOut ? "signedOut" : "signedIn",
    /** The visitor who tries TITAN without an account (preview/ResultCases.ts). */
    isDiscovery: previewState.visitor,
    notice: null,
    clearNotice() {},
    signIn: noop,
    signUp: async () => ({ needsConfirmation: true }),
    signOut: noop,
    resetPassword: noop,
    resendConfirmation: noop,
    updatePassword: noop,
  } as const;
}
export function useOwner(): string {
  return OWNER;
}
export function AuthProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
