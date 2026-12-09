// The glo-color-swatch app checks nothing and prints no value until the first click; mirror the current variant on load.
(() => {
  const sync = () => {
    const groups = document.querySelectorAll('.swatch--gl');
    if (!groups.length) return false;
    groups.forEach((group) => {
      const name = group.querySelector('.name-option')?.dataset.name;
      const current = [...document.querySelectorAll('variant-selects input[data-option-name]:checked')].find(
        (input) => input.dataset.optionName === name
      );
      const swatch = [...group.querySelectorAll('input[name^="globo-option"]')].find((i) => i.value === current?.value);
      if (!swatch) return;
      swatch.checked = true;
      const label = group.querySelector('.name-variant');
      if (label) label.replaceChildren(Object.assign(document.createElement('span'), { textContent: ': ' }), swatch.value);
    });
    return true;
  };

  if (sync()) return;
  const observer = new MutationObserver(() => sync() && observer.disconnect());
  observer.observe(document.body, { childList: true, subtree: true });
})();
