/* E3 (App Store Review Guideline 1.2, owner decision A7) — « Signaler » and « Bloquer » next to everything another member wrote:
   a name in a list, a Moment, a challenge. One component so every surface behaves the same:
   - « Bloquer » is always offered when the player is known (the server has always accepted blocking any member);
   - « Signaler » is offered while the server flag content_report_v1 is open (the report function exists on the server);
   - with nothing to offer the button is not rendered at all: no dead control.
   The team reads reports within SIGNALEMENT_HEURES (js/core/accords.js, community rules); the reported person is never told. */
import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { StyleSheet } from "react-native";
import { Accords } from "../core";
import { useOwner } from "../data/auth";
import { useServerFlag } from "../data/flags";
import { t } from "../i18n";
import { blockPlayer, CONTENT_REPORT_FLAG, GUILD_REPORT_REASONS, reportClub, reportContent, type ContentReportKind } from "../lib/community";
import { errorMessage } from "../lib/errors";
import { useOnline } from "../lib/network";
import { colors } from "../theme/tokens";
import { Alert } from "./Dialog";
import { Icon } from "./Icon";
import { Tap } from "./Pressable";
import { useToast } from "./Toast";

export type SafetyTarget = {
  /** The player. Without an id (the server did not name this person to us) only the content can be reported. */
  userId?: string | null;
  name: string;
  /** What is reported: the player's name (default) or one of their contents. */
  kind?: ContentReportKind;
  targetId?: string | null;
  /** Where the action was taken, kept with a block for the team (never shown). */
  where: string;
};

/** The server's refusal codes of the report function, in words; anything else is the generic error text. */
function reportError(e: unknown): string {
  const raw = String((e as { message?: string })?.message ?? e ?? "");
  if (raw.includes("CONTENT_NOT_FOUND") || raw.includes("CLUB_NOT_FOUND")) return t("community.safety.reportGone");
  if (raw.includes("CANNOT_REPORT_SELF")) return t("community.safety.reportSelf");
  if (raw.includes("RATE_LIMITED")) return t("community.guildChat.reportLimit");
  return errorMessage(e);
}

/** Opens the two-step dialogs. Returned by usePlayerSafety so a screen with its own menu can add the same entries to it. */
export function usePlayerSafety() {
  const owner = useOwner();
  const online = useOnline();
  const qc = useQueryClient();
  const toast = useToast();
  const canReport = useServerFlag(CONTENT_REPORT_FLAG);

  const report = useCallback((target: SafetyTarget) => {
    const kind = target.kind ?? "profile";
    Alert.alert(kind === "profile" ? t("community.safety.reportTitle", { name: target.name }) : t("community.safety.reportContentTitle"), t("community.safety.reportPrivacy", { h: Accords.SIGNALEMENT_HEURES }), [
      ...GUILD_REPORT_REASONS.map((reason) => ({
        text: t(`community.guildChat.reason.${reason}`),
        onPress: async () => {
          if (!online) return toast({ kind: "warn", title: t("community.common.connectionRequired") });
          try {
            await reportContent(owner, { kind, userId: target.userId, targetId: target.targetId }, reason);
            toast({ kind: "ok", title: t("community.safety.reported") });
          } catch (e) {
            toast({ kind: "err", title: t("community.common.actionFailed"), message: reportError(e) });
          }
        },
      })),
      { text: t("common.cancel"), style: "cancel" as const },
    ]);
  }, [owner, online, toast]);

  const block = useCallback((target: SafetyTarget, onBlocked?: () => void) => {
    const userId = target.userId;
    if (!userId) return;
    Alert.alert(t("community.guildChat.blockTitle", { name: target.name }), t("community.safety.blockText"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("community.guildChat.blockConfirm"),
        style: "destructive",
        onPress: async () => {
          if (!online) return toast({ kind: "warn", title: t("community.common.connectionRequired") });
          try {
            await blockPlayer(owner, userId, target.where);
            toast({ kind: "ok", title: t("community.safety.blocked", { name: target.name }) });
            onBlocked?.();
            // Lists that name this player (friends, Moments, guild, blocked accounts) are read again.
            await qc.invalidateQueries();
          } catch (e) {
            toast({ kind: "err", title: t("community.common.actionFailed"), message: errorMessage(e) });
          }
        },
      },
    ]);
  }, [owner, online, qc, toast]);

  const open = useCallback((target: SafetyTarget, onBlocked?: () => void) => {
    const canBlock = !!target.userId && target.userId !== owner;
    Alert.alert(target.name, undefined, [
      ...(canReport ? [{ text: t("community.guildChat.report"), onPress: () => report(target) }] : []),
      ...(canBlock ? [{ text: t("community.main.block"), style: "destructive" as const, onPress: () => block(target, onBlocked) }] : []),
      { text: t("common.cancel"), style: "cancel" as const },
    ]);
  }, [owner, canReport, report, block]);

  return { owner, canReport, report, block, open };
}

/** The « … » control next to another member's name or content. Renders nothing for one's own content or when no action exists. */
export function PlayerSafetyButton({ target, onBlocked, testID }: { target: SafetyTarget; onBlocked?: () => void; testID?: string }) {
  const safety = usePlayerSafety();
  const self = !!target.userId && target.userId === safety.owner;
  const canBlock = !!target.userId && !self;
  if (self || (!canBlock && !safety.canReport)) return null;
  return (
    <Tap
      onPress={() => safety.open(target, onBlocked)}
      accessibilityLabel={canBlock ? t("community.safety.options", { name: target.name }) : t("community.safety.reportOnly")}
      style={styles.button}
      testID={testID}
    >
      <Icon name="more" size={20} color={colors.tx3} />
    </Tap>
  );
}

/** E3 (E3-12): « Signaler » next to a club and each of its announcements. The club report function is already on the server, so no
    flag is needed; the club's administrators are never told who reported. */
export function ClubReportButton({ clubId, announcementId = null, name, testID }: { clubId: string; announcementId?: string | null; name: string; testID?: string }) {
  const owner = useOwner();
  const online = useOnline();
  const toast = useToast();
  const report = () => Alert.alert(announcementId ? t("community.safety.reportContentTitle") : t("community.safety.reportTitle", { name }), t("community.safety.reportPrivacy", { h: Accords.SIGNALEMENT_HEURES }), [
    ...GUILD_REPORT_REASONS.map((reason) => ({
      text: t(`community.guildChat.reason.${reason}`),
      onPress: async () => {
        if (!online) return toast({ kind: "warn", title: t("community.common.connectionRequired") });
        try {
          await reportClub(owner, clubId, announcementId, reason);
          toast({ kind: "ok", title: t("community.safety.reported") });
        } catch (e) {
          toast({ kind: "err", title: t("community.common.actionFailed"), message: reportError(e) });
        }
      },
    })),
    { text: t("common.cancel"), style: "cancel" as const },
  ]);
  return (
    <Tap onPress={report} accessibilityLabel={announcementId ? t("community.safety.reportOnly") : t("community.safety.reportTitle", { name })} style={styles.button} testID={testID}>
      <Icon name="more" size={20} color={colors.tx3} />
    </Tap>
  );
}

const styles = StyleSheet.create({ button: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" } });
