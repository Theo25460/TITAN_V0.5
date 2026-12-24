/* TITAN · La carte publique, dessinée pareil partout (L7 : PRF-11) : la page /u/<lien> que les autres ouvrent, et l'aperçu au-dessus
   des interrupteurs dans le Profil. Elle reçoit ce que la personne a choisi de montrer et rend du HTML ; elle ne lit rien. */
(function (root) {
  "use strict";
  const UI = root.TitanUI;
  const { esc, ecrire, texte, icone, rangee } = UI;
  const T = (cle, v) => texte(`profil.publique.${cle}`, v);
  const F = () => root.TitanFormat, SP = () => root.TitanSports, P = () => root.TitanProgress;
  const AVATARS = ["scout", "ranger", "keeper", "artisan", "navigator", "sentinel"], CADRE = /^frame-[a-z]+$/;
  const CHAPITRES = ["compass", "route", "journal", "leaf", "layers", "target", "bolt", "shield", "crown"];

  /** Un insigne d'aventure prend l'icône de son chapitre et la couleur de son monde ; un titre d'expédition, une montagne.
      @param {{ key: string, label?: string | null }} x */
  function insigne(x) {
    const C = root.TitanCodex, m = /^chapter:(\w+):([1-9])$/.exec(x?.key || ""), monde = m ? C?.worlds?.find((w) => w.id === m[1]) : null;
    return { nom: root.TitanTitles?.label(x?.key, { catalog: C, serverLabel: x?.label }) || "", icone: m ? CHAPITRES[Number(m[2]) - 1] : "mountain", couleur: /^#[0-9a-f]{6}$/i.test(monde?.color || "") ? monde.color : "" };
  }
  const medaille = (i) => `<span class="pf-medaille"${i.couleur ? ` style="--monde:${i.couleur}"` : ""} aria-hidden="true">${icone(i.icone)}</span>`;
  const trio = (liste) => { const dits = liste.map(insigne).filter((i) => i.nom); return dits.length ? `<ul class="pf-trio" data-carte-vitrine aria-label="${esc(T("vitrine"))}">${dits.map((i) => `<li class="bloc" data-insigne>${medaille(i)}<span class="t-etiquette">${ecrire(i.nom)}</span></li>`).join("")}</ul>` : ""; };
  const portrait = (avatar, cadre, taille) => `<span class="pf-portrait"${CADRE.test(cadre || "") ? ` data-frame="${esc(cadre)}"` : ""}><img src="/assets/renaissance/${AVATARS.includes(avatar) ? avatar : "scout"}-s.webp" alt="" width="${taille}" height="${taille}"></span>`;
  const chiffres = (t) => { const [n, unite] = F().hours(Number(t.minutes) || 0).split(" "); return `<ul class="pf-chiffres" data-carte-totaux>${[[F().number(t.sessions), texte("profil.seances", { n: t.sessions })], [n, `${unite} ${texte("profil.heures")}`], [F().number(t.weeks), texte("profil.actives", { n: t.weeks })]].map(([v, nom]) => `<li>${UI.chiffre({ valeur: v })} <span class="t-secondaire">${ecrire(nom)}</span></li>`).join("")}</ul>`; };
  const niveauSport = (s) => P().masteryLevel((Number(s.minutes) || 0) / 60, Number(s.weeks) || 0).level;
  const visuel = (id) => UI.sport({ icone: SP().iconOf(id), famille: SP().familyOf(id) });

  /** c : la réponse de titan_public_card, plus titre et vitrine ({ key, label }). apercu : la même carte, en réduit, dans le Profil. */
  function html(c, { apercu = false } = {}) {
    const grade = c.level ? root.TitanEffort.rank(c.level).name : "", H = apercu ? "p" : "h1";
    const depuis = c.member_since ? new Date(`${c.member_since}-01T12:00:00Z`).toLocaleDateString("fr-FR", { month: "long", year: "numeric" }) : "";
    const titre = c.titre?.key ? insigne(c.titre).nom : "";
    const sports = (c.sports || []).slice(0, apercu ? 6 : undefined), expeditions = c.titles || [], insignes = Number(c.insignia) || 0;
    const nomsSports = !sports.length ? "" : apercu
      ? `<ul class="pf-sports" data-carte-sports aria-label="${esc(T("sports"))}">${sports.map((s) => `<li>${visuel(s.sport)}<span class="hors-ecran">${esc(`${SP().label(s.sport)}, ${texte("profil.sport", { n: niveauSport(s) })}`)}</span></li>`).join("")}</ul>`
      : `<section class="pf-sec" data-carte-sports><h2 class="t-section">${ecrire(T("sports"))}</h2>${sports.map((s) => rangee({ visuel: visuel(s.sport), titre: SP().label(s.sport), detail: texte("profil.pratique", { duree: F().duration(Number(s.minutes) || 0), semaines: texte("profil.semaines", { n: Number(s.weeks) || 0 }) }), complement: texte("profil.sport", { n: niveauSport(s) }), attrs: { "data-sport": s.sport } })).join("")}</section>`;
    const gagnes = [...expeditions.map((t) => rangee({ visuel: icone("mountain"), titre: t.title, detail: t.expedition || "" })), ...(insignes ? [rangee({ visuel: icone("compass"), titre: T("insignes", { n: insignes }) })] : [])].join("");
    return `<article class="pf-carte${apercu ? " bloc" : ""}">
      <div class="pf-moi">${portrait(c.avatar, c.appearance?.frame, apercu ? 72 : 88)}<div><${H} class="t-titre" data-carte-nom>${ecrire(c.name)}</${H}>${titre ? `<p class="t-secondaire" data-carte-titre>${ecrire(titre)}</p>` : ""}
        ${grade ? `<p class="t-etiquette" data-carte-niveau>${ecrire(texte("profil.niveau", { n: c.level, grade }))}</p>` : ""}${!apercu && depuis ? `<p class="t-secondaire">${ecrire(texte("profil.membre", { mois: depuis }))}</p>` : ""}</div></div>
      ${c.totals ? chiffres(c.totals) : ""}${apercu ? nomsSports : ""}${apercu ? "" : trio(c.vitrine || [])}${apercu ? "" : nomsSports}
      ${apercu ? (c.vitrine || []).length ? trio(c.vitrine) : "" : gagnes ? `<section class="pf-sec" data-carte-insignes><h2 class="t-section">${ecrire(T("gagnes"))}</h2>${gagnes}</section>` : ""}</article>`;
  }
  root.TitanCarteAthlete = { html, insigne, medaille, trio, portrait };
})(window);
