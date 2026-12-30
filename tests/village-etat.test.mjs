// Le village du site et son compte : le geste s'affiche tout de suite, part dans l'ordre avec son jour, attend hors ligne, et un refus se rattrape seul.
// Le compte simulé joue les vraies règles : tests/village-parite.test.mjs prouve que le SQL fait le même calcul.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const FICHIERS = ["js/core/atlas-moteur.js", "js/core/village-moteur.js", "js/core/village-vie.js", "js/core/village-phrases.js", "js/core/village-souvenirs.js", "js/core/village-arbre.js", "js/core/village-lettres.js", "js/core/village-courrier.js", "js/core/annonces.js", "js/app/annonces.js", "js/core/village-partie.js", "js/app/village-etat.js"].map((f) => new vm.Script(readFileSync(new URL(`../${f}`, import.meta.url), "utf8"), { filename: f }));
const pur = (x) => JSON.parse(JSON.stringify(x)); // les objets viennent d'un autre contexte
const COMPTE = "11111111-1111-4111-8111-111111111111", VISITEUR = "guest_1700000000000", LUNDI = "2027-01-04";
const jourN = (n) => new Date(Date.parse(`${LUNDI}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const seance = (n, minutes = 30, ajoutee = n) => ({ id: `s${n}`, date: `${jourN(n)}T10:00:00.000Z`, created_at: `${jourN(ajoutee)}T10:00:00.000Z`, minutes });
/** Comme jsonb : les clés reviennent triées par longueur, puis par ordre alphabétique. */
const jsonb = (x) => (Array.isArray(x) ? x.map(jsonb) : x && typeof x === "object" ? Object.fromEntries(Object.keys(x).sort((a, b) => a.length - b.length || (a < b ? -1 : 1)).map((k) => [k, jsonb(x[k])])) : x);

/** Le compte : un seul, vu par autant d'appareils qu'on veut. */
const compteNeuf = (o = {}) => ({ jour: 0, seances: [], pieces: 200, etat: null, vu: {}, recus: new Map(), refus: {}, ...o });
/** Une page, avec son appareil. */
function page({ id = COMPTE, disque = new Map(), history = [], drapeau = true, srv = compteNeuf(), attente = [] } = {}) {
  const evenements = new EventTarget(), appels = [], vus = [], horloge = { n: srv.jour }, etat = { plein: false };
  const w = {
    console, JSON, Math, Uint32Array, setTimeout: (f, n) => setTimeout(f, n).unref(), clearTimeout, CustomEvent, Event,
    Date: class extends Date { constructor(...a) { super(...(a.length ? a : [`${jourN(horloge.n)}T12:00:00Z`])); } static now() { return Date.parse(`${jourN(horloge.n)}T12:00:00Z`); } },
    crypto: { randomUUID: () => crypto.randomUUID(), getRandomValues: (t) => crypto.getRandomValues(t) },
    addEventListener: evenements.addEventListener.bind(evenements), dispatchEvent: (e) => { if (e.type === "titan:village-updated") vus.push(pur(e.detail)); return evenements.dispatchEvent(e); },
    localStorage: { getItem: (k) => disque.get(k) ?? null, setItem: (k, v) => { if (etat.plein) throw new Error("QuotaExceededError"); disque.set(k, String(v)); } },
    state: { user: { id, credits: 200 }, history }, saveState() {}, TitanQueue: { list: () => attente }, titanAccountTransition: { epoch: 1, active: false }, navigator: { onLine: true }, titanAnnonces: () => w.TitanAnnoncesPage.rafraichir(), titanFlags: { enabled: (k, d) => (k === "screens.village" ? drapeau : d) },
    TitanFormat: { dateKey: (d) => new Date(d).toISOString().slice(0, 10) }, TitanTraining: { counted: (l) => !l.archived_at, dayOf: (l) => l.date.slice(0, 10) }, TitanProgress: { minutesOf: (l) => ({ minutes: l.minutes }) }, TitanSports: { label: (s) => s }, TitanData: { logs: () => w.state.history },
  };
  w.window = w; w.globalThis = w;
  const ctx = vm.createContext(w);
  for (const f of FICHIERS) f.runInContext(ctx);
  const V = w.TitanVillageMoteur, journal = () => srv.seances.map((l) => ({ jour: l.date.slice(0, 10), minutes: l.minutes, cree: l.created_at.slice(0, 10) }));
  const reponse = (told) => ({ data: jsonb(pur({ version: 1, today: jourN(srv.jour), state: { ...srv.etat, pieces: srv.pieces }, seen: srv.vu, ...(told && { told }) })), error: null });
  const tourner = (jour, neuf = {}) => {
    const aujourdhui = jourN(srv.jour), le = !jour || jour > aujourdhui ? aujourdhui : jour;
    srv.etat ||= pur(V.nouvelle({ ouvert: neuf.p_opened || aujourdhui, graine: neuf.p_seed ?? 99, pieces: srv.pieces }));
    srv.etat = pur(V.avancer(V.ranger({ ...srv.etat, pieces: srv.pieces }), journal(), le).etat); srv.pieces = srv.etat.pieces;
  };
  const non = (message, code = "22023") => ({ data: null, error: { code, message } });
  w.titanClient = {
    auth: { getSession: async () => ({ data: { session: { access_token: "jeton", user: { id: w.state.user.id } } } }) },
    rpc: (nom, brut) => ({ setHeader: async (h, v) => {
      const p = pur(brut);
      assert.equal(v, "Bearer jeton");
      if (etat.panne) throw new TypeError("Failed to fetch");
      appels.push(nom === "titan_village_v1" ? "lire" : nom === "titan_village_seen_v1" ? "vu" : nom === "titan_village_memory_v1" ? "arbre" : nom === "titan_village_journal_v1" ? `journal ${p.p_after}` : `${p.p_action.v} ${p.p_day}`);
      if (srv.absente) return non("Could not find the function", "PGRST202");
      if (nom === "titan_village_memory_v1") {
        if (srv.refus.arbre && p.p_add) return non(srv.refus.arbre);
        const plus = srv.plus === true, m = (srv.memoire ||= { lettres: [], longs: [], pages: [], bilans: [] }), poser = (s, la) => { for (const x of p.p_add?.[s] || []) if (!m[s].some((y) => (y.id || y) === (x.id || x) || (s === "lettres" && y.jour === x.jour))) m[s].push(la(x)); };
        if (plus) for (const s of ["lettres", "pages", "bilans"]) poser(s, (x) => x);
        poser("longs", (x) => x);
        for (const x of p.p_add?.lettres || []) { const la = m.lettres.find((y) => y.id === x.id); if (la && x.choix) la.choix ||= x.choix; }
        srv.masques = [...new Set([...(srv.masques || []).filter((x) => !p.p_add?.remettre?.includes(x)), ...(p.p_add?.masquer || [])])];
        return { data: pur({ ...m, masques: srv.masques, plus }), error: null };
      }
      if (nom === "titan_village_journal_v1") { const l = srv.lignes || []; return { data: { after: p.p_after, total: l.length, lines: l.slice(p.p_after, p.p_after + p.p_limit) }, error: null }; }
      if (nom === "titan_village_v1") { if (srv.etat) tourner(null); else tourner(p.p_opened, p); return reponse(); }
      if (nom === "titan_village_seen_v1") {
        if (srv.refus.vu) return non(srv.refus.vu);
        srv.vu = { vues: { ...srv.vu.vues, ...p.p_seen.vues }, changes: { ...srv.vu.changes, ...p.p_seen.changes }, dites: p.p_seen.dites.length ? p.p_seen.dites : srv.vu.dites || [], inedit: p.p_seen.inedit || srv.vu.inedit };
        return { data: srv.vu, error: null };
      }
      assert.match(p.p_action_id, /^[0-9a-f-]{36}$/); assert.match(p.p_day, /^2027-/);
      if (srv.refus[p.p_action.v]) return non(srv.refus[p.p_action.v]);
      if (!srv.recus.has(p.p_action_id)) {
        tourner(p.p_day);
        try { srv.etat = pur(V.agir({ ...srv.etat, pieces: srv.pieces }, p.p_action).etat); srv.pieces = srv.etat.pieces; } catch (e) { return non(`VILLAGE_${e.code}`); }
        srv.recus.set(p.p_action_id, true);
      }
      if (etat.reponsePerdue) { etat.reponsePerdue = false; throw new TypeError("Failed to fetch"); }
      return reponse();
    } }),
  };
  return { w, E: w.TitanVillageEtat, V, srv, etat, appels, vus, disque, horloge, bouger: (n, l = seance(n)) => { srv.seances.push(l); w.state.history.push(l); }, envoyer: (nom) => evenements.dispatchEvent(new Event(nom)), partie: () => JSON.parse(disque.get(`titan_village_v1:${w.state.user.id}`) || "null") };
}
const calme = async (n = 12) => { for (let i = 0; i < n; i++) await new Promise((ok) => setTimeout(ok, 1)); };
const refuse = (faire) => { try { faire(); return "ok"; } catch (e) { return e.code || e.message; } };

test("drapeau fermé, ou serveur qui ne connaît pas le village : l'Aventure garde son écran", async () => {
  assert.equal(page({ drapeau: false }).E.ouvert(), false);
  const f = page({ srv: compteNeuf({ absente: true }) });
  assert.equal(f.E.ouvert(), true);
  await f.E.relire();
  assert.deepEqual([f.E.ouvert(), f.E.vue(), f.E.statut()], [false, null, "ferme"]);
});

test("sans compte : le village naît, se bâtit sans réseau, et le solde montré ailleurs le suit", async () => {
  const f = page({ id: VISITEUR, history: [seance(0)] });
  await f.E.relire();
  const v = f.E.vue();
  assert.deepEqual([v.etat.ouvert, v.etat.pieces, f.V.etapesEnMain(v.etat)], [LUNDI, 200, 2]);
  f.E.agir({ v: "batir", id: "tour" });
  assert.equal(f.E.vue().etat.progres.etapes, 2);
  assert.ok(f.E.vue().etat.pieces < 200); assert.equal(f.w.state.user.credits, f.E.vue().etat.pieces);
  assert.equal(refuse(() => f.E.agir({ v: "batir", id: "remparts" })), "BOUGER");
  assert.deepEqual(f.appels, []);
  // Le lendemain, la visite compte même sans geste.
  f.horloge.n = 1;
  await f.E.relire(); await f.E.relire();
  assert.deepEqual(f.partie().actes.map((x) => [x.action.v, x.le]), [["batir", LUNDI], ["visite", jourN(1)]]);
});

test("sans compte et sans place sur l'appareil : l'écran le sait", async () => {
  const f = page({ id: VISITEUR });
  f.etat.plein = true;
  await f.E.relire();
  assert.deepEqual([f.E.statut(), f.E.vue()], ["appareil", null]);
});

test("avec un compte : le geste s'affiche avant la réponse, part avec son jour, et une réponse perdue ne le compte pas deux fois", async () => {
  const f = page();
  f.bouger(0);
  await f.E.relire();
  assert.equal(f.E.statut(), "pret");
  f.etat.reponsePerdue = true;
  f.E.agir({ v: "batir", id: "tour" });
  assert.deepEqual([f.E.vue().etat.progres.etapes, f.E.vue().attend, f.srv.etat.progres.etapes], [2, 1, 0]);
  await calme();
  assert.deepEqual([f.srv.etat.progres.etapes, f.E.statut(), f.E.vue().attend], [2, "attend", 1]);
  await f.E.relire();
  assert.deepEqual([f.srv.etat.progres.etapes, f.E.vue().etat.progres.etapes, f.E.vue().attend, f.E.vue().etat.pieces], [2, 2, 0, f.srv.pieces]);
  assert.deepEqual(f.appels.filter((x) => x.startsWith("batir")), [`batir ${LUNDI}`, `batir ${LUNDI}`]);
  assert.equal(f.w.state.user.credits, f.srv.pieces, "une seule monnaie");
});

test("cinq jours hors ligne valent cinq jours en ligne : mêmes étapes, mêmes habitants, mêmes jours d'arrivée", async () => {
  const jouer = async (horsLigne) => {
    const f = page({ srv: compteNeuf({ pieces: 2000 }) });
    for (let n = 0; n < 12; n++) {
      f.srv.jour = f.horloge.n = n;
      f.etat.panne = horsLigne && n >= 5 && n < 10;
      if (n % 2 === 0) f.bouger(n, seance(n));
      await f.E.relire();
      for (const id of f.V.choix(f.E.vue().etat)) if (refuse(() => f.E.agir({ v: "batir", id })) === "ok") break;
      await calme();
      if (f.etat.panne) assert.equal(f.E.statut(), "attend");
    }
    await f.E.relire();
    assert.deepEqual(pur(f.E.vue().etat), pur(f.V.ranger({ ...f.srv.etat, pieces: f.srv.pieces })), "l'appareil et le compte disent la même chose");
    assert.equal(f.vus.some((x) => x.refuses), false);
    return pur({ ...f.srv.etat, graine: 0, attaque: null, progres: { ...f.srv.etat.progres, dit: null, attaques: null } });
  };
  const la = await jouer(true);
  assert.ok(Object.keys(la.progres.habitants).length >= 2 && la.progres.etapes >= 4);
  assert.deepEqual(la, await jouer(false));
});

test("deux appareils : l'étape déjà posée ailleurs est refusée une fois, dite une fois, et aucune pièce ne se perd", async () => {
  const srv = compteNeuf(), a = page({ srv }), b = page({ srv });
  const l = seance(0); srv.seances.push(l); a.w.state.history.push(l); b.w.state.history.push(l);
  await a.E.relire(); await b.E.relire();
  b.etat.panne = true;
  b.E.agir({ v: "batir", id: "remparts" });
  await calme();
  a.E.agir({ v: "batir", id: "tour" });
  await calme();
  const pieces = srv.pieces;
  b.etat.panne = false;
  await b.E.relire();
  assert.deepEqual(b.vus.filter((x) => x.refuses).map((x) => x.refuses), [[{ action: { v: "batir", id: "remparts" }, code: "BOUGER" }]]);
  assert.equal(srv.pieces, pieces);
  assert.deepEqual([b.E.vue().etat.pieces, b.E.vue().attend, b.E.vue().etat.progres.poses, b.w.state.user.credits], [pieces, 0, a.E.vue().etat.progres.poses, pieces]);
});

test("les séances d'abord : un geste attend que la séance dont il dépend soit arrivée", async () => {
  const attente = [], f = page({ attente });
  await f.E.relire();
  const l = seance(0); f.w.state.history.push(l); attente.push({ ownerId: COMPTE, status: "pending" });
  let partie = 0;
  f.w.flushPendingTrainingLogs = async () => { partie++; if (partie > 1) { attente.length = 0; f.srv.seances.push(l); } };
  f.E.agir({ v: "batir", id: "tour" });
  await calme();
  assert.deepEqual([f.E.statut(), f.E.vue().attend, f.appels], ["attend", 1, ["lire"]]);
  f.envoyer("titan:history-updated");
  await calme();
  assert.deepEqual([f.srv.etat.progres.etapes, f.E.vue().attend], [2, 0]);
  // Une séance refusée pour de bon ne retient pas le village.
  attente.push({ ownerId: COMPTE, status: "error" });
  await f.E.relire();
  assert.equal(f.E.statut(), "pret");
});

test("joué sans compte, puis un compte : le village suit la personne ; un compte qui a déjà le sien le garde", async () => {
  const g = page({ id: VISITEUR });
  for (let n = 0; n < 4; n++) { g.horloge.n = n; g.w.state.history.push(seance(n)); await g.E.relire(); refuse(() => g.E.agir({ v: "batir", id: n % 2 ? "remparts" : "tour" })); }
  const avant = pur(g.E.vue().etat), suivi = (srv) => {
    const disque = new Map(g.disque); disque.set("titan_guest_device_id_v1", VISITEUR); disque.set("titan_guest_imported_v1", JSON.stringify({ account: COMPTE, ids: [] }));
    return page({ srv, disque, history: g.w.state.history });
  };
  const neuf = suivi(compteNeuf({ jour: 3, seances: g.w.state.history }));
  await neuf.E.relire();
  assert.deepEqual(pur(neuf.E.vue().etat), avant);
  assert.deepEqual(pur(neuf.V.ranger({ ...neuf.srv.etat, pieces: neuf.srv.pieces })), avant);
  assert.equal(neuf.vus.some((x) => x.refuses), false);
  const srv = compteNeuf({ jour: 3 }), ailleurs = page({ srv });
  await ailleurs.E.relire();
  const la = suivi(srv);
  await la.E.relire();
  assert.deepEqual([la.E.vue().etat.graine, la.E.vue().etat.progres.etapes, la.appels], [99, 0, ["lire"]]);
});

test("ce qui a été vu se partage entre les appareils ; un refus de cette liste ne bloque pas les gestes", async () => {
  const srv = compteNeuf(), a = page({ srv }), b = page({ srv });
  await a.E.relire(); await b.E.relire();
  a.E.aVu({ surprises: [{ id: "mouettes" }], dite: "joren/pluie/abc" });
  await a.E.relire(); await b.E.relire();
  assert.equal(b.E.vue().vu.memoire.vues.mouettes, LUNDI); assert.deepEqual(pur(b.E.vue().vu.dites), ["joren/pluie/abc"]);
  assert.equal(b.E.vue().vu.memoire.prises, undefined, "les tirages du jour restent à l'appareil qui les a faits");
  srv.refus.vu = "VILLAGE_INCONNU";
  a.bouger(0); a.E.aVu({ dite: "joren/pluie/def" });
  a.E.agir({ v: "batir", id: "tour" });
  await calme();
  assert.deepEqual([a.E.statut(), srv.etat.progres.etapes, a.partie().vuAttend], ["pret", 2, false]);
});

test("un appareil qui n'a qu'une partie du journal ne retire rien de ce que le compte a compté", async () => {
  const f = page();
  for (let n = 0; n < 4; n++) { f.srv.jour = f.horloge.n = n; f.srv.seances.push(seance(n)); await f.E.relire(); }
  assert.equal(f.V.etapesEnMain(f.E.vue().etat), 8, "aucune séance n'est sur l'appareil");
  f.srv.jour = f.horloge.n = 4; f.etat.panne = true; f.w.state.history.push(seance(4));
  await f.E.relire();
  assert.equal(f.V.etapesEnMain(f.E.vue().etat), 10, "la séance d'aujourd'hui s'ajoute, sans réseau");
});

test("ce qui a changé se raconte une fois : une arrivée, même si elle a eu lieu hors de l'écran", async () => {
  const f = page();
  await f.E.relire();
  const premiers = pur(f.E.vue().nouvelles.arrivees);
  f.E.raconte();
  assert.deepEqual(pur(f.E.vue().nouvelles.arrivees), []);
  let vus = premiers;
  for (let n = 0; n < 8; n++) { f.srv.jour = f.horloge.n = n; f.bouger(n); f.envoyer("titan:history-updated"); await calme(); }
  vus = [...vus, ...pur(f.E.vue().nouvelles.arrivees)];
  assert.ok(vus.length >= 3); assert.equal(new Set(vus).size, vus.length);
  assert.deepEqual(vus.sort(), Object.keys(pur(f.E.vue().etat.progres.habitants)).sort());
});

test("un changement de compte pendant un envoi : rien ne s'écrit chez l'autre", async () => {
  const f = page();
  await f.E.relire();
  const p = f.E.relire();
  f.w.titanAccountTransition.epoch = 2; f.w.state.user.id = "22222222-2222-4222-8222-222222222222"; f.envoyer("titan:account-changing");
  await p; await calme();
  assert.deepEqual([...f.disque.keys()], [`titan_village_v1:${COMPTE}`]);
  assert.equal(f.E.vue(), null);
});
test("ce que deux appareils ont vu : le jour le plus ancien d'un changement reste", () => {
  const P = page().w.TitanVillagePartie, vu = (changes) => ({ ...P.VU(), changes }), ici = vu({ fumee: "2027-01-09", porte: "2027-01-04" }), la = vu({ fumee: "2027-01-06", porte: "2027-01-08" });
  assert.deepEqual(pur(P.joindre(ici, la).changes), { fumee: "2027-01-06", porte: "2027-01-04" });
  assert.deepEqual(pur(P.joindre(la, ici).changes), { fumee: "2027-01-06", porte: "2027-01-04" });
});

test("l'arbre : lire ce qui est caché et le journal, puis seulement la suite ; hors ligne, ce que l'on a déjà lu suffit", async () => {
  const f = page({ srv: compteNeuf({ masques: ["village ouverture"], lignes: Array.from({ length: 250 }, () => ({ day: LUNDI, told: [] })) }) });
  f.bouger(0);
  await f.E.relire();
  f.appels.length = 0;
  await f.E.lireMemoire();
  assert.deepEqual(f.appels, ["arbre", "journal 0", "journal 200"]);
  assert.deepEqual(pur(f.E.entreeArbre().masques), ["village ouverture"]);
  f.srv.lignes.push({ day: LUNDI, told: [] });
  await f.E.lireMemoire();
  assert.equal(f.appels.at(-1), "journal 250");
  f.etat.panne = true;
  await f.E.lireMemoire();
  // Une page neuve, hors ligne : le journal n'est nulle part, l'arbre ne s'ouvre pas à moitié.
  const g = page({ srv: f.srv, disque: f.disque });
  g.etat.panne = true;
  await assert.rejects(g.E.lireMemoire());
});

test("l'arbre : caché hors ligne, le choix attend, part au retour du réseau, et vaut sur un autre appareil", async () => {
  const f = page();
  f.bouger(0);
  await f.E.relire(); await f.E.lireMemoire();
  f.etat.panne = true;
  f.E.cacher(["village ouverture"], true);
  await calme();
  assert.deepEqual(pur(f.E.entreeArbre().masques), ["village ouverture"]);
  assert.deepEqual(f.srv.masques, []);
  f.etat.panne = false;
  await f.E.relire();
  assert.deepEqual(f.srv.masques, ["village ouverture"]);
  const g = page({ srv: f.srv });
  await g.E.relire(); await g.E.lireMemoire();
  assert.deepEqual(pur(g.E.entreeArbre().masques), ["village ouverture"]);
  g.E.cacher(["village ouverture"], false);
  await calme();
  assert.deepEqual(f.srv.masques, []);
});

test("l'arbre : un refus du compte ne bloque pas la suite des gestes", async () => {
  const f = page({ srv: compteNeuf({ refus: { arbre: "VILLAGE_MEMORY_INVALID" } }) });
  f.bouger(0);
  await f.E.relire();
  f.E.cacher(["seance s0"], true);
  await calme();
  f.E.agir({ v: "batir", id: "tour" });
  await calme();
  assert.equal(f.E.vue().attend, 0);
  assert.deepEqual(f.partie().arbre.masques, ["seance s0"]);
});

test("l'arbre : caché sans compte, puis le compte est créé : cela le reste", async () => {
  const disque = new Map(), f = page({ id: VISITEUR, disque, history: [{ ...seance(0), sport: "running" }] });
  await f.E.relire(); await f.E.lireMemoire();
  assert.deepEqual(pur(f.E.entreeArbre().souvenirs.map((x) => x.id)), ["seance s0"], "sans compte, seulement le sport");
  f.E.cacher(["seance s0"], true);
  assert.deepEqual(pur(f.E.entreeArbre().masques), ["seance s0"]);
  disque.set("titan_guest_device_id_v1", VISITEUR); disque.set("titan_guest_imported_v1", JSON.stringify({ account: COMPTE, ids: [] }));
  const g = page({ disque, history: [{ ...seance(0), sport: "running" }], srv: compteNeuf({ seances: [{ ...seance(0), sport: "running" }] }) });
  await g.E.relire();
  assert.deepEqual(g.srv.masques, ["seance s0"]);
});

/* ---------- Le courrier et l'album ---------- */
/** Un village de quarante jours, avec son journal et une séance tous les deux jours. */
async function vieux(o = {}) {
  const srv = compteNeuf({ plus: true, annonces: [], ...o }), disque = new Map(), f = { ...page({ srv, disque }), disque };
  let lues = 0;
  const avant = f.w.titanClient;
  f.w.titanClient = { ...avant, from: (t) => { assert.equal(t, "announcements"); lues++; const q = { select: () => q, eq: () => q, order: () => q, limit: async () => (f.etat.panne ? { data: null, error: {} } : { data: pur(srv.annonces), error: null }) }; return q; } };
  f.w.TitanData = { logs: () => f.w.state.history.map((l) => ({ ...l, sport: "running", unit: "km", val: 6, details: { duration: l.minutes, distance_km: 6 } })) };
  f.w.titanHistoryCoverageOf = () => ({ complete: true });
  await f.E.relire();
  const lignes = [], etats = [];
  for (let n = 0; n <= 40; n++) {
    srv.jour = f.horloge.n = n;
    if (n % 2 === 0) f.bouger(n, seance(n, 40));
    const r = f.V.avancer(f.V.ranger({ ...srv.etat, pieces: srv.pieces }), srv.seances.map((l) => ({ jour: l.date.slice(0, 10), minutes: l.minutes, cree: l.created_at.slice(0, 10) })), jourN(n));
    srv.etat = pur(r.etat); srv.pieces = r.etat.pieces;
    if (r.evenements.length) lignes.push({ day: jourN(n), told: pur(r.evenements) });
    etats.push(n);
  }
  srv.lignes = lignes;
  f.w.dispatchEvent(new Event("titan:history-updated"));
  await calme(); await f.E.relire();
  return { ...f, lues: () => lues };
}
const textes = async () => {};

test("le courrier du jour arrive une fois, avec TITAN+, et suit le compte", async () => {
  const f = await vieux();
  await f.E.relever(textes); await calme();
  const c = pur(f.E.courrier());
  assert.ok(c.some((x) => x.genre === "mot") && c.some((x) => x.genre === "bilan" && x.mois === "2027-01"), JSON.stringify(c.map((x) => x.id)));
  const neufs = c.filter((x) => x.neuf).length;
  assert.ok(neufs > 0 && neufs < c.length, "un appareil neuf n'annonce pas les vieux mots : ils sont dans la boîte");
  assert.equal(f.E.courriersNeufs(), neufs);
  assert.deepEqual(f.srv.memoire.bilans, ["2027-01"]);
  const n = f.appels.length;
  await f.E.relever(textes); await calme();
  assert.equal(f.appels.length, n, "la même journée : aucune lecture de plus");
  f.E.courrierVu("bilan/2027-01"); f.E.courrierVu("bilan/2027-01");
  assert.equal(f.E.courriersNeufs(), neufs - 1);
  f.E.courrierVu(c.findLast((x) => !x.neuf).id);
  assert.equal(f.E.courriersNeufs(), neufs - 1, "un vieux mot ouvert ne compte pas deux fois");
  // La page rechargée le même jour relit le village une fois : les fiches en ont besoin.
  const neuve = page({ srv: f.srv, disque: f.disque }); neuve.w.TitanData = f.w.TitanData; neuve.w.titanHistoryCoverageOf = f.w.titanHistoryCoverageOf; neuve.w.state.history = f.w.state.history;
  await neuve.E.relire(); await neuve.E.relever(textes);
  assert.equal(neuve.E.dossier().complet, true);
  const g = await (async () => { const y = page({ srv: f.srv }); y.w.TitanData = f.w.TitanData; y.w.titanHistoryCoverageOf = f.w.titanHistoryCoverageOf; y.w.state.history = f.w.state.history; await y.E.relire(); await y.E.relever(textes); return y; })();
  assert.deepEqual(pur(g.E.courrier()).map((x) => x.id), c.map((x) => x.id), "un autre appareil lit le même courrier");
});
test("sans TITAN+ : le mot de chaque habitant, et rien d'autre ; TITAN+ fini, ce qui est reçu reste", async () => {
  const f = await vieux({ plus: false });
  await f.E.relever(textes); await calme();
  assert.deepEqual([...new Set(f.E.courrier().map((x) => x.genre))], ["mot"]);
  f.srv.memoire.bilans.push("2027-01");
  await f.E.relever(textes, { tout: true }); // la journée est déjà relevée : on relit le compte seulement si la page l'a perdu
  f.w.dispatchEvent(new Event("titan:account-changing")); await f.E.relire(); await f.E.relever(textes, { tout: true });
  assert.ok(f.E.courrier().some((x) => x.genre === "bilan"));
});
test("carnet incomplet, ou journal du village illisible : une lettre reçue attend, elle ne disparaît pas", async () => {
  const f = await vieux();
  await f.E.relever(textes); await calme();
  f.w.titanHistoryCoverageOf = () => ({ complete: false });
  assert.equal(f.E.courrier().some((x) => x.genre === "bilan"), false);
  f.w.titanHistoryCoverageOf = () => ({ complete: true });
  f.w.dispatchEvent(new Event("titan:account-changing")); // la page n'a plus le journal, l'appareil garde ce qui est reçu
  f.etat.panne = true;
  await assert.rejects(f.E.relever(textes, { tout: true }));
  assert.equal(f.E.courrier().some((x) => x.genre === "bilan"), false);
  assert.deepEqual(f.partie().memoire.bilans, ["2027-01"]);
  f.etat.panne = false;
  await f.E.relever(textes, { tout: true });
  assert.ok(f.E.courrier().some((x) => x.genre === "bilan"));
});
test("les annonces : relues une fois par heure au plus, gardées pendant une panne, comptées quand elles sont neuves", async () => {
  const f = await vieux({ plus: false, annonces: [{ id: "a", title: "Bonjour", message: "Le village est ouvert.", type: "info", placement: "mailbox", starts_at: `${jourN(38)}T08:00:00Z`, is_active: true }] });
  await f.E.relever(textes); await calme();
  const mots = f.E.courrier().filter((x) => x.genre === "mot" && x.neuf).length;
  assert.equal(f.E.courriersNeufs(), mots + 1);
  await f.E.relever(textes); await f.E.relever(textes);
  assert.equal(f.lues(), 1);
  f.E.courrierVu("annonce/a");
  assert.equal(f.E.courriersNeufs(), mots);
  f.horloge.n = 41; f.etat.panne = true;
  await f.E.relever(textes);
  assert.equal(f.w.TitanAnnoncesPage.toutes().length, 1);
  assert.ok(f.E.courrier().some((x) => x.id === "annonce/a"));
});
test("une réponse à une lettre, une page ouverte : gardées ici tout de suite, au compte ensuite, même après une panne", async () => {
  const f = await vieux();
  await f.E.relever(textes); await calme();
  const pages = f.E.album();
  assert.ok(pages.length >= 1 && pages.every((p) => p.ouverte));
  f.etat.panne = true;
  f.E.retenir({ pages: [pages[0].jour] }); await calme();
  assert.deepEqual(pur(f.partie().memoire.attend), { pages: [pages[0].jour] });
  f.etat.panne = false;
  await f.E.relire(); await calme();
  assert.deepEqual([f.srv.memoire.pages, pur(f.partie().memoire.attend)], [[pages[0].jour], {}]);
  assert.ok(f.E.entreeArbre().souvenirs.some((x) => x.page), "l'arbre mène aux pages qui s'ouvrent");
});
test("sans compte : le mot des habitants arrivés, sans rien demander au serveur", async () => {
  const f = page({ id: VISITEUR });
  f.bouger(0); f.w.TitanData = { logs: () => [] };
  f.w.titanClient = { from: () => { const q = { select: () => q, eq: () => q, order: () => q, limit: async () => ({ data: [], error: null }) }; return q; } };
  await f.E.relire(); await f.E.relever(textes);
  assert.ok(f.E.courrier().length >= 1 && f.E.courrier().every((x) => x.genre === "mot"));
  assert.deepEqual(pur(f.E.album()), []);
});

test("une seule monnaie : ce que lit le Profil suit chaque geste du village, et rien ne bouge sans compte", async () => {
  const p = page({ srv: compteNeuf({ pieces: 500 }) }), dits = [];
  p.w.TitanAdventure = { balance: (n) => dits.push(n) };
  p.bouger(0);
  await p.E.relire();
  p.E.agir({ v: "batir", id: "tour" });
  assert.equal(dits.at(-1), p.w.state.user.credits, "avant même la réponse");
  assert.ok(dits.at(-1) < 500);
  const sans = page({ id: "guest_essai" });
  sans.w.TitanAdventure = { balance: () => assert.fail("sans compte, l'Aventure n'a pas de solde") };
  await sans.E.relire();
});
