// The table and the quick lookup share the same source. Keep every pair available without JS.
export const grades = [
  ["4", "V0"], ["5", "V1"], ["5+", "V2"], ["6A ou 6A+", "V3"], ["6B ou 6B+", "V4"],
  ["6C ou 6C+", "V5"], ["7A", "V6"], ["7A+", "V7"], ["7B ou 7B+", "V8"],
  ["7C", "V9"], ["7C+", "V10"], ["8A", "V11"],
];

// French sport grades and YDS. Rows checked on 23/12/2026 against several published tables that agree on them; where they differ
// (6c+), both neighbours are given. UIAA is left out on purpose: the same tables put 6a at VI or at VI+.
export const routeGrades = [
  ["5a", "5.7"], ["5b", "5.8"], ["5c", "5.9"], ["6a", "5.10a"], ["6a+", "5.10b"], ["6b", "5.10c"], ["6b+", "5.10d"], ["6c", "5.11a"],
  ["6c+", "5.11b ou 5.11c"], ["7a", "5.11d"], ["7a+", "5.12a"], ["7b", "5.12b"], ["7b+", "5.12c"], ["7c", "5.12d"], ["7c+", "5.13a"], ["8a", "5.13b"],
];

const lookup = ({ rows, start, note, label, left, right, anchor }) => {
  const options = (from, to) => rows.map((r) => r[from].split(" ou ").map((g) => `<option value="${g}" data-match="${r[to]}"${g === start ? " selected" : ""}>${g}</option>`).join("")).join("");
  return `<div class="pub-sample quick-grade">
  <strong>${start} ≈ ${rows.find((r) => r[0].split(" ou ").includes(start))[1]}</strong>
  <span>${note}</span>
  <div hidden data-grade-picker>
    <label for="grade-choice">${label}</label>
    <select class="asc-input" id="grade-choice">
      <optgroup label="${left}">${options(0, 1)}</optgroup>
      <optgroup label="${right}">${options(1, 0)}</optgroup>
    </select>
  </div>
  <a class="pub-link" href="#${anchor}">Voir le tableau complet ↓</a>
</div>`;
};
export const gradeLookup = lookup({ rows: grades, start: "6A", note: "En bloc, à titre indicatif. En voie, le 6a suit une autre échelle.", label: "Ta cotation de bloc", left: "Fontainebleau", right: "V-scale", anchor: "tableau-bloc" });
export const routeGradeLookup = lookup({ rows: routeGrades, start: "6a", note: "En voie, à titre indicatif. En bloc, le 6A suit une autre échelle.", label: "Ta cotation de voie", left: "Française", right: "YDS (États-Unis)", anchor: "tableau-voie" });

const series = [10, 9, 8].map((reps, i) => `<div class="load-row">
  <span>${i+1}</span>
  <input class="asc-input" inputmode="numeric" aria-label="Répétitions, série ${i+1}" maxlength="4" value="${reps}">
  <input class="asc-input" inputmode="decimal" aria-label="Charge totale en kg, série ${i+1}" maxlength="7" value="50">
  <button type="button" class="asc-btn asc-btn-ghost" aria-label="Retirer la série ${i+1}">×</button>
</div>`).join("");

export const volumeTool = `<div class="pub-wrap"><section class="load-tool" aria-labelledby="calc-title">
  <h2 id="calc-title">Tes séries</h2>
  <p>Remplace l’exemple par tes chiffres. Pour deux haltères utilisés ensemble, indique leur poids total.</p>
  <div data-load-editor hidden>
    <div class="load-row" aria-hidden="true"><span>N°</span><span>Répétitions</span><span>Charge (kg)</span></div>
    <div data-series>${series}</div>
    <div class="pub-cta"><button class="asc-btn asc-btn-secondary" type="button" data-add>+ Une série</button>
    <button class="asc-btn asc-btn-ghost" type="button" data-clear>Effacer</button></div>
    <output aria-live="polite" aria-atomic="true"></output>
  </div>
  <noscript>Active JavaScript pour modifier les séries. Le calcul détaillé reste disponible ci-dessous.</noscript>
  <p class="pub-fine">Calcul dans ce navigateur, sans sauvegarde. Les chiffres ne sont pas transférés au carnet.</p>
  <a class="pub-link" href="/onboarding?sport=muscu_gym">Ouvrir mon carnet de musculation gratuit →</a>
</section></div>`;
