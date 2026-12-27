// L4 : la nouvelle d'un ami et le point de la cloche viennent d'une seule lecture, gardée cinq minutes pour ce compte.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const source = readFileSync(new URL("../js/app/cercle.js", import.meta.url), "utf8");

const VUE = { me: { id: "u1", friend_code: "TN-1" }, requests_in: [{ id: "r" }], challenges: [{ my_status: "invited", status: "active" }, { my_status: "invited", status: "ended" }, { my_status: "joined", status: "active" }],
  moments: [{ id: "m1", mine: false, cheered: false, title: "62 km à vélo", detail: "Col du Granier", created_at: "2026-12-23T10:00:00Z", secret: "x", author: { id: "u9", name: "Lucas", avatar: "ranger", friend_code: "TN-9" } }] };
function boot({ reponses = {}, session = new Map(), compte = "u1", duo = false } = {}) {
  const appels = [], ecouteurs = {};
  const rpc = (nom, args) => ({ setHeader: async () => { appels.push([nom, args]); const r = reponses[nom]; return typeof r === "function" ? r() : r ?? { data: nom === "titan_social_overview" ? VUE : { cheered: true, cheers: 1 } }; } });
  const window = { titanFlags: { enabled: (nom) => duo && nom === "screens.buddy" }, state: { user: { id: compte } }, titanAccountTransition: { epoch: 1, active: false }, addEventListener: (n, f) => { ecouteurs[n] = f; }, setTimeout, titanClient: { auth: { getSession: async () => ({ data: { session: { access_token: "j", user: { id: compte } } } }) }, rpc } };
  const contexte = vm.createContext({ window, document: {}, navigator: { onLine: true }, sessionStorage: { getItem: (k) => session.get(k) ?? null, setItem: (k, v) => session.set(k, v), removeItem: (k) => session.delete(k) }, Date, Promise, JSON });
  vm.runInContext(source, contexte);
  return { cercle: window.TitanCercle, window, appels, session, ecouteurs, contexte };
}

test("une seule lecture sert la page et les suivantes, et ne garde que ce qui se montre", async () => {
  const { cercle, appels, session } = boot();
  const [a, b] = await Promise.all([cercle.lire(), cercle.lire()]);
  assert.equal(appels.length, 1);
  assert.equal(a.attend, 2, "une demande et un défi en cours");
  assert.equal(b.moments[0].author.name, "Lucas");
  assert.doesNotMatch([...session.values()].join(""), /secret|TN-/, "ni code ami, ni champ inconnu");
  assert.equal((await boot({ session }).cercle.lire()).moments.length, 1);
  assert.equal(appels.length, 1);
});

test("une invitation à un duo compte dans ce qui attend ; la mienne, une panne ou un drapeau fermé, non", async () => {
  const invite = { data: { status: "pending", role: "invitee", id: "d1", partner: { name: "Lucas" } } };
  const recu = boot({ duo: true, reponses: { titan_buddy_v1: invite } });
  assert.equal((await recu.cercle.lire()).attend, 3);
  assert.doesNotMatch([...recu.session.values()].join(""), /d1/, "seul le nombre reste dans l'onglet");
  assert.equal((await boot({ duo: true, reponses: { titan_buddy_v1: { data: { ...invite.data, role: "inviter" } } } }).cercle.lire()).attend, 2);
  assert.equal((await boot({ duo: true, reponses: { titan_buddy_v1: { error: { message: "x" } } } }).cercle.lire()).attend, 2);
  assert.equal((await boot({ duo: true, reponses: { titan_buddy_v1: () => Promise.reject(new Error("réseau")) } }).cercle.lire()).moments.length, 1);
  const ferme = boot({ reponses: { titan_buddy_v1: invite } });
  assert.equal((await ferme.cercle.lire()).attend, 2);
  assert.equal(ferme.appels.length, 1);
});

test("le drapeau du duo arrive après la lecture : le duo se lit seul, une fois, et s'ajoute à ce qui attend", async () => {
  const invite = { data: { status: "pending", role: "invitee", id: "d1" } }, noms = (b) => b.appels.map(([nom]) => nom);
  const b = boot({ reponses: { titan_buddy_v1: invite } });
  let ouvert = false; b.window.titanFlags.enabled = (nom) => ouvert && nom === "screens.buddy";
  assert.equal((await b.cercle.lire()).attend, 2);
  await b.cercle.lire(); assert.deepEqual(noms(b), ["titan_social_overview"], "drapeau fermé : la mémoire suffit");
  ouvert = true;
  assert.deepEqual((await Promise.all([b.cercle.lire(), b.cercle.lire()])).map((v) => v.attend), [3, 3]);
  assert.equal((await b.cercle.lire()).attend, 3, "compté une fois, pas à chaque lecture"); assert.equal((await b.cercle.lire()).moments.length, 1);
  assert.deepEqual(noms(b), ["titan_social_overview", "titan_buddy_v1"]);
  // Un duo qui ne répond pas ne se redemande pas, et ne retire rien.
  const muet = boot({ reponses: { titan_buddy_v1: { error: { message: "x" } } } }); ouvert = false; muet.window.titanFlags.enabled = b.window.titanFlags.enabled;
  await muet.cercle.lire(); ouvert = true;
  assert.equal((await muet.cercle.lire()).attend, 2); assert.equal((await muet.cercle.lire()).attend, 2); assert.equal(muet.appels.length, 2);
  // La mémoire laissée par la version d'avant a déjà compté le duo : elle se rend telle quelle.
  const avant = boot({ duo: true, reponses: { titan_buddy_v1: invite }, session: new Map([["titan_cercle_v1", JSON.stringify({ compte: "u1", le: Date.now(), vue: { moments: [], attend: 3 } })]]) });
  assert.equal((await avant.cercle.lire()).attend, 3); assert.equal(avant.appels.length, 0);
  // La session a expiré entre-temps : la nouvelle d'un ami, déjà gardée, reste.
  const perdu = boot(); ouvert = false; perdu.window.titanFlags.enabled = b.window.titanFlags.enabled;
  await perdu.cercle.lire(); ouvert = true; perdu.window.titanClient.auth.getSession = async () => ({ data: { session: null } });
  assert.equal((await perdu.cercle.lire()).moments.length, 1); assert.equal(perdu.appels.length, 1);
});

test("le drapeau du duo arrive pendant la lecture : le duo est demandé avant de répondre", async () => {
  let ouvert = false;
  const b = boot({ reponses: { titan_buddy_v1: { data: { status: "pending", role: "invitee" } }, titan_social_overview: () => { ouvert = true; return { data: VUE }; } } });
  b.window.titanFlags.enabled = (nom) => ouvert && nom === "screens.buddy";
  assert.equal((await b.cercle.lire()).attend, 3); assert.equal(b.appels.length, 2);
});

test("rien n'est lu pour un visiteur, hors ligne, ou pendant un changement de compte ; un autre compte ne voit pas la mémoire", async () => {
  const visiteur = boot({ compte: "guest_1" });
  assert.equal(await visiteur.cercle.lire(), null);
  assert.equal(visiteur.appels.length, 0);
  const horsLigne = boot(); horsLigne.contexte.navigator.onLine = false;
  assert.equal(await horsLigne.cercle.lire(), null);
  const change = boot(); change.window.titanAccountTransition.active = true;
  assert.equal(await change.cercle.lire(), null);
  const premier = boot(); await premier.cercle.lire();
  const autre = boot({ session: premier.session, compte: "u2", reponses: { titan_social_overview: { data: { me: { id: "u2" } } } } });
  assert.equal((await autre.cercle.lire()).moments.length, 0);
  premier.ecouteurs["titan:account-changing"]();
  assert.equal(premier.session.size, 0);
});

test("une réponse arrivée après un changement de compte, d'un autre compte ou en erreur ne se montre pas", async () => {
  let repondre;
  const lent = boot({ reponses: { titan_social_overview: () => new Promise((ok) => { repondre = ok; }) } });
  const attendu = lent.cercle.lire();
  await new Promise((r) => setTimeout(r, 5));
  lent.window.titanAccountTransition.epoch = 2;
  repondre({ data: VUE });
  assert.equal(await attendu, null);
  assert.equal(lent.session.size, 0);
  assert.equal(await boot({ reponses: { titan_social_overview: { data: { ...VUE, me: { id: "u2" } } } } }).cercle.lire(), null);
  const refuse = boot({ reponses: { titan_social_overview: { error: { message: "x" } } } });
  assert.equal(await refuse.cercle.lire(), null);
  await refuse.cercle.lire();
  assert.equal(refuse.appels.length, 2, "une lecture manquée se retente à la visite suivante");
});

test("une lecture plus vieille que cinq minutes se refait", async () => {
  const session = new Map([["titan_cercle_v1", JSON.stringify({ compte: "u1", le: Date.now() - 6 * 60000, vue: { moments: [], attend: 0 } })]]);
  const { cercle, appels } = boot({ session });
  assert.equal((await cercle.lire()).attend, 2);
  assert.equal(appels.length, 1);
});

test("« Bravo » s'écrit une fois et la mémoire le sait ; un refus reste un refus", async () => {
  const { cercle, appels } = boot();
  await cercle.lire();
  assert.equal(await cercle.feliciter("m1"), true);
  assert.equal(JSON.stringify(appels[1]), JSON.stringify(["titan_moment_cheer", { p_id: "m1" }]));
  assert.equal((await cercle.lire()).moments[0].cheered, true);
  assert.equal(appels.length, 2);
  assert.equal(await boot({ reponses: { titan_moment_cheer: { error: { message: "x" } } } }).cercle.feliciter("m1"), false);
});

test("un bravo déjà donné ailleurs n'est pas retiré : le serveur bascule, l'Accueil le rend aussitôt", async () => {
  let donne = true;
  const { cercle, appels } = boot({ reponses: { titan_moment_cheer: () => { donne = !donne; return { data: { cheered: donne, count: donne ? 1 : 0 } }; } } });
  await cercle.lire();
  assert.equal(await cercle.feliciter("m1"), true, "ce n'est pas un envoi raté");
  assert.equal(donne, true, "le bravo est toujours là");
  assert.equal(appels.filter(([n]) => n === "titan_moment_cheer").length, 2);
  assert.equal((await cercle.lire()).moments[0].cheered, true);
});

test("ce que la Cordée attend s'ajoute au duo ; fermée, en panne ou inconnue du serveur, elle ne compte pas ; son drapeau peut arriver tard", async () => {
  const attend = { data: { invites: [{ crew: "c" }], outings: [{ id: "o" }], proposals: [], defis: [{ id: "d" }] } }, noms = (b) => b.appels.map(([nom]) => nom);
  const avec = (b, ouvert) => { b.window.titanFlags.enabled = (nom) => ouvert() && nom === "screens.cordee_commune"; return b; };
  const b = avec(boot({ reponses: { titan_waiting_v1: attend } }), () => true);
  assert.equal((await b.cercle.lire()).attend, 5);
  assert.deepEqual(noms(b), ["titan_social_overview", "titan_waiting_v1"]);
  assert.equal((await b.cercle.lire()).attend, 5); assert.equal(b.appels.length, 2);
  for (const muet of [{ error: { code: "PGRST202", message: "x" } }, () => Promise.reject(new Error("réseau")), { data: "?" }]) assert.equal((await avec(boot({ reponses: { titan_waiting_v1: muet } }), () => true).cercle.lire()).attend, 2);
  assert.equal((await avec(boot({ reponses: { titan_waiting_v1: { data: { ...attend.data, shapes: [{ id: "s" }] } } } }), () => true).cercle.lire()).attend, 6, "la même séance (F18) compte aussi");
  let ouvert = false;
  const tard = avec(boot({ reponses: { titan_waiting_v1: attend } }), () => ouvert);
  assert.equal((await tard.cercle.lire()).attend, 2); ouvert = true;
  assert.equal((await tard.cercle.lire()).attend, 5); assert.equal((await tard.cercle.lire()).attend, 5, "compté une fois");
  assert.deepEqual(noms(tard), ["titan_social_overview", "titan_waiting_v1"]);
});
