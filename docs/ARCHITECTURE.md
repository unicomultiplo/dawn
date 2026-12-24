# Architecture & design decisions

Why this theme is built the way it is. Read this before changing anything
structural — most of what looks odd here is deliberate, and the parts that
aren't are listed in [Known drift](#known-drift--cleanup-backlog).

**Keep this file current.** See the maintenance protocol in
[`AGENTS.md`](../AGENTS.md#keeping-the-docs-alive).

---

## 1. What this is

A fork of [Shopify Dawn](https://github.com/Shopify/dawn) **15.5.0**
(`config/settings_schema.json` → `theme_version`) powering
[unicoemultiplo.com](https://unicoemultiplo.com) (store `a1cd90-81.myshopify.com`)
— an Italian design / homeware retailer, ~2 600 products.

Three parties write to this repo:

| Author | How it arrives | Touches |
| --- | --- | --- |
| Developers / agents | PRs on `main` | everything |
| Shopify theme editor | commits titled `Update from Shopify for theme Main`, via the Shopify GitHub integration | `config/`, `templates/`, `sections/*-group.json` |
| Storefront apps (Shogun, GemPages, PageFly, Rewind) | written into the theme by the app, then synced down | `snippets/`, `layout/`, some `templates/` |

That third row is the single most important thing to internalise: **files can
appear in this repo that no one on the team wrote**, and some are marked
"auto-generated, may be rewritten at any time". Editing those is pointless.

### Divergence from upstream, in numbers

`git diff v15.5.0 HEAD --stat` → 226 files, +53 426 / −999. Broken down:

- **~150 `templates/*.json`** (~48 000 lines) — theme-editor merchandising output, not code.
- **46 genuinely modified** code files in `assets/ sections/ snippets/ layout/ blocks/`.
- **34 code files that differ from upstream by formatting alone** — see [D11](#d11-dont-reformat-vendored-dawn-files).

---

## 2. Decision log

### D1 — Track Dawn as a remote; sync by squash at release boundaries

`upstream` = `https://github.com/Shopify/dawn.git`. Syncs land as a single
squashed commit (`ec8b4825` for 15.5.0).

**Consequence:** upstream tags are *not* ancestors of `HEAD`
(`git merge-base --is-ancestor v15.5.0 HEAD` is false), so `git merge upstream/main`
will not work cleanly. Every future sync is a manual re-application: diff the new
Dawn release against the old one, then replay onto this tree, resolving against
the 46 modified files.

Dawn's `README.md` is deliberately left unmodified to avoid a guaranteed conflict
on every sync. Repo-local tooling (`package.json`, `shopify.theme.toml`,
`.shopifyignore`, `AGENTS.md`, `CLAUDE.md`, `docs/`, `scripts/`) lives at paths
Dawn does not use, for the same reason.

### D2 — Shogun leftovers (no longer used)

**Superseded 2026-12-01:** the store owner confirmed Shogun is **not used**. The
code below is still wired in and still runs, so it is dead weight rather than a
feature. Same for the GemPages layouts (`layout/theme.gem*.liquid`) and PageFly
metafield reads. Removing them is a cleanup task (see §3), not something to do in
passing. The description is kept because the snippet still executes on every page.

`snippets/shogun-content-handler.liquid` is `{% include %}`d as **line 1** of
`layout/theme.liquid` and `layout/password.liquid`, before `<!doctype html>`.

It resolves the current `article | page | product | collection` into a `content`
variable and then re-`{% capture %}`s Shopify's reserved output variables:

1. appends `{% render 'shogun-products', content: content %}` to `content_for_header` — on **every page**;
2. appends per-`template.suffix` head HTML from `content.metafields.shogun.json_template_snippets`;
3. if `content.metafields.shogun.json_template_html_wrapper` exists, **replaces `content_for_layout` entirely**;
4. if `content.metafields.shogun.json_template_optimizer` exists, wraps head and body in `<template id="shogun-variant-head|body">` so Shogun's JS decides what renders.

**Accepted costs**, in exchange for merchant-editable landing pages:

- Rewriting `content_for_header` is unsupported by Shopify. `.theme-check.yml`
  suppresses `ContentForHeaderModification` for this one file, with a comment.
- The file is auto-generated. **Do not edit it** — Shogun will overwrite it.
- Which pages are Shogun-driven is **metafield-driven per resource** and therefore
  not knowable from this repo.
- `snippets/shogun-products.liquid` inlines up to 20 full `product | json` objects
  plus a paginated dump of every product in listed collections into `<head>`. On
  collection-heavy pages this is a real LCP/TTFB cost.

**Debugging rule:** if a page renders empty, doubled, or ignores your
`sections/*.liquid` edit, look for `<template id="shogun-variant-body">` in the
DOM. Step 4 fired and the theme's own markup is inert. Test design changes on a
resource without `shogun.*` metafields.

### D3 — SEO heading hierarchy: chrome uses `<span>`, not `<h2>`/`<h3>`

Across 12 files — `announcement-bar`, `header`, `header-drawer`, `footer`,
`cart-drawer`, `main-cart-footer`, `facets`, `main-collection-product-grid`,
`main-search`, `predictive-search`, `card-collection` — every non-content heading
("Country", "Language", "Sort by", "Filter by", "Your cart", "Estimated total",
collection card titles) was demoted to `<span>` **keeping the original class
names**, so styling is untouched.

Companion changes with the same motive: the duplicate `<h2 class="h1">` product
title link removed from `sections/main-product.liquid`; `snippets/pagination.liquid`
strips `?page=1` from the page-1 link; `templates/robots.txt.liquid` blocks facet
params.

**Accepted trade-off:** several of these were the accessible name for a landmark
or form. `<span id=…>` still satisfies `aria-labelledby`, but the facets drawer
and cart drawer lose heading semantics for screen-reader heading navigation.
This was chosen knowingly — SEO over that specific a11y affordance.

**If you add chrome UI, follow this convention** — use `<span>` with the heading
class, not a real heading tag.

### D4 — Percentage discount badges instead of the word "Sale"

`snippets/price.liquid` and `snippets/card-product.liquid` compute
`-{{ discount_percentage }}%` from `compare_at_price` rather than rendering
Dawn's `products.product.on_sale` string.

Incomplete: `card-product.liquid` still has other branches emitting the plain
`on_sale` label, so badges are inconsistent by card style. See [drift](#known-drift--cleanup-backlog).

### D5 — Product content comes from metafields, surfaced via `type: "liquid"` settings

Rather than adding a block type per field, two schemas gained a
`type: "liquid"` setting so merchants can write Liquid from the theme editor:

- `sections/main-product.liquid` → `custom-liquid` on `collapsible_tab` blocks
- `sections/collapsible-content.liquid` → `liquid_content` on `collapsible_row` blocks

This is load-bearing: many `custom_liquid` blocks and `custom-liquid` sections across
templates hold storefront logic. The product page's description and "Caratteristiche"
specs are the exception: they moved out of the template JSON into
`sections/product-details.liquid` and `snippets/product-specs.liquid` (same metafields:
`shopify.*`, `custom.lunghezza`, `altezza_2`, `profondita`, `diametro_2`, `capacit_`).

`custom.short_description` holds HTML on some products and plain text on others. Apply
`newline_to_br` only to the plain ones: on HTML it turns every source line break into a
blank line (`turbo-moka-caffettiera-1-tazza` is the test case).

There are two product templates, `product.json` and `product.bone-china.json`. A change to
product-page blocks or sections must go in both; check the second with `?view=bone-china`.

**Upside:** merchants change product presentation without a deploy.
**Downside:** a lot of the storefront's logic lives in `templates/*.json` strings
that no linter, formatter, or grep-for-Liquid will ever check.

Two custom product blocks back this up:

- **`variant_sku`** — `<p id="product-sku">` inside `<div id="sku-{{ section.id }}">`
- **`qty_disclaimer`** — when the variant is out of stock and
  `product.metafields.custom.banner-spedizione-in-gg` is set, prints
  `Spedito dopo il DD/MM/YYYY`

Dawn only re-renders a fixed set of section IDs on variant change, so
`assets/product-info.js` was extended with `updateDynamic(id, html)`, called for
`sku-${section}` and `qty-disclaimer-${section}`. **A third dynamic block needs
another explicit call here** — this is not generic.

### D6 — Collection pages: shared templates for Guida, Regalo and Vetrina, hand-built ones for the rest

`templates/collection.guida.json` and `collection.regalo.json` are shared by every Guida and Regalo page: never cloned. The page's content
(chips, row above the grid, bands, FAQ, closing banner, campaign band) is a `pagina_collezione` metaobject entry pointed to by the
collection's `custom.pagina` metafield ([D29](#d29--guida-regalo-and-vetrina-pages-are-forms-in-the-admin)). A new page is a new entry plus the template
dropdown on the collection, never a new template. A template edit applies to every page that uses it.
`collection.vetrina.json` is `guida` without the product grid, for the brand hubs (`seletti-brand`, `plp-brand-bitossi`, `brandani-brand`,
`knindustrie-brand`): a hub is a directory of the brand's lines, not a product list (owner's call, 2026-12-19). Keep it otherwise identical to `guida`.

Catalogo pages (brand lines `SELETTI`, `brandani`, `knindustrie`, `bitossi-home-sc`, `brabantia`, `kintsugi-seletti`) and `cucina-e-tavola-promo`
use `guida` too, each line sharing one entry (`catalogo-<suffix lowercased>`); switched 2026-12-20. Two hand-built `templates/collection.<suffix>.json`
files remain, as merchandising data: `turbo-moka` and `gift-card`. Collection templates: 6 (`collection.json`, `guida`, `regalo`, `vetrina`,
`turbo-moka`, `gift-card`). The 41 old ones were deleted once no collection used them; to restore one, check it out from git history.

Every one starts with `main-collection-banner`;
`collection-description` ([D27](#d27--the-collection-kit)) is the last content band; on gift and campaign pages only the FAQ, the closing banner and the help band
follow it. `turbo-moka` keeps the description off (no lead, no section); on the shared templates the entry's `nascondi_descrizione` does it.
Plus 15 `page.*`, 8 `article.*`, 5 `blog.*`, 3 `product.*` suffixed templates.

**Why it matters to you:** editing `sections/main-collection-product-grid.liquid` changes all of them.

### D7 — Flat visual language

From `config/settings_data.json`:

| Token | Value |
| --- | --- |
| Page width | **1400 px** (Dawn default 1200) |
| Section spacing | 16 |
| Grid gaps | 20 / 20 |
| Corner radius | 6 px — buttons, option choices (`--radius-thumb`), inputs |
| Borders | 1 px, full opacity, on buttons / inputs; option choices 10 % |
| **Shadows** | **all opacities 0 — the theme is entirely flat** |
| Cards | `card` style, 0 border, 2 px radius (product/collection), no padding, left-aligned |
| Badges | top-right, `badge_corner_radius: 40` (pill) |
| Media | 1 px border @ 5 % opacity, 0 radius |
| Animations | reveal-on-scroll on, hover effect `default` |

**Typography:** `type_header_font` and `type_body_font` are **both `roboto_n4`**,
both at scale 100. Headings and body are the same font at the same weight, and
there are **no webfont files in `assets/`**. Any display typography you see on the
site comes from Shogun pages or per-section `custom_css`. Introducing real type
hierarchy is a settings change, not a code change.

**Colour:** 19 schemes (Dawn ships 5). The brand palette:

| Role | Colour |
| --- | --- |
| Primary accent / buttons | `#598db2` muted blue |
| Promotional emphasis | `#f4cf5f` brand yellow |
| Seasonal | `#cc0033` christmas red |
| Text | `#121212` |
| Product background | `#f5f5f5` |

Mirrored as custom properties at the top of `assets/base.css`
(`--highlight-color`, `--highlight-color-2`, `--highlight-christmas`,
`--product-background-color`, `--highlight-color-rgb`). These are consumed from
theme-editor `custom_css` arrays in `sections/header-group.json` and
`templates/index.json` — **not** from Liquid. The design system is therefore half
in CSS and half in JSON, with no single source of truth. Changing a brand colour
means changing both.

Two schemes contain the unresolved literal
`{{ shop.brand.colors.secondary[0].foreground }}` as their value — resolved at
render, so `scheme-1`'s background is not knowable from the file alone.

### D8 — Italian-first, selectors off

Storefront copy is Italian and lives in `templates/*.json`, not in translation
keys. `enable_country_selector` / `enable_language_selector` are `false` in
`sections/header-group.json` and in `sections/header.liquid`'s schema defaults
(only the footer group enables them).

`locales/en.default.json` is still nominally the default file. `locales/it.json`
is the only locale with real store overrides, and two of them are load-bearing:

- `shopify.links.powered_by_shopify` → **`"P.IVA IT00454960436"`** — the
  "Powered by Shopify" footer slot is repurposed to display the Italian VAT
  number. Invisible from the theme editor. **Do not "fix" this.**
- `shopify.checkout.payment_gateway.cash_on_delivery_label` →
  `"Contrassegno contanti (+ €8,00)"` — a **price hard-coded into a translation
  string**. It will silently go stale if the COD fee changes.
- Billing-address labels rewritten to instruct customers to email invoicing details.
- `customer_accounts.B2B.locations.tax_id` → `"Codice fiscale / Partita IVA"`.

**When adding UI copy**, add the key to **both** `locales/en.default.json` and
`locales/it.json`, or Italian falls back to English and `npm run check` flags it.

### D9 — Five custom sections, custom blocks

| File | Purpose | Uses |
| --- | --- | --- |
| `sections/separator.liquid` | horizontal rule, configurable thickness + responsive padding | 21 |
| `sections/dual-images.liquid` | 1 large left image + 2 stacked right, each linkable | 8 |
| `blocks/ai_gen_block_27678b4.liquid` | designer band, reads `collection.metafields.custom.designer` | `collection.json`, `guida`, `vetrina` |
| `sections/collection-content.liquid` | one slot of a Guida/Regalo page's content ([D29](#d29--guida-regalo-and-vetrina-pages-are-forms-in-the-admin)) | `guida`, `regalo`, `vetrina` |
| `sections/payment-methods.liquid` | payment-icon strip | **0 — dead** |
| `sections/disclosures.liquid` | product/cart disclosure feature | see below |

These three deviate from Dawn's convention by using an inline `<style>` block
instead of an `assets/section-*.css` file: `dual-images`, `separator`,
`payment-methods`.

The **disclosures** feature is a bespoke addition spanning
`snippets/product-disclosures.liquid`, `snippets/cart-disclosure-indicator.liquid`,
`assets/component-disclosures.css`, `assets/cart-disclosure-modal.js`,
`assets/cart-disclosure-tooltip.js`, `assets/disclosures.js`.

### D10 — Whole multicolumn card is clickable

A card in `sections/multicolumn.liquid` has exactly one link, never one inside another
(browsers silently unnest those, which left the photos unclickable):

- **Link, no label:** the card itself is the `<a>`. If it holds only a photo without alt text,
  its `aria-label` is the linked product's or collection's title.
- **Link and label:** the card is a `<div>` and the label's link covers it with `::after`.
- **No link:** a plain `<div>`.

Multicolumn is the most-used section on the site (371 instances in `templates/` and `sections/`), so check a few pages
after touching it.

### D11 — Don't reformat vendored Dawn files

**34 code files differ from upstream Dawn 15.5.0 by formatting alone** —
Prettier 3 style: multiline `box-shadow`/`transition`, trailing commas,
`.5rem` → `0.5rem`, `99.630%` → `99.63%`. Zero functional change, permanent merge
conflict on every upstream sync.

Cause: `.vscode/settings.json` enables `formatOnSave` for JS and CSS with a newer
Prettier than Shopify used to author Dawn.

**Rule going forward: never save-format a Dawn file you are not otherwise
changing.** Verify before committing:

```sh
# Files whose diff vs upstream is whitespace/comma-only
for f in $(git diff v15.5.0 HEAD --name-only -- assets sections snippets layout blocks); do
  [ -f "$f" ] || continue
  [ "$(git show v15.5.0:"$f" | tr -d '[:space:],')" = "$(tr -d '[:space:],' < "$f")" ] && echo "format-only: $f"
done
```

### D12 — Local tooling can never publish to live

Encoded in `package.json` (commit `70703b36`):

- `npm run push` is always `--unpublished`.
- Merging to `main` deploys to the live theme through the GitHub integration.
- `npm run dev` serves a **hidden development theme** — one per checkout, see
  [D15](#d15--one-hidden-development-theme-per-checkout). Safe against production.
- **No script publishes.** Publishing is the admin UI, or an explicit
  `npm run shopify -- theme push -e production --theme <id>` after confirming with
  the store owner.
- `.shopifyignore` keeps every tooling file off the store.
- CI is a single `theme-check` job on every push (`.github/workflows/ci.yml`).

### D13 — Three documented theme-check suppressions

`.theme-check.yml`, each with a comment explaining why:

| Rule | Scope | Reason |
| --- | --- | --- |
| `LiquidHTMLSyntaxError` | `sections/header.liquid` | dynamic tag names (`<sticky-header>` vs `<div>`) via Liquid inside the opening tag — valid Shopify Liquid the parser can't handle |
| `ContentForHeaderModification` | `snippets/shogun-content-handler.liquid` | see [D2](#d2--shogun-leftovers-no-longer-used) |
| `ValidSchema` | `sections/email-signup-banner.liquid` | `templates` is a valid schema key that theme-check flags as unknown |
| `MatchingTranslations`, `TemplateLength` | global | disabled |

**Add a suppression only with a comment saying why.** That precedent is the point.

### D14 — `upstream` is fetch-only; PRs go to `unicomultiplo/dawn`

This repo is a **fork**. `upstream` (Shopify/dawn) exists solely to fetch and
diff Dawn releases ([D1](#d1--track-dawn-as-a-remote-sync-by-squash-at-release-boundaries)).
Nothing may be pushed or proposed to it.

On 2026-07-26 a PR was opened against the public Shopify/dawn by accident: `gh`
had no default repo configured, and with two remotes present it resolved to
upstream. Four layers now prevent a repeat:

| Layer | Covers | Where |
| --- | --- | --- |
| `PreToolUse` hook denies `gh pr create` without `--repo unicomultiplo/dawn`, any gh write aimed at Shopify/dawn, and `git push upstream` | Claude Code sessions | `.claude/hooks/guard-upstream.sh` (committed) |
| `gh repo set-default unicomultiplo/dawn` | anyone using `gh` in this clone | `.git/config` — **not committed** |
| `upstream` push URL set to a bogus value | any `git push upstream` in this clone | `.git/config` — **not committed** |
| This rule + [AGENTS.md](../AGENTS.md#rules) | everyone reading | committed |

Because the middle two live in `.git/config`, which git does not share, every
clone must run them. `npm install` does it automatically via the `prepare`
script; `npm run setup:remotes` re-applies them by hand. Both are idempotent.

**Read-only queries against upstream stay allowed** — `git fetch upstream`,
`git merge upstream/main`, `gh pr list --repo Shopify/dawn`. Only writes are
blocked, because Dawn syncs depend on fetching.

### D15 — One hidden development theme per checkout

`npm run dev` (`scripts/dev.mjs`) runs `theme push -e production -d -c <checkout-name>`
and then `theme dev --theme <id> --port <port>`. The name is `main` for the main
checkout, else the worktree's directory name.

- **Why per checkout:** the CLI keeps one dev theme per machine and store in
  `~/Library/Preferences/shopify-cli-development-theme-config-nodejs`, so worktrees
  would overwrite each other's preview. `--development-context` (`-c`) gives one per name.
- **Why the role guard:** `theme dev --theme <id>` skips the live-theme confirmation
  when stdout is not a TTY, which is always true for agents. `dev.mjs` refuses any
  theme whose role isn't `development`, so a wrong id can't write to live.
- **Ports and sessions** come from the same checkout name (`scripts/checkout.mjs`):
  9292 and `uem` for main, 9300–9899 and `uem-<name>` for worktrees.
- **Why production, not a dev store:** a dev store was tried and dropped; copying the
  catalog to it was too slow. Dev themes on production are Shopify's standard workflow
  and render real data.

### D16 — Seasonal header items are settings plus a colour scheme

- **Menu item:** `sections/header.liquid` has `campaign_menu_handle` (text) and `campaign_menu_color_scheme`.
  The dropdown and drawer snippets add `header__menu-item--campaign color-<scheme>` to the matching top-level
  item's label `<span>`; `base.css` gives it the 6px pill. Shopify menus have no per-link attributes, so the
  handle is the only hook. One item at a time; the mega menu is not wired.
- **Campaign line:** a `custom-liquid` section after `header` in `sections/header-group.json`, painted by its own
  colour scheme. Its div needs inline `display:block`: Dawn's `div:empty { display: none }` hides an empty one.
- **Why not custom CSS:** the theme-editor CSS loads after `<head>` styles, so per-handle rules there win over
  theme CSS and drift out of sync with the menu each season.

### D17 — Buttons draw a real border, coloured by `--button-border-color`

- `.button` (and Dawn's customer/challenge/unbranded-payment buttons) has a real `border` coloured by
  `--button-border-color`; Dawn's box-shadow ring on `::after` is gone. Its 1.3px spread rendered unevenly at
  6px corners and thickened on hover. Don't reintroduce `::after` rings; to restyle a button's border, set the
  variable (e.g. the active-filter pills in `component-facets.css`).
- Hover/press rules use `:where()` so they stay at two classes, and only primary hover sets the variable.
  Secondary and tertiary hover change only the background, so component rules can still recolour a border.
- **Buttons live outside `.button` too; a button change must cover all of these:** bare `<button>`s under
  `.customer` (login, register, reset and activate only; `customer.css` paints some paper and gives them their own hover),
  `button.shopify-payment-button__button--unbranded` (Buy it now, `section-main-product.css`),
  `templates/gift_card.liquid` and `layout/password.liquid` (own variable blocks; gift card never loads
  `base.css`, so `template-giftcard.css` mirrors the system), and `blocks/ai_gen_block_*.liquid` (own CSS built
  on `--buttons-radius` / `--font-button-weight`, each with its own `pointer: coarse` 44px rule). Check them with a computed-style sweep of every
  `.button, .customer button, [class*="__button"]` at rest and on hover, not by eye on a few pages.

### D18 — Logged-in account pages don't use `.customer` or `customer.css`

- `/account`, the order page and `/account/addresses` wrap in `.account-page` and load
  `section-customer-account.css`. `base.css` turns every `.customer a` into an underlined link and every
  `.customer button` into a primary button, which fought the cart-style layout; these pages use Dawn's
  explicit classes (`button`, `button--secondary`, `field__input`, `link`) instead.
- `customer.css` now only serves the login, register, reset-password and activate pages.
- The new and edit address forms share `snippets/address-form-fields.liquid`. Keep the field IDs
  (`AddressCountryNew`, `AddressCountry_<form.id>`…): `customer.js` wires `Shopify.CountryProvinceSelector`
  by ID, and the edit button must stay the first `[aria-expanded]` in its `[data-address]` for Annulla.
- Preview them logged in on the real domain (see PREVIEW.md); the local proxy refuses customer logins.

### D19 — Our own icons are a separate set: `assets/um-icon-*.svg`

- Dawn's `icon-*.svg` are filled 20px outlines that look muddy when small and don't sit well beside line icons. New
  interface icons go in our set. Never edit a Dawn icon, and never paste an `<svg>` into Liquid, CSS or JS.
- One file per icon, named after the drawing, not its use (`um-icon-truck`, not `um-icon-delivery`). `assets/` can't
  have subfolders, so the prefix is what separates the set.
- Every file starts with the same root: `class="um-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
  stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"`. Keep the drawing within 2–22.
  Brand logos are the exception: they keep their official solid drawing with `fill="currentColor"` (`um-icon-whatsapp`),
  because redrawn as a thin line they stop being recognisable.
- Render with `{{ 'um-icon-truck.svg' | inline_asset_content }}`. No wrapper snippet: a literal file name lets
  `npm run check` catch a missing icon. `.um-icon` in `base.css` sets 20px; a component overrides only size, and the
  colour comes from its text. The files carry no `icon` class, so Dawn's `.icon` rules don't reach them.
- Dawn's own components keep Dawn's icons. Don't mix both sets in one list.

### D20 — The WhatsApp button is a theme snippet

`snippets/whatsapp-button.liquid` replaces the third-party app. The number is the theme setting `whatsapp_number` (empty hides the button); clicks go to GA4 as `whatsapp_click`. Keep the app embed disabled in `config/settings_data.json`, or two buttons show. `z-index: 2` is deliberate: below the header group (3), filter drawer (100) and cart drawer (1000), above page content; on mobile product pages it rides above the buy bar by `translate`.

### D21 — Product images are upscaled locally, originals kept in a private repo

`npm run images` (`scripts/images.mjs`) raises low-resolution product photos with Real-ESRGAN running on this
machine: no upload to a third party, no licence cost. `backup <collection>` saves every low-res original before
anything is processed, `prepare <collection>` upscales the next 25, `review` serves a phone page of before/after
on the Tailscale address, `publish [product]` replaces the bytes in the shop, `restore <product|image>...` puts the
original back. `backup` and `prepare` cover **every** image of every ACTIVE product, main images sorted first.
How to actually run it: [`docs/IMAGES.md`](IMAGES.md).

- **Source bytes come from `MediaImage.originalSource`, never the CDN URL** (confirmed against the live store
  2026-12-13; the field returns a download URL for the file exactly as uploaded). Unsized public CDN URLs are
  re-encoded, so a backup taken from one is not the file that was uploaded and a restore would not be
  byte-identical.
- **Everything is keyed by Shopify media ID, not by product.** Products share image files.
- **The upscaler's colour is not trusted.** It shifts pale hues. The output keeps the model's detail and the
  original's low frequencies, so colour cannot drift.
- **Originals, outputs and the manifest live in the private `unicomultiplo/store-backups` repo** beside this
  checkout. This repo is public: no shop files, hashes-of-record or tokens belong in it.
- **`fileUpdate` is sent without `filename`**, which leaves position, alt text and variant links alone, and only
  after a fresh download of the live file still matches the hash last recorded. A photo changed in the admin is
  never overwritten.
- **`review` is optional, `--confirm` is not.** `publish` takes everything prepared that wasn't rejected or
  skipped, so the shop owner can waive the per-image check for a batch they trust — but it always lists what it
  would replace, and writes nothing without `--confirm`. Ask them for that confirmation on every run.
- What gets published is the exact file that was prepared: `publish` refuses an output whose SHA-256 no longer
  matches the one recorded at `prepare`.
- **Never trust `fileStatus` to tell you an update landed.** It stays `READY` until Shopify *starts* processing,
  so a poll right after `fileUpdate` passes immediately and reads the OLD bytes. Wait until the bytes at
  `originalSource.url` hash to what you uploaded. This silently recorded 50 wrong hashes before it was caught,
  which would have made `restore` refuse those images.
- **Talk to the Admin API over `fetch`, not `shopify store execute`.** Each CLI call costs ~2s of process start
  and one image needs four of them. The token `store auth` saved is in
  `~/.config/shopify-cli-store-nodejs/config.json` — but that store splits keys on dots, so the domain is nested
  one object per dot; find the session by its own `store` field. It is an *online* token and expires.
- **The upscaler reloads its 33 MB model on every invocation**, so give it a directory, not one file: ~1.3s per
  image instead of ~2.7s, byte-identical output.
- **`prepare` marks likely texture damage; it never rejects.** It compares 32px patches of the original and the
  upscale and marks the image when fine texture was lost or replaced. On the 3 456 images judged so far it marked
  56 of the 93 rejected and 6% of the fine ones, so a human still decides, and fabric and mesh get a look either way.

### D22 — Product spec fields are filled from the descriptions

`npm run specs` (`scripts/specs.mjs`) makes the size, capacity, material and designer fields behind the spec table
match each active product's text. The description is taken as right: a clear value overwrites the field unreviewed.
Only doubts, overwrites stated only in the title or short description, and material changes that would remove a
stored material, wait for review. A flat item's second
side goes in Profondità. Products whose variants differ in size get no sizes. Shop data, extractions, rejected rows
and backups live in the private `store-backups/specs/`, never in this repo.

**Before running it:** it needs the `claude` CLI and a store login with extra scopes; if one is missing it prints
the `store auth` command, which the user runs (browser). Model calls cost money, about $0.004 per new or edited
product (about $11 if nothing is saved yet), so say so before a large run.

Rerun after adding or editing products:

1. `npm run specs` (all), `-- <handle>` (one product) or `-- 100` (the next 100 not yet extracted). Then open the
   review page it prints (`store-backups/specs/review.html`).
2. `npm run specs -- apply [<handle>]` shows the count and the 20 largest overwrites of the automatic rows; every
   row is on the review page. With the user's yes, add `--confirm`.
3. `npm run specs -- apply --reviewed --reject 12,45` adds the review rows except those numbers. The user picks
   them, or asks for an agent review: a fresh model with no tools reads the review rows in `plan.json` (each has the
   product's text and photo), judges a product's rows together and rejects every one that is not clearly right.
   With the user's yes, add `--confirm`.
4. `npm run specs -- restore` lists what the last apply changed; with the user's yes, add `--confirm`.

Do not run step 1 again between the user reading the page and step 3: it renumbers the rows, so `--reject` would
hit others. Keep the `--` after `npm run specs`, or npm swallows the flags. A failed batch is retried by running
again.

The extraction rules are the prompt in the script; after changing them, empty `items` in `state.json`, or saved
extractions are reused.

### D23 — `shopify store auth` can be completed from a phone

The CLI only ever listens on `127.0.0.1`, and has no device-code flow, so there is no mobile login. It does
work second-hand: it hands the authorization URL to `xdg-open`, so capture it there, open it on the phone,
approve, and the redirect to `http://127.0.0.1:13387/auth/callback?code=…` will fail on the phone — copy that
URL and replay it with `curl` on the PC. The waiting CLI takes the code and finishes. The callback port is
fixed at 13387 and the window times out after a few minutes.

### D24 — Cookie preferences open from a footer link, not iubenda's floating button

The link in `sections/footer.liquid` is how visitors change or withdraw consent, which the
[Garante guidelines](https://www.garanteprivacy.it/home/docweb/-/docweb-display/docweb/9677876) ask for in the footer.
It renders on every page, whatever the footer's `show_policy` setting says. Don't remove or hide it.

- iubenda binds the click by class when it starts, so the link must be in the server-rendered HTML; one added later by JS
  does nothing. `iubenda-advertising-preferences-link` is there because TCF is on.
- iubenda itself loads from Google Tag Manager (`GTM-MCQJZCK`), not the theme. The floating button is turned off there,
  with `floatingPreferencesButtonDisplay: false`.

### D25 — GLO is the editor, the theme is the display

The GLO app stays the merchants' editor for linked products, but its storefront display is off: its two app blocks are
out of `templates/product.json` and its app embed is disabled in `config/settings_data.json`. **The embed must stay
disabled**: it re-injects its own selector and hides `variant-selects`. `snippets/product-linked-options.liquid` reads
`shop.metafields.globo.product_group_ids` (the live groups; the other `product_group_*` metafields are orphans),
`shop.metafields.globo.product_group_<id>` (`option_name`, `style`, `products[]`) and, for live titles, prices and photos,
the product's `globo-color-swatch--product-groups.gcs_product_groups` (match by id; `all_products[handle]` only as
fallback, 20 per page). `shop.metafields.globo.options` gives each variant option's `display_style` (3 = text chips) and `settings.enable_collection`,
which decides the photos under product cards (`snippets/card-variant-photos.liquid`). A group's `show_product: false` hides its row.
A group is skipped when fewer than 2 members are published (a deleted member matches nothing in either lookup) or when
an identical member set was already drawn (signatures are delimited, so a group inside a larger one still draws). Linked rows stay outside `variant-selects`, which `product-info.js` replaces on every variant change;
`assets/product-options.js` keeps the "show all" state and the scroll position across a link.
`variant_pills_*` no longer affects anything and the block's `swatch_shape` only its dropdown; the choices use
`--radius-thumb` and a 10 % border. A member whose stored handle has drifted is missing on pages that lack the GLO product
metafield; re-saving the group in GLO fixes it.

### D26 — Which tool connects two products

Three tools connect products, each for one job. Don't use one for another's, and don't build a fourth in the theme.

| The two products are… | Use | The theme shows |
| --- | --- | --- |
| versions of one product: colour, size, decoration, pieces of one set | a GLO product group | a row in the options selector (D25) |
| different things that go well together (print + frame, candle + holder) | complementary products, in Shopify's Search & Discovery app | a card in "Completa con" |
| cheaper when bought together | a Shopify automatic discount | the discount, in the cart |

- **GLO groups** appear without a theme change once 2 members are published. The theme follows the group's order, photo or text
  style and "Show on Product", and a variant option's "show on collection" setting for card photos. Nothing else from GLO
  displays: other swatch looks, custom swatches and **bundles** need the app embed, which stays off.
- **Complementary products** go one way, so set the pair on both products. The data belongs to the shop, not to a theme: the
  live theme shows it at once, whatever branch you are on.
- **No one-button bundle box.** It was considered to replace GLO's two bundles (two products each, no discount) and rejected: we
  found no evidence that it sells more than the cards, it needs new code, and GLO allows a product in only one bundle.
  Reopen it if the shop's order reports show a pair regularly selling together, or if a pair gets a set price.

### D27 — The collection kit

`sections/collection-shortcuts.liquid`, `sections/collection-description.liquid` and `assets/collection-page.css`, plus Dawn's
sections for the bands. Guida and Regalo take their content from metafields ([D29](#d29--guida-regalo-and-vetrina-pages-are-forms-in-the-admin)); no live-shop writes from the theme.

- **Lead:** `main-collection-banner` derives it from `collection.description`: the first sentence of the first `<p>` that has
  text, else of the whole stripped description; plain text, clamped to 2 lines on phones and 3 above. `show_collection_description`
  turns it off. The banner and the product grid both load `collection-page.css` (offerte-e-promo has the banner off).
- **Description:** rendered whole below the grid in a 68ch column. An inline script hides every element after the first text
  paragraph (class `hidden`, not a pixel limit: images have no size until they load) behind one "Leggi di più" button; no JS or
  nothing to hide shows it all. The banner link and `#collection-description` open it. The description's `<h1>` renders as `<h2>`.
- **Chips** come from the page entry's `scorciatoie` when the section has no chip blocks, else from the blocks. They are plain links to `collection.url` + a filter query (`filter.v.price.lte=50`, `filter.p.tag=…`): they filter the
  same collection in place and replace any active filter. Repeated `filter.p.tag` values are **AND, not OR** on this shop, so a
  chip uses one tag (San Valentino is `Regali S. Valentino`). Check a chip's count above 0 on the collection it sits on.
  Budget, occasion and vendor chips filter in place; a chip keeps its old destination in `link` when that destination has no
  filter equivalent on the page (Gift Card, the brand hubs, a brand's lines and categories on the Natale-by-brand pages, seasonal collections).
- **Regalo and Campagna bands:** the layout rules are in [DESIGN.md "Collection pages"](../DESIGN.md#collection-pages). The old per-page templates keep
  their own sections in their main order (no merging, no block moves); the shared `guida`/`regalo` templates draw one band per entry fascia, a fascia carries its intro text above its tiles ([D29](#d29--guida-regalo-and-vetrina-pages-are-forms-in-the-admin)). The old rules: text sections (`multicolumn` prose, `rich-text`, `image-with-text`, `multirow`) in
  `scheme-1` (paper), tile rows (`multicolumn` whose every non-empty column has an image, `collection-list`) in `scheme-2` (linen), the second of two touching tile rows
  in paper. The campaign band is one or more consecutive sections (slideshow, image-banner, rich-text) in `scheme-1464a208-…`, the help band is `multirow`
  in `scheme-0b9374bb-…` (old templates only; the shared templates have no help-band slot). Merchant text is moved, never rewritten.
- **CSS scope:** phone swipe rows and the grid row gap are under `main[data-template='collection']`, never in `base.css`.
- **Load more:** `<load-more>` under the grid fetches the next page with `section_id` and appends its cards; no URL rewrite. A numbered
  pagination shows instead of `<noscript>` when the server renders page 2 or later. Back restores the grid and scrollY from `sessionStorage`, since bfcache misses.
- **`sold_out_last`** (section setting, on for Guida, Regalo and Campagna templates): the page's products are rebuilt as available then sold out (`where`/`reject`); it orders within each loaded page only.
- **Phone shortcut row:** `collection-page.css` turns the slider section right before the grid (`.shopify-section:has(+ [id$='__product-grid']):has(.slider)`) into 44px image chips; on `guida` that is the entry's `fascia_in_alto` when it has 3+ tiles (bicchieri-calici, posate, piatti-da-tavola, piatti-frutta, toilet-seletti, cucina-e-tavola-promo); Regalo's `collection-shortcuts` chips and brand hubs have no slider there and keep their look.
- `currency_code_enabled` is off sitewide (cards show "€22,00"; the gift-card balance page too).

---

### D28 — PostHog loads from the theme through t.unicoemultiplo.com

`snippets/posthog.liquid` (rendered before `</head>`) loads PostHog's EU project through `t.unicoemultiplo.com`, a
managed-proxy CNAME in Google Cloud DNS, so ad blockers don't drop it. Every event carries `template`, `template_suffix`
(tells campaign collection templates apart), `product`, `collection` and, on the storefront, `theme_role`. Filter out `development` with the null-safe
`coalesce(properties.theme_role, '') != 'development'`: pixel events have none.

- **Consent.** Cookieless (`cookieless_mode: 'on_reject'`) until the visitor accepts iubenda's purpose 4 (measurement),
  then cookie, person and session replay. The owner chose this knowing what goes out before consent: pageviews,
  autocapture with element text, errors, heatmaps, full URLs with `?q=`, and PostHog's server-side hash of IP and user
  agent. It holds only while the PostHog project discards client IPs and iubenda's cookie policy names PostHog.
- **The bridge reads iubenda's `_iub_cs-56419939` cookie**, because iubenda (from GTM, D24) doesn't feed Shopify's
  customerPrivacy. The id is hard-coded and must equal `cookiePolicyId` in GTM's iubenda tag; a mismatch silently keeps
  everyone cookieless. `pixels/posthog.js` holds a second copy of the id, the consent rule and the token. PostHog also stores its own consent in localStorage, so the bridge aligns it in `loaded`, before
  the first pageview, and polls every 2s for changes made on the page.
- **Not on `customers/*` templates** or in the theme editor: replay would record addresses and orders, and the
  reset/activate URLs carry secret tokens.
- **Identified by email, only after consent.** A logged-in customer is identified on any page (so login and signup are
  caught on the next page). So is whoever submits a form posting to `/contact` (newsletter, contact page), unless already
  identified. The email is the distinct_id, matching PostHog's Shopify checkout pixel. Logging out triggers
  `reset()` and then `opt_in_capturing()`, because reset also clears the opt-in. Never identify from other email fields:
  the gift-card form's email is the recipient's.
- A second tab open when the visitor accepts runs without a session or replay until its next page load: PostHog
  shares consent across tabs but doesn't rebuild an instance that already sees it granted.
- **Checkout is covered by a custom pixel**, `pixels/posthog.js` (theme JS doesn't run there; tests: `node --test
  pixels/posthog.test.mjs`). It is pasted in Settings > Customer events, so paste it again after every merge that changes
  it; `.shopifyignore` keeps `pixels/*` off the store. It POSTs to `/batch/` with no Content-Type (a simple request, so
  `keepalive` needs no preflight). Consent is the same iubenda rule; PostHog's cookie only supplies identity, and its
  `$sesid` is used only while fresh. With consent it identifies the buyer by email on `checkout_completed`; without, the
  events are cookieless and carry no order id, checkout token, uuid or email. It never sends `alert.value`, and checkout
  tokens in URLs become `:token`. Its Shopify Permission must be "Not required": consent is enforced inside the pixel
  via iubenda and Shopify's customerPrivacy is never granted, so any other setting silences it. It is the only `product_added_to_cart` source; the theme adds none.
- **PostHog is the one tool for recordings, heatmaps and errors.** Microsoft Clarity (GTM custom HTML tag, project
  `mnr5uenf5b`) does the same job and is to be removed from GTM; don't add another recorder. Agents can query PostHog
  through its MCP plugin, while Clarity's API only gives 3-day aggregates. GA4 (`G-FKP641ZX3S`) and Google Ads
  (`AW-866646396`) stay in GTM for advertising.
- **Staff visits from the shop are dropped in PostHog**, by the transformation "Drop internal traffic (shop Wi-Fi)"
  (Data pipeline > Transformations), which drops events whose `$ip` is the shop's static IPv4 (kept there, not in this public repo). It only sees
  consented visits: cookieless events lose the IP before transformations run, so staff must accept the cookie banner.
  Visits from mobile data or home still count. GA4 excludes the same IP through the Google tag's "Define internal
  traffic" rule (reach it from Tag Manager; the button in GA4 opens nothing) and the active "Internal Traffic" data filter.
  If the shop's IP ever changes, update it in both places.
  Staff accounts (by email) are hidden instead, by the project's "Internal / Test users" cohort, which the test-account
  filter excludes; raw SQL must add that filter itself. Agents using the PostHog MCP get this and the other data caveats from the project skill `unicoemultiplo-data-caveats`;
  keep it in step with this section.

### D29 — Guida, Regalo and Vetrina pages are forms in the admin

Three metaobject types (`riquadro`: tile; `fascia`: band; `pagina_collezione`: the page) and the collection metafield `custom.pagina`, all with
Storefronts on, publishable off, no web pages. `pagina_collezione` fields are `scorciatoie` (chips), `fascia_in_alto`, `campagna`,
`nascondi_descrizione`, `fasce`, `domande`, `chiusura`; a `fascia` has `titolo`, `testo` (rich text), `immagine`, `riquadri`, `pulsanti`, `prodotti`
(unused until a compare band is built).

- **Rendering:** `sections/collection-content.liquid` has one `slot` setting (`fascia_in_alto`, `fasce`, `campagna`, `domande`, `chiusura`) and reads
  `collection.metafields.custom.pagina.value[slot].value`; `snippets/collection-band.liquid` draws one band (tiles, image with text, closing banner, FAQ or prose;
  buttons under any). Rich text goes through `metafield_tag` on the field (not `.value`). The FAQ strips its `<div class="metafield-rich_text_field">`
  wrapper and splits on `<h`: every heading is a question; text before the first heading is the caption above the FAQ heading. The section has no `"class": "section"`, so an empty slot takes no height; the bands space themselves.
- **Old templates:** `main-collection-banner` and `collection-description` also read `nascondi_descrizione`, so any template hides the lead and description for an entry that sets it.
- **Chips:** `collection-shortcuts` prints `scorciatoie` only when the section has no chip blocks.
- **Scopes:** reads need Storefronts on the definitions; the content is edited in Content > Metaobjects > Pagina collezione.
- **Backup: Rewind** (the shop's backup app) saves every entry and definition nightly at 01:00 CET, with version history: Rewind > All Items, filter Metaobject. Restoring an older version keeps every link (IDs don't change). A deleted entry comes back with a new ID; references to it are stored as IDs, so after such a restore check the bands, pages and collections that used it. Manual copies: `pages.mjs backup` into `store-backups/pages/entries-*.json` (private repo), last 2026-12-20.
- **Catalogo** pages are `guida` pages too: one entry per brand line (`catalogo-<suffix lowercased>`), linked from every collection of that line.
- **Redo path:** `pages.mjs` (plan, apply, backup, check) lives in the private agent-notes repo, not here; the old templates stay in git history until deleted.

### D30 — The trust row is one snippet, rendered in three places

`snippets/trust-row.liquid` (styles in `assets/base.css`) is rendered by `main-collection-banner` (every collection
template) and by the homepage's "Cerchi un regalo?" custom-liquid section; its first item ("Negozio a Civitanova Marche
dal 1984", linking to `/pages/chi-siamo`) also leads `snippets/product-trust.liquid`. Change the row there, not per
template; `collection-shortcuts` no longer has a `show_trust` setting. Strings: `products.product.trust.*` and
`sections.collection_shortcuts.*`.

### D31 — Articles hold content, `article-body` holds the design

`snippets/article-body.liquid` + `assets/article-body.css` draw every article on `templates/article.json`. Articles carry
no `<style>`, classes or prices; what the editor can write decides the block:

| In the editor | On the page |
| --- | --- |
| bulleted list with photos | photo grid; a list with one photo is a full-width banner |
| photo linked to a product | the same, with its live price or "Esaurito" under it |
| quote | tip box |
| `<details><summary>` (HTML view) | FAQ row; the question may hold links |
| photo with an inline `float: left/right` (the align button) | photo beside text, at most 35% wide, its price under it, on the photo's side; stacked at its own size under 750px |
| link with `class="button"` (HTML view) | Dawn's button; `article-body.css` only sets its text colour, since `.rte a` beats `.button` |
| link with `class="products"` to `/collections/x` (HTML view, any attribute order, relative or absolute) | that collection's first 25 products as Dawn cards in a slider (4 per view from 990px, 2 on phones; photos shown whole like the grid), the merchant's own link as its button below; an unknown or empty collection leaves the link |

- A body that still has its own `<style>` is printed untouched, so old articles convert one at a time. They get only the
  template's narrower column, not the 68ch text width: beside their floated photos it squeezes the text to a strip.
- Grid photos are shown whole (`object-fit: contain` in a square cell), never cropped: product photos often print the name in a strip at the bottom.
- A bare date line ("Ultimo aggiornamento: …") is a plain paragraph. An `h2` clears floats, so a photo never hangs into
  the next section.
- Test a looked-up product with `== blank`: `all_products[handle]` on a deleted product is an empty object that counts as
  true. `all_products` stops at 20 different products per page.
- `article.handle` is `<blog>/<article>`: compare with `contains`.
- The admin editor shows the photo grid, tip box and floated photos (not prices or the FAQ accordion, which the snippet adds, nor the button colour, which needs the theme's variables): a converted
  body starts with `<style data-editor>` holding a copy of `article-body.css` as the CDN serves it minified
  (`/cdn/shop/t/9/assets/article-body.css?v=<any>`, without the `sourceMappingURL` comment), and `article-body.css` scopes
  its rules to `:is(.article-body, .mce-content-body)` (the editor's body class), except the button colour and the price, which are storefront-only (`.article-body`). The snippet drops that block before its
  `<style>` check. A copy, not `@import` or `<link>`: the editor never loads a `<link>`, and Firefox-based browsers (Zen)
  don't load the `@import` there. A CSS change leaves older copies behind; that only affects the editor, so no rewrite.
  Shopify never adds the block: whoever converts or writes an article pastes it in the HTML view; without it only the
  editor looks plain. Never put `<style>` text in a comment inside the block: the editor drops the whole block.

### D32 — Topic blogs share `blog.topic.json`

The five topic blogs (Regalare per Stupire, Cucina che Passione, Designer d'Eccezione, Apparecchiare con Stile, Godersi
l'Aria Aperta) use one template, `templates/blog.topic.json`; the hub `blog` keeps `blog.json`. The H1 is the blog's title
(dynamic source `{{ blog.title }}`); the intro is the blog metafield `custom.intro` ("Introduzione", rich text), edited
under Content > Blog posts > Manage blogs. A new topic blog needs only that metafield and the `topic` template.

- The intro is not a dynamic source: a rich-text setting rejects one (its value must start with `<p>`). `rich-text.liquid`
  falls back to `blog.metafields.custom.intro | metafield_tag` when a text block is empty, so leave the template's intro
  text empty. `metafield_tag` wraps it in `<div class="metafield-rich_text_field">`; `.value` would print the raw node tree.
- The old `blog.<topic>.json` clones go once every blog is switched to `topic`.

## 3. Known drift & cleanup backlog

0. Shogun, GemPages and PageFly are unused (D2) but their snippets, layouts and metafield reads still ship. Removing them needs a check that no live template or page still selects a `theme.gem*` / `theme.shogun.landing` layout.

Not decisions — accumulated debt. Verified present as of 2026-07-26.

**Dead code**

1. **GemPages is entirely dead but still ships**: `layout/theme.gempages.{blank,header,footer}.liquid`, `layout/theme.gem-layout-none.liquid`, `snippets/gp-head.liquid` (**no caller**, verified), `assets/gp-global.css` (minified Tailwind 3.3.2 reset, loaded only by the orphaned snippet), and 3 homepage backups `templates/index.gem-*.json` / `index.gp-template-bk-default.json` (~780 lines each).
2. **PageFly is dead**: `snippets/pagefly-main-js.liquid` (**no caller**, verified) — but its `pagefly.*` translation block was appended to **all 30 locale files**.
3. **Rewind leftovers**: `snippets/rewind_menu_backup_do_not_delete.liquid` + `templates/page.rewind_menu_backup_do_not_delete.liquid`.
4. `sections/payment-methods.liquid` — **0 uses**.
5. `{% capture content_for_body %}` in `shogun-content-handler.liquid` is never output — dead code from an older Shogun version.
19. `--buttons-border-offset` and `--buttons-radius-outset` are still emitted by `layout/theme.liquid` (and `password.liquid`, the Gem/Shogun layouts; `templates/gift_card.liquid` emits the first) but nothing reads them since D17.

**Correctness**

6. **Trailing commas in two `{% schema %}` blocks** — `sections/collapsible-content.liquid` and `sections/dual-images.liquid` both fail `JSON.parse`. Shopify tolerates it today; it is invalid JSON.
7. **Hyphenated Liquid identifiers** — `block.settings.custom-liquid`, `product.metafields.custom.banner-spedizione-in-gg`. Resolves today, one strict-mode change from being parsed as subtraction.
9. **`-N%` badge covers only some sale-badge render paths** (see [D4](#d4--percentage-discount-badges-instead-of-the-word-sale)).

**Design system**

10. **`scheme-white-text` is white-on-white** and unreadable. The dated hotfix at the bottom of `assets/base.css` (`/* # Fix for the 2026-02-05 issue */`, `!important` on `.cart-remove-button` and hover states) patches the symptom, not the scheme.
11. **`.page-width--narrow` neutered globally** in `base.css` — `max-width: 72.6rem; padding: 0` → `max-width: var(--page-width); padding: 0 5rem`. Dawn's narrow-content variant (article/page templates) is effectively gone, site-wide, rather than per-template. `article-body.css` sets its own 110rem column on articles (D31).
12. **All article/blog cards forced brand yellow** — `.article-card-wrapper .card, .contains-card--article { background-color: var(--highlight-color) !important }` overrides the `blog_card_color_scheme` setting.

**Drifted layouts**

13. The five alternate layouts (`theme.shogun.landing`, four `theme.gem*`) were cloned from an older `theme.liquid` and never re-synced. All are missing: the GTM container + noscript iframe, Dawn 15.5.0's `standard-events.js` + `PageViewEvent`, `cart-disclosure-modal.js` / `cart-disclosure-tooltip.js` / `standard-actions-override.js`, `data-template` on `<main>`, and the 15.5.0 CLS body-layout fix. **Practical impact: Shogun landing pages have no analytics.** The gap widens with every Dawn upgrade.

**Untranslated / hard-coded**

14. Italian string outside the locale system: `"Spedito dopo il"` (`main-product.liquid`).
15. `€8,00` COD fee inside a translation string ([D8](#d8--italian-first-selectors-off)).

**Merge friction**

17. 34 format-only divergences ([D11](#d11-dont-reformat-vendored-dawn-files)).
18. All 30 Dawn buyer locales + 21 schema locales retained for a single-language store.
20. Dead after D25, left for Dawn syncs: the `--pill` and `--swatch` rules and `.label-unavailable` in `component-product-variant-picker.css`, and the locale key `variant_sold_out_or_unavailable`.
21. Collection data drift: `idee-regalo-per-comunione-e-cresima` points at template suffix `regalo-comunione-cresima`, which has no file (it renders the default); 18 templates (1 of them a collection template) hard-code `https://www.unicoemultiplo.com`, 1 of them in custom-liquid.
22. A budget chip ("Sotto 50€") comes back as the active-filter pill "€0,00 - €50,00" (Dawn's price-range label), so the chip and the applied filter read differently.
23. On phones the floating WhatsApp button (48px, bottom right) covers part of the right-hand product card column on collection pages.
24. `article-body.css` keys floated photos on `img[style*="float"]`, which also matches the `float: none` the editor writes
    on some photos (7 of the 14 standard articles had it): such a photo is capped at 35% wide. Converted bodies drop that
    style; an article written later in the editor would show it.

**Historical curiosity:** `templates/robots.txt.liquid` blocks `/catalogsearch/` — a **Magento** URL pattern, left over from a pre-Shopify migration.

---

## 4. Where things live

```
layout/      theme.liquid ← GTM, Shogun include (line 1), global JS/CSS
             + 5 drifted alternate layouts (see drift #13)
sections/    58 files. main-*.liquid = a page's real content.
             Custom: separator, dual-images, payment-methods, disclosures
             *-group.json = header/footer, theme-editor owned
snippets/    44 files. card-product.liquid is the product card design (~929 lines changed)
             shogun-*.liquid = auto-generated, do not edit
blocks/      ai_gen_block_*.liquid (AI-generated theme blocks, D9)
assets/      flat, no build step. base.css (global + brand tokens),
             component-*.css, section-*.css, template-*.css, ~90 Dawn icon-*.svg,
             um-icon-*.svg = our own icon set (D19)
             global.js + per-feature JS loaded by the section that needs it
templates/   85 + 7 customer. JSON = merchandising, theme-editor owned
scripts/     dev.mjs (npm run dev), checkout.mjs (port/session per checkout), wt.mjs
             (worktrees), shot.mjs, browser.mjs, setup-remotes.mjs. Never uploaded
config/      settings_data.json (all design settings), settings_schema.json
locales/     30 buyer + 21 schema. en.default.json is default; it.json has the overrides
```

**Adding CSS:** sections load their own with
`{{ 'section-foo.css' | asset_url | stylesheet_tag }}` at the top of the liquid
file (see `sections/main-product.liquid`, `sections/main-collection-product-grid.liquid`).
Global-only rules go in `base.css`. No preprocessor, no bundler — files upload as-is.

**Heavily modified Dawn files — expect conflicts on upstream sync:**
`sections/main-product.liquid` (effectively rewritten), `snippets/card-product.liquid`
(~929 lines), `sections/main-collection-product-grid.liquid`, `assets/component-cart-items.css`
(+257, rewritten), `assets/global.js` (+158), `assets/cart.js` (+144), `assets/facets.js` (+121),
`assets/base.css` (+117), `sections/header.liquid`, `snippets/facets.liquid`.

For the page-by-page "what URL, what file" map, see
[`PREVIEW.md`](PREVIEW.md#page--file-map).
