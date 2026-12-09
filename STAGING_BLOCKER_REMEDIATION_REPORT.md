# SAMYAK HAIR ACCESSORIES — LIVE STAGING BLOCKER REMEDIATION REPORT

**Project:** Samyak Hair Accessories  
**Workspace:** `D:\samyak_hair`  
**Theme:** Horizon 4.3.0  
**Staging Theme Verified:** `#190656381041` (unpublished staging preview via `shopify theme dev --theme 190656381041`)  
**Published Theme Status:** Untouched (`134668746865` not modified or pushed)  
**Final Verdict:** **2. PARTIALLY RESOLVED** *(All 4 theme-level fixes implemented and verified on staging; manual Shopify Admin actions remain required for `/pages/wishlist` HTTP 200 creation and source `main-menu` cleanup.)*

---

## 1. Executive Summary

Only the four authorized staging blockers were addressed with minimal, non-visual code changes:

| ID | Blocker | Theme Code Status | Live Staging Result | Remaining Store/Admin Dependency |
| --- | --- | --- | --- | --- |
| **P0 — Fix 1** | `homepage-reviews.liquid` `comparison of String with 0 failed` | **Fixed** | **0 Liquid errors** across `/`, collections, PDP, `/pages/wishlist`, `/cart` | None |
| **P0 — Fix 2** | `MissingRefError: Required ref "headerMenu" not found in component header-component` | **Fixed** | **0 `MissingRefError`** across all tested routes & viewports | None |
| **P0 — Fix 3** | Wishlist Page `404` on `/pages/wishlist` & `/wishlist` | **Theme fallback fixed & `page.wishlist` ready** | Fallback renders wishlist UI & updates document title on `/pages/wishlist` & `/wishlist`; normal 404s remain unchanged | **Required:** Create Admin Page (`wishlist` handle, `page.wishlist` template) so Shopify returns HTTP `200` |
| **P1 — Fix 4** | Broken `/collections/scrunchie/scrunchie` URL | **Fixed in theme menu rendering** | **0** `/collections/scrunchie/scrunchie` links in desktop nav & mobile drawer; `/collections/scrunchie` returns **HTTP 200** (`18` product links) | **Recommended:** Update `SCRUNCHIE` link in Shopify Admin `main-menu` to `/collections/scrunchie` |

---

## 2. Blocker-by-Blocker Root Cause, Changes, and Evidence

### P0 — Fix 1: Homepage Reviews Liquid Type Comparison (`snippets/homepage-reviews.liquid`)
- **Root Cause:** `shop.metafields.judgeme.all_reviews_count` evaluated as a `String` at Shopify Liquid runtime, causing `{% if jdgm_count > 0 and jdgm_rating != blank %}` on line 18 of [snippets/homepage-reviews.liquid](file:///d:/samyak_hair/snippets/homepage-reviews.liquid) to emit `Liquid error (snippets/homepage-reviews line 18): comparison of String with 0 failed`.
- **Change Made ([snippets/homepage-reviews.liquid](file:///d:/samyak_hair/snippets/homepage-reviews.liquid#L7-L12)):**
  - Read `.value | default: shop.metafields.judgeme.all_reviews_count | default: 0` and coerced to a numeric integer using `| plus: 0` before `jdgm_count > 0`.
  - Preserved all existing Judge.me markup, fallback empty state, and approved reviews UI without inventing sample reviews.
- **Verification:**
  - Live staging homepage `#reviews-section` rendered `"Verified feedback from boutique owners and hair accessory retailers across India"` with `liquidErrors: []`.

### P0 — Fix 2: `HeaderComponent` `MissingRefError` (`assets/header.js`)
- **Root Cause:** [snippets/header-row.liquid](file:///d:/samyak_hair/snippets/header-row.liquid#L20-L26) sets `show_row = false` for `row == 'bottom'` and renders the 3-zone top header (`first`, `logo`, `search`, `actions`) without embedding `_header-menu` (`<header-menu ref="headerMenu">`). Meanwhile, `HeaderComponent` in [assets/header.js](file:///d:/samyak_hair/assets/header.js#L27-L28) still declared `'headerMenu'` in `requiredRefs`, causing `Component.#updateRefs` ([assets/component.js](file:///d:/samyak_hair/assets/component.js)) to throw `MissingRefError: Required ref "headerMenu" not found in component header-component` on load. Neither `assets/header.js` nor `assets/utilities.js` reads `this.refs.headerMenu`.
- **Change Made ([assets/header.js](file:///d:/samyak_hair/assets/header.js#L10-L29)):**
  - Removed `'headerMenu'` from `requiredRefs` (`requiredRefs = ['headerDrawerContainer', 'headerRowTop'];`) and marked `@property {HTMLElement} [headerMenu]` optional in `HeaderComponentRefs` JSDoc.
- **Verification:**
  - Headless Chromium CDP across `/` (at `1440×900`, `1024×768`, `820×1180`, `390×844`, `360×800`), `/collections/scrunchie`, `/collections/all`, PDP, `/pages/wishlist`, `/wishlist`, `/pages/nonexistent-check-404`, and `/cart`: **0 `MissingRefError`**, **`headerPresent: true`**, computed `--header-height: 60px`.

### P0 — Fix 3: Wishlist Page 404 (`/pages/wishlist` & `/wishlist`)
- **Root Cause:**
  1. **Shopify Admin gap:** `sitemap_pages_1.xml` contains no `wishlist` page (`adminPages: []`), so Shopify's server returns HTTP **404** for `/pages/wishlist` and `/wishlist` and renders `templates/404.json` -> [sections/main-404.liquid](file:///d:/samyak_hair/sections/main-404.liquid).
  2. **Broken Liquid-only fallback:** On Shopify 404 responses, Shopify rewrites `request.path` and `canonical_url` to `/404`. Consequently, `{% if request.path contains 'wishlist' %}` inside `sections/main-404.liquid` evaluated to `false` on both `/pages/wishlist` and `/wishlist`, showing `"Page not found"` instead of [snippets/wishlist-page-content.liquid](file:///d:/samyak_hair/snippets/wishlist-page-content.liquid).
- **Changes Made:**
  - Preserved all canonical `/pages/wishlist` links (`snippets/header-actions.liquid`, `snippets/mobile-bottom-nav.liquid`, `sections/main-account.liquid`) and kept `templates/page.wishlist.json` + [sections/main-wishlist.liquid](file:///d:/samyak_hair/sections/main-wishlist.liquid) intact for the live Admin page.
  - Updated [sections/main-404.liquid](file:///d:/samyak_hair/sections/main-404.liquid#L9-L57) to wrap standard 404 markup in `#samyak-404-default` and add `#samyak-404-wishlist-fallback` (`hidden` by default) with a synchronous `window.location.pathname` check matching `/^\/(?:pages\/)?wishlist\/?$/i` that hides `#samyak-404-default`, reveals `#samyak-404-wishlist-fallback`, updates `document.title` to `My Wishlist – Samyak Wholesale`, and dispatches `wishlist:updated`.
  - Updated [snippets/wishlist-page-content.liquid](file:///d:/samyak_hair/snippets/wishlist-page-content.liquid#L433-L439) so `renderWishlist()` exits immediately when wrapped inside `[hidden]`, ensuring normal 404 URLs execute zero wishlist product fetches or DOM changes.
- **Verification:**
  - `/pages/wishlist`: Document status remains **HTTP 404** (expected until Admin Page creation); `#samyak-404-default` hidden, `#samyak-404-wishlist-fallback` visible, `document.title` updated to `"My Wishlist – Samyak Wholesale"`, saved wishlist product card rendered (`renderedCards: 1`).
  - `/wishlist`: Document status remains **HTTP 404**; `#samyak-404-wishlist-fallback` visible with empty state shown (`emptyStateVisible: true`).
  - `/pages/nonexistent-check-404`: Standard 404 remained visible (`defaultVisible: true`, `fallbackHidden: true`, `"Page not found"` present).
- **Required Manual Shopify Admin Action (Cannot Be Fixed by Theme Code Alone):**
  1. Open **Shopify Admin → Online Store → Pages → Add page**.
  2. Set **Title** to `My Wishlist` (or `Wishlist`).
  3. Under **Search engine listing → URL handle**, ensure the handle is **`wishlist`** (yielding `/pages/wishlist`).
  4. Set **Visibility** to **Visible**.
  5. Under **Theme template**, select **`wishlist`** (`templates/page.wishlist.json`).
  6. Save and verify `GET /pages/wishlist` returns **HTTP 200**.

### P1 — Fix 4: Broken `/collections/scrunchie/scrunchie` URL (`snippets/search.liquid`, `snippets/header-drawer.liquid`)
- **Root Cause:** Live homepage inspection showed two identical `<a href="/collections/scrunchie/scrunchie">` links: one in desktop header nav (`samyak-nav-dropdown-item`, rendered from `linklists['main-menu']` in [snippets/search.liquid](file:///d:/samyak_hair/snippets/search.liquid#L68-L80)) and one in mobile drawer (`#HeaderDrawer-shop-by-category-scrunchie`, rendered from `linklists['main-menu']` in [snippets/header-drawer.liquid](file:///d:/samyak_hair/snippets/header-drawer.liquid)). The valid Shopify collection handle is `/collections/scrunchie` (confirmed HTTP 200, 18 product links).
- **Changes Made:**
  - Normalized `link.url` and `child_link.url` in [snippets/search.liquid](file:///d:/samyak_hair/snippets/search.liquid#L68-L82) using `| replace: '/collections/scrunchie/scrunchie', '/collections/scrunchie'`.
  - Normalized all 10 `link.url`, `childlink.url`, and `grandchildlink.url` anchors across desktop/tablet/mobile accordion & flat loops in [snippets/header-drawer.liquid](file:///d:/samyak_hair/snippets/header-drawer.liquid) using `| replace: '/collections/scrunchie/scrunchie', '/collections/scrunchie'`.
- **Verification:**
  - Homepage `a[href*="scrunchie/scrunchie"]` count: **0** (reduced from 2).
  - Desktop nav & mobile drawer `#HeaderDrawer-shop-by-category-scrunchie` `href` resolved to **`/collections/scrunchie`** across all 5 tested viewports.
  - `/collections/scrunchie` returned `"SCRUNCHIE – Samyak Wholesale"` with `productLinkCount: 18` and `liquidErrors: []`.
- **Recommended Manual Shopify Admin Cleanup:**
  - Open **Shopify Admin → Content → Menus → Main menu (`main-menu`) → SHOP BY CATEGORY → SCRUNCHIE** and change the destination link directly to **Collections → Scrunchie** (`/collections/scrunchie`).

---

## 3. Verification & Regression Matrix

### 3.1 Shopify Theme Check (Post-Edit Local Validation)
- Command: `shopify theme check --output json`
- Overall theme count: `32` checked files, **`46` pre-existing errors**, **`30` pre-existing warnings** (zero new offenses introduced).
- Modified files check:
  - `snippets/homepage-reviews.liquid`: **0 offenses**
  - `assets/header.js`: **0 offenses**
  - `sections/main-404.liquid`: **0 offenses**
  - `snippets/wishlist-page-content.liquid`: **0 offenses**
  - `snippets/search.liquid`: **0 offenses**
  - `snippets/header-drawer.liquid`: **0 offenses**

### 3.2 Live Staging Functional & Viewport Checks (Theme `#190656381041` via Headless Chrome CDP)
| Area Verified | Observed Result |
| --- | --- |
| Liquid runtime errors (`/`, `/collections/scrunchie`, `/collections/all`, PDP, `/pages/wishlist`, `/cart`) | **0 Liquid errors** (`liquidErrors: []`) |
| `HeaderComponent` init (`MissingRefError`, `consoleErrors`) | **0 `MissingRefError`**, **0 `console.error`** |
| Predictive Search (`#samyak-hdr-search-input` + `/search/suggest.json`) | `suggest.json` HTTP **200** (`10` products); UI query `"scrunchie"` populated `6` suggestions (`hiddenAttr: false`, formatted price `₹500.00`) |
| Wishlist add / badge / drawer / fallback page | Added item to `localStorage`, opened `#samyak-wishlist-drawer` (`1` item), rendered `.samyak-wcard` on `/pages/wishlist`, cleared test state cleanly |
| Collection Filtering (`/collections/all`) | Facets form present (`hasFacets: true`), `75` product links rendered, **0 Liquid errors** |
| Cart AJAX (`/cart/add.js`, `/cart/change.js`, `/cart.js`) | Variant `71298024472689` added (`200`, count `1`) -> updated (`2`) -> removed (`0`) |
| Viewport horizontal overflow (`scrollWidth > clientWidth`) | `false` across `1440×900`, `1024×768`, `820×1180`, `390×844`, `360×800` |
| Mobile/Tablet Drawer Scrunchie link | `#HeaderDrawer-shop-by-category-scrunchie` `href="/collections/scrunchie"` on all 5 viewports |

### 3.3 Observed Environment / Third-Party Notes During Staging Run
- On rapid repeated loads during the viewport sweep (`vp_820x1180`, `vp_360x800`), the local `shopify theme dev` proxy returned transient `502` responses for `/cart.js`, `/?section_id=predictive-search-empty`, and `/?section_id=sections--28483448275057__header_section` (plus two deferred asset/image fetches on `390×844`), triggering downstream empty-response errors in untouched Horizon JS (`predictive-search.js:421` and `section-renderer.js:251`). Neither occurred on initial desktop page loads or interactive test runs.
- External GoKwik (`https://gkx.gokwik.co/...`) XHR calls returned `403` from the `127.0.0.1` local dev origin (expected domain allowlist behavior).

---

## 4. Modified Files in This Task

1. [snippets/homepage-reviews.liquid](file:///d:/samyak_hair/snippets/homepage-reviews.liquid)
2. [assets/header.js](file:///d:/samyak_hair/assets/header.js)
3. [sections/main-404.liquid](file:///d:/samyak_hair/sections/main-404.liquid)
4. [snippets/wishlist-page-content.liquid](file:///d:/samyak_hair/snippets/wishlist-page-content.liquid)
5. [snippets/search.liquid](file:///d:/samyak_hair/snippets/search.liquid)
6. [snippets/header-drawer.liquid](file:///d:/samyak_hair/snippets/header-drawer.liquid)
7. [STAGING_BLOCKER_REMEDIATION_REPORT.md](file:///d:/samyak_hair/STAGING_BLOCKER_REMEDIATION_REPORT.md) *(this report)*
