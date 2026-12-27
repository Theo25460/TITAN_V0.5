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

/* Heure figée, vraies minuteries : une animation lit Date.now() pour savoir quand finir. L'heure ne bougeant pas, elle ne finissait jamais et
   redessinait à chaque tour ; sur une machine lente, React n'avait alors jamais fini, et le nettoyage d'un essai attendait soixante secondes avant
   d'échouer (27/12/2026). Le temps d'une image, et là seulement, l'heure avance donc d'une seconde de plus qu'à l'image précédente.
   Preuve : __tests__/horlogeFigee.test.tsx. */
const VraieDate = Date, demander = globalThis.requestAnimationFrame;
let images = 0;
globalThis.requestAnimationFrame = (suite) => demander((t) => {
  if (Date === VraieDate) return suite(t);
  const DateFigee = Date, heure = DateFigee.now, avance = ++images * 1000;
  DateFigee.now = () => heure.call(DateFigee) + avance;
  try { return suite(t); } finally { DateFigee.now = heure; }
});
