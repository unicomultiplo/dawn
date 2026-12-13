// Extra add-to-cart buttons (aside box, mobile bar) that mirror the main form's button, price and image.
class ProductBuyProxy extends HTMLElement {
  connectedCallback() {
    this.info = document.querySelector('product-info');
    this.button = this.querySelector('button');
    this.image = this.querySelector('img');
    if (!this.info || !this.button) return;

    this.button.addEventListener('click', () => this.info.querySelector('button[name="add"]')?.click());
    // A quick-add popup publishes variantChange too; its variant is not in this page's form.
    this.unsubscribe = subscribe(PUB_SUB_EVENTS.variantChange, ({ data }) => {
      if (String(data.variant?.id) === this.info.querySelector('input[name="id"]')?.value) this.sync(data.variant);
    });
    this.initChoice();
    this.sync();
    this.watchMainButton();
    // Keeps --buy-bar-height right from page load, before the bar first shows, and when the variant line changes its height.
    if (this.dataset.mode === 'bar') {
      this.resizeObserver = new ResizeObserver(() =>
        document.documentElement.style.setProperty('--buy-bar-height', `${this.offsetHeight}px`)
      );
      this.resizeObserver.observe(this);
    }
  }

  // Bar: the choice line is the linked products' labels (fixed per page) then the variant; the block links to the selector.
  initChoice() {
    const name = this.querySelector('.buy-proxy__variant');
    if (!name) return;
    this.linked = [...this.info.querySelectorAll('a.option-choice[aria-current] .option-choice__label')].map((el) =>
      el.textContent.trim()
    );
    this.variantText = name.textContent.trim();
    name.textContent = [...this.linked, this.variantText].filter(Boolean).join(' / ');
    if (!this.info.querySelector('product-options')) {
      this.querySelector('a.buy-proxy__info').removeAttribute('href');
      this.querySelector('.visually-hidden').remove();
    }
  }

  disconnectedCallback() {
    this.unsubscribe?.();
    this.observer?.disconnect();
    this.resizeObserver?.disconnect();
    document.body.classList.remove('buy-bar-visible');
  }

  sync(variant) {
    const main = this.info.querySelector('button[name="add"]');
    const price = this.info.querySelector('[id^="price-"]');
    if (price) this.querySelector('.buy-proxy__price').innerHTML = price.innerHTML;
    if (main) {
      this.button.disabled = main.hasAttribute('disabled');
      this.update();
      this.button.firstElementChild.textContent = main.querySelector('span')?.textContent.trim();
    }
    // Every way to buy shows the shipping date: the bar lets a phone buy without scrolling past the notice.
    this.querySelector('.buy-proxy__shipping span').textContent =
      this.info.querySelector('.shipping-notice__title')?.textContent.trim() ?? '';
    const name = this.querySelector('.buy-proxy__variant');
    if (name && variant) name.textContent = [...this.linked, variant.options.join(' / ')].join(' / ');
    const src = variant?.featured_media?.preview_image?.src;
    if (this.image && src) {
      const url = new URL(src, location.href);
      url.searchParams.set('width', '112');
      this.image.src = url.href;
    }
  }

  // Box: once the main button has scrolled away. Bar: whenever it is off screen, above or below. Never while sold out.
  update() {
    const show = Boolean(this.scrolledPast) && !this.button.disabled;
    this.classList.toggle('is-visible', show);
    this.inert = !show;
    if (this.dataset.mode !== 'bar') return;
    document.body.classList.toggle('buy-bar-visible', show);
  }

  watchMainButton() {
    const main = this.info.querySelector('button[name="add"]');
    if (!main) return;
    // The box counts the button as gone once it slides under the sticky header; the bar, once it is off screen.
    const header = getComputedStyle(document.documentElement).getPropertyValue('--header-height');
    const bar = this.dataset.mode === 'bar';
    const top = bar ? 0 : parseFloat(header) || 0;
    this.observer?.disconnect();
    // Bar: stays until the main button is 108px up, clear of the WhatsApp button that drops to the corner (16 + 48 + 44).
    // Box: root extends far below the viewport, so a jump from below the button to above it (anchor, restored scroll)
    // still changes state and fires; with the plain viewport the bar stayed hidden.
    this.observer = new IntersectionObserver(
      ([entry]) => {
        this.scrolledPast = !entry.isIntersecting && (bar || entry.boundingClientRect.top < top);
        this.update();
      },
      { rootMargin: bar ? '0px 0px -108px 0px' : `-${top}px 0px 100000px 0px` }
    );
    this.observer.observe(main);
  }
}

customElements.define('product-buy-proxy', ProductBuyProxy);
