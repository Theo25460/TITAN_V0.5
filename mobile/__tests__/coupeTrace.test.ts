/* Coupe des tracés renforcée : l'application calcule avec la copie du module du site, sur les mêmes cas de référence que le serveur
   (sql/tests/300_trace_cut.sql, partie D). Et le secret du compte vient de la session, jamais du numéro du compte. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { coupeTrace } from "../src/lib/coupeTrace";

const mockAuth = { getSession: jest.fn(), getUser: jest.fn() };
jest.mock("../src/lib/supabase", () => ({ supabase: { get auth() { return mockAuth; } } }));

type Cas = { nom: string; zones: number[][]; garde: number[][] | null; segs: number[][][] };
const reference = JSON.parse(readFileSync(join(__dirname, "../../sql/tests/300_trace_cut.sql"), "utf8").split("$cas$")[1]!) as { cle: string; decalages: number[][]; cas: Cas[] };

test("le même décalage que le serveur", () => {
  expect(reference.decalages).toHaveLength(8);
  for (const [lat, lon, est, nord] of reference.decalages) {
    const d = coupeTrace().decalage(reference.cle, lat!, lon!);
    expect(Math.abs(d.est - est!)).toBeLessThan(1e-3); expect(Math.abs(d.nord - nord!)).toBeLessThan(1e-3);
  }
});
test("les mêmes points montrés que par le serveur", () => {
  const cas = reference.cas.filter((c) => !c.zones.length);
  expect(cas).toHaveLength(12);
  for (const { nom, segs, garde } of cas) {
    const pts = segs.map((s) => s.map(([lat, lon, t]) => ({ lat: lat! / 1e5, lon: lon! / 1e5, t: 1793600000000 + t! * 1000 }))), tous = pts.flat(), vu = coupeTrace().coupe(pts, reference.cle);
    expect([nom, vu && vu.map((l) => [tous.indexOf(l[0]!), tous.indexOf(l.at(-1)!)])]).toEqual([nom, garde]);
  }
});

describe("le secret du compte", () => {
  const { cleDeCoupe } = jest.requireActual<typeof import("../src/data/api")>("../src/data/api");
  const identites = [{ identity_id: "bbb", id: "x", created_at: "2026-12-02T10:00:00Z" }, { identity_id: "aaa", id: "y", created_at: "2026-12-03T10:00:00Z" }];
  beforeEach(() => { mockAuth.getSession.mockReset(); mockAuth.getUser.mockReset(); });
  test("la première identité de la session, sans rien demander au serveur", async () => {
    mockAuth.getSession.mockResolvedValue({ data: { session: { user: { id: "o1", identities: identites } } } });
    expect(await cleDeCoupe("o1")).toBe("bbb"); expect(mockAuth.getUser).not.toHaveBeenCalled();
  });
  test("une session qui n'en porte pas : le serveur est demandé une fois ; sans réponse, aucun secret", async () => {
    mockAuth.getSession.mockResolvedValue({ data: { session: { user: { id: "o1" } } } });
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: "o1", identities: identites } } });
    expect(await cleDeCoupe("o1")).toBe("bbb");
    mockAuth.getUser.mockResolvedValue({ data: { user: null }, error: new Error("x") });
    expect(await cleDeCoupe("o1")).toBeNull();
  });
  test("le secret d'un autre compte ne sert jamais", async () => {
    mockAuth.getSession.mockResolvedValue({ data: { session: { user: { id: "o2", identities: identites } } } });
    await expect(cleDeCoupe("o1")).rejects.toThrow("AUTH_REQUIRED");
    mockAuth.getSession.mockResolvedValue({ data: { session: { user: { id: "o1" } } } });
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: "o2", identities: identites } } });
    expect(await cleDeCoupe("o1")).toBeNull();
  });
});
