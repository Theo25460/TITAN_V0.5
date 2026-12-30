/* La couverture du Profil (F39) : les tracés d'un seul coin du monde, réunis sans se toucher. */
import type { Suite } from "../src/lib/carte";

jest.mock("../src/lib/carte", () => ({ ...jest.requireActual("../src/lib/carte"), suiteDe: (doc: Suite) => doc }));
/* eslint-disable-next-line @typescript-eslint/no-require-imports */
const { reunir } = require("../src/components/TuilesSeances") as typeof import("../src/components/TuilesSeances");
type Entree = Parameters<typeof reunir>[0][number];
const sortie = (lat: number, lon: number, n = 3) => ({ id: `${lat}`, doc: { points: Array.from({ length: n }, (_, i) => ({ lat: lat + i / 1000, lon })), tronc: [[0, n - 1]] }, track: { segs: [[{ lat, lon }]] } }) as unknown as Entree;

test("les sorties voisines se réunissent, chacune avec son propre trait", () => {
  const r = reunir([sortie(45.1, 5.7), null, sortie(45.2, 5.8, 4)])!;
  expect(r.points).toHaveLength(7);
  expect(r.tronc).toEqual([[0, 2], [3, 6]]);
});
test("une course à l'étranger ne rend pas la carte illisible : seul le coin de la dernière sortie compte", () => {
  expect(reunir([sortie(45.1, 5.7), sortie(35.6, 139.7)])!.points).toHaveLength(3);
});
test("sans tracé, pas de carte", () => { expect(reunir([null, null])).toBeNull(); expect(reunir([])).toBeNull(); });
