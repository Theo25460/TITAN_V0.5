// N4 : les règles de la carte d'une sortie (js/core/carte-sortie.js), sur dix traces de référence. Les mêmes cas passent dans l'application.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { chemin, montee, TRACES, T0 } from "./fixtures/carte/traces.cjs";
const C = createRequire(import.meta.url)("../js/core/carte-sortie.js");
const proche = (a, b, e, m = "") => assert.ok(Math.abs(a - b) <= e, `${m} ${a} au lieu de ${b} (± ${e})`);
const suite = (nom) => C.suite(TRACES[nom]());

test("les dix traces de référence se lisent : distance, mesures présentes, couleurs sans trou", () => {
  const attendu = {
    "tour du lac, plat": [7536, ["allure", "pente", "altitude", "cardio"]], "montée, crête et descente": [13354, ["allure", "pente", "altitude", "cardio"]], "aller et retour": [6000, ["allure", "pente", "altitude"]],
    "piste, dix tours": [3999, ["allure"]], "vélo, cent kilomètres": [100000, ["allure", "pente", "altitude", "puissance"]], "avec une pause": [3500, ["allure"]], "sans altitude": [3512, ["allure"]],
    "sans heure": [3512, ["pente", "altitude"]], "cardio à trous": [13354, ["allure", "pente", "altitude", "cardio"]], "très courte": [120, ["allure"]],
  };
  assert.equal(Object.keys(TRACES).length, 10);
  for (const nom of Object.keys(TRACES)) {
    const s = suite(nom);
    proche(s.total, attendu[nom][0], attendu[nom][0] * .006 + 2, nom);
    assert.deepEqual(C.disponibles(s), attendu[nom][1], nom);
    for (const mesure of C.disponibles(s)) {
      const e = C.echelle(s, mesure), morceaux = C.morceaux(s, e);
      assert.ok(e.max > e.min, `${nom}, ${mesure}`);
      // Chaque arête du tracé est peinte une fois, dans l'ordre, et jamais entre deux tronçons.
      let i = 0;
      for (const m of morceaux) {
        while (i && s.points[i].seg !== s.points[i + 1]?.seg) i++;
        assert.equal(m.de, i, `${nom}, ${mesure}`);
        assert.ok(m.a > m.de && s.points[m.de].seg === s.points[m.a].seg && Number.isInteger(m.niveau) && m.niveau >= -1 && m.niveau < C.NIVEAUX);
        i = m.a;
      }
      assert.equal(i, s.points.length - 1, nom);
    }
  }
  assert.equal(C.suite(null), null);
  assert.equal(C.suite({ segs: [[{ lat: 45, lon: 6 }]] }), null);
});

test("l'allure : le plus clair est le plus rapide, une pause ne ralentit pas la sortie", () => {
  const s = suite("montée, crête et descente"), e = C.echelle(s, "allure");
  proche(C.au(s, 4000).allure, 500, 12, "2 m/s font 8:20 au kilomètre");
  proche(C.au(s, 10000).allure, 312, 12, "3,2 m/s");
  assert.ok(C.niveau(e, C.au(s, 10000).allure) > C.niveau(e, C.au(s, 4000).allure));
  assert.equal(e.inverse, true);
  const p = suite("avec une pause");
  proche(p.duree, 3500 / 3, 6);
  proche(C.stats(p, 0, p.total).dureeS, 3500 / 3, 6);
  proche(C.stats(p, 0, p.total).arretS, 300, 2);
  assert.deepEqual(C.pauses(p).map((x) => [Math.round(x.m), x.dureeS]), [[2000, 300]]);
});

test("la pente : signée au point, sa force seule pour la couleur", () => {
  const s = suite("montée, crête et descente"), e = C.echelle(s, "pente");
  proche(C.au(s, 4000).pente, 10, 1);
  proche(C.au(s, 7000).pente, 0, .5);
  proche(C.au(s, 10000).pente, -10, 1);
  assert.equal(e.min, 0);
  assert.equal(C.niveau(e, C.au(s, 4000).pente), C.niveau(e, C.au(s, 10000).pente));
});

test("une sortie régulière garde une couleur régulière : le bruit du GPS ne devient pas un contraste", () => {
  const s = suite("tour du lac, plat");
  for (const mesure of ["cardio", "altitude"]) assert.deepEqual([...new Set(C.morceaux(s, C.echelle(s, mesure)).map((m) => m.niveau))], [6], mesure);
  assert.deepEqual([...new Set(C.morceaux(s, C.echelle(s, "pente")).map((m) => m.niveau))], [0], "tout est plat");
  const niveaux = C.morceaux(s, C.echelle(s, "allure")).map((m) => m.niveau);
  assert.ok(Math.max(...niveaux) - Math.min(...niveaux) <= 6);
});

test("une mesure absente reste absente : ni zéro, ni moyenne inventée", () => {
  const s = suite("cardio à trous"), e = C.echelle(s, "cardio");
  assert.ok(C.morceaux(s, e).some((m) => m.niveau === -1), "les trous ne prennent pas une couleur");
  assert.equal(C.au(suite("sans altitude"), 1000).ele, null);
  assert.equal(C.au(suite("sans heure"), 1000).allure, null);
  assert.equal(C.stats(suite("sans altitude"), 0, 1000).monteeM, null);
  assert.equal(C.stats(suite("sans heure"), 0, 1000).dureeS, null);
  assert.equal(C.stats(suite("sans altitude"), 0, 1000).cardio, null);
});

test("un point du profil : sa place sur la carte, et le chemin inverse", () => {
  const s = suite("montée, crête et descente");
  for (const m of [0, 37, 2500, 8000, s.total]) {
    const p = C.au(s, m);
    proche(p.m, m, .01);
    const retour = C.plusPres(s, p.lat, p.lon);
    proche(retour.m, m, 1.5); assert.ok(retour.ecartM < 1.5);
  }
  assert.equal(C.au(s, -50).m, 0); assert.equal(C.au(s, 1e9).m, s.total);
  // Aller et retour : le point touché est repris du côté où l'on était.
  const r = suite("aller et retour"), p = C.au(r, 4500);
  proche(C.plusPres(r, p.lat, p.lon, 4400).m, 4500, 2); proche(C.plusPres(r, p.lat, p.lon, 1600).m, 1500, 2);
});

test("une portion mesurée entre deux poignées, dans les deux sens", () => {
  const s = suite("montée, crête et descente"), p = C.stats(s, 2000, 6000);
  proche(p.distanceM, 4000, 1); proche(p.dureeS, 2000, 15); proche(p.allure, 500, 5); proche(p.monteeM, 400, 4); assert.equal(p.descenteM, 0); proche(p.cardio, 165, 1);
  assert.deepEqual(C.stats(s, 6000, 2000), p);
  // La moyenne est celle du temps passé, pas celle des points : 80 + 20 × √27 watts, à une période près.
  proche(C.stats(suite("vélo, cent kilomètres"), 0, 100000).puissance, 184, 4);
  assert.equal(C.stats(s, 500, 500), null);
});

test("les portions d'une sortie : montée, plat, descente ; rien sur du plat", () => {
  const p = C.portions(suite("montée, crête et descente"));
  assert.deepEqual(p.map((x) => x.genre), ["plat", "montee", "plat", "descente", "plat"]);
  proche(p[1].de, 2000, 250); proche(p[1].a, 6000, 250); proche(p[3].de, 8000, 250); proche(p[3].a, 12000, 250);
  p.slice(1).forEach((x, i) => assert.equal(x.de, p[i].a));
  assert.equal(p[0].de, 0); proche(p.at(-1).a, 13354, 20);
  for (const nom of ["tour du lac, plat", "sans altitude", "très courte"]) assert.deepEqual(C.portions(suite(nom)), [], nom);
  assert.ok(C.portions(suite("vélo, cent kilomètres")).filter((x) => x.genre === "montee").length >= 2);
});

test("kilomètres, tours et bornes", () => {
  const s = suite("montée, crête et descente"), k = C.kilometres(s);
  assert.equal(k.length, 14); assert.deepEqual([k[0].de, k[0].a, k[12].a], [0, 1000, 13000]); proche(k[13].a, s.total, .01);
  assert.equal(C.kilometres(suite("très courte")).length, 1);
  // Au-delà de 40 km, un repère tous les 5 km ; au-delà de 100 km, tous les 10 km. Le dernier va jusqu'à l'arrivée.
  const longue = (total) => C.kilometres({ total });
  assert.deepEqual(longue(40000).map((x) => x.a - x.de), Array(40).fill(1000));
  assert.deepEqual([longue(62000).length, longue(62000)[0].a, longue(62000).at(-1).a], [13, 5000, 62000]);
  assert.deepEqual([longue(204000).length, longue(204000)[0].a, longue(204000).at(-1).a], [21, 10000, 204000]);
  const t = C.tours(suite("piste, dix tours"));
  assert.equal(t.length, 10); proche(t[3].a - t[3].de, 400, 8); assert.equal(t[3].src, "manuel");
  assert.deepEqual(C.tours(s), []);
  assert.deepEqual(C.bornes(s).map((b) => b.km), [2, 4, 6, 8, 10, 12]);
  assert.deepEqual(C.bornes(suite("vélo, cent kilomètres")).map((b) => b.km), [20, 40, 60, 80]);
  for (const nom of Object.keys(TRACES)) assert.ok(C.bornes(suite(nom)).length <= 7, nom);
});

test("les passages : même portion, même sens, à 40 m près, sur 90 % du chemin", () => {
  const s = C.suite(montee()), ligne = C.ligne(s, 2000, 6000);
  assert.ok(ligne.length >= 2 && ligne.length <= C.MAX_LIGNE);
  const soi = C.passages(ligne, s);
  assert.equal(soi.length, 1); proche(soi[0].de, 2000, 3); proche(soi[0].a, 6000, 3); proche(soi[0].dureeS, 2000, 15);
  const vite = C.passages(ligne, C.suite(montee({ facteur: 1.1, decale: 25 })));
  assert.equal(vite.length, 1); proche(vite[0].dureeS, 2000 / 1.1, 15);
  assert.deepEqual(C.passages(ligne, C.suite(montee({ decale: 60 }))), [], "une route à 60 m n'est pas la même");
  assert.deepEqual(C.passages(ligne, C.suite(montee({ envers: true }))), [], "l'autre sens ne se compare pas");
  assert.deepEqual(C.passages(ligne, suite("vélo, cent kilomètres")), []);
  assert.deepEqual(C.passages(ligne, C.suite({ ...montee(), segs: [montee().segs[0].slice(0, 180)] })), [], "abandonnée en route");
  assert.deepEqual(C.passages(ligne, suite("sans heure")), [], "sans heure, aucun temps à comparer");
});

test("plusieurs passages dans une sortie : dix tours de piste, un aller et retour", () => {
  const piste = suite("piste, dix tours"), tour = C.ligne(piste, 20, 380), p = C.passages(tour, piste);
  assert.equal(p.length, 10);
  assert.ok(p[1].dureeS > p[0].dureeS * 1.5, "un tour lent se voit");
  p.slice(1).forEach((x, i) => assert.ok(x.de >= p[i].a - 40));
  const r = suite("aller et retour");
  assert.equal(C.passages(C.ligne(r, 500, 2500), r).length, 1, "le retour est dans l'autre sens");
});

test("l'écart en chemin : nul au départ, l'avance totale à l'arrivée", () => {
  const s = C.suite(montee()), ligne = C.ligne(s, 2000, 6000), [ici] = C.passages(ligne, s), [avant] = C.passages(ligne, C.suite(montee({ facteur: .8 })));
  const e = C.ecarts(ici, avant);
  assert.equal(e[0].s, 0); proche(e.at(-1).s, avant.dureeS - ici.dureeS, 2); proche(e.at(-1).m, 4000, 1);
  proche(e.find((x) => x.m >= 2000).s, 250, 12, "à mi-côte, la moitié de l'écart");
});

test("prévu et fait : ce qui s'éloigne de plus de 40 m est dit", () => {
  const prevu = TRACES["aller et retour"]().segs, fait = C.suite({ v: 1, segs: [chemin({ lat: 45.89, lon: 6.13, sommets: [[0, 0], [0, 1000], [200, 1200], [200, 1800], [0, 2000], [0, 3000]] })] });
  const h = C.horsPrevu(prevu, fait);
  assert.equal(h.length, 1); proche(h[0].de, 1057, 40); proche(h[0].a, 2110, 40);
  assert.deepEqual(C.horsPrevu(prevu, suite("aller et retour")), []);
});

test("la rampe de couleurs reste lisible sans voir les couleurs : la clarté monte toujours", () => {
  const clarte = (h) => { const [r, v, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4)); return .2126 * r + .7152 * v + .0722 * b; };
  const rampe = C.rampe({ fond: "#090C10", accent: "#9CC3FF", encre: "#F1F3EF" });
  assert.equal(rampe.length, C.NIVEAUX);
  rampe.forEach((c, i) => { assert.match(c, /^#[0-9a-f]{6}$/); if (i) assert.ok(clarte(c) > clarte(rampe[i - 1])); });
  assert.ok((clarte(rampe[0]) + .05) / (clarte("#090C10") + .05) >= 4, "le plus sombre se détache du fond");
});

test("les traits donnés au dessin : la forme GeoJSON que lisent les deux cartes", () => {
  const s = suite("avec une pause"), e = C.echelle(s, "allure"), g = C.traits(s, C.morceaux(s, e), C.rampe({ fond: "#090C10", accent: "#9CC3FF", encre: "#F1F3EF" }), "#aeb7bd");
  assert.equal(g.type, "FeatureCollection");
  for (const f of g.features) { assert.equal(f.geometry.type, "LineString"); assert.ok(f.geometry.coordinates.length >= 2); assert.match(f.properties.couleur, /^#/); }
  const [[o, sud], [est, n]] = C.emprise(s.points);
  assert.ok(o < est && sud < n && o > 6 && n < 46);
});

test("trois mille points : tout se calcule sans faire attendre", () => {
  const s0 = performance.now(), s = suite("vélo, cent kilomètres");
  for (const m of C.disponibles(s)) C.morceaux(s, C.echelle(s, m));
  C.portions(s); C.passages(C.ligne(s, 20000, 60000), s);
  assert.ok(s.points.length > 2400); assert.ok(performance.now() - s0 < 400, `${Math.round(performance.now() - s0)} ms`);
  assert.equal(s.points[0].t, T0);
});
