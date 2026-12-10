export const duration = 6;
export default async function (S) {
  S.voice("v1_n1", 0.3); S.ambTown(0, 6); S.impact(0.5); S.wings(1, 1.5); S.rattle(1, 1); S.crickets(3, 2); S.levelUp(4.2); S.breath(2, { kind: "sigh" }); S.growl(4, 1.5); S.mark(0.5, "hit");
}
