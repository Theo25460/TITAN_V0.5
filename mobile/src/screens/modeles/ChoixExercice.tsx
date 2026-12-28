/* N2 : choisir un exercice, dans une séance ou dans un modèle. Les tiens d'abord, puis la bibliothèque. Toucher une ligne la prend ; le bouton
   d'à côté montre le geste. Un nom qui n'existe nulle part se crée. Une seule feuille : la fiche et la création y prennent la place de la
   liste, et la croix y ramène. */
import { useEffect, useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { Modeles, Structure } from "../../core";
import type { ExerciseDraft } from "../../core/session";
import type { Genre, MonExercice } from "../../core/structureTypes";
import { garderExercice, garderModele, refusDit, retirerExercice, useChangerModeles, useModeles } from "../../data/modeles";
import { t } from "../../i18n";
import type { MessageKey } from "../../i18n/messages";
import { chercherExercices, detailExercice, deMien, nomExercice, nomMateriel, nomMuscle, type Choix } from "../../lib/bibliotheque";
import { remplacerExercice } from "../../lib/structure";
import { feuille } from "../../theme/mode";
import { colors, layout } from "../../theme/tokens";
import { Button, IconButton, TARGET } from "../../ui/Button";
import { Chip, SearchField, TextField } from "../../ui/Controls";
import { useMessage } from "../../ui/Message";
import { ListRow } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { InsetContext, Txt } from "../../ui/Txt";
import { Choisir, Puces } from "../planning/Commun";
import { SchemaExercice } from "./SchemaExercice";

/** Ce qui part dans la séance : le nom gardé, l'exercice quand il est connu, ce qui se compte (vide : on ne sait pas). */
export type Pris = { name: string; ex: string; kind: ExerciseDraft["kind"] | "" };
type Brouillon = Omit<MonExercice, "id"> & { id?: string };
const COMPTES: Genre[] = ["weighted", "bodyweight", "hold"];

export function ChoixExercice({ titre, corporel, journal, ajoute = false, onPick, onClose }: { titre: string; corporel: boolean; /** Ses exercices, les plus récents d'abord. */ journal: string[]; /** Il s'ajoute à la séance ; sinon il se choisit. */ ajoute?: boolean; onPick: (p: Pris) => void; onClose: () => void }) {
  const lib = useModeles(), changer = useChangerModeles();
  const [mots, setMots] = useState(""), [muscle, setMuscle] = useState("");
  const [fiche, setFiche] = useState<Choix | null>(null), [creation, setCreation] = useState<Brouillon | null>(null), [retire, setRetire] = useState<MonExercice | null>(null);
  const siens = lib?.exercises;
  const { miens, liste, connu } = useMemo(() => chercherExercices(mots, { muscle, miens: siens ?? [], journal, corporel }), [mots, muscle, siens, journal, corporel]);
  const prendre = (c: Choix) => onPick({ name: c.garde, ex: c.ex, kind: corporel && c.genre === "weighted" ? "bodyweight" : c.genre });
  const creer = mots.trim().slice(0, 80);
  const nouveau = () => setCreation({ name: creer, muscle: "corps", equipment: "autre", kind: corporel ? "bodyweight" : "weighted", note: "" });

  if (creation) return <Creation depart={creation} onClose={() => setCreation(null)} onFait={(c) => { setCreation(null); if (creation.id) setFiche(null); else prendre(c); }} />;
  if (fiche) {
    const supprimer = async () => { setRetire(fiche.mien!); setFiche(null); await changer(retirerExercice(fiche.mien!.id)); };
    return (
      <LocalSheet key="fiche" visible onClose={() => setFiche(null)} title={fiche.nom} footer={<Button label={t(ajoute ? "modeles.exo.ajouter" : "modeles.exo.choisir")} onPress={() => prendre(fiche)} testID="fiche-prendre" />}>
        <View style={{ gap: 16 }} testID="fiche-exercice">
          <SchemaExercice schema={fiche.schema} nom={fiche.nom} />
          {detailExercice(fiche) ? <Txt as="secondary">{detailExercice(fiche)}</Txt> : null}
          {fiche.consigne ? <Txt>{fiche.consigne}</Txt> : null}
          {fiche.mien ? (
            <View>
              <ListRow title={t("modeles.exo.changer")} onPress={() => setCreation(fiche.mien!)} testID="fiche-changer" />
              <ListRow title={t("modeles.exo.supprimer")} danger chevron={false} last onPress={() => void supprimer()} testID="fiche-supprimer" />
            </View>
          ) : null}
        </View>
      </LocalSheet>
    );
  }
  const rangee = (c: Choix, i: number, tous: Choix[]) => (
    <View key={c.ex || c.garde} style={[styles.rangee, i < tous.length - 1 && styles.trait]}>
      <InsetContext.Provider value={c.ex ? TARGET : 0}><View style={{ flex: 1 }}><ListRow title={c.nom} detail={detailExercice(c) || undefined} chevron={false} last onPress={() => prendre(c)} testID={`exo-${c.ex || c.garde}`} /></View></InsetContext.Provider>
      {c.ex ? <IconButton icon="info" label={t("modeles.exo.voir", { nom: c.nom })} onPress={() => setFiche(c)} testID={`voir-${c.ex}`} /> : null}
    </View>
  );
  const groupe = (nom: string, tous: Choix[]) => (tous.length ? <View style={{ marginTop: 16 }}><Txt as="section" style={{ paddingBottom: 4 }}>{nom}</Txt>{tous.map(rangee)}</View> : null);
  return (
    <LocalSheet key="liste" tall visible onClose={onClose} title={titre}>
      <SearchField label={t("entry.sets.search")} value={mots} onChangeText={setMots} autoFocus maxLength={80} testID="exo-recherche" onSubmitEditing={() => { if (!mots.trim()) return; const premier = miens[0] ?? liste[0]; if (premier) prendre(premier); else nouveau(); }} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.filtres} contentContainerStyle={styles.puces} accessibilityLabel={t("modeles.exo.muscle")}>
        {Modeles.MUSCLES.map((m) => <Chip key={m} label={nomMuscle(m)} selected={muscle === m} onPress={() => setMuscle(muscle === m ? "" : m)} testID={`exo-muscle-${m}`} />)}
      </ScrollView>
      {retire ? <ListRow title={t("modeles.exo.supprime")} last control={<Button kind="text" label={t("routines.annuler")} onPress={async () => { const e = retire; setRetire(null); await changer(garderExercice(e), { retour: true }); }} testID="exo-annuler" />} testID="exo-supprime" /> : null}
      {creer && !connu ? <ListRow title={t("modeles.exo.creer", { nom: creer })} chevron={false} onPress={nouveau} testID="exo-creer" /> : null}
      {groupe(t("modeles.exo.miens"), miens)}
      {groupe(t("modeles.exo.bibliotheque"), liste)}
      {miens.length || liste.length || (creer && !connu) ? null : <Txt as="secondary" style={{ paddingTop: 16 }} accessibilityLiveRegion="polite" testID="exo-aucun">{t("modeles.exo.aucun")}</Txt>}
    </LocalSheet>
  );
}

/** Un exercice à soi, créé ou modifié. */
// i18n-dynamic: "modeles.exo.comptes."
function Creation({ depart, onFait, onClose }: { depart: Brouillon; onFait: (c: Choix) => void; onClose: () => void }) {
  const lib = useModeles(), changer = useChangerModeles(), say = useMessage();
  const [v, setV] = useState(depart), [refus, setRefus] = useState("");
  const garder = async () => {
    const e = { ...v, name: v.name.replace(/\s+/g, " ").trim(), note: v.note.trim() }, op = garderExercice(e), non = await changer(op);
    // La liste à soi est pleine : le nom sert quand même pour cette séance, comme avant.
    const pleine = !!non && !v.id && non === refusDit("plein", lib, "exercise");
    if (non && !pleine) return setRefus(non);
    if (pleine) say({ text: non });
    onFait({ ...deMien({ ...e, id: op.id }), ...(pleine ? { ex: "" } : {}) });
  };
  const choix = <K extends "muscle" | "equipment" | "kind">(champ: K, nom: string, tous: readonly Brouillon[K][], dire: (x: Brouillon[K]) => string) => (
    <View><Txt as="secondary">{nom}</Txt><Puces nom={nom} options={tous.map((x) => ({ id: x, libelle: dire(x) }))} actif={v[champ]} onChange={(x) => setV({ ...v, [champ]: x })} testID={`creation-${champ}`} /></View>
  );
  return (
    <LocalSheet key="creation" tall visible onClose={onClose} title={v.id ? depart.name : t("modeles.exo.creerTitre")} footer={<Button label={t(v.id ? "common.save" : "modeles.exo.ajouter")} onPress={garder} testID="creation-garder" />}>
      <View style={{ gap: 20 }}>
        <TextField label={t("modeles.exo.nom")} value={v.name} onChangeText={(name) => { setRefus(""); setV({ ...v, name }); }} error={refus || undefined} maxLength={Structure.MAX.nom} testID="creation-nom" />
        {choix("muscle", t("modeles.exo.muscle"), Modeles.MUSCLES, nomMuscle)}
        {choix("equipment", t("modeles.exo.materiel"), Modeles.MATERIEL, nomMateriel)}
        {choix("kind", t("modeles.exo.compte"), COMPTES, (g) => t(`modeles.exo.comptes.${g}` as MessageKey))}
        <TextField label={t("modeles.exo.note")} value={v.note} onChangeText={(note) => setV({ ...v, note })} maxLength={Modeles.NOTE} multiline testID="creation-note" />
      </View>
    </LocalSheet>
  );
}

/** Remplacer un exercice de la séance : pour aujourd'hui, ou aussi dans le modèle d'où elle vient. Les séries déjà faites restent à l'ancien. */
export function RemplacerExercice({ exercices, i, corporel, journal, origine, onChange, onClose }: { exercices: ExerciseDraft[]; i: number; corporel: boolean; journal: string[]; origine?: string; onChange: (e: ExerciseDraft[]) => void; onClose: () => void }) {
  const lib = useModeles(), changer = useChangerModeles(), say = useMessage();
  const [pris, setPris] = useState<Pris | null>(null);
  const e = exercices[i], avant = e?.remplace ?? e?.name.trim() ?? "", modele = lib?.templates.find((m) => m.id === origine);
  const dedans = modele?.structure.parts.some((p) => p.blocks?.some((b) => Structure.cle(b.name) === Structure.cle(avant)));
  const autres = useMemo(() => journal.filter((n) => Structure.cle(n) !== Structure.cle(e?.name ?? "")), [journal, e?.name]);
  useEffect(() => { if (!e) onClose(); }, [e, onClose]);
  if (!e) return null;
  const poser = async (p: Pris, suite: boolean) => {
    const kind = p.kind || e.kind;
    onChange(remplacerExercice(exercices, i, { name: p.name, kind, ...(p.ex ? { ex: p.ex } : {}) }, !suite));
    onClose();
    const structure = suite && modele ? Modeles.remplacer(modele.structure, avant, { name: p.name, kind, ...(p.ex ? { ex: p.ex } : {}) }) : null;
    const non = structure && modele ? await changer(garderModele(modele.title, structure, modele.id)) : "";
    say({ text: non || t(structure ? "modeles.modeleChange" : "modeles.remplace") });
  };
  return pris
    ? <Choisir visible titre={t("modeles.remplacerQuand")} options={[{ id: "jour", libelle: t("modeles.aujourdhui") }, { id: "suite", libelle: t("modeles.suite") }]} onChoisir={(x) => void poser(pris, x === "suite")} onClose={onClose} testID="remplacer" />
    : <ChoixExercice titre={t("modeles.remplacerTitre", { nom: nomExercice(e.name) })} corporel={corporel} journal={autres} onPick={(p) => (dedans ? setPris(p) : void poser(p, false))} onClose={onClose} />;
}

const styles = feuille(() => ({
  rangee: { flexDirection: "row", alignItems: "center" },
  trait: { borderBottomWidth: 1, borderBottomColor: colors.line2 },
  filtres: { flexGrow: 0, marginHorizontal: -layout.margin, marginTop: 8 },
  puces: { gap: 8, paddingHorizontal: layout.margin },
}));
