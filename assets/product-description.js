class ProductDescription extends HTMLElement {
  connectedCallback() {
    this.body = this.querySelector('.product-details__body');
    this.toggle = this.querySelector('.product-details__toggle');
    this.toggle.addEventListener('click', () => (this.isOpen ? this.close() : this.open()));
    // The faded lines are the body's own ::after, so a click on them targets the body itself.
    this.body.addEventListener('click', (e) => {
      if (e.target === this.body && !this.isOpen) this.open();
    });
    // Keyboard focus on a clipped link would land out of sight. Not for mouse focus: moving the link would lose the click.
    this.body.addEventListener('focusin', (e) => {
      if (this.isOpen || !e.target.matches(':focus-visible')) return;
      this.setOpen(true);
      e.target.scrollIntoView({ block: 'center' });
    });
  }

  get isOpen() {
    return this.toggle.getAttribute('aria-expanded') === 'true';
  }

  setOpen(open) {
    this.body.classList.toggle('is-clamped', !open);
    this.body.scrollTop = 0;
    this.toggle.setAttribute('aria-expanded', open);
    this.toggle.firstElementChild.textContent = open ? this.toggle.dataset.less : this.toggle.dataset.more;
  }

  open() {
    const from = this.body.offsetHeight;
    this.setOpen(true);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // Unroll only to the bottom of the screen: spread over the full ~1,400px the motion is too fast to see.
    const to = Math.min(this.body.offsetHeight, Math.max(from, window.innerHeight - this.body.getBoundingClientRect().top));
    const styles = getComputedStyle(this);
    this.body.animate(
      { height: [`${from}px`, `${to}px`], overflow: ['hidden', 'hidden'] },
      { duration: parseFloat(styles.getPropertyValue('--duration-long')), easing: styles.getPropertyValue('--ease-drawer') }
    );
  }

  // The link stays under the pointer while the text above it folds, unless that would hide the start of the text.
  close() {
    const before = this.toggle.getBoundingClientRect().top;
    this.setOpen(false);
    window.scrollBy({ top: this.toggle.getBoundingClientRect().top - before, behavior: 'instant' });
    if (this.getBoundingClientRect().top < parseFloat(getComputedStyle(this).scrollMarginTop)) {
      this.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }
}

customElements.define('product-description', ProductDescription);
