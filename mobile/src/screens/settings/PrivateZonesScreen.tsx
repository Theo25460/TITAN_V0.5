/* N4 : les zones privées. Jusqu'à cinq lieux que le serveur retire de tout tracé partagé (titan_route_shared_v1). Seule la personne les voit. Les
   mêmes gestes et les mêmes mots que le site (js/app/zones-privees.js). La base retire un cercle plus large et décalé : l'écran montre le cercle
   choisi, jamais ce décalage. La liste reste en mémoire : elle n'est pas écrite sur le téléphone. */
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp, NativeStackScreenProps } from "@react-navigation/native-stack";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { View } from "react-native";
import { CarteVisee, type ViseeRef } from "../../components/CarteVisee";
import { ask } from "../../components/Dialog";
import { Screen } from "../../components/Screen";
import { LoadingCards } from "../../components/States";
import { useToast } from "../../components/Toast";
import * as api from "../../data/api";
import { useOwner } from "../../data/auth";
import { communeKey } from "../../data/commune";
import { formatDate, formatNumber, t } from "../../i18n";
import type { MessageKey } from "../../i18n/messages";
import { useEtatFond } from "../../lib/carte";
import { isNetworkError } from "../../lib/errors";
import { decodeTrack } from "../../lib/gpsTrack";
import { isOnline } from "../../lib/network";
import { coordsOf, locateOnce, parseCoordinates } from "../../lib/places";
import type { RootParams } from "../../navigation/types";
import { colors } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { Segmented, TextField } from "../../ui/Controls";
import { ListRow } from "../../ui/Rows";
import { Txt } from "../../ui/Txt";

const T = (cle: string, v?: Record<string, string | number>) => t(`carte.zones.${cle}` as MessageKey, v);
const MAX = 5, RAYONS = [200, 400, 600, 800, 1000];
type Lieu = { lat: number; lon: number };
const REFUS: [string, string][] = [["ZONE_LIMIT", "limite"], ["BAD_NAME", "nom"], ["BAD_POSITION", "position"], ["BAD_RADIUS", "rayon"], ["ZONE_NOT_FOUND", "partie"]];
// i18n-dynamic: "carte.zones.refus."
const dire = (e: unknown) => T(`refus.${(e as { missing?: boolean })?.missing ? "absent" : isNetworkError(e) || !isOnline() ? "horsLigne" : REFUS.find(([c]) => String((e as Error)?.message).includes(c))?.[1] ?? "panne"}`);
const valide = (p: Lieu | null) => (p && Math.abs(p.lat) <= 85 && (p.lat || p.lon) ? p : null);
const zonesKey = (owner: string) => ["private-zones", owner] as const;
const useZones = (owner: string) => useQuery({
  queryKey: zonesKey(owner), staleTime: 60_000, gcTime: 5 * 60_000, retry: false,
  queryFn: async () => { const z = await api.privateZones(owner); if (!z) throw Object.assign(new Error("RPC_MISSING"), { missing: true }); return z; },
});

export function PrivateZonesScreen({ route }: NativeStackScreenProps<RootParams, "PrivateZones">) {
  const owner = useOwner(), zones = useZones(owner), qui = route.params?.zone, z = zones.data?.find((x) => x.id === qui) ?? null;
  // Une zone se crée ou se corrige sur son propre écran : le retour du téléphone ramène à la liste.
  const nouvelle = qui === "nouvelle", [depart] = useState(z);
  if (zones.isPending) return <Screen><LoadingCards count={2} /></Screen>;
  if (!zones.data) return (
    <Screen>
      <Txt accessibilityRole="alert">{dire(zones.error)}</Txt>
      {(zones.error as { missing?: boolean } | null)?.missing ? null : <Button kind="secondary" label={t("common.retry")} loading={zones.isFetching} onPress={() => { void zones.refetch(); }} testID="zones-encore" />}
    </Screen>
  );
  if (nouvelle) return <Forme owner={owner} z={null} />;
  if (qui) return depart ?? z ? <Forme owner={owner} z={depart ?? z} /> : <Screen><Txt>{T("refus.partie")}</Txt></Screen>;
  return <Liste zones={zones.data} />;
}

function Liste({ zones }: { zones: api.PrivateZone[] }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootParams>>();
  return (
    <Screen testID="zones">
      <Txt as="secondary">{T("aide")}</Txt>
      {zones.length ? <View>{zones.map((z, i) => <ListRow key={z.id} title={z.name} detail={T("autour", { n: formatNumber(z.radiusM) })} last={i === zones.length - 1} onPress={() => navigation.push("PrivateZones", { zone: z.id })} testID={`zone-${i}`} />)}</View> : <Txt>{T("aucune")}</Txt>}
      {zones.length < MAX ? <Button label={T("ajouter")} onPress={() => navigation.push("PrivateZones", { zone: "nouvelle" })} testID="zones-ajouter" /> : <Txt as="secondary">{T("refus.limite")}</Txt>}
    </Screen>
  );
}

function Forme({ owner, z }: { owner: string; z: api.PrivateZone | null }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootParams>>(), toast = useToast(), qc = useQueryClient();
  const [nom, setNom] = useState(z?.name ?? ""), [texte, setTexte] = useState(z ? coordsOf(z) : ""), [rayon, setRayon] = useState(RAYONS.find((r) => r >= (z?.radiusM ?? 400)) ?? 1000);
  const [phrase, setPhrase] = useState(""), [erreur, setErreur] = useState(""), [occupe, setOccupe] = useState<"" | "ici" | "depart" | "garder" | "retirer">("");
  const [saisie, setSaisie] = useState(false), [panne, setPanne] = useState(false), visee = useRef<ViseeRef>(null), { fond, manque } = useEtatFond();
  const la = useRef(true);
  useEffect(() => { la.current = true; return () => { la.current = false; }; }, []);
  const lieu = useMemo(() => valide(parseCoordinates(texte)), [texte]);
  const poser = (p: Lieu, dit: string) => { setTexte(coordsOf(p)); setErreur(""); setPhrase(dit); visee.current?.aller(p); };
  /** Un geste à la fois ; la réponse n'écrit plus rien une fois l'écran quitté. */
  const faire = (quoi: Exclude<typeof occupe, "">, geste: () => Promise<void>, rate: (e: unknown) => void) => async () => {
    if (occupe) return;
    setOccupe(quoi); setErreur("");
    try { await geste(); } catch (e) { if (la.current) rate(e); }
    if (la.current) setOccupe("");
  };
  const ici = faire("ici", async () => {
    setPhrase(T("cherche"));
    const p = await locateOnce(() => ask(T("gpsTitre"), T("gpsPhrase"), { confirmLabel: T("gpsOui") }));
    if (!la.current) return;
    if (p.ok) poser(p, T("trouvee", { n: formatNumber(Math.max(1, Math.round(p.accuracyM ?? 0))) })); else setPhrase(T(p.reason === "denied" || p.reason === "blocked" ? "gpsRefuse" : "sansGps"));
  }, () => setPhrase(T("sansGps")));
  const auDepart = async () => {
    const r = (await api.routesList(owner)).filter((x) => ((x as { origin?: string }).origin ?? "recorded") === "recorded").sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))[0];
    const p = r ? decodeTrack((await api.routeGet(owner, r.id)).track).segs[0]?.[0] : undefined;
    if (!la.current || !r || !p) return false;
    poser(p, T("departDu", { jour: formatDate(r.startedAt, { day: "numeric", month: "long" }) }));
    return true;
  };
  const depart = faire("depart", async () => { setPhrase(T("lecture")); if (!(await auDepart()) && la.current) setPhrase(T("sansDepart")); }, (e) => setPhrase(dire(e)));
  // Une zone neuve s'ouvre là où la personne sort le plus souvent : elle voit l'endroit, et le corrige d'un geste. Sans carte, rien n'est choisi pour elle.
  const pret = () => { if (!texte) auDepart().catch(() => {}); };
  const sansCarte = manque || panne;
  const garder = faire("garder", async () => {
    const name = nom.trim();
    if (!name) return setErreur(T("refus.nom"));
    if (!lieu) { if (sansCarte || texte) setSaisie(true); return setErreur(T("refus.position")); }
    const { id, outings = 0, challenges = 0 } = await api.privateZoneSave(owner, { id: z?.id ?? null, name, lat: lieu.lat, lon: lieu.lon, radiusM: rayon }), neuve = { id, name, lat: lieu.lat, lon: lieu.lon, radiusM: rayon };
    qc.setQueryData<api.PrivateZone[]>(zonesKey(owner), (l) => (l?.some((x) => x.id === id) ? l.map((x) => (x.id === id ? neuve : x)) : [...(l ?? []), neuve]));
    const ou = [outings && T("desSorties", { count: outings }), challenges && T("desDefis", { count: challenges })].filter(Boolean);
    if (!ou.length) toast({ kind: "ok", title: T("gardee") });
    else {
      // Les sorties et les défis gardés sur ce téléphone montrent encore ce parcours : ils se relisent.
      if (outings) void qc.invalidateQueries({ queryKey: communeKey(owner, "sorties") });
      if (challenges) void qc.invalidateQueries({ queryKey: communeKey(owner, "defis") });
      toast({ kind: "ok", title: T("gardeeTitre"), message: T("retire", { count: outings + challenges, ou: ou.length > 1 ? T("et", { debut: ou[0]!, fin: ou[1]! }) : ou[0]! }) });
    }
    if (la.current) navigation.goBack();
  }, (e) => setErreur(dire(e)));
  const retirer = faire("retirer", async () => {
    if (!z || !(await ask(T("retirerTitre", { nom: z.name }), T("retirerPhrase"), { confirmLabel: T("retirer"), cancelLabel: t("common.cancel"), destructive: true }))) return;
    await api.privateZoneDelete(owner, z.id);
    qc.setQueryData<api.PrivateZone[]>(zonesKey(owner), (l) => (l ?? []).filter((x) => x.id !== z.id));
    toast({ kind: "ok", title: T("retiree") });
    if (la.current) navigation.goBack();
  }, (e) => setErreur(dire(e)));
  return (
    <Screen keyboard testID="zone-forme">
      <TextField label={T("nom")} value={nom} onChangeText={setNom} maxLength={40} testID="zone-nom" />
      <View style={{ gap: 12 }}>
        <Txt as="row">{T("ou")}</Txt>
        {fond && !panne ? (
          <>
            <CarteVisee ref={visee} fond={fond} lieu={lieu} rayon={rayon} nom={T("carte")} aide={T("deplacer")} onPret={pret} onPanne={() => setPanne(true)}
              onLieu={(p) => { setTexte(p ? coordsOf(p) : ""); setErreur(""); setPhrase(p ? "" : T("approche")); }} />
            <Txt as="secondary">{T("deplacer")}</Txt>
          </>
        ) : null}
        {sansCarte && !lieu && !phrase ? <Txt as="secondary" accessibilityLiveRegion="polite" testID="zone-sans-carte">{T("sansCarte")}</Txt> : null}
        {phrase ? <Txt as="secondary" accessibilityLiveRegion="polite" testID="zone-phrase">{phrase}</Txt> : null}
        <Button kind="secondary" icon="target" label={T("ici")} loading={occupe === "ici"} onPress={ici} testID="zone-ici" />
        <Button kind="secondary" icon="route" label={T("depart")} loading={occupe === "depart"} onPress={depart} testID="zone-depart" />
        {saisie ? <TextField label={T("coordonnees")} value={texte} onChangeText={(v) => { setTexte(v); setPhrase(""); const p = valide(parseCoordinates(v)); if (p) visee.current?.aller(p); }} placeholder="45.89920, 6.12940" keyboardType="numbers-and-punctuation" autoCorrect={false} testID="zone-lieu" />
          : <Button kind="text" label={T("saisir")} onPress={() => setSaisie(true)} testID="zone-saisir" />}
      </View>
      <View style={{ gap: 8 }}>
        <Txt as="row">{T("rayon")}</Txt>
        <Segmented label={T("rayon")} options={RAYONS.map((r) => ({ value: String(r), label: T("metres", { n: formatNumber(r) }) }))} value={String(rayon)} onChange={(v) => setRayon(Number(v))} testID="zone-rayon" />
      </View>
      {erreur ? <Txt color={colors.err} accessibilityRole="alert" testID="zone-erreur">{erreur}</Txt> : null}
      <View style={{ gap: 8 }}>
        <Button label={T("garder")} loading={occupe === "garder"} onPress={garder} testID="zone-garder" />
        {z ? <Button kind="danger" label={T("retirer")} loading={occupe === "retirer"} onPress={retirer} testID="zone-retirer" /> : null}
      </View>
    </Screen>
  );
}
