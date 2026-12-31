// Les bâtiments abîmés et leur réparation : un morceau tombe, il reste par terre, les habitants le remontent (reparation.mjs), ou bouchent le trou en attendant.
// Deux façons d'être abîmé : les formes de la finition visuelle quand elles existent (degats.mjs : la tour et l'auberge), sinon un trou dans le toit.
import * as T from "../../chapitre-1/lib/three.mjs"; import * as L from "./lumiere.mjs"; import { Reparation } from "./reparation.mjs"; import { trouDe } from "./batiments.mjs"; import { Degats, Gravats, eclats } from "./degats.mjs";
export class Toits {
  constructor(jeu) { this.jeu = jeu; this.trous = {}; this.reps = {}; this.formes = {}; this.cours = {}; this.rates = {}; this.attente = 0; this.gravats = new Gravats(jeu); }
  // les formes abîmées se téléchargent avant que la fiche s'ouvre (partie.mjs), 300 Ko pour un village complet. Si l'une d'elles n'arrive pas (plus de réseau), ce toit-là se troue comme avant
  async charger(noms, niveau = (n) => this.jeu.l.sites[n]?.niveau) { await Promise.all(noms.map((n) => { const k = niveau(n), c = n + k; return this.la(n, k) ? null : (this.cours[c] ||= Degats.lire(n, k).then((f) => { this.formes[c] = f; }, (e) => { this.rates[c] = 1; console.warn("dégâts :", n, e.message); }).finally(() => delete this.cours[c])); })); }
  la(n, k) { const t = this.trous[n]; return !k || !eclats(n, k) || !!this.formes[n + k] || !!(t?.casse && t.niveau === k && t.o === this.jeu.l.sites[n].la); }
  // ce qui n'est pas encore là, et que l'on peut attendre
  manquent(noms) { const S = this.jeu.l.sites; return noms.filter((n) => !this.la(n, S[n]?.niveau) && !this.rates[n + S[n].niveau]); }
  // de quoi trouer et réparer ces bâtiments, au niveau où ils sont : juste avant la vague, pour ceux qui seront touchés
  preparer(noms) {
    const { l } = this.jeu; for (const n of noms) {
      const s = l.sites[n], q = s && trouDe(n, s.niveau), av = this.trous[n], c = n + s?.niveau, forme = this.formes[c]; if (!q || (av?.niveau === s.niveau && av.o === s.la && (!forme || s.abime || s.bord))) continue; this.reps[n]?.fermer(); av?.perce.dispose(); av?.casse?.fermer(); delete this.formes[c];
      const o = s.la, uT = { uTrou: L.u(new T.Vector4(...q.ou, q.r)), uRefait: L.u(new T.Vector2(1, 0)) }, t = (this.trous[n] = { ...q, ...uT, niveau: s.niveau, o, sain: o.material, perce: L.decor(l.im, o.userData.pose, true, uT), casse: forme ? new Degats(this.jeu, n, s, forme) : null }); t.vise = t.casse?.vise || q.ou; this.reps[n] = new Reparation(this.jeu, n, t, 41); this.reps[n].refait = () => this.guerir(n, 0);
    }
    this.gravats.fondre(Object.values(this.trous).map((t) => t.casse).filter(Boolean));
  }
  get enCours() { return Object.values(this.reps).find((r) => ["batir", "joie"].includes(r.etape)); }
  // le premier coup : des planches partent, le toit s'ouvre. Rend les endroits qui cèdent
  // ou : [x, y, z], le point frappé : le morceau le plus proche cède, puis celui qu'il portait. La liste porte aussi .pres : à combien de mètres de ce point est le bord de ce qui cède
  entamer(n, ou) { const c = this.trous[n]?.casse, L_ = c?.frapper(1, false, ou).map((q) => q.de) || []; if (ou && L_.length) L_.pres = c.pres; return L_; }
  // où une griffe peut frapper ce bâtiment et le voir céder : [x, y, z, hauteur au-dessus du sol], les plus larges d'abord, rien au-dessus de 2,60 m ; vide si tout est trop haut
  frappables(n) { return this.trous[n]?.casse?.frappables || []; }
  // le bâtiment cède, et des morceaux tombent devant. etat : 1, il tient encore ; 2, il s'effondre
  // trous[n].cede : [x, y, z, secondes] de chaque morceau, dans l'ordre où ils se détachent ; ses éclats et sa poussière partent à cet instant-là (fracas.apres)
  // trous[n].depart : [x, y, z] d'où part la chute, au bord de ce que le premier coup a ouvert ; sans lui (pas de forme abîmée), le milieu du trou
  // trous[n].pans : [x, y, z, secondes, m², matière] des grands pans qui s'effacent au même moment : une façade, un versant de toit
  // vite : on ne regarde pas, les morceaux sont déjà par terre
  abimer(n, vite, etat = 2, ou) { const s = this.jeu.l.sites[n], t = this.trous[n]; if (s.abime) return false; s.abime = true; s.bord = s.laisse = false; if (t.casse) { this.peindre(n, t.sain); t.cede = t.casse.frapper(etat, vite, ou).map((q) => [...q.de, t.casse.quand(q)]); t.pans = etat > 1 && !vite ? t.casse.pans || [] : []; t.depart = vite ? null : t.casse.depart || t.casse.trou; if (ou) t.cede.pres = t.casse.pres; if (etat > 1) this.jeu.ravager(n, t.casse.tombent(etat), vite); } else { t.uRefait.value.set(0, 0); this.peindre(n, t.perce); } this.reps[n].tomber(vite); return true; }
  // où en est la réparation, de 0 à 1 ; bord : on refait à neuf ce que les habitants avaient seulement bouché
  refaire(n, k, bord) { const t = this.trous[n]; if (t.casse && !bord) t.casse.refaire(k); else t.uRefait.value.set(bord ? 1 : k, bord ? 1 - k : 0); }
  peindre(n, mat) { const o = this.jeu.l.sites[n].la; o.material = mat; for (const q of o.children) if (q.isMesh) q.material = mat; }
  vue(n) { const { x, z, zoom } = this.reps[n].plan.vue; return [x, z, zoom]; }
  // large : plusieurs toits à la fois, la vue ne va pas sur celui-ci
  reparer(n, fin, large) { this.reps[n].commencer(this.jeu.l.sites[n].bord, fin, large); }
  // « Passer » pendant une réparation : ceux qui sont commencés et ceux qui attendaient leur tour, noms
  finir(noms) { for (const n of noms) { this.guerir(n, 0); this.reps[n].ranger(); } for (const r of Object.values(this.reps)) r.finir(); }
  // le toit est refait ; « bord » : par les habitants, avec ce qu'ils avaient, en attendant mieux
  guerir(n, bord) { const s = this.jeu.l.sites[n], t = this.trous[n]; s.abime = false; s.bord = !!bord; if (t.casse?.etat) { if (t.casse.etat > 1) this.jeu.ravager(n); t.casse.guerir(); this.gravats.avance(); this.jeu.m.refaire(); } t.uRefait.value.set(1, bord); this.peindre(n, bord ? t.perce : t.sain); if (bord) this.reps[n].attendreNeuf(); }
  // dresser : le mât de levage se met en place quand personne ne regarde
  avance(dt, dresser) { for (const t of Object.values(this.trous)) t.casse?.avance(dt); this.gravats.avance(); for (const r of Object.values(this.reps)) r.avance(dt); if (!dresser || (this.attente -= dt) > 0) return; this.attente = 0.4; for (const [n, r] of Object.entries(this.reps)) if (this.jeu.l.sites[n].abime && !this.jeu.l.sites[n].laisse) r.dresser(); }
}
