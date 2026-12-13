class ShortDescription extends HTMLElement {
  connectedCallback() {
    this.text = this.querySelector('.short-description__text');
    this.toggle = this.querySelector('.text-toggle');
    this.toggle.addEventListener('click', () => this.setOpen(!this.isOpen));
    // A few contain links; keyboard focus on a hidden one would be invisible.
    this.text.addEventListener('focusin', (e) => {
      if (!this.toggle.hidden && !this.isOpen && e.target.matches(':focus-visible')) this.setOpen(true);
    });
    // The link only shows when the four lines hide something, which changes with the column width.
    this.observer = new ResizeObserver(() => {
      if (!this.isOpen && !this.text.getAnimations().length) this.toggle.hidden = this.text.scrollHeight <= this.text.clientHeight + 1;
    });
    this.observer.observe(this.text);
  }

  disconnectedCallback() {
    this.observer.disconnect();
  }

  get isOpen() {
    return this.toggle.getAttribute('aria-expanded') === 'true';
  }

  setOpen(open) {
    const from = this.text.offsetHeight;
    this.toggle.setAttribute('aria-expanded', open);
    this.toggle.firstElementChild.textContent = open ? this.toggle.dataset.less : this.toggle.dataset.more;
    this.text.classList.toggle('is-clamped', !open);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const styles = getComputedStyle(this);
    this.text.animate(
      { height: [`${from}px`, `${this.text.offsetHeight}px`], overflow: ['hidden', 'hidden'] },
      { duration: parseFloat(styles.getPropertyValue('--duration-drawer')), easing: styles.getPropertyValue('--ease-drawer') }
    );
  }
}

customElements.define('short-description', ShortDescription);
