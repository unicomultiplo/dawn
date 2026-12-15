// Extra add-to-cart buttons (aside box, mobile bar) that mirror the main form's button, price and image.
class ProductBuyProxy extends HTMLElement {
  connectedCallback() {
    this.info = document.querySelector('product-info');
    this.button = this.querySelector('button');
    this.image = this.querySelector('img');
    if (!this.info || !this.button) return;
    this.main = this.info.querySelector('button[name="add"]');
    this.field = this.info.querySelector('input[name="quantity"]');

    this.button.addEventListener('click', () => {
      if (this.full) {
        const drawer = document.querySelector('cart-drawer');
        if (drawer) drawer.open(this.button);
        else location.href = routes.cart_url;
        return;
      }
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
    this.onQuantityChange = (event) => {
      this.syncLabel();
      this.syncPrice();
      this.syncShipping();
      if (event?.target?.name === 'quantity') this.announce();
    };
    // While typing only the label and the price follow; the date and the announcement wait for change.
    this.onQuantityInput = () => {
      this.syncLabel();
      this.syncPrice();
    };
    this.info.addEventListener('change', this.onQuantityChange);
    this.info.addEventListener('input', this.onQuantityInput);
    this.unsubscribeQuantity = subscribe(PUB_SUB_EVENTS.quantityUpdate, this.onQuantityChange);
    this.initChoice();
    this.unitPrice = Number(this.dataset.price);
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
      // No options: the block leads to the quantity instead.
      const link = this.querySelector('a.buy-proxy__info');
      const hidden = link.querySelector('.visually-hidden');
      if (this.field) {
        link.href = `#${this.field.closest('.product-form__quantity').id}`;
        name.textContent = hidden.dataset.quantityText;
      } else {
        link.removeAttribute('href');
      }
      hidden.remove();
    }
  }

  disconnectedCallback() {
    this.unsubscribe?.();
    this.unsubscribeError?.();
    this.unsubscribeQuantity?.();
    this.info?.removeEventListener('change', this.onQuantityChange);
    this.info?.removeEventListener('input', this.onQuantityInput);
    this.mutationObserver?.disconnect();
    this.observer?.disconnect();
    this.resizeObserver?.disconnect();
    document.body.classList.remove('buy-bar-visible');
  }

  sync(variant) {
    if (variant) this.unitPrice = variant.price;
    this.syncPrice();
    this.syncButton();
    this.syncShipping();
    const name = this.querySelector('.buy-proxy__variant');
    if (name && variant) name.textContent = [...this.linked, variant.options.join(' / ')].join(' / ');
    const src = variant?.featured_media?.preview_image?.src;
    if (this.image && src) {
      const url = new URL(src, location.href);
      url.searchParams.set('width', '112');
      this.image.src = url.href;
    }
  }

  // Bar, from 2 units: just the total (no compare-at), in the mirrored price's markup so it keeps its style.
  syncPrice() {
    const price = this.info.querySelector('[id^="price-"]');
    const quantity = this.quantity;
    const target = this.querySelector('.buy-proxy__price');
    if (this.dataset.mode === 'bar' && quantity > 1 && this.unitPrice) {
      target.innerHTML = `<div class="price price--large"><div class="price__container"><div class="price__regular"><span class="price-item price-item--regular">${this.money(quantity)}</span></div></div></div>`;
    } else if (price) {
      target.innerHTML = price.innerHTML;
    }
  }

  money(quantity) {
    // de-DE, not it-IT: Italian leaves "1234,50" ungrouped, the shop's format is "1.234,50".
    const total = ((this.unitPrice * quantity) / 100).toLocaleString('de-DE', { minimumFractionDigits: 2 });
    return this.dataset.zeroPrice.replace('0,00', total);
  }

  // Whole number inside the field's limits; empty or 0 counts as 1, the normal label and price.
  get quantity() {
    const quantity = Math.round(Number(this.field?.value));
    if (!(quantity > 0)) return 1;
    return Math.min(Math.max(quantity, Number(this.field.min)), Number(this.field.max) || quantity);
  }

  // Every unit is already in the cart: the bar leads to it instead of adding.
  get full() {
    return this.dataset.mode === 'bar' && this.field?.dataset.max - this.field?.dataset.cartQuantity <= 0;
  }

  announce() {
    const status = this.querySelector('[role="status"]');
    if (status) status.textContent = `${this.button.firstElementChild.textContent}, ${this.money(this.quantity)}`;
  }

  // Every way to buy shows the shipping date: the bar lets a phone buy without scrolling past the notice.
  syncShipping() {
    this.querySelector('.buy-proxy__shipping span').textContent =
      this.info.querySelector('.shipping-notice:not([hidden]) .shipping-notice__title')?.textContent.trim() ?? '';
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
    const quantity = this.quantity;
    const label =
      !this.button.disabled && this.full
        ? this.button.dataset.viewCartLabel
        : !this.button.disabled && quantity > 1
          ? this.button.dataset.quantityLabel.replace('{{ quantity }}', quantity)
          : this.main.querySelector('span')?.textContent.trim();
    // Leaving the field runs this mid-tap, and WebKit drops a click whose target text was rewritten.
    const text = this.button.firstElementChild;
    if (text.textContent !== label) text.textContent = label;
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
