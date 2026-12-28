/* TITAN · Le Carnet et les Rencontres, deux pages de l'Aventure (HUMAN DESIGN III, lot L5). Le Carnet garde ce qui est vécu : le grade,
   les balises allumées et leurs histoires, les personnages croisés, puis une ligne par collection. Aucune condition ici : la mission est
   sur la carte. Les Rencontres rassemblent les récits facultatifs avec tous leurs gestes (aventure-rpg.js, aventure-retour.js,
   aventure-indices.js, aventure-chroniques.js). Rien n'est lu au serveur avant l'ouverture de la page. */
(function (root) {
  "use strict";
  const UI = root.TitanUI, K = root.TitanCarte;
  const { esc, ecrire, icone, bouton, rangee } = UI;
  const T = (cle, v) => UI.texte(`aventure.${cle}`, v);
  const F = () => root.TitanFormat, C = () => root.TitanCodex, SP = () => root.TitanSports, P = () => root.TitanProgress;
  const compte = () => root.state?.user?.id || "";
  const visiteur = () => String(compte()).startsWith("guest_");
  const drapeau = (cle) => root.titanFlags?.enabled?.(cle, false) === true;
  const logs = () => root.TitanData?.logs?.() || [];
  const jourMois = (d) => new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  const ETAPES = [1, 10, 25, 50, 100, 200, 365, 500, 1000], HEURES = [10, 25, 50, 100, 250, 500, 1000];

  /* ---------- Ce que le serveur dit en plus, lu à l'ouverture du Carnet ---------- */
  let lu = "", titres = [], monde = "", s = null, choisir = () => {};
  async function lire() {
    const id = compte();
    if (!id || visiteur() || lu === id || !root.navigator.onLine) return;
    lu = id;
    void root.TitanSeason?.refresh();
    void root.TitanFactions?.refresh();
    void root.TitanPantheon?.refresh();
    try {
      const { data, error } = await root.titanClient.rpc("titan_expedition_titles");
      if (compte() !== id) return;
      if (!error && Array.isArray(data)) { titres = data; suivre(); }
    } catch { if (compte() === id) lu = ""; }
  }
  const suivre = () => root.dispatchEvent(new CustomEvent("titan:carnet-updated"));
  const rencontrePrete = () => Boolean(root.TitanRpgPanel?.pret?.() || root.TitanQuestPanel?.pret?.());
  /** Une rencontre prête ou une trouvaille pas encore vue (F25) met un point sur l'icône du Carnet. */
  const pret = () => rencontrePrete() || Boolean(root.TitanTrouvaillesLigne?.().neuf);

  /* ---------- La page ---------- */
  const visuel = (nom) => `<span class="sp">${icone(nom)}</span>`;
  const D = () => root.TitanCrest, ecusson = (rang, taille) => D().grade(rang.id, taille);
  function gradeHtml() {
    const g = root.TitanData.progression(), suivant = g.nextRank;
    return `<button type="button" class="cr-grade" data-carnet="grades"><span class="hors-ecran">${esc(T("carnetVue.grades"))}. </span>${ecusson(g.rank, 92)}<span class="c"><span class="t-titre">${ecrire(g.rank.name)}</span>
      <span class="t-secondaire">${ecrire(suivant ? T("carnetVue.niveau", { n: g.level, grade: suivant.name, suivant: suivant.level }) : T("carnetVue.niveauDernier", { n: g.level }))}</span>
      ${UI.barre({ valeur: g.xp, max: g.next, nom: T("carnetVue.xp", { n: F().number(g.xp), de: F().number(g.next), suivant: g.level + 1 }) })}</span></button>`;
  }
  const partie = (id) => s?.campaigns?.find((c) => c.id === id) || { id, chapter: 0 };
  function mondeHtml(w) {
    const p = partie(w.id), n = K.allumees(p);
    const ronds = Array.from({ length: 9 }, (_, i) => `<i${i < n ? ' class="fait"' : ""}>${D().signe(`${w.id}-${i + 1}`, { eteint: i >= n })}</i>`).join("");
    const dedans = `<span class="t-section">${ecrire(w.name)}</span><span class="t-secondaire">${ecrire(T("carnetVue.sur", { n, de: 9 }))}</span><span class="cr-ronds">${ronds}</span>`;
    return n ? `<button type="button" class="cr-recit" data-carnet="recit" data-recit="${w.id}" aria-label="${esc(T("carnetVue.histoires", { n, nom: w.name }))}">${dedans}</button>` : `<div class="cr-recit" data-recit="${w.id}">${dedans}</div>`;
  }
  /** Les gardiens rencontrés, puis les personnages que ton niveau a fait paraître. */
  function croises() {
    const niveau = root.TitanData.progression().level;
    return [
      ...C().worlds.filter((w) => partie(w.id).chapter >= 9).map((w) => ({ id: `guardian-${w.id}`, nom: w.guardian, mot: partie(w.id).chapter > 9 ? w.ending : w.chapters[8].story })),
      ...C().avatars.filter((a) => a.level <= niveau).map((a) => ({ id: a.id, nom: a.name, mot: a.role, personnage: true })),
    ];
  }
  const carte = (x) => `<button type="button" class="cr-visage" data-carnet="visage" data-visage="${x.id}"><img src="/assets/renaissance/${x.id}-s.webp" alt="" width="256" height="256" loading="lazy" decoding="async"><span class="t-etiquette">${ecrire(x.nom)}</span></button>`;

  /** Les lignes du bas : une par collection, seulement quand elle existe pour ce compte. */
  function lignes() {
    const inscrit = Boolean(compte()) && !visiteur(), r = root.TitanRpgPanel?.bilan?.(monde), saison = root.TitanSeason?.brief?.() || "", faction = root.TitanFactions?.mienne?.(), lieux = root.TitanJourneyPanel?.lire?.();
    const attend = rencontrePrete(), jeu = `${root.TitanPersonnageLigne?.() || ""}${root.TitanTrouvaillesLigne?.().html || ""}`;
    const rencontres = inscrit ? rangee({ visuel: visuel("compass"), titre: T("carnetVue.rencontres"), detail: attend ? "" : r?.actif ? T("carnetVue.rencontresFaites", { n: r.gardes }) : T("carnetVue.rencontresAide"), alerte: attend ? T("carnetVue.rencontrePrete") : "", href: "#rencontres", attrs: { "data-ligne": "rencontres" } }) : "";
    const bas = [
      attend ? "" : rencontres,
      inscrit && drapeau("screens.live") ? rangee({ visuel: visuel("mountain"), titre: T("carnetVue.camp"), detail: T("carnetVue.campAide"), href: "/seance-live?vue=camp", attrs: { "data-ligne": "camp" } }) : "",
      rangee({ visuel: visuel("medal"), titre: T("carnetVue.insignes"), complement: F().number(nombreInsignes()), action: true, attrs: { "data-carnet": "insignes", "data-ligne": "insignes" } }),
      root.TitanPantheon?.la?.() ? rangee({ visuel: visuel("star"), titre: T("carnetVue.distinctions"), detail: T("carnetVue.distinctionsAide"), action: true, attrs: { "data-carnet": "distinctions", "data-ligne": "distinctions" } }) : "",
      saison ? rangee({ visuel: visuel("calendar"), titre: T("carnetVue.saison"), detail: saison, action: true, attrs: { "data-carnet": "saison", "data-ligne": "saison" } }) : "",
      faction ? rangee({ visuel: visuel("flag"), titre: T("carnetVue.faction"), detail: faction.name, action: true, attrs: { "data-carnet": "faction", "data-ligne": "faction" } }) : "",
      lieux ? rangee({ visuel: visuel("pin"), titre: T("carnetVue.lieux"), complement: F().number(lieux.earned.length), action: true, attrs: { "data-ouvrir": "sentiers", "data-ligne": "lieux" } }) : "",
    ].join("");
    return { haut: `${attend ? rencontres : ""}${jeu}`, bas };
  }

  /** N5 : le personnage, le sac et l'histoire de l'Atlas, quand il est ouvert. */
  const atlasHtml = () => (root.TitanAtlasEtat?.ouvert() && root.TitanAtlasPage?.carnetHtml()) || "";
  function carnetHtml() {
    if (!s) return `<div class="cr-carnet">${UI.squelette({ nombre: 5 })}</div>`;
    const l = lignes(), gens = croises();
    return `<div class="cr-carnet">${gradeHtml()}${atlasHtml()}${l.haut ? `<div>${l.haut}</div>` : ""}${C().worlds.map(mondeHtml).join("")}
      ${gens.length ? `<h2 class="t-section">${ecrire(T("carnetVue.croises"))}</h2><div class="cr-visages">${gens.map(carte).join("")}</div>` : ""}
      <div data-lignes>${l.bas}</div>${visiteur() ? `<p class="t-secondaire">${ecrire(T("carnetVue.compte"))}</p>` : ""}</div>`;
  }

  /* ---------- Les Rencontres d'un monde ---------- */
  function rencontresHtml() {
    const vus = C().worlds.filter((w) => partie(w.id).chapter > 0);
    const autres = vus.length > 1 ? `<div class="puces" role="group" aria-label="${esc(T("mondes.titre"))}">${vus.map((w) => UI.filtre({ libelle: w.name, actif: w.id === monde, attrs: { "data-rencontres-monde": w.id } })).join("")}</div>` : "";
    return `<div class="cr-rencontres" data-monde="${esc(monde)}">${autres}
      <div data-rpg-host></div><div data-consequence-host></div><section id="indices" data-quest-host></section><section id="chroniques" data-chronicle-host hidden></section></div>`;
  }
  /** Les quatre panneaux gardent leurs gestes et leurs lectures ; ils se montent une fois par compte et par monde. */
  let monte = "";
  function monterRencontres(hote) {
    const cle = `${compte()}:${monde}`;
    if (monte === cle && hote.querySelector("[data-rpg-host]")) return;
    monte = cle;
    hote.innerHTML = rencontresHtml();
    const q = (x) => hote.querySelector(x);
    void root.TitanRpgPanel?.mount(q("[data-rpg-host]"), monde);
    void root.TitanConsequencePanel?.mount(q("[data-consequence-host]"), monde);
    void root.TitanQuestPanel?.mount(q("[data-quest-host]"), monde);
    void root.TitanChroniclePanel?.mount(q("[data-chronicle-host]"), monde);
  }

  let dessine = "";
  function dessiner(nom, hote, contexte) {
    ({ s, choisir } = contexte);
    monde = contexte.monde.id;
    if (nom === "rencontres") { if (s) monterRencontres(hote); else hote.innerHTML = UI.squelette({ nombre: 4 }); return; }
    void lire();
    const html = carnetHtml();
    if (dessine !== html || !hote.firstElementChild) {
      dessine = html;
      const actif = hote.contains(document.activeElement) ? document.activeElement.closest("[data-ligne], [data-recit], [data-visage], .cr-grade") : null;
      const cle = actif && ["ligne", "recit", "visage"].find((k) => actif.dataset[k]);
      hote.innerHTML = html;
      if (actif) hote.querySelector(cle ? `[data-${cle}="${CSS.escape(actif.dataset[cle])}"]` : ".cr-grade")?.focus({ preventScroll: true });
    }
    rafraichir();
    // Un lien a demandé une feuille (/adventure#distinctions) : elle s'ouvre dès que sa ligne existe.
    if (attendue && s && hote.querySelector(`[data-ligne="${attendue}"]`)) { const nom_ = attendue; attendue = ""; FEUILLES[nom_](); }
  }
  let attendue = "";

  /* ---------- Les feuilles ---------- */
  let feuille = null;
  function ouvrir(nom, titre, contenu) {
    feuille?.d.close();
    const html = contenu();
    const d = UI.feuille({ titre, contenu: `<div class="cr-feuille">${html}</div>`, espace: "aventure", surFermeture: () => { if (feuille?.d === d) feuille = null; } });
    d.classList.add("titan");
    d.dataset.feuille = nom;
    feuille = { nom, d, contenu, html };
    d.addEventListener("click", surClic);
    return d;
  }
  /** Une réponse du serveur arrive : la feuille ouverte se met à jour ; le focus reste dedans. */
  function rafraichir() {
    if (!feuille?.d.open) return;
    const html = feuille.contenu();
    if (html === feuille.html) return;
    if (!html) { feuille.d.close(); return; }
    feuille.html = html;
    const corps = feuille.d.querySelector(".cr-feuille"), dedans = corps.contains(document.activeElement);
    corps.innerHTML = html;
    if (dedans) feuille.d.querySelector("h2").focus({ preventScroll: true });
  }

  /** Les jalons du niveau : le serveur les date, chacun se lit sous le grade de son niveau. Ceux à venir ne se disent pas. */
  const jalons = (r) => (root.TitanJourneyPanel?.lire?.()?.careerEarned || []).filter((j) => root.TitanEffort.rank(j.level).id === r.id).map((j) =>
    `<div class="cr-jalon" data-jalon-niveau="${Number(j.level)}"><p class="t-ligne">${ecrire(j.title)}</p><p class="t-secondaire">${ecrire(`${T("grades.niveau", { n: j.level })}, ${jourMois(j.earnedAt)}`)}</p><p class="t-texte">${ecrire(j.description)}</p></div>`).join("");
  function grades() {
    const g = root.TitanData.progression(), rangs = root.TitanEffort.RANKS;
    return `<p class="t-secondaire">${ecrire(T("grades.xp", { n: F().number(Math.max(0, g.next - g.xp)), suivant: g.level + 1 }))}</p><div class="cr-grades">${rangs.map((r) => `<div data-grade-bloc>${rangee({
      visuel: `<span class="cr-ecusson${g.level >= r.level ? "" : " loin"}">${ecusson(r, 56)}</span>`, titre: r.name, detail: T("grades.niveau", { n: r.level }), complement: r.id === g.rank.id ? T("grades.ici") : g.level < r.level ? T("grades.encore", { n: r.level - g.level }) : "",
      attrs: { "data-grade": r.id, "aria-current": r.id === g.rank.id ? "true" : null },
    })}${jalons(r)}</div>`).join("")}</div>`;
  }

  /** Les histoires d'un monde : chaque balise allumée, sa date, ses séances, son texte ; puis ce que le monde a changé. */
  function recit(id) {
    const w = C().worlds.find((x) => x.id === id), n = K.allumees(partie(id));
    const toutes = [...(root.state?.history || []), ...(root.state?.archivedHistory || [])];
    const recus = (s?.rewards || []).filter((r) => r.world === id);
    const balises = w.chapters.slice(0, n).map((ch) => {
      const recu = recus.find((r) => r.chapter === ch.index);
      const seances = (recu?.source_ids || []).map((x) => ({ x, l: toutes.find((l) => String(l.id) === String(x) || l.client_event_id === x) })).map(({ x, l }) => `<a class="bt t p44" href="/journal?session=${encodeURIComponent(x)}">${ecrire(l ? `${SP().label(l.sport)}, ${new Date(l.date).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}` : T("feuilleBalise.seance"))}</a>`).join("");
      return `<article class="cr-histoire" data-histoire="${ch.index}"><p class="t-etiquette">${ecrire(T("recit.balise", { n: ch.index }))}</p><h3 class="t-section">${ecrire(ch.boss ? w.guardian : ch.name)}</h3>${recu?.earned_at ? `<p class="t-secondaire">${ecrire(T("feuilleBalise.date", { date: jourMois(recu.earned_at) }))}</p>` : ""}<p class="t-texte">${ecrire(ch.story)}</p>${seances ? `<div class="cr-seances">${seances}</div>` : ""}</article>`;
    }).join("");
    const scenes = (root.TitanJourney?.worldStory?.(s, id, compte())?.scenes || []).filter((x) => x.earnedAt);
    const eclats = (Array.isArray(s?.quest_rewards) ? s.quest_rewards : []).filter((r) => r.world === id && root.TitanCampaignQuests?.rewardName(r.quest_id));
    return `<img src="/assets/renaissance/${w.image}-small.webp" alt="" width="800" height="450" decoding="async">
      ${n === 9 ? `<div class="cr-sceau">${D().insigne(`${id}-9`, 88)}<div><p class="t-ligne">${ecrire(T("recit.complet"))}</p><p class="t-texte">${ecrire(w.ending)}</p></div></div>` : ""}${balises}
      ${scenes.length ? `<h3 class="t-section">${ecrire(T("recit.change"))}</h3><div data-monde-change>${scenes.map((x) => rangee({ visuel: visuel(x.icon), titre: x.name, detail: x.description })).join("")}</div>` : ""}
      ${eclats.length ? `<h3 class="t-section">${ecrire(T("recit.eclats"))}</h3><div data-eclats-gardes>${eclats.map((r) => rangee({ visuel: visuel("sparkle"), titre: root.TitanCampaignQuests.rewardName(r.quest_id), detail: T("recit.balise", { n: r.chapter }) })).join("")}</div>` : ""}`;
  }

  /* ---------- Les insignes ---------- */
  function etapes() {
    const liste = P()?.activeLogs(logs()) || [], heures = liste.reduce((t, l) => t + (P().minutesOf(l).minutes || 0), 0) / 60;
    const reglage = root.TitanData.cadenceSettings(), tenues = P() && reglage.target ? P().cadence(logs(), { target: reglage.target, pauses: reglage.pauses }).lifetimeHeld : 0;
    const records = (root.TitanInsights?.records?.(logs(), "all", Date.now()) || []).filter((r) => r.kind !== "duration").length;
    return { seances: ETAPES.filter((m) => liste.length >= m), h: HEURES.filter((m) => heures >= m), tenues, records, prochaine: ETAPES.find((m) => liste.length < m) };
  }
  const nombreInsignes = () => { const e = etapes(); return (s?.rewards || []).length + titres.length + e.seances.length + e.h.length; };
  /** Chaque insigne : son dessin, son nom, ce qui le désigne. */
  const pastilles = (liste) => `<ul class="cr-pastilles">${liste.map(([dessin, texte, attrs = {}]) => `<li${UI.attributs(attrs)}>${D().insigne(dessin, 88)}<span>${ecrire(texte)}</span></li>`).join("")}</ul>`;
  const bloc = (titre, liste, suite = "") => (liste.length ? `<h3 class="t-section">${ecrire(titre)}</h3>${pastilles(liste)}${suite}` : "");
  function insignes() {
    const e = etapes(), souvenirs = root.TitanPeriodicQuests?.get?.()?.souvenirs || {}, longues = root.TitanEndurance?.highlights(logs());
    const gagnes = (s?.rewards || []).slice().sort((a, b) => new Date(b.earned_at).getTime() - new Date(a.earned_at).getTime()).map((r) => [`${r.world}-${r.chapter}`, C().worlds.find((w) => w.id === r.world)?.chapters?.[r.chapter - 1]?.title || "", { "data-insigne": `${r.world}-${r.chapter}` }]).filter(([, t]) => t);
    const quetes = [[souvenirs.weeks, "semainesGagnees", "semaine"], [souvenirs.months, "mois", "mois"]].filter(([n]) => n > 0).map(([n, cle, dessin]) => [dessin, T(`insignes.${cle}`, { n })]);
    const html = bloc(T("insignes.aventure"), gagnes) + bloc(T("insignes.expedition"), titres.map((t) => ["expedition", `${t.title}, ${t.expedition}`])) + bloc(T("insignes.quetes"), quetes)
      + bloc(T("insignes.endurance"), (longues?.earned || []).map((x) => [root.TitanInsignes.cle(x.key), x.label, { "data-endurance": x.key }]), longues?.earned?.length ? bouton({ libelle: T("insignes.partager"), genre: "second", icone: "share", attrs: { "data-carnet": "exploit" } }) : "")
      + bloc(T("insignes.etapes"), [...e.seances.map((n) => [`seances-${n}`, T("insignes.seances", { n })]), ...e.h.map((n) => [`heures-${n}`, T("insignes.heures", { n })]), ...(e.tenues ? [["tenue", T("insignes.semaines", { n: e.tenues })]] : []), ...(e.records ? [["record", T("insignes.records", { n: e.records })]] : [])], e.prochaine ? `<p class="t-secondaire">${ecrire(T("insignes.prochain", { nom: T("insignes.seances", { n: e.prochaine }) }))}</p>` : "");
    return html ? `${html}${visiteur() ? "" : bouton({ libelle: T("insignes.porter"), genre: "texte", href: "/profile" })}` : `<p class="t-texte">${ecrire(T("insignes.vide"))}</p>`;
  }
  const chargerCarte = () => (root.TitanCard ? Promise.resolve() : new Promise((ok, non) => { const x = document.createElement("script"); x.src = "/js/app/card.js?v=300.4-v12"; x.onload = ok; x.onerror = non; document.head.append(x); }));
  /** La plus longue sortie en image : une seule séance, sans lieu ni tracé. */
  async function partagerExploit() {
    const h = root.TitanEndurance?.highlights(logs()), mieux = h?.earned?.[0], id = compte();
    if (!mieux) return;
    try {
      await chargerCarte();
      if (compte() !== id) return;
      await root.TitanCard.open({
        kind: "record", eyebrow: T("insignes.exploit"), title: T(`insignes.exploitType.${mieux.family}`), value: mieux.label, insigne: root.TitanInsignes.cle(mieux.key),
        detail: h.bests.distanceKm > 0 ? T("insignes.plusLongue", { n: F().distance(h.bests.distanceKm) }) : "", name: root.TitanCard.userName(), filename: "titan-exploit",
      });
    } catch { UI.message({ texte: T("insignes.image") }); }
  }

  function visage(id) {
    const x = croises().find((v) => v.id === id);
    if (!x) return;
    ouvrir("visage", x.nom, () => `<img class="grand" src="/assets/renaissance/${x.id}.webp" alt="" width="640" height="640" decoding="async"><p class="t-texte">${ecrire(x.mot)}</p>${x.personnage && !visiteur() ? bouton({ libelle: T("personnage.choisir"), genre: "second", href: "/boutique" }) : ""}`);
  }
  const FEUILLES = {
    grades: () => ouvrir("grades", T("grades.titre"), grades),
    recit: (b) => ouvrir("recit", C().worlds.find((w) => w.id === b.dataset.recit).name, () => recit(b.dataset.recit)),
    visage: (b) => visage(b.dataset.visage),
    insignes: () => ouvrir("insignes", T("insignes.titre"), insignes),
    exploit: () => void partagerExploit(),
    distinctions: () => ouvrir("distinctions", T("distinctions.titre"), () => root.TitanPantheon.html()),
    saison: () => ouvrir("saison", T("carnetVue.saison"), () => root.TitanSeason.html()),
    faction: () => ouvrir("faction", T("carnetVue.faction"), () => root.TitanFactions.html()),
  };
  function surClic(e) {
    const b = e.target instanceof Element ? e.target.closest("[data-carnet], [data-rencontres-monde]") : null;
    if (!b) return;
    if (b.dataset.rencontresMonde) choisir(b.dataset.rencontresMonde, "#rencontres");
    else FEUILLES[b.dataset.carnet]?.(b);
  }
  document.querySelector(".cr-main")?.addEventListener("click", surClic);
  root.addEventListener("titan:season-updated", suivre);
  // Rien d'un compte ne reste dans la page, pas même dans une feuille qui se ferme.
  root.addEventListener("titan:account-changing", () => { feuille?.d.querySelector(".cr-feuille").replaceChildren(); feuille?.d.close(); lu = ""; titres = []; monte = ""; attendue = ""; dessine = ""; s = null; });

  root.TitanCarnet = { dessiner, pret, arriver: (nom) => { attendue = nom; } };
})(window);
