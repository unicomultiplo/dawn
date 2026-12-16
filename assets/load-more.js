// The browser does not restore appended cards on Back (bfcache misses here), so the grid and
// scroll position are kept in sessionStorage as one entry (the last page that loaded) and put back on back_forward when its URL matches.
{
  let loaded = false;
  let checkedBack = false;

  const key = 'load-more';
  const here = () => location.pathname + location.search;
  const read = () => JSON.parse(sessionStorage.getItem(key) || 'null');

  window.addEventListener('pagehide', () => {
    try {
      if (!loaded) return read()?.url === here() && sessionStorage.removeItem(key);
      const html = document.getElementById('product-grid').innerHTML;
      const more = document.querySelector('load-more').outerHTML;
      sessionStorage.setItem(key, JSON.stringify({ url: here(), html, more, y: window.scrollY }));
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
        saved = read();
      } catch {}
      if (saved?.url !== here()) return;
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
        if (!this.isConnected) return;
        const cards = [...html.querySelectorAll('#product-grid > li')];
        document.getElementById('product-grid').append(...cards);
        this.replaceWith(html.querySelector('load-more') ?? '');
        cards[0]?.querySelector('[id^="CardLink-"]')?.focus();
        loaded = true;
      } catch {
        window.location.href = url;
      }
    }
  }

  if (!customElements.get('load-more')) customElements.define('load-more', LoadMore);
}
