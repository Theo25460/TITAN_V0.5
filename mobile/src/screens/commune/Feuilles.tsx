/* Les feuilles de la Cordée (N8) : la former ou la rejoindre, inviter, commencer un ouvrage, aider autrement, ses réglages, sa chronique, un
   membre. Chaque refus se lit dans la feuille où il arrive ; ce qui ne se défait pas demande d'abord. */
import { useEffect, useState } from "react";
import { Share, StyleSheet, View } from "react-native";
import { ChoisirNom } from "../../components/ChoisirNom";
import { Alert } from "../../components/Dialog";
import { usePlayerSafety, type SafetyTarget } from "../../components/PlayerSafety";
import { Commune, type OuvrageId } from "../../core/commune";
import { Cordee as Routes } from "../../core/cordee";
import * as api from "../../data/api";
import { agirCordee, communeKey, type Cordee, type Geste, type Membre, type Ouvrage, type VueCordee, useGeste } from "../../data/commune";
import { useSocial } from "../../data/hooks";
import { t } from "../../i18n";
import { guildInviteUrl } from "../../lib/invite";
import { layout } from "../../theme/tokens";
import { Button, IconButton } from "../../ui/Button";
import { Chip, TextField } from "../../ui/Controls";
import { sheetsClosed } from "../../ui/modalTurn";
import { ListRow, Section } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";
import { pitches } from "../community/CordeeSheets";
import { Chips, Face, Mark, Notes, useLast } from "../community/parts";
import { useCordees } from "../community/reads";
import { image, jourMois, nomDe, nomOuvrage, noms } from "./mots";
import { Carte, Refus, Visage, Vue } from "./pieces";

type Feuille = { owner: string; visible: boolean; onClose: () => void };
const REGLES = Commune.REGLES;

/* ---------- Former, ou rejoindre avec un code ---------- */
/** `avec` : la personne du duo d'avant, invitée dès que la Cordée existe. */
export type Forme = { mode: "former" | "code"; code?: string; avec?: string } | null;
export function FormeCordee({ owner, forme, onClose, onFaite }: { owner: string; forme: Forme; onClose: () => void; onFaite: (seul: boolean) => void }) {
  const { geste, act, busy, notice, forget } = useGeste(owner), f = useLast(forme);
  const [texte, setTexte] = useState(""), [erreur, setErreur] = useState("");
  useEffect(() => { if (forme) { setTexte(forme.code ?? ""); setErreur(""); forget(); } }, [forme, forget]);
  const code = f?.mode === "code", mots = texte.trim();
  const valider = async () => {
    if (code ? !mots : mots.length < 2) return setErreur(t(code ? "commune.codePhrase" : "commune.refus.CREW_NAME"));
    setErreur("");
    const r = await act("forme", () => (code ? api.guildJoin(mots.toUpperCase()) : api.guildCreate(mots, "")), { sheet: true, named: true, done: t(code ? "commune.bienvenue" : "commune.formee"), read: [communeKey(owner)] });
    if (!r.ok) return;
    if (f?.avec) await agirCordee(geste, "invite", { user: f.avec }, { dit: t("commune.inviteEnvoyee") });
    onClose();
    onFaite(!code && !f?.avec);
  };
  return (
    <LocalSheet visible={!!forme} onClose={onClose} title={t(code ? "commune.code" : "commune.former")} footer={<Button label={t(code ? "commune.rejoindre" : "commune.former")} loading={!!busy} onPress={valider} testID="cordee-forme-oui" />}>
      <View style={styles.corps} testID={`cordee-forme-${f?.mode ?? "former"}`}>
        <Txt>{t(code ? "commune.codePhrase" : "commune.formerPhrase")}</Txt>
        <TextField label={t(code ? "commune.codeChamp" : "commune.nomChamp")} value={texte} onChangeText={setTexte} maxLength={code ? 16 : 28} autoCapitalize={code ? "characters" : "sentences"} autoCorrect={!code} placeholder={code ? "G-AB12" : undefined} error={erreur || notice || undefined} testID="cordee-champ" />
        <Txt as="secondary">{t("commune.voient")}</Txt>
      </View>
      <ChoisirNom />
    </LocalSheet>
  );
}

/* ---------- Inviter ---------- */
const partager = (c: Cordee) => Share.share({ message: `${t("commune.lienTexte", { nom: c.name })} ${guildInviteUrl(c.code ?? "")}` }).catch(() => {});
export function InviterCordee({ owner, cordee: c, visible, onClose }: Feuille & { cordee: Cordee | null }) {
  const { geste, busy, notice } = useGeste(owner), friends = useSocial().data?.friends ?? [];
  if (!c) return null;
  const dedans = new Set(c.members.map((m) => m.id)), attendent = new Set(c.invited.map((m) => m.id)), libres = friends.filter((f) => !dedans.has(f.id));
  return (
    <LocalSheet visible={visible} onClose={onClose} title={t("commune.inviterTitre")}>
      <View style={styles.corps} testID="cordee-inviter">
        {libres.length ? (
          <View>
            {libres.map((f, i) => <ListRow key={f.id} visual={<Face id={f.avatar} who={f.id} name={f.name} />} title={f.name} last={i === libres.length - 1} note={attendent.has(f.id) ? t("commune.attend") : undefined} testID={`inviter-${f.id}`}
              control={attendent.has(f.id) ? undefined : <Button kind="secondary" label={t("community.friends.invite")} accessibilityLabel={`${t("community.friends.invite")}, ${f.name}`} loading={busy === `invite-${f.id}`} onPress={() => geste<VueCordee>(`invite-${f.id}`, "titan_crew_act_v1", { p_action: "invite", p: { user: f.id } }, "cordee", { feuille: true, nomme: true, dit: t("commune.inviteEnvoyee") })} testID={`inviter-oui-${f.id}`} />} />)}
          </View>
        ) : null}
        <Refus>{notice}</Refus>
        {c.code ? <Button kind={libres.length ? "secondary" : "primary"} icon="share" label={t("commune.ligne.lien")} onPress={() => { void partager(c); }} testID="cordee-lien" /> : null}
        <Txt as="secondary">{t("commune.inviterPhrase", { code: c.code ?? "" })}</Txt>
      </View>
    </LocalSheet>
  );
}

/* ---------- Commencer un ouvrage ---------- */
export function CommencerSheet({ owner, cordee: c, ouvrage, onClose }: { owner: string; cordee: Cordee; ouvrage: OuvrageId | null; onClose: () => void }) {
  const { geste, busy, notice } = useGeste(owner), id = useLast(ouvrage), x = Commune.OUVRAGES.find((o) => o.id === id);
  if (!x) return null;
  const n = Math.max(REGLES.objectifMin, c.count * REGLES.objectifSemaine * x.semaines);
  const oui = async () => { const r = await agirCordee(geste, "start", { work: x.id }, { feuille: true, dit: t("commune.commence") }); if (r.ok) onClose(); };
  return (
    <LocalSheet visible={!!ouvrage} onClose={onClose} title={nomOuvrage(x.id)} footer={<View style={styles.pied}><Refus>{notice}</Refus><Button label={t("commune.commencer")} loading={!!busy} onPress={oui} testID="ouvrage-commencer" /></View>}>
      <View style={styles.corps} testID={`commencer-${x.id}`}>
        <Vue source={image(x.id, 3)} />
        <Txt>{t("commune.commencerPhrase", { pierres: t("commune.pierres", { count: n }), duree: t("commune.duree", { count: x.semaines }) })}</Txt>
        <Notes lines={[t("commune.regles.pierre"), t("commune.regles.baisse"), t("commune.regles.noms")]} />
      </View>
    </LocalSheet>
  );
}

/* ---------- Aider autrement : les mots gravés, le décor, le feu, une pause ---------- */
/* i18n-dynamic: "commune.decor." (les trois décors) */
export function AiderSheet({ owner, ouvrage, jusquau = null, visible, onClose }: Feuille & { ouvrage: Ouvrage | null; /** Ma pause, si elle court. */ jusquau?: string | null }) {
  const { geste, busy, notice, forget } = useGeste(owner), o = useLast(ouvrage);
  const [page, setPage] = useState<"choix" | "inscription" | "decor">("choix"), [mots, setMots] = useState("");
  useEffect(() => { if (visible) { setPage("choix"); forget(); } }, [visible, forget]);
  if (!o) return null;
  const agir = (action: string, p: Record<string, unknown>, dit: string, nomme = false) => agirCordee(geste, action, p, { feuille: true, dit, nomme });
  const retour = () => { forget(); setPage("choix"); };
  const graver = async () => { if (mots.trim() && (await agir("inscription", { text: mots.trim() }, t("commune.role.gravee"), true)).ok) retour(); };
  const pause = jusquau ?? o.mine?.pausedUntil ?? null;
  return (
    <LocalSheet visible={visible} onClose={page === "choix" ? onClose : retour} title={t(page === "choix" ? "commune.role.titre" : page === "decor" ? "commune.role.decor" : "commune.role.inscription")}
      footer={page === "inscription" ? <Button label={t("commune.role.graver")} disabled={!mots.trim()} loading={!!busy} onPress={graver} testID="aider-graver" /> : undefined}>
      <View style={styles.corps} testID={`aider-${page}`}>
        {page === "inscription" ? (
          <>
            <TextField label={t("commune.role.inscriptionChamp")} value={mots} onChangeText={setMots} maxLength={REGLES.inscriptionMax} error={notice || undefined} testID="aider-mots" />
            <Txt as="secondary">{t("commune.role.inscriptionVoient")}</Txt>
          </>
        ) : page === "decor" ? (
          <>
            <View accessibilityRole="radiogroup">{Commune.DECORS.map((d, i) => <ListRow key={d} title={t(`commune.decor.${d}`)} selected={o.decor === d} last={i === Commune.DECORS.length - 1} onPress={async () => { if ((await agir("decor", { decor: d }, t("commune.role.decorFait"))).ok) retour(); }} testID={`decor-${d}`} />)}</View>
            <Refus>{notice}</Refus>
          </>
        ) : (
          <>
            <Txt>{t("commune.role.phrase")}</Txt>
            <View>
              <ListRow title={t("commune.role.inscription")} detail={o.inscription ? t("commune.cite", { texte: o.inscription }) : t("commune.role.inscriptionDetail")} onPress={() => { setMots(o.inscription ?? ""); setPage("inscription"); }} testID="aider-inscription-ouvrir" />
              <ListRow title={t("commune.role.decor")} detail={o.decor ? t(`commune.decor.${o.decor}`) : t("commune.role.decorDetail")} onPress={() => setPage("decor")} testID="aider-decor-ouvrir" />
              <ListRow title={t("commune.role.feu")} detail={t(o.fire ? "commune.role.feuAllume" : "commune.role.feuDetail")} chevron={false} last onPress={() => { void agir("feu", {}, t("commune.role.feuFait")); }} testID="aider-feu" />
            </View>
            <Section title={t("commune.pause.titre")}>
              <Txt as="secondary">{t("commune.pause.phrase")}</Txt>
              {pause ? <MaPause jusquau={pause} geste={geste} /> : <Chips label={t("commune.pause.titre")}>{[1, 2, 3, 4].map((n) => <Chip key={n} label={t("commune.duree", { count: n })} onPress={() => { void agir("pause", { weeks: n }, t("commune.pause.posee")); }} testID={`pause-${n}`} />)}</Chips>}
            </Section>
            <Refus>{notice}</Refus>
          </>
        )}
      </View>
    </LocalSheet>
  );
}
/** Ma pause : moi seul la lis. Les autres voient « Au refuge », jamais un jour manquant. */
export const MaPause = ({ jusquau, geste }: { jusquau: string; geste: Geste }) => (
  <View style={styles.pause} testID="ma-pause">
    <Txt>{t("commune.pause.jusquau", { jour: jourMois(jusquau) })}</Txt>
    <Button kind="secondary" label={t("commune.pause.finir")} onPress={() => { void agirCordee(geste, "pause", { weeks: 0 }, { dit: t("commune.pause.finie") }); }} style={styles.debut} testID="pause-finir" />
  </View>
);

/* ---------- Les réglages ---------- */
export function ReglagesCordee({ owner, cordee: c, visible, onClose, onQuittee }: Feuille & { cordee: Cordee | null; onQuittee: () => void }) {
  const { geste, act, busy, notice, forget } = useGeste(owner), safety = usePlayerSafety(), actuel = c?.name ?? "";
  const [nom, setNom] = useState(actuel);
  useEffect(() => { if (visible) { setNom(actuel); forget(); } }, [visible, actuel, forget]);
  if (!c) return null;
  const apres = (suite: () => void) => async () => { onClose(); await sheetsClosed(); suite(); };
  const demander = (titre: string, phrase: string, oui: string, faire: () => void) => apres(() => Alert.alert(titre, phrase, [{ text: t("common.cancel"), style: "cancel" }, { text: oui, style: "destructive", onPress: faire }]));
  const signaler: SafetyTarget[] = [...(c.owner ? [] : [{ kind: "guild" as const, targetId: c.id, name: c.name, where: "crew" }]), ...(c.work?.inscription && !c.work.inscribedByMe ? [{ kind: "work" as const, targetId: c.work.id, name: t("commune.signalement.work"), where: "crew_work" }] : [])];
  return (
    <LocalSheet visible={visible} onClose={onClose} title={t("commune.reglages")}>
      <View style={styles.corps} testID="cordee-reglages">
        <View style={styles.ligne}>
          <View style={styles.grandit}><Txt as="secondary">{t("commune.codeDe")}</Txt><Txt as="figureRow" selectable testID="cordee-code">{c.code || "—"}</Txt></View>
          <IconButton icon="share" label={t("commune.ligne.lien")} disabled={!c.code} onPress={() => { void partager(c); }} testID="cordee-partager" />
        </View>
        {c.owner ? (
          <View style={styles.pied}>
            <TextField label={t("commune.nomChamp")} value={nom} onChangeText={setNom} maxLength={28} error={notice || undefined} testID="cordee-renommer" />
            <Button kind="secondary" label={t("common.save")} disabled={nom.trim().length < 2 || nom.trim() === c.name} loading={busy === "rename"} onPress={() => { void agirCordee(geste, "rename", { name: nom.trim() }, { feuille: true, dit: t("commune.renommee") }); }} testID="cordee-renommer-oui" />
          </View>
        ) : null}
        <Notes lines={[t("community.team.kept"), t("commune.voient")]} />
        <View>
          {safety.canReport ? signaler.map((s) => <ListRow key={s.kind} title={`${t("community.guildChat.report")}, ${s.name}`} chevron={false} onPress={apres(() => safety.report(s))} testID={`cordee-signaler-${s.kind}`} />) : null}
          {c.owner && c.work ? <ListRow title={t("commune.arreter")} danger chevron={false} onPress={demander(t("commune.arreterTitre"), t("commune.arreterPhrase"), t("commune.arreter"), () => { void agirCordee(geste, "close", {}, { dit: t("commune.arrete") }); })} testID="cordee-arreter" /> : null}
          <ListRow title={t("commune.quitter")} danger chevron={false} last onPress={demander(t("commune.quitterTitre", { nom: c.name }), t("commune.quitterPhrase"), t("commune.quitter"), async () => {
            const r = await act("quitter", () => api.guildLeave(), { done: t("commune.quittee"), read: [communeKey(owner)] });
            if (r.ok) onQuittee();
          })} testID="cordee-quitter" />
        </View>
      </View>
    </LocalSheet>
  );
}

/* ---------- Un membre ---------- */
export function MembreSheet({ owner, cordee: c, membre, onClose, onProposer, onPage }: { owner: string; cordee: Cordee; membre: Membre | null; onClose: () => void; onProposer: (m: Membre) => void; onPage: (m: Membre) => void }) {
  const { geste } = useGeste(owner), safety = usePlayerSafety(), friends = useSocial().data?.friends ?? [], m = useLast(membre);
  if (!m?.id) return null;
  const ami = friends.some((f) => f.id === m.id), apres = (suite: () => void) => async () => { onClose(); await sheetsClosed(); suite(); }, cible: SafetyTarget = { userId: m.id, name: nomDe(m), where: "guild_member" };
  return (
    <LocalSheet visible={!!membre} onClose={onClose} title={nomDe(m)}>
      <View style={styles.corps} testID={`membre-${m.id}`}>
        <View style={styles.ligne}><Visage p={m} size={64} /><Txt style={styles.grandit}>{m.days ? t("community.person.week", { days: t("common.days", { count: m.days.filter(Boolean).length }) }) : m.resting ? t("commune.auRefuge") : ""}</Txt></View>
        {ami ? <Button label={t("commune.fil.proposer")} onPress={apres(() => onProposer(m))} testID="membre-proposer" /> : null}
        <View>
          {ami ? <ListRow title={t("commune.saPage")} onPress={apres(() => onPage(m))} testID="membre-page" /> : null}
          {c.owner ? <ListRow title={t("commune.retirer")} chevron={false} testID="membre-retirer" onPress={apres(() => Alert.alert(t("commune.retirerTitre", { nom: nomDe(m) }), t("commune.retirerPhrase"), [
            { text: t("common.cancel"), style: "cancel" }, { text: t("commune.retirer"), style: "destructive", onPress: () => { void agirCordee(geste, "remove", { user: m.id }, { dit: t("commune.retiree", { nom: nomDe(m) }) }); } }]))} /> : null}
          {safety.canReport ? <ListRow title={t("community.guildChat.report")} chevron={false} onPress={apres(() => safety.report(cible))} testID="membre-signaler" /> : null}
          <ListRow title={t("community.main.block")} danger chevron={false} last onPress={apres(() => safety.block(cible))} testID="membre-bloquer" />
        </View>
      </View>
    </LocalSheet>
  );
}

/* ---------- La chronique : ce qui a été bâti, puis les anciennes routes ---------- */
export const useAnciennesRoutes = (owner: string) => useCordees(owner).list.filter((c) => c.status !== "active");
export function ChroniqueSheet({ owner, bati, visible, onClose, onRoute }: Feuille & { bati: Ouvrage[]; onRoute: (id: string) => void }) {
  const routes = useAnciennesRoutes(owner);
  return (
    <LocalSheet visible={visible} tall onClose={onClose} title={t("commune.chronique.titre")}>
      <View style={styles.corps} testID="chronique">
        {bati.map((o) => (
          <Carte key={o.id} source={image(o.work, 3, o.decor)} dit={nomOuvrage(o.work)} testID={`bati-${o.id}`}>
            <Txt as="row">{nomOuvrage(o.work)}</Txt>
            {o.inscription ? <Txt>{t("commune.cite", { texte: o.inscription })}</Txt> : null}
            {o.finishedAt ? <Txt as="secondary">{t("commune.chronique.par", { noms: [noms(o.names), o.others ? t("commune.chronique.autres", { count: o.others }) : ""].filter(Boolean).join(", "), jour: jourMois(o.finishedAt) })}</Txt> : null}
          </Carte>
        ))}
        {routes.length ? (
          <Section title={t("commune.chronique.routes")} first={!bati.length}>
            <View>{routes.map((c, i) => <ListRow key={c.id} visual={<Mark icon={c.status === "summited" ? "trophy" : "flag"} />} title={Routes.explain(c).route.name} detail={pitches(c)} last={i === routes.length - 1} onPress={async () => { onClose(); await sheetsClosed(); onRoute(c.id); }} testID={`route-${c.id}`} />)}</View>
          </Section>
        ) : null}
      </View>
    </LocalSheet>
  );
}

const styles = StyleSheet.create({
  corps: { gap: 16, paddingTop: 8 },
  pied: { gap: 8 },
  ligne: { flexDirection: "row", alignItems: "center", gap: 16, minHeight: layout.row },
  grandit: { flex: 1, gap: 2 },
  pause: { gap: 8 },
  debut: { alignSelf: "flex-start" },
});
