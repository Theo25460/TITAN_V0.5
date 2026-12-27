import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { Linking, View } from "react-native";
import { Alert } from "../../components/Dialog";
import { fetchMyPlan, fetchProfile, type MyPlan } from "../../data/api";
import { useAuth, useOwner } from "../../data/auth";
import { keys, useProfile } from "../../data/hooks";
import { t, useLocale } from "../../i18n";
import { appleMessageFor, appleRead, buyApple, IOS_PLANS, loadAppleOffers, loadCurrentAppleProduct, manageInAppStore, restoreApple, type AppleOffer } from "../../lib/appleBilling";
import { SITE_URL } from "../../lib/config";
import { BillingError } from "../../lib/playBilling";
import { supabase } from "../../lib/supabase";
import { localizedWebUrl } from "../../lib/webHub";
import { Button } from "../../ui/Button";
import { sheetsClosed } from "../../ui/modalTurn";
import { Txt } from "../../ui/Txt";
import { Arret, offertPar, Resilier, useEcheance, VoirCoach } from "./Arret";
import { Changement, type AChanger } from "./Changement";
import { Offre, type AvantageOuvert, type ExempleMontre, type Plan } from "./Offre";

/** E3 (owner decision A1; App Store rules 3.1.1, 3.1.2 and 3.1.3(b)) — TITAN+, Coach and Coach Ultra sold through the App Store.
    Prices and periods come from StoreKit; the access is granted by our server once it has verified the purchase with Apple.
    The page carries what Apple requires next to an auto-renewable subscription: name, price per period, renewal terms, "Restore
    purchases", and working links to the terms of use and the privacy policy. It names no other store and links to no other way to pay.
    An account whose plan was bought elsewhere keeps it here (multiplatform service) and is told to manage it where it was bought. */
export function TitanPlusIos({ coachs: surCoachs, onSaveAccount, onStats, onAvantage, onCoach }: { coachs?: boolean; onSaveAccount?: () => void; onStats?: (e: ExempleMontre | null) => void; onCoach?: () => void; onAvantage?: (id: AvantageOuvert) => void } = {}) {
  useLocale();
  const owner = useOwner();
  // A discovery account (anonymous sign-in) cannot hold a subscription: it is saved with an e-mail first (the server refuses it too).
  const discovery = useAuth().isDiscovery;
  const qc = useQueryClient();
  const read = useProfile(), profile = read.data;
  const [offers, setOffers] = useState<AppleOffer[] | null>(null);
  /** undefined = not known yet or unreadable; null = this Apple account holds no TITAN subscription. */
  const [current, setCurrent] = useState<string | null>();
  const [busy, setBusy] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  /** The product or action the note answers; null = the note is about the store itself. */
  const [noteFor, setNoteFor] = useState<string | null>(null);
  /** undefined = being read; null = unreadable, or nothing to read for an account without TITAN+. */
  const [plan, setPlan] = useState<Omit<MyPlan, "titanPlus"> | null>(), [aChanger, setAChanger] = useState<AChanger | null>(null), { fin, suite } = useEcheance();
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
      // What a purchase or a restoration has just answered matters more than this second reading.
      setNote((said) => (said && !(e instanceof BillingError && e.code === "OTHER_ACCOUNT") ? said : appleMessageFor(e)));
    }
  }, [owner]);

  useEffect(() => {
    if (!profile?.is_elite) { setPlan(null); return; }
    let live = true;
    setPlan((known) => known ?? undefined);
    fetchMyPlan(owner)
      .then((p) => live && alive.current && setPlan({ own: p.own, viaCoach: p.viaCoach, coachName: p.coachName, coach: p.coach, offer: p.offer, used: p.used }))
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
    setNoteFor(null);
    setNote(null);
    setAttempt((n) => n + 1);
    void refresh();
  }

  function start(action: string) {
    if (actionRunning.current) return false;
    actionRunning.current = true;
    setNoteFor(action);
    setBusy(action);
    setNote(null);
    return true;
  }
  function stop() {
    actionRunning.current = false;
    if (alive.current) setBusy(null);
  }

  /** Under the tapped button, and in a dialog: the button may be at the bottom edge of the iPad compatibility window. */
  async function showPurchaseError(o: AppleOffer, error: unknown) {
    if (!alive.current) return;
    const message = appleMessageFor(error);
    setNote(message);
    // A coach offer was tapped in a sheet: iOS refuses a dialog while it is still closing.
    await sheetsClosed();
    if (alive.current) Alert.alert(o.name, message);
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
        void showPurchaseError(o, r.error);
        // The server may have granted the access although its answer was lost or late: read the profile and the store again.
        refresh();
      }
      if (r.kind === "cancelled") setNote(t("settings.ios.cancelled"));
      else await refreshStorePlan();
    } catch (e) {
      void showPurchaseError(o, e);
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
  /** The plan is active but this Apple account does not hold it: it was taken out elsewhere (or offered). */
  const elsewhere = profile?.is_elite === true && plan?.own === true && current === null;
  const canSubscribe = !discovery && !!profile && !profile.is_suspended && current === null && (profile.is_elite === false || plan?.own === false);
  const canChange = !!profile && !profile.is_suspended && typeof current === "string";
  const manage = () => manageInAppStore().catch(() => {
    setNoteFor(null);
    setNote(t("settings.ios.manageFallback"));
  });
  // The offers, the subscription of this Apple account or the TITAN account could not be read: nothing can be bought until they are read again.
  const unread = !discovery && offers !== null && (current === undefined || (!profile && !read.isLoading) || (profile?.is_elite === true && plan === null && current === null));
  const actif = profile?.is_elite === true;
  const actuelle = IOS_PLANS.find((p) => p.id === current)?.plan;
  const plans = IOS_PLANS.map((p): Plan => {
    const o = offerOf(p.id), change = canChange && p.id !== current;
    return {
      // Name, price and billed period of each subscription, exactly as the App Store formats them for this storefront.
      plan: p.plan, name: p.name, prix: offers === null ? t("common.loading") : o ? o.price : unread ? undefined : t("settings.plus.notOffered"), detecte: p.id === current ? t("settings.ios.detected") : undefined,
      geste: o && (change || canSubscribe) ? { id: `${change ? "change" : "subscribe"}-${p.plan}`, libelle: change ? t("settings.plus.switchTo", { plan: p.name }) : p.kind === "plus" ? t("profil.offre.abonner") : t("settings.plus.subscribe", { plan: p.name }), occupe: busy === o.id,
        onPress: () => { if (change && actuelle) setAChanger({ de: actuelle, vers: p.plan, nom: p.name, prix: o.price, suivis: plan ? plan.used ?? null : null, onPress: () => void subscribe(o) }); else void subscribe(o); } } : null,
      // Apple returned the other offers but not this one.
      relire: !o && offers?.length && !unread && !discovery ? { id: `retry-${p.id}`, onPress: retryStore } : null,
    };
  });
  /** L'offre de cette personne : le magasin de ce téléphone d'abord, puis le serveur. Une offre Coach comprend déjà TITAN+ : l'écran ne pousse pas à descendre. */
  const sienne = actuelle ?? plan?.offer ?? "titan_plus", offreCoach = actif && !seatOnly && sienne !== "titan_plus";
  const achetable = !offreCoach && plans[0]?.geste;
  return (
    <>
    <Offre changer={offreCoach} surCoachs={surCoachs}
      titre={actif ? (seatOnly ? t("settings.plus.seatTitle") : t("profil.offre.actif", { offre: IOS_PLANS.find((p) => p.plan === sienne)?.name ?? "TITAN+" })) : t("profil.offre.titre")}
      phrase={!actif ? undefined : seatOnly ? offertPar(plan) : elsewhere ? t("settings.ios.elsewhere") : fin ? t("profil.offre.fin", { jour: fin }) : suite ? t("profil.offre.renouvelle", { jour: suite }) : t("profil.offre.origine")} phraseId={elsewhere ? "plus-ios-elsewhere" : undefined}
      plans={plans} attente={offers === null} bloque={!!busy} note={note} noteSous={IOS_PLANS.find((p) => p.id === noteFor)?.plan} panne={unread ? { phrase: t("settings.ios.offersUnavailable"), onPress: retryStore } : null}
      onStats={actif && !achetable ? onStats : undefined} onAvantage={actif ? onAvantage : undefined}
      haut={discovery ? (
        <View style={{ gap: 8 }} testID="plus-ios-discovery">
          <Txt>{t("settings.ios.discovery")}</Txt>
          {onSaveAccount ? <Button kind="secondary" label={t("settings.ios.discoverySave")} onPress={onSaveAccount} testID="plus-ios-save-account" /> : null}
        </View>
      ) : null}
      pied={(
        <>
          {actif && !seatOnly && !fin && typeof current === "string" ? <Resilier bloque={!!busy} onPress={manage} /> : null}
          {seatOnly && actif ? onCoach ? <VoirCoach bloque={!!busy} onPress={onCoach} /> : null : actif ? <Arret plan={plan ?? null} bloque={!!busy} magasin={typeof current === "string" ? { libelle: t("settings.ios.manage"), onPress: manage } : null} />
            : typeof current === "string" ? <Button kind="text" label={t("settings.ios.manage")} disabled={!!busy} onPress={manage} testID="manage-subscription" /> : null}
          <Button kind="text" label={t("settings.plus.restore")} loading={busy === "restore"} disabled={!!busy} onPress={restoreAll} testID="restore-purchases" />
        </>
      )}
      legal={(
        <View style={{ gap: 4 }}>
          <Txt as="legend" testID="plus-ios-legal">{t("settings.ios.legal")}</Txt>
          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 }}>
            <Button kind="text" label={t("settings.legal.terms")} onPress={() => Linking.openURL(localizedWebUrl(`${SITE_URL}/legal_cgu`))} testID="plus-terms" />
            <Button kind="text" label={t("settings.legal.privacy")} onPress={() => Linking.openURL(localizedWebUrl(`${SITE_URL}/legal_privacy`))} testID="plus-privacy" />
          </View>
        </View>
      )}
    />
    <Changement a={aChanger} magasin="apple" onClose={() => setAChanger(null)} />
    </>
  );
}
