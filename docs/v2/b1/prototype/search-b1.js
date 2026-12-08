/* TITAN B1 — proposition de recherche de sports (référence pour B2, non branchée au produit).
   Classement réel de TitanSports.search, puis une faute tolérée par mot de 5 lettres ou plus et requêtes à plusieurs mots.
   Même logique que docs/v2/b1/tools/sport-search-eval.mjs, qui la mesure sur 42 requêtes. */
(function () {
  "use strict";
  const B1 = (window.B1 = window.B1 || {});
  function dl1(a, b) {
    if (a === b) return true;
    const la = a.length, lb = b.length;
    if (Math.abs(la - lb) > 1) return false;
    let i = 0; while (i < la && i < lb && a[i] === b[i]) i++;
    if (la === lb) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
    return la > lb ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
  }
  B1.searchB1 = function (query, { limit = 12 } = {}) {
    const S = window.TitanSports;
    if (!S) return [];
    const base = S.search(query, { limit: 400 });
    const seen = new Map(base.map((r) => [r.id, r]));
    const q = S.norm(query);
    if (!q) return [];
    const qWords = q.split(" ").filter(Boolean);
    for (const s of S.all()) {
      if (seen.has(s.id)) continue;
      const words = [S.norm(s.label), ...S.aliasesOf(s.id).map(S.norm)].join(" ").split(" ").filter(Boolean);
      const ok = qWords.every((w) => words.some((x) => x.startsWith(w) || (w.length >= 5 && (dl1(w, x) || dl1(w, x.slice(0, w.length))))));
      if (ok) seen.set(s.id, { id: s.id, label: s.label, family: s.family, form: s.form, score: 30, fuzzy: true });
    }
    return [...seen.values()].sort((a, b) => b.score - a.score || a.label.localeCompare(b.label, "fr")).slice(0, limit);
  };
})();
