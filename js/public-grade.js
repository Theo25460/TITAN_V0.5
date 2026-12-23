(() => {
  const picker = document.querySelector("[data-grade-picker]");
  const select = picker.querySelector("select");
  const result = picker.parentElement.querySelector("strong");
  result.setAttribute("aria-live", "polite");
  const show = () => {
    const option = select.selectedOptions[0];
    result.textContent = option.value + " ≈ " + option.dataset.match;
  };
  select.addEventListener("change", show);
  picker.hidden = false;
  show();
})();
