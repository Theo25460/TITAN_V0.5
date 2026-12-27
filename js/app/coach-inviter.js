/* TITAN · Inviter (HUMAN DESIGN III, lot L8 ; mission N9). Un code pour une personne, comme avant ; drapeau screens.coach_invites ouvert, un lien
   qui ouvre la page de l'accord. Avec Coach Ultra, une liste collée ou un fichier CSV donne un lien par personne : les noms et les adresses se
   lisent sur cet appareil et n'en partent jamais, le serveur ne reçoit qu'un nombre. Le code voyage dans la fin de l'adresse (#invitation=…),
   que le navigateur n'envoie à aucun serveur ; la page la retire dès qu'elle l'a lue. */
(root => (root.TitanCoachModules ||= []).push((C) => {
  "use strict";
  const { T, UI } = C, P = root.TitanCoachUI;
  const { esc, ecrire } = UI;
  const t = (cle, v) => T(`plusieurs.${cle}`, v), FN = "titan_coach_invites_v1", GARDE = "titan_invitation_coach_v1", FIN = /^#invitation=([0-9a-f]{48})$/i, POIDS = 300000, MAX = 60;
  const parLien = () => C.drapeau("screens.coach_invites"), ouvert = () => parLien() && C.acces().offre?.plan === "coach_pro";
  const lienDe = (token) => `${location.origin}/coaching#invitation=${token}`;
  const libres = () => Math.max(0, C.acces().places - C.mesLiens("coach").length - (C.instantane()?.invites || []).length);
  const pleinHtml = () => `<p class="t-texte" data-places-pleines>${ecrire(T(C.acces().offre ? "invitation.pleinPhrase" : "places.pauseSans"))}</p>${P.boutons(UI.bouton({ libelle: T("places.offres"), href: "/pour-les-coachs" }))}`;
  /** Copie, ou dit que la copie est faite ; sans presse-papiers, le champ se sélectionne. */
  async function copier(dit, fait, champ) {
    try { await navigator.clipboard.writeText(dit); UI.message({ texte: fait }); } catch { champ?.select?.(); }
  }

  /* ---------- Une personne ---------- */
  C.gestes["data-invite"] = async (b) => {
    const j = C.job(), { ok, valeur: r } = await C.faire(b, (jj) => C.rpc("invite", {}, jj).catch((e) => { if (e?.message === "COACH_CAPACITY") return { plein: true }; throw e; }), { relit: false, social: true });
    if (!ok) return;
    // Plus de place : les deux façons d'en retrouver une, au même endroit. L'offre a pu finir depuis l'ouverture de la page : tout se relit d'abord.
    if (r?.plein) { await C.charger(); return void (C.courant(j) && C.feuille({ titre: T(C.acces().offre ? "invitation.plein" : "invitation.sansOffre"), contenu: pleinHtml() })); }
    const lien = parLien(), champ = (id, valeur, nom, attrs) => `<div class="cm-lien"><input id="${id}" class="t-texte" readonly value="${esc(valeur)}" aria-label="${esc(nom)}">${UI.boutonIcone({ icone: "copy", nom: T(attrs === "data-copier-lien" ? "invitation.copierLien" : "invitation.copier"), attrs: { [attrs]: true } })}</div>`;
    const d = C.feuille({
      titre: T(lien ? "invitation.titreLien" : "invitation.titre"),
      contenu: `<p class="t-texte">${ecrire(T("invitation.phrase"))}</p>${lien ? champ("co-lien", lienDe(r.token), T("invitation.lien"), "data-copier-lien") : ""}${lien ? P.phrase(T("invitation.ouCode")) : ""}${champ("co-token", r.token, T("invitation.code"), "data-copier-code")}${P.phrase(T("invitation.fin", { jour: P.jour(r.expires_at) }))}`,
      pied: UI.bouton({ libelle: T(lien ? "invitation.envoyerLien" : "invitation.envoyer"), icone: "share", attrs: { "data-envoyer-code": true } }),
    });
    C.charger();
    d?.addEventListener("click", async (e) => {
      const x = e.target instanceof Element ? e.target.closest("[data-copier-code], [data-copier-lien], [data-envoyer-code]") : null;
      if (!x || !C.courant(j) || !d.open) return;
      const envoyer = x.hasAttribute("data-envoyer-code"), leLien = lien && !x.hasAttribute("data-copier-code"), dit = leLien ? lienDe(r.token) : r.token;
      if (envoyer && navigator.share) try { return void await navigator.share({ text: `${T(lien ? "invitation.messageLien" : "invitation.message")} ${dit}` }); } catch (err) { if (err?.name === "AbortError") return; }
      if (C.courant(j) && d.open) await copier(dit, T(leLien ? "invitation.lienCopie" : "invitation.copie"), d.querySelector(leLien ? "#co-lien" : "#co-token"));
    });
  };
  C.gestes["data-cancel-invite"] = (b, id) => C.confirmer({ titre: T("invitations.annulerTitre"), phrase: T("invitations.annulerPhrase"), oui: T("invitations.annulerOui"), danger: true }, (j) => C.rpc("cancel_invite", { id }, j), { dit: T("invitations.annulee") });

  /* ---------- Plusieurs personnes ---------- */
  C.gestes["data-inviter-plusieurs"] = async (b) => {
    const { ok } = await C.faire(b, async () => { try { await root.TitanNouvelle.charger({ TitanCoachRapport: "/js/core/coach-rapport.js?v=1" }); } catch { throw Object.assign(Error("fichiers"), { dit: T("rapports.fichiersPanne") }); } }, { relit: false });
    if (ok && ouvert()) ouvrir();
  };
  function ouvrir() {
    const R = root.TitanCoachRapport, d = C.feuille({ titre: t("titre"), large: true, attrs: { "data-plusieurs": true }, contenu: '<div data-corps tabindex="-1" class="co-verifie"></div>', pied: '<p class="t-secondaire e" role="alert" data-erreur></p><p class="t-secondaire" role="status" data-etat></p><div data-boutons></div>' });
    if (!d) return;
    let gens = [], garde = new Set(), faits = null, brut = "";
    const corps = d.querySelector("[data-corps]"), pied = d.querySelector("[data-boutons]"), erreur = d.querySelector("[data-erreur]"), n = () => garde.size;
    function boutons() {
      const trop = n() > Math.min(libres(), MAX);
      pied.innerHTML = faits ? UI.bouton({ libelle: t("telecharger"), icone: "download", attrs: { "data-plusieurs-liste": true } }) : gens.length ? `<div class="question">${UI.bouton({ libelle: n() ? t("creer", { n: n() }) : t("personne"), inactif: !n() || trop, attrs: { "data-plusieurs-creer": true } })}${UI.bouton({ libelle: t("autreListe"), genre: "second", attrs: { "data-plusieurs-retour": true } })}</div>` : UI.bouton({ libelle: t("lire"), attrs: { "data-plusieurs-lire": true } });
      erreur.textContent = !faits && gens.length && trop ? UI.insecables(t("trop", { n: n(), places: t("places", { n: Math.min(libres(), MAX) }) })) : "";
    }
    function peindre() {
      corps.innerHTML = faits ? `<div class="co-bloc"><p class="t-ligne" data-plusieurs-faits>${ecrire(t("faits", { n: faits.length }))}</p>${P.phrase(t("uneFois"))}</div>${P.liste(faits.map((x, k) => `<div class="lig"><span class="c"><span class="t-ligne">${ecrire(x.nom)}</span><span class="t-secondaire">${ecrire(x.email || t("jusque", { jour: P.jour(x.fin) }))}</span></span>${P.petit(t(x.parti ? "encore" : "envoyer"), { "data-plusieurs-envoyer": String(k), "aria-label": t("envoyerA", { nom: x.nom }) }, x.parti ? "texte" : "second")}</div>`))}`
        : gens.length ? `<div class="co-bloc"><p class="t-ligne">${ecrire(t("lues", { n: gens.length }))}</p>${P.phrase(t("places", { n: libres() }))}</div><div>${gens.map((x, k) => `<label class="co-effet"><span class="co-case"><input type="checkbox" data-plusieurs-qui="${k}"${garde.has(k) ? " checked" : ""}></span><span class="c"><span class="t-ligne">${ecrire(x.nom)}</span>${x.email && x.email !== x.nom ? `<span class="t-secondaire">${ecrire(x.email)}</span>` : ""}</span></label>`).join("")}</div>`
          : `<form class="co-forme" novalidate><p class="t-texte">${ecrire(t("phrase"))}</p>${P.zone({ id: "co-plusieurs", nom: "liste", libelle: t("liste"), valeur: brut, max: 20000, lignes: 7 })}<div class="cm-boutons"><label class="bt c p44"><span>${ecrire(t("fichier"))}</span><input type="file" class="hors-ecran" accept=".csv,.txt,text/csv,text/plain" data-plusieurs-fichier></label></div>${P.phrase(t("prive"))}</form>`;
      boutons();
      d.querySelector(".feuille-corps").scrollTop = d.scrollTop = 0;
    }
    function lire(texte) {
      brut = texte.slice(0, 20000);
      gens = R.personnes(texte).slice(0, 200);
      if (!gens.length) { erreur.textContent = UI.insecables(t("vide")); return; }
      garde = new Set(gens.map((_, k) => k));
      peindre();
      corps.focus({ preventScroll: true });
    }
    d.addEventListener("change", async (e) => {
      const i = e.target;
      if (!(i instanceof HTMLInputElement)) return;
      if (i.dataset.plusieursQui) { garde[i.checked ? "add" : "delete"](Number(i.dataset.plusieursQui)); return boutons(); }
      const f = i.files?.[0];
      if (!f) return;
      erreur.textContent = "";
      if (f.size > POIDS || /officedocument|ms-excel\.sheet/.test(f.type)) { i.value = ""; erreur.textContent = UI.insecables(t("refuse")); return; }
      const octets = await f.arrayBuffer();
      // Un tableur français écrit encore souvent en Windows-1252 : l'UTF-8 d'abord, l'autre s'il ne se lit pas.
      let texte; try { texte = new TextDecoder("utf-8", { fatal: true }).decode(octets); } catch { texte = new TextDecoder("windows-1252").decode(octets); }
      if (!d.open) return;
      if (texte.includes("\0")) { i.value = ""; erreur.textContent = UI.insecables(t("refuse")); return; }
      lire(texte);
    });
    d.addEventListener("click", async (e) => {
      const x = e.target instanceof Element ? e.target.closest("button") : null;
      if (!(x instanceof HTMLButtonElement) || C.occupe() || !C.vivante()) return;
      if (x.hasAttribute("data-plusieurs-lire")) return lire(corps.querySelector("textarea").value);
      if (x.hasAttribute("data-plusieurs-retour")) { gens = []; return peindre(); }
      if (x.hasAttribute("data-plusieurs-creer")) {
        const choisis = [...garde].sort((a, b) => a - b).map((k) => gens[k]), { ok, valeur } = await C.faire(x, (j) => C.rpc("", { p_count: choisis.length }, j, FN, true), { relit: false, social: true });
        if (!ok || !Array.isArray(valeur?.rows) || valeur.rows.length !== choisis.length) return;
        faits = choisis.map((g, k) => ({ ...g, token: valeur.rows[k].token, fin: valeur.rows[k].expires_at }));
        C.charger();
        if (d.open) { peindre(); corps.focus({ preventScroll: true }); }
        return;
      }
      if (x.hasAttribute("data-plusieurs-liste")) {
        const url = URL.createObjectURL(new Blob([R.csv([[t("colonnes.nom"), t("colonnes.email"), t("colonnes.lien"), t("colonnes.fin")], ...faits.map((g) => [g.nom, g.email, lienDe(g.token), P.jour(g.fin)])])], { type: "text/csv;charset=utf-8" })), a = Object.assign(document.createElement("a"), { href: url, download: `${t("nomFichier")}.csv` });
        document.body.append(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
        return;
      }
      const g = x.dataset.plusieursEnvoyer && faits?.[Number(x.dataset.plusieursEnvoyer)];
      if (!g) return;
      const dit = `${t("bonjour", { nom: g.nom === g.email ? "" : root.TitanCoachTraiter.prenom(g.nom) }).replace(/ ,/, ",")}\n\n${T("invitation.messageLien")} ${lienDe(g.token)}`;
      if (g.email) { const a = Object.assign(document.createElement("a"), { href: `mailto:${encodeURIComponent(g.email).replace("%40", "@")}?subject=${encodeURIComponent(t("objet"))}&body=${encodeURIComponent(dit)}` }); a.click(); }
      else if (navigator.share) try { await navigator.share({ text: dit }); } catch (err) { if (err?.name === "AbortError") return; await copier(dit, T("invitation.lienCopie")); }
      else await copier(dit, T("invitation.lienCopie"));
      g.parti = true;
      if (d.open && x.isConnected) x.querySelector("span").textContent = t("encore");
    });
    peindre();
  }

  /* ---------- Le lien, chez le sportif ---------- */
  const garder = (code) => { try { if (code) sessionStorage.setItem(GARDE, code); else sessionStorage.removeItem(GARDE); } catch { /* le lien se rouvre */ } };
  let attendue = "";
  function lireAdresse() {
    const code = FIN.exec(location.hash)?.[1];
    if (code) { attendue = code; garder(code); try { history.replaceState(history.state, "", location.pathname + location.search); } catch { /* l'adresse garde sa fin */ } } else if (!attendue) try { attendue = /^[0-9a-f]{48}$/i.exec(sessionStorage.getItem(GARDE) || "")?.[0] || ""; } catch { /* rien n'attend */ }
  }
  lireAdresse();
  /** Le compte est ouvert et ses suivis sont lus : le nom du coach, puis l'accord. Un code ne se présente qu'une fois. */
  async function presenter() {
    if (!attendue || C.ici().cote !== "athlete" || !C.instantane() || C.occupe() || document.querySelector("dialog[open]")) return;
    const code = attendue;
    attendue = ""; garder("");
    const { ok, valeur } = await C.faire(null, (j) => C.rpc("preview", { token: code }, j), { relit: false });
    if (ok) C.mon.accepter(code, valeur?.coach_name || T("ceCoach"));
  }
  root.addEventListener("hashchange", () => { lireAdresse(); presenter(); });

  C.inviter = {
    attend: () => Boolean(attendue), presenter,
    rangee: () => (ouvert() ? UI.rangee({ visuel: UI.icone("userPlus"), titre: t("titre"), detail: t("detail"), action: true, attrs: { "data-inviter-plusieurs": true, "aria-haspopup": "dialog" } }) : ""),
  };
}))(window);
