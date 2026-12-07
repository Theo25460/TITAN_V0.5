/* Invitations that a non-user can follow (AUD-11/AUD-12). A shared code always travels with an https link to the website's
   community page: with the app installed and the App Link verified, Android opens TITAN on the right tab with the code filled in;
   otherwise the website opens with the same code pre-filled. The code stays in the text too, so a copied message still works.
   Nothing here grants anything: the server still checks the code, consent ("Profil trouvable") and blocks. */

import { t } from "../i18n";

export const INVITE_ORIGIN = "https://titan-app.fr";

const FRIEND_CODE = /^TN-[A-Z0-9]{4,10}$/;
const GUILD_CODE = /^G-[A-Z0-9]{4,10}$/;

const clean = (raw: unknown) => (typeof raw === "string" ? raw.trim().toUpperCase() : "");

export const isFriendCode = (raw: unknown) => FRIEND_CODE.test(clean(raw));
export const isGuildCode = (raw: unknown) => GUILD_CODE.test(clean(raw));

export function friendInviteUrl(code: string): string {
  return `${INVITE_ORIGIN}/social?ami=${encodeURIComponent(clean(code))}`;
}

export function guildInviteUrl(code: string): string {
  return `${INVITE_ORIGIN}/social?guilde=${encodeURIComponent(clean(code))}`;
}

export function friendInviteMessage(code: string): string {
  return t("community.share.friend", { url: friendInviteUrl(code), code: clean(code) });
}

export function guildInviteMessage(name: string, code: string): string {
  return name.trim()
    ? t("community.share.guildNamed", { name: name.trim(), url: guildInviteUrl(code), code: clean(code) })
    : t("community.share.guild", { url: guildInviteUrl(code), code: clean(code) });
}

export type InviteParams = { ami?: string; guilde?: string; invitation?: string; defi?: string };

/* Social lot A: a personal one-use invitation link. It works while the inviter stays private (not findable); the person who opens it
   sees who invites them once signed in, then accepts or ignores. The token is 64 hex characters; only its hash is stored server-side. */
const INVITATION = /^[0-9a-f]{64}$/;
export const isInvitationToken = (raw: unknown) => typeof raw === "string" && INVITATION.test(raw.trim().toLowerCase());

export function friendLinkUrl(token: string): string {
  return `${INVITE_ORIGIN}/social?invitation=${encodeURIComponent(token.trim().toLowerCase())}`;
}

export function friendLinkMessage(token: string): string {
  return t("community.share.friendLink", { url: friendLinkUrl(token) });
}

/** Reads the parameters of an opened link: only a well-formed code or token is kept, anything else is ignored. */
export function parseInvite(params: unknown): { friend: string | null; guild: string | null; invitation: string | null; challenge: string | null } {
  const p = (params && typeof params === "object" ? params : {}) as Record<string, unknown>;
  return {
    friend: isFriendCode(p.ami) ? clean(p.ami) : null,
    guild: isGuildCode(p.guilde) ? clean(p.guilde) : null,
    invitation: isInvitationToken(p.invitation) ? String(p.invitation).trim().toLowerCase() : null,
    // V1.8.1: a challenge or Grande Cordée link (https://titan-app.fr/defi?t=…) arrives as ?defi=<token>. Same 64-hex shape.
    challenge: isInvitationToken(p.defi) ? String(p.defi).trim().toLowerCase() : null,
  };
}

/** AUD-22: the website's public challenge page shows the rules, then sign-in and « Rejoindre ». The token is one-use. */
export function challengeInviteUrl(token: string): string {
  return `${INVITE_ORIGIN}/defi?t=${encodeURIComponent(token)}`;
}

export function challengeInviteMessage(title: string, token: string): string {
  return t("community.share.challenge", { title: title.trim() || t("community.share.challengeDefault"), url: challengeInviteUrl(token) });
}
