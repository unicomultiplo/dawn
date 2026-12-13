#!/usr/bin/env node
// Upscale low-resolution product images, approve each one by eye, publish.
//
//   npm run images -- backup idee-regalo-natale    # save every original first
//   npm run images -- prepare idee-regalo-natale   # next 25: back up + upscale
//   npm run images -- review                       # phone page, before/after
//   npm run images -- publish [product] [--confirm]  # lists, then writes
//   npm run images -- restore <product> [--confirm]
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
import { mainRoot, cliArgs } from './checkout.mjs';

const STORE = 'a1cd90-81.myshopify.com';
const BACKUP = join(dirname(mainRoot), 'store-backups');
const CACHE = join(homedir(), '.cache/uem-images');
const BATCH = 25;
const LOW_RES = 1000; // a main image narrower than this is worth upscaling
const WIDTH = 1500; // target width after upscaling
const BLUR = 12; // px: below this frequency the original's colour wins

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

/** Admin GraphQL. The CLI exits 0 on userErrors, so check them here. */
function gql(query, variables = {}, { mutation = false } = {}) {
  const out = run('node', [
    ...cliArgs,
    'store',
    'execute',
    '--store',
    STORE,
    '--json',
    ...(mutation ? ['--allow-mutations'] : []),
    '--query',
    query,
    '--variables',
    JSON.stringify(variables),
  ]);
  // --json prints the `data` object itself, and exits 0 even when a mutation
  // returned userErrors, so dig those out of the payload.
  const body = JSON.parse(out.slice(out.indexOf('{')));
  if (body.errors) throw new Error(`GraphQL: ${JSON.stringify(body.errors)}`);
  const data = body.data ?? body;
  const errs = JSON.stringify(data).match(/"userErrors":\[[^\]]+\]/g);
  if (errs) throw new Error(`userErrors: ${errs.join(' ')}`);
  return data;
}

const Q_PRODUCTS = `query($id:ID!,$cursor:String){collection(id:$id){products(first:50,after:$cursor){
  pageInfo{hasNextPage endCursor}
  nodes{handle status featuredMedia{... on MediaImage{id image{width height url} originalSource{url}}}}}}}`;

/** Media of ACTIVE products in collection order, main image only. */
function collectionMedia(handle) {
  const found = gql(`query($q:String!){collections(first:1,query:$q){nodes{id handle}}}`, { q: `handle:${handle}` });
  const col = found.collections.nodes[0];
  if (!col) die(`no collection with handle "${handle}"`);
  const out = [];
  let cursor = null;
  for (;;) {
    const page = gql(Q_PRODUCTS, { id: col.id, cursor }).collection.products;
    for (const p of page.nodes) {
      const m = p.featuredMedia;
      if (p.status === 'ACTIVE' && m?.id && m.image) out.push({ ...m, handle: p.handle });
    }
    if (!page.pageInfo.hasNextPage) return out;
    cursor = page.pageInfo.endCursor;
  }
}

async function fetchBytes(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`);
  return Buffer.from(await res.arrayBuffer());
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

const SKIP = new Set(['gif', 'avif', 'heif']);

/** → { buffer } for a file in the original's format, or { skip: reason }. */
async function upscaleImage(origBuf, tools) {
  const meta = await sharp(origBuf).metadata();
  if (SKIP.has(meta.format)) return { skip: meta.format };
  if (meta.hasAlpha && !(await sharp(origBuf).stats()).isOpaque) return { skip: 'transparent' };

  const dir = mkdtempSync(join(tmpdir(), 'uem-images-'));
  try {
    const inPng = join(dir, 'in.png');
    const outPng = join(dir, 'out.png');
    // The upscaler ignores EXIF and ICC, so normalise first; this file is also
    // the colour reference, which must be the same orientation as the output.
    await sharp(origBuf).rotate().removeAlpha().toColourspace('srgb').png().toFile(inPng);
    run(tools.bin, ['-i', inPng, '-o', outPng, '-s', '4', '-m', tools.models, '-n', 'realesrgan-x4plus']);
    const upBuf = await sharp(outPng).resize({ width: WIDTH, withoutEnlargement: true }).png().toBuffer();
    const up = await sharp(upBuf).metadata();
    const merged = await restoreColour(upBuf, readFileSync(inPng), up.width, up.height);
    const buffer = await (meta.format === 'jpeg'
      ? merged.jpeg({ quality: 90, chromaSubsampling: '4:4:4' }).toBuffer()
      : meta.format === 'webp'
        ? merged.webp({ quality: 92 }).toBuffer()
        : merged.png({ compressionLevel: 9 }).toBuffer());
    return { buffer, width: up.width, height: up.height };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// -------------------------------------------------------- backup / prepare

/** Low-res main images of a collection, one entry per media id. */
function lowResMedia(handle, m) {
  // One media file can be the main image of several products, so collect the
  // handles per media id: `restore` has to name every product it affects.
  const byMedia = new Map();
  for (const x of collectionMedia(handle)) {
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

async function backup(handle) {
  const m = loadManifest();
  mkdirSync(join(BACKUP, 'originals'), { recursive: true });
  const todo = lowResMedia(handle, m).filter((x) => !m[x.id]?.originalSha);
  if (!todo.length) return console.log('every low-res main image in this collection is already backed up');
  for (const [i, media] of todo.entries()) {
    await backupOne(media, m);
    saveManifest(m);
    if ((i + 1) % 10 === 0 || i === todo.length - 1) console.log(`  ${i + 1}/${todo.length}`);
  }
  pushBackups();
  console.log(`\n${todo.length} originals backed up and pushed to the private repo`);
}

async function prepare(handle) {
  const tools = await ensureTools();
  const m = loadManifest();
  const todo = lowResMedia(handle, m)
    .filter((x) => !m[x.id] || m[x.id].status === 'backed-up')
    .slice(0, BATCH);
  if (!todo.length) return console.log('nothing left to prepare in this collection');
  mkdirSync(join(BACKUP, 'originals'), { recursive: true });
  mkdirSync(join(BACKUP, 'out'), { recursive: true });

  for (const [i, media] of todo.entries()) {
    const orig = await backupOne(media, m);
    const e = m[media.id];
    const res = await upscaleImage(orig, tools);
    if (res.skip) {
      m[media.id] = { ...e, status: 'skipped', reason: res.skip };
      console.log(`${i + 1}/${todo.length} skip ${e.filename} (${res.skip})`);
    } else {
      writeFileSync(outputPath(media.id, e), res.buffer);
      m[media.id] = { ...e, status: 'ready', outputSha: sha256(res.buffer), preparedAt: new Date().toISOString() };
      console.log(`${i + 1}/${todo.length} ${e.filename}  ${media.image.width}px → ${res.width}px`);
    }
    saveManifest(m);
  }
  console.log(`\n${todo.length} prepared. Look at them with \`npm run images -- review\`, or publish them.`);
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
  return `<section data-id="${shortId(id)}" data-status="${e.status}"><h2>${e.filename}</h2>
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
    const pending = Object.entries(m).filter(([, e]) => e.status === 'ready');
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
  if (current !== expectSha) die(`${entry.filename}: the shop's copy changed (${current.slice(0, 12)}…) — not overwriting`);

  const mime = mimeOf(entry.filename);
  const staged = gql(
    M_STAGE,
    { input: [{ resource: 'IMAGE', filename: entry.filename, mimeType: mime, httpMethod: 'POST', fileSize: String(buffer.length) }] },
    { mutation: true },
  ).stagedUploadsCreate.stagedTargets[0];

  const form = new FormData();
  for (const p of staged.parameters) form.append(p.name, p.value);
  form.append('file', new Blob([buffer], { type: mime }), entry.filename);
  const up = await fetch(staged.url, { method: 'POST', body: form });
  if (!up.ok) throw new Error(`staged upload: ${up.status} ${await up.text()}`);

  // No `filename`: fileUpdate leaves position, alt and variant links alone.
  gql(M_UPDATE, { files: [{ id, originalSource: staged.resourceUrl }] }, { mutation: true });
  for (let i = 0; i < 30; i++) {
    const f = gql(Q_FILE, { id }).node;
    if (f.fileStatus === 'READY') return sha256(await fetchBytes(f.originalSource.url));
    if (f.fileStatus === 'FAILED') throw new Error(`${entry.filename}: Shopify reported FAILED`);
    await new Promise((r) => setTimeout(r, 2000));
  }
  throw new Error(`${entry.filename}: still not READY after 60s`);
}

async function publish(handle, confirm) {
  const m = loadManifest();
  const todo = Object.entries(m).filter(
    ([, e]) => (e.status === 'approved' || e.status === 'ready') && (!handle || e.products.includes(handle)),
  );
  if (!todo.length) return console.log('nothing prepared to publish');
  for (const [id, e] of todo) console.log(`  ${e.products.join(', ')}  ${e.filename}`);
  if (!confirm) return console.log(`\n${todo.length} image(s) would be replaced. Re-run with --confirm to write them.`);

  pushBackups();
  for (const [id, e] of todo) {
    const buffer = readFileSync(outputPath(id, e));
    // What gets published is the exact file that was prepared and seen, nothing else.
    if (sha256(buffer) !== e.outputSha) die(`${e.filename}: output changed since it was prepared`);
    m[id] = { ...e, liveSha: await writeImage(id, e, buffer, e.liveSha ?? e.originalSha), status: 'published', publishedAt: new Date().toISOString() };
    saveManifest(m);
    console.log(`✓ ${e.filename}`);
  }
}

async function restore(handle, confirm) {
  const m = loadManifest();
  const todo = Object.entries(m).filter(([, e]) => e.status === 'published' && e.products.includes(handle));
  if (!todo.length) return console.log(`nothing published for "${handle}"`);
  for (const [, e] of todo) console.log(`  ${e.filename}  used by: ${e.products.join(', ')}`);
  if (!confirm) return console.log(`\n${todo.length} image(s) would go back to the original. Re-run with --confirm to write them.`);

  pushBackups();
  for (const [id, e] of todo) {
    const buffer = readFileSync(originalPath(id, e));
    if (sha256(buffer) !== e.originalSha) die(`${e.filename}: the backup does not match its recorded hash`);
    m[id] = { ...e, liveSha: await writeImage(id, e, buffer, e.liveSha), status: 'restored', restoredAt: new Date().toISOString() };
    saveManifest(m);
    console.log(`✓ ${e.filename} restored`);
  }
}

// -------------------------------------------------------------------- main

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const confirm = args.includes('--confirm');
  const [cmd, arg] = args.filter((a) => !a.startsWith('--'));
  try {
    if (cmd === 'backup' && arg) await backup(arg);
    else if (cmd === 'prepare' && arg) await prepare(arg);
    else if (cmd === 'review') review();
    else if (cmd === 'publish') await publish(arg, confirm);
    else if (cmd === 'restore' && arg) await restore(arg, confirm);
    else die('usage: npm run images -- backup <collection> | prepare <collection> | review | publish [product] [--confirm] | restore <product> [--confirm]');
  } catch (err) {
    die(err.message);
  }
}

export { ensureTools, upscaleImage, loadManifest, saveManifest, originalPath, outputPath, sha256 };
