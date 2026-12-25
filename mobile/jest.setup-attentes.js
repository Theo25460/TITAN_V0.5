/* expect(élément).toBeNull() : même règle que Jest, mais l'échec nomme l'élément au lieu d'écrire toute la structure interne de l'écran. Dans un
   waitFor, ce message était réécrit à chaque question, plus d'une seconde à chaque fois. Preuve : __tests__/attentes.test.tsx. */
const element = (x) => Boolean(x && typeof x === "object" && "_fiber" in x);

expect.extend({
  toBeNull(recu) {
    const { matcherHint, printReceived } = this.utils;
    const dire = () => (element(recu) ? `<${typeof recu.type === "string" ? recu.type : recu.type?.displayName || recu.type?.name || "élément"} testID=${JSON.stringify(recu.props?.testID ?? null)}>` : printReceived(recu));
    return { pass: recu === null, message: () => `${matcherHint("toBeNull", undefined, "", { isNot: this.isNot, promise: this.promise })}\n\nReceived: ${dire()}` };
  },
});
