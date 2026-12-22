# Previewing & visually checking the theme

How to see a change with your own eyes, without a human in the loop.

**Keep this file current.** If you find a faster or more reliable way to do
anything here, replace the instruction — see
[`AGENTS.md`](../AGENTS.md#keeping-the-docs-alive).

---

## The loop

```sh
npm run dev                      # 1. start the preview (background it)
npm run shot -- /products/seletti-hybrid-tazze-da-te   # 2. screenshot a page
# 3. read the PNG it prints, edit liquid/css, re-run step 2 (no restart needed)
```

That's it. Steps 1 and 2 are explained below; everything else on this page is
for when the simple loop isn't enough.

---

## 1. Start the preview server

```sh
npm run dev
```

Serves the working tree at **http://127.0.0.1:\<port\>** with hot reload, rendered
against the real store's products, collections, metafields and settings. The main
checkout uses port 9292; `node scripts/checkout.mjs` prints this checkout's port,
URL and browser session.

`scripts/dev.mjs` first runs `theme push -e production -d -c <checkout-name>`, which
creates or reuses a **hidden development theme named after the checkout** (`main`,
or the worktree's directory name), then runs `theme dev --theme <id> --port <port>`.
It refuses any theme whose role isn't `development`. Dev themes are hidden from the
admin, don't count toward the 20-theme limit, and expire after ~7 days idle.
**Customers never see it.** The share link is printed (`?preview_theme_id=`).

**Running it as an agent:**

- Start it with your harness's background-run option. Wait for the
  `127.0.0.1:<port>` line in the output before browsing.
- The first start in a checkout uploads the whole theme (~1–2 min); later starts
  only sync diffs.
- The port is fixed per checkout, so URLs are predictable. Deep-link straight to
  the page under test — don't navigate from the homepage.
- Liquid, CSS and JS edits are picked up automatically. **Do not restart between
  edits.**
- Restart after `{% schema %}` changes — section rendering can get out of sync,
  and a stale render is not worth debugging.
- Every page answers 500 "Failed to Upload Theme Files" after adding a block type and using it in a
  template in one go: the template uploaded before the section that defines the block. `touch` the
  template once the section has synced; no restart needed.
- **Never run `theme dev --theme <id>` yourself.** Without a TTY it skips the
  live-theme confirmation; `npm run dev` is the guarded entry point.
- Previews load the store's analytics and GTM, so agent previews can register as
  visits.

### Worktrees

Several checkouts can preview side by side: each has its own dev theme, port
(worktrees get a fixed one in 9300–9899 derived from their name) and browser session
(`uem` in main, `uem-<name>` elsewhere). `npm run shot` and `npm run browser` pick
them up automatically.

```sh
npm run wt -- new <name>      # fetch, worktree from origin/main, symlink node_modules + .env
npm run wt:init               # only the symlinks, for worktrees made by other tools
npm run wt -- list
npm run wt -- rm <name>       # closes its browser session, removes the worktree (branch kept)
```

The main checkout needs `npm install` once; worktrees never do. `wt rm` does not
delete the remote dev theme (it expires on its own). To delete it now:
`npm run shopify -- theme delete -e production --theme <name> --force`.

### Auth

**Just run it first.** The CLI caches its login in
`~/Library/Preferences/shopify-cli-kit-nodejs/`, and it expires. If a command prints
a `User verification code` and an `accounts.shopify.com/activate-with-code` link,
give the user that link; the command continues once they approve.

If a running `npm run dev` starts answering **401 on every page**, its storefront session expired: stop it and start it
again. It resyncs in seconds and needs no new login.

To avoid that prompt, a human adds a Theme Access token once:

> Shopify admin → Apps → Theme Access → Add user → copy the emailed `shptka_…`
> token → put it in the **main checkout's** `.env` as `SHOPIFY_CLI_THEME_TOKEN=shptka_…`

`.env` is gitignored and loaded automatically by the npm scripts
(`--env-file-if-exists`); worktrees share it through the symlink. See
`.env.example`. The token also covers CI and any truly headless run.

While you're blocked on auth, `npm run shot -- <path> --live` inspects the
published storefront — useful for "what does it look like today?", useless for
checking your own edit.

---

## 2. Screenshot a page

```sh
npm run shot -- <path> [flags]
```

`scripts/shot.mjs` wraps [`agent-browser`](https://github.com/vercel-labs/agent-browser)
with the settings this store needs every time. It opens the page, dismisses the
cookie banner, waits for the page to settle, writes a PNG to `.screenshots/`, and
prints the path plus any console errors. **Read the PNG** — that's the point.

| Flag | Effect |
| --- | --- |
| *(none)* | desktop, 1440×900 |
| `--mobile` | 390×844 |
| `--tablet` | 820×1180 |
| `--full` | full page, not just the viewport (scrolls first so reveal-on-scroll sections are visible) |
| `--dark` | emulate `prefers-color-scheme: dark` |
| `--live` | hit `https://unicoemultiplo.com` instead of localhost |
| `--out path.png` | explicit output path |

```sh
npm run shot -- /                                  # homepage
npm run shot -- /collections/seletti --mobile      # mobile PLP
npm run shot -- /products/<handle> --full          # whole PDP
npm run shot -- /cart --live                       # live cart, no dev server
```

Output filenames derive from the path, so desktop and mobile shots of the same
page don't overwrite each other. `.screenshots/` is gitignored.

If it reports `Nothing listening on 127.0.0.1:<port>`, start the dev server.
If Chrome fails to launch: `npm run browser:setup` (downloads Chrome for Testing
to `~/.agent-browser/`, ~184 MB, once per machine). Diagnose with
`npm run browser:doctor`.

---

## 3. Driving the browser directly

`npm run shot` covers most needs. For anything interactive, use the CLI:

```sh
npm run browser -- <command>
```

This is `agent-browser` pinned to this checkout's own browser (`--session`) and saved state (`--session-name`),
both `uem` in main, so parallel checkouts never share a tab, and cookies and the accepted cookie consent persist across calls — and across separate shell
invocations. The browser stays alive between commands via a daemon. The iubenda banner does run on the dev theme: to test
consent, `cookies clear` plus `eval "localStorage.clear()"`, reload, and use `check`/`uncheck` on its toggles. Read the saved choice from the `_iub_cs-56419939` cookie, not the UI.
In a fresh session the banner covers most of a mobile viewport, and `click` on an element under it reports success
but hits the banner: dismiss it first with `find role button click --name "Rifiuta"`.

```sh
npm run browser -- open http://127.0.0.1:<port>/products/<handle>   # your checkout's port
npm run browser -- snapshot -i          # accessibility tree, interactive only, gives @e1 refs
npm run browser -- click @e4            # click by ref from the snapshot
npm run browser -- find role button click --name "Aggiungi al carrello"
npm run browser -- get text .price
npm run browser -- errors               # JS errors
npm run browser -- console              # console output
npm run browser -- set viewport 390 844
npm run browser -- set viewport 1440 900 2   # 3rd arg = device scale: 2× for 1px border/hover checks
npm run browser -- hover '.button'          # then screenshot to see the hover state
npm run browser -- eval "document.querySelectorAll('.card').length"
npm run browser -- close
```

`set device` does not turn on `(pointer: coarse)`. Take the URL from `agent-browser --session <name> get cdp-url`, attach to the page
over that websocket and send `Emulation.setTouchEmulationEnabled {enabled: true, maxTouchPoints: 1}`; it lasts only while that
connection stays open, so run the checks (`Runtime.evaluate`) on the same connection.

Safari's engine (iPhone bugs: a tap that loses the click, selection on focus) runs with Playwright's WebKit in podman, since it
has no Fedora build: `podman run --rm --network host --ipc=host -v <dir>:/work:Z -w /work mcr.microsoft.com/playwright:v<same
version as your playwright> node <script>`. Put a small proxy in front of `npm run dev` that strips `Secure` (and `Domain`,
`SameSite=None`) from `Set-Cookie`: WebKit drops the shop's `Secure` cart cookie on plain `http://127.0.0.1`, so every cart call
starts an empty cart. A cross-origin redirect error for Shopify's `origin_trials` script then shows in the console; it is the proxy,
not the theme. It still cannot prove iPhone keyboard behaviour: try that on a phone.

`impeccable detect <url>` fails against `npm run dev` (finds no Chrome; with `IMPECCABLE_BROWSER` set, times out because
the page never goes idle). Scan this checkout's open browser instead: `npm run browser -- open <url>`, take `<p>` from
`npm run browser -- get cdp-url` (`ws://127.0.0.1:<p>/…`), then
`.claude/skills/impeccable/scripts/impeccable detect --cdp <p> --target "<dev port>/collections/<handle>" --json` (`--target`
is required with more than one tab; exit 2 means findings). `set viewport 390 844` gave the same results as desktop, so it
may not reach the scan. `overused-font` on Roboto is a false positive (DESIGN.md, Typography).

`snapshot` before `click` — refs (`@e1`, `@e2`) come from the most recent
snapshot. `--annotate` on a screenshot overlays those same numbers on the image,
which is the fastest way to connect what you see to what you can click.

Full command list: `npx agent-browser --help`, or
`npx agent-browser skills get core --full` for the authors' own agent guide.

### Things worth knowing for this store

**The cookie banner covers everything.** First run in a fresh session, dismiss it:

```sh
npm run browser -- find role button click --name "Accetta"
```

The session persists that consent, so it only happens once per machine.
`npm run shot` does it automatically.

**A WhatsApp widget sits bottom-right** on every page and will appear in
full-page screenshots. It's theme code (`snippets/whatsapp-button.liquid`, [D20](ARCHITECTURE.md#d20--the-whatsapp-button-is-a-theme-snippet)).

**Some third-party app scripts and analytics misbehave through the local proxy.**
Console noise from them is expected and not your bug.

**Logged-in account pages can't be previewed through the local proxy.** It answers a customer
login with a 401, and the login captcha rejects the automated browser. Instead, have the user log in
at `www.unicoemultiplo.com` in their own browser and copy the `/account` request as cURL; put only its
`Cookie:` header line (`_shopify_essential` is the session) in a file and load it, then preview the
dev theme on the real domain (its id is in the `preview_theme_id=` link `npm run dev` prints):

```sh
npm run browser -- cookies set --curl /tmp/cookie.txt --domain www.unicoemultiplo.com   # then delete the file
npm run shot -- "https://www.unicoemultiplo.com/account?preview_theme_id=<dev theme id>"
```

Edits still hot-sync to the dev theme. Check `npm run browser -- eval "Shopify.theme.id"` if a
shot looks stale. Never log out or submit account forms: it's a real customer.

**Previewing article bodies you have not written to the shop:** copy each HTML file as is (its `<style data-editor>`
block can stay: the snippet drops it) to an uncommitted `snippets/zz-preview-<n>.liquid`, and at the top of
`snippets/article-body.liquid` add one `case` on `article.handle`, which is `<blog>/<article>`:
`{%- case article.handle -%}{%- when '<blog>/<article>' -%}{%- capture content -%}{% render 'zz-preview-1' %}{%- endcapture -%}…{%- endcase -%}`.
The dev theme then renders them through the real snippet. If the hook synced before the snippets did, edit the hook line
again (`touch` does not re-sync). Delete all of it before `npm run check` or committing.

**Checkout runs on Shopify's real checkout**, outside the proxy. You cannot
preview checkout changes locally, and you should not place test orders.

---

## 4. Visual regression

Prove a change did what you intended and nothing else:

```sh
npm run shot -- /collections/seletti --out /tmp/before.png     # before editing
# ... make the edit ...
npm run shot -- /collections/seletti --out /tmp/after.png
npm run browser -- diff screenshot --baseline /tmp/before.png
```

`diff snapshot` does the same for the accessibility tree — better than pixels for
catching structural changes (an element that vanished, a heading that changed
level) without false positives from image lazy-loading.

Other checks worth running on a design change:

```sh
npm run browser -- vitals                # LCP / CLS / TTFB / FCP / INP
npm run browser -- errors                # JS errors
npm run check                            # Theme Check lint — same as CI
```

Run `npm run check` before handing work back. CI runs it on every push.

---

## 5. Page ↔ file map

Which URL to open, and which file to edit.

| To check… | Open | Edit |
| --- | --- | --- |
| Homepage | `/` | `templates/index.json`, `sections/slideshow.liquid`, `sections/multicolumn.liquid` |
| Product page | `/products/seletti-hybrid-tazze-da-te` | `sections/main-product.liquid`, `assets/section-main-product.css` |
| Product cards / grid tiles | any collection URL | `snippets/card-product.liquid`, `assets/component-card.css` |
| Collection / PLP | `/collections/cucina-e-tavola-piatti` | `sections/main-collection-product-grid.liquid`, `sections/main-collection-banner.liquid`, `assets/template-collection.css`, `assets/collection-page.css` |
| Guida / Regalo page content | `/collections/cucina-e-tavola-bicchieri-e-calici?view=guida`, `/collections/idee-regalo-regali-per-lei?view=regalo` | `sections/collection-content.liquid`, `snippets/collection-band.liquid`, `templates/collection.guida.json`, `templates/collection.regalo.json` |
| Filters / facets | `/collections/seletti` | `snippets/facets.liquid`, `assets/component-facets.css`, `assets/facets.js` |
| Cart page | `/cart` | `sections/main-cart-items.liquid`, `assets/component-cart-items.css` |
| Cart drawer | with items in the cart, any page then `eval "document.querySelector('#cart-icon-bubble').click()"` (add to cart does not always open it at 390px) | `snippets/cart-drawer.liquid`, `assets/component-cart-drawer.css` |
| Header / nav / mega menu | any page | `sections/header.liquid`, `snippets/header-mega-menu.liquid`, `sections/header-group.json` |
| Footer | any page | `sections/footer.liquid`, `assets/section-footer.css`, `sections/footer-group.json` |
| Search | `/search?q=piatti`; header panel: `eval "document.querySelector('details-modal.header__search summary').click(); const i=[...document.querySelectorAll('.search-modal .search__input')].find(e=>e.offsetParent); i.focus(); i.value='piatti'; i.dispatchEvent(new Event('input',{bubbles:true}))"`, then `wait 3000` (the modal is in the DOM twice; `offsetParent` picks the visible one). Leave `value` empty to see the shortcuts | `sections/main-search.liquid`, `snippets/header-search.liquid`, `snippets/search-shortcuts.liquid`; predictive: `sections/predictive-search.liquid`, `assets/component-predictive-search.css` |
| Blog index | `/blogs/apparecchiare-con-stile` | `sections/main-blog.liquid` |
| Article | `/blogs/regalare-per-stupire/cosa-regalare-ai-genitori-per-natale` | `sections/main-article.liquid` |
| Generic page | `/pages/i-nostri-brand` | `sections/main-page.liquid` |
| Contact form | `/pages/i-nostri-brand?view=contact` | `sections/contact-form.liquid` |
| 404 | `/this-does-not-exist` | `templates/404.json` (the `main-404` section is **disabled**; a rich-text block replaces it) |
| Login | `/account/login` | `sections/main-login.liquid`, `assets/customer.css` |
| Account, order, addresses | `/account` (logged in, see above) | `sections/main-account.liquid`, `main-order.liquid`, `main-addresses.liquid`, `assets/section-customer-account.css` |
| Disclosures feature | product & cart pages | `snippets/product-disclosures.liquid`, `snippets/cart-disclosure-indicator.liquid`, `assets/component-disclosures.css` |

### The `?view=` trick

Suffixed templates render on **any** resource of that type via `?view=`:

```
/collections/<any-collection>?view=vetrina          → templates/collection.vetrina.json
/products/<any-product>?view=bone-china             → templates/product.bone-china.json
/pages/<any-page>?view=contact                      → templates/page.contact.json
```

This works through the dev proxy, so you can check any of the 44 collection
templates, 15 page templates and 8 article templates **without knowing which
resource it's assigned to in the admin.** This is the fastest way to review
merchandised layouts.

### Real handles to deep-link to

Products: `seletti-hybrid-tazze-da-te` (variants, long description, specs), `bitossi-home-guest-piatto-pizza-mamma-mia`,
`brandani-calipso-mug-set-2-pz-stoneware`, `1518-seletti-hybrid-vaso-melania`,
`5074-seletti-my-moon-lamp-lampada-seduta-indoor-outdoor`,
`joseph-joseph-ceppo-coltelli-con-forbici`, `brabantia-appendiabiti-linn`

Options selector (D25): `2465-seletti-kintsugi-piatto-piano-piccolo` (linked products plus variants),
`vanilla-fly-cuscino-velluto-retro-velluto-arctic-dusk` (over 12 linked, "Mostra tutte"), `4177-knindustrie-700-posto-tavola-set-4-posate`
(text chips with prices). `5430-seletti-diesel-piatti-classic-on-acid` has "Completa con", the easiest way to reach the quick-add popup:
most collection pages show no quick-add button.

Collections: `cucina-e-tavola-piatti`, `cucina-e-tavola-bicchieri-e-calici`,
`cucina-e-tavola-posate`, `seletti`, `brandani`, `knindustrie`, `bitossi-home`,
`offerte-e-promo`, `idee-regalo-natale`, `vetro-borosilicato`

Pages: `i-nostri-brand`, `iscrizione`, `pagamenti`, `natale`,
`la-tavola-di-natale`, `bomboniere-brandani`

Blogs: `apparecchiare-con-stile`, `regalare-per-stupire`, `blog`

Navigation menus live in the Shopify admin, not this repo — but the dev server
renders the real ones, so nav looks correct locally.

---

## 6. Other scripts

| Script | What it does | Touches the store? |
| --- | --- | --- |
| `npm run dev` | hot-reloading preview on this checkout's hidden dev theme | hidden dev theme only |
| `npm run wt -- new\|list\|rm <name>` | create, list, remove worktrees | no |
| `npm run wt:init` | symlink `node_modules` and `.env` into a worktree | no |
| `npm run shot` | screenshot a page for review | no |
| `npm run browser` | drive the browser directly | no |
| `npm run browser:setup` | download Chrome for Testing (once per machine) | no |
| `npm run check` | Theme Check lint (same as CI) | no |
| `npm run check:fix` | Theme Check with `--auto-correct` | no |
| `npm run preview` | shareable preview link for a human | adds an **unpublished** theme |
| `npm run push` | upload to a new unpublished theme | adds an **unpublished** theme |
| `npm run pull` | **overwrites local files** with the live theme | read-only on the store |
| `npm run pull:settings` | pull only `config/` and `templates/` | read-only on the store |
| `npm run themes` | list the store's themes with IDs | read-only |
| `npm run shopify -- <args>` | escape hatch to the local CLI | depends |

`npm run pull` overwrites the working tree — **confirm with the user before
running it**, especially if the tree is dirty.

No script publishes to live. That is deliberate — see
[ARCHITECTURE.md D12](ARCHITECTURE.md#d12--local-tooling-can-never-publish-to-live).

The `.env not found. Continuing without it.` notice on every script is expected
when no `.env` exists.
