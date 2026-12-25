/* TITAN · Le calendrier des séances (HUMAN DESIGN III, lot L3 : PRO-36). Un mois à la fois, l'icône du sport dans la case. Un jour d'une
   séance l'ouvre ; un jour qui en a plusieurs les montre sous le mois. Il reçoit les séances déjà filtrées et ne lit rien ailleurs. */
(function (root) {
  "use strict";
  const UI = root.TitanUI, K = root.TitanFiche;
  const { esc, ecrire, texte } = UI;
  const T = (cle, v) => texte(`progres.${cle}`, v);
  const F = () => root.TitanFormat, SP = () => root.TitanSports;
  const majuscule = (s) => s.charAt(0).toLocaleUpperCase("fr-FR") + s.slice(1);
  const debut = (d, decalage = 0) => new Date(d.getFullYear(), d.getMonth() + decalage, 1, 12);

  /** @param {{ lignes: any[], ouvrir: (id: string) => void }} o les séances de la liste, et ce qui en ouvre une */
  function ouvrir({ lignes, ouvrir: aller }) {
    const jours = new Map();
    for (const l of lignes) { const cle = root.TitanTraining.dayOf(l); if (!jours.has(cle)) jours.set(cle, []); jours.get(cle).push(l); }
    const premier = [...jours.keys()].sort()[0], aujourdhui = debut(new Date());
    let mois = aujourdhui, choisi = "";
    const lundi = F().weekStart(new Date());
    const noms = Array.from({ length: 7 }, (_, k) => F().addDays(lundi, k)).map((d) => `<span>${esc(majuscule(d.toLocaleDateString("fr-FR", { weekday: "narrow" })))}</span>`).join("");
    const corps = document.createElement("div");
    const d = UI.feuille({ titre: T("calendrier"), contenu: corps });
    d.classList.add("titan");

    function dessiner() {
      const nombre = new Date(mois.getFullYear(), mois.getMonth() + 1, 0).getDate(), vides = (mois.getDay() + 6) % 7;
      const cases = Array.from({ length: nombre }, (_, k) => {
        const date = new Date(mois.getFullYear(), mois.getMonth(), k + 1, 12), cle = F().dateKey(date), duJour = jours.get(cle) || [];
        const place = k ? "" : ` style="grid-column-start:${vides + 1}"`;
        if (!duJour.length) return `<span data-jour="${cle}"${place}><span class="t-legende">${k + 1}</span></span>`;
        const nom = [date.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }), ...duJour.map((l) => SP().label(l.sport))].join(", ");
        const dedans = `<span class="t-legende">${k + 1}${duJour.length > 1 ? ` (${duJour.length})` : ""}</span>${UI.sport({ icone: SP().iconOf(duJour[0].sport), famille: SP().familyOf(duJour[0].sport) })}`;
        return `<button type="button" data-jour="${cle}" aria-label="${esc(nom)}"${duJour.length > 1 ? ` aria-expanded="${choisi === cle}"` : ""}${place}>${dedans}</button>`;
      }).join("");
      const avant = !premier || premier.slice(0, 7) >= F().dateKey(mois).slice(0, 7), apres = mois.getTime() >= aujourdhui.getTime();
      const vers = (pas, icone, nom, ferme) => UI.boutonIcone({ icone, nom, attrs: { "data-mois-vers": pas, disabled: ferme } });
      corps.innerHTML = `<div class="cal-tete">${vers(-1, "chevronLeft", T("moisAvant"), avant)}<h3 class="t-ligne" data-mois-nom aria-live="polite">${ecrire(majuscule(mois.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })))}</h3>${vers(1, "chevron", T("moisApres"), apres)}</div>
        <div class="cal-noms t-legende" aria-hidden="true">${noms}</div><div class="cal-mois">${cases}</div>
        <div data-du-jour>${choisi ? jours.get(choisi).map((l) => K.rangee(l, { dite: F().time(root.TitanTraining.shown(l)) })).join("") : ""}</div>`;
    }
    dessiner();
    corps.addEventListener("click", (e) => {
      const b = e.target instanceof Element ? e.target.closest("button[data-jour], [data-mois-vers], [data-open]") : null;
      if (!(b instanceof HTMLElement)) return;
      const partir = (id) => { d.close(); aller(id); };
      if (b.dataset.open) { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); return partir(b.dataset.open); }
      let garde = "";
      if (b.dataset.jour) {
        const duJour = jours.get(b.dataset.jour);
        if (duJour.length === 1) return partir(K.idOf(duJour[0]));
        choisi = choisi === b.dataset.jour ? "" : b.dataset.jour; garde = `[data-jour="${b.dataset.jour}"]`;
      } else { mois = debut(mois, Number(b.dataset.moisVers)); choisi = ""; garde = `[data-mois-vers="${b.dataset.moisVers}"]:not(:disabled)`; }
      dessiner();
      /** @type {HTMLElement | null} */ (corps.querySelector(garde) || corps.querySelector("[data-mois-vers]:not(:disabled)"))?.focus();
      if (choisi) corps.querySelector("[data-du-jour]").scrollIntoView({ block: "nearest" });
    });
    return d;
  }

  root.TitanCalendrier = { ouvrir };
})(window);
