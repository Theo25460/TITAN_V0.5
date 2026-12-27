import { render, screen } from "@testing-library/react-native";
import { RANK_IDS, RankCrest, rankIdOf, BeaconEmblem, Insigne, Signe } from "../src/components/Crest";
import { Insignes } from "../src/core";
import { GRANDES, PETITES } from "../src/core/insigneImages.generated";
import { PLATS } from "../src/core/insignes.generated";
import { emberPlan } from "../src/components/Embers";

describe("RPG heraldry", () => {
  test("the rank ladder maps levels to crests, from Éclaireur to Légende", () => {
    expect([1, 2, 3, 6, 10, 15, 25, 40, 99].map(rankIdOf)).toEqual(["eclaireur", "eclaireur", "explorateur", "sentinelle", "gardien", "champion", "titan", "legende", "legende"]);
    expect(RANK_IDS).toHaveLength(7);
  });
  test("every rank has a crest, named for screen readers, and the beacon can be lit or out", () => {
    for (const id of RANK_IDS) {
      const { unmount } = render(<RankCrest rank={id} size={96} />);
      expect(screen.getByLabelText(/^Grade \S/)).toBeTruthy();
      unmount();
    }
    render(<BeaconEmblem world="aube" number={3} lit />);
    expect(screen.getByLabelText("Balise allumée")).toBeTruthy();
    render(<BeaconEmblem world="aube" number={4} lit={false} />);
    expect(screen.getByLabelText("Balise éteinte")).toBeTruthy();
  });
  test("F8 : chaque grade montre son nouveau dessin, dans une boîte carrée, et se nomme", () => {
    for (const id of RANK_IDS) {
      const { unmount } = render(<RankCrest rank={id} size={86} />);
      const badge = screen.getByTestId(`rank-badge-${id}`);
      expect(badge.props.accessibilityLabel).toMatch(/^Grade \S/);
      expect(badge.props.style).toMatchObject({ width: 86, height: 86 });
      expect(badge.props.resizeMode).toBe("contain");
      expect(badge.props.source).toBe(PETITES[`grade-${id}`]);
      unmount();
    }
    // The large file only above 86 dp (258 px at 3x): two different assets are bundled per rank.
    render(<RankCrest rank="gardien" size={150} />);
    expect(screen.getByTestId("rank-badge-gardien").props.source).toBe(GRANDES["grade-gardien"]);
  });
  test("F8 : aucun insigne sans image, aucun ancien grade peint dans l'application", () => {
    const fs = require("fs"), path = require("path"), racine = path.join(__dirname, "..");
    for (const cle of Insignes.CLES) {
      const { unmount } = render(<Insigne cle={cle} />);
      // Son nom est écrit à côté : l'image ne se lit pas deux fois.
      expect(screen.getByTestId(`dessin-${cle}`, { includeHiddenElements: true }).props.accessible).toBe(false);
      unmount();
    }
    for (const [table, cote] of [[PETITES, 256], [GRANDES, 512]] as const) for (const nom of Object.keys(table)) expect(fs.existsSync(path.join(racine, `assets/insigne/${nom}-${cote}.webp`))).toBe(true);
    const sources = (fs.readdirSync(path.join(racine, "src"), { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f)).map((f) => fs.readFileSync(path.join(racine, "src", f), "utf8")).join("\n");
    expect(sources).not.toMatch(/assets\/rank\//);
    const { toJSON } = render(<Insigne cle="inconnu" />);
    expect(toJSON()).toBeNull();
  });
  test("F8 : le dessin à plat prend la couleur de son monde ; éteint, il n'en garde aucune", () => {
    const couleurs = (el: React.ReactElement) => { const vue = render(el), dit = JSON.stringify(vue.toJSON()); vue.unmount(); return dit; };
    expect(Object.keys(PLATS)).toEqual(expect.arrayContaining(["aube-1", "aurores-9", "semaine", "mois", "expedition"]));
    const vus = Insignes.MONDES.map((m) => render(<BeaconEmblem world={m} number={5} />)).map((v) => { const traits = v.UNSAFE_root.findAll((n) => typeof n.props.stroke === "string").map((n) => n.props.stroke); v.unmount(); return traits; });
    Insignes.MONDES.forEach((m, k) => expect(vus[k]).toContain(Insignes.COULEURS.mondes[m]));
    const eteint = render(<Signe cle="aube-5" lit={false} />);
    const restes = eteint.UNSAFE_root.findAll((n) => typeof n.props.stroke === "string" || typeof n.props.fill === "string").flatMap((n) => [n.props.stroke, n.props.fill]);
    for (const c of [...Object.values(Insignes.COULEURS.mondes), Insignes.COULEURS.commun.a]) expect(restes).not.toContain(c);
    expect(couleurs(<Signe cle="semaine" />)).not.toMatch(/"(?:fill|stroke)":"[iae]"/);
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
