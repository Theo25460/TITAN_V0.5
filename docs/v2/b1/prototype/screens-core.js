/* TITAN B1 — écrans : QG, Mes pas, Séance (catalogue complet), GPS LIVE, fin et retour après séance, cap sportif, retour après absence.
   Données d'exemple synthétiques (data.js). Chaque texte reprend le vocabulaire de docs/v131/vocabulaire.md. */
(function () {
  "use strict";
  const B1 = window.B1;
  const { ic, sp, esc, nf } = B1;
  const X = () => B1.data;
  const st = () => B1.state;
  const wide = () => B1.isWide();
  const neuf = () => st().acct === "neuf";
  const invite = () => st().acct === "invite";
  const off = () => st().cond === "offline";
  const A = (p) => B1.asset(p);
  B1.screens = B1.screens || {};

  /* ---------- Petits composants ---------- */
  const syncLine = () => {
    const c = st().cond;
    if (c === "offline") return `<div class="sync warn" role="status">${ic("offline", "sm")}<span><b>Hors ligne.</b> ${X().pending.detail}</span></div>`;
    if (c === "erreur") return `<div class="sync err" role="alert">${ic("alert", "sm")}<span><b>Synchronisation impossible.</b> Tes séances sont gardées ici.</span><button class="lnk">Réessayer</button></div>`;
    if (invite()) return `<div class="sync">${ic("phone", "sm")}<span><b>Mode découverte</b> : tes séances restent sur cet appareil.</span><button class="lnk">Créer un compte</button></div>`;
    return "";
  };
  B1.syncLine = syncLine;

  const stepsBlock = () => {
    const s = X().steps;
    if (st().cond === "chargement") return `<div class="steps" aria-busy="true"><div class="skel" style="height:44px;width:60%"></div><div class="skel" style="height:8px;grid-column:1/-1"></div></div>`;
    if (neuf() || invite() || st().cond === "vide") {
      return `<button class="steps" data-go="pas"><div><div class="metric"><span class="k">Pas du jour</span><span class="v" style="font-size:24px;font-weight:700">Aucune source active</span></div>
        <span class="prov">${invite() ? "Le compteur TITAN marche sans compte, sur ce téléphone." : "Compteur du téléphone ou Santé Connect. Facultatif : les pas ne donnent ni XP ni crédit."}</span></div><span class="lnk">Compter mes pas ${ic("chevron", "sm")}</span></button>`;
    }
    const pct = Math.min(100, Math.round((s.today / s.goal) * 100));
    const stale = off();
    return `<button class="steps" data-go="pas" aria-label="Pas du jour : ${nf(s.today)} sur un objectif de ${nf(s.goal)}. Source ${s.source}, ${stale ? "dernière lecture il y a 2 h" : s.fresh}. Ouvrir Mes pas.">
      <div class="metric"><span class="k">Pas du jour</span><span class="v">${nf(s.today)}<small>/ ${nf(s.goal)}</small></span></div>
      <span class="chev">${ic("chevron")}</span>
      <div class="goal"><div class="bar"><i style="width:${pct}%"></i></div>
        <div class="row"><span class="prov ${stale ? "stale" : ""}"><span class="src">${s.source}</span> · ${stale ? "dernière lecture il y a 2 h" : s.fresh}</span><span>≈ ${(s.today * 0.00075).toFixed(1).replace(".", ",")} km estimés</span></div></div></button>`;
  };
  B1.stepsBlock = stepsBlock;

  const pulse = () => {
    const w = X().week;
    return `<div class="pulse" role="img" aria-label="Cette semaine : 2 jours actifs sur 3 visés. Lundi course à pied 41 min, mercredi musculation 50 min, vendredi séance prévue.">${w.days.map((d, i) => {
      let cell = "";
      if (d.s) cell = `<i class="c" style="background:${B1.famColor(d.s)};opacity:${d.m > 45 ? 0.78 : 0.56}"></i>`;
      else if (d.plan) cell = `<i class="c plan" title="${esc(d.label)}"></i>`;
      else if (i < w.todayIndex) cell = `<i class="c rest"></i>`;
      else cell = `<i class="c" style="background:var(--bg-2)"></i>`;
      return `<div class="d ${i === w.todayIndex ? "today" : ""}">${cell}<span>${d.d}</span></div>`;
    }).join("")}</div>`;
  };
  B1.pulse = pulse;

  const ident = (compact) => {
    const m = B1.me();
    return `<div class="ident"><img class="crest" src="${A(m.crest)}" alt="Blason du rang ${m.rank}">
      <div class="goal xp"><div class="row"><b style="color:var(--tx)">Niveau ${m.level} · ${m.rank}</b><span class="fig">${nf(m.xp)} / ${nf(m.xpNext)} XP</span></div><div class="bar"><i style="width:${Math.round((m.xp / m.xpNext) * 100)}%"></i></div></div></div>`;
  };
  B1.ident = ident;

  const actRow = (s, sel) => `<button class="act" data-go="journal-detail" data-sel="${s.id}" ${sel === s.id ? 'aria-current="true"' : ""}>
    <span class="g" style="color:${B1.famColor(s.sport)}">${sp(s.sport)}</span>
    <span class="n">${esc(s.name)}</span>
    <span class="f"><b>${s.fig}${s.unit ? `<small style="font-size:14px;margin-left:2px">${s.unit}</small>` : ""}</b><span>${s.st === "dup" ? "" : s.xp ? `+${s.xp} XP` : ""}</span></span>
    <span class="d">${esc(s.when)} · ${esc(s.src)} ${s.st === "dup" ? '<span class="tag warn">Doublon possible</span>' : ""}${s.st === "pending" ? '<span class="tag warn">En attente d’envoi</span>' : ""}</span></button>`;
  B1.actRow = actRow;

  /* ---------- Action dominante du QG (une seule) ---------- */
  function qgAction() {
    const c = st().cond;
    if (c === "actif") return `<section class="slab live" aria-labelledby="live-t" data-space="seance">
        <h2 id="live-t" class="ttl" style="font-size:22px">Sortie en cours · Course à pied</h2>
        <p><b class="fig" style="font-size:22px;color:var(--tx)">32:10</b> en mouvement · <b class="fig" style="font-size:22px;color:var(--tx)">5,12 km</b> · enregistrement actif, écran verrouillé possible</p>
        <div class="acts"><button class="btn rec" data-go="live">${ic("play", "sm")}Revenir à la sortie</button></div></section>`;
    if (c === "finnc") return `<section class="slab alert" aria-labelledby="fin-t">
        <h2 id="fin-t" class="ttl" style="font-size:22px">Ta sortie de ce matin n’est pas encore enregistrée</h2>
        <p>Course à pied · 8,42 km · terminée à 07:58. Rien n’est compté tant que tu ne l’as pas vérifiée.</p>
        <div class="acts"><button class="btn rec" data-go="fin">Vérifier et enregistrer</button></div></section>`;
    if (neuf() || invite()) return `<section class="slab cut" aria-labelledby="first-t">
        <h2 id="first-t" class="ttl">Ta première séance</h2>
        <p>Choisis ton sport et note l’essentiel : une minute suffit.</p>
        <div class="acts"><button class="btn ink" data-go="seance">${ic("plus", "sm")}Enregistrer ma séance</button></div></section>`;
    const suivi = st().role === "suivi";
    return `<section class="slab cut" aria-labelledby="act-t">
      <h2 id="act-t" class="ttl">${suivi ? "Séance proposée par ton coach" : "Encore 1 jour actif pour tenir ta semaine"}</h2>
      <p>${suivi ? "Vendredi · Fractionné 6 × 800 m · Course à pied. Tu peux l’accepter, la déplacer ou la décliner." : "2 jours actifs sur 3. Une séance courte compte autant qu’une longue."}</p>
      <div class="acts">${suivi ? `<button class="btn ink" data-go="suivis">Voir la proposition</button>` : `<button class="btn ink" data-go="sport-sheet" data-sel="muscu_gym">${ic("plus", "sm")}Musculation en salle</button><button class="lnk inkl" data-go="seance">Autre sport</button>`}</div></section>`;
  }

  /* ---------- QG ---------- */
  B1.screens.qg = () => {
    const m = B1.me();
    const c = st().cond;
    const archB = st().arch === "B";
    if (c === "erreur" && !wide()) {/* l'erreur ne masque jamais l'action d'enregistrer */}
    const greet = `<div class="over"><div class="ttl" style="font-size:26px;line-height:1.1">${neuf() || invite() ? "Bienvenue" : `Bonsoir, ${m.name}`}</div>
      <div class="quiet small" style="color:#d7dde1">${neuf() || invite() ? "Tes séances, ta progression et une aventure facultative." : `Mercredi 2 décembre · la vallée de l’Aube, chapitre 3/9`}</div></div>`;
    const adv = neuf() || invite()
      ? `<button class="row" data-go="aventure">${ic("compass")}<span><span class="t">L’aventure (facultative)</span><br><span class="s">Quatre mondes que tes séances font avancer. Rien à faire de plus que ton sport.</span></span><span class="end">${ic("chevron", "sm")}</span></button>`
      : `<button class="row" data-go="aventure" data-space="aventure">${ic("compass")}<span><span class="t">${archB ? "Aventure · " : ""}Chapitre 3/9 · Le carnet du passeur</span><br><span class="s">1 jour actif sur 2 · encore 1 jour pour allumer la balise</span></span><span class="end">${ic("chevron", "sm")}</span></button>`;
    const comm = neuf() || invite() || c === "vide"
      ? `<button class="row" data-go="communaute" data-space="cercle">${ic("userPlus")}<span><span class="t">Ajoute un ami</span><br><span class="s">${invite() ? "Avec un compte : code ami, défis, Grande Cordée." : `Ton code ami : ${m.code}`}</span></span><span class="end">${ic("chevron", "sm")}</span></button>`
      : `<button class="row" data-go="communaute" data-space="cercle">${ic("group")}<span><span class="t">Léa t’invite dans sa Grande Cordée</span><br><span class="s">« Route de l’Aube » · 14 jours · + 1 demande d’ami</span></span><span class="end"><span class="tag" style="background:var(--corail);color:#2a0b02">2</span>${ic("chevron", "sm")}</span></button>`;
    const last = neuf() || invite() ? "" : `<section class="sec"><header><h2 class="ttl">Dernière séance</h2><button class="lnk" data-go="journal">Journal ${ic("chevron", "sm")}</button></header>${actRow(X().sessions[0])}</section>`;
    const weekSec = neuf() || invite() ? "" : `<section class="sec"><header><h2 class="ttl">Cette semaine</h2><button class="lnk" data-go="progres">Progrès ${ic("chevron", "sm")}</button></header>
      ${pulse()}<p class="faint" style="margin:8px 0 0"><b class="fig" style="font-size:18px;color:var(--tx)">2/3</b> jours actifs · <b class="fig" style="font-size:18px;color:var(--tx)">1 h 31</b> · <b class="fig" style="font-size:18px;color:var(--cy)">+641 XP</b> confirmés · vendredi : séance prévue</p></section>`;
    const doors = `<section class="sec"><header><h2 class="ttl">Autour de ta pratique</h2></header>
      ${adv}${comm}
      <button class="row" data-go="boutique">${ic("sparkle")}<span><span class="t">Atelier</span><br><span class="s">${m.credits ? `${nf(m.credits)} crédits à dépenser · cadres, ambiances, cartes` : "Cadres, ambiances et cartes, avec les crédits que tes séances rapportent"}</span></span><span class="end">${ic("chevron", "sm")}</span></button>
      <button class="row" data-go="fonctions">${ic("search")}<span><span class="t">Toutes les fonctions</span><br><span class="s">Objectifs, parcours, exports, sources, coaching…</span></span><span class="end">${ic("chevron", "sm")}</span></button></section>`;
    const identLine = neuf() || invite() ? "" : `<div style="margin:6px 0 4px">${ident()}</div>`;

    if (wide()) {
      return { html: `${B1.webtop("QG", "")}<div class="art short"><img src="${A("assets/renaissance/valley.webp")}" alt="">${greet}</div>
        <div class="content"><div class="cols c2">
          <div>${syncLine()}${stepsBlock()}<div style="margin-top:14px">${qgAction()}</div>${weekSec}</div>
          <div>${identLine}${doors}${last}</div>
        </div></div>` };
    }
    return { html: `${B1.topbar("QG", { onArt: true })}<div class="art short"><img src="${A("assets/renaissance/valley-small.webp")}" alt="">${greet}</div>
      <div class="content">${identLine}${syncLine() ? `<div style="margin:8px 0">${syncLine()}</div>` : ""}${stepsBlock()}<div style="margin-top:14px">${qgAction()}</div>${weekSec}${doors}${last}</div>` };
  };

  /* ---------- Mes pas ---------- */
  B1.screens.pas = () => {
    const s = X().steps;
    const max = Math.max(...s.week.filter(Boolean));
    const bars = `<div role="img" aria-label="Pas des 7 derniers jours ; dimanche sans donnée." style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px;align-items:end;height:120px;margin-top:8px">${s.week.map((v, i) => `<div style="display:grid;gap:4px;justify-items:center;align-self:end"><span class="fig faint" style="font-size:12px">${v ? (v / 1000).toFixed(1).replace(".", ",") + " k" : "—"}</span><i style="display:block;width:100%;height:${v ? Math.round((v / max) * 84) : 2}px;border-radius:3px;background:${v ? (v >= s.goal ? "var(--tx)" : "var(--bg-4)") : "var(--tx-4)"}"></i><span class="faint" style="font-size:12px">${s.days[i]}</span></div>`).join("")}</div>`;
    const html = `${wide() ? B1.webtop("Mes pas") : B1.topbar("Mes pas", { back: "qg" })}<div class="content">
      ${neuf() ? `<div class="state"><h3>Pas encore de pas</h3><p>Active le compteur de ce téléphone ou relie Santé Connect. Les pas ne créent ni séance ni récompense.</p></div>` : `${stepsBlock()}`}
      <section class="sec"><header><h2 class="ttl">Objectif</h2></header><div class="chips">${[5000, 8000, 10000, 12000].map((g) => `<button class="fchip" aria-pressed="${g === s.goal}">${nf(g)}</button>`).join("")}<button class="fchip">Sans objectif</button></div><p class="note">L’objectif reste sur ce téléphone.</p></section>
      <section class="sec"><header><h2 class="ttl">7 derniers jours</h2><span class="faint">moyenne 30 j : 7 140</span></header>${neuf() ? `<p class="quiet">Pas encore d’historique.</p>` : bars}</section>
      <section class="sec"><header><h2 class="ttl">D’où viennent les pas</h2></header>
        <div class="row">${ic("phone")}<span><span class="t">Compteur TITAN</span><br><span class="s">Ce téléphone · reste sur l’appareil</span></span><span class="end">Activé</span></div>
        <div class="row">${ic("heart")}<span><span class="t">Santé Connect</span><br><span class="s">Relu toutes les 30 min au plus · dernière lecture ${s.fresh}</span></span><span class="end">${ic("chevron", "sm")}</span></div>
        <div class="row">${ic("cloud")}<span><span class="t">Garmin</span><br><span class="s">Totaux quotidiens vérifiés par le serveur, si la connexion est ouverte</span></span><span class="end">${ic("chevron", "sm")}</span></div>
        <p class="note">Si deux sources comptent la même journée, TITAN garde la plus élevée sans les additionner. Les pas ne créent ni séance ni récompense.</p></section>
      <section class="sec"><header><h2 class="ttl">Les Sentiers du Titan</h2></header><button class="row" data-go="aventure">${ic("route")}<span><span class="t">48 210 pas confirmés vers La première lueur</span><br><span class="s">Pas Santé Connect ou Garmin, autorisés séparément</span></span><span class="end">${ic("chevron", "sm")}</span></button></section>
    </div>`;
    return { html };
  };

  /* ---------- Séance : catalogue complet, recherche, trois intentions ---------- */
  const GPS_IDS = ["running", "trail", "walking", "hiking", "nordic_walk", "cycling", "cycling_road", "mountain_bike", "gravel", "skating", "roller", "ski_touring", "cross_country_skiing", "kayak", "rowing", "paddle", "open_water_swimming", "orienteering"];
  // Vérité produit : js/core/gps-engine.js (isGpsSport, 29 sports). Repli local seulement si le moteur n'est pas chargé.
  const isGps = (id) => (window.TitanGpsEngine ? window.TitanGpsEngine.isGpsSport(id) : GPS_IDS.includes(id));
  B1.isGps = isGps;

  function search(q) {
    if (B1.searchB1) return B1.searchB1(q, { limit: 40 });
    return window.TitanSports ? window.TitanSports.search(q, { limit: 40 }) : [];
  }
  const famLabel = (f) => (window.TitanSports ? window.TitanSports.FAMILY_LABEL[f] : f);
  const modes = (id) => {
    const g = isGps(id);
    return [ "Saisir", g ? "Direct GPS" : "Direct chrono", g ? "GPX" : "" ].filter(Boolean).join(" · ");
  };

  B1.screens.seance = () => {
    const q = st().q;
    const active = st().cond === "actif";
    const fam = st().sel && st().sel.startsWith("fam:") ? st().sel.slice(4) : "";
    const filt = st().sel === "gps" ? "gps" : st().sel === "nogps" ? "nogps" : "";
    let results = "";
    if (q || fam || filt) {
      let rows = q ? search(q) : (window.TitanSports ? window.TitanSports.all() : []);
      if (fam) rows = rows.filter((r) => r.family === fam);
      if (filt) rows = rows.filter((r) => (filt === "gps" ? isGps(r.id) : !isGps(r.id)));
      if (!q) rows.sort((a, b) => a.label.localeCompare(b.label, "fr"));
      results = `<section class="sec" aria-live="polite"><header><h2 class="ttl">${rows.length ? `${rows.length} sport${rows.length > 1 ? "s" : ""}${q ? ` pour « ${esc(q)} »` : ""}` : `Aucun sport pour « ${esc(q)} »`}</h2>${q || fam || filt ? `<button class="lnk" data-go="seance">Effacer</button>` : ""}</header>
        ${rows.length ? rows.slice(0, wide() ? 40 : 24).map((r) => `<button class="act" data-go="sport-sheet" data-sel="${r.id}"><span class="g" style="color:var(--fam-${r.family})">${sp(r.id)}</span><span class="n">${esc(r.label)}${r.fuzzy ? ' <span class="tag">orthographe proche</span>' : ""}</span><span class="f"><span>${ic("chevron", "sm")}</span></span><span class="d">${famLabel(r.family)} · ${modes(r.id)}</span></button>`).join("") + (rows.length > (wide() ? 40 : 24) ? `<p class="note">Affine la recherche ou choisis une famille pour voir les ${rows.length - (wide() ? 40 : 24)} autres.</p>` : "")
          : `<div class="state"><p>Vérifie l’orthographe, essaie un mot plus court (« vélo », « nage ») ou parcours les cinq familles : les 260 sports y sont.</p><div class="chips">${["endurance", "force", "technique", "jeu", "mobilite"].map((f) => `<button class="fchip" data-go="seance" data-sel="fam:${f}">${famLabel(f)}</button>`).join("")}</div><p class="note">Ton sport n’y est pas ? Choisis le plus proche et précise-le en note ; signale-le depuis l’Aide.</p></div>`}
      </section>`;
    }
    const counts = { endurance: 106, force: 23, technique: 44, jeu: 81, mobilite: 6 };
    const fav = X().favourites;
    const field = `<div class="field" data-space="seance">${wide() ? "" : `<h1 class="ttl" style="font-size:22px;margin-bottom:10px">Qu’as-tu fait ?</h1>`}
      <div class="field-ink"><label class="search" role="search">${ic("search")}<span class="sr">Rechercher parmi 260 sports</span><input id="sq" value="${esc(q)}" placeholder="Chercher parmi 260 sports…" autocomplete="off" enterkeyhint="search"></label></div></div>`;
    const activeSlab = active ? `<section class="slab live" style="margin-top:16px" data-space="seance"><h2 class="ttl" style="font-size:20px">Une sortie est en cours</h2><p>Course à pied · 32:10 en mouvement. Reprends-la ou termine-la avant d’en démarrer une autre ; tu peux toujours saisir une séance passée.</p><div class="acts"><button class="btn rec" data-go="live">Revenir à la sortie</button></div></section>` : "";
    const filters = `<div class="chips scroll" role="group" aria-label="Familles et filtres" style="margin-top:12px">${["endurance", "force", "technique", "jeu", "mobilite"].map((f) => `<button class="fchip" aria-pressed="${fam === f}" data-go="seance" data-sel="fam:${f}"><svg viewBox="0 0 24 24" style="color:var(--fam-${f})">${(window.TITAN_SPORT_ICONS || {})["family-" + f] || ""}</svg>${famLabel(f)} <span class="faint">${counts[f]}</span></button>`).join("")}<button class="fchip" aria-pressed="${filt === "gps"}" data-go="seance" data-sel="gps">${ic("route", "sm")}Avec GPS</button><button class="fchip" aria-pressed="${filt === "nogps"}" data-go="seance" data-sel="nogps">Sans GPS</button></div>`;
    const home = q || fam || filt ? "" : `
      <section class="sec" style="margin-top:16px"><header><h2 class="ttl">Mes sports</h2><button class="lnk">Modifier</button></header><div class="chips">${fav.map((id) => `<button class="fchip" data-go="sport-sheet" data-sel="${id}"><span style="color:var(--fam-${window.TitanSports ? window.TitanSports.familyOf(id) : "endurance"})">${sp(id).replace("<svg", '<svg style="width:18px;height:18px"')}</span>${esc(window.TitanSports ? window.TitanSports.label(id) : id)}</button>`).join("")}</div><p class="note">Épingle jusqu’à 5 sports ; les 260 restent dans la recherche.</p></section>
      ${wide() ? "" : `<section class="sec"><header><h2 class="ttl">Parcourir les 260 sports</h2></header>${filters}</section>`}
      <section class="sec"><header><h2 class="ttl">Refaire</h2></header>
        ${X().routines.map((r) => `<button class="row">${ic("copy")}<span><span class="t">Routine · ${esc(r.name)}</span><br><span class="s">${esc(r.sub)}</span></span><span class="end">${ic("chevron", "sm")}</span></button>`).join("")}
        <button class="row" data-go="sport-sheet" data-sel="running">${ic("restore")}<span><span class="t">Course à pied · lundi</span><br><span class="s">8,42 km · reprend les mesures, à la date d’aujourd’hui</span></span><span class="end">${ic("chevron", "sm")}</span></button></section>
      <section class="sec"><header><h2 class="ttl">Autres façons d’enregistrer</h2></header>
        <button class="row" ${active ? "disabled aria-disabled=\"true\"" : 'data-go="gps-pre"'}>${ic("route")}<span><span class="t">Sortie GPS</span><br><span class="s">${active ? "Indisponible : une sortie est déjà en cours" : "Course à pied · changer de sport au départ"}</span></span><span class="end">${ic("chevron", "sm")}</span></button>
        <button class="row" data-go="import">${ic("upload")}<span><span class="t">Importer un fichier GPX</span><br><span class="s">Ouvre directement le sélecteur de fichier</span></span><span class="end">${ic("chevron", "sm")}</span></button>
        <button class="row">${ic("cloud")}<span><span class="t">Depuis une montre ou Santé Connect</span><br><span class="s">Garmin, Santé Connect : ce qui arrive et quand</span></span><span class="end">${ic("chevron", "sm")}</span></button>
        <button class="row">${ic("pin")}<span><span class="t">Mes parcours et points</span><br><span class="s">Parcours à suivre, itinéraire, points utiles</span></span><span class="end">${ic("chevron", "sm")}</span></button>
        <button class="row">${ic("calendar")}<span><span class="t">Prévoir ma semaine</span><br><span class="s">Séances prévues, déplacer, lancer depuis le jour</span></span><span class="end">${ic("chevron", "sm")}</span></button>
        <p class="note">Hors ligne aussi : la séance est gardée sur ce téléphone puis envoyée automatiquement.</p></section>`;
    const html = wide()
      ? `${B1.webtop("Séance")}${field}<div class="content">${activeSlab}${results ? filters : ""}<div class="cols c2"><div>${results || home}</div><div>${results ? "" : `<section class="sec"><header><h2 class="ttl">Par famille</h2></header>${["endurance", "force", "technique", "jeu", "mobilite"].map((f) => `<button class="row" data-go="seance" data-sel="fam:${f}"><svg class="ico" viewBox="0 0 24 24" style="color:var(--fam-${f})">${(window.TITAN_SPORT_ICONS || {})["family-" + f] || ""}</svg><span><span class="t">${famLabel(f)}</span><br><span class="s">${counts[f]} sports</span></span><span class="end">${ic("chevron", "sm")}</span></button>`).join("")}<p class="note">Sur le Web : saisie, import GPX et planification. La sortie GPS en direct se fait dans l’application Android.</p></section>`}</div></div></div>`
      : `${field}<div class="content">${activeSlab}${results ? filters + results : home}</div>`;
    return {
      html, after: (root) => {
        const i = root.querySelector("#sq");
        if (!i) return;
        if (st().q && !st().capture) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
        let t; i.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => B1.go("seance", { q: i.value, keepScroll: true }), 120); });
      },
    };
  };

  /* Feuille d'un sport : les trois intentions selon le sport, sans imposer le GPS */
  B1.screens["sport-sheet"] = () => {
    const id = st().sel || "running";
    const T = window.TitanSports;
    const label = T ? T.label(id) : id;
    const g = isGps(id);
    const active = st().cond === "actif";
    const base = B1.screens.seance().html;
    const sheet = `<div class="scrim" data-go="seance"></div><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh-t" data-space="seance"><div class="grab"></div>
      <div style="display:flex;gap:12px;align-items:center"><span style="color:var(--fam-${T ? T.familyOf(id) : "endurance"});width:36px">${sp(id).replace("<svg", '<svg style="width:32px;height:32px;fill:none;stroke:currentColor;stroke-width:1.65"')}</span><div><h2 id="sh-t" class="ttl" style="margin:0;font-size:22px">${esc(label)}</h2><span class="faint">${famLabel(T ? T.familyOf(id) : "")} · ${T ? T.FORMS[T.formOf(id)].label : ""}</span></div><button class="btn ghost" style="margin-left:auto;min-height:44px;padding:0 12px" aria-label="Épingler dans Mes sports">${ic("star", "sm")}Épingler</button></div>
      <div style="display:grid;gap:8px;margin-top:16px">
        <button class="btn rec block" data-go="sport-sheet" data-sel="${id}">${ic("edit", "sm")}Saisir ma séance</button>
        <button class="btn ghost block" ${active ? "disabled" : `data-go="${g ? "gps-pre" : "live"}"`}>${ic(g ? "route" : "timer", "sm")}${g ? "Démarrer en direct avec le GPS" : "Démarrer en direct · chrono, sans GPS"}</button>
        ${g ? `<button class="btn ghost block" data-go="import">${ic("upload", "sm")}Importer un fichier GPX</button>` : ""}
      </div>
      ${active ? `<p class="note">Une sortie est déjà en cours : le direct est indisponible jusqu’à sa fin. La saisie reste possible.</p>` : ""}
      <p class="note">${g ? "Le formulaire garde toutes les mesures du sport : distance, temps en mouvement et total, dénivelé, fractions, ressenti, notes." : `Le formulaire garde toutes les mesures de ${esc(label)} : ${T && T.formOf(id) === "strength" ? "exercices, séries, charges, RIR" : T && T.formOf(id) === "climbing" ? "voies ou blocs, cotations, essais" : "durée, intensité, mesures propres au sport"}, ressenti, notes.`}</p></div>`;
    return { html: base + sheet };
  };

  /* ---------- GPS : avant départ ---------- */
  B1.screens["gps-pre"] = () => {
    const html = `${B1.topbar("Sortie GPS", { back: "seance" })}<div class="content" data-space="seance">
      <button class="row" data-go="sport-sheet" data-sel="running"><span style="color:var(--fam-endurance)">${sp("running").replace("<svg", '<svg class="ico"')}</span><span><span class="t">Course à pied</span><br><span class="s">Ton dernier sport GPS · changer</span></span><span class="end">${ic("chevron", "sm")}</span></button>
      <div class="map" style="height:180px;margin-top:12px">${B1.mapSvg({ me: true, trace: false, acc: st().cond === "faible" ? 40 : 14 })}<span class="gpsstate ${st().cond === "faible" ? "weak" : ""}"><i></i>${st().cond === "faible" ? "Signal moyen (± 22 m)" : "Signal GPS (± 6 m)"}</span><span class="attrib">fond neutre · aucune carte téléchargée</span></div>
      <button class="row">${ic("route")}<span><span class="t">Parcours à suivre</span><br><span class="s">Aucun · choisir dans Mes parcours</span></span><span class="end">${ic("chevron", "sm")}</span></button>
      <button class="row">${ic("target")}<span><span class="t">Objectif</span><br><span class="s">Aucun</span></span><span class="end">${ic("chevron", "sm")}</span></button>
      <button class="row">${ic("timer")}<span><span class="t">Séance structurée</span><br><span class="s">Aucune</span></span><span class="end">${ic("chevron", "sm")}</span></button>
      <button class="row">${ic("settings")}<span><span class="t">Réglages</span><br><span class="s">Pause automatique activée · vue Compteur</span></span><span class="end">${ic("chevron", "sm")}</span></button>
      <details style="margin-top:12px"><summary class="lnk" style="cursor:pointer">Pourquoi TITAN demande ta position</summary><p class="quiet small">Seulement pendant une sortie que tu démarres, avec une notification visible. La trace reste sur ce téléphone puis rejoint ta bibliothèque privée quand tu enregistres. L’enregistrement continue écran verrouillé.</p></details>
      <div style="position:sticky;bottom:96px;margin-top:20px"><button class="btn rec block" style="min-height:64px;font-size:19px" data-go="live">${ic("play")}Démarrer</button></div>
      <button class="lnk" style="margin-top:4px" data-go="sport-sheet" data-sel="running">Saisir la séance à la main</button>
    </div>`;
    return { html };
  };

  /* Carte schématique : la vraie carte est le fond configuré par le produit (désactivé par défaut) ou un fond neutre */
  B1.mapSvg = ({ me = false, trace = true, back = false, dev = false, acc = 0 } = {}) => `<svg viewBox="0 0 400 220" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${trace ? "Trace de la sortie sur fond neutre" : "Position actuelle"}">
    <rect width="400" height="220" fill="#10161c"/>
    <g stroke="#1e2731" stroke-width="10" fill="none" stroke-linecap="round"><path d="M-10 60 C80 70 140 30 220 50 S360 90 420 70"/><path d="M60 230 C90 160 120 140 170 120 S260 120 300 -10"/><path d="M-10 170 C100 175 230 190 420 160"/></g>
    ${trace ? `<path d="M70 190 C90 150 120 140 160 122 S230 110 262 86 S300 60 330 66" fill="none" stroke="${back ? "#d7f25a" : "#3dd9e8"}" stroke-width="5" stroke-linecap="round"/>` : ""}
    ${dev ? `<path d="M262 86 L300 112" stroke="#f0a24a" stroke-width="4" stroke-dasharray="6 6"/>` : ""}
    ${trace ? `<circle cx="70" cy="190" r="6" fill="#090c10" stroke="#f1f3ef" stroke-width="3"/>` : ""}
    ${acc ? `<circle cx="200" cy="110" r="${acc}" fill="rgba(61,217,232,.14)" stroke="rgba(61,217,232,.55)" stroke-width="1.5"/>` : ""}
    ${me ? `<circle cx="${trace ? 330 : 200}" cy="${trace ? 66 : 110}" r="9" fill="#f1f3ef" stroke="#090c10" stroke-width="3"/>` : ""}
  </svg>`;

  /* ---------- GPS LIVE : contrôles d'une main, lisibles au soleil ---------- */
  B1.screens.live = () => {
    const c = st().cond;
    const paused = c === "pause";
    const noFix = c === "perdu" || c === "faible";
    // Un seul emplacement d'état, de hauteur fixe : un message n'insère jamais de ligne et ne déplace pas les chiffres pendant la course.
    const stat = c === "faible" ? ["warn", "alert", "Signal faible (± 38 m) : position non utilisée."]
      : c === "perdu" ? ["err", "alert", "Signal GPS perdu : la distance attend une position fiable."]
      : c === "offline" ? ["warn", "offline", "Hors ligne : l’enregistrement continue sur ce téléphone."]
      : c === "deviation" ? ["warn", "route", "Tu t’écartes du parcours de 120 m. Il reprend à 300 m au nord-est."]
      : paused ? ["warn", "pause", "En pause depuis 4:12 · hors temps en mouvement"]
      : c === "arret" ? ["warn", "clock", "À l’arrêt depuis 0:42 · le chrono attend"]
      : ["ok", "check", "Pause automatique activée"];
    const gpsCol = c === "perdu" ? "var(--err)" : c === "faible" ? "var(--warn)" : "#f1f3ef";
    const html = `<div class="live" data-space="seance"><div class="lhead"><span style="color:${paused ? "var(--warn)" : noFix ? "#f1f3ef" : "var(--signal)"}">${paused ? "En pause" : noFix ? "● Sans position" : "● Enregistrement"}</span>
        <span class="gps" style="color:${gpsCol};box-shadow:inset 0 0 0 1.5px ${noFix ? gpsCol : "transparent"}">${ic("pin", "sm")}${c === "perdu" ? "GPS perdu" : c === "faible" ? "GPS ± 38 m" : "GPS ± 6 m"}</span></div><div class="lsport">Course à pied</div>
      <div class="big"><div class="k">Temps en mouvement</div><div class="v">32:10</div></div>
      <div class="lstat ${stat[0]}" role="status">${ic(stat[1], "sm")}<span>${stat[2]}</span></div>
      <div class="grid2"><div><div class="v ${noFix ? "frozen" : ""}">5,12</div><div class="k">Distance · km${noFix ? " · figée" : ""}</div></div><div><div class="v ${noFix ? "frozen" : ""}">${noFix ? "—" : "6'17\""}</div><div class="k">Allure · /km</div></div>
        <div><div class="v">36:48</div><div class="k">Temps total</div></div><div><div class="v">4:38</div><div class="k">À l’arrêt · 3 arrêts</div></div></div>
      <div class="seg" role="tablist" aria-label="Vue" style="margin:auto 16px 0;background:#111"><button role="tab" aria-selected="true">Compteur</button><button role="tab" aria-selected="false">Carte</button><button role="tab" aria-selected="false">Mixte</button></div>
      <div class="ctrls" style="margin-top:8px">${paused ? `<button class="btn ghost" data-go="fin" style="background:#1a222c">${ic("stop")}Terminer</button><button class="btn rec" data-go="live" data-cond="normal">${ic("play")}Reprendre</button>` : `<button class="btn ghost" style="background:#1a222c" data-go="fin">${ic("stop")}Terminer</button><button class="btn rec" data-go="live" data-cond="pause">${ic("pause")}Pause</button>`}</div>
      <p class="small" style="margin:0 16px 12px;color:#aeb7bd">Terminer demande une confirmation. Rien n’est enregistré sans ta vérification.</p></div>`;
    return { html, immersive: true };
  };

  /* ---------- Fin de sortie : vérifier avant d'enregistrer ---------- */
  B1.screens.fin = () => {
    const html = `${B1.topbar("Vérifier ta sortie", { back: "live" })}<div class="content" data-space="seance">
      <div class="map" style="height:200px">${B1.mapSvg({})}<span class="attrib">fond neutre</span></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:14px">
        <div class="metric"><span class="v">8,42<small>km</small></span><span class="k">Distance</span></div>
        <div class="metric"><span class="v">41:02</span><span class="k">En mouvement</span></div>
        <div class="metric"><span class="v">44:30</span><span class="k">Temps total</span></div>
        <div class="metric"><span class="v">4'52"<small>/km</small></span><span class="k">Allure en mouvement</span></div></div>
      <section class="sec"><header><h2 class="ttl">Détail du temps</h2></header>
        <table class="data"><tbody><tr><td>En mouvement</td><td class="num">41:02</td></tr><tr><td>À l’arrêt · 3 arrêts, le plus long 1:40</td><td class="num">3:28</td></tr><tr><td>En pause</td><td class="num">0:00</td></tr><tr><td>Sans position fiable</td><td class="num">0:00</td></tr><tr><td><b>Temps total</b></td><td class="num">44:30</td></tr></tbody></table>
        <p class="note">Pause automatique activée : la durée de la séance est ton temps en mouvement. Les arrêts sont mesurés à part.</p></section>
      <div class="acts" style="margin-top:16px"><button class="btn ghost">${ic("download", "sm")}Exporter la trace GPX</button><button class="lnk" style="color:var(--err)">Abandonner cette séance…</button></div>
    </div><div class="endbar"><button class="btn rec block" data-go="resultat">Enregistrer la séance</button></div>`;
    // Flux LIVE → fin : pas de barre d'onglets, on ne peut pas partir sans décider
    return { html, immersive: true };
  };

  /* ---------- Retour après séance : résultat confirmé, progression, prochaine étape ---------- */
  B1.screens.resultat = () => {
    const pend = off();
    const html = `${B1.topbar("Séance enregistrée", { back: "qg" })}<div class="content">
      <section class="slab" data-space="seance" style="margin-top:8px"><span class="small" style="font-weight:700">Course à pied · aujourd’hui</span><h2 class="ttl" style="font-size:44px;font-stretch:62%;font-weight:300">8,42 km</h2><p>41:02 en mouvement · 44:30 au total · 4'52"/km</p></section>
      ${pend ? `<div class="sync warn" style="margin-top:12px">${ic("offline", "sm")}<span><b>Gardée sur ce téléphone.</b> L’XP, la semaine et le chapitre seront confirmés par le serveur à l’envoi.</span></div>`
        : `<section class="sec"><header><h2 class="ttl">Ce que ta séance a fait avancer</h2></header>
        <div class="row" style="grid-template-columns:28px 1fr auto"><span style="color:var(--cy)">${ic("bolt")}</span><span><span class="t" style="color:var(--cy)">+312 XP confirmés</span><br><span class="s">Niveau 7 · 1 850 → 2 162 / 6 275 XP</span><span class="climb" role="img" aria-label="La barre de niveau passe de 29 % à 34 %"><i style="width:29%"></i><b style="left:29%;width:5%"></b></span></span><span></span></div>
        <div class="row" style="grid-template-columns:28px 1fr auto">${ic("calendar")}<span><span class="t">Semaine tenue : 3/3 jours actifs</span><br><span class="s">+50 crédits pour la semaine tenue</span></span><span></span></div>
        <div class="row" style="grid-template-columns:28px 1fr auto" data-space="aventure">${ic("compass")}<span><span class="t">Chapitre 3/9 : 2/2 jours actifs</span><br><span class="s">La balise peut être allumée</span></span><span></span></div></section>
      <section class="sec"><header><h2 class="ttl">Prochaine étape</h2></header><p class="quiet" style="margin:0 0 12px">Allume la balise du chapitre 3 : l’insigne et le titre « Conteur » rejoignent ta collection, et le chapitre 4 s’ouvre.</p>
        <div style="display:grid;gap:8px"><button class="btn pri block" data-space="aventure" data-go="aventure">Allumer la balise</button><button class="btn ghost block" data-go="qg">Retour au QG</button></div></section>`}
      <p class="note">Partager en Moment, corriger ou exporter : depuis la séance dans le Journal.</p></div>`;
    return { html };
  };

  /* ---------- Cap sportif facultatif (après la première action utile) ---------- */
  B1.screens.cap = () => {
    // La feuille suit la première séance : on la pose sur le QG d'un compte neuf, jamais sur un compte riche
    const prev = st().acct; st().acct = "neuf"; const base = B1.screens.qg().html; st().acct = prev;
    const sheet = `<div class="scrim" data-go="qg"></div><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="cap-t"><div class="grab"></div>
      <h2 id="cap-t" class="ttl" style="margin:0 0 4px;font-size:22px">Ta première séance est enregistrée</h2>
      <p class="quiet" style="margin:0 0 12px">Veux-tu te donner un cap ? Facultatif, modifiable à tout moment dans Progrès › Objectifs.</p>
      <fieldset style="border:0;padding:0;margin:0 0 12px"><legend class="t" style="font-weight:700;margin-bottom:6px">Ton sport principal</legend><div class="chips"><button class="fchip" aria-pressed="true">Course à pied</button><button class="fchip">Autre sport…</button></div></fieldset>
      <fieldset style="border:0;padding:0;margin:0 0 12px"><legend style="font-weight:700;margin-bottom:6px">Ta cadence : jours actifs par semaine</legend><div class="chips">${[1, 2, 3, 4, 5, 6, 7].map((n) => `<button class="fchip" aria-pressed="${n === 3}" style="min-width:44px;justify-content:center">${n}</button>`).join("")}</div><p class="note" style="margin-top:6px">Une semaine en pause ne compte ni pour ni contre.</p></fieldset>
      <fieldset style="border:0;padding:0;margin:0 0 16px"><legend style="font-weight:700;margin-bottom:6px">Un objectif daté (facultatif)</legend><button class="row" style="min-height:48px">${ic("target")}<span><span class="t">Ajouter un objectif</span><br><span class="s">Séances, minutes ou kilomètres sur la période de ton choix</span></span><span class="end">${ic("chevron", "sm")}</span></button></fieldset>
      <div style="display:grid;grid-template-columns:1fr 1.4fr;gap:8px"><button class="btn ghost" data-go="qg">Plus tard</button><button class="btn pri" data-go="qg">Garder ce cap</button></div></div>`;
    return { html: base + sheet };
  };

  /* ---------- Retour après une absence : reprise simple, rien n'est perdu ---------- */
  B1.screens.retour = () => {
    const m = B1.me();
    const html = `${B1.topbar("QG", { onArt: true })}<div class="art"><img src="${A("assets/renaissance/valley-small.webp")}" alt=""><div class="over"><div class="ttl" style="font-size:26px">Content de te revoir, ${m.name}</div></div></div>
      <div class="content">${ident()}${stepsBlock()}
      <section class="slab cut" style="margin-top:14px"><h2 class="ttl">Reprendre, à ton rythme</h2><p>Dernière séance il y a 23 jours. Rien n’est perdu : ton niveau, tes crédits et le chapitre 3 t’attendent. Une séance courte compte autant qu’une longue.</p>
        <div class="acts"><button class="btn ink" data-go="sport-sheet" data-sel="running">${ic("plus", "sm")}Course à pied</button><button class="lnk inkl" data-go="seance">Autre sport</button></div></section>
      <section class="sec"><header><h2 class="ttl">Pendant ton absence</h2></header>
        <div class="row">${ic("calendar")}<span><span class="t">Ta cadence reste de 3 jours</span><br><span class="s">Les semaines sans séance ne comptent ni pour ni contre</span></span><span class="end"><button class="lnk">Ajuster</button></span></div>
        <div class="row" data-space="cercle">${ic("group")}<span><span class="t">Léa et Max ont partagé 4 Moments</span><br><span class="s">Ta Grande Cordée s’est terminée : 3 camps atteints ensemble</span></span><span class="end">${ic("chevron", "sm")}</span></div></section></div>`;
    return { html };
  };

  B1.screens.import = () => ({ html: `${B1.topbar("Importer un GPX", { back: "seance" })}<div class="content"><div class="state"><h3>Sélecteur de fichier ouvert</h3><p>L’intention « Importer » ouvre directement le sélecteur Android (ici simulé). Après le choix : aperçu de la trace, sport détecté modifiable, mesures pré-remplies, doublon signalé avant l’enregistrement. Le formulaire manuel reste accessible.</p><button class="btn ghost" data-go="seance">Annuler</button></div></div>` });
})();
