/* TITAN B1 — écrans : Journal, Progrès, Records, Aventure, Communauté, Mes suivis, Atelier, Profil, Sources, Coach, Toutes les fonctions.
   Données d'exemple synthétiques. Les drapeaux fermés par défaut sont signalés ; aucune fonction n'est retirée. */
(function () {
  "use strict";
  const B1 = window.B1;
  const { ic, sp, esc, nf } = B1;
  const X = () => B1.data;
  const st = () => B1.state;
  const wide = () => B1.isWide();
  const neuf = () => st().acct === "neuf";
  const invite = () => st().acct === "invite";
  const cond = () => st().cond;
  const A = (p) => B1.asset(p);
  const S = B1.screens;

  const head = (title, back, actions = "") => (wide() ? B1.webtop(title, actions) : B1.topbar(title, { back, actions }));
  const seg = (items, cur, attr = "data-sel") => `<div class="seg" role="tablist">${items.map(([id, l, go]) => `<button role="tab" aria-selected="${cur === id}" data-go="${go}" ${attr}="${id}">${l}</button>`).join("")}</div>`;
  const loading = (n = 4) => `<div aria-busy="true" aria-label="Chargement">${Array.from({ length: n }, () => `<div class="skel" style="height:56px;margin:8px 0"></div>`).join("")}</div>`;
  const errorBlock = (what) => `<div class="state" role="alert"><h3>${what} ne s’affiche pas</h3><p>Le serveur ne répond pas. Rien n’est perdu : tes séances restent sur cet appareil.</p><div class="acts"><button class="btn ghost">${ic("restore", "sm")}Réessayer</button></div></div>`;
  // Les drapeaux ne sont jamais affichés dans l'interface : la liste vit dans B1_DESIGN_NAVIGATION.md § 3 et § 9.
  const flagTag = () => "";

  /* ======================= JOURNAL ======================= */
  // Architecture A : Journal est une destination ; Progrès y est un second onglet. Architecture B : Journal est un onglet de Progrès.
  const journalSeg = (cur) => st().arch === "A"
    ? seg([["journal", "Journal", "journal"], ["progres", "Progrès", "progres"]], cur, "data-x")
    : seg([["semaine", "Semaine", "progres"], ["journal", "Journal", "journal"], ["records", "Records", "records"], ["objectifs", "Objectifs", "progres"]], cur === "progres" ? "semaine" : cur, "data-x");

  const journalList = (selId) => {
    const c = cond();
    if (c === "chargement") return loading(6);
    if (c === "erreur") return errorBlock("Ton journal");
    if (neuf() || invite() || c === "vide") return `<div class="state"><h3>Ton journal est vide</h3><p>Chaque séance enregistrée arrive ici, avec sa source : saisie, GPS, montre, Santé Connect ou fichier GPX.</p><div class="acts"><button class="btn pri" data-space="seance" data-go="seance">${ic("plus", "sm")}Enregistrer une séance</button><button class="btn ghost" data-go="import">${ic("upload", "sm")}Importer un GPX</button></div></div>`;
    const pend = c === "offline" ? `<button class="row" style="border:0">${ic("cloudUp")}<span><span class="t">${X().pending.label}</span><br><span class="s">${X().pending.detail}</span></span><span class="end">${ic("chevron", "sm")}</span></button>` : "";
    return `${pend}<p class="faint" style="margin:8px 0 0">Décembre · 2 séances · 1 h 31</p>${X().sessions.slice(0, 2).map((s) => B1.actRow(s, selId)).join("")}
      <p class="faint" style="margin:16px 0 0">Novembre · 6 séances · 6 h 47</p>${X().sessions.slice(2).map((s) => B1.actRow(s, selId)).join("")}
      <p class="note">Le journal charge par mois : un historique de 10 000 séances défile sans attendre. La recherche porte sur tout l’historique.</p>`;
  };

  const journalSub = () => (neuf() || invite() || cond() === "vide" ? "Aucune séance pour l’instant" : "184 séances · 8 ce mois-ci · 1 à vérifier");
  const journalTools = () => `<div style="display:flex;gap:8px;margin-top:12px"><label class="search" style="flex:1" role="search">${ic("search")}<span class="sr">Rechercher dans le journal</span><input placeholder="Sport, lieu, note…" value=""></label><button class="iconbtn" aria-label="Filtres : sport, période, source, archivées" style="background:var(--bg-2)">${ic("filter")}</button></div>
    <div class="chips" style="margin-top:8px"><button class="fchip" aria-pressed="true">Tout</button><button class="fchip">Avec trace</button><button class="fchip">À vérifier <span class="tag warn">1</span></button><button class="fchip">Archivées</button></div>`;

  S.journal = () => {
    if (wide()) {
      const sel = st().sel || "s2";
      const showDetail = !(neuf() || invite() || ["vide", "chargement", "erreur"].includes(cond()));
      const tbl = showDetail ? `<div style="overflow-x:auto"><table class="data"><thead><tr><th>Date</th><th>Séance</th><th>Source</th><th style="text-align:right">Mesure</th><th style="text-align:right">XP</th></tr></thead><tbody>${X().sessions.map((s) => `<tr aria-selected="${s.id === sel}" data-go="journal" data-sel="${s.id}" style="cursor:pointer"><td class="faint">${esc(s.when)}</td><td><span style="display:inline-flex;gap:8px;align-items:center;font-weight:700"><span style="color:${B1.famColor(s.sport)};width:22px;display:inline-block">${sp(s.sport).replace("<svg", '<svg style="width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.65"')}</span>${esc(s.name)}</span></td><td>${esc(s.src)} ${s.st === "dup" ? '<span class="tag warn">${ic("alert", "sm")}Doublon possible</span>' : ""}</td><td class="num">${s.fig}${s.unit ? ` <small style="font-size:13px">${s.unit}</small>` : ""}</td><td class="num" style="color:var(--cy)">${s.xp ? "+" + s.xp : "—"}</td></tr>`).join("")}</tbody></table></div>` : journalList();
      return { html: `${B1.fieldHead("Journal", journalSub(), { actions: `<button class="btn ghost" data-go="import">${ic("upload", "sm")}Importer</button><button class="btn ghost">${ic("download", "sm")}Exporter</button>` })}<div class="content">${journalSeg("journal")}${journalTools()}
        <div class="cols split" style="margin-top:16px"><div>${tbl}</div><div>${showDetail ? detailBody(sel, true) : ""}</div></div></div>` };
    }
    return { html: `${B1.fieldHead("Journal", journalSub(), { actions: `<button class="iconbtn" data-go="import" aria-label="Importer un fichier GPX">${ic("upload")}</button>` })}<div class="content">${journalSeg("journal")}${journalTools()}${journalList()}</div>` };
  };

  function detailBody(id, inline) {
    const s = X().sessions.find((x) => x.id === id) || X().sessions[1];
    const dup = s.st === "dup";
    return `<div ${inline ? 'class="panel"' : ""}>
      <div style="display:flex;gap:12px;align-items:center"><span style="color:${B1.famColor(s.sport)};width:32px">${sp(s.sport).replace("<svg", '<svg style="width:30px;height:30px;fill:none;stroke:currentColor;stroke-width:1.65"')}</span><div><h2 class="ttl" style="margin:0;font-size:22px">${esc(s.name)}</h2><span class="faint">${esc(s.when)} · source : ${esc(s.src)}</span></div></div>
      ${dup ? `<div class="sync warn" style="margin-top:12px">${ic("alert", "sm")}<span><b>Doublon possible.</b> Une séance de la même journée existe déjà (Course à pied, mar. 25 nov., saisie). Celle-ci ne compte pas tant que tu n’as pas choisi.</span></div><div class="acts" style="margin-top:8px"><button class="btn ghost">Garder les deux</button><button class="btn ghost">Ignorer celle-ci</button></div>` : ""}
      ${s.trace ? `<div class="map" style="height:180px;margin-top:12px">${B1.mapSvg({})}<span class="attrib">fond neutre</span></div>` : ""}
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:14px"><div class="metric"><span class="v">${s.fig}${s.unit ? `<small>${s.unit}</small>` : ""}</span><span class="k">${s.unit === "km" ? "Distance" : s.unit === "m" ? "Distance nagée" : "Durée"}</span></div><div class="metric"><span class="v" style="color:var(--cy)">${s.xp ? "+" + s.xp : "—"}</span><span class="k">XP confirmés</span></div></div>
      <p class="quiet" style="margin:10px 0 0">${esc(s.sub)}</p>
      <div class="acts" style="margin-top:14px"><button class="btn ghost" data-go="journal-edit" data-sel="${s.id}">${ic("edit", "sm")}Corriger</button>${s.trace || s.src === "GPX importé" ? `<button class="btn ghost">${ic("download", "sm")}GPX</button>` : ""}<button class="btn ghost" data-space="cercle">${ic("share", "sm")}Partager en Moment</button><button class="iconbtn" aria-label="Plus : refaire, archiver, supprimer">${ic("more")}</button></div>
      <p class="note">Corriger recalcule l’XP de la séance côté serveur. Archiver la retire des listes sans rien effacer ; supprimer demande une confirmation.</p></div>`;
  }

  S["journal-detail"] = () => wide() ? S.journal() : { html: `${B1.topbar("Séance", { back: "journal" })}<div class="content">${detailBody(st().sel || "s2")}</div>` };

  S["journal-edit"] = () => {
    const s = X().sessions.find((x) => x.id === st().sel) || X().sessions[1];
    return { html: `${head("Corriger la séance", "journal-detail")}<div class="content" style="max-width:640px">
      <div class="row">${ic("calendar")}<span><span class="t">Date et heure</span><br><span class="s">${esc(s.when)}</span></span><span class="end">${ic("chevron", "sm")}</span></div>
      <div class="row"><span style="color:${B1.famColor(s.sport)}">${sp(s.sport).replace("<svg", '<svg class="ico"')}</span><span><span class="t">Sport</span><br><span class="s">${esc(s.name)} · changer de sport garde les mesures communes</span></span><span class="end">${ic("chevron", "sm")}</span></div>
      <div class="row">${ic("timer")}<span><span class="t">Mesures</span><br><span class="s">${esc(s.sub)}</span></span><span class="end">${ic("chevron", "sm")}</span></div>
      <div class="row">${ic("gauge")}<span><span class="t">Ressenti</span><br><span class="s">6/10</span></span><span class="end">${ic("chevron", "sm")}</span></div>
      <div class="row">${ic("edit")}<span><span class="t">Note</span><br><span class="s">Facultative · privée</span></span><span class="end">${ic("chevron", "sm")}</span></div>
      ${cond() === "offline" ? `<div class="sync warn" style="margin-top:12px">${ic("offline", "sm")}<span>Hors ligne : la correction est gardée ici et envoyée au retour du réseau.</span></div>` : ""}
      <div style="display:grid;grid-template-columns:1fr 1.4fr;gap:8px;margin-top:20px"><button class="btn ghost" data-go="journal-detail" data-sel="${s.id}">Annuler</button><button class="btn pri" data-space="progres" data-go="journal-detail" data-sel="${s.id}">Enregistrer la correction</button></div>
      <p class="note">Les séances importées gardent leur trace d’origine ; seules les mesures saisies se corrigent. Un coach ne peut jamais modifier ton journal.</p></div>` };
  };

  /* ======================= PROGRÈS ======================= */
  const progSeg = (cur) => st().arch === "A"
    ? `${seg([["journal", "Journal", "journal"], ["progres", "Progrès", "progres"]], "progres", "data-x")}<div class="chips scroll" style="margin-top:10px">${[["semaine", "Semaine"], ["records", "Records"], ["carriere", "Carrière"], ["objectifs", "Objectifs"], ["pas", "Pas"]].map(([k, l]) => `<button class="fchip" aria-pressed="${cur === k}" data-go="${k === "records" ? "records" : k === "pas" ? "pas" : "progres"}" data-sel="${k}">${l}</button>`).join("")}</div>`
    : `${seg([["semaine", "Semaine", "progres"], ["journal", "Journal", "journal"], ["records", "Records", "records"], ["carriere", "Carrière", "progres"], ["objectifs", "Objectifs", "progres"]], cur, "data-sel")}`;

  S.progres = () => {
    const tab = ["carriere", "objectifs"].includes(st().sel) ? st().sel : "semaine";
    const c = cond();
    let body;
    if (c === "chargement") body = loading(5);
    else if (c === "erreur") body = errorBlock("Ta progression");
    else if (neuf() || invite() || c === "vide") body = `<div class="state"><h3>Ta progression commence à la première séance</h3><p>Semaine, records, carrière et objectifs se remplissent à partir de ton journal. Rien à configurer.</p><div class="acts"><button class="btn pri" data-space="seance" data-go="seance">${ic("plus", "sm")}Enregistrer une séance</button></div></div>`;
    else if (tab === "semaine") body = `
      <section class="sec"><header><h2 class="ttl">Semaine du 30 nov.</h2><span class="faint">cadence : 3 jours</span></header>${B1.pulse()}
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:14px"><div class="metric"><span class="v">2<small>/3</small></span><span class="k">Jours actifs</span></div><div class="metric"><span class="v">1 h 31</span><span class="k">Minutes comptées</span></div><div class="metric"><span class="v" style="color:var(--cy)">641</span><span class="k">XP confirmés</span></div></div></section>
      <section class="sec"><header><h2 class="ttl">Par sport</h2></header>
        <table class="data"><tbody><tr><td>Musculation en salle</td><td class="num">50 min</td></tr><tr><td>Course à pied</td><td class="num">41 min · 8,42 km</td></tr></tbody></table></section>
      <section class="sec"><header><h2 class="ttl">Crédits de la semaine</h2></header><div class="goal"><div class="row"><span class="fig">${B1.me().creditsWeek} / ${B1.me().creditsCap}</span><span class="faint">10 % de l’XP des séances, +50 si la semaine est tenue</span></div><div class="bar"><i style="width:${Math.round((B1.me().creditsWeek / B1.me().creditsCap) * 100)}%;background:var(--tx)"></i></div></div></section>
      <section class="sec"><header><h2 class="ttl">Analyses et bilans</h2><span class="tag">TITAN+</span></header><p class="quiet" style="margin:0">Comparaison avec les semaines précédentes, charge et bilans mensuels. Le droit est vérifié par le serveur : sans TITAN+, cette section l’indique sans montrer de faux graphique.</p><button class="lnk" data-go="profil">Voir TITAN+ ${ic("chevron", "sm")}</button></section>`;
    else if (tab === "carriere") body = `<section class="sec"><header><h2 class="ttl">Ma carrière sportive</h2></header>
      <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:12px"><div class="metric"><span class="v">184</span><span class="k">Séances depuis mars 2025</span></div><div class="metric"><span class="v">162 h</span><span class="k">Temps compté</span></div><div class="metric"><span class="v">1 214<small>km</small></span><span class="k">Distance (sports à distance)</span></div><div class="metric"><span class="v">2,1 M</span><span class="k">Pas cumulés · estimation ≈ 1 575 km</span></div></div>
      <p class="note">Les pas restent une estimation à 0,75 m par pas ; ils ne s’additionnent jamais aux distances des séances.</p></section>`;
    else body = `<section class="sec"><header><h2 class="ttl">Mes objectifs</h2><button class="lnk">${ic("plus", "sm")}Ajouter</button></header>
      <div class="quest"><span class="q">Courir 40 km en décembre</span><span class="n">8,4<small> / 40</small></span><span class="crit">Course à pied · se termine le 31 déc.</span></div>
      <div class="quest"><span class="q">Cadence : 3 jours actifs par semaine</span><span class="n">2<small> / 3</small></span><span class="crit">Modifiable à tout moment · une semaine en pause ne compte ni pour ni contre</span></div></section>`;
    return { html: `${B1.fieldHead("Progrès", neuf() || invite() ? "Se remplit à partir de ton journal" : "30 derniers jours · 14 séances · 12 h 40 · 4 records")}<div class="content">${progSeg(tab)}${body}</div>` };
  };

  S.records = () => {
    const rows = [["running", "Course à pied", "10 km", "47:52", "12 oct."], ["running", "Course à pied", "Plus longue sortie", "21,3 km", "5 oct."], ["bouldering", "Escalade bloc", "Cotation max", "6B", "29 nov.", true], ["muscu_gym", "Musculation en salle", "Développé couché · 1 rép.", "72,5 kg", "18 nov."], ["swimming", "Natation", "1 500 m", "31:40", "2 nov."]];
    const body = neuf() || invite() || cond() === "vide" ? `<div class="state"><h3>Pas encore de record</h3><p>Ils apparaissent tout seuls à partir de tes séances : meilleurs temps, plus longues distances, charges, cotations.</p></div>`
      : `${rows.map(([id, l, k, v, d, nw]) => `<div class="act"><span class="g" style="color:${B1.famColor(id)}">${sp(id)}</span><span class="n">${k}</span><span class="f"><b style="color:var(--am)">${v}</b><span>${d}</span></span><span class="d">${l} ${nw ? '<span class="tag am">Nouveau</span>' : ""}</span></div>`).join("")}<p class="note">Ambre = record. Les records ne viennent que de séances confirmées ; un doublon ignoré n’en crée jamais.</p>`;
    return { html: `${head("Records", "progres")}<div class="content">${progSeg("records")}<section class="sec"><header><h2 class="ttl">Records personnels</h2><button class="lnk">Tous les sports ${ic("chevronDown", "sm")}</button></header>${body}</section></div>` };
  };

  /* ======================= AVENTURE (reconçue, Web et Android) ======================= */
  S.aventure = () => {
    const a = X().adventure;
    const nov = neuf() || invite();
    const c = cond();
    if (c === "chargement") return { html: `${head("Aventure")}<div class="content">${loading(4)}</div>` };
    if (c === "erreur") return { html: `${head("Aventure")}<div class="content"><div class="state" role="alert"><h3>L’aventure est momentanément indisponible</h3><p>Tes séances restent dans ton journal et compteront à leur retour.</p><div class="acts"><button class="btn ghost">${ic("restore", "sm")}Réessayer</button></div></div></div>` };
    const trail = `<div class="trail" role="img" aria-label="Balises : ${nov ? 0 : a.lit} allumées sur 9 ; chapitre ${nov ? 1 : a.chapter} en cours">${Array.from({ length: 9 }, (_, i) => `<i class="${i < (nov ? 0 : a.lit) ? "on" : i === (nov ? 0 : a.lit) ? "next" : ""}"></i>`).join("")}<b aria-hidden="true" title="Gardien au neuvième chapitre"></b></div>`;
    const ready = c === "balise";
    const mission = `<section class="panel" data-space="aventure" style="margin-top:12px">
      <span class="faint">${nov ? "La vallée de l’Aube · chapitre 1/9" : `${a.worldName} · chapitre ${a.chapter}/9`}</span>
      <h2 class="ttl" style="margin:4px 0 0;font-size:24px">${nov ? (B1.chapters("aube")[0] || {}).name || "Le premier signal" : a.title}</h2>${trail}<p class="faint" style="margin:0">9 balises · le gardien au bout · ${nov ? 0 : a.lit} allumée${!nov && a.lit > 1 ? "s" : ""}</p>
      <div class="goal" style="margin-top:12px"><div class="row"><b>${ready ? "Objectif atteint" : nov ? "Objectif : 1 jour actif" : `Objectif : ${a.goal}`}</b><span class="fig">${ready ? "2 / 2" : nov ? "0 / 1" : `${a.done} / ${a.need}`}</span></div><div class="bar"><i style="width:${ready ? 100 : nov ? 0 : 50}%;background:var(--mousse)"></i></div></div>
      <p class="quiet" style="margin:10px 0 0">${ready ? `La balise peut être allumée : ${a.reward} rejoignent ta collection.` : nov ? "N’importe quelle séance, de n’importe quel sport, fait avancer l’histoire. Rien d’autre à faire." : `Encore 1 jour actif, dans n’importe quel sport. Récompense : ${a.reward}.`}</p>
      <div class="acts" style="margin-top:12px">${ready ? `<button class="btn pri block">Allumer la balise</button>` : `<button class="btn pri" data-space="seance" data-go="seance">${ic("plus", "sm")}Enregistrer une séance</button><button class="btn ghost">Lire le chapitre</button>`}</div>
      <p class="note" style="margin-top:8px">Ensuite : ${nov ? `chapitre 2, ${(B1.chapters("aube")[1] || {}).name || "Le pont des possibles"}.` : a.next + "."}</p></section>`;
    const novice = nov ? `<section class="sec"><header><h2 class="ttl">Comment ça marche</h2></header>
      <div class="row">${ic("plus")}<span><span class="t">1. Tu fais ton sport</span><br><span class="s">Chaque séance enregistrée compte, quel que soit le sport.</span></span><span></span></div>
      <div class="row">${ic("flag")}<span><span class="t">2. Les jours actifs allument les balises</span><br><span class="s">9 balises par monde, un gardien au bout.</span></span><span></span></div>
      <div class="row">${ic("sparkle")}<span><span class="t">3. Tu gagnes des insignes et des pièces</span><br><span class="s">Uniquement cosmétiques : rien ne s’achète pour avancer.</span></span><span></span></div>
      <p class="note">L’aventure est facultative. Tu peux l’ignorer : ton suivi sportif reste complet.</p></section>` : "";
    const worlds = `<section class="sec"><header><h2 class="ttl">Les quatre mondes</h2><span class="faint">${nov ? "un seul en cours à la fois" : "1 terminé · 1 en cours"}</span></header>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(${wide() ? 220 : 150}px,1fr));gap:10px">${a.worlds.map((w) => {
        const locked = c === "limite" && (w.id === "forge" || w.id === "aurores");
        const state = nov ? (w.id === "aube" ? "current" : "available") : w.state;
        const label = locked ? `${ic("lock", "sm")} Accès indisponible` : state === "current" ? "En cours" : state === "done" ? `${ic("check", "sm")} Terminé · 9/9` : "Disponible";
        return `<button class="world ${locked ? "locked" : ""}" ${state === "current" ? 'aria-current="true"' : ""} data-go="monde" data-sel="${w.id}"><img src="${A(w.img)}" alt=""><div><b>${w.name}</b><br><span class="small" style="color:#d7dde1">${locked ? "Monde TITAN+ sur cette version du serveur" : w.sub}</span><br><span class="tag" style="margin-top:4px;background:rgba(0,0,0,.55);color:#fff">${label}</span></div></button>`;
      }).join("")}</div><p class="note">Changer de monde garde ta progression dans l’autre. Les mondes se terminent dans l’ordre de ton choix.</p></section>`;
    const quests = nov ? "" : `<section class="sec"><header><h2 class="ttl">Quêtes de la semaine</h2><span class="faint">cosmétiques uniquement</span></header>${a.quests.map((q) => `<div class="quest"><span class="q">${q.q}</span><span class="n">${q.n}<small> / ${q.of}</small></span><span class="crit">${q.crit}</span></div>`).join("")}</section>`;
    const more = nov ? "" : `<section class="sec"><header><h2 class="ttl">Plus loin</h2></header>
      <button class="row" data-go="monde" data-sel="aube">${ic("shield")}<span><span class="t">${a.guardian}</span><br><span class="s">Gardien de la vallée · rencontre au chapitre 9</span></span><span class="end">${ic("chevron", "sm")}</span></button>
      <button class="row" data-go="pas">${ic("route")}<span><span class="t">Les Sentiers du Titan</span><br><span class="s">Jalons de carrière et pas confirmés</span></span><span class="end">${ic("chevron", "sm")}</span></button>
      <button class="row">${ic("journal")}<span><span class="t">Carnet</span><br><span class="s">Chroniques rejouables, indices, insignes 11/36</span></span><span class="end">${ic("chevron", "sm")}</span></button>
      <button class="row">${ic("mountain")}<span><span class="t">Camp de base</span><br><span class="s">Ce que tes dernières séances ont changé au camp</span></span><span class="end">${ic("chevron", "sm")}</span></button></section>`;
    const artH = `<div class="art"><img src="${A(wide() ? "assets/renaissance/valley.webp" : "assets/renaissance/valley-small.webp")}" alt=""><div class="over"><div class="ttl" style="font-size:26px;line-height:1.1">${nov ? "Ton aventure commence" : "La vallée de l’Aube"}</div><div class="small" style="color:#d7dde1">${nov ? "Facultative · avance grâce à tes séances" : "Retrouver son élan · gardé par " + a.guardian}</div></div></div>`;
    if (wide()) return { html: `${B1.webtop("Aventure")}${artH}<div class="content"><div class="cols c2"><div>${mission}${novice}${quests}</div><div>${worlds}${more}</div></div></div>` };
    return { html: `${B1.topbar("Aventure", { onArt: true })}${artH}<div class="content">${mission}${novice}${quests}${worlds}${more}</div>` };
  };

  S.monde = () => {
    const a = X().adventure;
    const w = a.worlds.find((x) => x.id === st().sel) || a.worlds[0];
    const chs = B1.chapters(w.id);
    const cur = w.state === "current";
    const lead = w.state === "done" ? "Terminé · ses chroniques restent à relire dans le Carnet" : cur ? `En cours · chapitre ${w.lit + 1}/9` : "Disponible · le choisir met en pause le monde en cours, sans rien perdre";
    return { html: `${head("Monde", "aventure")}<div class="art short"><img src="${A(w.img)}" alt=""><div class="over"><div class="ttl" style="font-size:24px">${w.name}</div><div class="small" style="color:#d7dde1">${w.sub}</div></div></div>
      <div class="content" data-space="aventure"><div class="trail" role="img" aria-label="${w.lit} balises allumées sur 9">${Array.from({ length: 9 }, (_, i) => `<i class="${i < w.lit ? "on" : i === w.lit && cur ? "next" : ""}"></i>`).join("")}<b></b></div>
      <p class="faint" style="margin:0">9 balises · le gardien au bout · ${lead}</p>
      ${w.state === "available" ? `<div class="acts" style="margin-top:12px"><button class="btn pri">Commencer ce monde</button></div>` : ""}
      <section class="sec"><header><h2 class="ttl">Chapitres</h2></header>${Array.from({ length: 9 }, (_, i) => { const ch = chs[i] || { name: "", title: "", target: "" }; const lit = i < w.lit, now = i === w.lit && cur; return `<div class="row">${ic(lit ? "check" : now ? "route" : "lock")}<span><span class="t">${i + 1}. ${esc(ch.name)}${i === 8 ? " · le gardien" : ""}</span><br><span class="s">${lit ? `Balise allumée · titre « ${esc(ch.title)} »` : now ? `En cours · ${ch.target} jours actifs · titre « ${esc(ch.title)} »` : `À découvrir · ${ch.target} jour${ch.target > 1 ? "s" : ""} actif${ch.target > 1 ? "s" : ""}`}</span></span><span></span></div>`; }).join("")}</section></div>` };
  };

  /* ======================= COMMUNAUTÉ (premier rang) ======================= */
  S.communaute = () => {
    const cm = X().community;
    const c = cond();
    if (invite()) return { html: `${head("Communauté")}<div class="content" data-space="cercle">
      <section class="slab cut" style="margin-top:12px"><h2 class="ttl">Avancer ensemble, sans compétition forcée</h2><p>Amis, Moments, défis sans mise, TITAN Duo, guildes et Grande Cordée. Tu choisis ce que tu partages.</p><div class="acts"><button class="btn ink">Créer un compte</button><button class="chipsel">Se connecter</button></div></section>
      <section class="sec"><header><h2 class="ttl">Ce qui t’attend</h2></header>
      <div class="row">${ic("group")}<span><span class="t">Ton cercle</span><br><span class="s">Ajoute tes amis par code ou par lien</span></span><span></span></div>
      <div class="row">${ic("mountain")}<span><span class="t">La Grande Cordée</span><br><span class="s">Une route à plusieurs, chacun à son allure</span></span><span></span></div>
      <div class="row">${ic("flag")}<span><span class="t">Défis sans mise</span><br><span class="s">Entre amis, sans pari ni classement public</span></span><span></span></div></section>
      <p class="note">Aperçu sans faux membres : aucun profil n’est inventé pour remplir la page.</p></div>` };
    if (c === "chargement") return { html: `${head("Communauté")}<div class="content">${loading(5)}</div>` };
    if (c === "erreur") return { html: `${head("Communauté")}<div class="content">${errorBlock("La communauté")}</div>` };
    const empty = neuf() || c === "vide";
    const todo = empty ? "" : `<section class="sec"><header><h2 class="ttl">À traiter</h2><span class="tag" style="background:var(--corail);color:#2a0b02">2</span></header>
      <div class="row" style="grid-template-columns:40px 1fr"><img class="avatar" src="${A(cm.invites[0].img)}" alt=""><span><span class="t">${cm.invites[0].who}</span> <span class="s">${cm.invites[0].what}</span><span class="acts" style="margin-top:8px"><button class="btn pri" style="min-height:44px">Rejoindre</button><button class="btn ghost" style="min-height:44px">Plus tard</button></span></span></div>
      <div class="row" style="grid-template-columns:40px 1fr"><img class="avatar" src="${A(cm.requests[0].img)}" alt=""><span><span class="t">${cm.requests[0].who}</span> <span class="s">${cm.requests[0].what}</span><span class="acts" style="margin-top:8px"><button class="btn pri" style="min-height:44px">Accepter</button><button class="btn ghost" style="min-height:44px">Refuser</button></span></span></div></section>`;
    const enCours = empty ? `<section class="sec"><header><h2 class="ttl">Commencer</h2></header><div class="state" style="padding-top:0"><h3>Ton cercle est vide pour l’instant</h3><p>Donne ton code ami ou envoie un lien : tes amis te retrouvent sans chercher ton nom.</p>
        <div class="panel" style="display:flex;align-items:center;gap:12px"><span class="fig" style="font-size:28px;font-weight:600;flex:1">${B1.me().code}</span><button class="btn ghost">${ic("copy", "sm")}Copier</button><button class="btn pri">${ic("share", "sm")}Inviter</button></div></div></section>`
      : `<section class="sec"><header><h2 class="ttl">En cours</h2></header>
      <button class="row">${ic("mountain")}<span><span class="t">Grande Cordée · ${cm.cordee.name}</span><br><span class="s">Camp ${cm.cordee.camp}/${cm.cordee.camps} · ${cm.cordee.members} membres · ${cm.cordee.today}</span></span><span class="end">${ic("chevron", "sm")}</span></button>
      <button class="row">${ic("swap")}<span><span class="t">TITAN Duo avec ${cm.duo.with}</span><br><span class="s">Jour ${cm.duo.day}/${cm.duo.of} · défi à deux sur 14 jours</span></span><span class="end">${ic("chevron", "sm")}</span></button>
      <button class="row">${ic("shield")}<span><span class="t">Guilde · ${cm.guild.name}</span><br><span class="s">${cm.guild.goal} · ${cm.guild.done}/600</span></span><span class="end">${ic("chevron", "sm")}</span></button>
      <button class="row">${ic("flag")}<span><span class="t">Défis entre amis</span><br><span class="s">Aucun en cours · lancer un défi sans mise</span></span><span class="end">${ic("chevron", "sm")}</span></button></section>`;
    const moments = empty ? "" : `<section class="sec"><header><h2 class="ttl">Moments</h2><span class="faint">30 derniers jours</span></header>${cm.moments.map((m) => `<div class="row" style="grid-template-columns:40px 1fr auto"><img class="avatar" src="${A("assets/renaissance/" + (m.who === "Léa" ? "ranger" : "keeper") + "-s.webp")}" alt=""><span><span class="t">${m.who}</span><br><span class="s">${m.txt}</span></span><span class="end">${m.when}</span></div>`).join("")}</section>`;
    const aside = `<section class="sec"><header><h2 class="ttl">Amis</h2><span class="faint">${empty ? 0 : cm.friends}</span></header>
      <button class="row">${ic("userPlus")}<span><span class="t">Inviter ou ajouter un ami</span><br><span class="s">Code ${B1.me().code} · ou lien personnel</span></span><span class="end">${ic("chevron", "sm")}</span></button>
      <button class="row" data-go="suivis">${ic("eye")}<span><span class="t">Mes suivis de coaching</span><br><span class="s">${st().role === "suivi" ? "Coach Alex · 1 proposition à lire" : "Partager tes séances avec un coach, sous ton contrôle"}</span></span><span class="end">${ic("chevron", "sm")}</span></button></section>
      <section class="sec"><header><h2 class="ttl">Explorer</h2></header>
      <button class="row">${ic("group")}<span><span class="t">Clubs</span><br><span class="s">Saisons, rencontres et agenda selon disponibilité</span></span><span class="end">${ic("chevron", "sm")}</span></button>
      <button class="row">${ic("flag")}<span><span class="t">Défis par lien</span><br><span class="s">Inviter quelqu’un hors de ton cercle</span></span><span class="end">${ic("chevron", "sm")}</span></button>
      <button class="row">${ic("star")}<span><span class="t">Votes et idées · Factions · Panthéon</span><br><span class="s">Participer à la vie de TITAN</span></span><span class="end">${ic("chevron", "sm")}</span></button></section>
      <section class="sec"><header><h2 class="ttl">Confidentialité</h2></header>
      <button class="row">${ic("eyeOff")}<span><span class="t">Ce que voient mes amis</span><br><span class="s">Moments choisis seulement · aucune séance n’est publiée sans toi</span></span><span class="end">${ic("chevron", "sm")}</span></button>
      <button class="row">${ic("lock")}<span><span class="t">Comptes bloqués</span><br><span class="s">Bloquer depuis le menu d’un ami · signaler depuis un club ou un message</span></span><span class="end">${ic("chevron", "sm")}</span></button></section>`;
    const circle = empty ? "Ton cercle est vide" : `<span class="circle">${["ranger", "keeper"].map((k) => `<img src="${A("assets/renaissance/" + k + "-s.webp")}" alt="">`).join("")}</span>Ton cercle · ${cm.friends} amis · 2 à traiter`;
    if (wide()) return { html: `${B1.fieldHead("Communauté", circle)}<div class="content" data-space="cercle"><div class="cols c2"><div>${todo}${enCours}${moments}</div><div>${aside}</div></div></div>` };
    return { html: `${B1.fieldHead("Communauté", circle)}<div class="content" data-space="cercle">${todo}${enCours}${moments}${aside}</div>` };
  };

  /* Mes suivis (côté sportif) : le sportif garde la main */
  S.suivis = () => {
    const suivi = st().role === "suivi";
    return { html: `${head("Mes suivis de coaching", "communaute")}<div class="content" data-space="cercle" style="max-width:720px">
      <p class="quiet">Le coach ne voit que ce que le sportif accepte de partager, propose des séances et ne modifie jamais le journal. Le sportif peut tout arrêter à tout moment.</p>
      ${suivi ? `<section class="sec"><header><h2 class="ttl">Proposition de ton coach</h2></header><div class="panel"><b>Vendredi · Fractionné 6 × 800 m</b><p class="quiet small" style="margin:4px 0 12px">Course à pied · récupération 2 min · proposé par Alex</p><div class="acts"><button class="btn pri">Accepter</button><button class="btn ghost">Déplacer</button><button class="btn ghost">Décliner</button></div><p class="note">Accepter l’ajoute à Prévoir. Tu l’enregistres toi-même ; rien n’est écrit dans ton journal à ta place.</p></div></section>
      <section class="sec"><header><h2 class="ttl">Mon coach</h2></header>
        <div class="row">${ic("user")}<span><span class="t">Alex · Offre Coach</span><br><span class="s">Partage actif depuis le 4 nov. · Course à pied uniquement</span></span><span></span></div>
        <button class="row">${ic("eye")}<span><span class="t">Voir exactement ce qu’il voit</span><br><span class="s">Séances de course · ressenti · sans notes privées ni position</span></span><span class="end">${ic("chevron", "sm")}</span></button>
        <button class="row">${ic("edit")}<span><span class="t">Modifier mon partage</span><br><span class="s">Sports, période, notes</span></span><span class="end">${ic("chevron", "sm")}</span></button>
        <button class="row" style="color:var(--err)">${ic("close")}<span><span class="t">Arrêter le partage</span><br><span class="s" style="color:var(--tx-2)">Immédiat · le coach garde le bilan des données déjà partagées</span></span><span></span></button></section>`
      : `<div class="state"><h3>Aucun suivi en cours</h3><p>Ton coach te donne un code : tu choisis ensuite les sports et la période à partager.</p><div class="acts"><button class="btn pri">J’ai reçu un code</button></div></div>`}</div>` };
  };

  /* ======================= ATELIER (page dédiée) ======================= */
  S.boutique = () => {
    const m = B1.me();
    const c = cond();
    const items = X().atelier.items;
    const preview = st().sel !== "" ? items[+st().sel] : null;
    if (invite()) return { html: `${head("Atelier")}<div class="content"><section class="slab cut" data-space="profil" style="margin-top:12px"><h2 class="ttl">Ton style, gagné à l’effort</h2><p>Cadres, ambiances et cartes s’obtiennent avec les crédits gagnés en séance. Jamais avec de l’argent.</p><div class="acts"><button class="btn ink">Créer un compte</button></div></section></div>` };
    const bal = `<div class="panel" style="display:flex;gap:16px;align-items:center;margin-top:12px;flex-wrap:wrap"><div class="metric"><span class="v">${nf(c === "solde" ? 380 : m.credits)}</span><span class="k">crédits</span></div><div style="flex:1;min-width:180px" class="goal"><div class="row"><span class="faint">Cette semaine ${m.creditsWeek} / ${m.creditsCap}</span></div><div class="bar"><i style="width:12%;background:var(--tx)"></i></div><span class="faint">10 % de l’XP de tes séances · +50 par semaine tenue</span></div></div>`;
    const tabs = `<div class="seg" role="tablist" style="margin-top:16px">${X().atelier.tabs.map((t, i) => `<button role="tab" aria-selected="${i === 0}">${t}</button>`).join("")}</div>
      <div class="chips" style="margin-top:8px"><button class="fchip" aria-pressed="true">Tout</button><button class="fchip">Acquis</button><button class="fchip">À débloquer</button></div>`;
    const off = c === "offline";
    const grid = c === "chargement" ? loading(3) : c === "erreur" ? `<div class="state" role="alert"><h3>L’Atelier est momentanément indisponible</h3><p>Tes crédits sont intacts.</p><button class="btn ghost">${ic("restore", "sm")}Réessayer</button></div>`
      : `<div class="grid-items" style="margin-top:12px">${items.map((it, i) => `<button class="item plate" data-state="${it.kind === "eq" ? "worn" : it.kind === "buy" || it.kind === "rank" ? "locked" : "owned"}" data-go="boutique" data-sel="${i}" ${preview === it ? 'aria-pressed="true"' : ""}><span class="pv"><img class="avatar lg" style="border:3px solid ${it.ring || "var(--line-3)"}" src="${A(m.avatar)}" alt=""></span><span class="nm">${it.n}</span><span class="faint">${it.kind === "eq" ? `${ic("check", "sm")} Équipé` : it.kind === "own" ? "Dans ta collection" : it.kind === "rank" ? `${ic("lock", "sm")} ${it.st}` : (c === "solde" && it.price > 380) ? `${it.st} · encore ${it.price - 380}` : it.st}</span></button>`).join("")}</div>`;
    let sheet = "";
    if (preview) {
      const price = preview.price || 0;
      const short = c === "solde" && price > 380;
      const pending = c === "achat";
      const done = c === "achete";
      sheet = `<div class="scrim" data-go="boutique"></div><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="at-t" data-space="profil"><div class="grab"></div>
        <div style="display:flex;gap:16px;align-items:center"><img class="avatar lg" style="width:84px;height:84px;border:4px solid ${preview.ring || "var(--line-3)"}" src="${A(m.avatar)}" alt=""><div><h2 id="at-t" class="ttl" style="margin:0;font-size:22px">${preview.n}</h2><span class="faint">Aperçu sur ton portrait · rien n’est dépensé</span></div></div>
        ${done ? `<div class="sync" style="margin-top:14px;border-color:var(--ok)">${ic("check", "sm")}<span><b>Débloqué et porté.</b> Solde : ${nf(m.credits - price)} crédits.</span></div><button class="btn pri block" style="margin-top:12px" data-go="boutique">Fermer</button>`
        : preview.kind === "buy" ? `<table class="data" style="margin-top:14px"><tbody><tr><td>Solde</td><td class="num">${nf(short ? 380 : m.credits)}</td></tr><tr><td>Prix</td><td class="num">− ${nf(price)}</td></tr><tr><td><b>Après</b></td><td class="num">${short ? "—" : nf(m.credits - price)}</td></tr></tbody></table>
          ${short ? `<p class="quiet" style="margin:12px 0 0">Il te manque ${price - 380} crédits, environ ${Math.ceil((price - 380) / 40)} séances. Les crédits ne s’achètent pas.</p><button class="btn ghost block" style="margin-top:12px" data-go="boutique">Fermer</button>`
          : off ? `<div class="sync warn" style="margin-top:12px">${ic("offline", "sm")}<span>Hors ligne : le déblocage attend le réseau. Rien n’est dépensé.</span></div><button class="btn pri block" style="margin-top:12px" disabled>Débloquer</button>`
          : `<button class="btn pri block" style="margin-top:14px" ${pending ? 'disabled aria-busy="true"' : 'data-go="boutique" data-sel="' + st().sel + '" data-cond="achete"'}>${pending ? "Action en cours…" : `Débloquer pour ${nf(price)} crédits`}</button><p class="note">Un seul appui : le bouton se bloque pendant l’envoi, un second appui ne débite jamais deux fois.</p>`}`
        : `<button class="btn pri block" style="margin-top:14px" ${preview.kind === "rank" ? "disabled" : ""}>${preview.kind === "eq" ? "Retirer" : preview.kind === "rank" ? "Se mérite au niveau 10" : "Porter"}</button>`}</div>`;
    }
    const plus = `<section class="sec"><header><h2 class="ttl">TITAN+</h2></header><p class="quiet" style="margin:0">Prête les pièces marquées « TITAN+ » tant que l’abonnement est actif, et ouvre les analyses. ${B1.isAndroid() ? "Tarif affiché par Google Play." : "S’abonner depuis l’application Android ; tarif affiché par Google Play."}</p><button class="lnk">Découvrir TITAN+ ${ic("chevron", "sm")}</button></section>`;
    const html = `${B1.fieldHead("Atelier", "Ton style, gagné à l’effort · jamais avec de l’argent", { back: st().arch === "A" && !wide() ? "profil" : null })}<div class="content" data-space="profil">${bal}${tabs}${grid}${plus}</div>${sheet}`;
    return { html };
  };

  /* ======================= PROFIL ======================= */
  S.profil = () => {
    const m = B1.me();
    const role = st().role;
    const nov = neuf() || invite();
    const sub = role === "coach" ? "Offre Coach · 5 places" : role === "ultra" ? "Offre Coach Ultra · 15 places" : role === "expire" ? "Offre Coach terminée le 30 nov." : "Gratuit";
    const html = `${B1.fieldHead("Profil", invite() ? "Sur cet appareil · aucun compte" : neuf() ? "Niveau 1 · Éclaireur" : `Niveau ${m.level} · ${m.rank} · code ${m.code}`)}<div class="content" data-space="profil" style="${wide() ? "max-width:880px" : ""}">
      <div style="display:flex;gap:14px;align-items:center;margin-top:12px"><img class="avatar lg" src="${A(m.avatar)}" alt="" style="border-color:var(--cy)"><div style="flex:1"><h2 class="ttl" style="margin:0;font-size:24px">${invite() ? "Découverte" : m.name}</h2><span class="faint">${invite() ? "Sur cet appareil · aucun compte" : nov ? "Niveau 1 · Éclaireur" : `Niveau ${m.level} · ${m.rank} · code ${m.code}`}</span></div>${nov ? "" : `<img src="${A(m.crest)}" alt="Blason ${m.rank}" style="width:48px;height:48px">`}</div>
      ${invite() ? `<section class="slab cut" style="margin-top:14px"><h2 class="ttl" style="font-size:22px">Garde tes séances avec un compte</h2><p>Tes séances de découverte sont reprises à la création du compte.</p><div class="acts"><button class="btn ink">Créer un compte</button><button class="chipsel">Se connecter</button></div></section>` : ""}
      ${nov ? "" : `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:16px"><div class="metric"><span class="v">184</span><span class="k">Séances</span></div><div class="metric"><span class="v">12</span><span class="k">Sports</span></div><div class="metric"><span class="v">${nf(m.credits)}</span><span class="k">Crédits</span></div></div>`}
      ${role === "expire" ? `<section class="panel" style="margin-top:16px"><h2 class="ttl" style="font-size:20px;margin:0 0 4px">Ton offre Coach a pris fin</h2><p class="quiet" style="margin:0 0 12px">L’espace Coach n’est plus dans ta navigation. Tes sportifs gardent leur journal ; les suivis au-delà de ta capacité actuelle sont en pause, rien n’est supprimé.</p><div class="acts"><button class="btn pri" data-go="coach">Voir mes suivis</button><button class="lnk">Reprendre une offre</button></div></section>` : ""}
      <section class="sec"><header><h2 class="ttl">Moi</h2></header>
        <button class="row">${ic("user")}<span><span class="t">Personnage et portrait</span><br><span class="s">Portrait, titre, tenue portée</span></span><span class="end">${ic("chevron", "sm")}</span></button>
        <button class="row" data-go="boutique">${ic("sparkle")}<span><span class="t">Atelier et collection</span><br><span class="s">${nf(m.credits)} crédits · cadres, ambiances, cartes</span></span><span class="end">${ic("chevron", "sm")}</span></button>
        <button class="row">${ic("medal")}<span><span class="t">Maîtrise des sports</span><br><span class="s">Niveau par sport</span></span><span class="end">${ic("chevron", "sm")}</span></button>
        <button class="row">${ic("globe")}<span><span class="t">Fiche publique</span><br><span class="s">Désactivée · tu choisis ce qui s’y trouve</span></span><span class="end">${ic("chevron", "sm")}</span></button></section>
      <section class="sec"><header><h2 class="ttl">Données</h2></header>
        <button class="row" data-go="sources">${ic("cloud")}<span><span class="t">Sources connectées</span><br><span class="s">Compteur TITAN, Santé Connect, Garmin</span></span><span class="end">${ic("chevron", "sm")}</span></button>
        <button class="row">${ic("download")}<span><span class="t">Exporter mes données</span><br><span class="s">Journal complet, traces GPX</span></span><span class="end">${ic("chevron", "sm")}</span></button></section>
      <section class="sec"><header><h2 class="ttl">Compte</h2></header>
        <button class="row">${ic("star")}<span><span class="t">Abonnement</span><br><span class="s">${sub}</span></span><span class="end">${ic("chevron", "sm")}</span></button>
        <button class="row">${ic("settings")}<span><span class="t">Réglages</span><br><span class="s">Cadence, unités, notifications, animations réduites</span></span><span class="end">${ic("chevron", "sm")}</span></button>
        <button class="row">${ic("lock")}<span><span class="t">Confidentialité et compte</span><br><span class="s">Identité, sécurité, recours, supprimer le compte</span></span><span class="end">${ic("chevron", "sm")}</span></button>
        <button class="row">${ic("help")}<span><span class="t">Aide et assistance</span><br><span class="s">Questions, contact, signaler un problème</span></span><span class="end">${ic("chevron", "sm")}</span></button></section></div>`;
    return { html };
  };

  S.sources = () => ({ html: `${head("Sources connectées", "profil")}<div class="content" style="max-width:720px">
    <div class="row">${ic("phone")}<span><span class="t">Compteur TITAN</span><br><span class="s">Pas de ce téléphone · actif</span></span><span class="end"><span class="tag ok">Actif</span></span></div>
    <div class="row">${ic("heart")}<span><span class="t">Santé Connect</span><br><span class="s">Pas et séances · dernière lecture il y a 12 min</span></span><span class="end"><span class="tag ok">Actif</span></span></div>
    <div class="row">${ic("cloud")}<span><span class="t">Garmin</span><br><span class="s">Séances · totaux quotidiens selon disponibilité</span></span><span class="end"><button class="lnk">Connecter</button></span></div>
    <div class="row">${ic("upload")}<span><span class="t">Fichiers GPX</span><br><span class="s">Import depuis Séance ou Journal</span></span><span></span></div>
    <p class="note">Une même séance venue de deux sources est signalée comme doublon possible : elle ne compte qu’une fois. Pour les pas, la source la plus élevée du jour l’emporte.</p></div>` });

  /* ======================= COACH (droit serveur actif) ======================= */
  const seats = () => (st().role === "ultra" ? 15 : st().role === "coach" ? 5 : 3);
  S.coach = () => {
    const role = st().role;
    const list = X().coach.athletes;
    if (!["coach", "ultra", "expire"].includes(role)) return { html: `${head("Coach")}<div class="content"><div class="state"><h3>L’espace Coach n’est pas ouvert sur ce compte</h3><p>Il apparaît dans la navigation quand le serveur confirme une offre Coach ou Coach Ultra active. Pour partager tes séances avec un coach, va dans Communauté › Mes suivis.</p><div class="acts"><button class="btn ghost" data-go="suivis">Mes suivis</button></div></div></div>` };
    const exp = role === "expire";
    const active = list.filter((a) => a.state === "Partage actif").slice(0, seats());
    const paused = list.filter((a) => !active.includes(a));
    const card = (a, i) => `<button class="row" data-go="coach-athlete" data-sel="${i}" style="grid-template-columns:40px 1fr auto"><span class="avatar" style="display:grid;place-items:center;font-weight:800">${a.n[0]}</span><span><span class="t">${a.n} <span class="faint">· ${a.sport}</span></span><br><span class="s">${a.todo || a.next}</span></span><span class="end">${a.todo ? '<span class="tag todo">À décider</span>' : ""}${ic("chevron", "sm")}</span></button>`;
    const decide = exp ? "" : `<section class="sec"><header><h2 class="ttl">À décider</h2><span class="faint">3</span></header>${active.filter((a) => a.todo).map((a) => card(a, list.indexOf(a))).join("")}</section>`;
    const roster = `<section class="sec"><header><h2 class="ttl">Sportifs</h2><span class="faint">${active.length} / ${seats()} places${paused.length ? ` · ${paused.length} en pause` : ""}</span></header>
      ${active.filter((a) => !a.todo || exp).map((a) => card(a, list.indexOf(a))).join("")}${paused.map((a) => `<div class="row" style="grid-template-columns:40px 1fr auto;opacity:.75"><span class="avatar" style="display:grid;place-items:center;font-weight:800">${a.n[0]}</span><span><span class="t">${a.n}</span><br><span class="s">${exp && a.state === "Partage actif" ? "En pause : au-delà des 3 suivis de l’offre gratuite · rien n’est supprimé" : a.todo}</span></span><span class="end"><span class="tag">En pause</span></span></div>`).join("")}
      ${exp ? "" : `<button class="row">${ic("userPlus")}<span><span class="t">Inviter un sportif</span><br><span class="s">Code ou lien · le sportif choisit ce qu’il partage</span></span><span class="end">${ic("chevron", "sm")}</span></button>`}</section>`;
    const head2 = exp ? `<section class="panel" style="margin-top:12px"><h2 class="ttl" style="font-size:20px;margin:0 0 4px">Offre Coach terminée</h2><p class="quiet" style="margin:0 0 12px">Tu gardes 3 suivis gratuits. Les autres sont en pause ; reprendre une offre les réactive sans rien perdre.</p><div class="acts"><button class="btn pri" data-go="qg">Revenir à mon sport</button><button class="lnk">Reprendre une offre</button></div></section>` : "";
    const webLink = wide() ? "" : `<section class="sec"><header><h2 class="ttl">Sur le Web</h2></header><p class="quiet" style="margin:0">Programmes, calendrier, groupes, bilans de cycle et export sont plus confortables sur grand écran.</p><button class="lnk">Ouvrir titan-app.fr/coaching ${ic("chevron", "sm")}</button></section>`;
    if (wide()) {
      const sel = st().sel === "" ? 0 : +st().sel;
      return { html: `${B1.fieldHead("Coaching", `${role === "ultra" ? "Coach Ultra" : exp ? "Offre terminée" : "Offre Coach"} · ${active.length} / ${seats()} places`, { actions: exp ? "" : `<button class="btn pri" data-space="cercle">${ic("send", "sm")}Proposer une séance</button>` })}<div class="content" data-space="cercle">${head2}<div class="cols split"><div>${decide}${roster}</div><div>${athletePanel(sel, true)}</div></div></div>` };
    }
    return { html: `${B1.fieldHead("Coach", `${role === "ultra" ? "Coach Ultra" : exp ? "Offre terminée" : "Offre Coach"} · ${active.length} / ${seats()} places`)}<div class="content" data-space="cercle">${head2}${decide}${roster}${webLink}</div>` };
  };

  function athletePanel(i, inline) {
    const a = X().coach.athletes[i] || X().coach.athletes[0];
    const pv = cond() === "envoi";
    return `<div ${inline ? 'class="panel" style="margin-top:28px"' : ""}>
      <h2 class="ttl" style="margin:0;font-size:22px">${a.n}</h2><span class="faint">${a.sport} · ${a.state} ${a.since}</span>
      <p class="note" style="margin-top:6px">Tu vois ce que ${a.n} partage : ${a.sport === "Tous les sports" ? "toutes ses séances" : "ses séances de " + a.sport.toLowerCase()}, ressenti inclus. Jamais ses notes privées ni sa position. Tu ne modifies jamais son journal.</p>
      <section class="sec" style="margin-top:16px"><header><h2 class="ttl">Dernières séances partagées</h2></header>
        <div class="row">${ic("run")}<span><span class="t">Fractionné 6 × 800 m</span><br><span class="s">mar. · ressenti 7/10 · retour : « jambes lourdes au 5e »</span></span><span class="end">${ic("chevron", "sm")}</span></div>
        <div class="row">${ic("run")}<span><span class="t">Endurance 50 min</span><br><span class="s">dim. · ressenti 4/10</span></span><span class="end">${ic("chevron", "sm")}</span></div></section>
      ${pv ? `<section class="sec"><header><h2 class="ttl">Aperçu avant envoi</h2></header><div class="panel" style="background:var(--bg-3)"><b>Jeudi · Seuil 3 × 10 min</b><p class="quiet small" style="margin:4px 0 0">Course à pied · récupération 3 min</p></div>
        <div class="sync" style="margin-top:10px">${ic("user", "sm")}<span>Destinataire : <b>${a.n} uniquement</b>. Une proposition ne part jamais à plusieurs sportifs sans les choisir un par un.</span></div>
        <div class="acts" style="margin-top:10px"><button class="btn ghost" data-go="${inline ? "coach" : "coach-athlete"}" data-sel="${i}">Modifier</button><button class="btn pri">${ic("send", "sm")}Envoyer à ${a.n}</button></div></section>`
      : `<div class="acts" style="margin-top:16px"><button class="btn pri" data-go="${inline ? "coach" : "coach-athlete"}" data-sel="${i}" data-cond="envoi">${ic("send", "sm")}Proposer une séance</button><button class="btn ghost">Message</button></div>`}</div>`;
  }
  S["coach-athlete"] = () => wide() ? S.coach() : { html: `${B1.topbar((X().coach.athletes[+st().sel || 0] || {}).n || "Sportif", { back: "coach" })}<div class="content" data-space="cercle">${athletePanel(+st().sel || 0)}</div>` };

  /* ======================= TOUTES LES FONCTIONS (répertoire avec synonymes) ======================= */
  const FN = [
    ["Enregistrer une séance", "Séance", "seance", "ajouter saisir noter entrainement entraînement activité sport"],
    ["Sortie GPS en direct", "Séance › Sortie GPS", "gps-pre", "gps live courir trace enregistrer parcours"],
    ["Importer un fichier GPX", "Séance › Autres façons", "import", "gpx fichier strava import montre"],
    ["Mes pas", "QG › Pas du jour", "pas", "pas podomètre marche santé connect"],
    ["Journal", "Journal", "journal", "historique activités séances liste"],
    ["Corriger une séance", "Journal › séance › Corriger", "journal", "modifier éditer erreur supprimer archiver"],
    ["Exporter mes données", "Profil › Données", "profil", "export csv gpx sauvegarde télécharger"],
    ["Semaine et statistiques", "Progrès", "progres", "stats statistiques semaine bilan analyse graphique"],
    ["Records", "Progrès › Records", "records", "record meilleur temps pr"],
    ["Objectifs", "Progrès › Objectifs", "progres", "objectif but cap cadence"],
    ["Prévoir ma semaine", "Séance › Autres façons", "seance", "plan planifier calendrier programme"],
    ["Aventure", "Aventure", "aventure", "rpg jeu monde chapitre balise quête histoire"],
    ["Les Sentiers du Titan", "Aventure › Plus loin", "aventure", "sentiers jalons carrière"],
    ["Communauté", "Communauté", "communaute", "amis social cordée duo guilde défi moments club"],
    ["Ajouter un ami", "Communauté › Amis", "communaute", "ami inviter code lien"],
    ["Mes suivis de coaching", "Communauté › Amis", "suivis", "coach partager suivi entraîneur"],
    ["Atelier", "Profil › Atelier", "boutique", "boutique magasin shop crédits cadres ambiances cartes cosmétique"],
    ["TITAN+", "Profil › Abonnement", "profil", "abonnement premium payer prix"],
    ["Sources connectées", "Profil › Données", "sources", "garmin santé connect montre synchronisation"],
    ["Réglages", "Profil › Compte", "profil", "paramètres préférences notifications unités"],
    ["Aide et assistance", "Profil › Compte", "profil", "aide support contact bug problème"],
    ["Espace Coach", "Commutateur Coach", "coach", "coach athlètes sportifs suivis programme", "coach"],
  ];
  const nrm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  S.fonctions = () => {
    const q = st().q || "";
    const role = st().role;
    const rows = FN.filter((f) => !f[4] || ["coach", "ultra"].includes(role)).filter((f) => !q.trim() || nrm(q).trim().split(/\s+/).every((t) => nrm(f[0] + " " + f[1] + " " + f[3]).includes(t)));
    const html = `${head("Toutes les fonctions", "qg")}<div class="content" style="max-width:760px">
      <label class="search" role="search" style="margin-top:12px">${ic("search")}<span class="sr">Rechercher une fonction</span><input id="fq" value="${esc(q)}" placeholder="Boutique, stats, export, coach…"></label>
      ${rows.length ? rows.map((f) => `<button class="row" data-go="${f[2]}">${ic("chevron")}<span><span class="t">${f[0]}</span><br><span class="s">${f[1]}</span></span><span></span></button>`).join("") : `<div class="state"><h3>Aucune fonction pour « ${esc(q)} »</h3><p>Essaie un autre mot, ou cherche un sport dans Séance.</p></div>`}
      <p class="note">Les synonymes mènent au bon endroit : « boutique » ouvre l’Atelier, « stats » ouvre Progrès. Les fonctions dont le drapeau est fermé n’apparaissent pas.</p></div>`;
    return { html, after: (root) => { const i = root.querySelector("#fq"); if (!i) return; if (!st().capture) i.focus(); let t; i.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => B1.go("fonctions", { q: i.value, keepScroll: true }), 120); }); } };
  };
})();
