import { render, screen } from "@testing-library/react-native";
import { RANK_IDS, RankCrest, rankIdOf, BeaconEmblem } from "../src/components/Crest";
import { emberPlan } from "../src/components/Embers";

describe("RPG heraldry", () => {
  test("the rank ladder maps levels to crests, from Éclaireur to Légende", () => {
    expect([1, 2, 3, 6, 10, 15, 25, 40, 99].map(rankIdOf)).toEqual(["eclaireur", "eclaireur", "explorateur", "sentinelle", "gardien", "champion", "titan", "legende", "legende"]);
    expect(RANK_IDS).toHaveLength(7);
  });
  test("every rank has a crest, named for screen readers, and the beacon can be lit or out", () => {
    for (const id of RANK_IDS) {
      const { unmount } = render(<RankCrest rank={id} size={96} />);
      expect(screen.getByLabelText(/^Blason /)).toBeTruthy();
      unmount();
    }
    render(<BeaconEmblem lit />);
    expect(screen.getByLabelText("Balise allumée")).toBeTruthy();
  });
  test("an approved rank shows its sculpted badge in the same box as the vector crest; the others, and `vector`, stay drawn", () => {
    const approved = ["eclaireur", "explorateur", "sentinelle", "gardien", "champion", "titan", "legende"] as const;
    for (const id of RANK_IDS) {
      const { unmount } = render(<RankCrest rank={id} size={86} />);
      const badge = screen.queryByTestId(`rank-badge-${id}`);
      if ((approved as readonly string[]).includes(id)) {
        expect(badge).toBeTruthy();
        expect(badge?.props.accessibilityLabel).toMatch(/^Blason \S/);
        expect(badge?.props.style).toEqual({ width: 86, height: (86 * 182) / 172 });
        expect(badge?.props.resizeMode).toBe("contain");
      } else expect(badge).toBeNull();
      unmount();
    }
    // The large file only above 86 dp (258 px at 3x): two different assets are bundled per rank.
    const small = render(<RankCrest rank="gardien" size={86} />);
    const smallSource = small.getByTestId("rank-badge-gardien").props.source;
    small.unmount();
    const large = render(<RankCrest rank="gardien" size={150} />);
    expect(large.getByTestId("rank-badge-gardien").props.source).not.toEqual(smallSource);
    large.unmount();
    render(<RankCrest rank="gardien" size={96} vector />);
    expect(screen.queryByTestId("rank-badge-gardien")).toBeNull();
    expect(screen.getByLabelText("Blason Gardien")).toBeTruthy();
  });
  test("embers are deterministic for a seed (same burst, stable tests) and stay in range", () => {
    const a = emberPlan(20, 5, ["#fff"]);
    expect(emberPlan(20, 5, ["#fff"])).toEqual(a);
    expect(emberPlan(20, 6, ["#fff"])).not.toEqual(a);
    expect(a.every((e) => e.rise > 0 && e.duration >= 1100 && e.size >= 2)).toBe(true);
  });
});

test("a sport glyph passes its colour to the SVG root, so solid parts (heads, balls) are not drawn in black", () => {
  const { Icon } = require("../src/components/Icon");
  const { UNSAFE_root } = render(<Icon name="sport-running" color="#3DD9E8" />);
  const svg = UNSAFE_root.findAll((n: { props?: Record<string, unknown> }) => n.props?.viewBox === "0 0 24 24")[0];
  expect(svg.props.color).toBe("#3DD9E8");
  expect(svg.props.stroke).toBe("#3DD9E8");
});
