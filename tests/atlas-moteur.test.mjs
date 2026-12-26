// N5 : le moteur de l'Atlas, la région 1, l'Élan et le robot. Les nombres viennent de « PRODUCT EVOLUTION II », partie 3 (tableaux 4 et 5).
import test from "node:test";
import assert from "node:assert/strict";
import { AUBE, Atlas, PROFILS, STYLES, annee, explorer, gagner, hasard, reactions, region } from "../tools/atlas/robot.mjs";
import { sansSuite } from "../tools/atlas/controle.mjs";

const neuf = (elan = 0) => ({ ...Atlas.nouveau(AUBE), elan });
const joue = (s, ...actions) => actions.reduce((e, a) => Atlas.agir(AUBE, e, a).etat, s);
const refuse = (s, a, code) => assert.throws(() => Atlas.agir(AUBE, s, a), (e) => e.code === code, `${JSON.stringify(a)} devait donner ${code}`);
const avec = (s, faits, reste = {}) => { const c = JSON.parse(JSON.stringify({ ...s, ...reste })); Object.assign(c.regions.aube.faits, faits); return c; };
const a = (s, lieu) => { const c = avec(s, { [`vu.${lieu}`]: 1 }); c.regions.aube.lieu = lieu; return c; };

test("la région 1 : 22 lieux, 26 chemins, 9 balises, 131 Élan pour tout y faire", () => {
  const t = Atlas.totaux(AUBE);
  assert.deepEqual([t.lieux, t.chemins, t.balises, t.total], [22, 26, 9, 131]);
  assert.equal(Object.keys(AUBE.capes).length, 12);
  assert.equal(AUBE.chapitres.length, 3);
  const secondaires = AUBE.quetes.filter((q) => q.genre === "secondaire").length;
  assert.ok(secondaires >= 4 && secondaires <= 6, "quatre à six quêtes secondaires");
});

test("le paquet se tient : chaque renvoi existe, chaque lieu a sa place et chaque chemin son tracé", () => {
  const familles = { ouvrage: AUBE.ouvrages, balise: AUBE.lieux, epreuve: AUBE.lieux, vu: AUBE.lieux, scene: AUBE.scenes, objet: AUBE.objets, talisman: AUBE.objets, chemin: AUBE.chemins };
  const jetons = [], lire = (v) => { if (typeof v === "string") jetons.push(v); else if (Array.isArray(v)) v.forEach(lire); };
  const conditions = (o) => { if (!o || typeof o !== "object") return; for (const [k, v] of Object.entries(o)) { if (["si", "releve", "cache", "balise"].includes(k) && Array.isArray(v)) lire(v); else if (k !== "couts") conditions(v); } };
  conditions({ ...AUBE, carte: null });
  assert.ok(jetons.length > 60);
  for (const j of jetons) {
    const [cle, valeur] = j.replace(/^!/, "").split("="), [f, n, r] = cle.split(".");
    if (f === "balises") { assert.ok(Number(n) >= 1 && Number(n) <= 8, j); continue; }
    if (f === "savoir") { assert.ok(Atlas.SAVOIRS.includes(n) && Number(r) >= 1 && Number(r) <= 3, j); continue; }
    assert.ok(familles[f]?.[n], `${j} ne renvoie à rien`);
    if (valeur) assert.ok(f === "scene" ? AUBE.scenes[n].reponses[valeur] : AUBE.ouvrages[n].choix[valeur], j);
  }
  for (const [id, c] of Object.entries(AUBE.chemins)) {
    assert.equal(id, `${c.a}~${c.b}`);
    const t = AUBE.carte.traces[id], bout = (p, l) => Math.hypot(p[0] - AUBE.carte.lieux[l][0], p[1] - AUBE.carte.lieux[l][1]);
    assert.ok(t.length >= 2 && bout(t[0], c.a) < 3 && bout(t.at(-1), c.b) < 3, `le tracé ${id} va d'un lieu à l'autre`);
  }
  for (const [id, l] of Object.entries(AUBE.lieux)) {
    const [x, y] = AUBE.carte.lieux[id];
    assert.ok(x > 0 && x < 2048 && y > 0 && y < 1366, id);
    assert.ok(!l.epreuve || AUBE.epreuves[l.epreuve], id);
  }
  for (const sc of Object.values(AUBE.scenes)) {
    assert.ok(AUBE.lieux[sc.lieu]);
    assert.ok(Object.keys(sc.reponses).length >= 1 && Object.keys(sc.reponses).length <= 4);
    for (const r of Object.values(sc.reponses)) if (r.construire) assert.ok(AUBE.ouvrages[r.construire[0]].choix[r.construire[1]]);
  }
  assert.deepEqual(JSON.parse(JSON.stringify(AUBE)), AUBE, "le paquet est du JSON");
});

test("le premier jour : le puits, un chemin, et rien n'est possible sans Élan", () => {
  refuse(neuf(2), { v: "construire", ouvrage: "puits" }, "ATLAS_ELAN");
  const s = neuf(6), r = Atlas.agir(AUBE, s, { v: "construire", ouvrage: "puits" });
  assert.equal(r.cout, 3);
  assert.equal(r.etat.elan, 3);
  assert.equal(s.elan, 6, "l'état reçu n'est pas modifié");
  assert.deepEqual(r.evenements, [{ t: "ouvrage", id: "puits", choix: undefined, refait: false }]);
  const b = Atlas.agir(AUBE, r.etat, { v: "allumer" });
  assert.deepEqual(b.evenements, [{ t: "balise", lieu: "hameau", n: 1 }]);
  refuse(b.etat, { v: "allumer" }, "ATLAS_DEJA");
  refuse(b.etat, { v: "construire", ouvrage: "puits" }, "ATLAS_DEJA");
  refuse(b.etat, { v: "danser" }, "ATLAS_INCONNU");
});

test("un chemin se paie une fois, puis reste libre dans les deux sens", () => {
  let s = neuf(3), r = Atlas.agir(AUBE, s, { v: "voyager", chemin: "hameau~pont" });
  assert.equal(r.cout, 1);
  assert.deepEqual(r.evenements, [{ t: "arrivee", lieu: "pont", premier: true }]);
  r = Atlas.agir(AUBE, r.etat, { v: "voyager", chemin: "hameau~pont" });
  assert.equal(r.cout, 0);
  assert.equal(r.evenements[0].premier, false);
  refuse(r.etat, { v: "voyager", chemin: "atelier~cercle" }, "ATLAS_INCONNU");
  refuse(r.etat, { v: "voyager", vers: "pont" }, "ATLAS_FERME");
});

test("un passage fermé dit pourquoi : pont coupé, corde absente, balises trop peu nombreuses", () => {
  assert.deepEqual(Atlas.sorties(AUBE, a(neuf(9), "pont")).find((x) => x.vers === "halte").raisons, ["ouvrage.pont"]);
  assert.deepEqual(Atlas.sorties(AUBE, neuf(9)).find((x) => x.vers === "gorge").raisons, ["objet.corde"]);
  assert.deepEqual(Atlas.sorties(AUBE, a(neuf(9), "cercle")).find((x) => x.vers === "porte").raisons, ["balises.6"]);
  refuse(a(neuf(9), "pont"), { v: "voyager", chemin: "pont~halte" }, "ATLAS_FERME");
  refuse(a(neuf(9), "cercle"), { v: "voyager", chemin: "cercle~porte" }, "ATLAS_FERME");
});

test("le pont : même prix, deux suites différentes ; la corde ouvre la gorge, la pierre amène un marché", () => {
  const s = a(neuf(12), "pont");
  assert.deepEqual(Atlas.reponses(AUBE, s, "pont").map((r) => [r.id, r.cout]), [["pierre", 6], ["cordes", 6], ["attendre", 0]]);
  refuse(s, { v: "parler", scene: "pont", choix: "pierre" }, "ATLAS_CHOIX");
  refuse(s, { v: "construire", ouvrage: "pont", choix: "bois" }, "ATLAS_CHOIX");
  refuse(s, { v: "construire", ouvrage: "pont" }, "ATLAS_CHOIX");
  const cordes = joue(s, { v: "construire", ouvrage: "pont", choix: "cordes" }), pierre = joue(s, { v: "construire", ouvrage: "pont", choix: "pierre" });
  assert.equal(cordes.elan, pierre.elan);
  assert.equal(cordes.outil, "corde", "le premier outil se prend en main tout seul");
  assert.ok(Atlas.sorties(AUBE, a(cordes, "hameau")).find((x) => x.vers === "gorge").ok);
  assert.ok(!Atlas.sorties(AUBE, a(pierre, "hameau")).find((x) => x.vers === "gorge").ok);
  assert.ok(Atlas.scenesDe(AUBE, pierre, "hameau").includes("marche") && !Atlas.scenesDe(AUBE, cordes, "hameau").includes("marche"));
  assert.ok(Atlas.scenesDe(AUBE, a(pierre, "corniche"), "corniche").includes("rouleau"), "la corde se trouve aussi plus loin : personne n'est bloqué");
  assert.ok(!Atlas.scenesDe(AUBE, a(cordes, "corniche"), "corniche").includes("rouleau"));
});

test("les épreuves : les nombres vérifiés de l'étude, et la lecture des gestes suffit toujours", () => {
  const v = explorer(AUBE.epreuves.veilleur);
  // 492 suites franchissent, comme dans l'étude. Être reconnu demande aussi des pas (« appui ») : 604 suites au lieu de 496.
  assert.deepEqual([v.franchi, v.reconnu], [492, 604]);
  assert.equal(Math.round(v.chance * 1000) / 10, 0.9);
  assert.equal(Math.round(explorer(AUBE.epreuves.renard).chance * 100), 14);
  for (const [id, ep] of Object.entries(AUBE.epreuves)) {
    assert.ok(ep.tours >= 7 && ep.tours <= 13, "de sept à treize tours");
    let e = Atlas.epreuveDebut(ep), fin = null;
    while (!(fin = Atlas.issue(ep, e))) e = Atlas.epreuveTour(ep, e, e.souffle >= 2 ? "avancer" : "souffler");
    assert.equal(fin, "rate", `${id} : foncer sans lire échoue`);
    e = Atlas.epreuveDebut(ep);
    while (!(fin = Atlas.issue(ep, e))) {
      const g = Atlas.annonce(ep, e.tour), voulu = g === "regard" || g === "rafale" ? "tenir" : g === "calme" ? "avancer" : "souffler";
      e = Atlas.epreuveTour(ep, e, Atlas.permis(ep, e, voulu) ? voulu : "souffler");
    }
    assert.notEqual(fin, "rate", `${id} : suivre les gestes annoncés réussit`);
    assert.ok(gagner(ep, null, "franchi") && gagner(ep, null, "reconnu"), `${id} : deux façons de gagner sans outil`);
  }
});

test("les 81 réactions fixes : on ne gagne partout qu'en lisant le calme, et rester immobile ne suffit jamais", () => {
  const eps = Object.values(AUBE.epreuves), partout = reactions().filter((r) => eps.every((ep) => r.jouer(ep) !== "rate"));
  assert.equal(reactions().length, 81);
  assert.deepEqual(partout.map((r) => r.nom).sort(), ["avancer avancer souffler souffler", "tenir avancer souffler souffler", "tenir avancer tenir souffler"], "rafale, calme, regard, ronces");
  const immobile = reactions().find((r) => r.nom === "souffler souffler tenir souffler");
  assert.ok(eps.every((ep) => immobile.jouer(ep) === "rate"), "tenir sous le regard et souffler le reste du temps perd les quatre épreuves");
  for (const [id, ep] of Object.entries(AUBE.epreuves)) {
    const x = explorer(ep);
    assert.ok(ep.appui >= 1 && ep.appui < ep.pas, id);
    assert.ok(Math.min(x.franchi, x.reconnu) / Math.max(x.franchi, x.reconnu) > 0.8, `${id} : les deux victoires ont presque autant de solutions (${x.franchi}, ${x.reconnu})`);
  }
  const ep = AUBE.epreuves.veilleur, loin = { ...Atlas.epreuveDebut(ep), confiance: ep.confiance };
  assert.equal(Atlas.issue(ep, { ...loin, pas: ep.appui - 1 }), null, "la confiance seule ne suffit pas");
  assert.equal(Atlas.issue(ep, { ...loin, pas: ep.appui }), "reconnu");
});

test("un choix payant a toujours une suite, dans la région ou dans une autre que le paquet nomme", () => {
  assert.deepEqual(sansSuite(AUBE), []);
  const c = JSON.parse(JSON.stringify(AUBE));
  c.scenes.echos.reponses.appeler.cout = 2;
  assert.deepEqual(sansSuite(c), ["scene.echos=appeler"]);
  c.scenes.echos.reponses.appeler.suite = "marees";
  assert.deepEqual(sansSuite(c), []);
  c.scenes.echos.reponses.appeler.suite = "aube";
  assert.deepEqual(sansSuite(c), ["scene.echos=appeler"], "nommer sa propre région ne suffit pas");
  c.scenes.echos.reponses.appeler.suite = "marees";
  delete c.carte.marques["pierres-soleil"];
  c.ouvrages.refuge.choix.paille = {};
  assert.deepEqual(sansSuite(c), ["scene.pierres=soleil", "ouvrage.refuge=paille"]);
});

test("une condition peut lire une autre région, et une seconde lecture n'écrase pas la première", () => {
  const s = avec(neuf(20), { "ouvrage.pont": "pierre", "balise.hameau": 1, "balise.pont": 1 }), marees = { ...AUBE, id: "marees" };
  const la = { ...s, region: "marees", regions: { ...s.regions, marees: { version: 1, lieu: "hameau", chapitres: 0, faits: { "vu.hameau": 1 } } } };
  for (const [jeton, attendu] of [["aube:ouvrage.pont=pierre", true], ["aube:ouvrage.pont=cordes", false], ["!aube:ouvrage.pont=cordes", true], ["aube:ouvrage.pont", true], ["ouvrage.pont", false], ["aube:balises.2", true], ["aube:balises.3", false], ["balises.1", false], ["cime:vu.porte", false], ["!cime:vu.porte", true], [["cime:vu.porte", "aube:vu.hameau"], true]])
    assert.equal(Atlas.vrai(marees, la, jeton), attendu, JSON.stringify(jeton));
  assert.equal(Atlas.motif(marees, la, "aube:balises.3").n, 1);
  // La seconde lecture : la même région, une autre clé. Ce qui s'y passe ne touche pas à la première.
  const deux = { ...s, region: "aube#2", regions: { aube: { ...s.regions.aube, chapitres: 3 }, "aube#2": { version: 1, lieu: "hameau", chapitres: 0, faits: { "vu.hameau": 1 } } } };
  const r = Atlas.agir(AUBE, deux, { v: "allumer" });
  assert.deepEqual(r.etat.regions.aube, deux.regions.aube);
  assert.equal(r.etat.regions["aube#2"].faits["balise.hameau"], 1);
  assert.equal(Atlas.ici(AUBE, r.etat).lieu, "hameau");
  assert.ok(Atlas.vrai(AUBE, r.etat, "aube:ouvrage.pont=pierre") && !Atlas.vrai(AUBE, r.etat, "ouvrage.pont"));
  r.etat.regions["aube#2"].chapitres = 2;
  assert.equal(Atlas.rangsLibres(r.etat), 3, "relire un chapitre ne donne pas un second rang");
});

test("tenter : seule une victoire rejouée est acceptée, elle coûte 2 ou 4, et rien n'est pris sinon", () => {
  const s = a(neuf(9), "vigie"), ep = AUBE.epreuves.renard, bon = gagner(ep, null, "reconnu");
  const r = Atlas.agir(AUBE, s, { v: "tenter", gestes: bon });
  assert.deepEqual([r.cout, r.evenements[0]], [2, { t: "epreuve", lieu: "vigie", issue: "reconnu" }]);
  for (const mauvais of [[], ["souffler"], [...bon, "souffler"], bon.slice(0, -1), ["voler"], ["outil"], Array(8).fill("souffler"), "avancer"]) refuse(s, { v: "tenter", gestes: mauvais }, "ATLAS_EPREUVE");
  refuse(a(neuf(1), "vigie"), { v: "tenter", gestes: bon }, "ATLAS_ELAN");
  refuse(r.etat, { v: "tenter", gestes: bon }, "ATLAS_DEJA");
  assert.equal(Atlas.agir(AUBE, a(neuf(9), "porte"), { v: "tenter", gestes: gagner(AUBE.epreuves.veilleur) }).cout, 4);
  const corde = { ...s, objets: ["corde"], outil: "corde" };
  assert.equal(Atlas.agir(AUBE, corde, { v: "tenter", gestes: explorer(ep, "corde").court }).evenements[0].issue, "franchi");
});

test("un savoir par chapitre : douze rangs, jamais plus que les chapitres terminés", () => {
  refuse(neuf(), { v: "equiper", savoir: "reperage" }, "ATLAS_FERME");
  let s = avec(neuf(20), { "balise.hameau": 1 });
  const r = Atlas.agir(AUBE, a(s, "halte"), { v: "allumer" });
  assert.deepEqual(r.evenements.at(-1), { t: "chapitre", n: 1 });
  s = joue(r.etat, { v: "equiper", savoir: "traversee" });
  refuse(s, { v: "equiper", savoir: "traversee" }, "ATLAS_FERME");
  assert.deepEqual(Atlas.relais(AUBE, s), ["hameau"]);
  s = joue(s, { v: "voyager", vers: "hameau" });
  assert.equal(s.regions.aube.lieu, "hameau");
  assert.equal(s.elan, 17, "rejoindre une balise allumée est libre");
});

test("les savoirs changent ce que l'on peut faire, pas ce que l'on gagne", () => {
  const S = (o) => ({ ...neuf(20), savoirs: { reperage: 0, traversee: 0, ouvrage: 0, parole: 0, ...o } });
  // Repérage : les chemins cachés voisins.
  const vers = (s) => Atlas.sorties(AUBE, a(s, "belvedere")).map((x) => x.vers);
  assert.ok(!vers(S({})).includes("escalier") && vers(S({ reperage: 1 })).includes("escalier"));
  assert.ok(vers({ ...S({}), talisman: "lanterne" }).includes("escalier"));
  assert.ok(vers(avec(S({}), { "scene.clairiere": "lanterne" })).includes("escalier"), "le renard qui court devant montre un lieu caché");
  assert.ok(vers(avec(S({}), { "vu.escalier": 1 })).includes("escalier"), "un chemin dont on connaît les deux bouts se voit");
  // Traversée : un raccourci par région, puis les lieux de nuit.
  let s = avec(S({ traversee: 2 }), { "vu.guet": 1, "vu.pont": 1 });
  refuse(s, { v: "construire", raccourci: "pont" }, "ATLAS_FERME");
  refuse(s, { v: "construire", raccourci: "cercle" }, "ATLAS_FERME");
  s = joue(s, { v: "construire", raccourci: "guet" });
  assert.equal(s.elan, 18);
  s = joue(s, { v: "voyager", chemin: "guet~hameau" });
  assert.equal(s.regions.aube.lieu, "guet");
  assert.ok(Atlas.sorties(AUBE, s).some((x) => x.id === "guet~hameau" && x.cout === 0));
  refuse(s, { v: "construire", raccourci: "hameau" }, "ATLAS_DEJA");
  assert.ok(Atlas.scenesDe(AUBE, S({ traversee: 3 }), "ilot").includes("lac"));
  // Ouvrage : une manière de plus, un choix à refaire, un ouvrage libre.
  let o = a(S({ ouvrage: 1 }), "pont");
  assert.ok(Atlas.reponses(AUBE, o, "pont").some((x) => x.id === "bois"));
  o = joue(o, { v: "construire", ouvrage: "pont", choix: "bois" });
  refuse(o, { v: "construire", ouvrage: "pont", choix: "pierre" }, "ATLAS_DEJA");
  o = { ...o, savoirs: { ...o.savoirs, ouvrage: 2 } };
  refuse(o, { v: "construire", ouvrage: "pont", choix: "bois" }, "ATLAS_DEJA");
  o = joue(o, { v: "construire", ouvrage: "pont", choix: "pierre" });
  assert.equal(o.regions.aube.faits["ouvrage.pont"], "pierre");
  refuse(o, { v: "construire", ouvrage: "pont", choix: "cordes" }, "ATLAS_DEJA");
  refuse(o, { v: "construire", libre: "cairn" }, "ATLAS_FERME");
  o = joue({ ...o, savoirs: { ...o.savoirs, ouvrage: 3 } }, { v: "construire", libre: "cairn" });
  refuse(o, { v: "construire", libre: "banc" }, "ATLAS_DEJA");
  // Parole : une réponse de plus, un personnage qui s'installe, le récit du gardien.
  assert.ok(Atlas.reponses(AUBE, a(S({ parole: 1 }), "halte"), "halte").some((x) => x.id === "rester"));
  assert.ok(Atlas.scenesDe(AUBE, avec(S({ parole: 2 }), { "scene.halte": "lire" }), "halte").includes("hameau"));
  assert.ok(Atlas.scenesDe(AUBE, avec(S({ parole: 3 }), { "scene.ouvert": "mer" }), "porte").includes("recit"));
});

test("le personnage : cape gagnée, aide à la marche libre, nom facultatif et propre", () => {
  let s = neuf();
  for (const aide of Atlas.AIDES) s = joue(s, { v: "equiper", aide });
  assert.equal(s.perso.aide, "lame");
  refuse(s, { v: "equiper", aide: "avion" }, "ATLAS_INCONNU");
  refuse(s, { v: "equiper", cape: "aube" }, "ATLAS_OBJET");
  assert.equal(joue(s, { v: "equiper", cape: "ocre" }).perso.cape, "ocre");
  assert.equal(Atlas.capes(AUBE, s).filter((c) => c.ouverte).length, 4);
  assert.equal(joue(s, { v: "equiper", nom: "Éloïse d’Hallstatt" }).perso.nom, "Éloïse d’Hallstatt");
  assert.equal(joue(s, { v: "equiper", nom: "" }).perso.nom, "");
  for (const nom of ["<b>x</b>", " devant", "x".repeat(25), "a\nb"]) refuse(s, { v: "equiper", nom }, "ATLAS_INCONNU");
  assert.equal(Atlas.nomPropre("  <b>Le   Lynx</b> "), "bLe Lynxb");
  refuse(s, { v: "equiper", outil: "corde" }, "ATLAS_OBJET");
  refuse(s, { v: "equiper", outil: "lanterne" }, "ATLAS_OBJET");
  assert.equal(joue(s, { v: "equiper", talisman: "lanterne" }).talisman, "lanterne");
  assert.equal(joue(s, { v: "equiper", talisman: "lanterne" }, { v: "equiper", talisman: "" }).talisman, null);
});

test("le serment se grave et s'efface sans rien coûter", () => {
  let s = joue(neuf(), { v: "construire", serment: "b1f0-objectif" });
  assert.equal(s.regions.aube.faits["serment.hameau"], "b1f0-objectif");
  refuse(s, { v: "construire", serment: "autre" }, "ATLAS_DEJA");
  s = joue(s, { v: "construire", serment: "" });
  assert.ok(!("serment.hameau" in s.regions.aube.faits));
  refuse(neuf(), { v: "construire", serment: "deux mots" }, "ATLAS_INCONNU");
});

test("l'Élan d'une semaine : 6, 4, 2, 1, 1, puis rien ; ni durée, ni sport, ni intensité", () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map(Atlas.elanDe), [0, 6, 10, 12, 13, 14, 14, 14]);
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map(Atlas.elanDuJour), [6, 4, 2, 1, 1, 0, 0]);
  const cadre = { ouvert: "2027-01-04", aujourdhui: "2027-01-10" };
  const s = (jour, minutes, cree = `${jour}T18:00:00Z`) => ({ jour, minutes, cree });
  assert.deepEqual(Atlas.semaines([s("2027-01-04", 4), s("2027-01-04", 6), s("2027-01-05", 9.9), s("2027-01-06", 180)], cadre), { "2027-01-04": ["2027-01-04", "2027-01-06"] });
  assert.equal(Atlas.elanDe(Atlas.semaines([s("2027-01-06", 10)], cadre)["2027-01-04"].length), Atlas.elanDe(Atlas.semaines([s("2027-01-06", 900)], cadre)["2027-01-04"].length));
});

test("une séance ajoutée après coup compte jusqu'à trente jours ; rien ne compte de plus de trente jours avant l'ouverture", () => {
  const cadre = { ouvert: "2027-01-05", aujourdhui: "2027-02-20" };
  const un = (jour, cree) => Object.keys(Atlas.semaines([{ jour, minutes: 30, cree }], cadre)).length;
  assert.equal(un("2026-12-20", "2026-12-20T09:00:00Z"), 1, "dans les trente jours d'avant l'ouverture");
  assert.equal(un("2026-12-06", "2026-12-06T09:00:00Z"), 1, "trente jours avant");
  assert.equal(un("2026-12-05", "2026-12-05T09:00:00Z"), 0, "trente et un jours avant");
  assert.equal(un("2027-01-10", "2027-02-09T09:00:00Z"), 1, "trente jours de retard");
  assert.equal(un("2027-01-10", "2027-02-10T09:00:00Z"), 0, "trente et un jours");
  assert.equal(un("2027-02-21", "2027-02-20T09:00:00Z"), 0, "un jour à venir");
});

test("les séances d'avant l'ouverture donnent quatorze Élan au plus, importées avant ou après", () => {
  const jour = (n) => new Date(Date.UTC(2027, 1, 10) + n * 864e5).toISOString().slice(0, 10), ouvert = jour(0); // un mercredi
  const s = (n, cree = `${jour(n)}T18:00:00Z`) => ({ jour: jour(n), minutes: 45, cree });
  const compte = (livre, solde, aujourdhui, ...seances) => Atlas.solder(livre, Atlas.cibles(Atlas.semaines(seances, { ouvert, aujourdhui }), ouvert), solde, aujourdhui);
  const mois = Array.from({ length: 30 }, (_, i) => s(i - 30, `${ouvert}T18:00:00Z`));
  assert.equal(compte({}, 0, ouvert, ...mois).elan, 14, "trente jours importés d'un coup");
  assert.equal(compte({}, 0, ouvert, s(-9), s(-8)).elan, 10, "deux jours la semaine d'avant");
  assert.equal(compte({}, 0, ouvert, s(-9), s(-8), s(-16), s(-15)).elan, 14, "et deux autres encore avant : le plafond");
  // Ouvert avec dix Élan, tout dépensé ; l'import qui suit complète jusqu'à quatorze, jamais au-delà, quelle que soit la semaine.
  let l = compte({}, 0, ouvert, s(-9), s(-8));
  l = compte(l.livre, 0, ouvert, s(-9), s(-8), ...mois.filter((x) => ![jour(-9), jour(-8)].includes(x.jour)));
  assert.equal(l.elan, 4);
  assert.equal(Object.values(l.livre).reduce((x, y) => x + y), 14);
  // Les jours d'après l'ouverture comptent en entier, y compris dans la semaine de l'ouverture : elle a déjà deux jours, le troisième vaut deux.
  assert.equal(compte(l.livre, 0, jour(1), ...mois, s(0)).elan, 2);
  const plein = compte({}, 0, jour(11), ...mois, s(0), s(1), s(5), s(6));
  assert.deepEqual([plein.elan, plein.livre[Atlas.lundi(jour(5))]], [14 + 2 + 1 + 10, 10]);
});

test("le livre d'Élan : un jour de plus donne la différence, une séance retirée ne reprend que ce qui reste", () => {
  const c = (actifs) => Atlas.cibles(actifs, "2027-01-04"), j = (...jours) => c({ "2027-01-04": jours }), t = "2027-01-10";
  let l = Atlas.solder({}, j("2027-01-05"), 0, t);
  assert.deepEqual([l.elan, l.livre, l.mouvements], [6, { "2027-01-04": 6 }, [{ semaine: "2027-01-04", n: 6 }]]);
  l = Atlas.solder(l.livre, j("2027-01-04", "2027-01-05"), l.elan, t);
  assert.equal(l.elan, 10, "un jour ajouté plus tôt dans la semaine donne quand même 4");
  assert.deepEqual(Atlas.solder(l.livre, j("2027-01-04", "2027-01-05"), l.elan, t).mouvements, [], "rejouer ne donne rien de plus");
  let r = Atlas.solder(l.livre, j("2027-01-04"), l.elan, t);
  assert.equal(r.elan, 6);
  // Tout est dépensé, sauf un : la séance retirée reprend un, pas quatre, et la refaire ne redonne que ce un.
  r = Atlas.solder(l.livre, j("2027-01-04"), 1, t);
  assert.deepEqual([r.elan, r.livre["2027-01-04"]], [0, 9]);
  r = Atlas.solder(r.livre, j("2027-01-04", "2027-01-05"), 0, t);
  assert.equal(r.elan, 1, "aucun Élan gagné en effaçant puis en refaisant");
  r = Atlas.solder(r.livre, { ...j("2027-01-04"), ...c({ "2027-01-11": ["2027-01-12"] }) }, 0, "2027-01-12");
  assert.equal(r.elan, 6, "la semaine suivante repart sans dette");
  assert.deepEqual(Atlas.solder({ "2026-01-05": 10 }, {}, 10, t).mouvements, [], "une vieille semaine n'est plus relue");
  // Des mois plus tard, la ligne d'accueil est sortie des 120 jours relus alors que des séances d'avant l'ouverture y sont encore : elle reste réglée.
  const jourA = (n) => new Date(Date.UTC(2027, 0, 4 + n)).toISOString().slice(0, 10), avant = [20, 12, 2, 1].map((n) => ({ jour: jourA(-n), minutes: 40 }));
  let livre = {}, elan = 0;
  for (let n = 0; n <= 200; n++) {
    const aujourdhui = jourA(n), s = Atlas.solder(livre, Atlas.cibles(Atlas.semaines(avant, { ouvert: "2027-01-04", aujourdhui }), "2027-01-04"), elan, aujourdhui);
    ({ livre, elan } = s);
    assert.equal(elan, 14, `jour ${n}`);
  }
});

test("le robot finit la région avec les huit profils, sans blocage, quel que soit le choix", () => {
  for (const p of PROFILS) for (const choix of [0, 1, 2]) {
    const r = region(AUBE, p, { ...STYLES.COMPLET, choix, savoirs: [["reperage", "ouvrage"], ["parole"], ["traversee"]][choix] });
    assert.ok(r.porte && r.fin, `${p.nom}, choix ${choix}`);
    assert.equal(r.depense, 131, `${p.nom} dépense tout le prix de la région`);
    const f = r.etat.regions.aube.faits;
    assert.equal(Object.keys(f).filter((k) => k.startsWith("vu.")).length, 22);
    assert.equal(Object.keys(f).filter((k) => k.startsWith("balise.")).length, 9);
    assert.ok(Atlas.quetes(AUBE, r.etat).every((q) => q.faite) && Atlas.quetes(AUBE, r.etat).length === AUBE.quetes.length);
    assert.equal(Atlas.chapitreEnCours(AUBE, r.etat), null);
    assert.equal(Object.values(r.etat.savoirs).reduce((x, y) => x + y), 3);
  }
});

test("une année simulée : la même que dans l'étude, à la semaine près", () => {
  const an = Object.fromEntries(PROFILS.map((p) => [p.nom.split(",")[0], annee(AUBE, p)]));
  const attendu = { Débutant: [104, 10, 6, "14,29,46"], Yoga: [156, 12, 5, "11,24,38"], Musculation: [208, 13, 5, "11,22,35,50"], Cyclisme: [260, 14, 5, "10,21,33,46"], "Ultra-trail": [364, 14, 5, "10,21,33,46"], "3 séances": [132, 10.2, 5, "11,32,46"] };
  for (const [nom, [jours, semaine, porte, finies]] of Object.entries(attendu)) assert.deepEqual([an[nom].jours, an[nom].parSemaine, an[nom].porte, an[nom].finies.join()], [jours, semaine, porte, finies], nom);
  assert.ok(an.Irrégulier.finies.length >= 2 && an.Irrégulier.porte <= 9);
  assert.deepEqual(an.Cyclisme.finies, an["Ultra-trail"].finies, "bouger sept jours n'avance pas plus que cinq");
});

test("cent parties au hasard : le solde ne passe jamais sous zéro et l'état se reconstruit depuis ses actions", () => {
  for (let g = 1; g <= 100; g++) {
    const de = hasard(g * 7919), choisir = (l) => l[Math.floor(de() * l.length)];
    let s = neuf(), donne = 0, paye = 0;
    const actions = [];
    for (let i = 0; i < 120; i++) {
      if (de() < 0.25) { s = { ...s, elan: s.elan + 6 }; donne += 6; actions.push(6); }
      const x = Atlas.gestes(AUBE, s), possibles = [
        ...Atlas.sorties(AUBE, s).map((o) => ({ v: "voyager", chemin: o.id })), { v: "allumer" }, ...x.ouvrages.map((o) => ({ v: "construire", ouvrage: o.id, ...(o.choix ? { choix: choisir(o.choix) } : {}) })),
        ...x.scenes.map((id) => ({ v: "parler", scene: id, choix: choisir(Object.keys(AUBE.scenes[id].reponses)) })), { v: "equiper", savoir: choisir(Atlas.SAVOIRS) },
        ...(x.epreuve ? [{ v: "tenter", gestes: gagner(AUBE.epreuves[x.epreuve.id], s.outil) }] : []),
      ];
      const action = choisir(possibles);
      try { const r = Atlas.agir(AUBE, s, action); s = r.etat; paye += r.cout; actions.push(action); } catch (e) { assert.match(e.code, /^ATLAS_/, String(e)); }
      assert.ok(s.elan >= 0);
    }
    assert.equal(s.elan, donne - paye);
    assert.deepEqual(actions.reduce((e, x) => (typeof x === "number" ? { ...e, elan: e.elan + x } : Atlas.agir(AUBE, e, x).etat), neuf()), s);
  }
});
