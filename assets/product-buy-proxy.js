// Extra add-to-cart buttons (aside box, mobile bar) that mirror the main form's button, price and image.
class ProductBuyProxy extends HTMLElement {
  connectedCallback() {
    this.info = document.querySelector('product-info');
    this.button = this.querySelector('button');
    this.image = this.querySelector('img');
    if (!this.info || !this.button) return;

    this.button.addEventListener('click', () => this.info.querySelector('button[name="add"]')?.click());
    this.unsubscribe = subscribe(PUB_SUB_EVENTS.variantChange, ({ data }) => this.sync(data.variant));
    this.sync();
    if (this.dataset.mode === 'bar') this.watchMainButton();
  }

  disconnectedCallback() {
    this.unsubscribe?.();
    this.observer?.disconnect();
    document.body.classList.remove('buy-bar-visible');
  }

  sync(variant) {
    const main = this.info.querySelector('button[name="add"]');
    const price = this.info.querySelector('[id^="price-"]');
    if (price) this.querySelector('.buy-proxy__price').innerHTML = price.innerHTML;
    if (main) {
      this.button.disabled = main.hasAttribute('disabled');
      this.button.firstElementChild.textContent = main.querySelector('span')?.textContent.trim();
    }
    const src = variant?.featured_media?.preview_image?.src;
    if (this.image && src) {
      const url = new URL(src, location.href);
      url.searchParams.set('width', '112');
      this.image.src = url.href;
    }
  }

  // Visible only once the main button has scrolled off the top, so the bar never duplicates it.
  watchMainButton() {
    const main = this.info.querySelector('button[name="add"]');
    if (!main) return;
    // Root extends far below the viewport, so a jump from below the button to above it (anchor, restored scroll)
    // still changes state and fires; with the plain viewport the bar stayed hidden.
    this.observer = new IntersectionObserver(
      ([entry]) => {
        const show = !entry.isIntersecting && entry.boundingClientRect.top < 0;
        this.classList.toggle('is-visible', show);
        this.inert = !show;
        if (show) document.documentElement.style.setProperty('--buy-bar-height', `${this.offsetHeight}px`);
        document.body.classList.toggle('buy-bar-visible', show);
      },
      { rootMargin: '0px 0px 100000px 0px' }
    );
    this.observer.observe(main);
  }
}

customElements.define('product-buy-proxy', ProductBuyProxy);
