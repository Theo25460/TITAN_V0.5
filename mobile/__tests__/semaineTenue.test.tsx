/* L'écran « Événements » est parti (L10) : les crédits d'une semaine tenue se prennent dans la cloche. L'application entière, de l'Accueil à la
   réponse du serveur simulé : même montant, même appel, une seule fois. */
import { screen, within } from "@testing-library/react-native";
import { ouvrirAppli } from "../test-fixtures/appli";

/** Un serveur qui tient une semaine : `deja`, ses crédits ont été pris ailleurs depuis la dernière lecture. */
function semaine({ deja = false } = {}) {
  const demandes: unknown[] = [];
  let prise = false, lectures = 0;
  return {
    demandes, lectures: () => lectures,
    serveur: {
      titan_cadence_week_status_v1: () => { lectures++; return { data: { current: { week: "2026-12-21", days: 1, target: 3, held: false, claimed: false, reward: 50 }, previous: { week: "2026-12-14", days: 3, target: 3, held: true, claimed: prise, reward: 50 } } }; },
      titan_cadence_week_claim_v1: (args: unknown) => {
        demandes.push(args); prise = true;
        return deja ? { error: { message: "WEEK_ALREADY_CLAIMED", code: "22023" } } : { data: { week: "2026-12-14", credits: 50, balance: 90 } };
      },
    },
  };
}
const ouvrirLaCloche = async (s: ReturnType<typeof semaine>) => {
  const a = await ouvrirAppli({ lieu: "Adventure", serveur: s.serveur });
  await a.toucher("tab-inbox-button");
  expect(a.ecran()).toBe("Inbox");
  const rangee = within(screen.getByTestId("inbox-week-2026-12-14"));
  expect(rangee.getByText("Semaine dernière tenue")).toBeTruthy();
  expect(rangee.getByText(/^3 jours sur 3, 50.crédits$/)).toBeTruthy();
  return a;
};

test("ACC-12 : deux touchers depuis l'Accueil, le serveur confirme, les crédits sont dits et la ligne part", async () => {
  const s = semaine(), a = await ouvrirLaCloche(s);
  await a.toucher({ nom: /^Récupérer \+50.crédits$/ });
  expect(a.touches()).toBe(2);
  expect(s.demandes).toEqual([{ p_week: "2026-12-14" }]);
  expect(screen.getByText(/^50.crédits ajoutés\.$/)).toBeTruthy();
  expect(screen.queryByTestId("inbox-week-2026-12-14")).toBeNull();
});

test("déjà réclamée sur un autre appareil : l'écran le dit, relit le serveur et retire la ligne", async () => {
  const s = semaine({ deja: true }), a = await ouvrirLaCloche(s), avant = s.lectures();
  await a.toucher({ nom: /^Récupérer \+50.crédits$/ });
  await a.calme();
  expect(s.demandes).toHaveLength(1);
  expect(screen.getByText("Ces crédits sont déjà dans ton compte.")).toBeTruthy();
  expect(s.lectures()).toBeGreaterThan(avant);
  expect(screen.queryByTestId("inbox-week-2026-12-14")).toBeNull();
});

test("hors ligne : rien ne part, la ligne reste, l'écran dit pourquoi ; au retour du réseau, le même toucher marche", async () => {
  const s = semaine(), a = await ouvrirLaCloche(s);
  await a.reseau(false);
  await a.toucher({ nom: /^Récupérer \+50.crédits$/ });
  expect(s.demandes).toEqual([]);
  expect(screen.getByText("Reconnecte-toi pour répondre.")).toBeTruthy();
  expect(screen.getByTestId("inbox-week-2026-12-14")).toBeTruthy();
  await a.reseau(true);
  await a.toucher({ nom: /^Récupérer \+50.crédits$/ });
  expect(s.demandes).toHaveLength(1);
  expect(screen.queryByTestId("inbox-week-2026-12-14")).toBeNull();
});

test("le village ouvert : la même ligne parle de pièces, avec le montant du serveur", async () => {
  const s = semaine(), lire = s.serveur.titan_cadence_week_status_v1;
  const a = await ouvrirAppli({ lieu: "Planning", drapeaux: { "screens.village": true }, serveur: { ...s.serveur, titan_cadence_week_status_v1: () => { const r = lire(); r.data.previous.reward = 25; return r; } } });
  await a.toucher("tab-inbox-button");
  const rangee = within(screen.getByTestId("inbox-week-2026-12-14"));
  expect(rangee.getByText(/^3 jours sur 3, 25.pièces$/)).toBeTruthy();
  expect(rangee.getByRole("button", { name: /^Récupérer \+25.pièces$/ })).toBeTruthy();
});
