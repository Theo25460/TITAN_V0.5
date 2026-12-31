import { useQueryClient } from "@tanstack/react-query";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback, useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import { Screen } from "../../components/Screen";
import { fetchMyPlan, fetchProfile, type MyPlan } from "../../data/api";
import { useOwner } from "../../data/auth";
import { keys, useProfile } from "../../data/hooks";
import { t, useLocale } from "../../i18n";
import { BILLING_BUILD, BillingError, buy, loadCurrentPlayProduct, loadOffers, manageInPlay, messageFor, PLANS, restore, type Offer } from "../../lib/playBilling";
import { IOS_BILLING_BUILD } from "../../lib/appleBilling";
import { supabase } from "../../lib/supabase";
import type { RootParams } from "../../navigation/types";
import { Button } from "../../ui/Button";
import { Txt } from "../../ui/Txt";
import { Arret, offertPar, Resilier, useEcheance, VoirCoach } from "./Arret";
import { Changement, type AChanger } from "./Changement";
import { Offre, type AvantageOuvert, type ExempleMontre, type Plan } from "./Offre";
import { TitanPlusIos } from "./TitanPlusIos";

/** C2 (iOS, App Store rules 3.1.1 and 3.1.3(b)): an iPhone build WITHOUT the App Store billing switch sells nothing. This page then shows
    no price, no purchase button, no store name and no way to buy elsewhere: only a neutral fact about the account.
    E3 (owner decision A1): a build with EXPO_PUBLIC_TITAN_IOS_BILLING=1 sells the three offers through the App Store (TitanPlusIos).
    The Google Play flag EXPO_PUBLIC_TITAN_BILLING is still refused on iOS (scripts/ios-preflight.mjs). */
function IosPlanStatus({ active }: { active: boolean }) {
  return (
    <Screen>
      <Txt as="opening" testID="plus-ios-status">{active ? t("settings.plus.iosActive") : t("settings.plus.iosNone")}</Txt>
      {active ? null : <Txt as="secondary">{t("settings.plus.iosFree")}</Txt>}
    </Screen>
  );
}

/** TITAN+ and the Coach offers (L7: one screen, Offre.tsx). Without the billing build flag nothing is sold and the page says so (no price, no
    payment). With it, the offers and their prices come from Google Play; access is granted by our server after it has checked the purchase
    with Google. */
export function TitanPlusScreen({ navigation, route }: { navigation?: Pick<NativeStackScreenProps<RootParams, "TitanPlus">["navigation"], "navigate">; route?: { params?: RootParams["TitanPlus"] } } = {}) {
  const coachs = route?.params?.coachs === true;
  // La comparaison montrée en exemple s'ouvre déjà réglée.
  const onStats = navigation ? (e: ExempleMontre | null) => navigation.navigate("Analyse", { kind: "comparison", ...(e ? { weeks: e.semaines, sport: e.sport } : {}) }) : undefined;
  const onCoach = navigation ? () => navigation.navigate("MyCoach") : undefined;
  // Chaque avantage de l'offre s'ouvre dans l'application, jamais sur le site.
  const onAvantage = navigation ? (id: AvantageOuvert) => (id === "routines" ? navigation.navigate("Routines") : id === "laboratoire" ? navigation.navigate("Laboratoire") : id === "piecesDuJour" ? navigation.navigate("Atelier") : navigation.navigate("Analyse", { kind: id === "bilans" ? "report" : "comparison" })) : undefined;
  return Platform.OS === "ios" && IOS_BILLING_BUILD ? <TitanPlusIos coachs={coachs} onStats={onStats} onAvantage={onAvantage} onCoach={onCoach} onSaveAccount={navigation ? () => navigation.navigate("SaveAccount") : undefined} /> : <TitanPlusPlay coachs={coachs} onStats={onStats} onAvantage={onAvantage} onCoach={onCoach} />;
}

function TitanPlusPlay({ coachs, onStats, onAvantage, onCoach }: { coachs?: boolean; onStats?: (e: ExempleMontre | null) => void; onCoach?: () => void; onAvantage?: (id: AvantageOuvert) => void }) {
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
  const [plan, setPlan] = useState<Omit<MyPlan, "titanPlus"> | null>(null), [aChanger, setAChanger] = useState<AChanger | null>(null), { fin, suite } = useEcheance();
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
      .then((p) => current && alive.current && setPlan({ own: p.own, viaCoach: p.viaCoach, coachName: p.coachName, coach: p.coach, offer: p.offer, used: p.used }))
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
  const actif = profile?.is_elite === true;
  const prix = (id: string) => offerOf(id)?.price ?? (live ? t("settings.plus.notOffered") : t("settings.plus.soon"));
  const actuelle = PLANS.find((p) => p.id === currentPlayProduct)?.plan;
  const plans = PLANS.map((p): Plan => {
    const o = offerOf(p.id), change = canChange && p.id !== currentPlayProduct;
    return {
      plan: p.plan, name: p.name, prix: prix(p.id), detecte: p.id === currentPlayProduct ? t("settings.plus.detected") : undefined,
      geste: o && (change || canSubscribe) ? { id: `${change ? "change" : "subscribe"}-${p.plan}`, libelle: change ? t("settings.plus.switchTo", { plan: p.name }) : p.kind === "plus" ? t("profil.offre.abonner") : t("settings.plus.subscribe", { plan: p.name }), occupe: busy === o.id,
        onPress: () => { if (change && actuelle) setAChanger({ de: actuelle, vers: p.plan, nom: p.name, prix: o.price, suivis: plan ? plan.used ?? null : null, onPress: () => void subscribe(o) }); else void subscribe(o); } } : null,
    };
  });
  /** L'offre de cette personne : le magasin de ce téléphone d'abord, puis le serveur. Une offre Coach comprend déjà TITAN+ : l'écran ne pousse pas à descendre. */
  const sienne = actuelle ?? plan?.offer ?? "titan_plus", offreCoach = actif && !seatOnly && sienne !== "titan_plus";
  const achetable = !offreCoach && plans[0]?.geste;
  return (
    <>
    <Offre changer={offreCoach} surCoachs={coachs}
      titre={actif ? (seatOnly ? t("settings.plus.seatTitle") : t("profil.offre.actif", { offre: PLANS.find((p) => p.plan === sienne)?.name ?? "TITAN+" })) : t("profil.offre.titre")}
      phrase={actif ? (seatOnly ? offertPar(plan) : fin ? t("profil.offre.fin", { jour: fin }) : suite ? t("profil.offre.renouvelle", { jour: suite }) : t("profil.offre.origine")) : undefined}
      plans={plans} attente={BILLING_BUILD && offers === null} bloque={!!busy} note={note} onStats={actif && !achetable ? onStats : undefined} onAvantage={actif ? onAvantage : undefined}
      pied={BILLING_BUILD ? (
        <>
          {actif && !seatOnly && !fin ? <Resilier bloque={!!busy} onPress={manage} /> : null}
          {seatOnly && actif ? onCoach ? <VoirCoach bloque={!!busy} onPress={onCoach} /> : null : actif ? <Arret plan={plan} bloque={!!busy} google magasin={{ libelle: t("settings.plus.openPlay"), onPress: manage }} />
            : live && currentPlayProduct !== null ? <Button kind="text" label={t("settings.plus.openPlay")} disabled={!!busy} onPress={manage} testID="manage-subscription" /> : null}
          <Button kind="text" label={t("settings.plus.restore")} loading={busy === "restore"} disabled={!!busy} onPress={restoreAll} testID="restore-purchases" />
        </>
      ) : null}
      legal={live ? <Txt as="legend">{t("settings.plus.legal")}</Txt> : null}
    />
    <Changement a={aChanger} magasin="play" onClose={() => setAChanger(null)} />
    </>
  );
}
