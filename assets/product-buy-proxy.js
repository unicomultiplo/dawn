// Extra add-to-cart buttons (aside box, mobile bar) that mirror the main form's button, price and image.
class ProductBuyProxy extends HTMLElement {
  connectedCallback() {
    this.info = document.querySelector('product-info');
    this.button = this.querySelector('button');
    this.image = this.querySelector('img');
    if (!this.info || !this.button) return;
    this.main = this.info.querySelector('button[name="add"]');

    this.button.addEventListener('click', () => {
      // The main button is disabled while a variant loads; syncButton() sends this tap on once it is ready.
      this.tapWaiting = Boolean(this.main?.disabled);
      if (this.tapWaiting) this.setLoading(true);
      else this.main?.click();
    });
    // A quick-add popup publishes variantChange too; its variant is not in this page's form.
    this.unsubscribe = subscribe(PUB_SUB_EVENTS.variantChange, ({ data }) => {
      if (String(data.variant?.id) === this.info.querySelector('input[name="id"]')?.value) this.sync(data.variant);
    });
    // Shoppers changing the quantity fire change; product-info.js resets it silently (after every add) and publishes instead.
    this.onQuantityChange = () => this.syncLabel();
    this.info.addEventListener('change', this.onQuantityChange);
    this.unsubscribeQuantity = subscribe(PUB_SUB_EVENTS.quantityUpdate, this.onQuantityChange);
    this.initChoice();
    this.sync();
    this.watchMainButton();
    // Keeps --buy-bar-height right when the variant line or the shipping strip changes the bar's height.
    if (this.dataset.mode === 'bar') {
      this.resizeObserver = new ResizeObserver(() =>
        document.documentElement.style.setProperty('--buy-bar-height', `${this.offsetHeight}px`)
      );
      this.resizeObserver.observe(this);
      // The form's error sits in the page, often off screen from here. product-form.js fills it right after this event.
      this.unsubscribeError = subscribe(PUB_SUB_EVENTS.cartError, () => {
        if (!this.offsetHeight) return;
        requestAnimationFrame(() =>
          this.info
            .querySelector('[class*="error-message-wrapper"]:not([hidden])')
            ?.scrollIntoView({ block: 'center' })
        );
      });
    }
  }

  // Bar: the choice line is the linked products' labels (fixed per page) then the variant; the block links to the selector.
  initChoice() {
    const name = this.querySelector('.buy-proxy__variant');
    if (!name) return;
    this.linked = [...this.info.querySelectorAll('a.option-choice[aria-current] .option-choice__label')].map((el) =>
      el.textContent.trim()
    );
    name.textContent = [...this.linked, name.textContent.trim()].filter(Boolean).join(' / ');
    if (!this.info.querySelector('product-options')) {
      this.querySelector('a.buy-proxy__info').removeAttribute('href');
      this.querySelector('.visually-hidden').remove();
    }
  }

  disconnectedCallback() {
    this.unsubscribe?.();
    this.unsubscribeError?.();
    this.unsubscribeQuantity?.();
    this.info?.removeEventListener('change', this.onQuantityChange);
    this.mutationObserver?.disconnect();
    this.observer?.disconnect();
    this.resizeObserver?.disconnect();
    document.body.classList.remove('buy-bar-visible');
  }

  sync(variant) {
    const price = this.info.querySelector('[id^="price-"]');
    if (price) this.querySelector('.buy-proxy__price').innerHTML = price.innerHTML;
    this.syncButton();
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

  syncButton() {
    if (!this.main) return;
    this.button.disabled = this.main.hasAttribute('disabled');
    this.syncLabel();
    this.setLoading(this.main.classList.contains('loading'));
    this.update();
    if (!this.tapWaiting) return;
    this.tapWaiting = false;
    if (!this.button.disabled) this.main.click();
  }

  syncLabel() {
    if (!this.main) return;
    const quantity = Number(this.info.querySelector('input[name="quantity"]')?.value);
    this.button.firstElementChild.textContent =
      !this.button.disabled && quantity > 1
        ? this.button.dataset.quantityLabel.replace('{{ quantity }}', quantity)
        : this.main.querySelector('span')?.textContent.trim();
  }

  setLoading(loading) {
    this.button.classList.toggle('loading', loading);
    this.button.querySelector('.loading__spinner').classList.toggle('hidden', !loading);
  }

  // Box: once the main button has scrolled away. Bar: always, in place of the main button. Never while sold out.
  update() {
    const bar = this.dataset.mode === 'bar';
    const show = Boolean(this.main) && (bar || Boolean(this.scrolledPast)) && !this.button.disabled;
    this.classList.toggle('is-visible', show);
    this.inert = !show;
    if (bar) document.body.classList.toggle('buy-bar-visible', show);
  }

  watchMainButton() {
    if (!this.main) return;
    // Not the disabled attribute: product-info.js sets it while every variant loads, and the bar would blink.
    this.mutationObserver = new MutationObserver(() => this.syncButton());
    this.mutationObserver.observe(this.main, { subtree: true, childList: true, attributeFilter: ['class'] });
    if (this.dataset.mode === 'bar') return;

    // The box counts the button as gone once it slides under the sticky header.
    const top = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-height')) || 0;
    // Root extends far below the viewport, so a jump from below the button to above it (anchor, restored scroll)
    // still changes state and fires; with the plain viewport the box stayed hidden.
    this.observer = new IntersectionObserver(
      ([entry]) => {
        this.scrolledPast = !entry.isIntersecting && entry.boundingClientRect.top < top;
        this.update();
      },
      { rootMargin: `-${top}px 0px 100000px 0px` }
    );
    this.observer.observe(this.main);
  }
}

customElements.define('product-buy-proxy', ProductBuyProxy);
