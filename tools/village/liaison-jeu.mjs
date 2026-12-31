/* Le lien entre TITAN et le jeu du village (tools/grand-jeu/village), repris tel quel de la branche du jeu. Emballé avec lui par tools/build-village-jeu.mjs.
   Le jeu garde ce qui se voit : le lieu, la caméra, les habitants, les chantiers, l'attaque, les sons. TITAN garde tout le reste : les pièces, les prix, les
   règles, qui est arrivé, ce qui est bâti, abîmé ou réparé. Ici, chaque décision que le jeu prenait seul pendant son essai devient une question posée à la
   page, et chaque état reçu devient une image. Ce que le jeu reçoit et renvoie est écrit dans tools/village/CONTRAT-JEU.md. */
import * as Textes from "../grand-jeu/village/jeu/textes.mjs";
import { options } from "../grand-jeu/village/jeu/moteur.mjs";
import { FICHES, plan } from "../grand-jeu/village/jeu/batiments.mjs";
import { etapesDe, phase } from "../grand-jeu/village/jeu/regles.mjs";
import { taille } from "../grand-jeu/village/jeu/arbre.mjs";
import { Habitants } from "../grand-jeu/village/jeu/gens.mjs";
import { Partie } from "../grand-jeu/village/jeu/partie.mjs";
import { Vague } from "../grand-jeu/village/jeu/vague.mjs";
import { PIEGES, PIEGES_MAX } from "../grand-jeu/village/jeu/vagues.mjs";
import { Pieges } from "../grand-jeu/village/jeu/pieges.mjs";
import { Interface } from "../grand-jeu/village/jeu/interface.mjs";
import { Paroles } from "../grand-jeu/village/jeu/parole.mjs";
import { Vue, DEPART } from "../grand-jeu/village/jeu/camera.mjs";
import { CLOTURE, LANGUES, PARTIE, PIEGE, SANS } from "./langues-jeu.mjs";

/** Le puits n'est pas dans les règles : il est là dès le premier jour. Tout le reste se dessine. */
const OFFERT = "puits", SITES = Object.keys(FICHES).filter((n) => n !== OFFERT), D = Textes.VAGUE, A = Textes.ABIME, G = Textes.PIEGE, T = Textes.T;
const { dire, entendre } = window.TitanPont, html = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export function brancher({ paquet, base, lots, reserve, lancer }) {
  const voile = document.getElementById("voile"), recu = voile.querySelector("[data-recu]"), images = {};
  let S = null, J = null, pret = false, debout = false, parti = false, fini = false, n = 0, mots = "", muet = false, racontees = false;
  const batiment = (id) => S.ecran.batiments.find((b) => b.id === id), arrives = () => S.ecran.gens.filter((g) => Textes.NOMS[g]), sansCloture = (L) => [...new Set(L)].filter((id) => FICHES[id]);
  const panne = () => { if (fini) return; fini = true; try { J?.quitter(); } catch { /* il s'arrêtait déjà */ } dire("panne"); };
  const geste = (action) => dire("geste", { n: ++n, action }), ouvrir = (quoi) => dire("ouvrir", { quoi });

  /* ---------- Les données ---------- */
  /** La base, puis des lots : { octets } dans l'ordre, puis { fin: true } ; un lot porte aussi son nom, ou { absent: true } s'il n'a pas pu être lu.
      octets : un tableau d'octets (site) ou du texte en base 64 (application). */
  const arrivees = {}, attendus = {}, ou = Object.fromEntries(Object.entries(lots).flatMap(([nom, [, ...F]]) => F.map((f) => [f, nom])));
  let demandes = null, lu = 0, aLire = 0;
  function donnees({ lot = "", octets, fin: dernier, absent }) {
    if (lot ? !attendus[lot] : pret) return;
    if (octets) {
      const b = typeof octets === "string" ? Uint8Array.from(atob(octets), (c) => c.charCodeAt(0)) : new Uint8Array(octets);
      (arrivees[lot] ||= []).push(b);
      lu += b.length;
      if (!J) recu.style.transform = `scaleX(${Math.min(1, lu / (base + aLire)).toFixed(3)})`;
    }
    if (typeof octets === "string") dire("recu"); // l'application attend ce mot pour envoyer la suite
    if (!dernier && !absent) return;
    if (!absent) deballer(arrivees[lot]);
    delete arrivees[lot];
    if (lot) { attendus[lot].ok(!absent); if (absent) delete attendus[lot]; return; }
    pret = true;
    void essayer();
  }
  function deballer(morceaux) {
    const tout = new Uint8Array(morceaux.reduce((t, m) => t + m.length, 0));
    morceaux.reduce((de, m) => { tout.set(m, de); return de + m.length; }, 0);
    const long = new DataView(tout.buffer).getUint32(0, true), sommaire = JSON.parse(new TextDecoder().decode(tout.subarray(4, 4 + long)));
    for (const [nom, [de, l]] of Object.entries(sommaire)) paquet.set(nom, tout.subarray(4 + long + de, 4 + long + de + l));
  }
  /** Demande des lots, une seule fois chacun, tous ceux d'un même instant ensemble. Rend une promesse : vrai si le lot est là. Refusé, il pourra être redemandé. */
  function besoin(nom) {
    if (!lots[nom]) return Promise.resolve(false);
    if (!attendus[nom]) {
      attendus[nom] = {};
      attendus[nom].la = new Promise((ok) => { attendus[nom].ok = ok; });
      aLire += lots[nom][0];
      if (!demandes) { demandes = []; queueMicrotask(() => { const L = demandes; demandes = null; dire("besoin", { lots: L }); }); }
      demandes.push(nom);
    }
    return attendus[nom].la;
  }
  reserve.chercher = (f) => ou[f] && besoin(ou[f]);
  /** Ce que ce village-là montre en s'ouvrant : demandé dès que l'état est connu, pendant que la base arrive. */
  function prevoir() {
    const age = arbreDuVillage();
    for (const g of arrives()) void besoin(`gens-${g}`);
    if (batiment("forge")?.niveau || S.ecran.attaque?.pieges.length) void besoin("pieges");
    if (age > 1) void besoin(`arbre-${age}`);
    for (const id of SITES) {
      const v = voulu(id);
      if (v.niveau) void besoin(`${id}-${v.niveau}`);
      if (v.etape) void besoin(`${id}-${v.niveau + 1}`);
      if (v.abime || v.bord) void besoin(`${id}-${v.niveau}-abime`);
    }
  }
  const arbreDuVillage = () => { const { etat, jour } = S; return taille(etat?.ouvert ? (Date.parse(jour) - Date.parse(etat.ouvert)) / 864e5 : 0); };
  /** L'image d'une fiche. Dans un lot pas encore là, une image vide la remplace jusqu'à son arrivée. */
  const VIDE = "data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=";
  window.TitanVignette = (nom) => {
    const f = `village/${nom}`, b = paquet.get(f), attente = `${VIDE}#${nom}`;
    if (b) return (images[f] ||= `data:image/webp;base64,${btoa(String.fromCharCode(...b))}`);
    if (ou[f]) void besoin(ou[f]).then((la) => { if (la) for (const i of document.querySelectorAll("img")) if (i.getAttribute("src") === attente) i.src = window.TitanVignette(nom); });
    return attente;
  };

  /** Les phrases du jeu, dans la langue de la personne, avant qu'il ne dessine ses boutons. */
  function traduire() {
    const l = LANGUES[S.langue];
    if (!l) return direPieges();
    for (const k of ["T", "VIE", "VAGUE", "PIEGE", "ABIME"]) Object.assign(Textes[k], l[k]);
    for (const [id, f] of Object.entries(l.FICHES)) Object.assign(FICHES[id], f);
    [voile.querySelector("b").textContent, voile.querySelector("span").textContent] = l.voile;
    direPieges();
  }
  /** Sous un piège, le jeu dit les monstres arrêtés. Contre le géant, les trois disaient la même chose : c'est TITAN qui sait ce que chacun épargne. */
  function direPieges() {
    const dit = G.arrete, p = PIEGE[S.langue] || PIEGE.fr;
    G.arrete = ({ effet: e }) => (!e ? dit({ arrete: 0 }) : e.cle === "plus" ? dit({ arrete: e.n }) : typeof p[e.cle] === "function" ? p[e.cle](e.n) : p[e.cle]);
    // Ce qu'il faut acheter : la phrase et le bouton de la page, les mêmes que dans la liste. Le jeu n'en calcule rien.
    G.conseil = () => html(S.textes.parade.dit); G.acheter = () => html(S.textes.parade.bouton); G.manque = () => html(S.textes.parade.manque);
  }
  const cloture = () => CLOTURE[S.langue] || CLOTURE.fr;
  /** Les règles comptent la clôture parmi les choses à réparer, le jeu ne compte que des bâtiments : elle se nomme à part. */
  const avecCloture = (phrase, elle) => (elle ? cloture().et(phrase) : phrase);

  /* ---------- Ce que TITAN décide à la place du jeu ---------- */
  const P = Partie.prototype, I = Interface.prototype, V = Vague.prototype, K = Vue.prototype;
  const avant = { charger: Habitants.prototype.charger, commencer: P.commencer, avance: P.avance, voir: P.voir, construire: P.construire, annoncer: I.annoncer, habitant: I.habitant, ouvrir: I.ouvrir, attaque: I.ouvrirAttaque, boutique: I.ouvrirPieges, poser: Pieges.prototype.poser, exposer: Pieges.prototype.exposer, aller: K.aller, prix: V.prix, lancer: V.lancer };
  const obtenir = (o, nom, get) => Object.defineProperty(o, nom, { get, configurable: true });

  Habitants.prototype.charger = function () { return avant.charger.call(this, arrives()); };
  K.aller = function (b, duree, fin) { return avant.aller.call(this, b, S.calme ? 0.01 : duree, fin); };
  Paroles.prototype.dire = () => mots;
  // Les pièges n'arrivent pas : le village continue sans les dessiner, et on les redemandera à la prochaine pose.
  for (const k of ["poser", "exposer"]) Pieges.prototype[k] = function (...x) { const r = avant[k].apply(this, x); r?.catch?.((e) => { console.warn(e); this.f.promis = null; }); return r; };

  /** L'étape qu'un chantier est en train de montrer, déjà payée : la suivante attend sa fin. */
  let pose = null;
  Object.assign(P, {
    commencer(mode) {
      this.dit = 1; // « Touche une autre ruine » : c'est la page qui dit quoi faire
      this.v.poser(DEPART.x, DEPART.z, DEPART.zoom);
      if (S.ecran.batiments.every((b) => !b.niveau && !b.commence)) return avant.commencer.call(this, mode);
      this.i.jouer();
    },
    ouvert() { this.etat = "libre"; this.i.jouer(); const { id } = S.ecran.geste; if (SITES.includes(id) && !this.l.sites[id].bati) this.i.montrerDoigt(id); if (J) suite(); },
    seance: presser,
    semaine() {}, essayer() {}, lundi() {}, semaineFinie() {}, toutRepare() {}, accueillir() {},
    voir(h) { this.sons.ouvrir(); dire("parler", { id: h.nom }); },
    ferme(id) {
      const b = id !== OFFERT && batiment(id);
      return b?.attend ? (b.attend.niveaux ? { reste: b.attend.niveaux } : b.attend) : null;
    },
    travail(id) {
      if (pose?.id === id) return pose.w;
      const b = id !== OFFERT && batiment(id), q = b && this.ferme(id);
      if (!b?.vers) return null;
      const empeche = q?.habitant ? T.attend(id) : q?.batiment ? T.apres(id, q.batiment) : q?.reste ? T.encore(q.reste) : b.non === "BOUGER" ? T.bouger : b.non && b.non !== "PIECES" ? html(S.textes.fiches[id].manque) : null;
      return { niveau: b.vers, k: b.etape, etapes: b.sur, phase: phase(id, b.vers, b.etape), prix: b.prix, empeche };
    },
    construire(id) { this.i.fermer(); geste({ v: "batir", id }); },
    reparer(id) { const { bord } = this.l.sites[id] || {}; this.i.fermer(); geste({ v: bord ? "finir" : "reparer", id }); },
    reparerTout() { this.i.fermer(); geste({ v: "reparer" }); },
    laisser() { this.i.fermer(); geste({ v: "laisser" }); },
    laisserTout() { this.laisser(); },
    /** L'attaque est montrée : son bilan, avec la réparation à portée, ou la bonne nouvelle. */
    apresVague() {
      const { e } = vague;
      Object.assign(vague, { e: null, a: null });
      this.i.regarder(false); this.i.annonce.hidden = true; this.recul = 0;
      suite();
      // « Tout le village » seulement si le bouton peut dire « Tout réparer » ; sinon le même compte partout.
      if (S.ecran.degats && e.choses.length) this.i.ouvrirBilan(...bilan(e.choses, D.bilan, vague.tout && (S.ecran.degats.tout?.n || 0) >= S.ecran.degats.choses.length));
      else { this.i.annoncer(...(e.n ? D.rien(e.n) : D.peur), 6000); this.recul = 5; }
    },
    avance(dt) { avant.avance.call(this, dt); if (attendue && !occupe()) suite(); },
  });
  obtenir(P, "plein", () => false);
  obtenir(P, "garde", () => S.ecran.degats?.tout?.garde || 0);
  obtenir(P, "abimes", () => S.ecran.degats?.choses.map((c) => c.id) || []);
  /** Ce qui est à réparer, dans l'ordre des règles : la tour, les remparts, puis du moins cher au plus cher (la page les donne déjà par prix). */
  const aReparer = () => { const rang = (c) => ["tour", "remparts"].indexOf(c.id) >>> 0; return [...(S.ecran.degats?.choses || [])].sort((a, b) => rang(a) - rang(b)); };
  /** Ce que « tout réparer » va prendre : le serveur a donné son prix, il reste à retrouver les noms. */
  function payables() {
    const L = [];
    let reste = S.ecran.degats?.tout?.prix || 0;
    for (const c of aReparer()) if (c.prix <= reste) { L.push(c.id); reste -= c.prix; }
    return L;
  }

  function presser() {
    const g = S.ecran.geste, quoi = { choisir: "batir", seance: "seance" }[g.genre];
    J.p.sons.ouvrir();
    J.i.cacherDoigt();
    if (quoi) ouvrir(quoi);
    else if (g.genre === "defendre") void defendre();
    else geste(g.genre === "batir" ? { v: "batir", id: g.id } : { v: g.genre });
  }

  /* ---------- Une attaque : la fiche, les pièges, puis ce que le serveur a décidé ---------- */
  const vague = { e: null, a: null, tout: false };
  /** Le grand bouton. « attente » : il dit qu'il travaille, et ne se touche plus. « echec » : les monstres ne sont pas venus ; rien n'est joué, et il propose de réessayer. */
  let bouton = "";
  function ecrireBouton(etat = bouton) {
    const { seance: b } = J.i, sans = SANS[S.langue] || SANS.fr;
    bouton = S.ecran.geste.genre === "defendre" ? etat : "";
    b.disabled = bouton === "attente";
    b.innerHTML = bouton === "attente" ? html(T.charge) : bouton ? `${html(sans.bouton)} <small>${html(sans.dit)}</small>` : `${html(S.textes.bouton)} <small>${html(S.textes.phrase)}</small>`;
  }
  /** Une vague est annoncée : ses monstres arrivent pendant que le village vit, et le bouton répond tout de suite le jour venu. */
  function prevoirVague() {
    if (!S.ecran.attaque) return;
    void besoin("attaque");
    for (const id of SITES) { const k = batiment(id).niveau; if (k) void besoin(`${id}-${k}-abime`); }
  }
  const prevision = (a) => ({ ombres: a.ombres, entrent: a.entrent, fuient: a.fuient, grande: a.grande, passent: a.passent, tout: a.tout, coups: [], choses: sansCloture(a.choses), cloture: a.choses.includes("cloture") });
  /** Elle attend que tout soit chargé. Faux : ses monstres n'ont pas pu être lus. */
  async function preparer(dire_ = true) {
    const { p } = J, v = p.vague, long = dire_ && setTimeout(() => p.i.annoncer(T.charge, "", 6e4), 350);
    p.prepare = 1;
    try { await v.charger(); await v.toits.charger(v.village.dessines); } catch (e) { console.warn(e); } finally { clearTimeout(long); p.prepare = 0; if (dire_) p.i.annonce.hidden = true; }
    if (v.etape === "reste") v.suivante();
    return Boolean(v.pret && !J.m.fini);
  }
  async function defendre() {
    const { p } = J;
    if (occupe() || p.vague.etape === "fiche") return;
    p.i.annonce.hidden = true;
    ecrireBouton("attente");
    const la = await preparer(false);
    if (J.m.fini) return;
    ecrireBouton(la ? "" : "echec"); // jamais { v: "regarder" } d'ici : la personne n'a vu ni les monstres, ni les pièges
    if (attendue) suite();
    if (la && S.ecran.attaque?.la && !occupe()) p.vague.commencer();
  }
  /** Vue ailleurs (la liste, un autre appareil), sans ses monstres : le résultat se montre sans elle.
      Les coups viennent du serveur, dans l'ordre. Ce que le jeu ne sait pas montrer abîmé est quand même compté au bilan. */
  async function attaquer(e) {
    const { p, i } = J, v = p.vague, a = vague.a;
    Object.assign(vague, { e, tout: Boolean(a?.tout) });
    if (v.etape !== "fiche") { if (occupe() || !(await preparer())) return p.apresVague(); vague.muette = true; v.commencer(); vague.muette = false; }
    const coups = e.coups.filter((c) => v.vil.dessines.includes(c.chose));
    v.prevu = { ...e, tout: vague.tout, coups, choses: coups.map((c) => c.chose) };
    garnir(v, e.pieges);
    i.cacherDoigt();
    avant.lancer.call(v);
  }
  /** Les pièges achetés, dans l'ordre du serveur. Ils se posent sur le chemin dès que personne n'y marche (vague.mjs, installer). */
  function garnir(v, pieges) {
    const L = pieges.filter((x) => G.noms[x]);
    if (L.join() === v.achats.join()) return;
    if (L.length > v.achats.length) J.p.sons.jouer("planche", { g: 0.7, vitesse: 0.8 });
    v.achats = L; v.aPoser = true;
  }
  const offre = (id) => S.ecran.attaque?.offres.find((o) => o.id === id);
  let boutique = false;
  Object.assign(V, {
    calculer(poses) {
      const { e, a } = vague;
      if (!e) return prevision(S.ecran.attaque);
      return { ...e, entrent: poses.length >= e.pieges.length ? e.entrent : a?.entrees[poses.length] ?? e.entrent };
    },
    annoncer() { const a = S.ecran.attaque; this.vil = this.village; if (a) { garnir(this, a.pieges); this.prevu = prevision(a); } },
    /** Ce qu'un piège de plus changerait. */
    sert: (id) => { const e = offre(id)?.effet; return { affaiblit: Boolean(e) && e.cle !== "peu", effet: e }; },
    peut: ([id]) => offre(id)?.non === null,
    /** La liste proposée, telle quelle, ou un piège choisi chez Thaïs. La fiche se redessine quand la réponse arrive. */
    acheter(L) { if (!this.jeu.i.fiche.querySelector(".pieges")) geste({ v: "parer", pieges: L }); else if (this.peut(L)) geste({ v: "poser", piege: L[0] }); return false; },
    lancer() { if (this.etape !== "fiche" || vague.a) return; vague.a = S.ecran.attaque; geste({ v: "regarder" }); },
    prix(id) { const { degats: d, finir } = S.ecran, x = d?.choses.find((c) => c.id === id) || finir.find((c) => c.id === id); return x ? x.prix : id === "cloture" ? 0 : avant.prix.call(this, id); },
  });
  obtenir(V, "conseil", () => S.ecran.attaque?.parade || null); // calculé par les règles (progression/vagues.mjs, secours)
  obtenir(V, "annoncee", () => boutique && Boolean(S.ecran.attaque)); // hors de la boutique, le jeu ouvrirait la fiche de lui-même
  const cloturer = (i) => { const { prevu: w } = i.partie.vague; if (!w?.cloture || w.choses.length) return; const p = i.fiche.querySelector(".dit p"); p.textContent = `${p.textContent.split(". ")[0]}. ${cloture().sera}`; };
  /** Trois fois la même image ne dit rien : une seule, assez grande pour se reconnaître, avec son nombre. */
  const regrouper = (i) => { for (const lot of i.fiche.querySelectorAll(".conseil .plusieurs")) { const L = [...lot.children]; for (const img of L) { const memes = L.filter((x) => x.src === img.src); if (memes[0] !== img) img.remove(); else if (memes.length > 1) img.insertAdjacentHTML("afterend", `<b class="fois">×\u00a0${memes.length}</b>`); } } };
  const tarifs = () => { for (const o of S.ecran.attaque?.offres || []) PIEGES[o.id].prix = o.prix; }; // un prix affiché vient toujours de TITAN
  Object.assign(I, {
    ouvrirAttaque() {
      if (vague.muette || !S.ecran.attaque) return;
      tarifs(); this.partie.vague.annoncer();
      avant.attaque.call(this);
      cloturer(this);
      regrouper(this);
    },
    ouvrirPieges(depuis) {
      tarifs(); boutique = true;
      try { avant.boutique.call(this, depuis); } finally { boutique = false; }
      const { attaque: a } = S.ecran;
      if (a && a.pieges.length < PIEGES_MAX) cloturer(this);
    },
    // Le début d'un chantier : la page le dit déjà, avec de quoi l'annuler.
    annoncer(titre, ...reste) { if (!muet) avant.annoncer.call(this, titre, ...reste); },
    finSemaine() {}, ouvrirEssai() {},
    ouvrir(id) {
      avant.ouvrir.call(this, id);
      const f = S.textes.fiches[id], w = this.partie.travail(id), dire_ = (classe, t) => { if (t) { const p = document.createElement("p"); p.className = classe; p.textContent = t; this.fiche.insertBefore(p, this.fiche.querySelector("button")); } };
      if (!f || !w || w.empeche) return;
      dire_("temps", f.temps); dire_("temps alerte", f.alerte);
    },
    ouvrirAbime(id, bord) {
      const { partie: p } = this, s = this.l.sites[id], [titre, dit] = (bord ? A.bord : A.abime)[id], d = S.ecran.degats;
      this.reparation({ n: id, titre, dit, prix: p.vague.prix(id), bouton: bord ? A.neuf : A.reparer, laisser: bord || s.laisse ? null : d.choses.length > 1 ? A.laisserTous(d.aide) : A.laisserDit,
        image: `<img src="${Textes.vignette(id, s.niveau, bord ? "bord" : "abime")}" alt="${bord ? FICHES[id].nom : A.image[id]}" width="132" height="132">`, payer: () => p.reparer(id), laisse: () => p.laisser() });
    },
    /** Un seul bouton, son prix dessus : tout, ce que les pièces permettent, ou la première chose à réparer quand rien ne passe. */
    ouvrirBilan(titre, dit) {
      const { partie: p } = this, d = S.ecran.degats, L = payables(), n_ = d.tout?.n || 0, un = n_ > 1 ? null : L[0] || aReparer()[0].id, tout = n_ > 0 && n_ >= d.choses.length;
      // Tout ne se paie pas : le bouton dit combien sur combien, comme le titre, et la phrase dit ce qui manque.
      const partie = PARTIE[S.langue] || PARTIE.fr, payes = sansCloture(L), tous = sansCloture(d.choses.map((c) => c.id)), manque = d.total - S.ecran.pieces;
      if (n_ && !tout && manque > 0) dit = `${n_ > 1 && L.includes("cloture") ? partie.haie : dit} ${partie.manque(manque)}`;
      this.reparation({ n: d.choses[0].id, titre, dit, prix: un ? p.vague.prix(un) : d.tout.prix, bouton: un ? (FICHES[un] ? D.reparer([un]) : cloture().reparer) : tout ? D.reparer(L, true) : payes.length > 1 && payes.length < tous.length ? partie.bouton(payes.length, tous.length) : D.reparer(payes, false), garde: d.choses.length > 1 ? p.garde : 0,
        laisser: d.laisse ? null : d.choses.length > 1 ? A.laisserTous(d.aide) : A.laisserDit, payer: () => { this.fermer(); geste(un ? { v: "reparer", id: un } : { v: "reparer" }); }, laisse: () => p.laisser() });
    },
    // sans la séance inventée de l'essai
    habitant(h) { avant.habitant.call(this, h); this.fiche.querySelector("small")?.remove(); },
  });
  const bilan = (L, phrases, ...reste) => { const vus = [...new Set(L)], seule = vus.length === 1 && vus[0] === "cloture"; return seule ? [cloture().abime, D.bilan([OFFERT])[1]] : phrases(sansCloture(vus), ...reste); };

  /* ---------- L'état reçu devient une image ---------- */
  let attendue = false;
  const occupe = () => J.p.occupe || J.p.etat !== "libre";
  const faits = (b) => (b.vers ? b.etape - 1 : 0);
  /** Rejoue l'état dès que rien ne bouge plus à l'écran. */
  function suite() { attendue = false; appliquer(); }
  /** Un bâtiment à son niveau, avec les étapes déjà posées du suivant, sans rien montrer de ce qui s'est passé. */
  async function placer(id, niveau, etapes) {
    const { p, l, ch, m, f } = J, s = l.sites[id], q = FICHES[id];
    if (s.abime || s.bord) remettre(id);
    p.reserves[id]?.ranger(); delete p.reserves[id];
    await l.etat(id, niveau, true);
    ch.batir(q.fichier, niveau);
    p.apres(id, true);
    if (!niveau) { f.fumer(id, []); f.brasier(id, undefined); }
    if (etapes) await entamer(id, niveau + 1, etapes);
    l.tous(); m.refaire();
  }
  async function entamer(id, cible, k) {
    const { p, l, ch } = J, s = l.sites[id], av = s.montre, base = plan(FICHES[id], "chantier", cible).base, part = k / etapesDe(id, cible);
    await l.forme(id, cible);
    l.montrer(id, cible); l.oublier(id, av);
    s.e[cible].userData.pose.value = cible === 1 ? base + (1 - base) * part : 0.1 + 0.9 * part;
    s.etape = k;
    ch.batir(FICHES[id].fichier, s.niveau, cible);
    p.preparer(id, true);
  }
  /** Le trou se referme d'un coup. Un bâtiment en travaux n'en a pas : il n'est abîmé que dans les textes. */
  function remettre(id) { const s = J.l.sites[id]; if (J.p.vague.toits.trous[id]?.o === s.la) J.p.vague.toits.guerir(id, 0); s.abime = s.bord = s.laisse = false; }
  async function abimer(L, bords) {
    const { p, l } = J, { toits } = p.vague, tous = [...L, ...bords], troues = tous.filter((id) => FICHES[id].trou && !l.sites[id].etape);
    await toits.charger(troues);
    toits.preparer(troues);
    for (const id of tous) {
      const s = l.sites[id], b = bords.includes(id);
      if (!troues.includes(id)) { s.abime = !b; s.bord = b; } else if (b) toits.guerir(id, 1); else toits.abimer(id, true);
    }
  }
  const voulu = (id) => { const { degats: d, finir } = S.ecran, b = batiment(id); return { niveau: b.niveau, etape: faits(b), abime: Boolean(d?.choses.some((c) => c.id === id)), bord: finir.some((c) => c.id === id) }; };
  function compter() {
    const { p, i } = J, { pieces } = S.ecran, gain = pieces - p.pieces;
    p.pieces = pieces;
    i.compter(pieces);
    if (gain > 0) { i.bourse.classList.remove("saute"); void i.bourse.offsetWidth; i.bourse.classList.add("saute"); }
    if (gain) p.sons.jouer("piece", { g: gain > 0 ? 1 : 0.9 });
  }
  async function appliquer() {
    const { p, i, l } = J, x = S.ecran;
    if (!vague.e) compter(); // des pièces rendues se voient tout de suite ; pendant une attaque, leur nombre dirait la fin
    if (occupe() || vague.e) { attendue = true; return; }
    options.calme = S.calme || undefined;
    document.documentElement.toggleAttribute("data-calme", Boolean(S.calme));
    ecrireBouton();
    if (debout) prevoirVague();
    i.seance.dataset.geste = x.geste.genre;
    l.boite.lever(S.courrier > 0);
    p.signe(x.moment?.qui || null);
    arrives().forEach(arriver);
    const change = [], abimes = [], bords = [], payes = [];
    for (const id of SITES) {
      const s = l.sites[id], v = voulu(id);
      if (s.niveau !== v.niveau || s.etape !== v.etape) change.push(id);
      else if (v.abime && !s.abime) abimes.push(id);
      else if (!v.abime && s.abime) (v.bord ? bords : payes).push(id);
      else if (v.bord && !s.bord) bords.push(id);
      else if (!v.bord && s.bord) payes.push(id);
    }
    // La clôture n'a pas de dessin abîmé : on dit au moins qu'elle est réparée.
    const garde = Boolean(x.degats?.choses.some((c) => c.id === "cloture")), haie = barriere && !garde && paye;
    if (haie && !payes.length) { paye = false; i.fermer(); i.annoncer(cloture().fini, "", 4600); }
    barriere = garde;
    try {
      if (payes.length && !reparer(payes, haie)) return;
      // Une étape de plus : on la regarde. Autre chose (un geste annulé, un autre appareil) : on y est déjà.
      const id = change[0], s = id && l.sites[id], v = id && voulu(id), n_ = id && etapesDe(id, s.niveau + 1), une = id && (v.niveau === s.niveau ? v.etape === s.etape + 1 : v.niveau === s.niveau + 1 && !v.etape && s.etape === n_ - 1);
      if (id && (!une || s.abime || s.bord || change.length > 1)) { p.prepare = 1; for (const c of change) await placer(c, voulu(c).niveau, voulu(c).etape); p.prepare = 0; if (J.m.fini) return; }
      else if (id) { await batir(id, s, n_); return; }
      if (abimes.length || bords.length) { p.prepare = 1; await abimer(abimes, bords); p.prepare = 0; l.tous(); J.m.refaire(); }
    } catch (e) { console.error(e); return panne(); }
    for (const q of SITES) if (l.sites[q].abime) l.sites[q].laisse = Boolean(x.degats?.laisse);
    if (p.occupe || attendue) return;
    if (x.attaque?.pieges.length && p.vague.etape === "reste") p.vague.suivante();
    if (p.vague.etape !== "reste") garnir(p.vague, x.attaque?.pieges || []);
    const achete = pares; pares = false;
    if (p.vague.etape === "fiche") {
      if (!x.attaque?.la) { if (!vague.a) i.fermer(); }
      else if (i.fiche.querySelector(".pieges")) i.ouvrirPieges(true);
      else { if (achete) p.montrerPieges(); i.ouvrirAttaque(); }
    }
    else if (i.ouverte) relire(i.ouverte);
    if (S.textes.nouvelles.length && !racontees && p.etat === "libre") {
      const [une, ...reste] = S.textes.nouvelles;
      racontees = true;
      i.annoncer(html(une), reste.map(html).join("<br>"), 6500);
      dire("vu", { nouvelles: true, ...(S.vie?.change && { change: S.vie.change.id }) });
    }
  }
  /** La fiche ouverte dit l'état d'aujourd'hui, sans bouger la vue. */
  function relire(id) {
    const { i, l } = J, s = l.sites[id];
    if (id === "pieges") return i.ouvrirPieges();
    if (i.fiche.classList.contains("bilan")) return S.ecran.degats ? i.ouvrirBilan(...bilan(S.ecran.degats.choses.map((c) => c.id), D.suite)) : i.fermer();
    if (s.abime || s.bord) i.ouvrirAbime(id, s.bord); else i.ouvrir(id);
  }
  async function batir(id, s, etapes) {
    const { p } = J, w = { niveau: s.niveau + 1, k: s.etape + 1, etapes, phase: phase(id, s.niveau + 1, s.etape + 1), prix: 0, empeche: null };
    attendue = true;
    pose = { id, w }; muet = true;
    try { await avant.construire.call(p, id); } finally { pose = null; muet = false; }
    if (!p.chantier) throw new Error(`${id} : le chantier n'a pas commencé`);
  }
  /** Ce qui vient d'être payé se répare sous nos yeux, toutes les équipes à la fois. Rend vrai s'il n'y avait rien à montrer. */
  function reparer(L, haie) {
    const { p, i, l } = J, { toits } = p.vague, vus = L.filter((id) => toits.trous[id]?.o === l.sites[id].la);
    for (const id of L) if (!vus.includes(id)) remettre(id);
    if (!vus.length) return true;
    if (!paye) { vus.forEach(remettre); return true; }
    paye = false; attendue = true;
    p.vague.vider(); p.recul = 0; i.fermer(); i.regarder(true); i.passage(true);
    for (const id of vus) l.sites[id].laisse = false;
    if (vus.length < 2) { i.annoncer(A.travaux[vus[0]], "", 5200); toits.reparer(vus[0], () => p.repare(A.fini[vus[0]])); return false; }
    const [x, z, zoom] = p.cadre(vus);
    i.annoncer(avecCloture(A.tous(L.length), haie), "", 5200); // tout ce qui vient d'être payé, même ce qui se répare sans dessin
    p.file = vus; p.v.cadrer({ x, z, zoom }, 1.6);
    return false;
  }
  let paye = false, barriere = false, pares = false;
  P.repare = function (dit) {
    this.i.regarder(false); this.i.passage(false);
    const d = S.ecran.degats;
    if (d && !d.laisse) { const L = d.choses.map((c) => c.id), la = sansCloture(L); if (la.length) this.devantTout(la); this.i.ouvrirBilan(...bilan(L, D.suite)); }
    else if (!d || dit !== A.tousFinis) this.i.annoncer(dit, "", 4600);
  };

  async function arriver(id) {
    const { h, vie, m, p } = J;
    if (h.par[id] || arriver[id]) return;
    arriver[id] = true;
    try { await h.lire(id); } catch { arriver[id] = false; return; }
    if (m.fini) return;
    vie.arriver(h.villageois(id), 0.6, -24);
    for (const q of SITES) p.preparer(q);
  }

  /** Avant que l'image ne parte : les réparations à faire et les chantiers commencés sont déjà là. */
  async function retrouver() {
    const L = SITES.map((id) => [id, voulu(id)]), { l, m, p } = J;
    for (const [id, v] of L) if (v.etape) await entamer(id, v.niveau + 1, v.etape);
    const abimes = L.filter(([, v]) => v.abime).map(([id]) => id), bords = L.filter(([, v]) => v.bord && !v.abime).map(([id]) => id);
    if (abimes.length || bords.length) await abimer(abimes, bords);
    for (const id of abimes) l.sites[id].laisse = Boolean(S.ecran.degats.laisse);
    l.tous(); m.refaire(); p.i.compter(p.pieces);
  }
  async function essayer() {
    if (!pret || !S || parti) return;
    parti = true;
    try {
      traduire();
      const { etat } = S;
      Object.assign(options, { etat: [OFFERT, ...SITES.filter((id) => batiment(id).niveau > 0).map((id) => `${id}:${batiment(id).niveau}`)].join(","), calme: S.calme || undefined, arbre: arbreDuVillage(), souvenirs: etat?.avance || 0 });
      await lancer();
      J = window.J;
      const { p, i, m } = J;
      p.pieces = S.ecran.pieces;
      i.voir.remove(); i.essai.remove();
      m.toile.addEventListener("webglcontextlost", panne);
      Object.assign(p, { ouvrirBoite: () => ouvrir("boite"), ouvrirTaniere: () => ouvrir("taniere"), ouvrirSouvenirs: (revenir) => { sortie = revenir; ouvrir("souvenirs"); } });
      await retrouver();
      await appliquer();
      if (fini) return;
      dire("debout", { dessine: SITES });
      void besoin("fiches-1"); // les images des fiches servent dès la première ; le reste, le jeu le demande lui-même
      debout = true; prevoirVague();
    } catch (e) { console.error(e); panne(); }
  }

  /* ---------- L'arbre à souvenirs (tools/grand-jeu/memoire/arbre), vu du dedans ----------
     On y plonge en touchant l'arbre du village, ou depuis la liste, où il est seul : il ne demande alors ni les données du jeu, ni l'état. Il dit ce qui est
     touché, la page fait le reste. Tant qu'il est là, le jeu a déjà arrêté son dessin ; « sortie » le lui rend, une seule fois. */
  const REMIS = 50; // js/core/village-messages.js n'en lit pas plus dans un message
  let arbre = null, sortie = null;
  function sortir() { const f = sortie; sortie = null; f?.(); }
  function souvenirs({ entree, calme, liste }) {
    if (!entree) return arbre ? arbre.fermer() : sortir();
    if (arbre) return arbre.mettre(entree);
    const hote = document.createElement("div"), dessous = ["jeu", "voile"].map((id) => document.getElementById(id)).filter(Boolean), plonge = Boolean(sortie), reposer = (oui) => { for (const e of dessous) e.inert = oui; if (J && !plonge) J.m.pause = oui; };
    hote.id = "arbre";
    document.body.append(hote);
    const partir = (echec) => { arbre = null; hote.remove(); reposer(false); sortir(); dire("arbre", { ouvert: false, ...(echec && { echec: true }) }); };
    try {
      arbre = window.TitanArbreSouvenirs.ouvrirArbre(hote, entree, { calme: Boolean(calme), ...(plonge && { village: () => "lumiere" }), quand: {
        seance: (id) => dire("seance", { id }), page: (jour) => dire("page", { jour }), masquer: (id) => dire("masquer", { id }),
        remettre: (ids) => { for (let i = 0; i < ids.length; i += REMIS) dire("remettre", { ids: ids.slice(i, i + REMIS) }); },
        dedans: () => { reposer(true); dire("arbre", { ouvert: true }); }, dehors: () => { if (!plonge) reposer(false); }, sorti: () => partir(false),
      } });
      if (liste) arbre.liste(true);
    } catch (e) { console.error(e); partir(true); }
  }

  entendre((m) => {
    if (m.type === "souvenirs") return souvenirs(m);
    if (m.type === "retour") return arbre?.retour();
    if (fini) return;
    if (m.type === "donnees") donnees(m);
    else if (m.type === "etat") {
      const premier = !S;
      S = m;
      if (premier) prevoir();
      if (!J) return void essayer();
      const e = m.evenements?.find((x) => x.type === "regarder");
      if (m.evenements?.some((x) => ["reparer", "finir"].includes(x.type))) paye = true;
      if (m.evenements?.some((x) => x.type === "parer")) pares = true;
      if (m.evenements?.some((x) => x.type === "laisser")) J.i.annoncer(...A.laisse, 5200);
      if (e) { attendue = true; void attaquer(e).catch((x) => { console.error(x); panne(); }); } else void appliquer();
    }
    else if (m.type === "refus" && J) { if (vague.a && !vague.e) vague.a = null; J.i.annoncer(html(m.phrase), "", 4600); }
    else if (m.type === "parole" && J) {
      const h = J.h.par[m.id];
      if (!h || h.absent || J.p.occupe) return;
      mots = m.texte;
      if (mots) avant.voir.call(J.p, h);
      else { J.v.aller({ x: h.x, z: h.z, zoom: Math.min(J.v.zoom, 0.06) }, 1.0); J.v.suivi = h; J.i.habitant(h); }
    }
  });
  addEventListener("pagehide", () => { if (!fini) { fini = true; J?.quitter(); } });
  dire("pret");
}
