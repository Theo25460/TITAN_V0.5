/* Le lien entre TITAN et le jeu du village (tools/grand-jeu/village), repris tel quel de la branche du jeu. Emballé avec lui par tools/build-village-jeu.mjs.
   Le jeu garde ce qui se voit : le lieu, la caméra, les habitants, les chantiers, les sons. TITAN garde tout le reste : les pièces, les prix, les règles,
   les textes, qui est arrivé, ce qui est bâti. Ici, chaque décision que le jeu prenait seul pendant son essai devient une question posée à la page.
   Ce que le jeu reçoit et renvoie est écrit dans tools/village/CONTRAT-JEU.md. */
import * as Textes from "../grand-jeu/village/jeu/textes.mjs";
import { options } from "../grand-jeu/village/jeu/moteur.mjs";
import { VILLAGEOIS } from "../grand-jeu/village/jeu/gens.mjs";
import { Partie } from "../grand-jeu/village/jeu/partie.mjs";
import { Interface, PIECE } from "../grand-jeu/village/jeu/interface.mjs";
import { Paroles } from "../grand-jeu/village/jeu/parole.mjs";
import { Vue, DEPART } from "../grand-jeu/village/jeu/camera.mjs";
import { LANGUES } from "./langues-jeu.mjs";
import { Reserve } from "../grand-jeu/village/jeu/reserve.mjs";

/** Les bâtiments que cette version sait dessiner. Le puits n'est pas dans les règles : il est là dès le premier jour. */
const SITES = ["auberge", "tour"], OFFERT = "puits";
const { dire, entendre } = window.TitanPont, html = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export function brancher({ paquet, lancer }) {
  const voile = document.getElementById("voile"), recu = voile.querySelector("[data-recu]");
  let S = null, J = null, pret = false, parti = false, fini = false, n = 0, mots = "", muet = false, racontees = false, morceaux = [], images = {};
  const batiment = (id) => S.ecran.batiments.find((b) => b.id === id), arrives = () => S.ecran.gens.filter((g) => Textes.NOMS[g]);
  const panne = () => { if (fini) return; fini = true; try { J?.quitter(); } catch { /* il s'arrêtait déjà */ } dire("panne"); };

  /* ---------- Les données ---------- */
  /** Des morceaux dans l'ordre : { octets, part }, puis { fin: true }. octets : un tableau d'octets (site) ou du texte en base 64 (application). */
  function donnees({ octets, part, fin: dernier }) {
    if (pret) return;
    if (octets) morceaux.push(typeof octets === "string" ? Uint8Array.from(atob(octets), (c) => c.charCodeAt(0)) : new Uint8Array(octets));
    if (part) recu.style.transform = `scaleX(${part.toFixed(3)})`;
    if (typeof octets === "string") dire("recu"); // l'application attend ce mot pour envoyer la suite
    if (!dernier) return;
    const tout = new Uint8Array(morceaux.reduce((t, m) => t + m.length, 0));
    morceaux.reduce((ou, m) => { tout.set(m, ou); return ou + m.length; }, 0);
    morceaux = [];
    const taille = new DataView(tout.buffer).getUint32(0, true), sommaire = JSON.parse(new TextDecoder().decode(tout.subarray(4, 4 + taille)));
    for (const [nom, [de, long]] of Object.entries(sommaire)) paquet.set(nom, tout.subarray(4 + taille + de, 4 + taille + de + long));
    pret = true;
    essayer();
  }
  const image = (id) => (images[id] ||= `data:image/webp;base64,${btoa(String.fromCharCode(...paquet.get(`village/donnees/vignette-${id}.webp`)))}`);

  /* ---------- Les textes : ceux que la page envoie remplacent ceux de l'essai ---------- */
  function traduire() {
    const jeu = LANGUES[S.langue] || {}, { noms, faits } = S.textes, poser = (de, vers) => { for (const [k, v] of Object.entries(de || {})) vers[k] = typeof v === "string" && v.includes("{nom}") ? (p) => v.replace("{nom}", Textes.NOMS[p.avec]) : v; };
    poser(jeu.T, Textes.T);
    poser(jeu.VIE, Textes.VIE);
    poser(jeu.label, Textes.ATTAQUE.label);
    for (const id of SITES) Object.assign(Textes.BATIMENTS[id], { prix: 0, nom: noms[id], fini: html(faits[id]) });
    if (jeu.voile) [voile.querySelector("b").textContent, voile.querySelector("span").textContent] = jeu.voile;
  }

  /* ---------- Ce que TITAN décide à la place du jeu ---------- */
  const P = Partie.prototype, I = Interface.prototype, avant = { commencer: P.commencer, voir: P.voir, construire: P.construire, annoncer: I.annoncer, apres: P.apres, montrer: P.montrer, aller: Vue.prototype.aller };
  const geste = (action) => dire("geste", { n: ++n, action });
  function presser() {
    const g = S.ecran.geste, quoi = { choisir: "batir", seance: "seance" }[g.genre];
    J.p.sons.ouvrir();
    J.i.cacherDoigt();
    if (quoi) dire("ouvrir", { quoi }); else geste(g.genre === "batir" ? { v: "batir", id: g.id } : { v: g.genre === "defendre" ? "regarder" : g.genre });
  }
  Vue.prototype.aller = function (b, duree, fin) { return avant.aller.call(this, b, S.calme ? 0.01 : duree, fin); };
  Object.assign(P, {
    commencer(mode) {
      this.dit = 1; // « Touche une autre ruine » : c'est la page qui dit quoi faire
      if (S.ecran.batiments.every((b) => !b.niveau && !b.commence)) return avant.commencer.call(this, mode);
      this.v.poser(DEPART.x, DEPART.z, DEPART.zoom);
      this.i.jouer();
    },
    ouvert() { this.etat = "libre"; this.i.jouer(); const { id } = S.ecran.geste; if (SITES.includes(id) && !this.l.sites[id].bati) this.i.montrerDoigt(id); if (J) appliquer(); },
    seance: presser,
    semaine() {}, semaineFinie() {}, toutRepare() {},
    // un habitant n'est là que s'il est arrivé dans la partie, pas parce que l'auberge est ouverte
    voyageur() {},
    voir(h) { this.sons.ouvrir(); dire("parler", { id: h.nom }); },
    montrer(id) {
      if (!SITES.includes(id) || this.occupe) return undefined;
      this.i.cacherDoigt();
      if (this.l.sites[id].abime) return dire("ouvrir", { quoi: "reparer" });
      return avant.montrer.call(this, id);
    },
    appui(x, y) {
      const q = this.viser(x, y);
      if (q?.gens) return this.voir(q.gens);
      return SITES.includes(q?.site) && !this.occupe ? this.montrer(q.site) : this.i.fermer();
    },
    construire(id) { geste({ v: "batir", id }); this.i.fermer(); },
    apres(id, vite) { avant.apres.call(this, id, vite); if (J) appliquer(); },
  });
  Paroles.prototype.dire = () => mots;
  Object.assign(I, {
    // Le début d'un chantier : la page le dit déjà, avec de quoi l'annuler.
    annoncer(titre, ...suite) { if (!muet) avant.annoncer.call(this, titre, ...suite); },
    finSemaine() {},
    ouvrirAbime() {},
    ouvrir(id) {
      const f = S.textes.fiches[id], F = this.fiche;
      if (!f) return;
      this.ouverte = id; this.qui = null; this.annonce.hidden = true; this.r.classList.add("fiche-ouverte"); F.className = "fiche";
      F.innerHTML = `<img src="${image(id)}" alt="" width="132" height="132"><div class="dit"><h2>${html(f.titre)}</h2><p>${html(f.dit)}</p></div>${f.prix ? `<p class="compte"><span class="prix">${PIECE}<b>${html(f.prix)}</b> ${html(Textes.T.pieces)}</span><span class="reste">${html(f.manque || f.ou)}</span></p>` : `<p class="compte"><span class="reste">${html(f.manque || f.ou)}</span></p>`}${f.temps ? `<p class="temps">${html(f.temps)}</p>` : ""}${f.bouton ? `<button class="bouton construire" type="button">${html(f.bouton)}</button>` : ""}<button class="fermer" type="button" aria-label="${html(Textes.T.fermer)}">×</button>`;
      F.hidden = false;
      F.querySelector(".fermer").onclick = () => this.fermer();
      if (f.bouton) F.querySelector(".construire").onclick = () => this.partie.construire(id);
    },
    habitant(h) {
      const F = this.fiche;
      this.ouverte = null; this.qui = h; this.annonce.hidden = true; this.r.classList.add("fiche-ouverte"); F.className = "fiche petite";
      F.innerHTML = `<div class="dit"><h2>${html(Textes.NOMS[h.nom])}</h2><p></p></div><button class="fermer" type="button" aria-label="${html(Textes.T.fermer)}">×</button>`;
      F.hidden = false; F.querySelector(".fermer").onclick = () => this.fermer(); this.dit = "";
    },
  });

  /* ---------- L'état reçu ---------- */
  async function arriver(id) {
    const { h, vie, m, metiers } = J;
    if (h.par[id] || arriver[id]) return;
    arriver[id] = true;
    try { await h.lire(id); } catch { arriver[id] = false; return; }
    if (m.fini) return;
    const p = h.villageois(id);
    if (id === "tomaz") metiers.ceinture(p);
    vie.arriver(p, 0.6, -24);
  }
  /** Un travail annulé : la ruine revient, et ce qui l'attendait devant aussi. */
  function defaire(id) {
    const { p, l, m, ch, f } = J, s = l.sites[id];
    l.etat(id, false);
    p.reserves[id] = new Reserve(m, l.im, ch, id, s, 29);
    if (id === "auberge") { p.cheminee = undefined; f.cheminee(1, s.x - 2.35, s.y + 6.5, s.z + 0.2, 0); }
  }
  function appliquer() {
    const { p, i, l } = J, x = S.ecran, { bouton, phrase, nouvelles } = S.textes, gain = x.pieces - p.pieces;
    document.documentElement.toggleAttribute("data-calme", Boolean(S.calme));
    p.pieces = x.pieces;
    i.compter(x.pieces);
    if (gain > 0) { i.bourse.classList.remove("saute"); void i.bourse.offsetWidth; i.bourse.classList.add("saute"); p.sons.jouer("piece", { g: 1 }); }
    i.seance.innerHTML = `${html(bouton)} <small>${html(phrase)}</small>`;
    i.seance.dataset.geste = x.geste.genre;
    arrives().forEach(arriver);
    for (const id of SITES) {
      const s = l.sites[id], bati = batiment(id).niveau > 0;
      s.abime = Boolean(x.degats?.choses.some((c) => c.id === id));
      s.laisse = Boolean(x.degats?.laisse);
      if (p.occupe) continue; // un chantier à la fois : la fin de celui-ci rappelle cette fonction
      if (bati && !s.bati) { muet = true; Textes.BATIMENTS[id].fini = html(S.textes.faits[id]); avant.construire.call(p, id); muet = false; }
      else if (!bati && s.bati) defaire(id);
    }
    if (i.ouverte) i.ouvrir(i.ouverte);
    if (nouvelles.length && !racontees && !p.occupe && p.etat === "libre") {
      const [une, ...suite] = nouvelles;
      racontees = true;
      i.annoncer(html(une), suite.map(html).join("<br>"), 6500);
      dire("vu", { nouvelles: true, ...(S.vie?.change && { change: S.vie.change.id }) });
    }
  }
  async function essayer() {
    if (!pret || !S || parti) return;
    parti = true;
    try {
      traduire();
      options.etat = [OFFERT, ...SITES.filter((id) => batiment(id).niveau > 0)].join(",");
      // Odile n'a pas de place de départ dans cette version : elle arrive par la route.
      VILLAGEOIS.splice(0, VILLAGEOIS.length, ...arrives().filter((id) => VILLAGEOIS.includes(id)));
      await lancer();
      J = window.J;
      J.p.pieces = S.ecran.pieces;
      J.m.toile.addEventListener("webglcontextlost", panne);
      appliquer();
      dire("debout", { dessine: SITES });
    } catch (e) { console.error(e); panne(); }
  }

  /* ---------- L'arbre à souvenirs (tools/grand-jeu/memoire/arbre), vu du dedans ----------
     Il se pose par-dessus le village, ou seul quand la personne joue en liste : il ne demande ni les données du jeu, ni l'état. Il dit ce qui est touché, la
     page fait le reste. Cette version du jeu n'a pas encore l'arbre dehors : on y entre par un fondu ; la plongée viendra avec lui (LIVRAISON.md). */
  const REMIS = 50; // js/core/village-messages.js n'en lit pas plus dans un message
  let arbre = null;
  function souvenirs({ entree, calme, liste }) {
    if (!entree) return arbre?.fermer();
    if (arbre) return arbre.mettre(entree);
    const hote = document.createElement("div"), dessous = ["jeu", "voile"].map((id) => document.getElementById(id)).filter(Boolean), reposer = (oui) => { for (const e of dessous) e.inert = oui; if (J) J.m.pause = oui; };
    hote.id = "arbre";
    document.body.append(hote);
    const partir = (echec) => { arbre = null; hote.remove(); reposer(false); dire("arbre", { ouvert: false, ...(echec && { echec: true }) }); };
    try {
      arbre = window.TitanArbreSouvenirs.ouvrirArbre(hote, entree, { calme: Boolean(calme), quand: {
        seance: (id) => dire("seance", { id }), page: (jour) => dire("page", { jour }), masquer: (id) => dire("masquer", { id }),
        remettre: (ids) => { for (let i = 0; i < ids.length; i += REMIS) dire("remettre", { ids: ids.slice(i, i + REMIS) }); },
        dedans: () => { reposer(true); dire("arbre", { ouvert: true }); }, dehors: () => reposer(false), sorti: () => partir(false),
      } });
      if (liste) arbre.liste(true);
    } catch (e) { console.error(e); partir(true); }
  }

  entendre((m) => {
    if (m.type === "souvenirs") return souvenirs(m);
    if (m.type === "retour") return arbre?.retour();
    if (fini) return;
    if (m.type === "donnees") donnees(m);
    else if (m.type === "etat") { S = m; if (J) appliquer(); else void essayer(); }
    else if (m.type === "refus" && J) J.i.annoncer(html(m.phrase), "", 4600);
    else if (m.type === "parole" && J) {
      const h = J.h.par[m.id];
      if (!h || J.p.occupe) return;
      mots = m.texte;
      if (mots) avant.voir.call(J.p, h);
      else { J.v.aller({ x: h.x, z: h.z, zoom: Math.min(J.v.zoom, 0.06) }, 1.0); J.v.suivi = h; J.i.habitant(h); }
    }
  });
  addEventListener("pagehide", () => { if (!fini) { fini = true; J?.quitter(); } });
  dire("pret");
}
