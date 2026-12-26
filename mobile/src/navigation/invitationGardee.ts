import { getStateFromPath, NavigationContainerRefContext } from "@react-navigation/native";
import { useContext, useEffect } from "react";
import { Linking } from "react-native";
import { parseInvite, type InviteParams } from "../lib/invite";
import { readJSON, remove, writeJSON } from "../lib/storage";
import { linking } from "./linking";

/* R10: a person who opens an invitation without a session finds it again after signing in. The signed-out screens have no Communauté, so the
   navigation drops the link: it waits here, on this phone only, seven days at most like on the website (js/app/invitation.js), and is erased
   once used. Only the code of the invitation is kept, never the address. */
const KEY = "titan.invitation-waiting.v1";
export const DUREE = 7 * 86400000;
type Gardee = { params: InviteParams; at: number };

/** What parseInvite recognises, under the names the Communauté screen reads; null when there is no invitation. */
function codes(params: unknown): InviteParams | null {
  const { friend, guild, invitation, challenge } = parseInvite(params);
  const kept: InviteParams = { ...(friend && { ami: friend }), ...(guild && { guilde: guild }), ...(invitation && { invitation }), ...(challenge && { defi: challenge }) };
  return Object.keys(kept).length ? kept : null;
}

/** The invitation carried by an opened link, read with the same routes as a signed-in person's (linking.ts). */
function invitationDe(url: string | null): InviteParams | null {
  const prefix = (linking.prefixes as string[]).find((p) => url?.startsWith(p));
  if (!url || !prefix) return null;
  let route = linking.getStateFromPath!(url.slice(prefix.length), linking.config as never)?.routes.at(-1);
  while (route?.state) route = (route.state as NonNullable<ReturnType<typeof getStateFromPath>>).routes.at(-1);
  return route?.name === "Community" ? codes(route.params) : null;
}

/** The link that started the application is looked at once per start: with a session it has already been opened. */
let demarrageLu = false;

/** Signed out: an invitation that opens the application, or arrives while it runs, waits for the sign-in. */
export function useInvitationSansSession(status: string) {
  useEffect(() => {
    if (status === "loading") return;
    const signedOut = status === "signedOut";
    const garder = (url: string | null) => {
      const params = signedOut ? invitationDe(url) : null;
      if (params) void writeJSON(KEY, { params, at: Date.now() } satisfies Gardee).catch(() => {});
    };
    if (!demarrageLu) {
      demarrageLu = true;
      Linking.getInitialURL().then(garder).catch(() => {});
    }
    if (!signedOut) return;
    const sub = Linking.addEventListener("url", ({ url }) => garder(url));
    return () => sub.remove();
  }, [status]);
}

/** Signed in: opens Communauté on the invitation that waited, with Accueil behind, as the link itself would have. Mounted next to the
    navigator, so that the container already listens to it. */
export function InvitationGardee() {
  const container = useContext(NavigationContainerRefContext);
  useEffect(() => {
    let alive = true;
    void readJSON<Gardee | null>(KEY, null).then((kept) => {
      if (!alive || !kept) return;
      const age = Date.now() - kept.at, params = age >= 0 && age <= DUREE ? codes(kept.params) : null;
      if (params) container?.resetRoot(linking.getStateFromPath!(`/communaute?${Object.entries(params).map(([k, v]) => `${k}=${v}`).join("&")}`, linking.config as never) as never);
      return remove(KEY);
    }).catch(() => {});
    return () => { alive = false; };
  }, [container]);
  return null;
}
