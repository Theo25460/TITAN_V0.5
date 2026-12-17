import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Linking, View } from "react-native";
import { IOS_ADS_BUILD } from "../../ads/iosAdIds";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Icon } from "../../components/Icon";
import { Screen } from "../../components/Screen";
import { T } from "../../components/Text";
import { fetchMyPlan, fetchProfile } from "../../data/api";
import { useAuth, useOwner } from "../../data/auth";
import { keys, useProfile } from "../../data/hooks";
import { t, useLocale } from "../../i18n";
import type { MessageKey } from "../../i18n/messages";
import { appleRead, appleMessageFor, buyApple, IOS_PLANS, loadAppleOffers, loadCurrentAppleProduct, manageInAppStore, restoreApple, type AppleOffer } from "../../lib/appleBilling";
import { SITE_URL } from "../../lib/config";
import { BillingError, FREE_PLAN, mentionsAds, visiblePerks } from "../../lib/playBilling";
import { supabase } from "../../lib/supabase";
import { localizedWebUrl } from "../../lib/webHub";
import { colors } from "../../theme/tokens";

const PERKS: Record<string, MessageKey[]> = {
  free: ["settings.plus.freePerk1", "settings.plus.freePerk2", "settings.plus.freePerk3", "settings.plus.freePerk4"],
  titan_plus: ["settings.plus.plusPerk1", "settings.plus.plusPerk2", "settings.plus.noAds"],
  coach: ["settings.plus.coachPerk1", "settings.plus.forYou", "settings.plus.noAds", "settings.plus.coachPerk4"],
  coach_pro: ["settings.plus.proPerk1", "settings.plus.forYou", "settings.plus.noAds", "settings.plus.proPerk4"],
};
const TAGLINES: Record<string, MessageKey> = { titan_plus: "settings.plus.plusTagline", coach: "settings.plus.coachTagline", coach_pro: "settings.plus.proTagline" };
/** A perk that talks about ads is only shown by a build that can show ads: a build without ads never sells "no ads". */
const perksOf = (plan: string, perks: readonly string[]) => perks.map((p, i) => ({ p, i })).filter(({ p }) => visiblePerks([p], IOS_ADS_BUILD).length > 0).map(({ p, i }) => (PERKS[plan]?.[i] ? t(PERKS[plan][i]!) : p));

/** E3 (owner decision A1; App Store rules 3.1.1, 3.1.2 and 3.1.3(b)) — TITAN+, Coach and Coach Ultra sold through the App Store.
    Prices and periods come from StoreKit; the access is granted by our server once it has verified the purchase with Apple.
    The page carries what Apple requires next to an auto-renewable subscription: name, price per period, renewal terms, "Restore
    purchases", and working links to the terms of use and the privacy policy. It names no other store and links to no other way to pay.
    An account whose plan was bought elsewhere keeps it here (multiplatform service) and is told to manage it where it was bought. */
export function TitanPlusIos({ onSaveAccount }: { onSaveAccount?: () => void } = {}) {
  useLocale();
  const owner = useOwner();
  // A discovery account (anonymous sign-in) cannot hold a subscription: it is saved with an e-mail first (the server refuses it too).
  const discovery = useAuth().isDiscovery;
  const qc = useQueryClient();
  const profile = useProfile().data;
  const [offers, setOffers] = useState<AppleOffer[] | null>(null);
  /** undefined = not known yet or unreadable; null = this Apple account holds no TITAN subscription. */
  const [current, setCurrent] = useState<string | null>();
  const [busy, setBusy] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [feedbackAt, setFeedbackAt] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [plan, setPlan] = useState<{ own: boolean; viaCoach: boolean } | null>(null);
  const seatOnly = plan?.own === false && plan.viaCoach;
  const alive = useRef(true);
  const actionRunning = useRef(false);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  const refresh = useCallback(() => qc.invalidateQueries({ queryKey: keys.profile(owner) }), [qc, owner]);
  const accessToken = async () => {
    const { data: { session } } = await appleRead(supabase.auth.getSession(), "AUTH");
    return alive.current && session?.user.id === owner ? session.access_token : null;
  };

  const refreshStorePlan = useCallback(async () => {
    try {
      const product = await loadCurrentAppleProduct(owner);
      if (alive.current) setCurrent(product);
    } catch (e) {
      if (!alive.current) return;
      setCurrent(undefined);
      setNote(appleMessageFor(e));
    }
  }, [owner]);

  useEffect(() => {
    if (!profile?.is_elite) { setPlan(null); return; }
    let live = true;
    fetchMyPlan(owner)
      .then((p) => live && alive.current && setPlan({ own: p.own, viaCoach: p.viaCoach }))
      .catch(() => live && alive.current && setPlan(null));
    return () => { live = false; };
  }, [owner, profile?.is_elite, attempt]);

  useEffect(() => {
    let live = true;
    setOffers(null);
    setCurrent(undefined);
    loadAppleOffers()
      .then(async (o) => {
        if (!live) return;
        if (o.length) await refreshStorePlan();
        if (live) setOffers(o);
      })
      .catch(() => {
        if (live) { setOffers([]); setNote(t("settings.ios.storeUnreachable")); }
      });
    return () => { live = false; };
  }, [refreshStorePlan, attempt]);

  function retryStore() {
    setFeedbackAt(null);
    setNote(null);
    setAttempt((n) => n + 1);
    void refresh();
  }

  function start(action: string) {
    if (actionRunning.current) return false;
    actionRunning.current = true;
    setFeedbackAt(action);
    setBusy(action);
    setNote(null);
    return true;
  }
  function stop() {
    actionRunning.current = false;
    if (alive.current) setBusy(null);
  }

  function showPurchaseError(o: AppleOffer, error: unknown) {
    if (!alive.current) return;
    const message = appleMessageFor(error);
    setNote(message);
    // The tapped button may be at the bottom edge of the iPad compatibility window.
    Alert.alert(o.name, message);
  }

  async function subscribe(o: AppleOffer) {
    if (!start(o.id)) return;
    try {
      if (current === undefined || !profile) throw new BillingError("CHECKOUT_UNAVAILABLE");
      if (current === null) {
        if (!(await accessToken())) throw new BillingError("AUTH");
        const fresh = await fetchProfile(owner);
        // A plan of the account's own (bought anywhere, or offered) leaves nothing new to buy here; a seat included by a coach does not.
        const freeOrSeat = fresh && !fresh.is_suspended && (fresh.is_elite === false || (fresh.is_elite === true && !(await fetchMyPlan(owner)).own));
        if (!freeOrSeat) {
          refresh();
          throw new BillingError("OTHER_STORE");
        }
      }
      const r = await buyApple(o, owner, accessToken);
      if (!(await accessToken())) throw new BillingError("AUTH");
      if (r.kind === "active" && r.verdict.active) {
        const changed = r.verdict.product_id && r.verdict.product_id !== o.id;
        setNote(r.verdict.access_kind === "test" ? t("settings.ios.testActive") : changed ? t("settings.ios.changeScheduled", { plan: o.name }) : t("settings.ios.activeNow", { plan: o.name }));
        refresh();
      } else if (r.kind === "active") {
        setNote(t("settings.ios.noneConfirmed"));
        refresh();
      } else if (r.kind === "pending") setNote(t("settings.ios.paymentPending"));
      else if (r.kind === "error") {
        showPurchaseError(o, r.error);
        // The server may have granted the access although its answer was lost or late: read the profile and the store again.
        refresh();
      }
      if (r.kind === "cancelled") setNote(t("settings.ios.cancelled"));
      else await refreshStorePlan();
    } catch (e) {
      showPurchaseError(o, e);
    } finally { stop(); }
  }

  async function restoreAll() {
    if (!start("restore")) return;
    try {
      const r = await restoreApple(accessToken);
      if (!alive.current) return;
      setNote(r.active ? t("settings.plus.restored") : r.test ? appleMessageFor(new BillingError("TEST_PURCHASE")) : r.checked ? t("settings.plus.restoreNone") : t("settings.ios.restoreEmpty"));
      refresh();
      await refreshStorePlan();
    } catch (e) {
      if (alive.current) setNote(appleMessageFor(e));
    } finally { stop(); }
  }

  const offerOf = (id: string) => offers?.find((o) => o.id === id);
  const sellable = offers !== null && offers.length > 0;
  /** The plan is active but this Apple account does not hold it: it was taken out elsewhere (or offered). */
  const elsewhere = profile?.is_elite === true && plan?.own === true && current === null;
  const canSubscribe = !discovery && !!profile && !profile.is_suspended && current === null && (profile.is_elite === false || plan?.own === false);
  const canChange = !!profile && !profile.is_suspended && typeof current === "string";
  const manage = () => manageInAppStore().catch(() => {
    setFeedbackAt(null);
    setNote(t("settings.ios.manageFallback"));
  });
  const feedback = note ? <T variant="small" accessibilityRole="alert" testID="plus-note">{note}</T> : null;
  const needsRetry = offers !== null && (current === undefined || !profile || (profile.is_elite && !plan && current === null));
  const retryButton = (id: string) => (
    <Button small kind="secondary" label={t("common.retry")} disabled={!!busy} onPress={retryStore} testID={`retry-${id}`} />
  );
  return (
    <Screen>
      <View style={{ alignItems: "center", gap: 12, paddingVertical: 12 }}>
        <Icon name="crown" size={44} color={colors.am} />
        <T variant="h1" center>TITAN+</T>
        <T tone="muted" center>{IOS_ADS_BUILD ? t("settings.plus.descriptionAds") : t("settings.plus.description")}</T>
        <T variant="bodyStrong" center testID="plus-fairplay">{t("settings.plus.fairplay")}</T>
        {sellable ? <T variant="small" tone="muted" center>{t("settings.ios.priceNote")}</T> : null}
      </View>
      {profile?.is_elite ? (
        <Card tone="accent" testID="plus-ios-status">
          <T variant="bodyStrong">{seatOnly ? t("settings.plus.seatTitle") : t("settings.plus.iosActive")}</T>
          {seatOnly ? <T variant="small" tone="muted">{t("settings.plus.seatBody")}</T> : null}
          {elsewhere ? <T variant="small" tone="muted" testID="plus-ios-elsewhere">{t("settings.ios.elsewhere")}</T> : null}
          {typeof current === "string" ? <Button small kind="secondary" label={t("settings.ios.manage")} disabled={!!busy} onPress={manage} testID="manage-subscription" /> : null}
        </Card>
      ) : null}
      {discovery ? (
        <Card tone="accent" style={{ gap: 8 }} testID="plus-ios-discovery">
          <T variant="small">{t("settings.ios.discovery")}</T>
          {onSaveAccount ? <Button small kind="secondary" label={t("settings.ios.discoverySave")} onPress={onSaveAccount} testID="plus-ios-save-account" /> : null}
        </Card>
      ) : null}
      {!feedbackAt ? feedback : null}
      {needsRetry && !discovery ? (
        <View style={{ gap: 6 }}>
          {!note ? <T variant="small" accessibilityRole="alert">{t("settings.ios.offersUnavailable")}</T> : null}
          {retryButton("store")}
        </View>
      ) : null}
      <Card style={{ gap: 6 }} testID="plan-free">
        <T variant="h3">{t("settings.plus.freeName")}</T>
        <T variant="caption" tone="faint">{t("settings.plus.freeTagline")}</T>
        {perksOf("free", FREE_PLAN.perks).map((p) => (
          <T key={p} variant="small">• {p}</T>
        ))}
      </Card>
      {IOS_PLANS.map((p) => {
        const o = offerOf(p.id);
        const change = canChange && p.id !== current;
        return (
          <Card key={p.plan} tone={p.kind === "coach" ? "amber" : "accent"} style={{ gap: 6 }} testID={`plan-${p.plan}`}>
            <T variant="h3">{p.name}</T>
            {IOS_ADS_BUILD || !mentionsAds(p.tagline) ? <T variant="caption" tone="faint">{TAGLINES[p.plan] ? t(TAGLINES[p.plan]!) : p.tagline}</T> : null}
            {/* Name, price and billed period of each subscription, exactly as the App Store formats them for this storefront. */}
            <T variant="bodyStrong" testID={`price-${p.plan}`}>{offers === null ? t("common.loading") : o ? o.price : t("settings.plus.notOffered")}</T>
            {perksOf(p.plan, p.perks).map((perk) => (
              <T key={perk} variant="small">• {perk}</T>
            ))}
            {p.id === current ? <T variant="caption" tone="muted">{t("settings.ios.detected")}</T> : null}
            {!o && sellable && !needsRetry && !discovery ? retryButton(p.id) : null}
            {o && (change || canSubscribe) ? (
              <Button
                label={busy === o.id ? t("settings.plus.buying") : change ? t("settings.plus.switchTo", { plan: p.name }) : t("settings.plus.subscribe", { plan: p.name })}
                loading={busy === o.id}
                disabled={!!busy}
                onPress={() => subscribe(o)}
                testID={`${change ? "change" : "subscribe"}-${p.plan}`}
              />
            ) : null}
            {feedbackAt === p.id ? feedback : null}
          </Card>
        );
      })}
      <Button kind="ghost" label={t("settings.plus.restore")} loading={busy === "restore"} disabled={!!busy} onPress={restoreAll} testID="restore-purchases" />
      {feedbackAt === "restore" ? feedback : null}
      <T variant="caption" tone="faint" testID="plus-ios-legal">{t("settings.ios.legal")}</T>
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 }}>
        <Button small kind="ghost" label={t("settings.legal.terms")} onPress={() => Linking.openURL(localizedWebUrl(`${SITE_URL}/legal_cgu`))} testID="plus-terms" />
        <Button small kind="ghost" label={t("settings.legal.privacy")} onPress={() => Linking.openURL(localizedWebUrl(`${SITE_URL}/legal_privacy`))} testID="plus-privacy" />
      </View>
    </Screen>
  );
}
