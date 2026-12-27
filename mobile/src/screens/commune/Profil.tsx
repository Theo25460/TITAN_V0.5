/* Autour de la Cordée (N8) : le profil sportif, privé tant qu'on ne l'ouvre pas à ses relations ; la régularité entre volontaires, plafonnée à
   cinq jours par semaine ; les avis du téléphone ; le refuge d'un club, qui grandit à chaque saison finie. */
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { ask } from "../../components/Dialog";
import { Sports } from "../../core";
import { Commune, type Motif } from "../../core/commune";
import { communeKey, type ProfilSportif, type ReglagesAvis, useGeste, useProfilSportif, useReglagesAvis, useRefuge, useRegularite } from "../../data/commune";
import { useLogs, usePrefs } from "../../data/hooks";
import { t } from "../../i18n";
import { avisInscrit, inscrireTelephone, oublierTelephone } from "../../lib/avis";
import { ensurePermission } from "../../lib/reminders";
import { Button } from "../../ui/Button";
import { TextField } from "../../ui/Controls";
import { LocalSheet } from "../../ui/Sheet";
import { Skeleton } from "../../ui/Skeleton";
import { Txt } from "../../ui/Txt";
import { Failed, PartRow } from "../community/parts";
import { lower } from "../community/words";
import { Bascule } from "../planning/Commun";
import { image, nomDe, siens } from "./mots";
import { Carte, ChoixSport, Puces, Refus, Visage } from "./pieces";

/* i18n-dynamic: "commune.profil.niveau." i18n-dynamic: "commune.profil.but." i18n-dynamic: "commune.avis.motif." i18n-dynamic: "commune.avis.motifDetail." */
const NIVEAUX = ["debut", "regulier", "avance"] as const, BUTS = ["compagnie", "progresser", "decouvrir", "reprendre"] as const;

/* ---------- Le profil d'une relation, dans sa feuille ---------- */
export function ProfilDe({ owner, qui, onProposer }: { owner: string; qui: string; onProposer: (sport: string | null) => void }) {
  const p = useProfilSportif(owner, qui).data ?? {};
  const lignes = [(p.sports ?? []).map(Sports.label).join(", "), [p.level ? t(`commune.profil.niveau.${p.level}`) : "", p.seeks ? lower(t(`commune.profil.but.${p.seeks}`)) : "", p.area ?? ""].filter(Boolean).join(", ")].filter(Boolean);
  return (
    <>
      {lignes.length ? <View style={styles.serre} testID="profil-sportif">{lignes.map((l) => <Txt key={l}>{l}</Txt>)}</View> : null}
      <Button kind="secondary" label={t("commune.fil.proposer")} onPress={() => onProposer(p.sports?.[0] ?? null)} testID="person-proposer" />
    </>
  );
}

/* ---------- Le mien ---------- */
type Forme = { sports: string[]; level: string; seeks: string; area: string; page: string; visible: boolean; regularity: boolean };
const depart = (p: ProfilSportif | null): Forme => ({ sports: [...(p?.sports ?? [])], level: p?.level ?? "", seeks: p?.seeks ?? "", area: p?.area ?? "", page: p?.page ?? "", visible: p?.visible === true, regularity: p?.regularity === true });
export function ProfilSheet({ owner, visible, onClose }: { owner: string; visible: boolean; onClose: () => void }) {
  const lue = useProfilSportif(owner, null, visible), { geste, busy, notice, forget } = useGeste(owner), { logs } = useLogs(), favoris = usePrefs().favoriteSports, qc = useQueryClient();
  const [v, setV] = useState<Forme | null>(null), [trop, setTrop] = useState(false), pret = lue.lue;
  // La feuille part de ce que le serveur dit, une fois par ouverture : une relecture n'efface pas ce qu'on écrit.
  useEffect(() => { if (!visible) { setV(null); setTrop(false); forget(); } else if (pret) setV((x) => x ?? depart(lue.data)); }, [visible, pret]); // eslint-disable-line react-hooks/exhaustive-deps
  const proposes = useMemo(() => [...new Set([...(v?.sports ?? []), ...siens(logs, favoris)])], [v?.sports, logs, favoris]);
  const poser = (x: Partial<Forme>) => { setTrop(false); setV((y) => (y ? { ...y, ...x } : y)); };
  const sport = (id: string) => { if (!v) return; if (v.sports.includes(id)) poser({ sports: v.sports.filter((s) => s !== id) }); else if (v.sports.length < 6) poser({ sports: [...v.sports, id] }); else setTrop(true); };
  const garder = async () => {
    const r = await geste<ProfilSportif>("profil", "titan_sport_profile_save_v1", { p: { ...v, area: v!.area.trim() } }, null, { feuille: true, nomme: v!.visible, dit: t("commune.profil.garde") });
    if (!r.ok) return;
    if (r.value) qc.setQueryData(communeKey(owner, "profil", "moi"), r.value);
    onClose();
  };
  return (
    <LocalSheet visible={visible} tall onClose={onClose} title={t("commune.profil.titre")} footer={v ? <View style={styles.serre}><Refus>{notice || (trop ? t("commune.profil.six") : "")}</Refus><Button label={t("common.save")} loading={!!busy} onPress={garder} testID="profil-garder" /></View> : undefined}>
      {!v ? (lue.panne ? <Failed text={t("commune.erreur")} onRetry={() => { void lue.relire(); }} /> : <Skeleton rows={3} />) : (
        <View style={styles.forme} testID="profil-forme">
          <Txt>{t("commune.profil.phrase")}</Txt>
          <ChoixSport nom={t("commune.profil.sports")} sports={proposes} actif={v.sports} onChange={sport} testID="profil-sport" />
          <Puces nom={t("commune.profil.rythme")} options={NIVEAUX.map((id) => ({ id, libelle: t(`commune.profil.niveau.${id}`) }))} actif={v.level} onChange={(id) => poser({ level: v.level === id ? "" : id })} testID="profil-niveau" />
          <Puces nom={t("commune.profil.cherche")} options={BUTS.map((id) => ({ id, libelle: t(`commune.profil.but.${id}`) }))} actif={v.seeks} onChange={(id) => poser({ seeks: v.seeks === id ? "" : id })} testID="profil-but" />
          <TextField label={t("commune.profil.region")} placeholder={t("commune.profil.regionGris")} value={v.area} onChangeText={(area) => poser({ area })} maxLength={40} testID="profil-region" />
          <Bascule label={t("commune.profil.visible")} hint={t("commune.profil.visibleDetail")} value={v.visible} onChange={(x) => poser({ visible: x })} last testID="profil-visible" />
        </View>
      )}
    </LocalSheet>
  );
}

/* ---------- La régularité : face à soi, puis entre volontaires ---------- */
export function RegulariteCommune({ owner }: { owner: string }) {
  const lue = useRegularite(owner), mien = useProfilSportif(owner), { geste, busy } = useGeste(owner), qc = useQueryClient();
  if (!lue.lue) return lue.panne ? <Failed text={t("commune.regularite.erreur")} onRetry={() => { void lue.relire(); }} /> : <Skeleton rows={3} />;
  const v = lue.data, liste = v?.list ?? null, jours = (n: number | undefined) => t("common.days", { count: Number(n) || 0 });
  const changer = async () => {
    // Le profil s'enregistre en entier : sans l'avoir lu, on effacerait le reste.
    const p = mien.lue ? mien.data : (await mien.relire()).data;
    if (p === undefined) return;
    const f = depart(p ?? null), r = await geste<ProfilSportif>("regularite", "titan_sport_profile_save_v1", { p: { ...f, regularity: !liste } }, null, { relire: ["regularite"], nomme: !liste });
    if (r.ok && r.value) qc.setQueryData(communeKey(owner, "profil", "moi"), r.value);
  };
  return (
    <View style={styles.forme} testID="regularite">
      <View style={styles.serre}><Txt as="section">{t("commune.regularite.mienne", { jours: jours(v?.mine.now) })}</Txt><Txt as="secondary">{t("commune.regularite.avant", { jours: jours(v?.mine.before) })}</Txt></View>
      {liste ? (
        <>
          <View>{liste.map((p, i) => <PartRow key={p.id ?? i} face={<Visage p={p} />} name={nomDe(p)} amount={jours(p.days)} last={i === liste.length - 1} testID={`regularite-${p.me ? "moi" : p.id}`} />)}</View>
          {liste.length < 2 ? <Txt>{t("commune.regularite.seul")}</Txt> : null}
          <Txt as="secondary">{t("commune.regularite.calcul")}</Txt>
          <Button kind="text" label={t("commune.regularite.quitter")} loading={!!busy} onPress={changer} style={styles.debut} testID="regularite-quitter" />
        </>
      ) : (
        <>
          <Txt>{t("commune.regularite.phrase")}</Txt>
          <Txt as="secondary">{t("commune.regularite.calcul")}</Txt>
          <Button kind="secondary" label={t("commune.regularite.participer")} loading={!!busy} onPress={changer} testID="regularite-participer" />
        </>
      )}
    </View>
  );
}

/* ---------- Les avis du téléphone : cinq motifs, un par jour au plus, jamais la nuit ---------- */
export function AvisSheet({ owner, visible, onClose }: { owner: string; visible: boolean; onClose: () => void }) {
  const lue = useReglagesAvis(owner, visible), { geste, busy, notice, forget } = useGeste(owner), [ici, setIci] = useState(false), [dit, setDit] = useState<"" | "refuse" | "echec">(""), [attend, setAttend] = useState(false), v = lue.data;
  useEffect(() => { if (visible) { setDit(""); forget(); void avisInscrit(owner).then(setIci); } }, [visible, owner, forget]);
  const regler = (x: Partial<ReglagesAvis>) => geste<ReglagesAvis>("avis", "titan_notice_prefs_v1", { p: { ...v, ...x } }, "avis", { feuille: true });
  const recevoir = async (oui: boolean) => {
    setDit("");
    setAttend(true);
    try {
      if (!oui) { await oublierTelephone(owner); setIci(false); }
      else if (!(await ensurePermission(() => ask(t("commune.avis.demandeTitre"), t("commune.avis.demandePhrase"), { confirmLabel: t("common.continue") })))) setDit("refuse");
      else { await inscrireTelephone(owner); setIci(true); }
      void lue.relire();
    } catch { setDit("echec"); }
    finally { setAttend(false); }
  };
  return (
    <LocalSheet visible={visible} onClose={onClose} title={t("commune.avis.titre")}>
      {!v ? (lue.panne ? <Failed text={t("commune.erreur")} onRetry={() => { void lue.relire(); }} /> : <Skeleton rows={4} />) : (
        <View style={styles.forme} testID="avis-forme">
          <Txt>{t("commune.avis.phrase")}</Txt>
          <View>
            <Bascule label={t("commune.avis.ici")} value={ici} disabled={attend} onChange={(x) => { void recevoir(x); }} last={!ici} testID="avis-ici" />
            {ici ? Commune.MOTIFS.map((m: Motif, i) => <Bascule key={m} label={t(`commune.avis.motif.${m}`)} hint={t(`commune.avis.motifDetail.${m}`)} value={v[m] !== false} disabled={!!busy} onChange={(x) => { void regler({ [m]: x }); }} last={i === Commune.MOTIFS.length - 1} testID={`avis-${m}`} />) : null}
          </View>
          {dit ? <View style={styles.serre}><Refus>{t(dit === "refuse" ? "commune.avis.refuse" : "commune.avis.echec")}</Refus>{dit === "refuse" ? <Button kind="secondary" label={t("commune.avis.ouvrir")} onPress={() => { void Linking.openSettings(); }} testID="avis-reglages" /> : null}</View> : null}
          {ici ? <Puces nom={t("commune.avis.parJour")} options={[1, 2, 3].map((n) => ({ id: String(n), libelle: String(n) }))} actif={String(v.perDay)} onChange={(n) => { void regler({ perDay: Number(n) }); }} testID="avis-par-jour" /> : null}
          <Txt as="secondary">{t("commune.avis.nuit")}</Txt>
          <Refus>{notice}</Refus>
        </View>
      )}
    </LocalSheet>
  );
}

/* ---------- Le refuge d'un club ---------- */
export function RefugeClub({ owner, club }: { owner: string; club: string }) {
  const v = useRefuge(owner, club).data;
  if (!v) return null;
  const n = Number(v.seasons) || 0, dit = n ? t("commune.refuge.saisons", { count: n }) : t("commune.refuge.debut");
  return <Carte source={image("salle", Math.min(3, n))} dit={`${t("commune.refuge.titre")}, ${dit}`} testID="club-refuge"><Txt as="row">{t("commune.refuge.titre")}</Txt><Txt as="secondary">{dit}</Txt></Carte>;
}

const styles = StyleSheet.create({
  serre: { gap: 4 },
  forme: { gap: 20, paddingTop: 8 },
  debut: { alignSelf: "flex-start", paddingHorizontal: 0 },
});
