/* N2 : la séance structurée dans l'application. Les mêmes cas que le site et que le serveur (tests/fixtures/seance-structuree.json), puis ce
   que l'application en fait : ouvrir, saisir, couper, reprendre, envoyer. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Modeles, Sports, Structure } from "../src/core";
import { buildSession, freshDraft, sanitizeDetails, sportEcrit, toPayload, type SessionDraft } from "../src/core/session";
import type { Bibliotheque, Structuree } from "../src/core/structureTypes";
import type { TrainingLog, TrainingPayload } from "../src/core/types";
import { cocherEffort, corrigerCibles, depuisCible, detaillable, detailModele, direBloc, direMesures, direSerie, enParties, modeleDe, modeleDuBrouillon, monterPartie, nomParties, nomSeance, oublie, ouvrirCibles, ouvrirModele, partieVide, refaireCibles, remplacerExercice, reprendreMesures, resumeModele, sansPartie, totalDit } from "../src/lib/structure";

const CAS = JSON.parse(readFileSync(join(__dirname, "../../tests/fixtures/seance-structuree.json"), "utf8")) as { valides: { nom: string; s: Structuree }[]; refuses: { nom: string; s: unknown }[] };
const NOW = new Date("2026-12-20T18:30:00Z"), ID = "00000000-0000-4000-8000-000000000001", MODELE = "11111111-1111-4111-8111-111111111111";
const envoyer = (d: SessionDraft, plus = false): TrainingPayload => { const b = buildSession(d, NOW); expect(b.errors).toEqual([]); return toPayload(b, d.sport, ID, "Europe/Paris", plus, NOW.getTime()); };
const enLog = (p: TrainingPayload) => ({ ...p, id: "l1", client_event_id: ID, user_id: "a", xp: 10, date: NOW.toISOString(), revision: 1 } as unknown as TrainingLog);
/** Coupure : le brouillon est écrit, l'application s'arrête, elle le relit. */
const couper = (d: SessionDraft): SessionDraft => { const lu = JSON.parse(JSON.stringify(d)) as SessionDraft; expect(lu).toEqual(d); return lu; };
const cible = (sets: object[], plus: object = {}) => ({ name: "Squat", kind: "weighted" as const, rest: 120, sets: sets.map((plan) => ({ plan })), ...plus });
const FORCE: Structuree = { v: 1, parts: [{ sport: "muscu_gym", blocks: [cible([{ reps: 8, kg: 60 }, { reps: 8, kg: 60 }, { reps: 6, kg: 70 }], { ex: "squat" }), { name: "Planche", kind: "hold", sets: [{ plan: { s: 45 } }] }] }] };

describe("le même format que le site et le serveur", () => {
  test.each(CAS.valides)("accepté : $nom", ({ s }) => {
    expect(Structure.valide(s)).toBe(true);
    const out = sanitizeDetails({ structure: s, performedAt: NOW.toISOString() }, "muscu_gym", NOW.getTime());
    expect(out.structure).toEqual(Structure.nettoyer(s));
    expect(Structure.valide(out.structure)).toBe(true);
  });
  test.each(CAS.refuses)("refusé : $nom", ({ s }) => {
    expect(Structure.valide(s)).toBe(false);
    const out = sanitizeDetails({ structure: s as Structuree, performedAt: NOW.toISOString() }, "muscu_gym", NOW.getTime());
    // Ce qui part est juste, ou ne part pas.
    if ("structure" in out) expect(Structure.valide(out.structure)).toBe(true);
  });
});

describe("ouvrir un modèle", () => {
  const ouvert = ouvrirModele({ id: MODELE, title: "Bas du corps", structure: FORCE }, freshDraft("muscu_gym", NOW));
  test("les cibles sont à côté, les cases sont vides, et rien ne s'enregistre tant que rien n'est fait", () => {
    expect(ouvert.structure).toEqual({ origine: MODELE, titre: "Bas du corps" });
    expect(ouvert.exercises[0]).toMatchObject({ name: "Squat", ex: "squat", rest: 120, sets: [{ weight: "", reps: "", prevu: { reps: 8, kg: 60 } }, { weight: "", reps: "" }, { weight: "", reps: "", prevu: { reps: 6, kg: 70 } }] });
    expect(buildSession(ouvert, NOW).errors.length).toBeGreaterThan(0);
  });
  test("une série faite, une autre laissée : le journal dit ce qui est fait, la structure garde ce qui était prévu", () => {
    const d = structuredClone(ouvert);
    Object.assign(d.exercises[0]!.sets[0]!, depuisCible(d.exercises[0]!.sets[0]!.prevu!), { done: true });
    Object.assign(d.exercises[0]!.sets[1]!, { weight: "62,5", reps: "7" });
    const p = envoyer(d);
    expect(p.details.exercises).toHaveLength(1);
    expect(p.details.exercises![0]!.setRows).toMatchObject([{ weight: 60, reps: 8 }, { weight: 62.5, reps: 7 }]);
    expect(p.details.structure).toEqual({ v: 1, from: MODELE, parts: [{ sport: "muscu_gym", blocks: [
      { ex: "squat", name: "Squat", kind: "weighted", rest: 120, sets: [{ plan: { reps: 8, kg: 60 }, done: { reps: 8, kg: 60 } }, { plan: { reps: 8, kg: 60 }, done: { reps: 7, kg: 62.5 } }, { plan: { reps: 6, kg: 70 } }] },
      { name: "Planche", kind: "hold", sets: [{ plan: { s: 45 } }] },
    ] }] });
    expect(JSON.stringify(p.details.exercises)).not.toContain("prevu");
    expect(Structure.bilan(Structure.lire(enLog(p)))).toMatchObject({ prevues: 4, faites: 2 });
  });
  test("les bornes d'une série restent celles du formulaire", () => {
    const d = structuredClone(ouvert);
    Object.assign(d.exercises[0]!.sets[0]!, { weight: "60", reps: "9999" });
    expect(buildSession(d, NOW).errors[0]).toMatchObject({ field: "exercises" });
  });
});

/** Le même brouillon sans son plan : ce que l'application envoyait avant les modèles. */
function sansStructure(d: SessionDraft): SessionDraft {
  if (!d.structure) return d;
  const { structure: _, ...reste } = d;
  return { ...reste, exercises: d.exercises.map(({ ex: _e, remplace: _r, partie: _p, ...e }) => ({ ...e, sets: e.sets.map(({ prevu: _s, ...s }) => s) })) };
}
/** Trois séances types par famille de sports, chacune avec un plan adapté à sa forme. */
const familles = Object.keys(Sports.FAMILY_LABEL).map((f) => [f, Sports.all().filter((s) => s.family === f).map((s) => s.id)] as const).filter(([, ids]) => ids.length);
const plan = (sport: string): Structuree => {
  const form = Sports.formOf(sport);
  if (form === "strength") return { ...FORCE, parts: [{ ...FORCE.parts[0]!, sport }] };
  if (form === "bodyweight") return { v: 1, parts: [{ sport, blocks: [{ name: "Pompes", kind: "bodyweight", sets: [{ plan: { reps: 12 } }, { plan: { reps: 10 } }] }] }] };
  return { v: 1, parts: [{ sport, plan: { min: 45, ...(form === "distance" ? { km: 8 } : form === "swim" ? { m: 1500 } : {}) }, blocks: [{ name: "400 m", kind: "effort", rest: 90, sets: Array.from({ length: 6 }, () => ({ plan: { m: 400 } })) }] }] };
};
const faire = (d: SessionDraft): SessionDraft => {
  const form = Sports.formOf(d.sport), mesures = d.structure?.plan ? reprendreMesures(d.structure.plan, d.sport) : {}, { distance, ...temps } = mesures;
  const fait: SessionDraft = { ...d, ...temps, ...(distance ? (form === "swim" ? { meters: distance } : { distance }) : {}), exercises: d.exercises.map((e) => ({ ...e, sets: e.sets.map((s) => (s.prevu ? { ...s, ...depuisCible(s.prevu), done: true } : s)) })) };
  if (form === "climbing") fait.climbing = { ...fait.climbing, attempts: "5", successes: "3", best: "6A" };
  if (form === "practice" && !["min", "h"].includes(Sports.unitOf(d.sport))) fait.value = "3";
  return fait.structure?.efforts ? { ...fait, structure: { ...fait.structure, efforts: cocherEffort(fait.structure.efforts, 0, true) } } : fait;
};
describe.each(familles)("trois séances types, famille %s", (_, ids) => {
  test.each([...new Set([ids[0]!, ids[Math.floor(ids.length / 2)]!, ids[ids.length - 1]!])])("%s : prévue, coupée, faite, envoyée, refaite", (sport) => {
    const ouvert = couper(ouvrirModele({ id: MODELE, title: "Type", structure: plan(sport) }, freshDraft(sport, NOW)));
    const fait = couper(faire(ouvert)), p = envoyer(fait), { structure, ...details } = p.details;
    expect(Structure.valide(structure)).toBe(true);
    expect(structure!.from).toBe(MODELE);
    // À côté de la structure, la séance est exactement celle qu'elle serait sans modèle.
    const { structure: _s, ...sansPlan } = envoyer(sansStructure(fait)).details;
    expect(_s).toBeUndefined();
    expect(details).toEqual(sansPlan);
    // Refaite, elle revient en cibles, les cases vides ; et son modèle est celui de départ.
    const log = enLog(p), refaite = refaireCibles(log, freshDraft(sport, NOW))!;
    expect(refaite.structure?.plan ?? null).toEqual(plan(sport).parts[0]!.plan ?? null);
    expect(refaite.exercises.every((e) => e.sets.every((s) => !s.reps && !s.weight && !s.seconds && !s.done))).toBe(true);
    expect(modeleDe(log)).toEqual(Structure.nettoyer(plan(sport)));
  });
});

test("les 260 sports : un brouillon sans modèle est le même objet, drapeau fermé ou ouvert ; avec un plan, seul details.structure s'ajoute", () => {
  for (const { id } of Sports.all()) {
    const d = freshDraft(id, NOW);
    expect(sansStructure(d)).toBe(d);
    const fait = faire(ouvrirCibles(plan(id), d)), b = buildSession(fait, NOW);
    expect([id, b.errors]).toEqual([id, []]);
    const avec = toPayload(b, id, ID, "Europe/Paris", false, NOW.getTime()), sans = toPayload(buildSession(sansStructure(fait), NOW), id, ID, "Europe/Paris", false, NOW.getTime()), { structure, ...details } = avec.details;
    expect([id, Boolean(structure)]).toEqual([id, true]);
    expect({ ...avec, details }).toEqual(sans);
  }
});

describe("une séance combinée", () => {
  const remplir = (d: SessionDraft, mesures: object[]): SessionDraft => ({ ...d, structure: { ...d.structure, parties: d.structure!.parties!.map((p, k) => ({ ...p, ...mesures[k] })) } });
  const triathlon = remplir(enParties(freshDraft("triathlon", NOW), []), [{ distance: "1500", durM: "30" }, { durM: "2", durS: "30" }, { distance: "40", durH: "1", durM: "10" }, { durM: "1" }, { distance: "10", durM: "50" }]);
  test("un triathlon : ses kilomètres, son temps, ses parties, une seule ligne", () => {
    const p = envoyer(couper(triathlon));
    expect(p).toMatchObject({ sport: "triathlon", unit: "km", val: 51.5 });
    expect(p.details).toMatchObject({ duration: 153.5, val1: 51.5, extras: { run_km: 10, bike_km: 40, swim_m: 1500, transitions_s: 210 } });
    expect(p.details.structure!.parts.map((x) => x.sport)).toEqual(["swimming", "transition", "cycling", "transition", "running"]);
    expect(nomSeance(enLog(p))).toBe("Triathlon");
    expect(totalDit(triathlon.structure!.parties!)).toBe("51,5 km, 2:33:30");
  });
  test("course puis renforcement : le premier sport, des minutes, aucune distance inventée ; chaque sport retrouve sa partie", () => {
    let d = enParties({ ...freshDraft("running", NOW), distance: "5", durM: "25" }, ["muscu_gym"]);
    expect(d.structure!.parties![0]).toMatchObject({ sport: "running", distance: "5", durM: "25" });
    expect(d.exercises).toEqual([expect.objectContaining({ partie: 1, name: "" })]);
    d = remplir({ ...d, exercises: [{ ...d.exercises[0]!, name: "Squat", sets: [{ weight: "60", reps: "8", rir: "", seconds: "" }] }] }, [{}, { durM: "20" }]);
    const p = envoyer(couper(d));
    expect(p).toMatchObject({ sport: "running", unit: "min", val: 45 });
    expect(p.details).toMatchObject({ unitOverride: "min", extras: { distance_unknown: true }, exercises: [{ name: "Squat" }] });
    const log = enLog(p);
    expect(nomSeance(log)).toBe("Course à pied, Musculation en salle");
    expect(Structure.duSport([log], "muscu_gym")).toMatchObject([{ sport: "muscu_gym", val: 20, xp: 0, details: { exercises: [{ name: "Squat" }] } }]);
    expect(Structure.duSport([log], "running")).toMatchObject([{ val: 5, unit: "km" }]);
  });
  test("chaque sport veut sa durée, une transition non", () => {
    const d = enParties({ ...freshDraft("running", NOW), distance: "5", durM: "25" }, [Structure.TRANSITION, "cycling"]);
    expect(buildSession(d, NOW).errors).toEqual([{ field: "parties.2", message: "Écris la durée de chaque sport." }]);
    expect(buildSession({ ...d, structure: { parties: [] } }, NOW).errors).toHaveLength(1);
  });
  test("tout ce que l'écran montre est gardé : le dénivelé, le cardio, les mesures du sport ; les mêmes limites que la séance seule", () => {
    const d = remplir({ ...enParties({ ...freshDraft("cycling", NOW), durM: "50" }, ["running"]), elevation: "180", extras: { avg_hr: "150", cadence: "82" } }, [{}, { durM: "25" }]);
    expect(envoyer(couper(d)).details).toMatchObject({ elevation: 180, extras: { avg_hr: 150, cadence: 82, distance_unknown: true } });
    expect(buildSession({ ...d, extras: { avg_hr: "900" } }, NOW).errors).toMatchObject([{ field: "extras.avg_hr" }]);
    // Une épreuve garde les siennes, à côté de ce que ses parties disent.
    expect(envoyer({ ...triathlon, elevation: "400", extras: { rounds: "2" } }).details).toMatchObject({ elevation: 400, extras: { rounds: 2, run_km: 10 } });
    // Remonter un sport change celui de la ligne : les mesures sont alors les siennes ; un dénivelé écrit reste.
    expect(sportEcrit(monterPartie(d, 1))).toBe("running");
    expect(envoyer(monterPartie(d, 1))).toMatchObject({ sport: "running", details: { elevation: 180, extras: { avg_hr: 150 } } });
    // Retirer un sport ne les perd pas.
    expect(sansPartie(d, 1, (s) => freshDraft(s, NOW))).toMatchObject({ sport: "cycling", elevation: "180", extras: { avg_hr: "150", cadence: "82" } });
    expect(sansPartie(d, 0, (s) => freshDraft(s, NOW))).toMatchObject({ sport: "running", elevation: "180", extras: { avg_hr: "150" } });
    // Un sport qui n'a pas de dénivelé ne garde pas celui d'un autre (la course en a un depuis F2).
    const e = remplir({ ...enParties({ ...freshDraft("cycling", NOW), durM: "50" }, ["elliptical"]), elevation: "180" }, [{}, { durM: "25" }]);
    expect(sansPartie(e, 0, (s) => freshDraft(s, NOW))).toMatchObject({ sport: "elliptical", elevation: "" });
  });
  test("une structure que le format refuse ne s'écrit pas : jamais de structure vide", () => {
    const rien = jest.spyOn(Structure, "deSaisie").mockReturnValue(null);
    try {
      for (const d of [triathlon, { ...freshDraft("running", NOW), distance: "5", durM: "25" }]) {
        expect(buildSession(d, NOW).details).not.toHaveProperty("structure");
        expect(envoyer(d).details).not.toHaveProperty("structure");
      }
    } finally { rien.mockRestore(); }
  });
  test("les exercices partent dans l'ordre de leurs parties, même ajoutés dans le désordre", () => {
    const serie = [{ weight: "60", reps: "8", rir: "", seconds: "" }], ex = (name: string, partie: number) => ({ name, variant: "", kind: "weighted" as const, sets: serie, partie });
    const d = remplir({ ...enParties(freshDraft("muscu_gym", NOW), ["calisthenics"]), exercises: [ex("Tractions", 1), ex("Squat", 0), ex("Dips", 1), ex("Presse", 0)] }, [{ durM: "30" }, { durM: "20" }]);
    const p = envoyer(couper(d));
    expect(p.details.exercises!.map((e) => e.name)).toEqual(["Squat", "Presse", "Tractions", "Dips"]);
    expect(p.details.structure!.parts.map((x) => (x.blocks ?? []).map((b) => b.name))).toEqual([["Squat", "Presse"], ["Tractions", "Dips"]]);
  });
  test("une distance négative, illisible ou au-delà des limites se dit sur sa case ; une durée aussi", () => {
    const d = enParties({ ...freshDraft("running", NOW), distance: "5", durM: "25" }, ["swimming"]), refus = (mesures: object[]) => buildSession(remplir(d, mesures), NOW).errors;
    expect(refus([{ distance: "-5" }, { durM: "20" }])).toEqual([{ field: "parties.0.distance", message: "Écris un nombre, par exemple 5,2." }]);
    expect(refus([{}, { durM: "20", distance: "-400" }])).toMatchObject([{ field: "parties.1.distance" }]);
    expect(refus([{}, { durM: "20", distance: "400000" }])).toMatchObject([{ field: "parties.1.distance", message: expect.stringContaining("300 km") }]);
    expect(refus([{ distance: "1200", durH: "20" }, { durM: "20" }])).toMatchObject([{ field: "parties.0.distance", message: expect.stringContaining("1000 km") }]);
    expect(refus([{ distance: "90" }, { durM: "20" }])).toMatchObject([{ field: "parties.0.distance" }]); // 216 km/h
    expect(refus([{ durM: "-25" }, { durM: "20" }])).toEqual([{ field: "parties.0", message: "Écris un nombre, par exemple 5,2." }]);
    expect(refus([{}, { durM: "20", distance: "400" }])).toEqual([]);
  });
  test("ce que la séance oublie en s'ouvrant à plusieurs sports ; seules quatre épreuves se détaillent", () => {
    const seance = (sport: string, plus: Partial<SessionDraft> = {}) => oublie({ ...freshDraft(sport, NOW), ...plus });
    expect(Structure.MULTISPORT.filter(detaillable)).toEqual(["triathlon", "duathlon", "aquathlon", "swimrun"]);
    for (const sport of ["obstacle_course", "adventure_racing", "modern_pentathlon"]) { const d = { ...freshDraft(sport, NOW), durM: "40" }; expect(enParties(d, [])).toBe(d); }
    expect([seance("triathlon"), seance("triathlon", { durH: "2" }), seance("triathlon", { distance: "51,5" }), seance("triathlon", { structure: { plan: { min: 150 } } })]).toEqual(["", "total", "total", "total"]);
    const vierge = freshDraft("bouldering", NOW).climbing;
    expect([seance("bouldering"), seance("bouldering", { climbing: { ...vierge, successes: "4", best: "6A" } }), seance("bouldering", { climbing: { ...vierge, attempts: "9" } })]).toEqual(["", "detail", "detail"]);
    // Une course garde tout : rien à dire. Une séance déjà ouverte non plus.
    expect([seance("running", { distance: "5", durM: "25", elevation: "80" }), oublie(triathlon)]).toEqual(["", ""]);
    expect(seance("skydiving", { value: "3" })).toBe("detail");
  });
  test("les réponses « deux séances » partent avec elle", () => {
    expect(envoyer({ ...triathlon, distinctFrom: ["x"] }).details.match).toMatchObject({ distinct_from: ["x"] });
  });
  test("retirer un sport : celui qui reste redevient une séance simple, avec ce qui était tapé ; une épreuve garde ses parties", () => {
    const d = enParties({ ...freshDraft("running", NOW), distance: "5", durM: "25", note: "Vent" }, ["cycling"]), plein = remplir(d, [{}, { distance: "20", durM: "50" }]);
    const seul = sansPartie(plein, 0, (s) => freshDraft(s, NOW));
    expect(seul).toMatchObject({ sport: "cycling", distance: "20", durM: "50", note: "Vent" });
    expect(seul.structure).toBeUndefined();
    expect(sansPartie(sansPartie(triathlon, 0, freshDraft), 1, freshDraft).structure!.parties!.map((p) => p.sport)).toEqual(["transition", "transition", "running"]);
  });
  test("monter une partie emmène ses exercices", () => {
    const d = monterPartie(enParties(freshDraft("running", NOW), ["muscu_gym"]), 1);
    expect(d.structure!.parties!.map((p) => p.sport)).toEqual(["muscu_gym", "running"]);
    expect(d.exercises[0]!.partie).toBe(0);
    expect(monterPartie(d, 0)).toBe(d);
  });
  test("son nom : l'épreuve, sinon ses sports", () => {
    expect(nomParties([partieVide("swimming"), partieVide("transition"), partieVide("running")])).toBe("Aquathlon");
    expect(nomParties([partieVide("cycling"), partieVide("running"), partieVide("cycling")])).toBe("Vélo, Course à pied");
  });
});

describe("remplacer un exercice", () => {
  const depart = () => { const d = ouvrirModele({ id: MODELE, title: "Bas du corps", structure: FORCE }, freshDraft("muscu_gym", NOW)); Object.assign(d.exercises[0]!.sets[0]!, { weight: "60", reps: "8", done: true }); return d.exercises; };
  test("les séries faites restent à l'ancien, les autres passent au nouveau, sans les kilos", () => {
    const l = remplacerExercice(depart(), 0, { ex: "presse-a-cuisses", name: "Presse à cuisses", kind: "weighted" }, true);
    expect(l.map((e) => [e.name, e.sets.length, e.remplace])).toEqual([["Squat", 1, undefined], ["Presse à cuisses", 2, "Squat"], ["Planche", 1, undefined]]);
    expect(l[1]!.sets.map((s) => s.prevu)).toEqual([{ reps: 8 }, { reps: 6 }]);
    const p = envoyer({ ...freshDraft("muscu_gym", NOW), exercises: l, structure: { origine: MODELE } });
    expect(p.details.structure!.parts[0]!.blocks![1]).toMatchObject({ ex: "presse-a-cuisses", swap: "Squat", sets: [{ plan: { reps: 8 } }, { plan: { reps: 6 } }] });
  });
  test("deux remplacements gardent le premier nom ; une cible qui ne se compte pas pareil s'en va", () => {
    const l = remplacerExercice(remplacerExercice(depart(), 0, { name: "Presse", kind: "weighted" }, true), 1, { name: "Chaise", kind: "hold" }, true);
    expect(l[1]).toMatchObject({ name: "Chaise", remplace: "Squat" });
    expect(l[1]!.sets.some((s) => s.prevu)).toBe(false);
  });
  test("aussi dans le modèle : le nom change, les répétitions restent", () => {
    expect(Modeles.remplacer(FORCE, "squat", { ex: "presse-a-cuisses", name: "Presse à cuisses", kind: "weighted" })!.parts[0]!.blocks![0]).toMatchObject({ name: "Presse à cuisses", ex: "presse-a-cuisses" });
  });
});

describe("reprendre et corriger", () => {
  test("une séance refusée se corrige avec ses cibles et ses séries, une partie comprise", () => {
    const d = ouvrirModele({ id: MODELE, title: "Bas du corps", structure: FORCE }, freshDraft("muscu_gym", NOW));
    Object.assign(d.exercises[0]!.sets[0]!, { weight: "60", reps: "8" });
    const p = envoyer({ ...d, exercises: remplacerExercice(d.exercises, 1, { name: "Gainage", kind: "hold" }, true).map((e, i) => (i ? { ...e, sets: [{ ...e.sets[0]!, seconds: "40" }] } : e)) });
    const rendu = corrigerCibles(enLog(p), freshDraft("muscu_gym", NOW));
    expect(rendu.structure).toEqual({ origine: MODELE });
    expect(rendu.exercises[0]!.sets[0]).toMatchObject({ weight: "60", reps: "8", prevu: { reps: 8, kg: 60 } });
    expect(rendu.exercises[1]).toMatchObject({ remplace: "Planche", sets: [{ seconds: "40" }] });
    expect(envoyer(rendu).details.structure).toEqual(p.details.structure);
  });
  test("une séance sans structure se refait et se corrige comme avant", () => {
    const log = enLog(envoyer({ ...freshDraft("running", NOW), distance: "8", durM: "42" })), base = freshDraft("running", NOW);
    expect(refaireCibles(log, base)).toBeNull();
    expect(corrigerCibles(log, base)).toBe(base);
  });
  test("le brouillon donne un modèle : ce qui était prévu, sinon ce qui est tapé", () => {
    const d = { ...freshDraft("running", NOW), distance: "8", durM: "42" };
    expect(modeleDuBrouillon(d)).toEqual({ v: 1, parts: [{ sport: "running", plan: { min: 42, km: 8 } }] });
    expect(modeleDuBrouillon(freshDraft("running", NOW))).toBeNull();
    const force: SessionDraft = { ...freshDraft("muscu_gym", NOW), durM: "50", exercises: [{ name: "Squat", variant: "", kind: "weighted", ex: "squat", rest: 120, sets: [{ weight: "60", reps: "8", rir: "2", seconds: "" }, { weight: "", reps: "", rir: "", seconds: "" }] }] };
    expect(modeleDuBrouillon(force)).toEqual({ v: 1, parts: [{ sport: "muscu_gym", plan: { min: 50 }, blocks: [{ ex: "squat", name: "Squat", kind: "weighted", rest: 120, sets: [{ plan: { reps: 8, kg: 60 } }] }] }] });
    const deux = enParties({ ...freshDraft("running", NOW), distance: "5", durM: "25" }, ["yoga"]);
    expect(modeleDuBrouillon(deux)).toEqual({ v: 1, parts: [{ sport: "running", plan: { min: 25, km: 5 } }, { sport: "yoga" }] });
  });
});

test("les mots : une série, un bloc, un modèle dans une liste", () => {
  expect(direSerie({ reps: 8, kg: 62.5 })).toBe("62,5 × 8");
  expect(direSerie({ s: 45 })).toBe("45 s");
  expect(direBloc(FORCE.parts[0]!.blocks![0]!)).toBe("2 × 8 à 60 kg, 1 × 6 à 70 kg");
  expect(direBloc({ name: "x", kind: "effort", sets: [{ plan: { m: 1000 } }, { plan: { m: 1000 } }] })).toBe("2 × 1 km");
  expect(resumeModele(FORCE)).toBe("Musculation en salle, 2 exercices");
  expect(detailModele(FORCE)).toBe("2 exercices");
  expect(resumeModele(plan("running"))).toBe("Course à pied, 8 km, 45 min");
  expect(resumeModele({ v: 1, parts: [{ sport: "cycling", plan: { min: 60 } }, { sport: "running", plan: { min: 20 } }] })).toBe("Vélo, Course à pied");
});

test("la durée d'une partie garde ses secondes", () => {
  expect([0.5, 1.5, 45, 90, 77.5].map((min) => direMesures({ min }).replace(/[\u00a0\u202f]/g, " "))).toEqual(["30 s", "1:30", "45 min", "1 h 30", "1:17:30"]);
});

test("la bibliothèque partagée répond : ajouter, refuser, retrouver le modèle d'une séance prévue", () => {
  const vide: Bibliotheque = Modeles.VIDE, op = { do: "template" as const, id: MODELE, title: "Bas du corps", structure: FORCE, at: 1 };
  expect(Modeles.refus(vide, op)).toBeNull();
  const lib = Modeles.appliquer(vide, op);
  expect(Modeles.refus(lib, { ...op, id: ID })).toBe("pris");
  expect(Modeles.duPlan(lib, { sport: "muscu_gym", note: "bas du corps" })?.id).toBe(MODELE);
});
