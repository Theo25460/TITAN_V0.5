import { ADS_BUILD } from "../../ads/adIds";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { Platform, View } from "react-native";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Icon } from "../../components/Icon";
import { Screen } from "../../components/Screen";
import { T } from "../../components/Text";
import { fetchMyPlan, fetchProfile } from "../../data/api";
import { useOwner } from "../../data/auth";
import { keys, useProfile } from "../../data/hooks";
import { t, useLocale } from "../../i18n";
import type { MessageKey } from "../../i18n/messages";
import { BILLING_BUILD, BillingError, buy, FREE_PLAN, mentionsAds, visiblePerks, loadCurrentPlayProduct, loadOffers, manageInPlay, messageFor, PLANS, restore, type Offer } from "../../lib/playBilling";
import { IOS_BILLING_BUILD } from "../../lib/appleBilling";
import { supabase } from "../../lib/supabase";
import { colors } from "../../theme/tokens";
import { TitanPlusIos } from "./TitanPlusIos";

/* C2: the offer texts of playBilling.ts (French, the reference wording, also used by mentionsAds) are shown through these keys, in
   the same order: plan.perks[i] ↔ PERKS[plan][i]. */
const PERKS: Record<string, MessageKey[]> = {
  free: ["settings.plus.freePerk1", "settings.plus.freePerk2", "settings.plus.freePerk3", "settings.plus.freePerk4"],
  titan_plus: ["settings.plus.plusPerk1", "settings.plus.plusPerk2", "settings.plus.noAds"],
  coach: ["settings.plus.coachPerk1", "settings.plus.forYou", "settings.plus.noAds", "settings.plus.coachPerk4"],
  coach_pro: ["settings.plus.proPerk1", "settings.plus.forYou", "settings.plus.noAds", "settings.plus.proPerk4"],
};
const TAGLINES: Record<string, MessageKey> = { titan_plus: "settings.plus.plusTagline", coach: "settings.plus.coachTagline", coach_pro: "settings.plus.proTagline" };
/** The perks a build may show (visiblePerks on the French reference), in the app language. */
const perksOf = (plan: string, perks: readonly string[]) => perks.map((p, i) => ({ p, i })).filter(({ p }) => visiblePerks([p], ADS_BUILD).length > 0).map(({ p, i }) => (PERKS[plan]?.[i] ? t(PERKS[plan][i]!) : p));

/** C2 (iOS, App Store rules 3.1.1 and 3.1.3(b)): an iPhone build WITHOUT the App Store billing switch sells nothing. This page then shows
    no price, no purchase button, no store name and no way to buy elsewhere: only a neutral fact about the account.
    E3 (owner decision A1): a build with EXPO_PUBLIC_TITAN_IOS_BILLING=1 sells the three offers through the App Store (TitanPlusIos).
    The Google Play flag EXPO_PUBLIC_TITAN_BILLING is still refused on iOS (scripts/ios-preflight.mjs). */
function IosPlanStatus({ active }: { active: boolean }) {
  return (
    <Screen>
      <View style={{ alignItems: "center", gap: 12, paddingVertical: 12 }}>
        <Icon name="crown" size={44} color={colors.am} />
        <T variant="h1" center>TITAN+</T>
      </View>
      <Card tone={active ? "accent" : "flat"} testID="plus-ios-status">
        <T variant="bodyStrong">{active ? t("settings.plus.iosActive") : t("settings.plus.iosNone")}</T>
      </Card>
      {active ? null : <T variant="caption" tone="faint">{t("settings.plus.iosFree")}</T>}
    </Screen>
  );
}

/** TITAN+ and the Coach offers. Without the billing build flag this is the honest "coming soon" page (no price, no payment).
    With it, the offers and their prices come from Google Play; access is granted by our server after it has checked the purchase with Google. */
export function TitanPlusScreen({ navigation }: { navigation?: { navigate: (screen: "SaveAccount") => void } } = {}) {
  return Platform.OS === "ios" && IOS_BILLING_BUILD ? <TitanPlusIos onSaveAccount={navigation ? () => navigation.navigate("SaveAccount") : undefined} /> : <TitanPlusPlay />;
}

function TitanPlusPlay() {
  useLocale();
  // The Google Play flag never ships in an iOS build (pre-flight); the Jest suite, which runs the iOS platform, sets it to exercise this page.
  const iosNoStore = Platform.OS === "ios" && !BILLING_BUILD;
  const owner = useOwner();
  const qc = useQueryClient();
  const profile = useProfile().data;
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [currentPlayProduct, setCurrentPlayProduct] = useState<string | null>();
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  /** Where the server says the TITAN+ flag comes from. Without a source of the account's own (only a seat included by a coach, or an
      ended subscription whose summary was not refreshed yet) the player may buy an offer of their own. */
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
    const { data: { session } } = await supabase.auth.getSession();
    return alive.current && session?.user.id === owner ? session.access_token : null;
  };

  const refreshStorePlan = useCallback(async () => {
    try {
      const product = await loadCurrentPlayProduct(owner);
      if (alive.current) setCurrentPlayProduct(product);
    } catch {
      if (alive.current) setCurrentPlayProduct(undefined);
    }
  }, [owner]);

  useEffect(() => {
    if (!profile?.is_elite) { setPlan(null); return; }
    let current = true;
    fetchMyPlan(owner)
      .then((p) => current && alive.current && setPlan({ own: p.own, viaCoach: p.viaCoach }))
      .catch(() => current && alive.current && setPlan(null));
    return () => { current = false; };
  }, [owner, profile?.is_elite]);

  useEffect(() => {
    if (!BILLING_BUILD) return;
    loadOffers()
      .then(async (o) => {
        if (!alive.current) return;
        await refreshStorePlan();
        if (alive.current) setOffers(o);
      })
      .catch(() => alive.current && (setOffers([]), setNote(t("settings.plus.playUnreachable"))));
  }, [refreshStorePlan]);

  function start(action: string) {
    if (actionRunning.current) return false;
    actionRunning.current = true;
    setBusy(action);
    setNote(null);
    return true;
  }

  function stop() {
    actionRunning.current = false;
    if (alive.current) setBusy(null);
  }

  async function subscribe(o: Offer) {
    if (currentPlayProduct === undefined || !profile || !start(o.id)) return;
    try {
      if (currentPlayProduct === null) {
        if (!(await accessToken())) throw new BillingError("AUTH");
        const fresh = await fetchProfile(owner);
        // A personal source of TITAN+ (a subscription TITAN knows, an offered access) means there is nothing new to buy here; a seat
        // included by a coach does not: it ends with the coach's plan, so the athlete may take an offer of their own.
        const freeOrSeat = fresh && !fresh.is_suspended && (fresh.is_elite === false || (fresh.is_elite === true && !(await fetchMyPlan(owner)).own));
        if (!freeOrSeat) {
          refresh();
          throw new BillingError("PLAN_UNCERTAIN");
        }
      }
      const r = await buy(o, owner, accessToken, { currentProductId: currentPlayProduct });
      if (!(await accessToken())) return;
      if (r.kind === "active" && r.verdict.active) {
        setNote(r.verdict.access_kind === "test"
          ? t("settings.plus.testActive")
          : r.verdict.acknowledged ? t("settings.plus.activeAck", { plan: o.name }) : t("settings.plus.activePending", { plan: o.name }));
        refresh();
      } else if (r.kind === "active") {
        setNote(t("settings.plus.noneConfirmed"));
        refresh();
      } else if (r.kind === "pending") setNote(t("settings.plus.paymentPending"));
      else if (r.kind === "error") {
        setNote(messageFor(r.error));
        // The server may have granted access although its answer was lost or late: read the profile and Play again instead of trusting the error.
        refresh();
      }
      if (r.kind === "active" || r.kind === "pending") setCurrentPlayProduct(undefined);
      if (r.kind === "active" || r.kind === "error") await refreshStorePlan();
    } catch (e) {
      if (alive.current) setNote(messageFor(e));
    } finally { stop(); }
  }

  async function restoreAll() {
    if (!start("restore")) return;
    try {
      const r = await restore(accessToken);
      if (!alive.current) return;
      setNote(r.active ? t("settings.plus.restored") : r.test ? messageFor(new BillingError("TEST_PURCHASE")) : r.checked ? t("settings.plus.restoreNone") : t("settings.plus.restoreEmpty"));
      refresh();
      await refreshStorePlan();
    } catch (e) {
      if (alive.current) setNote(messageFor(e));
    } finally { stop(); }
  }

  const live = BILLING_BUILD && offers !== null && offers.length > 0;
  const offerOf = (id: string) => offers?.find((o) => o.id === id);
  const canSubscribe = !!profile && !profile.is_suspended && currentPlayProduct === null && (profile.is_elite === false || plan?.own === false);
  const canChange = !!profile && !profile.is_suspended && typeof currentPlayProduct === "string";
  const manage = () => manageInPlay(currentPlayProduct ?? undefined).catch(() => setNote(t("settings.plus.openPlayFallback")));
  if (iosNoStore) return <IosPlanStatus active={profile?.is_elite === true} />;
  return (
    <Screen>
      <View style={{ alignItems: "center", gap: 12, paddingVertical: 12 }}>
        <Icon name="crown" size={44} color={colors.am} />
        <T variant="h1" center>
          {live ? "TITAN+" : t("settings.plus.titleSoon")}
        </T>
        {/* One description of the offer, the reference wording of docs/v131/vocabulaire.md: what it adds, and what it never gives. */}
        <T tone="muted" center>
          {ADS_BUILD ? t("settings.plus.descriptionAds") : t("settings.plus.description")}
        </T>
        <T variant="bodyStrong" center testID="plus-fairplay">
          {t("settings.plus.fairplay")}
        </T>
        <T variant="small" tone="muted" center>
          {live ? t("settings.plus.priceNote") : t("settings.plus.notForSale")}
        </T>
      </View>
      <T variant="caption" tone="faint">{t("settings.plus.freeNote")}</T>
      {profile?.is_elite ? (
        <Card tone="accent">
          <T variant="bodyStrong">{seatOnly ? t("settings.plus.seatTitle") : t("settings.plus.activeTitle")}</T>
          <T variant="small" tone="muted">{seatOnly ? t("settings.plus.seatBody") : t("settings.plus.activeBody")}</T>
          {BILLING_BUILD ? <Button small kind="secondary" label={t("settings.plus.openPlay")} disabled={!!busy} onPress={manage} /> : null}
        </Card>
      ) : null}
      <Card style={{ gap: 6 }} testID="plan-free">
        <T variant="h3">{t("settings.plus.freeName")}</T>
        <T variant="caption" tone="faint">{t("settings.plus.freeTagline")}</T>
        {perksOf("free", FREE_PLAN.perks).map((p) => (
          <T key={p} variant="small">• {p}</T>
        ))}
      </Card>
      {PLANS.map((plan) => {
        const o = offerOf(plan.id);
        const change = canChange && plan.id !== currentPlayProduct;
        return (
          <Card key={plan.id} tone={plan.kind === "coach" ? "amber" : "accent"} style={{ gap: 6 }} testID={`plan-${plan.plan}`}>
            <T variant="h3">{plan.name}</T>
            {ADS_BUILD || !mentionsAds(plan.tagline) ? <T variant="caption" tone="faint">{TAGLINES[plan.plan] ? t(TAGLINES[plan.plan]!) : plan.tagline}</T> : null}
            <T variant="bodyStrong">{o ? o.price : live ? t("settings.plus.notOffered") : t("settings.plus.soon")}</T>
            {perksOf(plan.plan, plan.perks).map((p) => (
              <T key={p} variant="small">• {p}</T>
            ))}
            {plan.id === currentPlayProduct ? <T variant="caption" tone="muted">{t("settings.plus.detected")}</T> : null}
            {o && (change || canSubscribe) ? (
              <Button
                label={busy === o.id ? t("settings.plus.buying") : change ? t("settings.plus.switchTo", { plan: plan.name }) : t("settings.plus.subscribe", { plan: plan.name })}
                loading={busy === o.id}
                disabled={!!busy}
                onPress={() => subscribe(o)}
                testID={`${change ? "change" : "subscribe"}-${plan.plan}`}
              />
            ) : null}
          </Card>
        );
      })}
      {live && !profile?.is_elite && currentPlayProduct !== null ? <Button kind="ghost" label={t("settings.plus.openPlay")} disabled={!!busy} onPress={manage} /> : null}
      {BILLING_BUILD ? <Button kind="ghost" label={t("settings.plus.restore")} loading={busy === "restore"} disabled={!!busy} onPress={restoreAll} testID="restore-purchases" /> : null}
      {note ? <T variant="small" tone="muted" accessibilityRole="alert">{note}</T> : null}
      {live ? <T variant="caption" tone="faint">{t("settings.plus.legal")}</T> : null}
    </Screen>
  );
}
