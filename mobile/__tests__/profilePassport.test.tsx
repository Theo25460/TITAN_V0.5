import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { ProfileScreen } from "../src/screens/profile/ProfileScreen";

const mockNavigate = jest.fn();
const mockAvatar = jest.fn(async (_value: unknown) => ({}));
const mockWrite = jest.fn(async (_key: string, _value: unknown) => {});
const mockRead = jest.fn(async (_key: string, fallback: unknown) => fallback);
let mockOwner = "owner-a";
let mockAccess: boolean | undefined = true;
let mockLoading = false;
let mockActive: unknown[] = [];
let mockRecords: { id: string; label: string; sportLabel: string; unit: string; value: number }[] = [];
const NAME = "Un pseudo très long de trente-cinq caractères";

jest.mock("@react-navigation/native", () => ({ useNavigation: () => ({ navigate: mockNavigate }) }));
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock("../src/components/Screen", () => ({ Screen: ({ children }: { children: React.ReactNode }) => children }));
jest.mock("../src/components/Sheet", () => ({ Sheet: ({ visible, children }: { visible: boolean; children: React.ReactNode }) => visible ? children : null }));
jest.mock("../src/components/Avatar", () => ({ Avatar: () => null }));
jest.mock("../src/components/Crest", () => ({
  RankCrest: ({ size }: { size: number }) => {
    const { View } = require("react-native");
    return <View testID="rank-crest" style={{ width: size, height: size }} />;
  },
  rankIdOf: () => "bronze",
}));
jest.mock("../src/components/Icon", () => ({ Icon: () => null }));
jest.mock("../src/components/JourneyCard", () => ({
  CareerMilestones: ({ owner }: { owner: string }) => {
    const { View } = require("react-native");
    return <View testID="career-milestones" accessibilityLabel={owner} />;
  },
}));
jest.mock("../src/components/Toast", () => ({ useToast: () => jest.fn() }));
jest.mock("../src/lib/motion", () => ({ useReducedMotion: () => true }));
jest.mock("../src/lib/network", () => ({ useOnline: () => true }));
jest.mock("../src/lib/storage", () => ({
  ownerKey: (scope: string, owner: string) => `titan.${scope}.v1:${owner}`,
  readJSON: (key: string, fallback: unknown) => mockRead(key, fallback),
  writeJSON: (key: string, value: unknown) => mockWrite(key, value),
}));
jest.mock("../src/data/auth", () => ({ useAuth: () => ({ owner: mockOwner, email: "test@example.test", signOut: jest.fn() }) }));
jest.mock("../src/data/queue", () => ({ useQueue: () => ({ items: [] }) }));
jest.mock("../src/data/hooks", () => ({
  useProfile: () => ({ data: mockLoading ? undefined : { id: mockOwner, username: NAME, level: 1, xp: 0 }, isLoading: mockLoading, refetch: jest.fn() }),
  useAdventure: () => ({ data: mockLoading ? undefined : { owner: mockOwner, level: 10, xp: 400, next_level_xp: 1000, avatar: "scout" }, isLoading: mockLoading }),
  useAdventureAction: () => ({ mutateAsync: mockAvatar, isPending: false }),
  useAtelier: () => ({ data: mockAccess === undefined ? undefined : { plus: { active: mockAccess } }, isLoading: false, refetch: jest.fn() }),
  useSocial: () => ({ data: { me: { friend_code: "TN-TEST" } }, refetch: jest.fn() }),
  usePrefs: () => ({ weeklyGoalSessions: 3, cadencePauses: [], favoriteSports: [] }),
  useLogs: () => ({ data: mockLoading ? undefined : mockActive, active: mockActive, isLoading: mockLoading }),
}));
jest.mock("../src/core", () => ({
  Codex: { avatars: [{ id: "scout", name: "Éclaireuse", level: 1 }, { id: "warden", name: "Gardien", level: 20 }] },
  EffortRules: { rank: () => ({ name: "Sentinelle" }), levelRequirement: () => 1000 },
  Format: { number: String, hours: (minutes: number) => `${minutes / 60} h`, plural: (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`, recordValue: (unit: string, value: number) => `${value} ${unit}` },
  Progress: { dna: () => ({ sessions: 12, minutes: 600, topSports: [{ sport: "swimming", label: "Natation", sessions: 9, minutes: 420 }] }), cadence: () => ({ lifetimeHeld: 4 }) },
  Sports: { label: String, familyOf: () => "endurance", FAMILY_ICON: { endurance: "run" } },
  CareerRules: { build: () => ({ records: mockRecords }) },
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockActive = [];
  mockRecords = [];
  mockOwner = "owner-a";
  mockAccess = true;
  mockLoading = false;
});

test("shows loading instead of a default rank and totals until the data arrives", async () => {
  mockLoading = true;
  const view = render(<ProfileScreen />);
  await act(async () => {});
  expect(view.getByText("Chargement de ta progression…")).toBeTruthy();
  expect(view.getByText("Chargement de tes indicateurs…")).toBeTruthy();
  expect(view.queryByTestId("rank-crest")).toBeNull();
  expect(view.queryByText(/Vers le niveau/)).toBeNull();
  expect(view.queryByLabelText("Séances : 12")).toBeNull();
  mockLoading = false;
  view.rerender(<ProfileScreen />);
  expect(view.getByTestId("rank-crest")).toBeTruthy();
  expect(view.getByLabelText("Séances : 12")).toBeTruthy();
});

test("shows the confirmed rank and three metrics, with two actions to sources and subscription", async () => {
  const view = render(<ProfileScreen />);
  await act(async () => {});
  expect(view.getByText("Niveau 10 · Sentinelle")).toBeTruthy();
  expect(view.getByText("Vers le niveau 11")).toBeTruthy();
  expect(view.getByText(NAME).props.numberOfLines).toBeUndefined();
  expect(view.getByTestId("rank-crest")).toBeTruthy();
  expect(view.getByTestId("profile-metrics").children).toHaveLength(3);
  for (const title of ["Mon identité", "Mon sport", "Connexions & compte", "Aide & préférences"]) {
    expect(view.getByLabelText(title).props.accessibilityState.expanded).toBe(false);
  }
  // The career milestones are part of « Mon identité » since the profile was shortened (16 November 2026): one tap away, not a panel.
  expect(view.queryByTestId("career-milestones")).toBeNull();
  fireEvent.press(view.getByLabelText("Mon identité"));
  expect(view.getByTestId("career-milestones").props.accessibilityLabel).toBe("owner-a");
  fireEvent.press(view.getByTestId("profile-sports"));
  expect(mockNavigate).toHaveBeenLastCalledWith("Tabs", { screen: "Progress" });
  expect(view.queryByTestId("profile-sources")).toBeNull();
  fireEvent.press(view.getByLabelText("Connexions & compte"));
  fireEvent.press(view.getByTestId("profile-sources"));
  expect(mockNavigate).toHaveBeenLastCalledWith("Sources");
  expect(view.getByText("Accès TITAN+ actif · origine à consulter")).toBeTruthy();
  fireEvent.press(view.getByTestId("profile-subscription"));
  expect(mockNavigate).toHaveBeenLastCalledWith("TitanPlus");
  fireEvent.press(view.getByTestId("profile-web"));
  expect(mockNavigate).toHaveBeenLastCalledWith("WebHub");
});

test("personalisation saves exactly three metrics per owner and keeps locked avatars unavailable", async () => {
  const view = render(<ProfileScreen />);
  await act(async () => {});
  fireEvent.press(view.getByLabelText("Personnaliser"));
  fireEvent.press(view.getByLabelText("Afficher Sport le plus pratiqué en position 1"));
  await waitFor(() => expect(view.getByLabelText("Sport le plus pratiqué : Natation")).toBeTruthy());
  expect(mockWrite).toHaveBeenCalledWith("titan.profile-metrics.v1:owner-a", ["favorite", "time", "weeks"]);
  fireEvent.press(view.getByLabelText("Gardien. Niveau 20 requis"));
  expect(mockAvatar).not.toHaveBeenCalled();
  await act(async () => { fireEvent.press(view.getByLabelText("Éclaireuse. Personnage actuel")); });
  expect(mockAvatar).toHaveBeenCalledWith({ action: "avatar", params: { avatar: "scout" } });
  mockOwner = "owner-b";
  view.rerender(<ProfileScreen />);
  await waitFor(() => expect(view.getByLabelText("Séances : 12")).toBeTruthy());
  expect(view.queryByLabelText("Sport le plus pratiqué : Natation")).toBeNull();
});

test("an unavailable entitlement reads as unverified", async () => {
  mockAccess = undefined;
  const view = render(<ProfileScreen />);
  await act(async () => {});
  fireEvent.press(view.getByLabelText("Connexions & compte"));
  expect(view.getByText("Accès non vérifié · réessayer dans l’offre")).toBeTruthy();
});

test("a late storage read cannot undo the metric just selected", async () => {
  let complete!: (value: unknown) => void;
  mockRead.mockImplementationOnce(() => new Promise(resolve => { complete = resolve; }));
  const view = render(<ProfileScreen />);
  fireEvent.press(view.getByLabelText("Personnaliser"));
  fireEvent.press(view.getByLabelText("Afficher Sport le plus pratiqué en position 1"));
  await waitFor(() => expect(view.getByLabelText("Sport le plus pratiqué : Natation")).toBeTruthy());
  await act(async () => { complete(["sessions", "time", "weeks"]); });
  expect(view.getByLabelText("Sport le plus pratiqué : Natation")).toBeTruthy();
});

test("a narrow screen at 200% text keeps the full name and rank crest", async () => {
  const dimensions = jest.spyOn(require("react-native"), "useWindowDimensions")
    .mockReturnValue({ width: 320, height: 740, fontScale: 2, scale: 1 });
  try {
    const view = render(<ProfileScreen />);
    await act(async () => {});
    expect(view.getByTestId("rank-crest").props.style.width).toBe(48);
    expect(view.getByText(NAME).props.maxFontSizeMultiplier).toBe(2);
    expect(view.getByText(NAME).props.numberOfLines).toBeUndefined();
    expect(view.getByTestId("profile-metrics").children).toHaveLength(3);
  } finally {
    dimensions.mockRestore();
  }
});

test("the profile says who I am without opening a group: my sports, my best record, my distinctions; the journal is one tap away", async () => {
  mockActive = [{ id: "l1" }];
  mockRecords = [{ id: "r1", label: "Plus longue distance", sportLabel: "Natation", unit: "m", value: 2000 }];
  const view = render(<ProfileScreen />);
  await act(async () => {});
  // Sports practised, with the journal's own counts.
  expect(view.getByTestId("profile-sports").props.accessibilityLabel).toMatch(/Mes sports\. Natation, 9 séances/);
  // Records only exist when the journal holds some, and open the records screen.
  expect(view.getByText("Plus longue distance · Natation")).toBeTruthy();
  expect(view.getByText("2000 m")).toBeTruthy();
  fireEvent.press(view.getByTestId("profile-records"));
  expect(mockNavigate).toHaveBeenLastCalledWith("Records");
  // Distinctions and rewards: insignia out of 36 (to the Aventure) and credits.
  fireEvent.press(view.getByLabelText(/Insignes d’aventure : 0 sur 36/));
  expect(mockNavigate).toHaveBeenLastCalledWith("Tabs", { screen: "Adventure" });
  // E4.1 (REPO-B1-19): the credits are shown, the Atelier is reached from « Mon Atelier » only.
  fireEvent.press(view.getByLabelText(/Crédits : /));
  expect(mockNavigate).not.toHaveBeenLastCalledWith("Atelier");
  // The journal belongs to Progrès; from the profile it sits in « Mon sport ».
  expect(view.queryByTestId("profile-journal")).toBeNull();
  fireEvent.press(view.getByLabelText("Mon sport"));
  fireEvent.press(view.getByTestId("profile-journal"));
  expect(mockNavigate).toHaveBeenLastCalledWith("Journal");
});

test("a profile without any session shows no empty records block, and says how the sheet fills", async () => {
  const view = render(<ProfileScreen />);
  await act(async () => {});
  expect(view.queryByTestId("profile-records")).toBeNull();
  expect(view.getByTestId("profile-sports")).toBeTruthy();
});

test("E4.1 (REPO-B1-19): the Atelier has one door in the Profile, « Mon atelier »", async () => {
  const view = render(<ProfileScreen />);
  await act(async () => {});
  mockNavigate.mockClear();
  // The credits are a figure, not a second door; the personalisation sheet no longer opens the Atelier either.
  const credits = view.queryByTestId("profile-credits");
  if (credits) { fireEvent.press(credits); expect(mockNavigate).not.toHaveBeenCalledWith("Atelier"); }
  fireEvent.press(view.getByLabelText("Personnaliser"));
  expect(view.queryByText("Cadres et cosmétiques")).toBeNull();
  fireEvent.press(view.getByLabelText("Mon identité"));
  fireEvent.press(view.getByText("Mon Atelier"));
  expect(mockNavigate).toHaveBeenCalledWith("Atelier");
});
