/* TITAN B1 — prototype : état, navigation et coquille (Android, Web mobile, tablette, bureau).
   Prototype de travail : rien ici n'est branché au produit, aucune règle métier n'est réécrite.
   Paramètres d'URL (tous facultatifs) : plat, w, h, arch, role, acct, cond, screen, q, sel. */
(function () {
  "use strict";
  const P = new URLSearchParams(location.search);
  const DEF = { plat: "android", w: "412", h: "915", arch: "A", role: "sportif", acct: "riche", cond: "normal", screen: "qg", q: "", sel: "", capture: "" };
  const S = (window.B1 = window.B1 || {});
  S.state = Object.fromEntries(Object.keys(DEF).map((k) => [k, P.get(k) ?? DEF[k]]));
  if (!P.get("w")) S.state.w = { android: "412", webm: "390", tablet: "768", desktop: "1440" }[S.state.plat];
  if (!P.get("h")) S.state.h = { android: "915", webm: "844", tablet: "1024", desktop: "900" }[S.state.plat];

  const ic = (n, cls = "") => (window.titanIcon ? window.titanIcon(n, "ico " + cls) : "");
  const sp = (id) => {
    const T = window.TitanSports;
    const key = T ? T.iconOf(id) : "";
    const d = (window.TITAN_SPORT_ICONS || {})[key] || "";
    return `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  };
  const famColor = (id) => `var(--fam-${window.TitanSports ? window.TitanSports.familyOf(id) : "endurance"})`;
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const nf = (n) => Number(n).toLocaleString("fr-FR");
  Object.assign(S, { ic, sp, famColor, esc, nf });

  S.isWide = () => ["tablet", "desktop"].includes(S.state.plat);
  S.isPhone = () => !S.isWide();
  S.isAndroid = () => S.state.plat === "android" || (S.state.plat === "tablet");
  S.isCoach = () => ["coach", "ultra"].includes(S.state.role);

  /* ---------- Destinations ---------- */
  // id, libellé, icône, espace (DESIGN.md), écran d'entrée
  const D = {
    qg: ["QG", "home", "qg", "qg"],
    journal: ["Journal", "journal", "progres", "journal"],
    progres: ["Progrès", "chart", "progres", "progres"],
    seance: ["Séance", "plus", "seance", "seance"],
    aventure: ["Aventure", "compass", "aventure", "aventure"],
    communaute: ["Communauté", "group", "cercle", "communaute"],
    boutique: ["Atelier", "sparkle", "profil", "boutique"],
    profil: ["Profil", "user", "profil", "profil"],
    coach: ["Coach", "shield", "cercle", "coach"],
  };
  S.D = D;
  // Écran → destination (pour l'élément courant de la navigation)
  const OWNER = {
    qg: "qg", pas: "qg", cap: "qg", retour: "qg", fonctions: "qg",
    journal: "journal", "journal-detail": "journal", "journal-edit": "journal",
    progres: "progres", records: "progres",
    seance: "seance", "sport-sheet": "seance", "gps-pre": "seance", live: "seance", fin: "seance", resultat: "seance", import: "seance",
    aventure: "aventure", monde: "aventure",
    communaute: "communaute", suivis: "communaute",
    boutique: "boutique", profil: "profil", sources: "profil",
    coach: "coach", "coach-athlete": "coach", "coach-plan": "coach",
  };
  S.owner = (scr) => OWNER[scr] || "qg";
  S.spaceOf = (scr) => {
    const o = S.owner(scr);
    if (o === "journal" || o === "progres") return "progres";
    return D[o][2];
  };

  /* Architecture A : Communauté au premier rang ; Profil = avatar persistant ; Progrès dans Journal.
     Architecture B : Profil au premier rang ; Aventure par le QG ; Journal dans Progrès. */
  S.tabs = () => (S.state.arch === "B" ? ["qg", "progres", "seance", "communaute", "profil"]
    : S.state.arch === "X6" ? ["qg", "journal", "seance", "aventure", "communaute", "coach"] // contre-exemple mesuré : 6 onglets
    : ["qg", "journal", "seance", "aventure", "communaute"]);
  // Barre latérale Web (même architecture métier, toutes les destinations visibles)
  S.sideItems = () => [
    ["grp", "Mon sport"], "qg", "seance", "journal", "progres",
    ["grp", "Jeu et entraide"], "aventure", "communaute", "boutique",
    ...(S.isCoach() ? [["grp", "Coaching"], "coach"] : []),
    ["grp", "Compte"], "profil",
  ];

  S.go = (screen, extra = {}) => {
    Object.assign(S.state, { screen, sel: "", q: "", ...extra });
    if (!S.state.capture) history.pushState(null, "", "?" + new URLSearchParams(S.state));
    S.render();
    const vp = document.querySelector(".viewport");
    if (vp && !extra.keepScroll) vp.scrollTop = 0;
  };
  window.addEventListener("popstate", () => { const p = new URLSearchParams(location.search); for (const k of Object.keys(DEF)) S.state[k] = p.get(k) ?? S.state[k]; S.render(); });

  /* ---------- Coquille ---------- */
  S.statusLine = () => {
    const st = S.state;
    return `Prototype B1 · données d’exemple synthétiques · ${({ android: "Android", webm: "Web mobile", tablet: "Tablette Android", desktop: "Web bureau" })[st.plat]} ${st.w} px · architecture ${st.arch} · ${({ sportif: "sportif", suivi: "sportif suivi par un coach", coach: "Coach actif", ultra: "Coach Ultra actif", expire: "droit Coach expiré" })[st.role]} · ${({ riche: "compte riche", neuf: "compte neuf", invite: "découverte sans compte" })[st.acct]} · état ${st.cond}`;
  };

  S.topbar = (title, { back = null, onArt = false, actions = "" } = {}) => {
    const st = S.state;
    const coach = S.isCoach() && S.isPhone()
      ? `<button class="coachswitch ${S.owner(st.screen) === "coach" ? "on" : ""}" data-go="${S.owner(st.screen) === "coach" ? "qg" : "coach"}" aria-label="${S.owner(st.screen) === "coach" ? "Revenir à mon sport" : "Ouvrir l’espace Coach"}">${S.owner(st.screen) === "coach" ? ic("chevronLeft", "sm") + "Mon sport" : `<i class="dot"></i>Coach`}</button>`
      : "";
    const me = (st.arch === "A" || S.owner(st.screen) === "coach") && S.owner(st.screen) !== "profil"
      ? `<button class="mebtn" data-go="profil" aria-label="Profil, compte et réglages"><img class="avatar sm" src="${S.asset("assets/renaissance/scout-s.webp")}" alt=""></button>`
      : "";
    return `<header class="topbar ${onArt ? "on-art" : ""}">
      ${back ? `<button class="back" data-go="${back}" aria-label="Retour">${ic("chevronLeft")}</button>` : ""}
      <h1 class="ttl ${onArt ? "sr" : ""}">${title}</h1>${onArt ? '<span style="flex:1"></span>' : ""}${actions}
      <button class="iconbtn" data-go="fonctions" aria-label="Toutes les fonctions : rechercher">${ic("search")}</button>
      ${coach}${me}</header>`;
  };

  S.tabbar = () => {
    const cur = S.owner(S.state.screen);
    const curTab = S.tabs().includes(cur) ? cur : ({ progres: S.state.arch === "A" ? "journal" : "progres", journal: S.state.arch === "B" ? "progres" : "journal", aventure: S.state.arch === "B" ? "qg" : "aventure", profil: S.state.arch === "A" ? "" : "profil", boutique: "" })[cur] ?? "";
    const badge = { communaute: S.state.acct === "riche" ? 2 : 0 };
    return `<nav class="tabbar" aria-label="Navigation principale">${S.tabs().map((t) => {
      const [l, i] = D[t];
      const rec = t === "seance";
      return `<button class="tab ${rec ? "record" : ""}" data-space="${t === "journal" ? "progres" : D[t][2]}" data-go="${D[t][3]}" ${curTab === t ? 'aria-current="page"' : ""} aria-label="${l}${badge[t] ? `, ${badge[t]} invitations` : ""}"><span class="pill">${ic(i)}</span>${badge[t] ? `<span class="badge">${badge[t]}</span>` : ""}<span class="l">${l}</span></button>`;
    }).join("")}</nav>`;
  };

  S.sidebar = () => {
    const cur = S.owner(S.state.screen);
    const rail = S.state.plat === "tablet";
    const meta = { boutique: S.state.acct === "invite" ? "" : `${S.nf(S.me().credits)} cr.`, communaute: S.state.acct === "riche" ? "2 invit." : "" };
    return `<nav class="side" aria-label="Navigation principale">
      <div class="brand"><img src="${S.asset("image/titan-mark.svg")}" alt="">${rail ? "" : "TITAN"}</div>
      ${S.sideItems().map((it) => {
        if (Array.isArray(it)) return `<div class="grp">${it[1]}</div>`;
        const [l, i] = D[it];
        if (it === "seance") return `<button class="navi rec" data-go="seance" ${cur === "seance" ? 'aria-current="page"' : ""}>${ic("plus")}<span>${rail ? "Séance" : "Nouvelle séance"}</span></button>`;
        return `<button class="navi" data-space="${D[it][2]}" data-go="${D[it][3]}" ${cur === it ? 'aria-current="page"' : ""}>${ic(i)}<span>${l}</span>${meta[it] ? `<span class="meta">${meta[it]}</span>` : ""}</button>`;
      }).join("")}
      <div class="foot"><button class="navi" data-go="fonctions">${ic("search")}<span>${rail ? "Fonctions" : "Toutes les fonctions"}</span></button><button class="navi" data-go="profil">${ic("help")}<span>Aide</span></button></div>
    </nav>`;
  };

  /* Champ d'en-tête de l'espace (DESIGN.md § 4) : barre du haut posée dans la couleur de l'espace + une ligne de contexte */
  S.fieldHead = (title, sub, opts = {}) => S.isWide()
    ? S.webtop(title, opts.actions || "") + (sub ? `<div class="field slim"><p>${sub}</p></div>` : "")
    : `<div class="field head">${S.topbar(title, opts)}${sub ? `<p>${sub}</p>` : ""}</div>`;

  S.webtop = (title, actions = "") => `<header class="wtop"><h1 class="ttl">${title}</h1>${actions}<button class="findbtn" data-go="fonctions" aria-label="Rechercher une fonction ou un sport">${ic("search", "sm")}<span class="t">Rechercher une fonction, un sport…</span><kbd>/</kbd></button></header>`;

  // Chemins des ressources réelles du dépôt (le prototype vit dans docs/v2/b1/prototype)
  S.asset = (p) => "../../../../" + p;

  S.render = () => {
    const st = S.state;
    const root = document.getElementById("stage");
    const w = +st.w, h = +st.h;
    const scr = (S.screens[st.screen] || S.screens.qg)();
    const space = S.spaceOf(st.screen);
    const phone = S.isPhone();
    const android = st.plat === "android";
    const hideNav = scr.immersive;
    let body;
    if (phone) {
      body = `${android ? `<div class="sysbar" aria-hidden="true"><span>9:41</span><span>5G · 78 %</span></div>` : ""}
        <div class="viewport" style="${h ? `height:${h - 18 - (android ? 40 : 0)}px` : ""}"><div class="app phone ${hideNav ? "immersive" : ""}" data-space="${space}">${scr.html}</div></div>
        ${hideNav ? "" : S.tabbar()}${android ? `<div class="gesture" aria-hidden="true" style="position:absolute;left:0;right:0;bottom:0"><i></i></div>` : ""}`;
    } else {
      body = `<div class="viewport" style="${h ? `height:${h - 18}px` : ""}"><div class="shell ${st.plat === "tablet" ? "rail" : ""}" data-space="${space}">${hideNav && st.plat !== "desktop" ? "" : S.sidebar()}<main class="wide app" data-space="${space}">${scr.html}</main></div></div>`;
    }
    root.innerHTML = `<div class="strip" role="note">${S.statusLine()}</div><div class="frame ${phone ? "" : "web"} ${h ? "fixed" : "full"}" style="width:${w}px;${h ? `height:${h - 18}px` : ""}">${body}</div>`;
    document.title = `B1 · ${st.screen} · ${st.plat} ${st.w}`;
    if (scr.after) scr.after(root);
    S.syncControls && S.syncControls();
  };

  document.addEventListener("click", (e) => {
    const a = e.target.closest("[data-go]");
    if (a) { e.preventDefault(); const extra = a.dataset.sel ? { sel: a.dataset.sel } : {}; if (a.dataset.cond) extra.cond = a.dataset.cond; S.go(a.dataset.go, extra); }
  });
})();
