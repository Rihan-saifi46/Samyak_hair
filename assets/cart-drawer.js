import { Component } from '@theme/component';
import { StandardEvents } from '@shopify/events';
import { DrawerOpenEvent } from '@theme/theme-drawer';
import { ThemeEvents } from '@theme/events';

/**
 * A custom element that manages cart drawer behavior within a `<theme-drawer>`.
 *
 * Dialog lifecycle (open/close, squeeze, history, animations) is owned by `<theme-drawer>`.
 * The `cart:view` event is auto-dispatched by `CartItemsComponent` via the
 * `view-event-trigger="dialog"` attribute (see `snippets/cart-items-component.liquid`).
 * Cart count announcements are owned by `<header-actions>`.
 * This component handles the remaining cart-specific concerns: auto-open on add-to-cart,
 * sticky summary layout, and the installments CTA close-on-click.
 *
 * @extends {Component}
 */
class CartDrawerComponent extends Component {
  /** @type {number} */
  #summaryThreshold = 0.5;

  /** @type {import('@theme/theme-drawer').ThemeDrawer | null} */
  get #themeDrawer() {
    return /** @type {import('@theme/theme-drawer').ThemeDrawer | null} */ (this.closest('theme-drawer'));
  }

  /** @type {HTMLDialogElement | null} */
  get #dialog() {
    return this.closest('dialog');
  }

  connectedCallback() {
    super.connectedCallback();
    document.addEventListener(StandardEvents.cartLinesUpdate, this.#handleCartLinesUpdate);
    this.#themeDrawer?.addEventListener(DrawerOpenEvent.eventName, this.#handleDrawerOpen);
    this.addEventListener(ThemeEvents.cartSectionRestored, this.#handleCartSectionRestored);
    this.addEventListener('click', this.#handleInstallmentsClick, true);
    this.addEventListener('click', this.#handleCheckoutGuard, true);
    this.addEventListener('submit', this.#handleFormSubmitGuard, true);
    this.addEventListener('click', this.#handleViewCartClick);

    // The restore path sets [open] before this module loads, so the
    // theme-drawer:open event will have already fired. Use the attribute
    // check so this works even before <theme-drawer> upgrades.
    if (this.#themeDrawer?.hasAttribute('open')) {
      this.#handleDrawerOpen();
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    document.removeEventListener(StandardEvents.cartLinesUpdate, this.#handleCartLinesUpdate);
    this.#themeDrawer?.removeEventListener(DrawerOpenEvent.eventName, this.#handleDrawerOpen);
    this.removeEventListener(ThemeEvents.cartSectionRestored, this.#handleCartSectionRestored);
    this.removeEventListener('click', this.#handleInstallmentsClick, true);
    this.removeEventListener('click', this.#handleCheckoutGuard, true);
    this.removeEventListener('submit', this.#handleFormSubmitGuard, true);
    this.removeEventListener('click', this.#handleViewCartClick);
  }

  /** @type {boolean} */
  #isVerifyingCheckout = false;

  /**
   * Returns true if the wholesale ₹2,000 minimum order requirement is enabled and unmet.
   */
  #isBelowMoqThreshold() {
    const bar = this.querySelector('.cart-wholesale-bar');
    if (!(bar instanceof HTMLElement)) return false;
    const threshold = Number(bar.dataset.threshold || 200000);
    const current = Number(bar.dataset.current || 0);
    return Number.isFinite(threshold) && Number.isFinite(current) && current < threshold;
  }

  /**
   * Re-verifies live cart subtotal and stock availability against Shopify before allowing checkout.
   * @param {string} [checkoutUrl]
   */
  async #verifyAndProceedDrawerCheckout(checkoutUrl = '/checkout') {
    if (this.#isVerifyingCheckout) return;
    const bar = this.querySelector('.cart-wholesale-bar');
    const threshold = bar instanceof HTMLElement ? Number(bar.dataset.threshold || 200000) : 200000;
    const moqActive = bar instanceof HTMLElement;

    if (this.#isBelowMoqThreshold()) {
      const warn = this.querySelector('.cart-wholesale-warning, .cart-wholesale-bar');
      if (warn instanceof HTMLElement) warn.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      return;
    }

    if (!moqActive) {
      window.location.href = checkoutUrl;
      return;
    }

    this.#isVerifyingCheckout = true;
    const checkoutBtn = this.querySelector('#checkout, button[name="checkout"]');
    if (checkoutBtn instanceof HTMLButtonElement) checkoutBtn.disabled = true;

    try {
      const cartRes = await fetch('/cart.js', { headers: { Accept: 'application/json' }, cache: 'no-store' });
      const cartData = await cartRes.json();

      /** @type {Record<string, number>} */
      const updates = {};
      if (Array.isArray(cartData?.items)) {
        for (const item of cartData.items) {
          if (item?.key) updates[item.key] = item.quantity;
        }
      }

      let finalCart = cartData;
      let stockOk = true;
      if (Object.keys(updates).length > 0) {
        const updRes = await fetch('/cart/update.js', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ updates }),
        });
        if (!updRes.ok) {
          stockOk = false;
          const freshRes = await fetch('/cart.js', { headers: { Accept: 'application/json' }, cache: 'no-store' });
          finalCart = await freshRes.json();
        } else {
          finalCart = await updRes.json();
        }
      }

      const finalTotal = Number(finalCart?.total_price ?? 0);
      if (stockOk && Number(finalCart?.item_count ?? 0) > 0 && finalTotal >= threshold) {
        window.location.href = checkoutUrl;
        return;
      }

      // Refresh drawer markup to reflect updated/post-stock-adjusted state
      const htmlRes = await fetch('/cart?section_id=cart-drawer-section');
      const html = await htmlRes.text();
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const newInner = doc.querySelector('.cart-drawer__inner');
      const curInner = this.querySelector('.cart-drawer__inner');
      if (newInner && curInner) {
        curInner.innerHTML = newInner.innerHTML;
        curInner.className = newInner.className;
      }
      const warn = this.querySelector('.cart-wholesale-warning, .cart-wholesale-bar');
      if (warn instanceof HTMLElement) warn.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } catch (err) {
      console.warn('[cart-drawer] Pre-checkout verification failed:', err);
    } finally {
      this.#isVerifyingCheckout = false;
      const btnAfter = this.querySelector('#checkout, button[name="checkout"]');
      if (btnAfter instanceof HTMLButtonElement && !this.#isBelowMoqThreshold()) {
        btnAfter.disabled = false;
      }
    }
  }

  /**
   * Prevents bypassing the ₹2,000 minimum via checkout buttons or direct checkout links,
   * and verifies live stock/subtotal before navigating to checkout.
   * @param {MouseEvent} event
   */
  #handleCheckoutGuard = (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const checkoutEl = target?.closest('#checkout, button[name="checkout"], input[name="checkout"], a[href*="/checkout"]');
    if (!checkoutEl) return;

    event.preventDefault();
    event.stopPropagation();
    const href = checkoutEl.getAttribute('href');
    void this.#verifyAndProceedDrawerCheckout(href && href.includes('/checkout') ? href : '/checkout');
  };

  /**
   * Prevents form submission (e.g. pressing Enter) when cart subtotal is below ₹2,000
   * or before live stock verification completes.
   * @param {SubmitEvent} event
   */
  #handleFormSubmitGuard = (event) => {
    const form = event.target instanceof HTMLFormElement ? event.target : null;
    if (!form || form.classList.contains('cart-discount__form')) return;
    if (form.id !== 'cart-form' && !form.getAttribute('action')?.includes('/checkout')) return;

    event.preventDefault();
    event.stopPropagation();
    void this.#verifyAndProceedDrawerCheckout('/checkout');
  };

  /**
   * Handles clicking the VIEW CART button to navigate directly to the cart page.
   * @param {MouseEvent} event
   */
  #handleViewCartClick = (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const viewCartLink = target?.closest('a.cart-drawer__view-cart, a.cart__view-cart-button, a[href$="/cart"]');
    if (viewCartLink) {
      event.preventDefault();
      event.stopPropagation();
      this.#themeDrawer?.close();
      const href = viewCartLink.getAttribute('href') || '/cart';
      window.location.href = href;
    }
  };

  /**
   * Recomputes the sticky summary after a back/forward cache restore re-renders the cart items.
   *
   * On viewports at or above 990px an open drawer survives a navigation and is reopened during
   * parsing (see the restore script in `snippets/theme-drawer.liquid`), so no open event fires
   * on the way back and the measurement taken before the shopper left is the one still applied.
   * An empty drawer measured as unpinned would keep the checkout CTA scrolling away once the
   * restore fills it with line items.
   */
  #handleCartSectionRestored = () => {
    requestAnimationFrame(() => this.#updateStickyState());
  };

  /** Handles the theme-drawer opening by updating its sticky state. */
  #handleDrawerOpen = () => {
    this.#updateStickyState();
  };

  /**
   * Closes the cart drawer before the installments dialog opens.
   *
   * The payment-terms element replaces its shadow content when cart totals change,
   * so listen on this stable ancestor instead of binding to a particular CTA instance.
   *
   * @param {MouseEvent} event
   */
  #handleInstallmentsClick = (event) => {
    const path = event.composedPath();
    const ctaIndex = path.findIndex(
      (element) => element instanceof Element && element.id === 'shopify-installments-cta'
    );
    if (ctaIndex === -1) return;

    const ctaRoot = path.slice(ctaIndex + 1).find((element) => element instanceof ShadowRoot);
    if (!ctaRoot?.host.matches('shopify-payment-terms')) return;

    this.#themeDrawer?.close();
  };

  /**
   * @param {import('@shopify/events').CartLinesUpdateEvent} event
   */
  #handleCartLinesUpdate = (event) => {
    const shouldAutoOpen = this.hasAttribute('auto-open') && event.action === 'add' && !this.#themeDrawer?.isOpen;

    // When the event originates inside an open MODAL <dialog> (e.g. quick-add),
    // defer the auto-open until that dialog's native `close` fires so its focus
    // restoration runs first — otherwise we'd capture the wrong
    // `#previouslyFocused`. Non-modal dialogs (e.g. the hotspot preview) don't
    // close on add and don't move focus, so `:modal` excludes them.
    const sourceModal = /** @type {HTMLDialogElement | null} */ (
      event.target instanceof Element ? event.target.closest('dialog:modal') : null
    );

    if (shouldAutoOpen && !sourceModal && !this.#isCartEmpty()) {
      this.#themeDrawer?.open();
    }

    event.promise
      ?.then(({ detail }) => {
        const settle = () => requestAnimationFrame(() => this.#updateStickyState());

        if (!shouldAutoOpen || detail?.didError) {
          settle();
          return;
        }

        const openAndSettle = () => {
          if (!this.#themeDrawer?.isOpen) this.#themeDrawer?.open();
          settle();
        };

        if (sourceModal?.open) {
          sourceModal.addEventListener('close', openAndSettle, { once: true });
        } else {
          openAndSettle();
        }
      })
      .catch((error) => {
        if (error?.name !== 'AbortError') console.warn('[cart-drawer] Event promise rejected:', error);
      });
  };

  #isCartEmpty() {
    return Boolean(this.querySelector('.cart-drawer--empty'));
  }

  #updateStickyState() {
    const dialog = this.#dialog;
    if (!dialog) return;

    // Refs do not cross nested `*-component` boundaries (e.g., `cart-items-component`), so we query within the dialog.
    const content = dialog.querySelector('.cart-drawer__content');
    const summary = dialog.querySelector('.cart-drawer__summary');

    if (!content || !summary) {
      // Ensure the dialog doesn't get stuck in "unsticky" mode when summary disappears (e.g., empty cart).
      dialog.setAttribute('cart-summary-sticky', 'false');
      return;
    }

    const drawerHeight = dialog.getBoundingClientRect().height;
    const summaryHeight = summary.getBoundingClientRect().height;
    const ratio = summaryHeight / drawerHeight;
    dialog.setAttribute('cart-summary-sticky', 'false');
  }
}

if (!customElements.get('cart-drawer-component')) {
  customElements.define('cart-drawer-component', CartDrawerComponent);
}
