# Unico e Multiplo — Shopify theme

@AGENTS.md

That is the operating manual for this repo; everything in it applies to you. Then, as needed:

- [`docs/PREVIEW.md`](docs/PREVIEW.md) — running the theme and seeing your changes
- [`docs/IMAGES.md`](docs/IMAGES.md) — upscaling product images (`npm run images`)
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — why the theme is built this way

This file only covers things specific to Claude Code.

---

## Working visually

`npm run shot` writes a PNG and prints its path. **Use the Read tool on that
path** — you can see images directly, so a screenshot is a real check, not a
formality. Do this before reporting that a design change works.

```sh
npm run dev                                   # run_in_background: true
npm run shot -- /products/seletti-hybrid-tazze-da-te    # then Read the PNG it prints
```

Start `npm run dev` with `run_in_background: true` and wait for the
`127.0.0.1:<port>` line before browsing (`node scripts/checkout.mjs` prints the
port). The first start uploads the whole theme (~1–2 min). Don't foreground it — it
never exits.

For an iterative design task, make several edits, then take one screenshot, rather
than screenshotting after every line. Hot reload means the server keeps up.

## Worktrees

`npm run wt -- new <name>` makes one with `node_modules` and `.env` symlinked. After
`EnterWorktree` (it uses `.claude/worktrees/`), run `npm run wt:init` instead. Then
`npm run dev` there; never `npm install`.

## Parallelism

`sections/`, `snippets/` and `assets/` are largely independent — separate files,
no shared build. Fanning subagents out across unrelated sections works well.
`assets/base.css`, `layout/theme.liquid` and `templates/*.json` are the shared
files; serialize edits to those.

## Doc upkeep

[`AGENTS.md`](AGENTS.md#keeping-the-docs-alive) asks you to fold what you learn
back into these files without being prompted. A `Stop` hook in
`.claude/settings.json` reminds you at the end of each turn — treat it as a
prompt to check, not an instruction to always write something. Most turns need no
doc change; the ones that discover a better method, a stale command, or an
undocumented constraint do.

## Permissions

`npm run shot`, `npm run browser` and `npm run check` are safe. `npm run dev` writes
a hidden development theme on the production store (never live), so it is safe too.
`npm run pull`, `npm run push`, `npm run preview` and anything with `theme push`
need confirmation from the user first.

`npm run specs` is safe (reads the shop). `npm run specs -- apply --confirm` and `restore --confirm`
**write to the live shop**: run without `--confirm`, show the list, get a yes for that run.

`npm run images -- backup|prepare|review` is safe: it only reads the shop and writes
to the private backup repo ([runbook](docs/IMAGES.md)). `npm run images -- publish --confirm` and
`npm run images -- restore <product> --confirm` **replace files in the live shop** —
run them without `--confirm` first, show the user the list, and get an explicit yes
for that run. Never carry a yes over to the next batch.
