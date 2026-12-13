if (!customElements.get('product-modal')) {
  customElements.define(
    'product-modal',
    class ProductModal extends ModalDialog {
      constructor() {
        super();
        this.track = this.querySelector('.product-media-modal__content');
        this.prev = this.querySelector('.product-media-modal__nav--prev');
        this.next = this.querySelector('.product-media-modal__nav--next');
        this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

        this.prev.addEventListener('click', () => this.go(this.current - 1));
        this.next.addEventListener('click', () => this.go(this.current + 1));
        this.addEventListener('keydown', (event) => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
          event.preventDefault();
          this.go(this.current + (event.key === 'ArrowRight' ? 1 : -1));
        });
        this.track.addEventListener('scroll', () => this.sync(), { passive: true });
        this.track.addEventListener('dragstart', (event) => event.preventDefault());
        this.track.addEventListener('click', (event) => {
          const slide = event.target.closest('.product-media-modal__slide');
          if (event.target.tagName === 'IMG' && !this.dragged) this.toggleZoom(slide, event);
          this.dragged = false;
        });
        this.track.addEventListener('pointerdown', (event) => this.startDrag(event));
        window.addEventListener('resize', () => this.hasAttribute('open') && this.slides.forEach((s) => this.fit(s)));
      }

      get slides() {
        return [...this.track.children];
      }

      show(opener) {
        super.show(opener);
        const slides = this.slides;
        const id = opener.getAttribute('data-media-id');
        const index = Math.max(
          0,
          slides.findIndex((slide) => slide.querySelector(`[data-media-id="${id}"]`)),
        );

        this.querySelector('.product-media-modal__total').textContent = slides.length;
        this.toggleAttribute('data-single', slides.length < 2);
        slides.forEach((slide) => this.fit(slide));
        this.current = -1;
        this.track.scrollTo({ left: index * this.track.clientWidth, behavior: 'instant' });
        this.sync();
      }

      hide() {
        // The opener is as tall as the photo, so giving it focus back would scroll the page.
        const { scrollY } = window;
        super.hide();
        window.scrollTo({ top: scrollY, behavior: 'instant' });
        this.slides.forEach((slide) => this.reset(slide));
      }

      go(index) {
        const last = this.slides.length - 1;
        this.track.scrollTo({
          left: Math.min(Math.max(index, 0), last) * this.track.clientWidth,
          behavior: this.reducedMotion.matches ? 'instant' : 'smooth',
        });
      }

      sync() {
        if (!this.hasAttribute('open')) return;
        const index = Math.round(this.track.scrollLeft / this.track.clientWidth);
        if (index === this.current) return;

        if (this.slides[this.current]) this.reset(this.slides[this.current]);
        this.current = index;
        this.querySelector('.product-media-modal__current').textContent = index + 1;
        this.prev.disabled = index === 0;
        this.next.disabled = index === this.slides.length - 1;
        window.pauseAllMedia();

        const media = this.slides[index].querySelector('deferred-media');
        if (media?.querySelector('template')?.content.querySelector('.js-youtube')) media.loadContent();
      }

      // Fitted size is the photo inside the slide's padding, never above its natural size.
      fit(slide) {
        const img = slide.querySelector('img');
        if (!img) return;
        const style = getComputedStyle(slide);
        const width = +img.dataset.width;
        const height = +img.dataset.height;
        const boxW = slide.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
        const boxH = slide.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
        const fitted = Math.min(boxW / width, boxH / height, 1);
        const scale = slide.classList.contains('is-zoomed') ? Math.max(fitted * 2, 1) : fitted;

        slide.classList.toggle('can-zoom', fitted < 1);
        img.style.width = `${width * scale}px`;
        img.style.height = `${height * scale}px`;
        img.sizes = img.style.width;
      }

      toggleZoom(slide, event) {
        const img = slide.querySelector('img');
        if (!slide.classList.contains('can-zoom')) return;
        const rect = img.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width;
        const y = (event.clientY - rect.top) / rect.height;

        slide.classList.toggle('is-zoomed');
        this.fit(slide);
        slide.scrollLeft = img.offsetLeft + x * img.offsetWidth - slide.clientWidth / 2;
        slide.scrollTop = img.offsetTop + y * img.offsetHeight - slide.clientHeight / 2;
      }

      reset(slide) {
        if (!slide.classList.contains('is-zoomed')) return;
        slide.classList.remove('is-zoomed');
        this.fit(slide);
        slide.scrollTo(0, 0);
      }

      // Touch pans by native overflow scroll; a mouse has to drag.
      startDrag(event) {
        this.dragged = false;
        const slide = event.target.closest('.product-media-modal__slide.is-zoomed');
        if (!slide || event.pointerType !== 'mouse' || event.button !== 0) return;
        const { clientX, clientY } = event;
        const { scrollLeft, scrollTop } = slide;

        const move = (e) => {
          if (Math.abs(e.clientX - clientX) + Math.abs(e.clientY - clientY) > 4) this.dragged = true;
          slide.scrollLeft = scrollLeft - (e.clientX - clientX);
          slide.scrollTop = scrollTop - (e.clientY - clientY);
        };
        const end = () => {
          window.removeEventListener('pointermove', move);
          window.removeEventListener('pointerup', end);
        };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', end);
      }
    },
  );
}
