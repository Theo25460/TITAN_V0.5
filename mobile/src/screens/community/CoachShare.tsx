/* « Ce que mon coach voit » (L8, COA-04): what is shared, how to change it, the exact list the coach reads, and the end of the follow. The
   sharing itself is the server's; every change says its new state after the server answered. */
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { t } from "../../i18n";
import { Button } from "../../ui/Button";
import { sheetsClosed } from "../../ui/modalTurn";
import { ListRow, Section } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Bascule, Confirmer, type DemandeConfirmer, Erreur, RangeeJour, TousSports } from "../planning/Commun";
import { SharedList, sharing, useStop, Values, Words } from "./CoachParts";
import { type CoachLink, freshLink, nameOf, portal, serverDay, sportName, useFollows, useGesture } from "./coachReads";

export function ShareSheet({ owner, link, visible, onClose, onStopped }: { owner: string; link: CoachLink; visible: boolean; onClose: () => void; onStopped?: () => void }) {
  const [editing, setEditing] = useState(false), [asked, setAsked] = useState<DemandeConfirmer | null>(null), stop = useStop(owner, "athlete"), served = useFollows(owner).data?.effort === true;
  const then = async (next: () => void) => { onClose(); await sheetsClosed(); next(); };
  return (
    <>
      <LocalSheet visible={visible} onClose={onClose} title={t("coach.partage.titre")} tall footer={<Button kind="danger" label={t("coach.arreter.oui")} onPress={() => then(() => setAsked(stop.ask(link, onStopped)))} testID={`coach-revoke-${link.id}`} />}>
        <View style={styles.body} testID="coach-share">
          <Words>{t("coach.partage.aide", { nom: nameOf(link, "athlete") })}</Words>
          <Values rows={sharing(link, served)} testID="coach-share-scope" />
          <Button kind="secondary" label={t("coach.partage.modifier")} onPress={() => then(() => setEditing(true))} testID="coach-share-edit" />
          {link.paused ? null : <Section title={t("coach.partage.exacte")}><SharedList owner={owner} link={link} side="athlete" enabled={visible} /></Section>}
        </View>
      </LocalSheet>
      <ScopeSheet owner={owner} link={link} served={served} visible={editing} onClose={() => setEditing(false)} />
      <Confirmer demande={asked} occupe={stop.busy} onClose={() => setAsked(null)} />
    </>
  );
}

/** The day it starts, the sport, the detail, the notes, and the effort on a server that knows it (F9): the settings of the server, nothing else. */
function ScopeSheet({ owner, link, served, visible, onClose }: { owner: string; link: CoachLink; served: boolean; visible: boolean; onClose: () => void }) {
  const { run, busy } = useGesture(owner), qc = useQueryClient(), today = serverDay();
  const now = { since: link.since_date ?? today, sport: link.sport ?? null, details: !!link.share_details, notes: !!link.share_notes, effort: !!link.share_effort };
  const [v, setV] = useState(now), [sports, setSports] = useState(false), [error, setError] = useState("");
  const base = useRef(now);
  useEffect(() => { if (visible) { setV(now); base.current = now; setError(""); } }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  // Changed elsewhere meanwhile: what the person has not touched here takes its value of now, what they have set stays.
  useEffect(() => {
    const was = base.current;
    base.current = now;
    setV((x) => ({ since: x.since === was.since ? now.since : x.since, sport: x.sport === was.sport ? now.sport : x.sport, details: x.details === was.details ? now.details : x.details, notes: x.notes === was.notes ? now.notes : x.notes, effort: x.effort === was.effort ? now.effort : x.effort }));
  }, [link.revision]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = async () => {
    const refused = await run("scope", async () => portal(owner, "scope", { link_id: link.id, revision: freshLink(qc, owner, link.id).revision ?? null, since_date: v.since, sport: v.sport, share_details: v.details, share_notes: v.notes, ...(served ? { share_effort: v.effort } : {}) }), { done: t("coach.partage.modifie"), read: [["suivis"], [link.id]] });
    if (refused) setError(refused); else onClose();
  };
  return (
    <LocalSheet visible={visible} onClose={onClose} title={t("coach.partage.modifier")} footer={
      <View style={styles.foot}><Erreur testID="coach-scope-error">{error}</Erreur><Button label={t("coach.enregistrer")} loading={busy === "scope"} onPress={save} testID="coach-scope-save" /></View>
    }>
      <View testID="coach-scope">
        <RangeeJour libelle={t("coach.partage.aPartir")} jour={v.since} max={today} onChange={(since) => setV((x) => ({ ...x, since }))} testID="coach-scope-since" />
        <ListRow title={t("coach.seance.sport")} note={sportName(v.sport)} onPress={() => setSports(true)} testID="coach-scope-sport" />
        {v.sport ? <Button kind="text" label={t("coach.tousSports")} onPress={() => setV((x) => ({ ...x, sport: null }))} style={styles.start} testID="coach-scope-all" /> : null}
        <Bascule label={t("coach.partage.details")} hint={t("coach.partage.detailsAide")} value={v.details} onChange={(details) => setV((x) => ({ ...x, details }))} testID="coach-scope-details" />
        <Bascule label={t("coach.partage.notes")} hint={t("coach.partage.notesAide")} value={v.notes} onChange={(notes) => setV((x) => ({ ...x, notes }))} last={!served} testID="coach-scope-notes" />
        {served ? <Bascule label={t("coach.partage.ressenti")} hint={t("coach.partage.ressentiAide")} value={v.effort} onChange={(effort) => setV((x) => ({ ...x, effort }))} last testID="coach-scope-effort" /> : null}
      </View>
      <TousSports visible={sports} onClose={() => setSports(false)} onChoisir={(sport) => setV((x) => ({ ...x, sport }))} />
    </LocalSheet>
  );
}

const styles = StyleSheet.create({ body: { gap: 16, paddingBottom: 8 }, foot: { gap: 8 }, start: { alignSelf: "flex-start", marginLeft: -12 } });
