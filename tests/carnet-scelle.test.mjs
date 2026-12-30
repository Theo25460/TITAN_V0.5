// Mission F21, « Le Carnet scellé » : le cœur partagé (js/core/carnet-scelle.js). Ce que le fichier contient, ce qu'il n'emporte jamais, ce que
// le sceau reconnaît, et un fichier d'inconnu. Les clés sont jetables : une paire par essai.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash, sign as signer, verify as verifierNode, generateKeyPairSync } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { Carnet as C, nacl, cles, UID, MARQUE, compte, seance, noms, cleJetable, carnetScelle } from "./carnet-fixture.mjs";

const require = createRequire(import.meta.url), Accords = require("../js/core/accords.js");
const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const relire = (f) => C.lire(C.ecrire(f));
const etat = async (f, ligne, outils = {}) => (await C.verifier(f, { cles: ligne ? [].concat(ligne) : [], ...outils })).etat;
const code = (texte) => { try { C.lire(texte); return "lu"; } catch (e) { return e.code; } };

test("le fichier se lit sans TITAN : noms des sports, des mesures, dates, corrections et aventure", () => {
  const c = C.composer(compte(), { noms: noms(), le: Date.UTC(2026, 11, 1) });
  assert.equal(c.personne.nom, "Alix");
  assert.deepEqual(c.seances.map((s) => [s.debut, c.sports[s.sport].nom, s.valeur, s.unite, s.minutes]), [
    ["2025-01-02T07:00:00Z", "Course à pied", 10.2, "km", 52], ["2025-01-03T07:00:00Z", c.sports.muscu_gym.nom, 4250, "kg", 60], ["2025-01-04T07:00:00Z", "Course à pied", 10.2, "km", 52]]);
  assert.equal(c.sports.running.mesures.avg_hr.unite, "bpm");
  assert.match(c.sports.running.mesures.cadence.nom, /Cadence/);
  assert.equal(c.seances[1].details.exercises[0].setRows[0].weight, 100, "les séries sont là");
  assert.deepEqual(c.seances[0].corrections, [{ le: "2025-01-03T10:00:00Z", avant: { valeur: 9, note: "Sortie" } }], "la valeur d'avant, et elle seule");
  assert.deepEqual(c.aventure.chapitres, [{ le: "2025-02-01T10:00:00Z", monde: "La vallée de l’Aube", chapitre: 1, nom: "Le premier signal" }]);
  assert.deepEqual(c.aventure.atlas.chronique, [{ le: "2025-03-02T10:00:00Z", texte: "Balise allumée : Le hameau" }]);
  assert.match(c.lire, /sans compte et sans réseau/);
});

test("aucune donnée d'une autre personne, aucun lieu, aucune donnée de gestion", () => {
  const texte = C.ecrire(C.fichier(C.composer(compte(), { noms: noms() })));
  for (const mot of ["AUTRUI", "PRIVE", "48.85", "2.2945", UID, "gpxPath", "friend", "credits", "serverReward", "is_suspicious", "admin"]) assert.ok(!texte.includes(mot), mot);
  // Une donnée nouvelle de l'export n'entre pas toute seule.
  const brut = compte();
  brut.nouvelleTable = [{ secret: "AUTRUI" }]; brut.profile.nouveau = "AUTRUI"; brut.trainingLogs[0].nouveau = "AUTRUI"; brut.trainingLogs[0].details.nouveau = "AUTRUI"; brut.trainingLogs[0].details.extras.objet = { nom: "AUTRUI" };
  brut.atlas.events.push({ at: "2025-03-04T10:00:00Z", region: "aube", note: { t: "inconnu", nom: "AUTRUI" } });
  assert.ok(!C.ecrire(C.fichier(C.composer(brut, { noms: noms() }))).includes("AUTRUI"));
});

test("les données de santé : les mêmes que les accords, retirées à la demande, jamais dans une correction", () => {
  assert.deepEqual([...C.SANTE], [...Accords.CHAMPS_SANTE]);
  const avec = C.composer(compte(), { noms: noms() }), sans = C.composer(compte(), { noms: noms(), sante: false });
  assert.equal(avec.seances[0].details.extras.avg_hr, 148);
  assert.equal(sans.seances[0].details.extras.avg_hr, undefined);
  assert.equal(sans.seances[0].details.extras.cadence, 172);
  assert.deepEqual([sans.sante, sans.sansSante], ["sans", 2], "le fichier dit ce qu'il ne contient pas");
  assert.ok(!JSON.stringify(avec).includes("171"), "une ancienne fréquence cardiaque corrigée ne revient pas");
});

test("la forme canonique et l'empreinte : celles de Node, quel que soit l'ordre ou la mise en page", async () => {
  assert.equal(C.canonique({ b: [1, "é", null], a: { d: true, c: 0.1 } }), '{"a":{"c":0.1,"d":true},"b":[1,"é",null]}');
  assert.equal(C.canonique({ x: undefined, y: 1 }), '{"y":1}');
  const contenu = C.composer(compte(), { noms: noms() });
  assert.equal(await C.empreinte(contenu), createHash("sha512").update(C.canonique(contenu)).digest("hex"));
  for (const s of ["", "abc", "é€😀\ud800x", "a".repeat(300)]) assert.deepEqual(Buffer.from(C.octets(s)), Buffer.from(s, "utf8"));
  const T = globalThis.TextEncoder;
  try { delete globalThis.TextEncoder; for (const s of ["é€😀\ud800x", "\udc00", "z"]) assert.deepEqual(Buffer.from(C.octets(s)), Buffer.from(s, "utf8"), "sans TextEncoder"); } finally { globalThis.TextEncoder = T; }
});

test("tweetnacl vérifie comme Node : vecteurs du RFC 8032, signatures croisées, signature retouchée", () => {
  const hex = (h) => new Uint8Array(Buffer.from(h, "hex"));
  for (const [pub, msg, sig] of [
    ["d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a", "", "e5564300c360ac729086e2cc806e828a84877f1eb8e5d974d873e065224901555fb8821590a33bacc61e39701cf9b46bd25bf5f0595bbe24655141438e7a100b"],
    ["3d4017c3e843895a92b70aa74d1b7ebc9c982ccf2ec4968cc0cd55f12af4660c", "72", "92a009a9f0d4cab8720e820b5f642540a2b27b5416503f8fb3762223ebdb69da085ac1e43e15996e458f3613d0f11d8c387b2eaeb4302aeeb00d291612bb0c00"],
    ["fc51cd8e6218a1a38da47ed00230f0580816ed13ba3303ac5deb911548908025", "af82", "6291d657deec24024827e69c3abe01a30ce548a284743a445e3680d7db5ac3ac18ff9b538d16f290ae67f760984dc6594a7c15e9716ed28dc027beceea1ec40a"],
  ]) {
    assert.ok(nacl.sign.detached.verify(hex(msg), hex(sig), hex(pub)));
    const faux = hex(sig); faux[5] ^= 1;
    assert.ok(!nacl.sign.detached.verify(hex(msg), faux, hex(pub)));
  }
  for (let i = 0; i < 20; i++) {
    const { publicKey, privateKey } = generateKeyPairSync("ed25519"), m = Buffer.from(`message ${i} é`), s = signer(null, m, privateKey);
    assert.ok(verifierNode(null, m, publicKey, s));
    assert.ok(nacl.sign.detached.verify(new Uint8Array(m), new Uint8Array(s), new Uint8Array(publicKey.export({ format: "der", type: "spki" }).subarray(-32))));
  }
  const source = lire("js/vendor/tweetnacl-1.0.3.js").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.doesNotMatch(source, /require\(|getRandomValues/, "aucune source de hasard, aucun module de Node : l'application le charge");
  assert.ok(existsSync(new URL("../licenses/tweetnacl-Unlicense.txt", import.meta.url)));
});

test("un carnet intact est reconnu, même réindenté ou réécrit dans un autre ordre", async () => {
  const { fichier, cle } = await carnetScelle();
  assert.equal(await etat(relire(fichier), cle.ligne), "scelle");
  assert.equal(await etat(JSON.parse(JSON.stringify(fichier, null, 7)), cle.ligne), "scelle");
  const retourne = (v) => (Array.isArray(v) ? v.map(retourne) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).reverse().map(([k, x]) => [k, retourne(x)])) : v);
  assert.equal(await etat(retourne(fichier), cle.ligne), "scelle");
  const v = await C.verifier(fichier, { cles: [cle.ligne], hacher: async (t) => createHash("sha512").update(t).digest("hex").toUpperCase() });
  assert.deepEqual([v.etat, v.le, v.cle, v.compte], ["scelle", "2026-12-01T00:00:00Z", cle.id, MARQUE], "le SHA-512 de l'appareil donne la même réponse");
});

test("un fichier modifié est reconnu : chaque retouche, une par une", async () => {
  const { fichier, cle } = await carnetScelle(), autre = await carnetScelle({ brut: compte({ seances: 2 }), cle });
  const retouches = {
    "une distance": (f) => { f.contenu.seances[0].valeur = 42.195; },
    "une date": (f) => { f.contenu.seances[0].debut = "2025-01-02T07:00:01Z"; },
    "une note": (f) => { f.contenu.seances[0].note += " "; },
    "une série": (f) => { f.contenu.seances[1].details.exercises[0].setRows[0].weight = 180; },
    "une séance de plus": (f) => { f.contenu.seances.push(f.contenu.seances[0]); },
    "une séance de moins": (f) => { f.contenu.seances.pop(); },
    "deux séances échangées": (f) => { f.contenu.seances.reverse(); },
    "une correction effacée": (f) => { delete f.contenu.seances[0].corrections; },
    "l'aventure": (f) => { f.contenu.aventure.chapitres[0].chapitre = 9; },
    "le nom": (f) => { f.contenu.personne.nom = "Quelqu’un"; },
    "un champ ajouté dans le contenu": (f) => { f.contenu.bonus = 1; },
    "un champ ajouté à côté": (f) => { f.commentaire = "certifié"; },
    "la date du sceau": (f) => { f.sceau.le = "2020-01-01T00:00:00Z"; },
    "la marque du compte": (f) => { f.sceau.compte = "ab".repeat(16); },
    "le sceau d'un autre carnet": (f) => { f.sceau = autre.fichier.sceau; },
    "la signature": (f) => { const t = f.sceau.signature; f.sceau.signature = `${t.slice(0, 9)}${t[9] === "A" ? "B" : "A"}${t.slice(10)}`; },
    "une signature vide": (f) => { f.sceau.signature = ""; },
    "un sceau incomplet": (f) => { f.sceau = {}; },
    "un autre algorithme": (f) => { f.sceau.algorithme = "none"; },
    "un champ ajouté dans le sceau": (f) => { f.sceau.mention = "certifié"; },
    // Deux écritures qui rendent la même signature : la fin du base64 (deux bits que rien ne lit), et S plus l'ordre de la courbe.
    "la dernière lettre de la signature": (f) => { const t = f.sceau.signature, a = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"; f.sceau.signature = t.slice(0, -1) + a[a.indexOf(t.at(-1)) + 1]; },
    "la signature écrite autrement": (f) => {
      const b = Buffer.from(f.sceau.signature, "base64url"), S = BigInt(`0x${Buffer.from(b.subarray(32)).reverse().toString("hex")}`) + 2n ** 252n + 27742317777372353535851937790883648493n;
      f.sceau.signature = Buffer.concat([b.subarray(0, 32), Buffer.from(S.toString(16).padStart(64, "0"), "hex").reverse()]).toString("base64url");
    },
  };
  for (const [quoi, faire] of Object.entries(retouches)) {
    const f = structuredClone(fichier);
    faire(f);
    assert.equal(await etat(C.lire(JSON.stringify(f)), cle.ligne), "modifie", quoi);
  }
  // Le contenu retouché dont on recalcule l'empreinte : la signature ne suit pas.
  const f = structuredClone(fichier);
  f.contenu.seances[0].valeur = 42.195; f.sceau.empreinte = await C.empreinte(f.contenu);
  assert.equal(await etat(f, cle.ligne), "modifie");
});

test("« clé inconnue » n'est pas « modifié » ; une clé remplacée reste bonne, une clé perdue ne garantit plus rien", async () => {
  const { fichier, cle } = await carnetScelle(), nouvelle = cleJetable();
  assert.equal(await etat(fichier, []), "cle_inconnue");
  assert.equal(await etat(fichier, nouvelle.ligne), "cle_inconnue", "signé avec une clé que cette version ne connaît pas");
  assert.equal(await etat(fichier, [nouvelle.ligne, { ...cle.ligne, jusque: "2026-12-31T00:00:00Z" }]), "scelle", "signé avant le changement de clé");
  assert.equal(await etat(fichier, { ...cle.ligne, jusque: "2026-11-01T00:00:00Z" }), "cle_retiree", "signé après la fin de cette clé");
  assert.equal(await etat(fichier, { ...cle.ligne, perdue: true }), "cle_retiree");
  const retouche = structuredClone(fichier); retouche.contenu.seances[0].valeur = 1;
  assert.equal(await etat(retouche, []), "modifie", "le contenu ne correspond plus au sceau, quelle que soit la clé");
  assert.equal(await etat(C.fichier(fichier.contenu), cle.ligne), "libre", "un carnet sans sceau le dit");
});

test("la liste des clés publiques du dépôt est bien formée, et aucune clé secrète n'y est", () => {
  for (const k of cles) {
    assert.deepEqual(Object.keys(k).filter((x) => !["id", "publique", "jusque", "perdue"].includes(x)), []);
    const brute = Buffer.from(k.publique, "base64url");
    assert.equal(brute.length, 32);
    assert.equal(k.id, createHash("sha256").update(brute).digest("hex").slice(0, 16));
    if (k.jusque) assert.equal(C.instant(k.jusque), k.jusque);
  }
  assert.equal(new Set(cles.map((k) => k.id)).size, cles.length);
  assert.ok(cles.filter((k) => !k.jusque && !k.perdue).length <= 1, "une seule clé sert à la fois");
});

test("un fichier abîmé, trop gros, trop profond ou étranger a son message ; rien n'est exécuté", async () => {
  const { fichier } = await carnetScelle(), texte = C.ecrire(fichier);
  assert.equal(code(texte), "lu");
  assert.equal(code(`\uFEFF${texte}`), "lu");
  assert.equal(code(texte.slice(0, texte.length / 2)), "ABIME", "un téléchargement coupé");
  assert.equal(code("{}"), "AUTRE_FICHIER");
  assert.equal(code(""), "AUTRE_FICHIER");
  assert.equal(code("Date;Sport\n"), "AUTRE_FICHIER");
  assert.equal(code('{"trainingLogs":[]}'), "AUTRE_FICHIER");
  assert.equal(code(JSON.stringify({ ...fichier, version: 2 })), "VERSION");
  assert.equal(code(JSON.stringify({ ...fichier, version: "1" })), "ABIME");
  assert.equal(code(JSON.stringify({ ...fichier, contenu: null })), "ABIME");
  assert.equal(code(JSON.stringify({ ...fichier, contenu: { seances: { length: 3 } } })), "ABIME");
  for (const s of [null, "x", { sport: 3, debut: "2025-01-01T00:00:00Z" }, { sport: "running", debut: "hier" }, { sport: "running", debut: "2025-01-01T00:00:00Z", details: [] }]) assert.equal(code(JSON.stringify({ ...fichier, contenu: { seances: [s] } })), "ABIME");
  assert.equal(code(`{"titan":"carnet","version":1,"sceau":null,"contenu":{"x":${"[".repeat(5000)}${"]".repeat(5000)}}}`), "TROP_PROFOND");
  assert.equal(code('{"titan":"carnet","version":1,"sceau":null,"contenu":{"x":1e999}}'), "ABIME");
  assert.equal(code(JSON.stringify({ titan: "carnet", version: 1, sceau: null, contenu: { seances: Array.from({ length: C.LIMITES.seances + 1 }, () => ({ sport: "running", debut: "2025-01-01T00:00:00Z" })) } })), "TROP_DE_SEANCES");
  assert.equal(code(" ".repeat(C.LIMITES.octets + 1)), "TROP_GROS");
  // Une date est un texte. Et une clé écrite deux fois montre à qui ouvre le fichier autre chose que ce qui est vérifié.
  assert.equal(code(JSON.stringify({ ...fichier, contenu: { seances: [{ sport: "running", debut: 1700000000000 }] } })), "ABIME");
  assert.equal(code(texte.replace('  "contenu": {', '  "contenu": {"seances": []},\n  "contenu": {')), "ABIME", "un faux contenu devant le vrai");
  assert.equal(code(texte.replace('"valeur":10.2', '"valeur":99,"valeur":10.2')), "ABIME");
  assert.equal(code(texte.replace('"valeur":10.2', '"vale\\u0075r":99,"valeur":10.2')), "ABIME", "écrite avec un échappement");
  const pieges = structuredClone(fichier); pieges.contenu.seances[0].note = 'il a dit "titan": oui \\" : \\\\" fin\\'; pieges.contenu['cle "a" :'] = "x"; pieges.contenu.vide = {};
  assert.equal(code(C.ecrire(pieges)), "lu", "des guillemets et des barres dans un texte ne comptent pas");
  code('{"titan":"carnet","version":1,"sceau":null,"contenu":{"__proto__":{"pollue":true},"seances":[]}}');
  assert.equal({}.pollue, undefined);
});

test("reconnaître un carnet au début du fichier, sans le confondre avec l'ancien export", async () => {
  const { fichier } = await carnetScelle();
  assert.ok(C.estCarnet(C.ecrire(fichier)) && C.estCarnet(JSON.stringify(fichier)));
  // Rangé par ordre alphabétique par un autre outil, le contenu passe devant : c'est encore un carnet, et il est intact.
  const trie = JSON.stringify(JSON.parse(C.canonique(fichier)), null, 2);
  assert.ok(trie.indexOf('"titan"') > 400 && C.estCarnet(trie) && C.lire(trie));
  for (const t of ["", "{}", "[]", '{"trainingLogs":[{"titan":"carnet"}]}', '{"trainingLogs":[],"x":{"titan":"carnet"}}', null]) assert.ok(!C.estCarnet(t), String(t));
});

test("ce qu'un carnet peut rendre : les trente derniers jours seulement s'il est intact et du même compte", async () => {
  const { fichier, cle } = await carnetScelle(), v = await C.verifier(fichier, { cles: [cle.ligne] });
  assert.deepEqual(C.reprise(v, MARQUE), { refus: null, recentes: true, ailleurs: false, sansMarque: false });
  // Un autre compte, un serveur qui ne donne pas de marque, une réponse abîmée : jamais « le même compte ».
  for (const m of ["ab".repeat(16), "", null, undefined, 0, UID, C.SANS_MARQUE]) assert.deepEqual(C.reprise(v, m), { refus: null, recentes: false, ailleurs: true, sansMarque: false }, String(m));
  assert.deepEqual(C.reprise({ etat: "modifie" }, MARQUE), { refus: "modifie", recentes: false, ailleurs: false, sansMarque: false });
  for (const e of ["libre", "cle_inconnue", "cle_retiree"]) assert.deepEqual(C.reprise({ etat: e, compte: MARQUE }, MARQUE), { refus: null, recentes: false, ailleurs: false, sansMarque: false }, e);
});

test("la marque du compte ne se calcule pas : le numéro d'une personne connue ne dit pas si un carnet est le sien", async () => {
  const { fichier } = await carnetScelle(), texte = C.ecrire(fichier);
  assert.equal(fichier.sceau.compte, MARQUE, "le numéro donné par le serveur, tel quel");
  assert.ok(!texte.includes(UID) && !texte.includes(UID.replace(/-/g, "")), "aucun numéro de compte dans le fichier");
  for (const algo of ["md5", "sha1", "sha256", "sha512"]) for (const x of [UID, UID.toUpperCase(), UID.replace(/-/g, ""), `TITAN carnet compte\n${UID}`])
    assert.ok(!createHash(algo).update(x).digest("hex").includes(fichier.sceau.compte), `${algo} de ${x}`);
  // Signé par un serveur sans la migration : un vrai sceau, mais le carnet d'aucun compte.
  const nu = await carnetScelle({ marque: null }), v = await C.verifier(nu.fichier, { cles: [nu.cle.ligne] });
  assert.deepEqual([v.etat, v.compte], ["scelle", C.SANS_MARQUE]);
  assert.deepEqual(C.reprise(v, C.SANS_MARQUE), { refus: null, recentes: false, ailleurs: false, sansMarque: true }, "zéro n'est la marque de personne : ni la mienne, ni celle d'un autre");
});

test("5 000 séances : composées, scellées, écrites, relues et vérifiées en quelques secondes", async () => {
  const debut = Date.now(), { fichier, cle } = await carnetScelle({ brut: compte({ seances: 5000 }) }), texte = C.ecrire(fichier);
  assert.equal(C.seancesDe(C.lire(texte)).length, 5000);
  assert.equal(await etat(C.lire(texte), cle.ligne), "scelle");
  assert.ok(texte.length < 5 * 1024 * 1024, `${texte.length} octets`);
  assert.ok(Date.now() - debut < 15000, `${Date.now() - debut} ms`);
});

test("une séance refusée par le serveur, encore sur l'appareil, n'entre pas dans un carnet ; une séance en attente, si", () => {
  const contenu = C.composer({ trainingLogs: [{ ...seance(1), syncStatus: "error" }, { ...seance(2), syncStatus: "pending" }, { ...seance(3), syncStatus: "confirmed" }] }, { source: "appareil" });
  assert.deepEqual(contenu.seances.map((s) => s.ref.slice(0, 8)), ["a0000002", "a0000003"]);
});

test("sans séance, sans aventure ou avec des lignes illisibles, le carnet reste un carnet", async () => {
  for (const brut of [{}, null, { trainingLogs: [] }, { trainingLogs: [null, { sport: "running", date: "?" }] }]) {
    const { fichier, cle } = await carnetScelle({ brut });
    assert.equal(await etat(relire(fichier), cle.ligne), "scelle");
    assert.equal(fichier.contenu.vide, true);
  }
  const c = C.composer({ trainingLogs: [seance(1, { archived_at: "2025-02-01T00:00:00Z" }), seance(2, { status: "rejected" }), seance(3, { details: null, client_event_id: null })] }, { noms: noms(), source: "appareil" });
  assert.deepEqual([c.source, c.seances[0].archivee, c.seances[1].ecartee, c.seances[2].ref], ["appareil", "2025-02-01T00:00:00Z", true, "00000003-0000-4000-8000-000000000001"]);
});
