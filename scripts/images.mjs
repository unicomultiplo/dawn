#!/usr/bin/env node
// Upscale low-resolution product images, approve each one by eye, publish.
//
//   npm run images -- backup idee-regalo-natale    # save every original first
//   npm run images -- prepare idee-regalo-natale   # next 25: back up + upscale
//   npm run images -- review                       # phone page, before/after
//   npm run images -- publish [product] [--confirm]  # lists, then writes
//   npm run images -- restore <product|image>... [--confirm]
//
// `publish` and `restore` without --confirm only list what they would change.
// Ask the user before every --confirm run: those write to the live shop.
//
// This repo is PUBLIC. Originals and the manifest live in the private repo
// beside it (`store-backups`); nothing from the shop is stored here.

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import sharp from 'sharp';
import { mainRoot } from './checkout.mjs';

const STORE = 'a1cd90-81.myshopify.com';
const BACKUP = join(dirname(mainRoot), 'store-backups');
const CACHE = join(homedir(), '.cache/uem-images');
const BATCH = 25;
const LOW_RES = 1000; // a main image narrower than this is worth upscaling
const WIDTH = 1500; // target width after upscaling
const BLUR = 12; // px: below this frequency the original's colour wins
// Above either share, prepare marks the image for a look. A mark is not a
// rejection: most marked images are fine, and faint linen weave and pot mesh
// score zero, so fabric and mesh still need a look either way.
const TEXTURE_LOST = 0.04;
const TEXTURE_INVENTED = 0.015;

// Pinned downloads. Both SHA-256 are published by the release; the model's own
// hash is the one measured from Upscayl's `upscayl-standard-4x.bin`.
const UPSCAYL_ZIP = 'upscayl-bin-20251207-174704-linux.zip';
const MODEL_ZIP = 'realesrgan-ncnn-vulkan-20220424-ubuntu.zip';
const DOWNLOADS = {
  [UPSCAYL_ZIP]: [
    `https://github.com/upscayl/upscayl-ncnn/releases/download/20251207-174704/${UPSCAYL_ZIP}`,
    'a9fab3c770b62f2b7a35d8d6d61eb4e8b3aef79128b665c919d080b85a2292f2',
  ],
  [MODEL_ZIP]: [
    `https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.5.0/${MODEL_ZIP}`,
    'e5aa6eb131234b87c0c51f82b89390f5e3e642b7b70f2b9bbe95b6a285a40c96',
  ],
};
const MODEL_SHA = '713ee713b0353afaa27976f0563a64a5043bd70b9bd8936c2e26e25ebcdbcddf';

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
const mimeOf = (f) => (/\.png$/i.test(f) ? 'image/png' : /\.webp$/i.test(f) ? 'image/webp' : 'image/jpeg');
const die = (msg) => {
  console.error(`✗ ${msg}`);
  process.exit(1);
};

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 28, ...opts });
  if (r.status !== 0) throw new Error(`${cmd} failed:\n${r.stderr || r.stdout}`);
  return r.stdout ?? '';
}

// ---------------------------------------------------------------- manifest

const manifestPath = () => join(BACKUP, 'manifest.json');

function loadManifest() {
  if (!existsSync(BACKUP)) die(`no backup repo at ${BACKUP} — clone unicomultiplo/store-backups there first`);
  return existsSync(manifestPath()) ? JSON.parse(readFileSync(manifestPath(), 'utf8')) : {};
}

/** Atomic: the review server rewrites this on every tap. */
function saveManifest(m) {
  const tmp = `${manifestPath()}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(m, null, 2)}\n`);
  renameSync(tmp, manifestPath());
}

// Media ids are `gid://shopify/MediaImage/<n>`; only the number is filename-safe.
const shortId = (id) => id.split('/').pop();
const originalPath = (id, e) => join(BACKUP, 'originals', `${shortId(id)}-${e.filename}`);
const outputPath = (id, e) => join(BACKUP, 'out', `${shortId(id)}-${e.filename}`);

// ------------------------------------------------------------------ admin

const CLI_LOGIN = join(homedir(), '.config/shopify-cli-store-nodejs/config.json');
const API = '2025-10';
const CONCURRENCY = 4; // parallel writes; Shopify throttles well before this hurts

/**
 * The online token `shopify store auth` saved. Talking to the Admin API over
 * fetch instead of spawning the CLI is ~10x faster: each CLI call costs ~2s of
 * process start, and a single image needs four of them.
 */
function storeToken() {
  if (!existsSync(CLI_LOGIN)) die(`not logged in — run:  npm run shopify -- store auth --store ${STORE} --scopes read_products,write_files`);
  // The CLI's config store splits keys on dots, so the store domain is buried
  // one object per dot. Find the session by its own `store` field instead.
  const found = [];
  (function walk(o) {
    if (!o || typeof o !== 'object') return;
    if (o.accessToken && o.store === STORE) found.push(o);
    else Object.values(o).forEach(walk);
  })(JSON.parse(readFileSync(CLI_LOGIN, 'utf8')));
  const session = found.sort((a, b) => new Date(b.expiresAt) - new Date(a.expiresAt))[0];
  if (!session) die(`no stored login for ${STORE} — run store auth again`);
  if (new Date(session.expiresAt) <= new Date()) die(`the login expired at ${session.expiresAt} — run store auth again`);
  return session.accessToken;
}
let TOKEN;

/** Retry when the network drops. fetch raises TypeError for that; HTTP and API errors still fail at once. */
async function retry(fn) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (!(err instanceof TypeError) || attempt > 5) throw err;
      console.log(`  network error (${err.cause?.code ?? err.message}), retry ${attempt}/5`);
      await new Promise((r) => setTimeout(r, 2000 * attempt));
    }
  }
}

/** Admin GraphQL. userErrors never raise an HTTP error, so check them here. */
async function gql(query, variables = {}) {
  TOKEN ??= storeToken();
  for (let attempt = 0; ; attempt++) {
    const [res, body] = await retry(async () => {
      const r = await fetch(`https://${STORE}/admin/api/${API}/graphql.json`, {
        method: 'POST',
        headers: { 'X-Shopify-Access-Token': TOKEN, 'content-type': 'application/json' },
        body: JSON.stringify({ query, variables }),
      });
      const text = await r.text();
      try {
        return [r, JSON.parse(text)];
      } catch {
        return [r, { errors: `${r.status} ${r.statusText}` }];
      }
    });
    // The cost bucket refills over time, so a throttled call is worth retrying.
    const throttled = JSON.stringify(body.errors ?? '').includes('THROTTLED') || res.status === 429;
    if (throttled && attempt < 5) {
      await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
      continue;
    }
    if (body.errors) throw new Error(`GraphQL: ${JSON.stringify(body.errors)}`);
    const errs = JSON.stringify(body.data).match(/"userErrors":\[[^\]]+\]/g);
    if (errs) throw new Error(`userErrors: ${errs.join(' ')}`);
    return body.data;
  }
}

/** Run `fn` over `items`, `limit` at a time; stop starting new ones on failure. */
async function mapLimit(items, limit, fn) {
  let next = 0;
  let failed = null;
  const worker = async () => {
    while (!failed) {
      const i = next++;
      if (i >= items.length) return;
      try {
        await fn(items[i], i);
      } catch (err) {
        failed ??= err;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  if (failed) throw failed;
}

const MEDIA_CAP = 100; // images per product; anything beyond is reported, not silently dropped

const Q_PRODUCTS = `query($id:ID!,$cursor:String){collection(id:$id){products(first:50,after:$cursor){
  pageInfo{hasNextPage endCursor}
  nodes{handle status featuredMedia{... on MediaImage{id}}
   media(first:${MEDIA_CAP}){pageInfo{hasNextPage} nodes{... on MediaImage{id image{width height} originalSource{url}}}}}}}}`;

/** Every image of every ACTIVE product in the collection, main images first. */
async function collectionMedia(handle) {
  const found = await gql(`query($q:String!){collections(first:1,query:$q){nodes{id handle}}}`, { q: `handle:${handle}` });
  const col = found.collections.nodes[0];
  if (!col) die(`no collection with handle "${handle}"`);
  const out = [];
  let cursor = null;
  for (;;) {
    const page = (await gql(Q_PRODUCTS, { id: col.id, cursor })).collection.products;
    for (const p of page.nodes) {
      if (p.status !== 'ACTIVE') continue;
      if (p.media.pageInfo.hasNextPage) console.log(`  note: ${p.handle} has more than ${MEDIA_CAP} images; the rest are not covered`);
      for (const m of p.media.nodes) {
        if (m?.id && m.image) out.push({ ...m, handle: p.handle, isMain: m.id === p.featuredMedia?.id });
      }
    }
    if (!page.pageInfo.hasNextPage) break;
    cursor = page.pageInfo.endCursor;
  }
  // Main images are what a shopper sees in the grid, so they go first.
  return out.sort((a, b) => Number(b.isMain) - Number(a.isMain));
}

function fetchBytes(url) {
  return retry(async () => {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`);
    return Buffer.from(await res.arrayBuffer());
  });
}

// --------------------------------------------------------------- upscaling

async function ensureTools() {
  const bin = join(CACHE, UPSCAYL_ZIP.replace('.zip', ''), 'upscayl-bin');
  const models = join(CACHE, 'models');
  if (existsSync(bin) && existsSync(join(models, 'realesrgan-x4plus.bin'))) return { bin, models };
  mkdirSync(join(CACHE, 'dl'), { recursive: true });
  for (const [name, [url, want]] of Object.entries(DOWNLOADS)) {
    const zip = join(CACHE, 'dl', name);
    if (!existsSync(zip) || sha256(readFileSync(zip)) !== want) {
      console.log(`  downloading ${name}`);
      writeFileSync(zip, await fetchBytes(url));
      if (sha256(readFileSync(zip)) !== want) die(`${name}: SHA-256 mismatch, refusing to use it`);
    }
  }
  run('unzip', ['-q', '-o', join(CACHE, 'dl', UPSCAYL_ZIP), '-d', CACHE]);
  run('unzip', ['-q', '-o', '-j', join(CACHE, 'dl', MODEL_ZIP), 'models/realesrgan-x4plus.*', '-d', models]);
  if (sha256(readFileSync(join(models, 'realesrgan-x4plus.bin'))) !== MODEL_SHA) die('model: SHA-256 mismatch');
  return { bin, models };
}

/** Upscaled detail over the original's colour: the model shifts pale hues. */
async function restoreColour(upBuf, refBuf, width, height) {
  const fit = (b, blur) => {
    const img = sharp(b).resize(width, height, { fit: 'fill' });
    return (blur ? img.blur(BLUR) : img).raw().toBuffer();
  };
  const [detail, detailLow, refLow] = await Promise.all([fit(upBuf), fit(upBuf, true), fit(refBuf, true)]);
  const out = Buffer.allocUnsafe(detail.length);
  for (let i = 0; i < detail.length; i++) {
    const v = detail[i] - detailLow[i] + refLow[i];
    out[i] = v < 0 ? 0 : v > 255 ? 255 : v;
  }
  return sharp(out, { raw: { width, height, channels: 3 } });
}

const PATCH = 32;

/**
 * Share of 32px patches where the upscale lost the original's fine texture, or
 * drew a different one. Linen, cork, rug pile and mesh fail this way; colour and
 * shape checks can't see it.
 */
async function textureScore(reference, output) {
  const { width, height } = await sharp(reference).metadata();
  const grey = (src, blur) => {
    const img = sharp(src).resize(width, height, { fit: 'fill' }).greyscale();
    return (blur ? img.blur(1.5) : img).raw().toBuffer();
  };
  const [o, oLow, u, uLow] = await Promise.all([grey(reference), grey(reference, true), grey(output), grey(output, true)]);
  let lost = 0;
  let invented = 0;
  let n = 0;
  for (let y = 0; y + PATCH <= height; y += PATCH) {
    for (let x = 0; x + PATCH <= width; x += PATCH) {
      let eo = 0;
      let eu = 0;
      let both = 0;
      for (let j = 0; j < PATCH; j++) {
        for (let i = 0; i < PATCH; i++) {
          const k = (y + j) * width + x + i;
          const a = o[k] - oLow[k];
          const b = u[k] - uLow[k];
          eo += a * a;
          eu += b * b;
          both += a * b;
        }
      }
      const area = PATCH * PATCH;
      n++;
      if (eo > 4 * area && eu < eo * 0.35) lost++;
      else if (eo > 9 * area && eu > 9 * area && both / Math.sqrt(eo * eu) < 0.6) invented++;
    }
  }
  return { lost: lost / (n || 1), invented: invented / (n || 1) };
}

const SKIP = new Set(['gif', 'avif', 'heif']);

/** Upright sRGB PNG for the upscaler, which is also the colour reference. */
async function normalise(origBuf, dest) {
  const meta = await sharp(origBuf).metadata();
  if (SKIP.has(meta.format)) return { skip: meta.format };
  if (meta.hasAlpha && !(await sharp(origBuf).stats()).isOpaque) return { skip: 'transparent' };
  // The upscaler ignores EXIF and ICC, so normalise first; the reference has to
  // be in the same orientation as the output for the colour merge to line up.
  await sharp(origBuf).rotate().removeAlpha().toColourspace('srgb').png().toFile(dest);
  return { format: meta.format };
}

/** Fit to WIDTH, put the original's colour back, encode in the source format. */
async function finish(upscaled, reference, format) {
  const upBuf = await sharp(upscaled).resize({ width: WIDTH, withoutEnlargement: true }).png().toBuffer();
  const { width, height } = await sharp(upBuf).metadata();
  const merged = await restoreColour(upBuf, readFileSync(reference), width, height);
  const buffer = await (format === 'jpeg'
    ? merged.jpeg({ quality: 90, chromaSubsampling: '4:4:4' }).toBuffer()
    : format === 'webp'
      ? merged.webp({ quality: 92 }).toBuffer()
      : merged.png({ compressionLevel: 9 }).toBuffer());
  return { buffer, width };
}

// -------------------------------------------------------- backup / prepare

/** Low-res main images of a collection, one entry per media id. */
async function lowResMedia(handle, m) {
  // One media file can be the main image of several products, so collect the
  // handles per media id: `restore` has to name every product it affects.
  const byMedia = new Map();
  for (const x of await collectionMedia(handle)) {
    if (byMedia.has(x.id)) byMedia.get(x.id).handles.push(x.handle);
    else byMedia.set(x.id, { ...x, handles: [x.handle] });
  }
  for (const [id, x] of byMedia) {
    if (m[id]) m[id] = { ...m[id], products: [...new Set([...m[id].products, ...x.handles])] };
  }
  return [...byMedia.values()].filter((x) => x.image.width < LOW_RES && x.originalSource?.url);
}

/** The untouched uploaded file, saved and recorded. Returns its bytes. */
async function backupOne(media, m) {
  const filename = decodeURIComponent(new URL(media.originalSource.url).pathname.split('/').pop());
  const entry = m[media.id] ?? { products: media.handles, filename, status: 'backed-up', backedUpAt: new Date().toISOString() };
  const orig = await fetchBytes(media.originalSource.url);
  entry.originalSha ??= sha256(orig);
  // Never overwrite a backup: the first copy taken is the one to restore.
  if (!existsSync(originalPath(media.id, entry))) writeFileSync(originalPath(media.id, entry), orig);
  m[media.id] = entry;
  return orig;
}

const Q_SOURCES = `query($ids:[ID!]!){nodes(ids:$ids){... on MediaImage{originalSource{url}}}}`;

async function backup(handle) {
  const m = loadManifest();
  mkdirSync(join(BACKUP, 'originals'), { recursive: true });
  const todo = (await lowResMedia(handle, m)).filter((x) => !m[x.id]?.originalSha);
  if (!todo.length) return console.log('every low-res image in this collection is already backed up');
  // originalSource URLs are signed for 5 minutes: fetch fresh ones per chunk.
  for (let i = 0; i < todo.length; i += 50) {
    const chunk = todo.slice(i, i + 50);
    const { nodes } = await gql(Q_SOURCES, { ids: chunk.map((x) => x.id) });
    await mapLimit(chunk, 8, (media, k) => backupOne({ ...media, originalSource: nodes[k].originalSource }, m));
    saveManifest(m);
    console.log(`  ${i + chunk.length}/${todo.length}`);
  }
  pushBackups();
  console.log(`\n${todo.length} originals backed up and pushed to the private repo`);
}

async function prepare(handle) {
  const tools = await ensureTools();
  const m = loadManifest();
  const todo = (await lowResMedia(handle, m))
    .filter((x) => !m[x.id] || m[x.id].status === 'backed-up')
    .slice(0, BATCH);
  if (!todo.length) return console.log('nothing left to prepare in this collection');
  mkdirSync(join(BACKUP, 'originals'), { recursive: true });
  mkdirSync(join(BACKUP, 'out'), { recursive: true });

  const dir = mkdtempSync(join(tmpdir(), 'uem-images-'));
  const inDir = join(dir, 'in');
  const outDir = join(dir, 'out');
  mkdirSync(inDir);
  mkdirSync(outDir);
  try {
    const jobs = [];
    await mapLimit(todo, 8, async (media) => {
      const orig = await backupOne(media, m);
      const e = m[media.id];
      const name = `${shortId(media.id)}.png`;
      const res = await normalise(orig, join(inDir, name));
      if (res.skip) {
        m[media.id] = { ...e, status: 'skipped', reason: res.skip };
        console.log(`skip ${e.filename} (${res.skip})`);
      } else {
        jobs.push({ id: media.id, name, format: res.format, from: media.image.width });
      }
    });
    saveManifest(m);
    if (!jobs.length) return;

    // One run for the whole batch: the upscaler reloads a 33 MB model on every
    // invocation, which costs more than upscaling a small image. Output is
    // byte-identical either way.
    run(tools.bin, ['-i', inDir, '-o', outDir, '-s', '4', '-m', tools.models, '-n', 'realesrgan-x4plus']);

    let done = 0;
    await mapLimit(jobs, 4, async (j) => {
      const e = m[j.id];
      const { buffer, width } = await finish(join(outDir, j.name), join(inDir, j.name), j.format);
      writeFileSync(outputPath(j.id, e), buffer);
      const t = await textureScore(join(inDir, j.name), buffer);
      const check = t.lost > TEXTURE_LOST || t.invented > TEXTURE_INVENTED;
      m[j.id] = { ...e, status: 'ready', outputSha: sha256(buffer), preparedAt: new Date().toISOString(), check };
      saveManifest(m);
      console.log(`${++done}/${jobs.length} ${e.filename}  ${j.from}px → ${width}px${check ? '  ← look at this one' : ''}`);
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// ------------------------------------------------------------------ review

const PAGE = (rows, left) => `<!doctype html><meta charset=utf-8>
<meta name=viewport content="width=device-width,initial-scale=1">
<title>Immagini — ${left} da decidere</title><style>
*{box-sizing:border-box}body{margin:0;font:16px/1.4 system-ui;background:#111;color:#eee}
header{position:sticky;top:0;background:#111;padding:12px 16px;border-bottom:1px solid #333;z-index:1}
section{padding:16px;border-bottom:8px solid #000}
h2{font-size:14px;font-weight:600;margin:0 0 8px;color:#aaa;word-break:break-all}
figure{margin:0 0 8px}figcaption{font-size:12px;color:#888;padding:4px 0}
img{width:100%;display:block;background:#fff;border-radius:6px}
.btns{display:flex;gap:10px;margin-top:10px}
button{flex:1;padding:18px;font-size:17px;font-weight:600;border:0;border-radius:10px;color:#111}
.ok{background:#4ade80}.no{background:#f87171}
[data-status=approved] .ok,[data-status=rejected] .no{outline:3px solid #fff}
</style><header><b>${left}</b> da decidere</header>${rows}
<script>
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const s = b.closest('section');
  const r = await fetch('/decide/' + s.dataset.id + '/' + b.dataset.d, { method: 'POST' });
  if (r.ok) s.dataset.status = b.dataset.d;
});
</script>`;

function reviewRow(id, e) {
  return `<section data-id="${shortId(id)}" data-status="${e.status}"><h2>${e.check ? '⚠ DA CONTROLLARE · ' : ''}${e.filename}</h2>
<figure><figcaption>PRIMA</figcaption><img loading=lazy src="/img/${shortId(id)}/before"></figure>
<figure><figcaption>DOPO</figcaption><img loading=lazy src="/img/${shortId(id)}/after"></figure>
<div class=btns><button class=ok data-d=approved>Approva</button><button class=no data-d=rejected>Scarta</button></div>
</section>`;
}

function review() {
  // Bind to Tailscale only: high ports are open to the Wi-Fi, 0.0.0.0 would
  // publish the shop's originals to the whole network.
  const ip = run('tailscale', ['ip', '-4']).trim().split('\n')[0];
  if (!/^100\./.test(ip)) die(`tailscale ip -4 gave "${ip}"`);

  const server = createServer((req, res) => {
    // URLs carry the short id: a full `gid://...` would break the path.
    const [, kind, short, which] = req.url.split('?')[0].split('/');
    const m = loadManifest();
    const id = Object.keys(m).find((k) => shortId(k) === short);
    if (kind === 'img' && id) {
      const file = which === 'before' ? originalPath(id, m[id]) : outputPath(id, m[id]);
      res.writeHead(200, { 'content-type': mimeOf(m[id].filename), 'cache-control': 'max-age=3600' });
      return res.end(readFileSync(file));
    }
    if (kind === 'decide' && req.method === 'POST' && id) {
      m[id] = { ...m[id], status: which, decidedAt: new Date().toISOString() };
      saveManifest(m);
      res.writeHead(204).end();
      return;
    }
    const pending = Object.entries(m)
      .filter(([, e]) => e.status === 'ready')
      .sort(([, a], [, b]) => Number(Boolean(b.check)) - Number(Boolean(a.check)));
    const decided = Object.entries(m).filter(([, e]) => e.status === 'approved' || e.status === 'rejected');
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(PAGE([...pending, ...decided].map(([id2, e]) => reviewRow(id2, e)).join(''), pending.length));
  });
  server.listen(8787, ip, () => console.log(`review page:  http://${ip}:8787/\nCtrl-C to stop`));
}

// --------------------------------------------------------- publish / restore

/** Backups must be pushed before anything in the shop changes. */
function pushBackups() {
  const git = (...a) => run('git', ['-C', BACKUP, ...a]);
  if (git('status', '--porcelain').trim()) {
    git('add', '-A');
    git('commit', '-m', `backup ${new Date().toISOString()}`);
  }
  git('push');
}

const M_STAGE = `mutation($input:[StagedUploadInput!]!){stagedUploadsCreate(input:$input){
  userErrors{field message} stagedTargets{url resourceUrl parameters{name value}}}}`;
const M_UPDATE = `mutation($files:[FileUpdateInput!]!){fileUpdate(files:$files){
  userErrors{field message} files{fileStatus ... on MediaImage{id image{width height url}}}}}`;
const Q_FILE = `query($id:ID!){node(id:$id){... on MediaImage{fileStatus image{url} originalSource{url}}}}`;

/** Replace one image's bytes, then wait until Shopify has processed it. */
async function writeImage(id, entry, buffer, expectSha) {
  const live = await gql(Q_FILE, { id });
  const current = sha256(await fetchBytes(live.node.originalSource.url));
  const want = sha256(buffer);
  // An earlier run can die after the swap but before the manifest records it.
  if (current === want) return want;
  if (current !== expectSha) throw new Error(`${entry.filename}: the shop's copy changed (${current.slice(0, 12)}…) — not overwriting`);

  const mime = mimeOf(entry.filename);
  const staged = (
    await gql(M_STAGE, {
      input: [{ resource: 'IMAGE', filename: entry.filename, mimeType: mime, httpMethod: 'POST', fileSize: String(buffer.length) }],
    })
  ).stagedUploadsCreate.stagedTargets[0];

  const form = new FormData();
  for (const p of staged.parameters) form.append(p.name, p.value);
  form.append('file', new Blob([buffer], { type: mime }), entry.filename);
  const up = await retry(() => fetch(staged.url, { method: 'POST', body: form }));
  if (!up.ok) throw new Error(`staged upload: ${up.status} ${await up.text()}`);

  // No `filename`: fileUpdate leaves position, alt and variant links alone.
  await gql(M_UPDATE, { files: [{ id, originalSource: staged.resourceUrl }] });

  // `fileStatus` stays READY until Shopify starts processing, so polling it can
  // pass before the swap and record the OLD bytes. Wait for the bytes instead:
  // originalSource returns exactly what was uploaded, so this is an exact match.
  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 1500));
    const f = (await gql(Q_FILE, { id })).node;
    if (f.fileStatus === 'FAILED') throw new Error(`${entry.filename}: Shopify reported FAILED`);
    if (f.fileStatus === 'READY' && sha256(await fetchBytes(f.originalSource.url)) === want) return want;
  }
  throw new Error(`${entry.filename}: the new bytes were not live after 60s`);
}

async function publish(handle, confirm) {
  const m = loadManifest();
  const todo = Object.entries(m).filter(
    ([, e]) => (e.status === 'approved' || e.status === 'ready') && (!handle || e.products.includes(handle)),
  );
  if (!todo.length) return console.log('nothing prepared to publish');
  for (const [id, e] of todo) console.log(`  ${e.products.join(', ')}  ${e.filename}`);
  const marked = todo.filter(([, e]) => e.check && e.status === 'ready').length;
  if (marked) console.log(`\n${marked} of these are marked for a look and nobody has approved them: open \`review\` first.`);
  if (!confirm) return console.log(`\n${todo.length} image(s) would be replaced. Re-run with --confirm to write them.`);

  pushBackups();
  let done = 0;
  await mapLimit(todo, CONCURRENCY, async ([id, e]) => {
    const buffer = readFileSync(outputPath(id, e));
    // What gets published is the exact file that was prepared, nothing else.
    if (sha256(buffer) !== e.outputSha) throw new Error(`${e.filename}: output changed since it was prepared`);
    const liveSha = await writeImage(id, e, buffer, e.liveSha ?? e.originalSha);
    m[id] = { ...e, liveSha, status: 'published', publishedAt: new Date().toISOString() };
    saveManifest(m);
    console.log(`${++done}/${todo.length} ✓ ${e.filename}`);
  });
}

async function restore(targets, confirm) {
  const m = loadManifest();
  // A target is a product handle, or one image: the number its backup file names start with.
  const todo = Object.entries(m).filter(
    ([id, e]) => e.status === 'published' && targets.some((t) => e.products.includes(t) || shortId(id) === t),
  );
  if (!todo.length) return console.log(`nothing published for ${targets.join(', ')}`);
  for (const [, e] of todo) console.log(`  ${e.filename}  used by: ${e.products.join(', ')}`);
  if (!confirm) return console.log(`\n${todo.length} image(s) would go back to the original. Re-run with --confirm to write them.`);

  pushBackups();
  let done = 0;
  await mapLimit(todo, CONCURRENCY, async ([id, e]) => {
    const buffer = readFileSync(originalPath(id, e));
    if (sha256(buffer) !== e.originalSha) throw new Error(`${e.filename}: the backup does not match its recorded hash`);
    const liveSha = await writeImage(id, e, buffer, e.liveSha);
    m[id] = { ...e, liveSha, status: 'restored', restoredAt: new Date().toISOString() };
    saveManifest(m);
    console.log(`${++done}/${todo.length} ✓ ${e.filename} restored`);
  });
}

// -------------------------------------------------------------------- main

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const confirm = args.includes('--confirm');
  const [cmd, arg, ...more] = args.filter((a) => !a.startsWith('--'));
  try {
    if (cmd === 'backup' && arg) await backup(arg);
    else if (cmd === 'prepare' && arg) await prepare(arg);
    else if (cmd === 'review') review();
    else if (cmd === 'publish') await publish(arg, confirm);
    else if (cmd === 'restore' && arg) await restore([arg, ...more], confirm);
    else die('usage: npm run images -- backup <collection> | prepare <collection> | review | publish [product] [--confirm] | restore <product|image>... [--confirm]');
  } catch (err) {
    die(err.message);
  }
}

export { textureScore, ensureTools, normalise, finish, loadManifest, saveManifest, originalPath, outputPath, sha256, gql, fetchBytes, mapLimit };
