/* Authentication with the same Supabase accounts as titan-app.fr. The session (access + refresh token) is kept in the
   Android Keystore or the iOS Keychain; switching or losing the account clears every cached view of the previous one. */
import type { Session } from "@supabase/supabase-js";
import { Linking } from "react-native";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { SITE_URL } from "../lib/config";
import { toAppError } from "../lib/errors";
import { t } from "../i18n";
import { createReturnWatch, exchange, googleNoReturn, googleOffered, parseCallback, startGoogle, watchAppState } from "../lib/googleAuth";
import { isOnline } from "../lib/network";
import { NOM_PROVISOIRE } from "../lib/nom";
import { oublierTelephone } from "../lib/avis";
import { forgetAccountCache } from "../lib/storage";
import { supabase } from "../lib/supabase";
import { Accords, type AgeBand } from "../core";
import { holdAccount, loadAnswer } from "./accords";
import { createProfile, fetchProfile } from "./api";
import { setCoverage } from "./historyCoverage";
import { readLogsCache } from "./logsCache";
import { loadQueue } from "./queue";
import { queryClient } from "./queryClient";
import { cancelReminders } from "../lib/reminders";

type Status = "loading" | "signedOut" | "signedIn";
type AccountTransition = { owner: string | null; session: Session | null; preparing: boolean };

type AuthValue = {
  status: Status;
  session: Session | null;
  owner: string | null;
  email: string | null;
  notice: string | null;
  clearNotice(): void;
  signIn(email: string, password: string): Promise<void>;
  signInWithGoogle(): Promise<void>;
  signUp(name: string, email: string, password: string, age: AgeBand): Promise<{ needsConfirmation: boolean }>;
  /** AUD-20: true for a discovery account (Supabase anonymous sign-in) that has not been saved with an e-mail yet. */
  isDiscovery: boolean;
  startDiscovery(): Promise<void>;
  /** Turns the discovery account into a regular one: same id, same sessions and progress. Supabase confirms the e-mail. */
  saveDiscovery(name: string, email: string, password: string, age: AgeBand): Promise<{ needsConfirmation: boolean }>;
  resendConfirmation(email: string): Promise<void>;
  resetPassword(email: string): Promise<void>;
  updatePassword(password: string): Promise<void>;
  signOut(opts?: { forget?: boolean }): Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

export function useAuth() {
  const v = useContext(AuthContext);
  if (!v) throw new Error("useAuth outside AuthProvider");
  return v;
}
/** The signed-in account id. Screens under the main navigator always have one. */
export function useOwner(): string {
  const { owner } = useAuth();
  if (!owner) throw new Error("No signed-in account");
  return owner;
}

/** Prepares the device for an account: its own queue, its cached journal, nothing from another account. */
async function enterAccount(owner: string | null, previous: string | null) {
  if (previous && previous !== owner) {
    queryClient.removeQueries({ predicate: (q) => q.queryKey[1] === previous });
  }
  await loadQueue(owner);
  if (owner) {
    await loadAnswer(owner);
    const cached = await readLogsCache(owner);
    if (cached && !queryClient.getQueryData(["logs", owner])) {
      setCoverage(owner, cached.coverage);
      queryClient.setQueryData(["logs", owner], cached.logs, { updatedAt: cached.savedAt });
    }
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [notice, setNotice] = useState<string | null>(null);
  const account = useRef<AccountTransition | null>(null);
  const explicitSignOut = useRef(false);

  const apply = useCallback(async (next: Session | null) => {
    const owner = next?.user.id ?? null;
    const previous = account.current;
    holdAccount(next?.user ?? null);
    if (previous?.owner === owner) {
      previous.session = next;
      if (!previous.preparing) setSession(next);
      return;
    }

    const transition = { owner, session: next, preparing: true };
    account.current = transition;
    const current = () => account.current === transition;
    setSession(null);
    setStatus(owner ? "loading" : "signedOut");
    try {
      await enterAccount(owner, previous?.owner ?? null);
      if (!current()) return;
    } catch {
      if (!current()) return;
      // The unread queue refuses new writes, protecting the existing sessions.
      setNotice(t("auth.notice.storage"));
    }
    if (owner && isOnline()) {
      // First connection of a brand-new account: create its profile row through the server function.
      try {
        const profile = await fetchProfile(owner);
        if (!current()) return;
        if (!profile) {
          const meta = transition.session?.user.user_metadata ?? {};
          await createProfile(owner, String(meta.username || meta.full_name || "Agent").slice(0, 24));
        } else if (profile.is_suspended) {
          setNotice(profile.suspension_reason || t("auth.notice.suspended"));
          explicitSignOut.current = true;
          await supabase.auth.signOut();
          return;
        } else queryClient.setQueryData(["profile", owner], profile);
      } catch {
        // Offline start: the cached profile is used; the next sync confirms it.
      }
    }
    if (!current()) return;
    transition.preparing = false;
    setSession(transition.session);
    setStatus(owner ? "signedIn" : "signedOut");
  }, []);

  useEffect(() => {
    let alive = true;
    let receivedLiveEvent = false;
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      // The subscription provides the initial session. A late initial read must never undo a live auth event.
      if (event === "INITIAL_SESSION" && receivedLiveEvent) return;
      if (event !== "INITIAL_SESSION") receivedLiveEvent = true;
      if (event === "SIGNED_OUT" && account.current?.owner && !explicitSignOut.current) setNotice(t("auth.notice.expired"));
      if (event === "SIGNED_OUT") explicitSignOut.current = false;
      // Never call Supabase inside this callback (documented deadlock): defer the work.
      setTimeout(() => {
        if (alive) apply(next);
      }, 0);
    });
    return () => {
      alive = false;
      account.current = null;
      data.subscription.unsubscribe();
    };
  }, [apply]);

  // One Google attempt at a time is watched: back in the app without the callback = told, never silent (V12-03).
  const googleWatch = useRef<ReturnType<typeof createReturnWatch> | null>(null);
  if (!googleWatch.current) googleWatch.current = createReturnWatch({ onMissing: () => setNotice(googleNoReturn()) });
  useEffect(() => (googleOffered() ? watchAppState(googleWatch.current!) : undefined), []);

  // The browser comes back with titan://auth-callback?code=…: the code becomes a session (a failure is told, never silent).
  useEffect(() => {
    if (!googleOffered()) return;
    let alive = true;
    const handled = new Set<string>();
    const handle = async (url: string | null) => {
      const cb = parseCallback(url);
      if (!cb || !url || handled.has(url)) return;
      googleWatch.current?.received();
      // getInitialURL and the event listener can receive the same redirect.
      handled.add(url);
      try {
        if ("error" in cb) throw new Error(cb.error);
        const tokens = await exchange(cb.code);
        const { error } = await supabase.auth.setSession(tokens);
        if (error) throw error;
      } catch (e) {
        if (alive) setNotice(t("auth.notice.googleFailed", { reason: toAppError(e).message }));
      }
    };
    Linking.getInitialURL().then(handle).catch(() => {});
    const sub = Linking.addEventListener("url", ({ url }) => { handle(url); });
    return () => { alive = false; sub.remove(); };
  }, []);

  const value = useMemo<AuthValue>(
    () => ({
      status,
      session,
      owner: session?.user.id ?? null,
      email: session?.user.email ?? null,
      isDiscovery: Boolean((session?.user as { is_anonymous?: boolean } | undefined)?.is_anonymous),
      notice,
      clearNotice: () => setNotice(null),
      async signIn(email, password) {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
        if (error) throw new Error(toAppError(error).message);
      },
      async signInWithGoogle() {
        try { await startGoogle(); googleWatch.current?.start(); } catch (e) { throw new Error(toAppError(e).message); }
      },
      async signUp(name, email, password, age) {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim().toLowerCase(),
          password,
          options: { emailRedirectTo: `${SITE_URL}/onboarding`, data: { full_name: name.trim(), username: name.trim(), ...Accords.declarerAge(age), ...Accords.accepterConditions() } },
        });
        if (error) {
          const { code, message } = toAppError(error);
          // EMAIL_UNAVAILABLE: the sign-up screen names the ways in that need no e-mail (audit 05, F2).
          throw Object.assign(new Error(message), { code });
        }
        return { needsConfirmation: !data.session };
      },
      async startDiscovery() {
        const { error } = await supabase.auth.signInAnonymously({ options: { data: { username: NOM_PROVISOIRE } } });
        if (error) throw new Error(/disabled/i.test(error.message) ? t("auth.notice.discoveryClosed") : toAppError(error).message);
      },
      async saveDiscovery(name, email, password, age) {
        const { data, error } = await supabase.auth.updateUser(
          { email: email.trim().toLowerCase(), password, data: { full_name: name.trim(), username: name.trim(), ...Accords.declarerAge(age) } },
          { emailRedirectTo: `${SITE_URL}/onboarding` },
        );
        if (error) throw new Error(toAppError(error).message);
        return { needsConfirmation: !data.user?.email_confirmed_at };
      },
      async resendConfirmation(email) {
        const { error } = await supabase.auth.resend({ type: "signup", email: email.trim().toLowerCase(), options: { emailRedirectTo: `${SITE_URL}/onboarding` } });
        if (error) throw new Error(toAppError(error).message);
      },
      async resetPassword(email) {
        // The link opens the website page that sets the new password; the same password then works in the app.
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: `${SITE_URL}/update-password` });
        if (error) throw new Error(toAppError(error).message);
      },
      async updatePassword(password) {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw new Error(toAppError(error).message);
      },
      async signOut({ forget = false } = {}) {
        const owner = session?.user.id;
        if (!owner) return;
        if (account.current?.owner === owner) {
          const { data } = await supabase.auth.getSession();
          if (account.current?.owner === owner && data.session?.user.id === owner) {
            explicitSignOut.current = true;
            // N8: this phone stops receiving the notices of this account, said while its session still answers.
            // A slow network never holds a person who leaves.
            await Promise.race([oublierTelephone(owner).catch(() => {}), new Promise((ok) => setTimeout(ok, 3000))]);
            await supabase.auth.signOut({ scope: "local" });
          }
        }
        queryClient.removeQueries({ predicate: (q) => q.queryKey[1] === owner });
        // AUD-18: the reminders were planned for this account; the next person on this phone must not receive them.
        await cancelReminders();
        // Unsent sessions stay on the device for this account unless the account itself is deleted.
        await forgetAccountCache(owner, { keepQueue: !forget });
      },
    }),
    [status, session, notice],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
