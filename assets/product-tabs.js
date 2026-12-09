class ProductTabs extends HTMLElement {
  connectedCallback() {
    this.tabs = [...this.querySelectorAll('[role="tab"]')];
    this.tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => this.select(tab));
      tab.addEventListener('keydown', (e) => {
        const last = this.tabs.length - 1;
        const next = {
          ArrowRight: i === last ? 0 : i + 1,
          ArrowLeft: i === 0 ? last : i - 1,
          Home: 0,
          End: last,
        }[e.key];
        if (next === undefined) return;
        e.preventDefault();
        this.select(this.tabs[next], true);
      });
    });
    const toggle = this.querySelector('[data-clamp-toggle]');
    toggle?.addEventListener('click', () => {
      const open = toggle.getAttribute('aria-expanded') !== 'true';
      const body = this.querySelector('[data-clamp]');
      body.classList.toggle('is-clamped', !open);
      toggle.setAttribute('aria-expanded', open);
      toggle.textContent = open ? toggle.dataset.less : toggle.dataset.more;
      // Collapsing removes up to ~1,400px above the viewport; bring the tabs back instead of stranding the reader.
      if (!open && toggle.getBoundingClientRect().top < 0) this.scrollIntoView({ block: 'start' });
    });
  }

  select(tab, focus) {
    this.tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
    if (focus) tab.focus();
  }
}

customElements.define('product-tabs', ProductTabs);
