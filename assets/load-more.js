// The browser does not restore appended cards on Back (bfcache misses here), so the grid and
// scroll position are kept in sessionStorage under the page URL and put back on back_forward.
{
  let loaded = false;
  let checkedBack = false;

  const storageKey = () => `load-more:${location.pathname}${location.search}`;

  window.addEventListener('pagehide', () => {
    try {
      if (!loaded) return sessionStorage.removeItem(storageKey());
      const html = document.getElementById('product-grid').innerHTML;
      const more = document.querySelector('load-more').outerHTML;
      sessionStorage.setItem(storageKey(), JSON.stringify({ html, more, y: window.scrollY }));
    } catch {}
  });

  class LoadMore extends HTMLElement {
    connectedCallback() {
      this.link = this.querySelector('a');
      this.link?.addEventListener('click', (event) => {
        event.preventDefault();
        this.load();
      });
      if (checkedBack) return;
      checkedBack = true;
      if (performance.getEntriesByType('navigation')[0]?.type === 'back_forward') this.restore();
    }

    restore() {
      let saved;
      try {
        saved = JSON.parse(sessionStorage.getItem(storageKey()) || 'null');
      } catch {}
      if (!saved) return;
      loaded = true;
      document.getElementById('product-grid').innerHTML = saved.html;
      this.outerHTML = saved.more;
      window.scrollTo(0, saved.y);
    }

    async load() {
      if (this.busy) return;
      this.busy = true;
      const url = this.link.href;
      this.link.setAttribute('aria-disabled', 'true');
      try {
        const response = await fetch(`${url}${url.includes('?') ? '&' : '?'}section_id=${this.dataset.section}`);
        if (!response.ok) throw new Error(response.status);
        const html = new DOMParser().parseFromString(await response.text(), 'text/html');
        const cards = [...html.querySelectorAll('#product-grid > li')];
        document.getElementById('product-grid').append(...cards);
        this.replaceWith(html.querySelector('load-more'));
        cards[0]?.querySelector('[id^="CardLink-"]')?.focus();
        loaded = true;
      } catch {
        window.location.href = url;
      }
    }
  }

  if (!customElements.get('load-more')) customElements.define('load-more', LoadMore);
}
