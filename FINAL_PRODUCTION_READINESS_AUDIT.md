# SAMYAK HAIR ACCESSORIES — FINAL PRODUCTION READINESS & DEPLOYMENT AUDIT

**Project:** Samyak Hair Accessories  
**Platform:** Shopify Online Store 2.0  
**Base Theme:** Horizon 4.3.0 (with custom Samyak modules & stylesheets)  
**Workspace:** `D:\samyak_hair`  
**Audit Mode:** Strictly Read-Only Inspection & Local Verification (zero theme files modified; zero Shopify push/deploy commands run)  
**Verification Date:** December 6, 2026  

---

## 1. Executive Summary

A full pre-publication audit was conducted across all active theme directories (`layout/`, `templates/`, `sections/`, `blocks/`, `snippets/`, `assets/`, `config/`, `locales/`), Shopify CLI / Theme Check output, static security/reference analyzers, and Chromium Headless CDP viewport and DOM/JS checks across all 10 required desktop, tablet, and mobile viewports.

While the core storefront visual system (`impression4u-core.css`, `homepage-hero-banner.liquid`, `three-worlds-of-beauty.liquid`, `homepage-category-grid.liquid`, Horizon 4.3.0 native `product-form.js`, `cart-drawer.js`, and `dialog.js`) renders cleanly with **zero horizontal overflow** across all 10 tested viewports and **zero syntax errors** in all section/block JSON schemas or locale files, **the theme is NOT ready for production publishing in its current state.**

Publishing today would expose live shoppers and merchants to critical functional failures:
1. **Complete loss of site navigation on tablets (`769px–1024px`)** verified in Chrome CDP (`1024×768` and `820×1180` show neither desktop nav links nor hamburger menu trigger).
2. **Broken Wishlist-to-Cart pipeline & missing PDP wishlist product data** (PDP wishlist saves only `product.id` without metadata; Wishlist page sends `product.id` instead of `variant.id` to `/cart/add.js`, causing add-to-cart failures on Shopify).
3. **Runtime Liquid failures** on paginated Customer Account order history (missing `snippets/pagination.liquid`) and invalid nested `{% section 'main-wishlist' %}` inside `sections/main-404.liquid`.
4. **Deployment hygiene blocker:** `.shopifyignore` and `.theme-check.yml` are both empty (0 bytes), leaving **654+ non-theme files (~11.45 MB)**—including `_backup_pre_implementation/` (546 files, 9.48 MB) and audit scratch directories—exposed to `shopify theme push` and polluting `shopify theme check` with **1,804 total offenses**.
5. **Multiple High-Priority UX, Error-Handling, and Security defects:** broken Mobile Bottom Nav search trigger (`sm.open()` vs `showDialog()`), unescaped `innerHTML` DOM XSS sinks in Wishlist UI, silent failures on `/cart/add.js` & `/cart/change.js` 422 stock errors, broken password recovery confirmation banner, and hardcoded `"SAMPLE CONTENT"` / deprecated `shopify-product-reviews` sections active across Homepage, Collection, and Product templates.

---

## 2. Overall Production Readiness Status

| Audit Dimension | Status | Notes |
|---|---|---|
| Deployment Hygiene & `.shopifyignore` | **BLOCKED (P0)** | `.shopifyignore` is 0 bytes; ~11.45 MB of backup/audit folders unignored |
| Shopify CLI & Theme Check | **FAIL (P0/P1)** | Exit code 1: 12 errors, 1,792 warnings (6 active errors, 62 active warnings) |
| Liquid & Schema Integrity | **FAIL (P0/P1)** | Schemas & locales valid, but missing `pagination` snippet & invalid `{% section %}` in `main-404.liquid` |
| Tablet & Responsive Navigation | **FAIL (P0)** | `1024×768` & `820×1180` have zero navigation links and no hamburger button |
| Core Shopify Commerce & Wishlist | **FAIL (P0/P1)** | Horizon native `product-form.js` / `cart-drawer.js` solid, but custom PDP/Wishlist/Cart JS breaks variant IDs & error handling |
| Accessibility & Touch Targets | **NEEDS FIXES (P2)** | Product card hover contrast `#F1DBD5` on `#FFFFFF` (~1.3:1); `30×30px` wishlist buttons |
| Performance & Security | **NEEDS FIXES (P1/P2)** | Unescaped `innerHTML` XSS sinks in Wishlist UI; large 209–380 KB unoptimized JPG banners; duplicate font imports |

**Final Verdict:** **NOT READY TO PUBLISH**

---

## 3. Critical Issues (P0)

### P0-1: Empty `.shopifyignore` & `.theme-check.yml` Expose Backup & Audit Files (~11.45 MB)
- **Exact Paths:**
  - `.shopifyignore` (0 bytes, empty)
  - `.theme-check.yml` (0 bytes, empty)
  - Unignored root directories: `_backup_pre_implementation/` (546 files, 9.48 MB), `AUDIT_REPORT/` (28 files, 0.77 MB), `COMPLETE_SITE_AUDIT/` (8 files), `REDESIGN_REPORT/` (7 files), `SITE_AUDIT/` (13 files, 0.51 MB), `scratch/` (52 files, 0.65 MB), plus root Markdown reports.
- **Evidence:** Directly inspected `.shopifyignore` and `.theme-check.yml` (0 bytes) and ran `shopify theme check --output json`. Theme Check inspected 784 files and logged offenses across **311 files (12 errors, 1,792 warnings)**, of which **294 files (6 errors, 1,730 warnings)** reside inside `_backup_pre_implementation/`.
- **Production Risk:** Pushing or syncing the theme risks uploading stale/broken backup templates, scripts, and internal audit artifacts directly into the production Shopify theme package.

### P0-2: Zero Site Navigation on Tablet Viewports (`769px–1024px`)
- **Exact Paths & Lines:**
  - `snippets/search.liquid:247-256` (hides `.samyak-hdr-nav-links` at `@media screen and (max-width: 1024px)`)
  - `snippets/header-row.liquid:82-84` (`.samyak-hdr-drawer-trigger { display: none; }`) and lines `135-158` (shows `.samyak-hdr-drawer-trigger` only at `@media screen and (max-width: 768px)`)
  - `snippets/mobile-bottom-nav.liquid` (renders only up to `max-width: 768px`)
- **Evidence:** Executed Chrome Headless CDP verification across all 10 viewports:
  - At `1024×768`: `navVisible: false`, `hamburgerVisible: false`, `mbnVisible: false`, `noNavAtAll: true`.
  - At `820×1180`: `navVisible: false`, `hamburgerVisible: false`, `mbnVisible: false`, `noNavAtAll: true`.
- **Production Risk:** iPad Portrait (`820×1180`), iPad Landscape (`1024×768`), and compact 1024px laptops see no category navigation links, no mobile menu hamburger icon, and no bottom bar.

### P0-3: Broken Shopify Wishlist-to-Cart Pipeline & Missing PDP Wishlist Metadata
- **Exact Paths & Lines:**
  - `snippets/wholesale-pdp.liquid:81-84` (`#samyak-pdp-wishlist-btn` only includes `data-product-id="{{ product.id }}"`, omitting `data-product-handle`, `data-product-title`, `data-product-price`, `data-product-image`, and `data-product-url`)
  - `sections/main-wishlist.liquid:480-490` (`formData.append('id', id)` sends `product.id` instead of `variant.id` directly to `POST /cart/add.js`, and never checks `res.ok`)
  - `snippets/wishlist-drawer.liquid:537, 540-546` (`prod.variants[0].id` picks the first variant regardless of stock availability; falls back to `item.id` when `handle` is absent)
- **Production Risk:**
  1. Adding a product to Wishlist from any PDP produces a broken entry showing fallback text `"Wholesale Hair Accessory"`, link `href="#"`, and a missing thumbnail in both the Wishlist Drawer and Wishlist Page.
  2. Clicking **Add to Bag** on `/pages/wishlist` (`main-wishlist.liquid`) sends a Shopify `product.id` to `/cart/add.js`, which Shopify rejects (since `/cart/add.js` requires `variant.id`).
  3. Clicking **Add to Bag** in Wishlist Drawer when `variants[0]` is sold out fails instead of selecting `prod.variants.find(v => v.available)`.

### P0-4: Missing `snippets/pagination.liquid` Crashes Paginated Account Order History
- **Exact Paths & Lines:**
  - `sections/main-account.liquid:50-52`:
    ```liquid
    {%- if paginate.pages > 1 -%}
      {%- render 'pagination', paginate: paginate -%}
    {%- endif -%}
    ```
- **Evidence:** Confirmed via both static template scan and `shopify theme check --output json` (`MissingTemplate` error: `'snippets/pagination.liquid' does not exist`).
- **Production Risk:** Returning wholesale buyers with more than one page of orders receive a broken Liquid render (`Could not find asset snippets/pagination.liquid`) on `/account`.

### P0-5: Invalid `{% section 'main-wishlist' %}` Inside `sections/main-404.liquid`
- **Exact Paths & Lines:**
  - `sections/main-404.liquid:9-11`:
    ```liquid
    {% if request.path contains 'wishlist' %}
      {% section 'main-wishlist' %}
    {% else %}
    ```
- **Evidence:** Verified via direct file inspection. Shopify OS 2.0 sections strictly forbid embedding `{% section '...' %}` inside another section file.
- **Production Risk:** Any unmapped URL containing `wishlist` (for example `/wishlist` if a Shopify Page at `/pages/wishlist` isn't created or linked cleanly) hits `main-404.liquid` and triggers a Shopify Liquid rendering restriction error (`Sections cannot contain sections`).

---

## 4. High Priority Issues (P1)

### P1-1: Mobile Bottom Nav Search Button Calls Non-Existent `sm.open()` Method
- **Exact Paths & Lines:**
  - `snippets/mobile-bottom-nav.liquid:32` (`if(sm&&typeof sm.open==='function'){sm.open();}else{window.location.href='{{ routes.search_url }}';}`)
  - `assets/dialog.js:48, 105` (`DialogComponent` defines `showDialog()`, `closeDialog()`, and `toggleDialog()`, **not** `open()`)
- **Evidence:** Chrome CDP confirmed `hasSmOpen: false`, `hasSmShowDialog: true` on `<dialog-component id="search-modal">`.
- **Impact:** Tapping Search in the mobile bottom bar never opens the predictive search overlay modal; it always forces a full-page redirect to `/search`.

### P1-2: Unescaped DOM XSS Sinks in Wishlist Drawer & Wishlist Page (`localStorage` -> `innerHTML`)
- **Exact Paths & Lines:**
  - `snippets/wishlist-drawer.liquid:429-447` (`bodyEl.innerHTML = html`)
  - `sections/main-wishlist.liquid:434-448` (`card.innerHTML = ...`)
- **Impact:** Both files concatenate `item.title`, `item.price`, `item.img`, `item.url`, and `item.id` from `localStorage.samyak_wishlist` directly into `innerHTML` without HTML escaping or validating `url` against `javascript:` schemes.

### P1-3: Password Recovery Success Message Broken (`recover_success` Used Before Assignment)
- **Exact Paths & Lines:**
  - `sections/main-login.liquid:40-44` (`{%- if recover_success == true -%}`)
  - `sections/main-login.liquid:109-110` (`{%- assign recover_success = form.posted_successfully? -%}` appears 69 lines *later* inside `{% form 'recover_customer_password' %}`)
- **Evidence:** Confirmed via direct inspection and Theme Check `UndefinedObject` warning on line 41 (`start_row: 40`).
- **Impact:** Customers submitting "Forgot your password?" never see the `"We've sent you an email with a link to update your password."` confirmation banner.

### P1-4: False Success Feedback on `/cart/add.js` and `/cart/change.js` Inventory Errors
- **Exact Paths & Lines:**
  - `snippets/wholesale-pdp.liquid:1236-1245` (PDP Add to Cart button)
  - `snippets/wholesale-pdp.liquid:1350-1359` (PDP Buy Now button)
  - `sections/main-cart.liquid:1138` (Cart page quantity update `/cart/change.js`)
- **Impact:** Unlike Horizon's `assets/product-form.js` (which handles error states properly), the custom PDP & Cart JS chains `.then(res => res.json())` without checking `if (!res.ok)`. When Shopify rejects an item with HTTP `422` (e.g., requesting 10 units when only 2 are in stock), the PDP button displays `"✓ Added to Cart!"` and pops open the Cart Drawer anyway, and `/cart` reloads silently with no user error message.

### P1-5: PDP Variant Selection Overwrites Dispatch ETA Element
- **Exact Paths & Lines:**
  - `snippets/wholesale-pdp.liquid:1173-1177` (`stockStatus.innerHTML = '<span class="samyak-pdp-stock-badge ...">'`)
- **Evidence:** Chrome CDP confirmed `#samyak-pdp-stock-status` initially contains `.samyak-pdp-dispatch-item` (`hadDispatchBefore: true`), and clicking any variant pill wipes it out (`hasDispatchAfter: false`).
- **Impact:** Selecting any variant removes `"Ready to dispatch (2–3 days)"` and its truck SVG icon from the PDP.

### P1-6: Mobile Bottom Nav Remains Visible Over Open Wishlist Drawer (`.is-active` vs `.is-open`)
- **Exact Paths & Lines:**
  - `snippets/mobile-bottom-nav.liquid:133` (`body:has(#samyak-wishlist-drawer.is-active) .samyak-mobile-bottom-nav`)
  - `snippets/wishlist-drawer.liquid:471` (`drawer.classList.add('is-open')`)
- **Evidence:** Chrome CDP at `390×844` confirmed when `#samyak-wishlist-drawer.is-open` is active: `mbnOpacityWhenWishlistOpen: "1"`, `mbnPointerEventsWhenWishlistOpen: "auto"`, `mbnZIndex: "9999"`.
- **Impact:** Mobile Bottom Nav stays clickable and visible over the Wishlist Drawer's bottom action area.

### P1-7: Hardcoded `"SAMPLE CONTENT"` Reviews & Discontinued Shopify Product Reviews (`spr.reviews`) Live on Storefront
- **Exact Paths & Lines:**
  - `templates/index.json` (`custom_liquid_fTMk68` -> `wholesale-reviews`)
  - `templates/collection.json` (`customer_reviews` -> `wholesale-reviews`)
  - `templates/product.json` (`customer_reviews` -> `product-reviews`)
  - `sections/product-reviews.liquid:23-25` (`<div id="shopify-product-reviews">{{ product_obj.metafields.spr.reviews }}</div>`)
  - `snippets/homepage-reviews.liquid:9-196` (5 hardcoded buyer reviews with visible disclaimer badge `"VERIFIED BUYER FEEDBACK · SAMPLE CONTENT"` and text `"[Sample Testimonial]"`)
- **Impact:** Visitors on Homepage, Collection pages, and all Product pages see placeholder text explicitly marked `[Sample Testimonial]` / `SAMPLE CONTENT`, plus markup for the discontinued Shopify Product Reviews app (retired May 2024), even though `judge-me-reviews/judgeme_core` is enabled in `config/settings_data.json`.

### P1-8: Undefined `settings.social_instagram_link` & Hardcoded URLs/Routes
- **Exact Paths & Lines:**
  - `snippets/header-actions.liquid:65` (`settings.social_instagram_link | default: 'https://www.instagram.com/samyak_hair_accessories?igsh=MTYwdXZpZ2w5dG0ydA=='`) — verified `social_instagram_link` is **not defined** in `config/settings_schema.json`
  - `blocks/_header-menu.liquid` (28 `HardcodedRoutes` warnings from Theme Check)
  - `snippets/search.liquid` (2 `HardcodedRoutes` warnings from Theme Check)
- **Impact:** Header Instagram icon ignores theme settings and always links to the hardcoded fallback URL with tracking query string (`?igsh=...`), unlike `sections/footer-group.json` where `footer_utilities` has a configured `instagram_url`. Hardcoded `/collections/...` links bypass localized route helpers.

### P1-9: Theme Check Active Errors (`UnsupportedDocTag` x3 & `UnknownFilter` x2)
- **Exact Paths & Lines:**
  - `sections/collection-people-also-bought.liquid:1` (`UnsupportedDocTag`)
  - `sections/main-wishlist.liquid:1` (`UnsupportedDocTag`)
  - `sections/product-reviews.liquid:1` (`UnsupportedDocTag`)
  - `blocks/disclosures.liquid:2` (`UnknownFilter`: `applicable_disclosures`)
  - `snippets/cart-disclosure-tooltip.liquid:28` (`UnknownFilter`: `applicable_disclosures`)
- **Impact:** Blocks CI/Theme Check quality gates (`exit code 1`). Note: `applicable_disclosures` is a Horizon 4.3.0 / Shopify Winter '26 platform filter flagged as unknown by local Shopify CLI `4.9.4`; however, the 3 `{% doc %}` tags in sections are genuine authoring violations (`{% doc %}` is only allowed in `snippets/` and `blocks/`).

### P1-10: Sticky Add-to-Cart Mounted Without Binding on Custom Wholesale PDP
- **Exact Paths & Lines:**
  - `templates/product.json` (`enable_sticky_add_to_cart: true`)
  - `sections/product-information.liquid:14-159`
  - `snippets/wholesale-pdp.liquid` (uses custom `<button id="samyak-pdp-add-btn">`, no `<product-form-component>`)
  - `assets/sticky-add-to-cart.js`
- **Impact:** Because `enable_custom_wholesale_pdp` replaces Horizon's `<product-form-component>`, `<sticky-add-to-cart>` renders without its required product-form DOM target, causing variant/quantity sync and add-to-cart disconnection when scrolling down the PDP.

---

## 5. Medium Priority Issues (P2)

### P2-1: Product Card Hover Color Contrast Failure (`#F1DBD5` Text on `#FFFFFF`)
- **Exact Paths & Lines:** `assets/impression4u-core.css:2363-2367` and `2560-2564`
- **Detail:** Card hover styles set `color: #F1DBD5 !important;` (light blush pink) over light cream/white card backgrounds (`#FFFFFF` / `#FCFBF7`), producing a ~1.3:1 contrast ratio that fails WCAG 2.1 AA (4.5:1) and makes titles unreadable on hover.

### P2-2: Dead / Fake Client-Side Discount Coupon Script (`SAMYAK10`) in `sections/main-cart.liquid`
- **Exact Paths & Lines:** `sections/main-cart.liquid:223-226, 1091-1236`
- **Detail:** Orphaned JS looks for missing DOM elements (`#samyak-coupon-input`, `#samyak-coupon-apply-btn`, `#samyak-coupon-fast-apply`, `#samyak-coupon-feedback`) and simulates a hardcoded 10% total reduction in `sessionStorage.samyak_applied_coupon` instead of using Shopify's native discount endpoint (which is handled properly in `snippets/cart-summary.liquid`).

### P2-3: `sections/collection-people-also-bought.liquid` & Empty Fallback Omit Card Controls & Empty State
- **Exact Paths & Lines:** `sections/collection-people-also-bought.liquid`, `snippets/product-grid.liquid:110-253`
- **Detail:** Static `<article class="product-card">` markup lacks `<product-card>`, `.samyak-wishlist-btn`, and `.samyak-quick-shop-pill-btn`. Additionally, `product-grid.liquid:110` renders fallback products whenever `products.size == 0`—even when active collection filters intentionally return 0 results—masking empty filter feedback.

### P2-4: Desktop Inline Search Lacks Live Predictive Suggestions; Desktop Mega-Menu Unused
- **Exact Paths & Lines:** `snippets/search.liquid`, `snippets/header-row.liquid:123` (hides `.header__row--bottom` with `!important`), `snippets/search-modal.liquid`
- **Detail:** Desktop header search is a plain `<form action="/search">` submit box with no `<predictive-search-component>` suggestions dropdown. Meanwhile `snippets/search-modal.liquid` implements full predictive search, and `blocks/_header-menu.liquid` implements a full dropdown mega-menu, yet neither is exposed on desktop.

### P2-5: Wishlist Heart Buttons Measure `30×30px` Across All Viewports
- **Exact Paths & Lines:** `snippets/product-card-styles.liquid`, `snippets/wholesale-pdp.liquid:81`
- **Detail:** Chrome CDP measured both `.samyak-wishlist-btn` on product cards and `#samyak-pdp-wishlist-btn` on PDP as `30×30px` across all 10 viewports (passes 24px CSS minimum, below 44×44px mobile touch ergonomics).

### P2-6: Section-ID Coupling & 50-Product Liquid Loop Cap in `sections/product-list.liquid`
- **Exact Paths & Lines:** `sections/product-list.liquid`, `templates/index.json` (`product_list_FQ6CgE`, `product_list_EaYijr`)
- **Detail:** `product-list.liquid` branches logic on `section.id contains 'FQ6CgE'` / `'EaYijr'` and iterates `collections['all'].products` (capped at 50 products in Shopify Liquid). Adding or reordering sections in Theme Editor breaks intended product matching once the catalog exceeds 50 items.

### P2-7: Forced Hiding of Collection Sorting & Grid Density via CSS `!important`
- **Exact Paths & Lines:** `assets/impression4u-core.css:2604-2612`
- **Detail:** Forces `.sorting-filter, sorting-component, .column-options-wrapper, .facets__sorting { display: none !important; }`, overriding `enable_sorting` / `enable_grid_density` merchant controls in `main-collection.liquid`.

### P2-8: Duplicate Cart Trigger Event Handlers & CSS-Text Delete Icon Override
- **Exact Paths & Lines:** `snippets/header-actions.liquid:18-19` (`on:click="#cart-drawer/toggle"` + `onclick="..."`), `snippets/cart-drawer.liquid:750-755` (`display: none` on `icon-delete.svg` + `::after { content: 'Remove' }`)
- **Detail:** Dual click bindings risk double-toggling if both Horizon's declarative component router (`@theme/component`) and inline handler fire; hiding the SVG icon with CSS pseudo-content reduces localization/screen-reader cleanliness.

### P2-9: Unoptimized Banner Assets, Orphaned Snippet & Duplicate Google Fonts Import
- **Exact Paths & Lines:**
  - `assets/for-every-you-1.jpg` (380.1 KB), `assets/for-every-you-3.jpg` (353.6 KB), `assets/samyak-hero-banner.jpg` (323.9 KB), `assets/for-every-you-5.jpg` (272.7 KB), `assets/for-every-you-4.jpg` (249.8 KB), `assets/for-every-you-2.jpg` (236.2 KB), `assets/banner-best-sellers.jpg` (226.8 KB), `assets/banner-trending.jpg` (216.3 KB), `assets/banner-new-arrivals.jpg` (209.0 KB)
  - `snippets/cart-bubble.liquid` (Theme Check `OrphanedSnippet` warning; cart icon renders inline bubble)
  - `snippets/homepage-category-grid.liquid:217` (duplicate Google Fonts `@import url(...)` inside `<style>`, already loaded via `layout/theme.liquid:38`)
  - `layout/theme.liquid` (`AssetPreload`: 2 warnings, `RemoteAsset`: 5 warnings)

---

## 6. Low Priority Issues (P3)

1. **P3-1 — Malformed SVG Polygon Coordinates:** `snippets/wholesale-pdp.liquid:293` has `<polygon points="16 8 20 8 23 11 23 16 16 16 8">` (11 numeric coordinates; odd count).
2. **P3-2 — Footer Utilities `text-wrap: nowrap` Risk:** `sections/footer-utilities.liquid:32` sets `text-wrap: nowrap` on `.utilities`, which can crowd narrow mobile footers if extra policies or legal text are added.
3. **P3-3 — No Newsletter Block in Footer:** `blocks/email-signup.liquid` exists and is used on `templates/password.json`, but `sections/footer-group.json` has no email signup block configured (only useful-links menu, customer-support menu, logo, and Budhella Market contact text).
4. **P3-4 — Non-Blocking Theme Check Code Hygiene Warnings:** `UnusedDocParam` (10 warnings in `snippets/wholesale-pdp.liquid`), `UnusedAssign` (7), `ValidScopedCSSClass` (5 in `snippets/header-row.liquid` / `snippets/divider.liquid`), `BlockIdUsage` (1 in `blocks/image.liquid:44`).
5. **P3-5 — Unicode Characters for UI Glyphs & Disabled Announcement Emoji:** `snippets/homepage-reviews.liquid` & `snippets/homepage-customer-segments.liquid` use Unicode `★` / `✓` glyphs, and disabled announcement block in `sections/header-group.json` contains `🚚`.

---

## 7. Shopify Functionality Audit

| Feature / Element | Expected Shopify Behavior | Observed Implementation & File Verification | Status | Verification Method |
|---|---|---|---|---|
| **Product Card Add / Choose Options** | Native form submit or Quick Add variant modal | `snippets/product-card.liquid` + `assets/quick-add.js` + `assets/product-form.js` (`StandardEvents`, `/cart/add.js`, `res.ok` checks) | **PASS (code)** / Live unverified | Code Inspection |
| **Quick Shop Drawer** | Fetches variant/product data & adds selected variant to cart | `snippets/quick-shop-drawer.liquid` fetches `/products/<handle>.js`, updates variant & submits `variant.id` | **PASS (code)** / Live unverified | Code Inspection |
| **PDP Add to Cart & Buy Now** | Submits selected `variant.id`, handles 422 stock limits, opens Cart Drawer | `snippets/wholesale-pdp.liquid:1236-1245, 1350-1359` posts `variant.id` to `/cart/add.js`, **but never checks `res.ok`** (shows fake `"✓ Added to Cart!"` on 422 errors) | **FAIL** | Code Inspection |
| **PDP Variant Selection & Pricing** | Updates price, compare-at price, availability & dispatch note | `snippets/wholesale-pdp.liquid:1173-1177` updates stock badge but **destroys `.samyak-pdp-dispatch-item`** | **FAIL** | Chrome CDP + Code Inspection |
| **PDP Sticky Add to Cart** | Tracks variant/form state on scroll | `templates/product.json` enables sticky bar, but `wholesale-pdp.liquid` lacks `<product-form-component>` needed by `sticky-add-to-cart.js` | **FAIL** | Code Inspection |
| **Cart Drawer & Item Sync** | Quantity +/-, remove item, discount code, empty/populated state | `snippets/cart-drawer.liquid` + `assets/cart-drawer.js` + `assets/component-cart-items.js` + `snippets/cart-summary.liquid` + `assets/cart-icon.js` properly sync via `StandardEvents.cartLinesUpdate` | **PASS (code)** / Live unverified | Code Inspection |
| **Cart Page (`/cart`)** | Quantity update, removal, live inventory error handling, discount | `sections/main-cart.liquid:1138` lacks `res.ok` check on `/cart/change.js` + lines `1091-1236` retain dead `SAMYAK10` coupon script | **FAIL** | Code Inspection |
| **Wishlist Toggle, Persistence & Add to Bag** | Persist product/variant metadata & add in-stock variant to `/cart/add.js` | `wholesale-pdp.liquid:81` omits metadata; `main-wishlist.liquid:481` sends `product.id` to `/cart/add.js`; `wishlist-drawer.liquid:537` uses `variants[0]`; `404` has illegal `{% section 'main-wishlist' %}`; unescaped `innerHTML` XSS | **FAIL** | Code Inspection |
| **Header Search & Predictive Search** | Search box / modal opens & queries `/search/suggest.json` | Desktop inline search submits `<form action="/search">` cleanly (no predictive dropdown); Mobile bottom nav Search calls `sm.open()` which fails (`showDialog()` exists instead) | **FAIL** (Mobile trigger) / **PARTIAL** (Desktop) | Chrome CDP + Code Inspection |
| **Header Navigation & Mobile Drawer** | Category links on desktop/tablet or hamburger drawer | Works on desktop (`>= 1025px`) and mobile (`<= 768px` via `snippets/header-drawer.liquid`); **completely absent on `769px–1024px`** | **FAIL** | Chrome CDP |
| **Collection Filters & Sorting** | `facets.js` URL-based storefront filtering & sorting | `facets.js` + `blocks/filters.liquid` wired cleanly, **but** `impression4u-core.css:2604-2612` hides `.sorting-filter` & grid density via `!important`, and `product-grid.liquid:110` renders fallback items on 0 filter results | **PARTIAL / FAIL** | Code Inspection |
| **Account / Login / Password Recovery / Orders** | Shopify customer login, register, password reset banner, paginated orders | Login/register forms standard (`sections/main-login.liquid`, `main-register.liquid`, KwikPass app embed), **but** `recover_success` banner broken (`main-login.liquid:40`) & missing `snippets/pagination.liquid` (`main-account.liquid:51`) | **FAIL** | CLI Theme Check + Code Inspection |
| **Footer Links, WhatsApp & Instagram** | Real external social URLs, WhatsApp `wa.me`, `mailto:` & legal policy menus | `sections/footer-group.json` configures `useful-links`, `customer-support`, `mailto:wholesale@samyak.com`, `+91 9667844434`, Instagram URL; `whatsapp-floating-button.liquid` & `mobile-bottom-nav.liquid` link `https://wa.me/919667844434`; Header IG uses undefined `settings.social_instagram_link` fallback | **PARTIAL** (Footer PASS; Header IG setting broken) | Code Inspection |
| **Product Recommendations & People Also Bought** | Native `/recommendations/products` + collection recommendations | `sections/product-recommendations.liquid` wired cleanly; `sections/collection-people-also-bought.liquid` has valid static product loop but lacks `<product-card>` / wishlist / quick-shop actions & fails `UnsupportedDocTag` | **PARTIAL** | CLI Theme Check + Code Inspection |
| **Reviews Section** | Live verified review app integration (Judge.me) | `sections/product-reviews.liquid` & `snippets/homepage-reviews.liquid` render hardcoded `[Sample Testimonial]` / `SAMPLE CONTENT` + discontinued `shopify-product-reviews` div | **FAIL** | Code Inspection |
| **Newsletter Form** | Footer / Password Shopify `{% form 'customer' %}` | `blocks/email-signup.liquid` uses valid `{% form 'customer' %}` (active in `templates/password.json`); no newsletter block placed in `footer-group.json` | **PASS (Password)** / **NOT PRESENT (Footer)** | Code Inspection |

---

## 8. Fake Button & Fake Icon Audit

Every icon and interactive control across headers, mobile bottom nav, product cards, PDP, cart, and footer was inspected:

1. **Desktop Header Icons (`snippets/header-actions.liquid`):**
   - **Instagram, Wishlist Heart, Account, Cart Bag** are **real inline SVGs** (not decorative emoji/text placeholders).
   - **Cart Icon (`header-actions.liquid:18-19`):** Functional (opens `#cart-drawer`), though it binds redundant handlers (`on:click="#cart-drawer/toggle"` + inline `onclick`).
   - **Wishlist Icon:** Functional (calls `window.SamyakWishlist.openDrawer()`).
   - **Account Icon:** Functional (links to `routes.account_url`).
   - **Instagram Icon (`header-actions.liquid:65`):** Functional `<a href>` link, but relies on undefined `settings.social_instagram_link` so Theme Customizer changes have no effect.
2. **Mobile Header & Mobile Bottom Navigation (`snippets/header-row.liquid`, `snippets/mobile-bottom-nav.liquid`):**
   - **Hamburger Menu Trigger (`.samyak-hdr-drawer-trigger`):** Real SVG connected to `snippets/header-drawer.liquid` at `<= 768px`, **hidden without replacement at `769px–1024px`**.
   - **Mobile Bottom Nav (Home, Search, WhatsApp, Wishlist, Cart):** All 5 use real inline `<svg>` icons. Home, WhatsApp (`wa.me/919667844434`), Wishlist, and Cart call working targets, **except Search** (`mobile-bottom-nav.liquid:32`), which calls non-existent `sm.open()` and degrades to `/search` redirect.
3. **Cart Drawer Delete Action (`snippets/cart-drawer.liquid:750-755`):**
   - Standard `icon-delete.svg` is hidden via CSS `display: none` and replaced by CSS `::after { content: 'Remove' }`—functional button, but bypasses icon/locale standards.
4. **Fake / Placeholder UI & Unicode Elements Found:**
   - **Coupon Code Logic (`sections/main-cart.liquid:1091-1236`):** Fake client-side `SAMYAK10` discount math referencing missing DOM IDs (`samyak-coupon-input`, `samyak-coupon-apply-btn`).
   - **Sample Testimonials (`snippets/homepage-reviews.liquid:9-196`):** 5 hardcoded testimonials explicitly marked `"VERIFIED BUYER FEEDBACK · SAMPLE CONTENT"` and `"[Sample Testimonial]"` plus deprecated `metafields.spr.reviews`, alongside Unicode `★` / `✓` icons (`homepage-customer-segments.liquid`, `homepage-reviews.liquid`).
   - **Disabled Announcement Emoji (`sections/header-group.json`):** Contains `🚚` (currently disabled, no live impact while disabled).
   - **PDP SVG Glitch (`snippets/wholesale-pdp.liquid:293`):** Malformed `<polygon points="16 8 20 8 23 11 23 16 16 16 8">` (odd number of coordinates).
   - **Zero `href="#"` navigation links** found on primary navigation menus (`header-group.json`, `footer-group.json`); empty-wishlist fallback `href="#"` only occurs dynamically when PDP adds an item without `data-product-url` (`wholesale-pdp.liquid:81`).

---

## 9. Desktop Responsiveness Audit (`1920×1080`, `1440×900`, `1366×768`)

Tested in Chrome Headless CDP (`BypassSandbox: true`) against extracted active CSS (`230,020` bytes from `base.css`, `impression4u-core.css`, `header-row.liquid`, `search.liquid`, `mobile-bottom-nav.liquid`, `wishlist-drawer.liquid`, `cart-drawer.liquid`, `product-card-styles.liquid`, `wholesale-pdp.liquid`, `three-worlds-of-beauty.liquid`, `homepage-hero-banner.liquid`, `homepage-category-grid.liquid`, `main-wishlist.liquid`, `main-cart.liquid`, `main-login.liquid`):

| Viewport | `scrollWidth / innerWidth` | Horizontal Overflow | Desktop Nav Visible | Hamburger Hidden | Mobile Bottom Bar Hidden | Status |
|---|---|---|---|---|---|---|
| **`1920 × 1080`** | `1910 / 1920` | `false` | `true` | `true` | `true` | **PASS** |
| **`1440 × 900`** | `1430 / 1440` | `false` | `true` | `true` | `true` | **PASS** |
| **`1366 × 768`** | `1356 / 1366` | `false` | `true` | `true` | `true` | **PASS** |

- **Observations (Code + CDP):**
  - Grid layouts (`product-grid.liquid`, `bento-grid.liquid`, `homepage-category-grid.liquid`, `three-worlds-of-beauty.liquid`) hold aligned columns without horizontal overflow.
  - Desktop card hover turns text pale pink `#F1DBD5` on white (`impression4u-core.css:2363-2367, 2560-2564`) (**P2-1**).
  - Desktop inline search input renders properly, but lacks predictive search dropdown (**P2-4**).

---

## 10. Tablet Responsiveness Audit (`1024×768`, `820×1180`, `768×1024`)

Executed in Chrome Headless CDP:

| Viewport | `scrollWidth / innerWidth` | Horizontal Overflow | Desktop Nav Visible | Hamburger Visible | Mobile Bottom Bar | Status |
|---|---|---|---|---|---|---|
| **`1024 × 768`** | `1014 / 1024` | `false` | **`false`** | **`false`** | `false` | **FAIL (P0-2)** |
| **`820 × 1180`** | `820 / 820` | `false` | **`false`** | **`false`** | `false` | **FAIL (P0-2)** |
| **`768 × 1024`** | `768 / 768` | `false` | `false` | `true` | `true` | **PASS** |

- **Findings:**
  - `1024×768` and `820×1180` suffer complete navigation loss (`noNavAtAll: true`) due to mismatched breakpoints: desktop links hide at `max-width: 1024px` (`snippets/search.liquid:253-255`), while hamburger trigger (`snippets/header-row.liquid:135-158`) and Mobile Bottom Nav only activate at `max-width: 768px`.
  - At `768×1024`, layout transitions into mobile drawer + mobile bottom nav with zero overflow, inheriting the mobile drawer overlap defect (`#samyak-wishlist-drawer.is-open` vs `.samyak-mobile-bottom-nav` at `z-index: 9999`).

---

## 11. Mobile Responsiveness Audit (`430×932`, `390×844`, `375×812`, `360×800`)

Executed in Chrome Headless CDP:

| Viewport | `scrollWidth / innerWidth` | Horizontal Overflow | Hamburger Visible | Mobile Bottom Nav Visible | Wishlist Touch Target | Status |
|---|---|---|---|---|---|---|
| **`430 × 932`** | `430 / 430` | `false` | `true` | `true` | `30×30px` | **PASS (Layout)** / **FAIL (Drawer Overlap & Search Trigger)** |
| **`390 × 844`** | `390 / 390` | `false` | `true` | `true` | `30×30px` | **PASS (Layout)** / **FAIL (Drawer Overlap & Search Trigger)** |
| **`375 × 812`** | `375 / 375` | `false` | `true` | `true` | `30×30px` | **PASS (Layout)** / **FAIL (Drawer Overlap & Search Trigger)** |
| **`360 × 800`** | `360 / 360` | `false` | `true` | `true` | `30×30px` | **PASS (Layout)** / **FAIL (Drawer Overlap & Search Trigger)** |

- **Findings:**
  - **Layout Overflow:** `false` across all 4 mobile sizes (`360px` through `430px`).
  - **Mobile Bottom Nav Overlap (`390×844` CDP run):** Opening `#samyak-wishlist-drawer.is-open` left `.samyak-mobile-bottom-nav` at `opacity: 1`, `pointerEvents: "auto"`, `zIndex: "9999"` because `snippets/mobile-bottom-nav.liquid:133` targets `#samyak-wishlist-drawer.is-active`.
  - **Mobile Bottom Nav Search Button:** `sm.open()` undefined on `#search-modal` (`hasSmOpen: false`, `hasSmShowDialog: true`).
  - **Touch Targets:** `.samyak-wishlist-btn` and `#samyak-pdp-wishlist-btn` both measure `30×30px` (`< 44×44px`).
  - **Footer Narrow-Viewport Wrapping Risk:** `sections/footer-utilities.liquid:32` (`text-wrap: nowrap`).

---

## 12. Liquid, JavaScript & CSS Audit

- **Liquid Integrity:**
  - All section/block `{% schema %}` blocks parse cleanly as valid JSON (`0` errors).
  - Locale files (`locales/en.default.json`, `locales/en.default.schema.json`) parse cleanly as Shopify JSONC with `0` missing runtime `t` or schema `t:` keys.
  - **Failures:**
    - `sections/main-account.liquid:51` -> missing `snippets/pagination.liquid`.
    - `sections/main-404.liquid:10` -> invalid `{% section 'main-wishlist' %}` inside section.
    - `sections/main-login.liquid:40, 110` -> `recover_success` evaluated before assignment.
    - `sections/collection-people-also-bought.liquid:1`, `sections/main-wishlist.liquid:1`, `sections/product-reviews.liquid:1` -> invalid `{% doc %}` tag inside section files.
    - `sections/product-list.liquid` -> relies on hardcoded section IDs (`FQ6CgE`, `EaYijr`) and 50-item `collections['all'].products` cap.
- **JavaScript Integrity:**
  - Horizon core ES modules (`dialog.js`, `theme-drawer.js`, `cart-drawer.js`, `cart-icon.js`, `product-form.js`, `quick-add.js`, `component-cart-items.js`, `facets.js`, `predictive-search.js`, `header.js`) follow clean `Component` / `AbortController` / `@shopify/events` lifecycles.
  - **Custom JS Failures:**
    - `snippets/wholesale-pdp.liquid:1173-1177, 1236-1245, 1350-1359` (variant dispatch DOM overwrite; missing `res.ok` checks on `/cart/add.js`).
    - `sections/main-cart.liquid:1091-1236` (dead coupon JS + unchecked `/cart/change.js` error).
    - `sections/main-wishlist.liquid:434-448, 480-490` (XSS `innerHTML`, sends `product.id` to `/cart/add.js`, unchecked `res.ok`).
    - `snippets/wishlist-drawer.liquid:429-447, 537` (XSS `innerHTML`, first-variant fallback ignores availability).
    - `snippets/mobile-bottom-nav.liquid:32` (`sm.open()` call on `DialogComponent`).
    - `snippets/header-actions.liquid:18-19` (duplicate click handlers on Cart icon).
- **CSS Specificity & Conflicts:**
  - `assets/impression4u-core.css:2363-2367, 2560-2564` -> `#F1DBD5 !important` hover color contrast bug.
  - `assets/impression4u-core.css:2604-2612` -> `display: none !important` hides sorting & grid density controls.
  - `snippets/search.liquid:253-255` vs `snippets/header-row.liquid:82-84, 135-158` -> creates `769px–1024px` navigation dead zone.
  - `snippets/header-row.liquid:123` -> `!important` hides `.header__row--bottom` mega-menu row.
  - `snippets/mobile-bottom-nav.liquid:133` -> wrong selector `#samyak-wishlist-drawer.is-active`.

---

## 13. Shopify CLI & Theme Check Results

Executed `shopify theme check --output json` (Shopify CLI `4.9.4`, read-only):

- **Exit Code:** `1` (Failed)
- **Total Files Inspected:** `784` (theme root + unignored directories)
- **Total Offenses Found:** `1,804` across `311` files (`12` errors, `1,792` warnings)
  - **`_backup_pre_implementation/` Backup Directory:** `294` files with offenses (`6` errors, `1,730` warnings)
  - **Active Theme Files:** `17` files with offenses (`6` errors, `62` warnings)

### Active Theme Errors (6)
| File | Line | Check Code | Message |
|---|---:|---|---|
| `sections/collection-people-also-bought.liquid` | 1 | `UnsupportedDocTag` | The `doc` tag can only be used within a snippet or block. |
| `sections/main-wishlist.liquid` | 1 | `UnsupportedDocTag` | The `doc` tag can only be used within a snippet or block. |
| `sections/product-reviews.liquid` | 1 | `UnsupportedDocTag` | The `doc` tag can only be used within a snippet or block. |
| `sections/main-account.liquid` | 51 | `MissingTemplate` | `'snippets/pagination.liquid'` does not exist |
| `blocks/disclosures.liquid` | 2 | `UnknownFilter` | Unknown filter `'applicable_disclosures'` used. |
| `snippets/cart-disclosure-tooltip.liquid` | 28 | `UnknownFilter` | Unknown filter `'applicable_disclosures'` used. |

### Active Theme Warning Breakdown (62 across 17 files)
- `HardcodedRoutes`: 30 (`blocks/_header-menu.liquid`: 28; `snippets/search.liquid`: 2)
- `UnusedDocParam`: 10 (`snippets/wholesale-pdp.liquid`: 10)
- `UnusedAssign`: 7 (`sections/header.liquid`, `sections/main-cart.liquid`, `sections/collection-people-also-bought.liquid`, etc.)
- `ValidScopedCSSClass`: 5 (`snippets/header-row.liquid` / `snippets/divider.liquid`)
- `RemoteAsset`: 5 (`layout/theme.liquid`)
- `AssetPreload`: 2 (`layout/theme.liquid`)
- `OrphanedSnippet`: 1 (`snippets/cart-bubble.liquid`)
- `BlockIdUsage`: 1 (`blocks/image.liquid:44`)
- `UndefinedObject`: 1 (`sections/main-login.liquid:41` — `recover_success`)

*(Note: `shopify whoami` is not supported in Shopify CLI `4.9.4`, and no live store CLI session or preview URL was tested.)*

---

## 14. Performance & Security Findings

### Performance
- **Large Uncompressed Image Assets (`assets/`):** Nine JPG hero/category/banner assets exceed 200 KB:
  - `assets/for-every-you-1.jpg` (380.1 KB)
  - `assets/for-every-you-3.jpg` (353.6 KB)
  - `assets/samyak-hero-banner.jpg` (323.9 KB)
  - `assets/for-every-you-5.jpg` (272.7 KB)
  - `assets/for-every-you-4.jpg` (249.8 KB)
  - `assets/for-every-you-2.jpg` (236.2 KB)
  - `assets/banner-best-sellers.jpg` (226.8 KB)
  - `assets/banner-trending.jpg` (216.3 KB)
  - `assets/banner-new-arrivals.jpg` (209.0 KB)
- **Global CSS & Font Redundancy:** `assets/impression4u-core.css` (57.4 KB) + `assets/base.css` (44.8 KB) both load globally; `snippets/homepage-category-grid.liquid:217` triggers a duplicate Google Fonts `@import` already declared in `layout/theme.liquid:38`.
- **Theme Check Performance Warnings:** `AssetPreload` (2) and `RemoteAsset` (5) in `layout/theme.liquid`.
- **PDP Hydration / Sticky Coupling:** Mounting unused `<sticky-add-to-cart>` markup + `assets/sticky-add-to-cart.js` on custom wholesale PDPs adds client overhead without functioning.

### Security
- **DOM XSS via Unescaped `innerHTML` (P1-2):** `snippets/wishlist-drawer.liquid:429-447` and `sections/main-wishlist.liquid:434-448` insert `localStorage.samyak_wishlist` properties (`title`, `price`, `img`, `url`, `id`) straight into `innerHTML` without HTML escaping or `https:`/`/` URL validation.
- **Credential / Dynamic Code Eval Scan:** Static scan across all `assets/*.js` found **0** hardcoded tokens, private API keys, `eval()`, or `new Function()` usages.

---

## 15. Tests Passed / Failed / Not Executed

### A. Tests Executed & Passed (17)
*(Executed via Node static analyzers + Chromium Headless CDP)*
1. All section & block `{% schema %}` JSON validation (`0` errors).
2. Active `assets/` reference validation (`0` missing files).
3. Runtime `{{ ... | t }}` key resolution in `locales/en.default.json` (`0` missing keys).
4. Schema `t:` key resolution in `locales/en.default.schema.json` (`0` missing keys).
5. Static JS secret/credential & `eval()` scan (`0` hits).
6. Desktop `1920×1080` overflow & nav visibility (`scrollWidth: 1910/1920`, `horizOverflow: false`, `navVisible: true`).
7. Desktop `1440×900` overflow & nav visibility (`scrollWidth: 1430/1440`, `horizOverflow: false`, `navVisible: true`).
8. Desktop `1366×768` overflow & nav visibility (`scrollWidth: 1356/1366`, `horizOverflow: false`, `navVisible: true`).
9. Tablet `768×1024` overflow & hamburger nav visibility (`scrollWidth: 768/768`, `horizOverflow: false`, `hamburgerVisible: true`).
10. Mobile `430×932` overflow & hamburger/bottom nav visibility (`scrollWidth: 430/430`, `horizOverflow: false`, `hamburgerVisible: true`, `mbnVisible: true`).
11. Mobile `390×844` overflow & hamburger/bottom nav visibility (`scrollWidth: 390/390`, `horizOverflow: false`, `hamburgerVisible: true`, `mbnVisible: true`).
12. Mobile `375×812` overflow & hamburger/bottom nav visibility (`scrollWidth: 375/375`, `horizOverflow: false`, `hamburgerVisible: true`, `mbnVisible: true`).
13. Mobile `360×800` overflow & hamburger/bottom nav visibility (`scrollWidth: 360/360`, `horizOverflow: false`, `hamburgerVisible: true`, `mbnVisible: true`).
14. Tablet `1024×768` & `820×1180` horizontal overflow check (`horizOverflow: false` on both).

*(Passed via Code Inspection Only)*
15. Desktop header icons (`snippets/header-actions.liquid`) & footer social/WhatsApp links (`sections/footer-group.json`, `snippets/whatsapp-floating-button.liquid`, `snippets/mobile-bottom-nav.liquid`) wired with inline SVGs and valid routes.
16. Horizon native `product-form.js`, `cart-drawer.js`, `cart-icon.js`, `component-cart-items.js`, and `snippets/cart-summary.liquid` checkout/cart-sync event contracts (`StandardEvents`, native form submission).
17. Password template newsletter form (`templates/password.json` + `blocks/email-signup.liquid` `{% form 'customer' %}`).

### B. Tests Failed (11)
*(Failed via Executed CLI / Static / Chrome CDP Checks)*
1. **`shopify theme check`** — Exited with code `1` (`12` total errors, `1,792` warnings across `311` files; `6` active errors, `62` active warnings).
2. **Missing Liquid Snippet Check** — `sections/main-account.liquid:51` renders missing `snippets/pagination.liquid`.
3. **Tablet `1024×768` Navigation Check** — `navVisible: false`, `hamburgerVisible: false`, `noNavAtAll: true` in Chrome CDP.
4. **Tablet `820×1180` Navigation Check** — `navVisible: false`, `hamburgerVisible: false`, `noNavAtAll: true` in Chrome CDP.
5. **Mobile Bottom Nav Search Trigger Check** — `sm.open()` undefined on `<dialog-component id="search-modal">` (`hasSmOpen: false`, `hasSmShowDialog: true`) in Chrome CDP.
6. **Mobile Bottom Nav vs Wishlist Drawer Overlay Check (`390×844`)** — `mbnOpacityWhenWishlistOpen: "1"`, `mbnPointerEventsWhenWishlistOpen: "auto"`, `mbnZIndex: "9999"` in Chrome CDP.
7. **PDP Variant Selection Dispatch Check** — `.samyak-pdp-dispatch-item` wiped out after stock DOM update (`hadDispatchBefore: true`, `hasDispatchAfter: false`) in Chrome CDP.

*(Failed via Code Inspection)*
8. **Section Tag Nesting Check** — `sections/main-404.liquid:10` uses invalid `{% section 'main-wishlist' %}`.
9. **Wishlist Metadata & Variant ID Cart Contract** — `wholesale-pdp.liquid:81` omits metadata; `main-wishlist.liquid:481` sends `product.id` to `/cart/add.js`; `wishlist-drawer.liquid:537` ignores variant availability.
10. **Wishlist XSS & Fetch `res.ok` Error Handling Check** — Unescaped `innerHTML` sinks (`wishlist-drawer.liquid:447`, `main-wishlist.liquid:434`); unchecked `res.ok` on `/cart/add.js` (`wholesale-pdp.liquid:1237, 1350`) & `/cart/change.js` (`main-cart.liquid:1138`).
11. **Customer Recovery Notice & Sample Reviews Check** — `sections/main-login.liquid:40` reads `recover_success` before line `110` assignment; live templates render `"SAMPLE CONTENT"` reviews + discontinued `spr.reviews`.

### C. Tests Not Executed / Requiring a Live Shopify Store (10)
1. Live storefront rendering (`shopify theme dev` preview across real store theme & catalog data).
2. End-to-end `/cart/add.js`, `/cart/change.js`, and `/cart/update.js` transactions against live Shopify variant inventory.
3. Multi-tab Cart Drawer & Header Cart Bubble synchronization on live Shopify AJAX responses.
4. Live `/search/suggest.json` predictive search modal and `/search` server-rendered results pagination.
5. Live collection filtering (`facets.js`) against populated Samyak product options/tags/prices.
6. Live `/recommendations/products` response hydration in `sections/product-recommendations.liquid`.
7. Live Shopify Customer Account login, registration, password reset email dispatch, and KwikPass (`kp_login`) auth flow.
8. Live Judge.me (`judge-me-reviews/judgeme_core`) widget initialization & verified buyer review loading.
9. Live contact form submission (`templates/page.contact.json`) and password page email signup submission (`templates/password.json`).
10. Real Shopify Image CDN (`image_url`) WebP/AVIF delivery, network waterfall, and Core Web Vitals (LCP, CLS, INP) measurements.

---

## 16. Exact File Paths and Line Numbers for Identified Issues

| Severity | File Path | Line(s) | Summary |
|---|---|---|---|
| **P0-1** | `.shopifyignore`, `.theme-check.yml` | Full (0 B) | Empty ignore/config exposes `_backup_pre_implementation/`, `AUDIT_REPORT/`, `scratch/` |
| **P0-2** | `snippets/search.liquid`, `snippets/header-row.liquid` | `247-256`; `82-84, 135-158` | Tablet `769px–1024px` has neither desktop nav links nor hamburger menu |
| **P0-3** | `snippets/wholesale-pdp.liquid`, `sections/main-wishlist.liquid`, `snippets/wishlist-drawer.liquid` | `81-84`; `480-490`; `537, 540-546` | Missing PDP wishlist metadata; sends `product.id` to `/cart/add.js`; ignores sold-out `variants[0]` |
| **P0-4** | `sections/main-account.liquid` | `50-52` | Renders non-existent `snippets/pagination.liquid` |
| **P0-5** | `sections/main-404.liquid` | `9-11` | Invalid `{% section 'main-wishlist' %}` inside section |
| **P1-1** | `snippets/mobile-bottom-nav.liquid`, `assets/dialog.js` | `32`; `48, 105` | Calls `sm.open()` instead of `sm.showDialog()` |
| **P1-2** | `snippets/wishlist-drawer.liquid`, `sections/main-wishlist.liquid` | `429-447`; `434-448` | Unescaped `innerHTML` from `localStorage` (`DOM XSS`) |
| **P1-3** | `sections/main-login.liquid` | `40-44`, `109-110` | `recover_success` evaluated before assignment inside recover form |
| **P1-4** | `snippets/wholesale-pdp.liquid`, `sections/main-cart.liquid` | `1236-1245, 1350-1359`; `1138` | Missing `res.ok` check on `/cart/add.js` and `/cart/change.js` |
| **P1-5** | `snippets/wholesale-pdp.liquid` | `1173-1177` | `stockStatus.innerHTML` destroys `.samyak-pdp-dispatch-item` |
| **P1-6** | `snippets/mobile-bottom-nav.liquid`, `snippets/wishlist-drawer.liquid` | `133`; `471` | `.is-active` CSS selector mismatches JS `.is-open` class |
| **P1-7** | `sections/product-reviews.liquid`, `snippets/homepage-reviews.liquid` | `23-25`; `9-196` | Discontinued `metafields.spr.reviews` & hardcoded `[Sample Testimonial]` content |
| **P1-8** | `snippets/header-actions.liquid`, `blocks/_header-menu.liquid`, `snippets/search.liquid` | `65`; Theme Check (`28` + `2`) | Undefined `settings.social_instagram_link`; hardcoded collection/route URLs |
| **P1-9** | `sections/collection-people-also-bought.liquid`, `sections/main-wishlist.liquid`, `sections/product-reviews.liquid`, `blocks/disclosures.liquid`, `snippets/cart-disclosure-tooltip.liquid` | `1`; `1`; `1`; `2`; `28` | `UnsupportedDocTag` x3 & `UnknownFilter` (`applicable_disclosures`) x2 |
| **P1-10** | `sections/product-information.liquid`, `templates/product.json`, `snippets/wholesale-pdp.liquid` | `14-159` | Horizon `<sticky-add-to-cart>` expects missing `<product-form-component>` |
| **P2-1** | `assets/impression4u-core.css` | `2363-2367, 2560-2564` | Hover color `#F1DBD5 !important` on white/cream backgrounds |
| **P2-2** | `sections/main-cart.liquid` | `223-226, 1091-1236` | Dead `SAMYAK10` coupon JS targeting missing DOM IDs |
| **P2-3** | `sections/collection-people-also-bought.liquid`, `snippets/product-grid.liquid` | `Full`; `110-253` | Lacks card Wishlist/Quick Shop actions; masks empty filtered states |
| **P2-4** | `snippets/search.liquid`, `snippets/header-row.liquid` | `Full`; `123` | Desktop search lacks predictive dropdown; desktop mega-menu row hidden |
| **P2-5** | `snippets/product-card-styles.liquid`, `snippets/wholesale-pdp.liquid` | Wishlist button CSS | `30×30px` touch target (`< 44×44px`) |
| **P2-6** | `sections/product-list.liquid`, `templates/index.json` | Section ID logic | Hardcoded `FQ6CgE`/`EaYijr` IDs & 50-product `collections['all']` cap |
| **P2-7** | `assets/impression4u-core.css` | `2604-2612` | Forces sorting/grid density hidden via `!important` |
| **P2-8** | `snippets/header-actions.liquid`, `snippets/cart-drawer.liquid` | `18-19`; `750-755` | Dual cart click handlers; hidden delete SVG replaced by CSS content |
| **P2-9** | `assets/*.jpg`, `snippets/cart-bubble.liquid`, `snippets/homepage-category-grid.liquid`, `layout/theme.liquid` | Assets; `Full`; `217`; `Theme Check` | 209–380 KB images, orphaned snippet, duplicate font `@import`, preload/remote asset warnings |
| **P3-1** | `snippets/wholesale-pdp.liquid` | `293` | Malformed SVG `<polygon>` points attribute |
| **P3-2** | `sections/footer-utilities.liquid` | `32` | `.utilities { text-wrap: nowrap; }` |
| **P3-3** | `sections/footer-group.json` | Full | No newsletter signup block configured in footer |
| **P3-4** | `snippets/wholesale-pdp.liquid`, `snippets/header-row.liquid`, `snippets/divider.liquid`, `blocks/image.liquid`, `sections/header.liquid`, `sections/main-cart.liquid`, `sections/collection-people-also-bought.liquid` | Various (`34` warnings) | Theme Check hygiene warnings (`UnusedDocParam`, `UnusedAssign`, `ValidScopedCSSClass`, `BlockIdUsage`) |
| **P3-5** | `snippets/homepage-reviews.liquid`, `snippets/homepage-customer-segments.liquid`, `sections/header-group.json` | Various | Unicode `★`/`✓` glyphs and disabled announcement `🚚` emoji |

---

## 17. Recommended Fixes in Priority Order (For Approval — Not Applied)

1. **Populate `.shopifyignore` & `.theme-check.yml`** to exclude `_backup_pre_implementation/`, `AUDIT_REPORT/`, `COMPLETE_SITE_AUDIT/`, `REDESIGN_REPORT/`, `SITE_AUDIT/`, `scratch/`, and non-theme `.md` files so Shopify uploads and Theme Check evaluate only production theme code.
2. **Fix Tablet (`769px–1024px`) Navigation Gap:** Align `@media` breakpoints in `snippets/header-row.liquid` (`135-158`) and `snippets/search.liquid` (`247-256`) so `.samyak-hdr-drawer-trigger` is visible up to `1024px` (where `.samyak-hdr-nav-links` hides).
3. **Fix Critical Liquid Errors:**
   - Create `snippets/pagination.liquid` (or replace with clean Horizon/Shopify `paginate` links in `sections/main-account.liquid:51`).
   - Remove `{% section 'main-wishlist' %}` from `sections/main-404.liquid:10` and render a clean 404 or redirect notice if `/pages/wishlist` is unconfigured.
   - Replace `{% doc %}` with `{% comment %}` in `sections/collection-people-also-bought.liquid`, `sections/main-wishlist.liquid`, and `sections/product-reviews.liquid`.
4. **Fix Wishlist Data, Cart Variant Contract & XSS:**
   - Add `data-product-handle`, `data-product-title`, `data-product-price`, `data-product-image`, and `data-product-url` (plus `data-variant-id`) to `#samyak-pdp-wishlist-btn` in `snippets/wholesale-pdp.liquid:81-84`.
   - Resolve in-stock `variant.id` via `/products/<handle>.js` (like `wishlist-drawer.liquid` does, choosing `v => v.available` first) inside `sections/main-wishlist.liquid:480-490`, checking `res.ok`.
   - Escape all strings read from `localStorage` and enforce relative `/...` URL paths before DOM insertion (or use `textContent` / `document.createElement`) in `wishlist-drawer.liquid` and `main-wishlist.liquid`.
5. **Fix Interactive Cart, PDP & Auth Bugs:**
   - Update `snippets/mobile-bottom-nav.liquid:32` from `sm.open()` to `sm.showDialog()` and `:133` from `.is-active` to `.is-open`.
   - Check `if (!res.ok)` and display API `description`/`message` errors in `snippets/wholesale-pdp.liquid` (`/cart/add.js`) and `sections/main-cart.liquid` (`/cart/change.js`).
   - Update only `.samyak-pdp-stock-badge` text inside `wholesale-pdp.liquid:1173-1177` so `.samyak-pdp-dispatch-item` stays intact; either integrate `<sticky-add-to-cart>` with custom PDP or disable sticky ATC when `enable_custom_wholesale_pdp` is true.
   - Move `sections/main-login.liquid:40-44` password-recovery banner inside `{% form 'recover_customer_password' %}` after `recover_success` is assigned.
6. **Replace Placeholder Sample Reviews & Clean Dead Code:**
   - Remove hardcoded `[Sample Testimonial]` / `SAMPLE CONTENT` blocks and discontinued `spr.reviews` container in `sections/product-reviews.liquid` / `snippets/homepage-reviews.liquid`, routing live reviews to Judge.me (`judge-me-reviews/judgeme_core`).
   - Remove orphaned `SAMYAK10` JS from `sections/main-cart.liquid`.
7. **Fix Contrast, Touch Targets, Settings & Performance:**
   - Remove `#F1DBD5 !important` hover text override and `!important` sorting hide rules in `assets/impression4u-core.css`.
   - Add `social_instagram_link` to `config/settings_schema.json` (or point header to configured link setting), use Shopify `routes` helpers in `_header-menu.liquid`/`search.liquid`, optimize 209–380 KB JPG banners, remove duplicate `@import` in `homepage-category-grid.liquid:217`, expand wishlist button hit area to `>= 44×44px`, and fix SVG coordinates at `wholesale-pdp.liquid:293`.

---

## Final Deployment Verdict

**Verdict:** **NOT READY TO PUBLISH**

- **Total issues identified:** 29 (5 Critical, 10 High, 9 Medium, 5 Low)
- **Number of critical issues (P0):** 5
- **Number of high-priority issues (P1):** 10
- **Number of passed tests:** 17 (14 executed locally; 3 verified by code inspection only)
- **Number of failed tests:** 11 (7 failed executed CLI/static/Chrome CDP checks; 4 failed code inspection checks)
- **Number of unexecuted tests:** 10 (require live Shopify storefront authentication, catalog/inventory APIs, customer accounts, app embeds, and CDN preview)
