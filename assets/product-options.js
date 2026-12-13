if (!customElements.get('product-options')) {
  const KEY = 'product-options-scroll';

  customElements.define(
    'product-options',
    class ProductOptions extends HTMLElement {
      connectedCallback() {
        this.addEventListener('click', (event) => {
          const more = event.target.closest('.product-options__more');
          if (more) {
            const first = more.parentElement.querySelector('[data-extra]');
            this.classList.add('is-expanded');
            first?.querySelector('a, input')?.focus();
            return;
          }

          const link = event.target.closest('a.option-choice[href]');
          if (!link || event.ctrlKey || event.metaKey || event.shiftKey || this.closest('quick-add-modal')) return;
          sessionStorage.setItem(KEY, `${link.pathname}|${window.scrollY}`);
        });
      }
    }
  );

  // Opening a linked product is a normal navigation; keep the reader where they were.
  const [path, y] = (sessionStorage.getItem(KEY) || '').split('|');
  sessionStorage.removeItem(KEY);
  if (path === location.pathname) window.scrollTo({ top: Number(y), behavior: 'instant' });
}
