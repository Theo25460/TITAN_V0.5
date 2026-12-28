/* TITAN · La semaine des amis (mission F11), en tête du Fil : qui a bougé cette semaine, même si personne n'a publié, et « Encourager » en un
   geste. Seulement des amis qui ont choisi de montrer leurs jours actifs, par ordre alphabétique (js/core/semaine-amis.js) : ni rang, ni
   nombre de jours, ni mot sur une personne absente. Sans titan_week_cheers_v1 sur le serveur, chacun ouvre sa fiche, sans « Encourager ». */
(function (root) {
  "use strict";
  const C = root.TitanCommunaute, UI = root.TitanUI, S = root.TitanSemaineAmis;
  if (!C || !UI || !S || !C.amis) return;
  const { rpc, faire, portrait, gestes } = C, { esc, ecrire } = UI, F = () => root.TitanFormat;
  const T = (cle, v) => C.T(`semaineAmis.${cle}`, v);
  C.messages.WEEK_CHEER_GONE = T("partie");
  /** Des visages entiers, sur une ligne qui ne glisse jamais sous le doigt ; au-delà, « Tous » ouvre la liste. */
  const large = root.matchMedia("(min-width: 700px)"), moyen = root.matchMedia("(min-width: 380px)");
  const places = () => (large.matches ? 6 : moyen.matches ? 4 : 3);
  for (const m of [large, moyen]) m.addEventListener("change", () => { if (C.etat() === "pret") C.dessiner(); });
  const liste = (v) => (Array.isArray(v) ? v : []);
  const lu = C.lecture({ nom: "titan_week_cheers_v1", recevoir: (r) => ({ donnes: new Set(liste(r?.given)), recus: liste(r?.received) }) });
  const la = () => S.bouge(C.amis());
  const pret = () => Boolean(lu.valeur());
  /** « Hier », pour qui montre aussi son dernier jour ; sinon, ce que la bande dit déjà : cette personne a bougé. */
  const jour = (p) => { const d = (p.last_active && F().relativeDay(p.last_active)) || T("bouge"); return `<span class="t-secondaire">${ecrire(d.charAt(0).toUpperCase() + d.slice(1))}</span>`; };
  function encourager(p) {
    const fait = lu.valeur().donnes.has(p.id);
    return `<button type="button" class="cm-encourager" data-geste="semaine-encourager" data-id="${esc(p.id)}" aria-pressed="${fait}">${fait ? UI.icone("check") : ""}<span>${ecrire(T(fait ? "envoye" : "encourager"))}</span><span class="hors-ecran">, ${esc(p.name)}</span></button>`;
  }
  const fiche = (p, classe, dedans) => `<button type="button" class="${classe}" data-geste="personne" data-id="${esc(p.id)}" aria-haspopup="dialog">${dedans}</button>`;
  function place(p, nom) {
    const qui = `${portrait(p)}<span class="t-etiquette">${ecrire(nom)}</span>${jour(p)}`;
    return `<li data-qui="${esc(nom)}">${pret() ? `<div class="cm-bouge">${qui}</div>${encourager(p)}` : fiche(p, "cm-bouge", qui)}</li>`;
  }
  /** Qui m'encourage cette semaine : des prénoms, dans une phrase. */
  function recusHtml() {
    const { noms, autres } = S.recus(lu.valeur()?.recus);
    if (!noms.length) return "";
    return `<p class="t-texte" data-encouragements>${ecrire(autres ? T("recusAutres", { noms: noms.join(", "), n: autres }) : noms.length > 1 ? T("recusDeux", { a: noms[0], b: noms[1] }) : T("recusUn", { nom: noms[0] }))}</p>`;
  }
  function html() {
    const amis = la(), recus = recusHtml();
    if (!amis.length && !recus) return "";
    const noms = S.courts(amis), tous = amis.length > places() ? `<li><button type="button" class="cm-bouge" data-geste="semaine-tous" aria-haspopup="dialog"><span class="av libre" aria-hidden="true">+${amis.length - places()}</span><span class="t-etiquette">${ecrire(T("voir"))}<span class="hors-ecran">, ${amis.length}</span></span></button></li>` : "";
    // Un ou deux amis en tout : la place libre invite quelqu'un.
    const inviter = C.amis().length < 3 ? `<li><button type="button" class="cm-bouge" data-geste="inviter" aria-haspopup="dialog"><span class="av libre">${UI.icone("plus")}</span><span class="t-etiquette">${ecrire(C.T("amiPage.inviter"))}</span></button></li>` : "";
    return `<section class="cm-semaine-amis" aria-labelledby="cm-semaine-amis"><h2 class="hors-ecran" id="cm-semaine-amis">${ecrire(T("titre"))}</h2>${recus}${amis.length ? `<ul class="cm-bande">${amis.slice(0, places()).map((p) => place(p, noms.get(p.id))).join("")}${tous}${inviter}</ul>` : ""}</section>`;
  }
  gestes["semaine-tous"] = () => C.feuille({ titre: T("titre"), html: () => {
    const amis = la();
    return amis.length ? `<ul class="cm-liste">${amis.map((p) => `<li class="lig">${fiche(p, "cm-qui", `${portrait(p)}<span class="c"><span class="t-ligne">${ecrire(p.name)}</span>${jour(p)}</span>`)}${pret() ? encourager(p) : ""}</li>`).join("")}</ul>` : null;
  } });
  gestes["semaine-encourager"] = async (b) => {
    const id = b.dataset.id, oui = b.getAttribute("aria-pressed") !== "true";
    const { ok, valeur, ferme } = await faire(b, (j) => rpc("titan_week_cheer_v1", { p_to: id, p_on: oui }, j), { relire: false, muet: true, social: true });
    if (ok) { lu.poser(valeur); return C.dessiner(); }
    // Un refus veut souvent dire que la situation a changé : l'écran la relit.
    if (!ferme && navigator.onLine) { void lu.demander(true); void C.charger(); }
  };
  C.semaine = {
    html, la: () => la().length > 0, lire: (force) => lu.demander(force === true), oublier: () => lu.oublier(),
    /** Mes amis ne voient pas ma semaine : le réglage, quand le Fil est vide. */
    montrerHtml: () => (C.amis().length && root.state?.user?.privacy?.showStats === false ? `<div class="cm-montrer">${UI.bouton({ libelle: T("montrer"), genre: "texte", petit: true, href: "/reglages#confidentialite", attrs: { "data-montrer": true } })}<p class="t-secondaire">${ecrire(T("montrerQuoi"))}</p></div>` : ""),
    /** Des amis montrent leur semaine, et elle commence : une phrase sur ce qui vient, rien sur qui n'a pas encore bougé. */
    aVenir: () => !la().length && C.amis().some((a) => Number.isFinite(a.week_days)),
  };
})(window);
