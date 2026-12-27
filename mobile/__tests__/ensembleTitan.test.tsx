/* L'écran « Événements » est parti (L10) : ce que tout TITAN fait avancer se rejoint dans Communauté, Défis, « Avec tout TITAN ». Ce que ses
   essais protégeaient est rejoué ici, dans l'application entière : rejoindre, quitter, une panne, un serveur ancien, des drapeaux fermés. */
import { screen, within } from "@testing-library/react-native";
import { ouvrirAppli } from "../test-fixtures/appli";

const jour = (j: number) => new Date(Date.now() + j * 86_400_000).toISOString();
const NOMS = ["titan_common_quest_v1", "titan_world_goal_v1"];
function serveur(sur: Record<string, () => { data?: unknown; error?: { message: string; code?: string } }> = {}) {
  const lus: string[] = [], demandes: [string, unknown][] = [];
  const rejointe = { quete: false, but: true };
  const lire = (nom: string, donner: () => object) => () => { lus.push(nom); return sur[nom]?.() ?? { data: donner() }; };
  return {
    lus, demandes,
    reponses: {
      titan_common_quest_v1: lire("titan_common_quest_v1", () => ({ id: "q1", title: "Le relais du dimanche", detail: "", weekStart: jour(-1).slice(0, 10), endsAt: jour(3), target: 1500, minutes: 420, members: 7, joined: rejointe.quete, mine: 0, state: "open" })),
      titan_world_goal_v1: lire("titan_world_goal_v1", () => ({ id: "g1", title: "L’ascension de l’hiver", detail: null, startsOn: jour(-1).slice(0, 10), endsOn: jour(9).slice(0, 10), levels: [5000, 15000, 40000], minutes: 6200, members: 70, /* F11 : sous cinquante personnes, un seul objectif se montre */ joined: rejointe.but, mine: 180, level: 1, state: "open" })),
      titan_common_quest_join_v1: (a: Record<string, unknown>) => { demandes.push(["titan_common_quest_join_v1", a]); rejointe.quete = a.p_join === true; return { data: { ok: true } }; },
      titan_world_goal_join_v1: (a: Record<string, unknown>) => { demandes.push(["titan_world_goal_join_v1", a]); rejointe.but = a.p_join === true; return { data: { ok: true } }; },
    },
  };
}
const defis = async (s: ReturnType<typeof serveur>, drapeaux = {}) => {
  const a = await ouvrirAppli({ lieu: "Adventure", serveur: s.reponses, drapeaux });
  await a.toucher("tab-community");
  await a.toucher("community-view-defis");
  return a;
};

test("rejoindre la quête commune et quitter le but partagé appellent le serveur, et seul ce qui a changé est relu", async () => {
  const s = serveur(), a = await defis(s);
  await a.toucher("together-row");
  expect(within(screen.getByTestId("world-goal")).getByText(/Premier palier atteint/)).toBeTruthy();
  const avant = s.lus.length;
  await a.toucher({ nom: "Rejoindre, Le relais du dimanche" });
  expect(s.demandes).toEqual([["titan_common_quest_join_v1", { p_quest: "q1", p_join: true }]]);
  expect(s.lus.slice(avant)).toEqual(["titan_common_quest_v1"]);
  await a.toucher({ nom: "Quitter, L’ascension de l’hiver" });
  expect(s.demandes[1]).toEqual(["titan_world_goal_join_v1", { p_goal: "g1", p_join: false }]);
  expect(s.lus.slice(avant + 1)).toEqual(["titan_world_goal_v1"]);
});

test("un serveur ancien cache sa partie sans rien dire ; une panne se dit, avec de quoi réessayer", async () => {
  const s = serveur({ titan_world_goal_v1: () => ({ error: { code: "PGRST202", message: "Could not find the function" } }), titan_common_quest_v1: () => ({ error: { message: "boom" } }) });
  // Un compte sans rien d'autre en commun : la rangée n'existe pas, la panne se dit donc sur l'écran.
  const hooks = jest.requireMock("../src/data/hooks") as { useSocial(): { data: object } }, social = hooks.useSocial();
  const seul = jest.spyOn(hooks, "useSocial").mockReturnValue({ ...social, data: { ...social.data, expedition: null } });
  const a = await defis(s);
  expect(screen.queryByTestId("together-row")).toBeNull();
  expect(screen.getByText("Impossible de charger les défis communs.")).toBeTruthy();
  const avant = s.lus.length;
  await a.toucher({ nom: "Réessayer" });
  expect(s.lus.slice(avant).sort()).toEqual(NOMS);
  expect(screen.queryByText("L’ascension de l’hiver")).toBeNull();
  seul.mockRestore();
});

test("FF-05 : leurs drapeaux fermés, la quête commune et le but partagé ne sont ni montrés ni lus ; un seul ouvert montre sa partie seule", async () => {
  const ferme = serveur();
  await defis(ferme, { "screens.commonquest": false, "screens.worldgoal": false });
  expect(ferme.lus.filter((n) => NOMS.includes(n))).toEqual([]);
  screen.unmount();
  const un = serveur(), a = await defis(un, { "screens.commonquest": false });
  await a.toucher("together-row");
  expect(screen.getByTestId("world-goal")).toBeTruthy();
  expect(screen.queryByTestId("common-quest")).toBeNull();
  expect(un.lus.filter((n) => n === "titan_common_quest_v1")).toEqual([]);
});

test("COM-12 : un défi commun se dit en deux nombres au plus, sur sa rangée et dans la feuille", async () => {
  const a = await defis(serveur());
  const nombres = (id: string) => within(screen.getByTestId(id)).getAllByText(/\d/).flatMap((x) => [x.props.children].flat(3).join("").match(/\d[\d\s]*/gu) ?? []);
  expect(nombres("together-row").length).toBeLessThanOrEqual(2);
  await a.toucher("together-row");
  for (const id of ["common-quest", "world-goal"]) expect([id, nombres(id).length <= 2, nombres(id)]).toEqual([id, true, nombres(id)]);
});
