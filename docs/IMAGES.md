# Upscaling product images

`npm run images` raises low-resolution product photos with Real-ESRGAN running on
this machine, keeps every original restorable, and replaces the files in the shop.

Why it exists and the decisions behind it:
[ARCHITECTURE D21](ARCHITECTURE.md#d21--product-images-are-upscaled-locally-originals-kept-in-a-private-repo).
This file is the runbook.

---

## The rule that matters

**`publish` and `restore` with `--confirm` write to the live shop. Ask the user
before every single run and show them the list first.** A yes for one batch is not
a yes for the next one. Everything else — `backup`, `prepare`, `review` — only
reads the shop, so it needs no permission.

Run them without `--confirm` first: they print exactly what they would change and
write nothing.

---

## Before you can run it

1. **The private backup repo** must be cloned next to this checkout:

   ```sh
   gh repo clone unicomultiplo/store-backups ~/Projects/store-backups
   ```

   Originals, the manifest and the upscaled candidates live there. **This theme
   repo is public — none of that belongs in it.**

2. **A Shopify login** with the two scopes it needs:

   ```sh
   npm run shopify -- store auth --store a1cd90-81.myshopify.com --scopes read_products,write_files
   ```

   It opens a browser **on this PC** and the token lasts about a day. If the user
   is not at the PC, see [D22](ARCHITECTURE.md#d23--shopify-store-auth-can-be-completed-from-a-phone) —
   it can be completed from a phone.

3. **`sharp`** — already a dev dependency. In a worktree run `npm run wt:init`,
   never `npm install`.

The upscaler binary and the 33 MB model download themselves on first run, into
`~/.cache/uem-images/`, and are checked against pinned SHA-256.

---

## The four commands

```sh
npm run images -- backup <collection>     # save every original first. Safe.
npm run images -- prepare <collection>    # upscale the next 25. Safe.
npm run images -- review                  # phone page, before/after. Safe.
npm run images -- publish [product]       # lists; writes only with --confirm
npm run images -- restore <product|image>... # lists; writes only with --confirm
```

`restore` takes product handles or single images, several per run. An image is the
number its files in `originals/` and `out/` start with: restore one photo instead
of the whole product when only that photo came out wrong.

A normal run through a collection:

```sh
npm run images -- backup idee-regalo-natale        # once, all originals
for i in $(seq 1 30); do \
  out=$(node scripts/images.mjs prepare idee-regalo-natale 2>&1); echo "$out" | tail -2; \
  echo "$out" | grep -q 'nothing left' && break; done
npm run images -- publish                          # show the user this list
# ask the user, then:
npm run images -- publish --confirm
```

`backup` and `prepare` cover **every** image of every ACTIVE product in the
collection, main images first. `prepare` does 25 at a time, so loop it.

### review

Serves a one-column before/after page bound to the Tailscale address only
(`tailscale ip -4`), port 8787. Give the user the URL; they tap Approva / Scarta
and it saves on every tap. **Never bind it to `0.0.0.0`** — high ports are open to
the Wi-Fi and these are the shop's own files. Don't touch the existing
`tailscale serve` config either.

Review is optional: `publish` takes anything prepared that wasn't rejected or
skipped. The shop owner decides per batch whether to look. Marked images come
first, and `publish` says how many of them nobody has approved.

---

## What it refuses to touch

Reported, never silently dropped:

| Skipped | Why |
| --- | --- |
| HEIF / AVIF | the upscaler can't read them |
| GIF | same, and animation would be lost |
| transparent PNG/WebP | the upscaler flattens alpha, inventing a background |
| images ≥ 1000px wide | already big enough for the theme's `srcset` |
| products with > 100 images | prints a note naming the product |

---

## Reading the manifest

`~/Projects/store-backups/manifest.json`, keyed by Shopify media ID
(`gid://shopify/MediaImage/<n>`). It is the source of truth for what happened —
progress during a long run is readable from here, which is more reliable than
watching stdout.

| Status | Means |
| --- | --- |
| `backed-up` | original saved, not yet upscaled |
| `ready` | upscaled, waiting to be published |
| `approved` / `rejected` | the user tapped it in `review` |
| `published` | live in the shop; `liveSha` is the hash now serving |
| `restored` | put back to the original on purpose — `publish` skips these |
| `skipped` | see `reason` |

```sh
python3 -c "
import json,collections
m=json.load(open('$HOME/Projects/store-backups/manifest.json'))
print(dict(collections.Counter(e['status'] for e in m.values())))"
```

---

## Traps that cost real time

- **`fileStatus` does not tell you an update landed.** It stays `READY` until
  Shopify *starts* processing, so polling it right after `fileUpdate` passes
  instantly and reads the OLD bytes. Wait until the bytes at `originalSource.url`
  hash to what you uploaded. This recorded 50 wrong hashes before it was caught.
- **Use `fetch` against the Admin API, not `shopify store execute`.** Each CLI
  call costs ~2s of process start and one image needs four of them. The tool
  already does this; don't reintroduce the CLI for speed-sensitive paths.
- **Give the upscaler a directory, not one file.** It reloads the 33 MB model on
  every invocation: ~1.3s per image instead of ~2.7s, byte-identical output.
- **Media IDs contain slashes.** `gid://shopify/MediaImage/<n>` cannot go in a
  filename or a URL path — use the trailing number.
- **Never take source bytes from a public CDN URL.** They are re-encoded, so a
  backup made from one is not what was uploaded and a restore would not be
  byte-identical. Always `MediaImage.originalSource`.
- **Look at what `prepare` marks, and at all fabric and metal mesh.** It marks an
  image (`← look at this one`, `⚠ DA CONTROLLARE` in `review`) when the upscale lost
  the original's fine texture or drew a different one: rug pile, cork, leather grain,
  knit, mesh backings. Most marked images are fine, and faint linen weave, fine pot
  mesh and the Seletti chameleon's scales score zero, so check those by eye anyway.
  Glass, ceramics, lettering and printed decoration come out well.
- **`originalSource` URLs are signed for 5 minutes.** Fetch them right before
  downloading; `backup` re-reads them per 50 images.
- **If `publish` stops partway, run it again** (ask first, as always): it does only
  what is left. Dropped connections are retried 5 times before it gives up.
- **Don't pipe a long run through `tail`** — it buffers everything until the end
  and the output file looks empty. Read the manifest instead.

---

## State as of 2026-12-15

**Done:** `idee-regalo-natale` (833 images live), `bitossi-home` and `brandani`
(1 086), `seletti` (1 444). Every published file was checked byte-exact.

Deliberately still low-res: 30 unsupported files (transparent, GIF), 93 `rejected`
where upscaling did damage (linens, rugs, cork, bag leather, the chameleon lamps),
and 20 `restored`: one from the first end-to-end test, and 19 from the first two
batches that the texture check marked and a look confirmed (throws, speckled
glazes, sponges, matt plastic, one mesh). Every marked image of the earlier batches
has now been looked at.

**Prepared next:** `brabantia` and `knindustrie`, 1 352 images `ready`, 161 of them
marked.

**Unsettled:** whether Google counts plain upscaling as AI-generated and wants the
IPTC tag. It now applies to 3 344 live images.
