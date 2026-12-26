/* TITAN · Ce que le laboratoire dit (mission N7) : une réponse de js/core/laboratoire.js devient une question, un chiffre, une phrase, ce qui
   manque et un modèle de dessin. Un seul texte de règles pour le site, l'application et le PDF : chacun apporte ses mots et ses formats
   dans « h », rien n'est lu ici. h : { T(cle, valeurs), existe(cle), aucune, nombre, duree, jour(date, forme), valeur(unite, v), minuscule,
   accents, muscle, sport }. */
(function (root) {
  "use strict";
  const L = () => root.TitanLaboratoire, S = () => root.TitanSports;
  const JOUR = 86400000, SEPT = [0, 1, 2, 3, 4, 5, 6], SORTIES = new Set(["coeur", "efforts", "pente"]);

  function creer(h) {
    const { T } = h, nb = (v, d = 0) => h.nombre(v, d);

    /* ---------- Les valeurs ---------- */
    /** L'unité « allure » d'une composition dépend du sport : par kilomètre, par 100 m, ou en km/h. */
    const uniteDe = (u, sport) => (u !== "allure" ? u : L().familleDe(sport) === "nage" ? "min/100 m" : S().paceMode(sport) === "pace" ? "min/km" : "km/h");
    function valeur(unite, v, echelle) {
      if (typeof v !== "number" || !Number.isFinite(v)) return h.aucune;
      if (unite === "charge") return nb(v);
      if (unite === "/10") return T("unites.sur10", { n: nb(v, 1) });
      if (unite === "/5") return T("unites.sur5", { n: nb(v) });
      if (unite === "bpm") return T("unites.battements", { n: nb(v) });
      if (unite === "W") return T("unites.watts", { n: nb(v) });
      if (unite === "reps") return T("unites.reps", { n: v });
      if (unite === "cotation") return L().cotation(v, echelle);
      return h.valeur(unite, v);
    }
    /** Sous le dessin et sur l'axe, l'unité ne se répète pas. */
    const court = (unite, v, echelle) => (typeof v === "number" && ["/10", "/5", "bpm", "W", "reps"].includes(unite) ? nb(v, unite === "/10" ? 1 : 0) : valeur(unite, v, echelle).replace(/ ?(\/km|\/100 m|km\/h)$/, ""));
    /** « −14 s/km » : une différence garde son signe. Une allure se compte en secondes, puis en minutes. */
    function ecart(unite, e) {
      const signe = e > 0 ? "+" : e < 0 ? "−" : "", a = Math.abs(e), par = /^min(\/.*)$/.exec(unite)?.[1];
      if (par) { const s = Math.round(a * 60); return s < 60 ? `${signe}${s} s${par}` : `${signe}${valeur(unite, a)}`; }
      return `${signe}${valeur(unite, a)}`;
    }
    const sansSigne = (unite, e) => ecart(unite, Math.abs(e)).slice(e ? 1 : 0);
    const dureeMin = (n) => h.duree(n);
    const jourDe = (t, forme = { day: "numeric", month: "short" }) => h.jour(new Date(t), forme);
    const deCle = (cle) => new Date(`${cle}T12:00:00`).getTime();
    const enumerer = (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ${T("et")} ${xs[xs.length - 1]}`);
    const { muscle, accents } = h;

    /** Le nom d'un groupe d'une composition : un jour, un mois, un sport, ou le mot noté sur la séance. */
    const groupe = (x, cle) => (x === "jour" ? T(`jours.${cle}`) : x === "mois" ? jourDe(deCle(`${cle}-15`), { month: "long", year: "numeric" }) : x === "sport" ? h.sport(cle) : accents(cle));

    /* ---------- La réponse ---------- */
    const deuxMots = (r, cle) => (r.id === "force" && r.valeurs?.reps === null && h.existe(`reponses.force.${cle}Reps`) ? `${cle}Reps` : cle);
    function reponse(r) {
      const v = r.valeurs || {}, u = r.dessin?.unite, [, fin] = (r.cle || "").split("."), R = (cle, x) => T(`reponses.${cle}`, x);
      // Un premier se dit ; deux ou trois à égalité se nomment ; au-delà, rien ne se détache, et aucun chiffre n'est mis en avant.
      const tete = (noms, chiffre, seul) => (noms.length > 3 ? { chiffre: "", phrase: R("sansTete") } : { chiffre, phrase: noms.length > 1 ? R("egalite", { liste: enumerer(noms) }) : seul(noms[0]) });
      // La variation habituelle ne se dit que si elle existe : des séances toutes identiques n'en ont pas.
      const habitude = (unite, nette) => (sansSigne(unite, v.variation) === sansSigne(unite, 0) ? [] : [R(nette ? "net" : "pasNet", { variation: sansSigne(unite, v.variation) })]);
      const tendance = (nette) => ({ chiffre: nette ? ecart(u, v.ecart) : valeur(u, v.fin), suite: habitude(u, nette) });
      switch (r.id) {
        case "rythme": return fin === "jours" ? { chiffre: "", phrase: R("rythme.jours", { n: v.jours }), suite: [] }
          : { chiffre: `${v.actives} ${T("sur")} ${v.semaines}`, phrase: R("rythme.semaines", v), suite: [v.creux ? R("rythme.creux", { n: v.creux }) : R("rythme.sansCreux")] };
        case "charge": return { chiffre: nb(v.semaine), phrase: R(`charge.${fin}`), suite: v.bas === undefined ? [] : [R("charge.bande", { bas: nb(v.bas), haut: nb(v.haut) })] };
        case "coeur": return fin === "valeur" ? { chiffre: "", phrase: R("coeur.valeur", v), suite: [] } : { ...tendance(r.etat === "net"), phrase: R(`coeur.${fin}`, v) };
        case "efforts": { const s = r.dessin.series[0].points, p = s[s.length - 1]; return { chiffre: valeur(u, p.v), phrase: R("efforts.lu", { duree: dureeMin(p.x) }), suite: v.suivante ? [R(r.dessin.mesure === "puissance" ? "efforts.sansPuissance" : "efforts.sansSortie", { duree: dureeMin(v.suivante) })] : [] }; }
        case "pente": return fin === "valeur" ? { chiffre: "", phrase: R("pente.valeur"), suite: [] } : { chiffre: ecart(u, v.surplus), phrase: R("pente.monter", v), suite: [] };
        case "force": { const cle = deuxMots(r, fin); return fin === "valeur" ? { chiffre: valeur(u, v.fin), phrase: R(`force.${cle}`), suite: [] } : { ...tendance(r.etat === "net"), phrase: R(`force.${cle}`) }; }
        case "muscles": return { ...tete(v.egaux.map((m) => (v.egaux.length > 1 ? h.minuscule(muscle(m)) : muscle(m))), T("unites.series", { n: v.series }), (m) => R("muscles.lu", { muscle: m })), suite: [v.rien.length ? R("muscles.rien", { liste: v.rien.map((m) => h.minuscule(muscle(m))).join(", ") }) : R("muscles.tout")] };
        case "cotations": return { chiffre: v.meilleure, phrase: R(`cotations.${fin}`, v), suite: [] };
        case "nage": {
          if (!(v.series >= 3)) return fin === "valeur" ? { chiffre: v.fin === null ? "" : valeur(u, v.fin), phrase: R("nage.valeur"), suite: [] } : { ...tendance(r.etat === "net"), phrase: R(`nage.${fin}`), ...(fin === "melange" ? { suite: [] } : {}) };
          return { chiffre: fin === "reguliere" ? valeur(u, v.premiere / 60) : fin === "varie" ? sansSigne(u, v.tendue / 60) : ecart(u, v.perte / 60), phrase: R(`nage.${fin}`), suite: [] };
        }
        case "cycle": {
          const d = r.dessin, avecPendant = d?.contre === "pendant" && ["mieux", "moins_bien"].includes(fin) ? `${fin}Pendant` : fin;
          return { chiffre: d?.apres.n && fin !== "valeur" ? valeur(u, d.apres.mediane, d.echelle) : "", phrase: R(`cycle.${avecPendant}`, d ? { mesure: R(`cycle.mesures.${d.mesure}`) } : {}), suite: r.etat === "net" && d.mieux && d.contre === "apres" ? [v.part >= 50 ? R("cycle.part", { n: v.part }) : R("cycle.partAvant", { n: 100 - v.part })] : [] };
        }
        case "jours": { const prevu = fin === "prevu", dit = tete(v.egaux.map((j) => T(`jours.${j}`)), prevu ? `${v.faites} ${T("sur")} ${v.prevues}` : `${v.seances} ${T("sur")} ${v.total}`, (jour) => R(`jours.${fin}`, { jour })); return { ...dit, suite: prevu && dit.chiffre ? [R("jours.prevuSuite", v)] : [] }; }
        case "sommeil": return { chiffre: "", phrase: R(`sommeil.${fin}`), suite: r.etat === "net" ? [R("cause")] : [] };
        case "equilibre": return { ...tete(v.egaux.map(accents), T("unites.pourcent", { n: v.part }), (type) => R("equilibre.lu", { type })), suite: [] };
        default: {
          const d = r.dessin || {}, noms = d.groupes ? { haut: groupe(d.x, v.haut), bas: groupe(d.x, v.bas) } : {}, un = uniteDe(d.unite, r.sport);
          const chiffre = fin === "groupes_net" ? valeur(un, v.vhaut, d.echelle) : fin === "dates_plus" || fin === "dates_moins" ? (un === "cotation" ? valeur(un, v.fin, d.echelle) : ecart(un, v.ecart)) : "";
          const stable = fin === "dates_pas_net", bouts = stable ? { debut: valeur(un, v.debut, d.echelle), fin: valeur(un, v.fin, d.echelle) } : {};
          // Un écart de cotation se compte en points de l'échelle : ses deux bouts se disent, pas sa variation.
          return { chiffre, phrase: R(`composer.${stable && bouts.debut === bouts.fin ? "dates_egal" : fin}`, { ...noms, ...bouts }), suite: ["ensemble", "oppose"].includes(fin) ? [R("cause")] : stable && un !== "cotation" ? habitude(un, false) : [] };
        }
      }
    }
    const ACTIONS = { accord_sante: "accord", a_lire: "lire", seance: "noter", cycle: "planning" };
    const manque = (m) => (m ? { cle: m.cle, phrase: T(`manque.${m.cle === "temps_series" && m.valeurs.n ? "temps_recopies" : m.cle}`, m.valeurs), action: ACTIONS[m.cle] || "" } : null);
    /** Ce qui peut fausser chaque réponse, toujours dit, avant même d'avoir assez de séances. */
    const BIAIS = { coeur: ["parcours"], efforts: ["parcours", "gps"], pente: ["gps"], charge: ["ressenti"], cycle: ["autresCauses"], sommeil: ["vie", "ressenti"], muscles: ["muscle"], cotations: ["essais"], nage: [], force: [] };
    const raison = (cle) => T(`raisons.${cle}`);

    function question(r) {
      if (r.id === "composer") return "";
      const q = `analyses.${r.id}.question`;
      return r.id === "nage" && r.valeurs?.series >= 3 ? T(`${q}Series`) : r.id === "force" && r.valeurs && r.valeurs.reps === null ? T(`${q}Reps`) : T(q);
    }
    function detail(r) {
      const d = r.dessin, v = r.valeurs || {}, cle = `analyses.${r.id}.detail`;
      if (r.id === "composer") return "";
      if (r.etat === "rien" || !d) return T(`analyses.${r.id}.court`);
      if (r.id === "coeur") return T(cle, v);
      if (r.id === "nage" && v.series >= 3) return T(`${cle}Series`, { date: jourDe(d.seancesDetaillees.find((s) => s.id === d.seance).date, { day: "numeric", month: "long" }) });
      if (r.id === "force") { const nom = [v.nom, v.variante].filter(Boolean).join(", "); return v.reps === null ? T(`${cle}Reps`, { nom }) : T(cle, { nom, n: v.reps }); }
      if (r.id === "cotations") return T(cle, { echelle: v.echelle });
      if (r.id === "cycle") return T(cle, { titre: v.titre });
      return T(cle);
    }
    /** Tout ce que l'écran écrit d'une analyse. sport : celui de l'analyse, pour ses unités. */
    function dire(r) {
      const rien = r.etat === "rien" || r.etat === "refus", m = manque(r.manque), c = rien ? { chiffre: "", phrase: r.etat === "refus" ? T(`reponses.${r.cle}`) : m?.phrase || "", suite: [] } : reponse(r);
      return {
        question: question(r), detail: detail(r), ...c,
        base: r.n ? T(`base.${r.id === "sommeil" || (r.id === "composer" && r.dessin?.x === "sommeil") ? "semaines" : SORTIES.has(r.id) ? "sorties" : "seances"}`, { n: r.n }) : "",
        manque: m, detailManque: r.detail ? manque(r.detail).phrase : "",
        ecartees: (r.ecartees || []).map((e) => ({ nom: raison(e.raison), n: e.n })), titreEcartees: titreEcartees(r.ecartees || []),
        prudence: [...(r.prudence || []).map((p) => T(`prudence.${p.cle}`, p.valeurs)), ...(rien ? [] : (BIAIS[r.id] || []).map((cle) => T(`prudence.${cle}`)))],
        comparaison: r.comparaison ? comparaison(r) : null,
      };
    }
    /** Des séances se comptent. Un exercice que TITAN ne connaît pas n'est pas une séance : le total ne dirait rien de juste. */
    const titreEcartees = (liste) => (!liste.length ? "" : liste.some((e) => e.raison === "exercice_inconnu") ? T("base.aCote") : T("base.ecartees", { n: liste.reduce((n, e) => n + e.n, 0) }));
    /** Deux périodes, dites en deux lignes et une phrase. */
    function comparaison(r) {
      const c = r.comparaison, n = r.semaines, ici = T(`comparaison.ici.${n}`), avant = T(`comparaison.avant.${n}`);
      if (!c.assez) return { lignes: [], phrase: T(c.manque === "ici" ? "comparaison.manqueIci" : `comparaison.manque.${n}`) };
      if (c.mieux && Array.isArray(c.mieux)) return { lignes: [], phrase: [c.mieux.length ? T("comparaison.mieux", { durees: `${enumerer(c.mieux)} min` }) : "", c.moins.length ? T("comparaison.moins", { durees: `${enumerer(c.moins)} min` }) : ""].filter(Boolean).join(" ") || T("comparaison.pareil") };
      if (!c.apres?.mediane) return { lignes: [], phrase: "" };
      return { lignes: [[ici, valeur(c.unite, c.apres.mediane)], [avant, valeur(c.unite, c.avant.mediane)]], phrase: T(c.net ? "comparaison.net" : "comparaison.pasNet") };
    }

    /* ---------- Le dessin ---------- */
    /** Trois dates sous un nuage : le départ, le milieu, la fin. Au-delà d'un an, le mois ne suffit plus. */
    function reperesDates(de, a) {
      const long = a - de > 80 * JOUR, forme = !long ? { day: "numeric", month: "short" } : a - de > 330 * JOUR ? { month: "short", year: "2-digit" } : { month: "short" };
      return a > de ? [de, (de + a) / 2, a].map((t) => ({ t, texte: jourDe(t, forme) })) : [{ t: de, texte: jourDe(de) }];
    }
    const troisSemaines = (debuts) => [0, Math.floor((debuts.length - 1) / 2), debuts.length - 1].filter((i, k, tous) => tous.indexOf(i) === k).map((index) => ({ index, texte: jourDe(deCle(debuts[index])) }));
    /** Une réponse devient { forme, ...ce qu'il faut pour la dessiner }. Le PDF lit la même chose. null : rien à dessiner. */
    function modele(r, { now = Date.now(), cycles = [] } = {}) {
      const d = r.dessin, sport = r.sport || null;
      if (!d) return null;
      const u = uniteDe(d.unite, sport), format = (v) => valeur(u, v, d.echelle), bref = (v) => court(u, v, d.echelle);
      if (d.barres) return { forme: "charge", barres: d.barres, bande: d.bande, format: (v) => nb(v), libelles: d.barres.map((b) => T("unites.semaine", { date: jourDe(deCle(b.debut)) })), dits: d.barres.map((b) => [b.partielle && b.valeur ? T("unites.partielle", { valeur: nb(b.valeur) }) : nb(b.valeur), b.encours ? T("unites.encours") : ""].filter(Boolean).join(", ")), reperes: troisSemaines(d.barres.map((b) => b.debut)) };
      if (d.semaines) {
        const dit = (s) => { const jours = s.jours.filter((j) => j?.ids.length), min = jours.reduce((n, j) => n + j.minutes, 0); return jours.length ? [T("unites.jours", { n: jours.length }), min ? dureeMin(min) : ""].filter(Boolean).join(", ") : T("unites.aucunJour"); };
        // Avant la première séance, il n'y a rien à montrer : le dessin garde alors six mois au moins.
        const vues = d.semaines.slice(Math.max(0, Math.min(d.semaines.findIndex((s) => s.jours.some(Boolean)), d.semaines.length - 26)));
        return { forme: "annee", semaines: vues, libelles: vues.map((s) => T("unites.semaine", { date: jourDe(deCle(s.debut)) })), valeurs: vues.map(dit), reperes: troisSemaines(vues.map((s) => s.debut)) };
      }
      if (d.axe) {
        const xs = [...new Set(d.series.flatMap((s) => s.points.map((p) => p.x)))].sort((a, b) => a - b), dire = (x) => (d.axe === "pente" ? T("unites.pourcent", { n: nb(x) }) : dureeMin(x)), n = r.semaines;
        if (!xs.length) return null;
        return { forme: "courbes", xs, mieux: d.mieux, unite: u, format, court: bref, libelles: xs.map(dire), series: d.series.map((s) => ({ nom: T(`comparaison.${s.cle === "avant" ? "avant" : "ici"}.${n}`), valeurs: xs.map((x) => s.points.find((p) => p.x === x)?.v ?? null) })), reperes: [0, Math.floor((xs.length - 1) / 2), xs.length - 1].filter((i, k, t) => t.indexOf(i) === k).map((index) => ({ index, texte: dire(xs[index]) })) };
      }
      if (d.niveaux) return { forme: "parts", lignes: d.niveaux.slice(0, 8).map((x) => ({ nom: x.label, valeur: x.reussites, texte: nb(x.reussites), dit: T("unites.passages", { n: x.reussites }) })), toutes: d.niveaux.map((x) => ({ nom: x.label, texte: T("unites.passages", { n: x.reussites }) })) };
      if (d.totaux) return { forme: "parts", lignes: d.lignes.map((m, i) => ({ nom: muscle(m), valeur: d.totaux[i], texte: nb(d.totaux[i]) })).filter((l, i) => d.lignes[i] !== "corps" || l.valeur).sort((a, b) => b.valeur - a.valeur) };
      if (d.parts) return { forme: "parts", lignes: d.parts.slice(0, 6).map((p) => ({ nom: accents(p.type), valeur: p.minutes, texte: dureeMin(p.minutes) })), toutes: d.parts.map((p) => ({ nom: accents(p.type), texte: `${dureeMin(p.minutes)}, ${h.valeur("seances", p.seances)}` })) };
      if (d.jours && d.cases) return { forme: "barres", valeurs: d.jours.map((j) => j.seances), libelles: SEPT.map((k) => T(`jours.${k}`)), dits: d.jours.map((j) => [h.valeur("seances", j.seances), j.minutes ? dureeMin(j.minutes) : "", j.prevues ? T("unites.prevues", j) : ""].filter(Boolean).join(", ")), format: nb, ici: r.valeurs.egaux.length > 1 ? -1 : r.valeurs.jour, reperes: [0, 3, 6].map((index) => ({ index, texte: T(`joursCourts.${index}`) })) };
      if (d.avant && d.apres) return { forme: "groupes", mieux: d.mieux || "haut", format, groupes: [["avantCycle", d.avant], [d.contre === "pendant" ? "pendantCycle" : "apresCycle", d.apres]].filter(([, g]) => g.n).map(([cle, g]) => ({ nom: T(`graphiques.${cle}`), valeurs: g.points.map((p) => p.v), mediane: g.mediane, q1: g.q1, q3: g.q3 })) };
      if (d.groupes) return { forme: "groupes", mieux: u.startsWith("min/") ? "bas" : "haut", format, groupes: d.groupes.map((g) => ({ nom: groupe(d.x, g.cle), valeurs: g.points.map((p) => p.v), mediane: g.mediane, q1: g.q1, q3: g.q3 })) };
      if (r.id === "nage" && r.valeurs?.series >= 3) return { forme: "ligne", valeurs: d.series.map((s) => s.v / 60), inverse: true, unite: u, format, court: bref, libelles: d.series.map((s, k) => `${k + 1}. ${nb(s.m)} m`), reperes: [{ index: 0, texte: "1" }, { index: d.series.length - 1, texte: nb(d.series.length) }] };
      if (!d.points?.length) return null;
      if (r.id === "sommeil" || r.forme === "nuage" && r.id === "composer") {
        const ux = r.id === "sommeil" ? "/5" : uniteDe(d.uniteX, sport), uy = r.id === "sommeil" ? "/10" : u;
        return { forme: "croise", points: d.points, nomX: T(`composer.mesures.${d.x}`), nomY: T(`composer.mesures.${d.y}`), uniteX: ux, unite: uy, formatX: (v) => valeur(ux, v, d.echelle), formatY: (v) => valeur(uy, v, d.echelle), courtX: (v) => court(ux, v, d.echelle), courtY: (v) => court(uy, v, d.echelle), axes: T("graphiques.axes", { x: T(`composer.mesures.${d.x}`), y: T(`composer.mesures.${d.y}`) }) };
      }
      const de = d.points[0].t, a = Math.max(Number(new Date(now)), d.points[d.points.length - 1].t);
      return { forme: "nuage", points: d.points, mediane: d.mediane || [], bande: d.bande, de, a, mieux: d.mieux || (u.startsWith("min/") ? "bas" : "haut"), unite: u, format, court: bref, libelles: d.points.map((p) => jourDe(p.t)), reperes: reperesDates(de, a), jalons: r.id === "composer" ? [] : cycles.map((c) => ({ t: deCle(c.start), texte: c.title })).slice(-2) };
    }
    /** Toutes les valeurs d'un dessin, une par ligne : la feuille « Toutes les valeurs » et le PDF. */
    const rangs = (r, options) => lignesDe(r, options).map(([nom, valeur]) => [nom && nom[0].toUpperCase() + nom.slice(1), valeur]);
    function lignesDe(r, options) {
      const m = modele(r, options);
      if (!m) return [];
      if (m.forme === "parts") return (m.toutes || m.lignes).map((l) => [l.nom, l.dit || l.texte]);
      if (m.forme === "groupes") return m.groupes.map((g) => [g.nom, `${m.format(g.mediane)}, ${h.valeur("seances", g.valeurs.length)}`]);
      if (m.forme === "croise") return [...m.points].sort((a, b) => a.x - b.x || a.y - b.y).map((p) => [m.formatX(p.x), m.formatY(p.y)]);
      if (m.forme === "nuage") return m.points.map((p, k) => [m.libelles[k], m.format(p.v)]).reverse();
      if (m.forme === "courbes") return m.xs.map((_, k) => [m.libelles[k], [m.series[0].valeurs[k] === null ? "" : m.format(m.series[0].valeurs[k]), m.series[1] && m.series[1].valeurs[k] !== null ? T("graphiques.avant", { valeur: m.format(m.series[1].valeurs[k]) }) : ""].filter(Boolean).join(", ")]);
      if (m.forme === "charge") return m.libelles.map((l, k) => [l, m.dits[k]]).reverse();
      if (m.forme === "ligne") return m.valeurs.map((v, k) => [m.libelles[k], m.format(v)]);
      if (m.forme === "barres") return m.libelles.map((l, k) => [l, m.dits[k]]);
      return m.libelles.map((l, k) => [l, m.valeurs[k]]).reverse();
    }
    const nomAnalyse = (id) => T(`analyses.${id}.nom`);
    /** Comment lire le dessin, quand un point, une case ou une bande demande un mot. */
    function points(r) {
      const m = modele(r);
      return m?.forme === "nuage" ? T(m.bande ? "base.points" : "base.pointsSeuls") : m?.forme === "groupes" ? T("base.groupes") : m?.forme === "croise" && r.id !== "sommeil" ? T("base.pointsSeuls") : "";
    }

    /* ---------- Ce qu'une analyse laisse choisir ---------- */
    const nomEchelle = (cle) => cle.split("|").filter(Boolean).join(", "), seances = (n) => h.valeur("seances", n);
    /** Une entrée par choix : { id, libelle, titre, options: [{ id, libelle, note }], actif }. Un seul choix possible n'en est pas un. */
    function choix(r, { cycles = [], cycle = "" } = {}) {
      const d = r.dessin || {}, o = [], ajouter = (id, liste, x) => { if (liste?.length > 1) o.push({ id, ...x() }); };
      if (r.id === "force") {
        ajouter("exercice", d.exercices, () => ({ libelle: d.choix.nom, titre: T("options.choisirExercice"), options: d.exercices.map((x) => ({ id: x.cle, libelle: x.nom, note: x.variante || "" })), actif: d.choix.exercice }));
        ajouter("reps", d.reps, () => ({ libelle: T("options.reps", { n: d.choix.reps }), titre: T("options.choisirReps"), options: d.reps.map((x) => ({ id: String(x.reps), libelle: T("options.reps", { n: x.reps }), note: seances(x.n) })), actif: String(d.choix.reps) }));
      }
      if (r.id === "efforts") ajouter("mesure", d.mesures, () => ({ libelle: T(`options.${d.mesure}`), titre: T("options.choisirMesure"), options: d.mesures.map((x) => ({ id: x, libelle: T(`options.${x}`) })), actif: d.mesure }));
      if (r.id === "cotations") ajouter("echelle", d.echelles, () => ({ libelle: nomEchelle(d.echelle), titre: T("options.choisirEchelle"), options: d.echelles.map((x) => ({ id: x.cle, libelle: nomEchelle(x.cle), note: seances(x.n) })), actif: d.echelle }));
      if (r.id === "nage") ajouter("seance", d.seancesDetaillees, () => ({ libelle: jourDe(d.seancesDetaillees.find((s) => s.id === d.seance).date), titre: T("options.choisirSeance"), options: [...d.seancesDetaillees].reverse().map((x) => ({ id: x.id, libelle: jourDe(x.date, { day: "numeric", month: "long", year: "numeric" }) })), actif: d.seance }));
      if (r.id === "cycle") {
        const la = cycles.find((c) => c.id === cycle) || cycles[0];
        ajouter("cycle", cycles, () => ({ libelle: la.title, titre: T("options.choisirCycle"), options: cycles.map((x) => ({ id: x.id, libelle: x.title, note: T("bilan.du", { du: jourDe(deCle(x.start)), au: jourDe(deCle(x.end)) }) })), actif: la.id }));
        ajouter("contre", d.contres, () => ({ libelle: T(`options.contre.${d.contre}`), titre: T("options.choisirContre"), options: d.contres.map((x) => ({ id: x, libelle: T(`options.contre.${x}`) })), actif: d.contre }));
      }
      return o;
    }
    /** Les choix suivants, une fois celui-ci fait. Un autre exercice a ses propres répétitions. */
    const choisir = (options, id, valeur_) => ({ ...options, [id]: id === "reps" ? Number(valeur_) : valeur_, ...(id === "exercice" ? { reps: undefined } : {}) });

    /* ---------- Composer ---------- */
    const nomMesure = (x) => (L().MESURES.includes(x) ? T(`composer.mesures.${x}`) : T(`composer.groupes.${x}`));
    const nomPropose = (def) => (def.x === "temps" ? T("composer.nomTemps", { y: nomMesure(def.y) }) : T("composer.nomPropose", { y: nomMesure(def.y), x: h.minuscule(nomMesure(def.x)) }));
    /** Les champs d'une composition, dans l'ordre : la mesure, selon quoi, puis les filtres. Même forme que choix(), avec « rempli » pour un
        filtre posé et « sport » pour une option qui a son dessin. Un croisement impossible reste choisissable : l'écran dit pourquoi il ne dit rien. */
    function champs(def, { sports = [], terrains = [], cycles = [] } = {}) {
      const f = def.filtres, tous = (cle) => ({ id: "", libelle: T(`composer.${cle}`) }), jour = Number.isInteger(f.jour);
      return [
        { id: "y", nom: T("composer.mesure"), libelle: nomMesure(def.y), titre: T("composer.quoi"), options: L().MESURES.filter((m) => m !== "sommeil").map((m) => ({ id: m, libelle: nomMesure(m) })), actif: def.y },
        { id: "x", nom: T("composer.selon"), libelle: nomMesure(def.x), titre: T("composer.contreQuoi"), options: [...L().REGROUPEMENTS, ...L().MESURES].filter((m) => m !== def.y).map((m) => ({ id: m, libelle: nomMesure(m) })), actif: def.x },
        { id: "sport", libelle: f.sport ? h.sport(f.sport) : T("composer.sport"), titre: T("choisirSport"), options: [tous("sport"), ...sports.map((s) => ({ id: s, libelle: h.sport(s), sport: s }))], actif: f.sport || "", rempli: Boolean(f.sport) },
        { id: "semaines", libelle: T(`periodes.${def.semaines}`), titre: T("choisirPeriode"), options: L().PERIODES.map((n) => ({ id: String(n), libelle: T(`periodes.${n}`) })), actif: String(def.semaines), rempli: false },
        { id: "duree", libelle: f.duree ? T(`composer.durees.${f.duree}`) : T("composer.duree"), titre: T("composer.choisirDuree"), options: [tous("duree"), ...L().DUREES.map((d) => ({ id: d, libelle: T(`composer.durees.${d}`) }))], actif: f.duree || "", rempli: Boolean(f.duree) },
        ...(terrains.length || f.terrain ? [{ id: "terrain", libelle: f.terrain ? accents(f.terrain) : T("composer.terrain"), titre: T("composer.choisirTerrain"), options: [tous("terrain"), ...terrains.map((t) => ({ id: t, libelle: accents(t) }))], actif: f.terrain || "", rempli: Boolean(f.terrain) }] : []),
        ...(cycles.length || f.cycle ? [{ id: "cycle", libelle: cycles.find((c) => c.id === f.cycle)?.title || T("composer.cycle"), titre: T("composer.choisirCycle"), options: [tous("cycle"), ...cycles.map((c) => ({ id: c.id, libelle: c.title }))], actif: f.cycle || "", rempli: Boolean(f.cycle) }] : []),
        { id: "jour", libelle: jour ? T(`jours.${f.jour}`) : T("composer.jour"), titre: T("composer.choisirJour"), options: [tous("jour"), ...SEPT.map((n) => ({ id: String(n), libelle: T(`jours.${n}`) }))], actif: jour ? String(f.jour) : "", rempli: jour },
      ];
    }
    /** La composition, une fois ce champ choisi. « » retire un filtre. */
    function remplir(def, id, valeur_) {
      if (id === "x" || id === "y") return { ...def, [id]: valeur_ };
      if (id === "semaines") return { ...def, semaines: Number(valeur_) };
      const filtres = { ...def.filtres };
      if (valeur_ === "") delete filtres[id]; else filtres[id] = id === "jour" ? Number(valeur_) : valeur_;
      return { ...def, filtres };
    }

    return { valeur, court, ecart, uniteDe, dire, question, modele, rangs, groupe, nomAnalyse, points, choix, choisir, nomMesure, nomPropose, champs, remplir, jourDe, reperesDates, accents };
  }

  root.TitanLaboMotsCommuns = { creer };
  if (typeof module !== "undefined") module.exports = root.TitanLaboMotsCommuns;
})(typeof window === "undefined" ? globalThis : window);
