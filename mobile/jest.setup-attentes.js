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

/* Avec une horloge arrêtée, une animation ne finit jamais. React attend, dans « await act » et pour ranger un écran, un instant sans mise à jour :
   une machine lente ne le trouvait pas entre deux images de 0 ms, perdait une minute, puis deux essais échouaient. Une image dure donc 16 ms, comme
   sur un téléphone, et un essai fini n'en demande plus : le rangement de @testing-library passe après celui-ci. Preuve : __tests__/attentes.test.tsx.
   Une animation lit Date.now() pour savoir quand finir. Le temps d'une image, et là seulement, l'heure arrêtée avance : l'animation arrive à sa
   valeur et s'arrête, au lieu de redessiner jusqu'à la fin de l'essai. Preuve : __tests__/horlogeFigee.test.tsx. */
let fini = false;
const VraieDate = Date;
let images = 0;
globalThis.requestAnimationFrame = (suite) => (fini ? 0 : setTimeout(() => {
  if (Date === VraieDate) return suite(jest.now());
  const DateFigee = Date, heure = DateFigee.now, avance = ++images * 1000;
  DateFigee.now = () => heure.call(DateFigee) + avance;
  try { return suite(jest.now()); } finally { DateFigee.now = heure; }
}, 16));
beforeEach(() => { fini = false; });
afterEach(() => { fini = true; });
