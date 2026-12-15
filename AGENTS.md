# Working on this repo

Instructions for AI coding agents. Humans are welcome to read it too — it's just
the project's operating manual.

Claude Code users: [`CLAUDE.md`](CLAUDE.md) adds a few Claude-specific notes on
top of this file.

---

## What this is

The Shopify theme for **unicoemultiplo.com** (store `a1cd90-81.myshopify.com`), a
fork of [Dawn](https://github.com/Shopify/dawn) 15.5.0. Italian storefront,
~2 600 products.

Plain Liquid + CSS + JS. **No build step, no bundler, no preprocessor** — files
upload to Shopify as-is. All tooling is local to this repo; run `npm install`
once in the main checkout after cloning.

Three docs, in the order you'll want them:

| | |
| --- | --- |
| **[`docs/PREVIEW.md`](docs/PREVIEW.md)** | How to run and *see* the theme. Start here for any visual work. |
| **[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)** | Why the theme is built this way. Read before structural changes. |
| **[`docs/IMAGES.md`](docs/IMAGES.md)** | Runbook for `npm run images`: upscaling product photos and publishing them to the shop. |
| **[`README.md`](README.md)** | Upstream Dawn's readme, kept unmodified on purpose. Not about this store. |

---

## Rules

**PRs go to `unicomultiplo/dawn`, never to `Shopify/dawn`.** This repo is a fork;
`upstream` is fetch-only. Always pass `--repo` explicitly — with two remotes,
`gh` can resolve an omitted default to the public upstream, and once did:

```sh
gh pr create --repo unicomultiplo/dawn --base main --head <branch> ...
```

A committed `PreToolUse` hook blocks the unsafe forms, and `npm install` pins
`gh`'s default repo and disables pushing to `upstream`. Fetching and diffing
upstream stays allowed — Dawn syncs need it. See
[ARCHITECTURE.md D14](docs/ARCHITECTURE.md#d14--upstream-is-fetch-only-prs-go-to-unicomultiplodawn).

**Never publish to live.** No npm script publishes the *theme*, deliberately.
Publishing happens in the Shopify admin, or via an explicit
`npm run shopify -- theme push -e production --theme <id>` — and only after
confirming with the user. `npm run dev` and `npm run push` are safe: `dev` uses one
hidden development theme per checkout, `push` an unpublished theme.
**Product sizes, capacity, material or designer wrong or missing?** Use `npm run specs`; read
[D22](docs/ARCHITECTURE.md#d22--product-spec-fields-are-filled-from-the-descriptions) first.
**Ask the user before every `npm run specs -- apply|restore --confirm`**: it writes to the live shop.

The one script that can change the live shop is `npm run images`, and only with
`--confirm`: `images publish [product]` replaces product image files, `images
restore <product>` puts the originals back. Both print what they would change when
run without the flag. Read [`docs/IMAGES.md`](docs/IMAGES.md) before using it.
**Ask the user before every `--confirm` run**, each time — a previous yes doesn't
carry over ([D21](docs/ARCHITECTURE.md#d21--product-images-are-upscaled-locally-originals-kept-in-a-private-repo)).

**Connecting two products?** Versions of one product: a GLO group. Products that go well together: Shopify complementary
products ("Completa con"). A discount for buying both: a Shopify automatic discount. Never a GLO bundle, and never turn
GLO's app embed on ([D26](docs/ARCHITECTURE.md#d26--which-tool-connects-two-products)).

**`npm run pull` overwrites local files** with whatever is on the live theme.
Confirm before running it, especially on a dirty tree.

**Shogun, GemPages and PageFly are not used.** Their files (`snippets/shogun-*`,
`layout/theme.gem*`, `layout/theme.shogun.landing`) are leftovers. Don't build on them
([D2](docs/ARCHITECTURE.md#d2--shogun-leftovers-no-longer-used)).

**Run `theme dev` only through `npm run dev`.** With `--theme <id>` and no TTY (always
the case for agents) the CLI skips its live-theme confirmation and writes straight
to the live theme; `npm run dev` refuses any theme that isn't a development theme.

**Don't reformat Dawn files you aren't otherwise changing.** 34 files already
differ from upstream by whitespace alone, and each one is a permanent merge
conflict for zero gain. Turn off format-on-save for vendored files. See
[ARCHITECTURE.md D11](docs/ARCHITECTURE.md#d11-dont-reformat-vendored-dawn-files).

**Add new UI copy to both `locales/en.default.json` and `locales/it.json`**, or
the Italian storefront falls back to English and `npm run check` flags it.

**Run `npm run check` before you finish.** It's Theme Check, and it's what CI
runs on every push.

**Join, don't duplicate.** Before writing a style, snippet or script, look for one that already does the job (the product page's `.text-toggle` text link, the `products.product.trust.*` strings). If it fits, reuse it; if it lives in a page-only file, move it to a shared one (`assets/base.css`, a snippet) rather than copying it. Keep two versions only when they behave differently, and say why in a comment. Dawn's own styles stay where they are: load their `component-*.css` in the new section instead of moving rules out (D11).

**Chrome UI uses `<span>`, not `<h2>`/`<h3>`.** Deliberate SEO convention — see
[ARCHITECTURE.md D3](docs/ARCHITECTURE.md#d3--seo-heading-hierarchy-chrome-uses-span-not-h2h3).

**Decisions ship in the PR that makes them.** Record each durable decision in that same PR: storefront look in
`DESIGN.md` (Layout, Do's and Don'ts), code or structure in `docs/ARCHITECTURE.md` §2 as a `D<n>`, and a result
the user corrected as the rule that would have prevented it. List them in the PR under "Decisions". Merging
approves them: later work follows them, and changing one means editing it in place in a PR that says so. Read
`DESIGN.md` before visual work and ARCHITECTURE §2 before structural work.

**Theme-editor files change under you.** `config/`, `templates/*.json` and
`sections/*-group.json` are written by merchants in the Shopify admin and land
here as commits titled `Update from Shopify for theme Main`. Treat them as
merchandising data, not code.

---

## Doing visual work

The short version — full detail in [`docs/PREVIEW.md`](docs/PREVIEW.md):

```sh
npm run dev                                   # background it; wait for the 127.0.0.1:<port> line
npm run shot -- /products/seletti-hybrid-tazze-da-te    # writes a PNG, prints the path
```

Each checkout has its own port and browser session (main: 9292); `node scripts/checkout.mjs`
prints them, and `shot`/`browser` use them automatically. The first `dev` in a
checkout uploads the whole theme (~1–2 min); later starts only sync diffs.

Then **look at the PNG**, edit, and re-run `npm run shot`. Liquid/CSS/JS hot-reload;
no restart needed. Add `--mobile`, `--full`, or `--dark` as needed.

Don't claim a design change works because the code looks right. Screenshot it.

**On auth:** just run `npm run dev`. If it prints a `User verification code` and an
`accounts.shopify.com/activate-with-code` link, give the link to the user; it
continues once approved ([details](docs/PREVIEW.md#auth)). Meanwhile
`npm run shot -- <path> --live` inspects the published site.

---

## Parallel work / worktrees

- `npm run wt -- new <name>` creates `../shopify-theme.worktrees/<name>` from `origin/main`,
  with `node_modules` and `.env` symlinked from the main checkout. Never `npm install` in a worktree.
- Worktrees made by other tools (Claude `EnterWorktree`, Paseo): run `npm run wt:init` once.
  In a Paseo worktree (under `~/.paseo/`), `npm run check` reports 2 `ContentForHeaderModification` errors on the
  ignored `snippets/shogun-content-handler.liquid`: `.theme-check.yml` ignores don't match there. Those two are the
  only accepted difference from CI; any other error is real.
- Then `npm run dev` there: own hidden dev theme, own port, own browser session.
- `npm run wt -- list`; `npm run wt -- rm <name>` (git refuses dirty trees; the branch is kept).
- Details: [PREVIEW.md](docs/PREVIEW.md#worktrees), [ARCHITECTURE.md D15](docs/ARCHITECTURE.md#d15--one-hidden-development-theme-per-checkout).

---

## Keeping the docs alive

**These docs are meant to be edited by you, without being asked.**

The point of writing them down was so that nobody has to re-derive the same thing
twice. That only holds if you fold what you learn back in.

**When any of these happen, update the docs in the same change:**

| You discovered… | Update |
| --- | --- |
| a faster/more reliable way to preview, screenshot, or debug something | `docs/PREVIEW.md` — **replace** the old instruction, don't append an alternative |
| a documented command that no longer works, or a wrong URL / handle / file path | wherever it appears — fix it, don't work around it |
| a design decision, convention, or constraint that isn't written down | `docs/ARCHITECTURE.md` §2 as a new `D<n>` entry |
| a decision was reversed or superseded | edit that `D<n>` in place; say what changed and why |
| new dead code, drift, or a latent bug you're not fixing now | `docs/ARCHITECTURE.md` §3 |
| you fixed something listed in §3 | delete the entry |
| a rule an agent should always follow | the [Rules](#rules) section above |
| a gotcha that cost you more than a few minutes | the closest relevant section |

**How to do it well:**

- Write the *conclusion*, not the investigation. "Use X because Y fails on Z" —
  not a narrative of how you found out.
- Prefer replacing over accumulating. A doc with two competing methods is worse
  than one with a single method that works.
- Verify before you write. These files are load-bearing for future agents; a
  confidently wrong line costs more than a missing one. Run the command.
- Don't log routine work here. This is for durable facts, not a changelog.
- Mention doc updates in your summary so the user can see what you changed.

If you're unsure whether something belongs: would the next agent waste time
without it? Then write it down.
