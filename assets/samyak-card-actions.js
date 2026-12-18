/**
 * Samyak Hair Accessories - Unified Product Card Wishlist & Add-to-Cart / Inline Quantity Controls.
 * Loaded globally once via snippets/scripts.liquid so both SSR cards and async-hydrated
 * Product Recommendations (People Also Bought on PDP) attach immediately without duplicate bindings.
 */
if (!window.__samyakWishlistInit) {
  window.__samyakWishlistInit = true;
  (function () {
    const STORAGE_KEY = 'samyak_wishlist';
    function getWishlist() {
      try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      } catch (e) {
        return [];
      }
    }
    function saveWishlist(items) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
      } catch (e) {}
    }
    function syncButtons() {
      const wishlist = getWishlist();
      const ids = wishlist.map((item) => (typeof item === 'object' && item !== null ? String(item.id) : String(item)));
      document.querySelectorAll('.samyak-wishlist-btn').forEach((btn) => {
        const id = btn.getAttribute('data-product-id');
        if (id && ids.includes(String(id))) {
          btn.classList.add('is-active');
          btn.setAttribute('aria-pressed', 'true');
        } else {
          btn.classList.remove('is-active');
          btn.setAttribute('aria-pressed', 'false');
        }
      });
    }

    // Capture phase click handler to intercept wishlist clicks before link navigation
    document.addEventListener(
      'click',
      function (e) {
        const btn = e.target.closest('.samyak-wishlist-btn');
        if (!btn) return;

        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();

        const id = btn.getAttribute('data-product-id');
        if (!id) return;

        const btnData = btn.dataset;
        let itemToSave;

        if (btnData.productTitle) {
          itemToSave = {
            id: String(id),
            variant_id: btnData.variantId || '',
            handle: btnData.productHandle || '',
            title: btnData.productTitle || '',
            price: btnData.productPrice || '',
            image: btnData.productImage || '',
            url: btnData.productUrl || ('/products/' + (btnData.productHandle || ''))
          };
        } else {
          const card = btn.closest('product-card') || btn.closest('.product-grid__item');
          let productData = null;
          if (card) {
            const jsonScript = card.querySelector('.samyak-product-json');
            if (jsonScript) {
              try { productData = JSON.parse(jsonScript.textContent); } catch (err) {}
            }
          }
          itemToSave = productData ? {
            id: String(id),
            handle: productData.handle || '',
            title: productData.title || '',
            price: (productData.price ? '₹' + (productData.price / 100).toFixed(2) : ''),
            image: productData.featured_image || (productData.images && productData.images[0]) || '',
            url: productData.url || ('/products/' + productData.handle)
          } : String(id);
        }

        let wishlist = getWishlist();
        const existingIdx = wishlist.findIndex((item) => {
          if (typeof item === 'object' && item !== null) return String(item.id) === String(id);
          return String(item) === String(id);
        });

        if (existingIdx > -1) {
          wishlist.splice(existingIdx, 1);
          btn.classList.remove('is-active');
          btn.setAttribute('aria-pressed', 'false');
        } else {
          wishlist.push(itemToSave);
          btn.classList.add('is-active');
          btn.setAttribute('aria-pressed', 'true');
        }
        saveWishlist(wishlist);
        document.dispatchEvent(new CustomEvent('wishlist:updated', { bubbles: true }));
      },
      true
    );

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', syncButtons);
    } else {
      syncButtons();
    }

    document.addEventListener('wishlist:updated', syncButtons);
    document.addEventListener('shopify:section:load', syncButtons);
    document.addEventListener('shopify:section:reorder', syncButtons);
    document.addEventListener('recommendations:loaded', syncButtons);

    let scheduled = false;
    const debouncedSync = () => {
      if (!scheduled) {
        scheduled = true;
        requestAnimationFrame(() => {
          scheduled = false;
          syncButtons();
        });
      }
    };

    const gridContainers = document.querySelectorAll('.product-grid, .resource-list, .ui-test-collection-grid, [data-hydration-key]');
    if (gridContainers.length > 0) {
      const gridObserver = new MutationObserver(debouncedSync);
      gridContainers.forEach((container) => {
        gridObserver.observe(container, { childList: true, subtree: true });
      });
    }
  })();
}

if (!window.__samyakCardAtcInit) {
  window.__samyakCardAtcInit = true;
  (function () {
    const CHECK_SVG = '<svg class="samyak-cart-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>';
    const CART_SVG = '<svg class="samyak-cart-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#181A19" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"></path><line x1="3" y1="6" x2="21" y2="6"></line><path d="M16 10a4 4 0 0 1-8 0"></path></svg>';
    let toastTimer = null;

    function showCardToast(msg, variantOrIsError) {
      let toast = document.getElementById('samyak-card-atc-toast');
      if (!toast) {
        toast = document.createElement('div');
        toast.id = 'samyak-card-atc-toast';
        toast.className = 'samyak-card-atc-toast';
        toast.setAttribute('role', 'status');
        toast.setAttribute('aria-live', 'polite');
        document.body.appendChild(toast);
      }
      toast.textContent = msg;
      const isError = variantOrIsError === true || variantOrIsError === 'error';
      const isWarning = variantOrIsError === 'warning';
      toast.classList.toggle('is-error', isError);
      toast.classList.toggle('is-warning', isWarning);
      toast.classList.add('is-visible');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        toast.classList.remove('is-visible');
      }, (isError || isWarning) ? 5000 : 2800);
    }
    window.showSamyakToast = showCardToast;

    function applyCartDrawerHtml(html) {
      if (!html) return false;
      const container =
        document.getElementById('shopify-section-cart-drawer-section') ||
        document.getElementById('shopify-section-cart-drawer') ||
        document.getElementById('cart-drawer');
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const newInner = doc.querySelector('.cart-drawer__inner');
      const curInner = container ? container.querySelector('.cart-drawer__inner') : document.querySelector('.cart-drawer__inner');
      if (newInner && curInner) {
        curInner.innerHTML = newInner.innerHTML;
        curInner.className = newInner.className;
        const scrollContent = document.querySelector('#cart-drawer .cart-drawer__content');
        if (scrollContent) scrollContent.scrollTop = 0;
        return true;
      }
      return false;
    }

    const pendingProducts = new Set();

    function syncCardQuantityControls(cart) {
      if (!cart || !Array.isArray(cart.items)) return;
      const items = cart.items;
      const byProduct = new Map();
      for (const item of items) {
        const pid = String(item.product_id || '');
        if (!pid) continue;
        if (!byProduct.has(pid)) {
          byProduct.set(pid, { qty: 0, lines: [] });
        }
        const entry = byProduct.get(pid);
        entry.qty += Number(item.quantity || 0);
        entry.lines.push(item);
      }

      document.querySelectorAll('.samyak-card-cart-ctrl').forEach((ctrl) => {
        const pid = String(ctrl.dataset.productId || '');
        if (!pid) return;
        const entry = byProduct.get(pid);
        const qty = entry ? entry.qty : 0;
        const lines = entry ? entry.lines : [];
        const matchCount = lines.length;

        ctrl.dataset.qty = String(qty);
        ctrl.dataset.matchingVariants = String(matchCount);
        if (matchCount === 1) {
          ctrl.dataset.variantId = String(lines[0].variant_id || ctrl.dataset.defaultVariantId || '');
          ctrl.dataset.lineKey = String(lines[0].key || '');
        } else {
          ctrl.dataset.variantId = String(ctrl.dataset.defaultVariantId || '');
          ctrl.dataset.lineKey = '';
        }

        ctrl.classList.toggle('is-in-cart', qty > 0);
        const addBtn = ctrl.querySelector('[data-card-action="add"]');
        const stepper = ctrl.querySelector('.samyak-card-qty-stepper');
        const valEl = ctrl.querySelector('.samyak-card-qty-val');
        if (valEl) valEl.textContent = String(qty);
        if (addBtn) addBtn.hidden = qty > 0;
        if (stepper) stepper.hidden = qty <= 0;
      });
    }

    function syncAllCartCounts(cart) {
      if (!cart || typeof cart.item_count !== 'number') return;
      const count = cart.item_count;

      const hdrBadge = document.getElementById('samyak-header-cart-count');
      if (hdrBadge) {
        hdrBadge.textContent = count;
        hdrBadge.style.display = count > 0 ? 'flex' : 'none';
      }
      const mbnBadge = document.getElementById('samyak-mbn-cart-count');
      if (mbnBadge) {
        mbnBadge.textContent = count;
        mbnBadge.style.display = count > 0 ? 'flex' : 'none';
      }
      document.querySelectorAll('.cart-count, [data-cart-count], .header-actions__cart-icon, .cart-count-bubble').forEach((el) => {
        if (el.classList.contains('header-actions__cart-icon')) {
          el.classList.toggle('header-actions__cart-icon--has-cart', count > 0);
        }
        const bubble = el.querySelector('.header-actions__cart-count') || el.querySelector('.cart-count-bubble') || el;
        if (bubble && bubble !== el) bubble.textContent = count;
        else if (el.classList.contains('cart-count-bubble')) el.textContent = count;
      });
      document.querySelectorAll('.theme-drawer__badge').forEach((badge) => {
        badge.textContent = count;
        badge.classList.toggle('visually-hidden', count === 0);
      });
      syncCardQuantityControls(cart);
      document.dispatchEvent(new CustomEvent('cart:updated', { bubbles: true, detail: { cart: cart, source: 'samyak-card' } }));
    }

    function fetchAndSyncCardControls() {
      return fetch('/cart.js', { headers: { 'Accept': 'application/json' }, cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((cart) => {
          if (cart) syncCardQuantityControls(cart);
          return cart;
        })
        .catch(() => null);
    }

    function setCtrlLoading(ctrl, loading) {
      ctrl.classList.toggle('is-loading', loading);
      const addBtn = ctrl.querySelector('[data-card-action="add"]');
      const labelEl = ctrl.querySelector('.samyak-card-inline-atc__label');
      const decBtn = ctrl.querySelector('[data-card-action="dec"]');
      const incBtn = ctrl.querySelector('[data-card-action="inc"]');
      if (addBtn) {
        addBtn.classList.toggle('is-loading', loading);
        if (ctrl.dataset.available !== 'false') addBtn.disabled = loading;
        if (labelEl && ctrl.dataset.available !== 'false') {
          labelEl.textContent = loading ? 'ADDING...' : 'ADD TO CART';
        }
      }
      if (decBtn) decBtn.disabled = loading;
      if (incBtn) incBtn.disabled = loading;
    }

    function openQuickShopOrProduct(ctrl, triggerEl) {
      const card = (triggerEl && triggerEl.closest('.product-card')) || ctrl.closest('.product-card');
      const quickShopTrigger = card ? card.querySelector('[data-quick-shop-trigger]') : null;
      if (quickShopTrigger) {
        quickShopTrigger.click();
        return;
      }
      const handle = ctrl.dataset.productHandle || '';
      if (handle) {
        window.location.href = '/products/' + encodeURIComponent(handle);
      }
    }

    // Inline card Add to Cart & [-] qty [+] stepper handler
    document.addEventListener(
      'click',
      function (e) {
        const actionBtn = e.target.closest('.samyak-card-cart-ctrl [data-card-action]');
        if (!actionBtn) return;

        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();

        const ctrl = actionBtn.closest('.samyak-card-cart-ctrl');
        if (!ctrl) return;

        const pid = String(ctrl.dataset.productId || '');
        if (!pid || pendingProducts.has(pid)) return;

        const action = actionBtn.dataset.cardAction;
        const available = ctrl.dataset.available !== 'false';
        const hasVariants = ctrl.dataset.hasVariants === 'true';
        const matchingVariants = Number(ctrl.dataset.matchingVariants || 0);
        const currentQty = Number(ctrl.dataset.qty || 0);
        const variantId = ctrl.dataset.variantId || ctrl.dataset.defaultVariantId;
        const lineKey = ctrl.dataset.lineKey || '';

        if (!available) {
          showCardToast('Sorry, this product is currently out of stock and could not be added to your cart.', true);
          return;
        }

        if (action === 'add' && hasVariants) {
          openQuickShopOrProduct(ctrl, actionBtn);
          return;
        }
        if (action === 'inc' && hasVariants && matchingVariants > 1) {
          openQuickShopOrProduct(ctrl, actionBtn);
          return;
        }
        if (action === 'dec' && hasVariants && matchingVariants > 1) {
          showCardToast('Multiple variants in bag — adjust quantities in cart.', false);
          const themeDrawer = document.getElementById('cart-drawer');
          if (themeDrawer && typeof themeDrawer.open === 'function') {
            themeDrawer.open();
          } else if (themeDrawer) {
            themeDrawer.setAttribute('open', '');
          }
          return;
        }

        if (!variantId) {
          showCardToast('Please select a variant option.', true);
          openQuickShopOrProduct(ctrl, actionBtn);
          return;
        }

        pendingProducts.add(pid);
        setCtrlLoading(ctrl, true);

        let req;
        if (action === 'add') {
          req = fetch('/cart/add.js', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify({
              items: [{ id: Number(variantId), quantity: 1 }],
              sections: 'cart-drawer-section',
              sections_url: window.location.pathname
            })
          }).then((res) =>
            res.json().then((data) => {
              if (!res.ok) throw new Error((data && (data.description || data.message)) || 'Sorry, this product is currently out of stock and could not be added to your cart.');
              return { type: 'add', data: data };
            })
          );
        } else {
          const nextQty = action === 'inc' ? currentQty + 1 : Math.max(0, currentQty - 1);
          req = fetch('/cart/change.js', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify({
              id: lineKey || String(variantId),
              quantity: nextQty,
              sections: 'cart-drawer-section',
              sections_url: window.location.pathname
            })
          }).then((res) =>
            res.json().then((data) => {
              if (!res.ok) throw new Error((data && (data.description || data.message)) || 'Unable to update quantity.');
              return { type: 'change', data: data };
            })
          );
        }

        req
          .then((result) => {
            const sectionHtml = result.data && result.data.sections && result.data.sections['cart-drawer-section'];
            const drawerRefresh = applyCartDrawerHtml(sectionHtml)
              ? Promise.resolve()
              : fetch('/cart?section_id=cart-drawer-section')
                  .then((r) => r.text())
                  .then((html) => applyCartDrawerHtml(html))
                  .catch(() => {});

            const cartPromise =
              result.type === 'change' && result.data && Array.isArray(result.data.items)
                ? Promise.resolve(result.data)
                : fetch('/cart.js', { headers: { 'Accept': 'application/json' }, cache: 'no-store' }).then((r) => r.json());

            return Promise.all([drawerRefresh, cartPromise]).then(([, cart]) => {
              const confirmedLine = cart && Array.isArray(cart.items)
                ? cart.items.find((i) => String(i.variant_id) === String(variantId))
                : null;
              const confirmedQty = confirmedLine ? Number(confirmedLine.quantity || 0) : 0;
              if (cart) syncAllCartCounts(cart);
              if (action === 'add') {
                if (confirmedQty <= currentQty) {
                  showCardToast('Sorry, this product is currently out of stock and could not be added to your cart.', true);
                } else {
                  showCardToast('Added to bag!', false);
                }
              } else if (action === 'inc' && confirmedQty <= currentQty) {
                const availLabel = confirmedQty === 1 ? '1 piece is' : confirmedQty + ' pieces are';
                showCardToast('Limited Stock Available! Only ' + availLabel + ' available in stock.', 'warning');
              } else if (action === 'dec' && cart && !cart.items.some((i) => String(i.product_id) === pid)) {
                showCardToast('Removed from bag.', false);
              }
              if (window.location.pathname === '/cart') {
                window.location.reload();
              }
            });
          })
          .catch((err) => {
            fetchAndSyncCardControls().then((cart) => {
              const line = cart && Array.isArray(cart.items)
                ? cart.items.find((i) => String(i.variant_id) === String(variantId))
                : null;
              const curServerQty = line ? Number(line.quantity || 0) : 0;
              if (action === 'add' && curServerQty === 0) {
                showCardToast('Sorry, this product is currently out of stock and could not be added to your cart.', true);
              } else if (curServerQty > 0 && (action === 'inc' || action === 'add')) {
                const availLabel = curServerQty === 1 ? '1 piece is' : curServerQty + ' pieces are';
                showCardToast('Limited Stock Available! Only ' + availLabel + ' available in stock.', 'warning');
              } else {
                showCardToast((err && err.message) ? err.message : 'Unable to update bag.', true);
              }
            });
          })
          .finally(() => {
            pendingProducts.delete(pid);
            setCtrlLoading(ctrl, false);
          });
      },
      true
    );

    // Top-right card quick Add to Cart icon handler
    document.addEventListener(
      'click',
      function (e) {
        const btn = e.target.closest('.samyak-card-atc-btn');
        if (!btn) return;

        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();

        if (btn.dataset.adding === 'true') return;

        const available = btn.dataset.available !== 'false';
        const variantId = btn.dataset.variantId;
        const hasVariants = btn.dataset.hasVariants === 'true';
        const handle = btn.dataset.productHandle || '';

        if (!available || !variantId) {
          showCardToast('Sorry, this product is currently out of stock and could not be added to your cart.', true);
          return;
        }

        if (hasVariants) {
          const card = btn.closest('.product-card') || btn.closest('.card-gallery');
          const quickShopTrigger = card ? card.querySelector('[data-quick-shop-trigger]') : null;
          if (quickShopTrigger) {
            quickShopTrigger.click();
          } else if (handle) {
            window.location.href = '/products/' + encodeURIComponent(handle);
          }
          return;
        }

        btn.dataset.adding = 'true';
        btn.disabled = true;
        btn.setAttribute('aria-busy', 'true');
        btn.classList.remove('is-added', 'is-error');
        btn.classList.add('is-loading');

        fetch('/cart/add.js', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify({
            items: [{ id: Number(variantId), quantity: 1 }],
            sections: 'cart-drawer-section',
            sections_url: window.location.pathname
          })
        })
          .then((res) =>
            res.json().then((data) => {
              if (!res.ok) {
                throw new Error((data && (data.description || data.message)) || 'Sorry, this product is currently out of stock and could not be added to your cart.');
              }
              return data;
            })
          )
          .then((addResp) => {
            const sectionHtml = addResp && addResp.sections && addResp.sections['cart-drawer-section'];
            const drawerRefresh = applyCartDrawerHtml(sectionHtml)
              ? Promise.resolve()
              : fetch('/cart?section_id=cart-drawer-section')
                  .then((r) => r.text())
                  .then((html) => applyCartDrawerHtml(html))
                  .catch(() => {});

            const cartState = fetch('/cart.js', { cache: 'no-store' })
              .then((r) => r.json())
              .then((cart) => syncAllCartCounts(cart))
              .catch(() => {});

            return Promise.all([drawerRefresh, cartState]).then(() => {
              btn.classList.remove('is-loading');
              btn.classList.add('is-added');
              btn.innerHTML = CHECK_SVG;
              showCardToast('Added to bag!', false);

              const themeDrawer = document.getElementById('cart-drawer');
              if (themeDrawer && typeof themeDrawer.open === 'function') {
                themeDrawer.open();
              } else if (themeDrawer) {
                themeDrawer.classList.add('active');
                themeDrawer.setAttribute('open', '');
              }

              setTimeout(() => {
                btn.dataset.adding = 'false';
                btn.disabled = false;
                btn.removeAttribute('aria-busy');
                btn.classList.remove('is-added');
                btn.innerHTML = CART_SVG;
              }, 1200);
            });
          })
          .catch((err) => {
            btn.dataset.adding = 'false';
            btn.disabled = false;
            btn.removeAttribute('aria-busy');
            btn.classList.remove('is-loading');
            btn.classList.add('is-error');
            fetchAndSyncCardControls().then((cart) => {
              const line = cart && Array.isArray(cart.items)
                ? cart.items.find((i) => String(i.variant_id) === String(variantId))
                : null;
              if (!line) {
                showCardToast('Sorry, this product is currently out of stock and could not be added to your cart.', true);
              } else {
                const availLabel = line.quantity === 1 ? '1 piece is' : line.quantity + ' pieces are';
                showCardToast('Limited Stock Available! Only ' + availLabel + ' available in stock.', 'warning');
              }
            }).catch(() => {
              showCardToast((err && err.message) ? err.message : 'Unable to add item to bag.', true);
            });
            setTimeout(() => {
              btn.classList.remove('is-error');
            }, 1800);
          });
      },
      true
    );

    document.addEventListener('cart:updated', function (e) {
      if (e.detail && e.detail.source === 'samyak-card') return;
      if (e.detail && e.detail.cart && Array.isArray(e.detail.cart.items)) {
        syncCardQuantityControls(e.detail.cart);
      } else {
        fetchAndSyncCardControls();
      }
    });

    document.addEventListener('shopify:cart:refresh', fetchAndSyncCardControls);
    document.addEventListener('recommendations:loaded', fetchAndSyncCardControls);

    document.addEventListener('cart:lines-update', function (e) {
      if (e && e.promise && typeof e.promise.then === 'function') {
        e.promise
          .then((res) => {
            if (res && res.detail && Array.isArray(res.detail.items)) {
              syncCardQuantityControls({ items: res.detail.items });
            } else {
              fetchAndSyncCardControls();
            }
          })
          .catch(() => {
            fetchAndSyncCardControls();
          });
      } else {
        fetchAndSyncCardControls();
      }
    });

    window.addEventListener('pageshow', fetchAndSyncCardControls);
    document.addEventListener('shopify:section:load', fetchAndSyncCardControls);

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', fetchAndSyncCardControls);
    } else {
      fetchAndSyncCardControls();
    }

    let cardSyncScheduled = false;
    const debouncedCardSync = () => {
      if (!cardSyncScheduled) {
        cardSyncScheduled = true;
        requestAnimationFrame(() => {
          cardSyncScheduled = false;
          fetchAndSyncCardControls();
        });
      }
    };
    const syncContainers = document.querySelectorAll('.product-grid, .resource-list, .samyak-pab-grid, [data-hydration-key]');
    if (syncContainers.length > 0) {
      const obs = new MutationObserver(debouncedCardSync);
      syncContainers.forEach((c) => obs.observe(c, { childList: true, subtree: true }));
    }
  })();
}
