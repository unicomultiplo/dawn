// Liquid can't see the query string, so the applied chip is marked here.
(() => {
  const filters = (url) =>
    [...url.searchParams]
      .filter(([key, value]) => key.startsWith('filter.') && value)
      .map((pair) => pair.join('='))
      .sort()
      .join('&');

  const markChips = () => {
    const here = new URL(window.location.href);
    document.querySelectorAll('.collection-shortcuts__chips a').forEach((chip) => {
      const url = new URL(chip.href);
      if (url.pathname === here.pathname && filters(url) === filters(here)) chip.setAttribute('aria-current', 'page');
      else chip.removeAttribute('aria-current');
    });
  };

  markChips();
  // The filter drawer changes the URL without a reload, then replaces the grid.
  const grid = document.getElementById('ProductGridContainer');
  if (grid) new MutationObserver(markChips).observe(grid, { childList: true });
})();
