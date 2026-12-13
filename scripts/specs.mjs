#!/usr/bin/env node
// Fill and correct the product spec fields from each product's description.
//
//   npm run specs [-- <handle> | <count>]     # fetch, extract, compare, write the review page
//   npm run specs -- apply [<handle>] [--reviewed] [--reject 12,45] [--confirm]
//   npm run specs -- restore [--confirm]      # undoes the last apply
//
// `apply` writes the automatic rows; `--reviewed` adds the review rows. It and
// `restore` only list without --confirm. Ask the user before every --confirm
// run: those write to the live shop.
//
// This repo is PUBLIC. All shop data lives in the private `store-backups/specs/`.

import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { mainRoot, cliArgs } from './checkout.mjs';

const STORE = 'a1cd90-81.myshopify.com';
const BACKUP = join(dirname(mainRoot), 'store-backups');
const DIR = join(BACKUP, 'specs');
const SCOPES = ['read_products', 'write_products', 'read_metaobjects', 'read_files', 'write_files'];
const BATCH = 40; // products per model call
const PARALLEL = 6;

const FIELDS = {
  'custom.lunghezza': ['Lunghezza', 'dimension'],
  'custom.altezza_2': ['Altezza', 'dimension'],
  'custom.profondita': ['Profondità', 'dimension'],
  'custom.diametro_2': ['Diametro', 'dimension'],
  'custom.capacit_': ['Capacità', 'volume'],
  'custom.designer': ['Designer', 'single_line_text_field'],
  'shopify.material': ['Materiale', 'list.metaobject_reference'],
};
const DIMS = { lunghezza: 'custom.lunghezza', altezza: 'custom.altezza_2', profondita: 'custom.profondita', diametro: 'custom.diametro_2' };
const CM = { CENTIMETERS: 1, MILLIMETERS: 0.1, METERS: 100, INCHES: 2.54 };
const ML = { MILLILITERS: 1, CENTILITERS: 10, DECILITERS: 100, LITERS: 1000 };

const die = (msg) => {
  console.error(`✗ ${msg}`);
  process.exit(1);
};

function run(cmd, args) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 29 });
  if (r.status !== 0) throw new Error(`${cmd} failed:\n${r.stderr || r.stdout}`);
  return r.stdout;
}

// ------------------------------------------------------------- local files

const load = (name, fallback) => (existsSync(join(DIR, name)) ? JSON.parse(readFileSync(join(DIR, name), 'utf8')) : fallback);

function save(name, data) {
  const file = join(DIR, name);
  writeFileSync(`${file}.tmp`, typeof data === 'string' ? data : `${JSON.stringify(data, null, 1)}\n`);
  renameSync(`${file}.tmp`, file);
}

/** Only our own files: another tool keeps its work in the same repo. */
function commit(message) {
  const git = (...a) => run('git', ['-C', BACKUP, ...a]);
  const files = ['state.json', 'backup.json', 'plan.json', 'review.html', 'applied.json']
    .filter((f) => existsSync(join(DIR, f)))
    .map((f) => `specs/${f}`);
  git('add', '--', ...files);
  if (git('status', '--porcelain', '--', ...files).trim()) git('commit', '-q', '-m', message, '--', ...files);
  if (spawnSync('git', ['-C', BACKUP, 'push', '-q']).status !== 0) {
    git('pull', '-q', '--rebase', '--autostash');
    git('push', '-q');
  }
}

// ------------------------------------------------------------------- admin

/** Admin GraphQL. The CLI prints `data` unwrapped and exits 0 on userErrors. */
function gql(query, variables = {}, mutation = false) {
  const out = run('node', [...cliArgs, 'store', 'execute', '--store', STORE, '--json', ...(mutation ? ['--allow-mutations'] : []), '--query', query, '--variables', JSON.stringify(variables)]);
  const body = JSON.parse(out.slice(out.indexOf('{')));
  if (body.errors) throw new Error(`GraphQL: ${JSON.stringify(body.errors)}`);
  const data = body.data ?? body;
  const errors = Object.values(data).flatMap((v) => v?.userErrors ?? []);
  if (errors.length) throw new Error(`userErrors: ${JSON.stringify(errors)}`);
  return data;
}

function checkScopes() {
  const granted = gql('{currentAppInstallation{accessScopes{handle}}}').currentAppInstallation.accessScopes.map((s) => s.handle);
  // Shopify may list only write_x when both are granted.
  const missing = SCOPES.filter((s) => !granted.includes(s) && !granted.includes(s.replace('read_', 'write_')));
  if (missing.length) die(`the store login lacks ${missing.join(', ')}. Run:\n\n  npm run shopify -- store auth --store ${STORE} --scopes ${SCOPES.join(',')}\n`);
}

const VALUES = Object.keys(FIELDS)
  .map((k, i) => `f${i}:metafield(namespace:"${k.split('.')[0]}",key:"${k.split('.')[1]}"){value compareDigest}`)
  .join(' ');
const fieldsOf = (node) => Object.fromEntries(Object.keys(FIELDS).map((k, i) => [k, node[`f${i}`]]));

const Q_PRODUCTS = `query($q:String!,$after:String){products(first:100,after:$after,query:$q){pageInfo{hasNextPage endCursor} nodes{
  id handle title vendor status descriptionHtml options{name values}
  featuredMedia{preview{image{url(transform:{maxWidth:160})}}}
  short:metafield(namespace:"custom",key:"short_description"){value}
  ref:metafield(namespace:"custom",key:"approfondimentodesigner"){value} ${VALUES}}}}`;

const ENTITIES = { nbsp: ' ', amp: '&', quot: '"', egrave: 'è', eacute: 'é', agrave: 'à', ograve: 'ò', ugrave: 'ù', igrave: 'ì', times: '×', oslash: 'ø', Oslash: 'Ø', deg: '°' };
const text = (html) =>
  (html ?? '')
    .replace(/<\/(p|li|div|h\d|tr|ul)>|<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(n))
    .replace(/&([a-z]+);/gi, (_, n) => ENTITIES[n] ?? ' ')
    .replace(/[ \t ]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();

/** Size fields are per product, so any value is wrong for some of these variants. */
const variantSizes = (options) =>
  options.some(
    (o) =>
      o.values.length > 1 &&
      (/^(dimension|diametro|formato|altezza|capacit)/i.test(o.name) || o.values.some((v) => /\d\s*(cm|mm|ml|cl|lt?|litri)\b|cm\.?\s*\d|[øØ]\s*\d|\d\s*x\s*\d/i.test(v))),
  );

function fetchProducts(handle) {
  const out = [];
  let after = null;
  do {
    const page = gql(Q_PRODUCTS, { q: handle ? `handle:${handle}` : 'status:active', after }).products;
    for (const n of page.nodes) {
      if (n.status !== 'ACTIVE' || (handle && n.handle !== handle)) continue;
      const p = { id: n.id, handle: n.handle, title: n.title, vendor: n.vendor, text: text(n.descriptionHtml), short: text(n.short?.value) };
      p.hash = createHash('sha256').update([p.title, p.text, p.short].join('\0')).digest('hex');
      out.push({ ...p, image: n.featuredMedia?.preview?.image?.url, designerRef: !!n.ref?.value, variantSizes: variantSizes(n.options), fields: fieldsOf(n) });
    }
    after = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
    console.log(`  fetched ${out.length}`);
  } while (after);
  return out;
}

/** The store's material labels, by lowercase name. */
function materialLabels() {
  const { nodes } = gql('{metaobjects(type:"shopify--material",first:250){nodes{id displayName}}}').metaobjects;
  if (!nodes.length) die('no "shopify--material" entries: cannot map materials');
  return new Map(nodes.map((n) => [n.displayName.toLowerCase(), n]));
}

// -------------------------------------------------------------- extraction

// Saved extractions are reused: after changing this, empty `items` in state.json.
const prompt = (labels) => `You extract product specs from Italian product descriptions of a homeware store. Return ONLY a JSON array with one object per product, in the same order:
{"i":0,"dims":{"lunghezza":[cm,"quote"],"altezza":[cm,"quote"],"profondita":[cm,"quote"],"diametro":[cm,"quote"]},"flat":true,"ml":[millilitres,"quote"],"material":[["Label","quote"]],"unmatched":["bambù"],"designer":["Name","quote"],"doubt":{"dims":"why","ml":"why","material":"why"}}
Omit every key you have nothing for. Each value overwrites the shop's field without anyone checking it: use only facts written in the title or descriptions, never guess, and mark every uncertain value as doubt.
- quote: the exact characters copied from the text, containing the number (or naming the material or designer). Quote the description; quote the title or short description only when the description lacks the fact. If they disagree, the description wins.
- Only the overall size of the product itself. Never packaging, a part, a cable, seat height, the photo or print that a frame holds, or the object that a cover fits (an ironing-board cover titled 124x45 states the BOARD size: omit it).
- h/H/altezza = altezza; Ø/D/diametro = diametro. larghezza = lunghezza, unless lunghezza is also given, then larghezza = profondita.
- Unnamed "A x B": items lying flat (tray, placemat, rug, tablecloth, towel) lunghezza x profondita; items hung or standing (print, poster, canvas, mirror, cushion, frame) lunghezza x altezza; round items diametro x altezza. Unnamed "A x B x C": lunghezza x profondita x altezza, unless the product type makes another order obvious.
- flat: true only for items that lie flat, whose second side is a depth and not a height.
- doubt.dims and doubt.ml: give the value as written AND say why in a few words when there are several pieces or sizes with different measures (set, variants), contradicting numbers, a likely typo (a placemat of "248x35 cm"), a size implausible for this kind of product, or unclear axes.
- material: what the main body of the product is made of (skip accessories and minor parts: reed sticks, handles, a base, an inner frame, a display stand), only from this list, the most specific label the text supports: ${[...labels.values()].map((l) => l.displayName).join('; ')}. Never infer a material from a property (anti-corrosion, washable). A material that the text names and no label fits goes in unmatched, in lowercase Italian. doubt.material when it is unclear which piece or variant is made of what.
- designer: only when the text says who designed the product.`;

/** One tool-less model call: descriptions are untrusted text. */
function ask(system, input) {
  return new Promise((resolve, reject) => {
    const args = ['-p', '--model', 'sonnet', '--system-prompt', system, '--tools', '', '--setting-sources', '', '--strict-mcp-config', '--no-session-persistence', '--output-format', 'json'];
    const child = spawn('claude', args, { cwd: tmpdir() });
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (err += d));
    child.on('error', reject);
    child.on('close', () => {
      try {
        const j = JSON.parse(out);
        if (j.is_error) throw new Error(j.result);
        resolve({ list: JSON.parse(j.result.slice(j.result.indexOf('['), j.result.lastIndexOf(']') + 1)), cost: j.total_cost_usd });
      } catch (e) {
        reject(new Error(err || e.message));
      }
    });
    child.stdin.end(input);
  });
}

async function extract(todo, state, labels) {
  const batches = [];
  for (let i = 0; i < todo.length; i += BATCH) batches.push(todo.slice(i, i + BATCH));
  const system = prompt(labels);
  const stats = { calls: batches.length, cost: 0, failed: 0 };
  let next = 0;
  let done = 0;
  const worker = async () => {
    while (next < batches.length) {
      const batch = batches[next++];
      try {
        const input = batch.map((p, i) => `### ${i}\nTitle: ${p.title}\nShort description: ${p.short}\nDescription:\n${p.text}`).join('\n\n');
        const { list, cost } = await ask(system, input);
        for (const ex of list) if (batch[ex.i]) state.items[batch[ex.i].id] = { hash: batch[ex.i].hash, ex };
        stats.cost += cost;
        save('state.json', state);
      } catch (e) {
        stats.failed++;
        console.log(`  batch failed, run again to retry: ${e.message.slice(0, 200)}`);
      }
      console.log(`  extracted batch ${++done}/${batches.length}  $${stats.cost.toFixed(2)}`);
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  return stats;
}

// ----------------------------------------------------------------- compare

const norm = (s) => String(s).toLowerCase().replace(/\s+/g, ' ').trim();
const words = (s) => norm(s).normalize('NFD').replace(/\p{M}/gu, '').match(/[a-z0-9]+/g) ?? [];
const within = (a, b) => a.every((w) => b.includes(w));
/** Model output is not trusted to have the shape asked for. */
const list = (v) => (Array.isArray(v) ? v : []);

/** Where the quote is: 'desc', 'other' (title or short description only) or null. */
function where(p, quote) {
  const q = norm(quote ?? '');
  if (!q) return null;
  if (norm(p.text).includes(q)) return 'desc';
  return norm(`${p.title}\n${p.short}`).includes(q) ? 'other' : null;
}

/** The quote holds the value, allowing for the units it may be written in. */
const hasNumber = (quote, value, factors) =>
  (String(quote).match(/\d+(?:[.,]\d+)*/g) ?? []).some((s) =>
    [s.replace(',', '.'), s.replace(/\./g, '').replace(',', '.')].some((t) => factors.some((f) => Math.abs(t * f - value) < 0.01)),
  );

const measure = (value, unit) => JSON.stringify({ value: Math.round(value * 100) / 100, unit });
const amount = (raw, units) => (raw == null ? null : JSON.parse(raw).value * units[JSON.parse(raw).unit]);
const canon = (v) => {
  try {
    return JSON.stringify(JSON.parse(v));
  } catch {
    return v;
  }
};
const rowKey = (r) => `${r.pid}|${r.changes.map((c) => `${c.key}=${canon(c.to)}`).join('&')}`;

function compare(p, ex, labels, dropped) {
  const cur = (key) => p.fields[key]?.value ?? null;
  const names = new Map([...labels.values()].map((l) => [l.id, l.displayName]));
  const show = (key, v) => {
    if (v === null) return '—';
    if (key === 'shopify.material') return JSON.parse(v).map((id) => names.get(id) ?? id).join(', ');
    if (key === 'custom.designer') return v;
    const { value, unit } = JSON.parse(v);
    return `${value} ${{ CENTIMETERS: 'cm', MILLIMETERS: 'mm', MILLILITERS: 'ml', CENTILITERS: 'cl', LITERS: 'l' }[unit] ?? unit}`;
  };
  const rows = [];
  const add = (changes, { quote, src, doubt, diff = 0 }) => {
    const filled = changes.some((c) => c.from !== null);
    // Unseen overwrites are only for numbers the description itself states.
    const why = doubt || (filled && src === 'other' ? 'only in the title or short description' : '');
    const shown = changes.map((c) => ({ field: FIELDS[c.key][0], from: show(c.key, c.from), to: show(c.key, c.to) }));
    rows.push({ pid: p.id, handle: p.handle, title: p.title, image: p.image, text: why ? [p.short, p.text].filter(Boolean).join('\n') : undefined, quote, why, score: filled ? diff : -1, shown, changes });
  };
  /** A number from the model, only when its quote really is in the text. */
  const checked = (pair, factors) => {
    if (!pair) return null;
    const [value, quote] = list(pair);
    const src = where(p, quote);
    if (value > 0 && src && hasNumber(quote, value, factors)) return { value, quote, src };
    dropped.push(`${p.handle}: ${value} "${quote}"`);
    return null;
  };

  if (!p.variantSizes) {
    for (const [name, key] of Object.entries(DIMS)) {
      const got = checked(ex.dims?.[name], [1, 0.1, 100]);
      if (!got) continue;
      const old = amount(cur(key), CM);
      const height = cur('custom.altezza_2');
      // A flat item's second side was often stored as its height.
      const move = name === 'profondita' && ex.flat && !ex.dims.altezza && height !== null && Math.abs(amount(height, CM) - got.value) < 0.05;
      const changes = old !== null && Math.abs(old - got.value) < 0.05 ? [] : [{ key, from: cur(key), to: measure(got.value, 'CENTIMETERS') }];
      if (move) changes.push({ key: 'custom.altezza_2', from: height, to: null });
      // Reassigning the text's own numbers when it names no axis is a guess, not a clear value.
      const swapped = old !== null && /\d\s*(cm|mm)?\.?\s*[x×]\s*\d/i.test(got.quote) && hasNumber(got.quote, old, [1, 0.1, 100]);
      const doubt = ex.doubt?.dims || (swapped ? 'same numbers in another order, axes not named' : '');
      if (changes.length) add(changes, { ...got, doubt, diff: old === null ? 0 : Math.abs(old - got.value) / Math.max(old, got.value) });
    }
    const got = checked(ex.ml, [1, 10, 100, 1000]);
    const old = amount(cur('custom.capacit_'), ML);
    if (got && (old === null || Math.abs(old - got.value) >= 0.5)) {
      const to = got.value >= 1000 ? measure(got.value / 1000, 'LITERS') : measure(got.value, 'MILLILITERS');
      add([{ key: 'custom.capacit_', from: cur('custom.capacit_'), to }], { ...got, doubt: ex.doubt?.ml, diff: old === null ? 0 : Math.abs(old - got.value) / Math.max(old, got.value) });
    }
  }

  const materials = list(ex.material).filter(([label, quote]) => labels.has(norm(label)) && where(p, quote));
  const stored = JSON.parse(cur('shopify.material') ?? '[]');
  // "vetro" must not replace a stored "Vetro Borosilicato": keep the more specific one.
  const specific = (id) => stored.find((s) => within(words(names.get(id)), words(names.get(s) ?? ''))) ?? id;
  const ids = [...new Set(materials.map(([label]) => specific(labels.get(norm(label)).id)))];
  // All of them already stored: the text is silent on the others, leave them.
  if (ids.some((id) => !stored.includes(id))) {
    const partial = stored.length && list(ex.unmatched).length ? `also says "${ex.unmatched.join(', ')}", which has no label` : '';
    add([{ key: 'shopify.material', from: cur('shopify.material'), to: JSON.stringify(ids) }], {
      quote: materials.map((m) => m[1]).join(' / '),
      src: materials.every((m) => where(p, m[1]) === 'desc') ? 'desc' : 'other',
      // Text rarely lists every material, so it is no proof that a stored one is wrong.
      doubt: ex.doubt?.material || partial || (stored.every((s) => ids.some((id) => within(words(names.get(s) ?? s), words(names.get(id))))) ? '' : 'would remove a stored material'),
    });
  }

  const [name, quote] = list(ex.designer);
  const src = name && where(p, quote);
  if (src && !p.designerRef && within(words(name), words(quote))) {
    const old = cur('custom.designer');
    // "Starck" and "Philippe Starck" are the same answer.
    if (!old || !(within(words(old), words(name)) || within(words(name), words(old)))) {
      add([{ key: 'custom.designer', from: old, to: name.trim() }], { quote, src });
    }
  }
  return rows;
}

// ------------------------------------------------------------------ report

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const line = (r) => `${String(r.n).padStart(5)}  ${r.handle}  ${r.shown.map((s) => `${s.field}: ${s.from} -> ${s.to}`).join('; ')}`;
const overwrites = (rows) => rows.filter((r) => r.changes.some((c) => c.from !== null));
const largest = (rows) => overwrites(rows).sort((a, b) => b.score - a.score).slice(0, 20);

function page(rows) {
  const table = (title, list) => `<h2>${title} (${list.length})</h2><table><tr><th>#<th><th>product<th>in the text<th>change</tr>${list
    .map(
      (r) => `<tr><td>${r.n}<td>${r.image ? `<img loading=lazy src="${esc(r.image)}">` : ''}<td>${esc(r.title)}<br><a href="https://unicoemultiplo.com/products/${esc(r.handle)}" target=_blank>shop</a> · <a href="https://admin.shopify.com/store/${STORE.split('.')[0]}/products/${r.pid.split('/').pop()}" target=_blank>admin</a>
<td><q>${esc(r.quote)}</q>${r.why ? `<br><em>${esc(r.why)}</em>` : ''}<td>${r.shown.map((s) => `${esc(s.field)}: ${esc(s.from)} → <b>${esc(s.to)}</b>`).join('<br>')}</tr>`,
    )
    .join('\n')}</table>`;
  return `<!doctype html><meta charset=utf-8><title>Specs review</title><style>
body{font:14px/1.4 system-ui;margin:20px}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #ddd;padding:6px;text-align:left;vertical-align:top}img{width:80px}em{color:#b45309}</style>
<p>Note the numbers to <b>reject</b>; everything else is accepted.</p>
${table('To review', rows.filter((r) => r.why))}
${table('Automatic', rows.filter((r) => !r.why))}
`;
}

// ---------------------------------------------------------------- commands

/** One product per brand, then a second per brand, and so on. */
function spread(products) {
  const seen = new Map();
  return products
    .map((p) => {
      const turn = seen.get(p.vendor) ?? 0;
      seen.set(p.vendor, turn + 1);
      return [turn, p];
    })
    .sort((a, b) => a[0] - b[0])
    .map((x) => x[1]);
}

async function specs(target) {
  const count = /^\d+$/.test(target ?? '') ? Number(target) : null;
  const labels = materialLabels();
  const products = fetchProducts(count === null ? target : undefined);
  if (!products.length) die(target ? `no active product "${target}"` : 'no products');

  const fetchedAt = new Date().toISOString();
  const backup = load('backup.json', { values: {} });
  for (const p of products) backup.values[p.id] = p.fields;
  save('backup.json', { ...backup, fetchedAt });

  const state = load('state.json', { items: {}, rejected: [] });
  const stale = (p) => state.items[p.id]?.hash !== p.hash;
  let todo = products.filter(stale);
  if (count !== null) todo = spread(todo).slice(0, count);
  console.log(`${todo.length} product(s) to extract, ${Math.ceil(todo.length / BATCH)} model call(s)`);
  const stats = await extract(todo, state, labels);

  const read = products.filter((p) => !stale(p));
  const dropped = [];
  const rejected = new Set(state.rejected);
  const rows = read
    .flatMap((p) => compare(p, state.items[p.id].ex, labels, dropped))
    .filter((r) => !rejected.has(rowKey(r)))
    .sort((a, b) => !a.why - !b.why || b.score - a.score)
    .map((r, i) => ({ n: i + 1, ...r }));
  save('plan.json', { fetchedAt, rows });
  save('review.html', page(rows));
  commit(`specs: ${rows.length} proposed change(s)`);

  const unmatched = {};
  for (const p of read) for (const m of list(state.items[p.id].ex.unmatched)) unmatched[m] = (unmatched[m] ?? 0) + 1;
  const auto = rows.filter((r) => !r.why);
  console.log(`
compared ${read.length} of ${products.length} product(s); ${read.filter((p) => p.variantSizes).length} have per-variant sizes (sizes skipped)
model calls: ${stats.calls} ($${stats.cost.toFixed(2)}${stats.failed ? `, ${stats.failed} failed` : ''})
automatic: ${auto.length} row(s), ${overwrites(auto).length} of them overwrites
to review: ${rows.length - auto.length} row(s)
dropped, not backed by the quote: ${dropped.length}${dropped.map((d) => `\n  ${d}`).slice(0, 10).join('')}
materials without a label: ${Object.entries(unmatched).sort((a, b) => b[1] - a[1]).map(([m, n]) => `${m} ${n}`).join(', ') || 'none'}
review page: ${join(DIR, 'review.html')}`);
}

const identity = (key) => ({ namespace: key.split('.')[0], key: key.split('.')[1] });
const Q_VALUES = `query($ids:[ID!]!){nodes(ids:$ids){... on Product{id ${VALUES}}}}`;
// Each request costs a ~2 s CLI start, so send many at once. More would outrun Shopify's rate limit.
const PER_CALL = 100;

/** One request holding as many 25-field mutations as `inputs` needs. */
function mutate(exec, name, type, errors, inputs) {
  const groups = [];
  for (let i = 0; i < inputs.length; i += 25) groups.push(inputs.slice(i, i + 25));
  if (!groups.length) return;
  const vars = groups.map((_, i) => `$v${i}:[${type}!]!`).join(',');
  const body = groups.map((_, i) => `m${i}:${name}(metafields:$v${i}){userErrors{${errors}}}`).join(' ');
  exec(`mutation(${vars}){${body}}`, Object.fromEntries(groups.map((g, i) => [`v${i}`, g])), true);
}

/** Write rows whose fields still hold `from`; anything edited since is left alone. */
function write(rows, exec = gql) {
  const result = { written: [], already: 0, refused: [] };
  const read = (list) => new Map(exec(Q_VALUES, { ids: [...new Set(list.map((r) => r.pid))] }).nodes.filter(Boolean).map((n) => [n.id, fieldsOf(n)]));
  const holds = (values, r, c, side) => canon(values.get(r.pid)?.[c.key]?.value ?? null) === canon(c[side]);
  for (let i = 0; i < rows.length; ) {
    const batch = [];
    for (let size = 0; i < rows.length && size + rows[i].changes.length <= PER_CALL; i++) {
      size += rows[i].changes.length;
      batch.push(rows[i]);
    }
    const now = read(batch);
    const ok = batch.filter((r) => {
      if (r.changes.every((c) => holds(now, r, c, 'from'))) return true;
      if (r.changes.every((c) => holds(now, r, c, 'to'))) result.already++;
      else result.refused.push(r.handle);
      return false;
    });
    const sets = ok.flatMap((r) =>
      r.changes
        .filter((c) => c.to !== null)
        .map((c) => ({ ownerId: r.pid, ...identity(c.key), type: FIELDS[c.key][1], value: c.to, compareDigest: now.get(r.pid)[c.key]?.compareDigest ?? null })),
    );
    mutate(exec, 'metafieldsSet', 'MetafieldsSetInput', 'field message code', sets);
    const deleting = ok.filter((r) => r.changes.some((c) => c.to === null));
    if (deleting.length) {
      // metafieldsDelete has no compareDigest, so read again right before it.
      const fresh = read(deleting);
      const gone = deleting.flatMap((r) =>
        r.changes.filter((c) => c.to === null && holds(fresh, r, c, 'from')).map((c) => ({ ownerId: r.pid, ...identity(c.key) })),
      );
      mutate(exec, 'metafieldsDelete', 'MetafieldIdentifierInput', 'field message', gone);
    }
    result.written.push(...ok);
    console.log(`  ${i}/${rows.length}`);
  }
  return result;
}

const report = ({ written, already, refused }) =>
  console.log(`✓ ${written.length} written, ${already} already done, ${refused.length} refused (edited since)${refused.map((h) => `\n  ${h}`).join('')}`);

function apply(handle, { confirm, reviewed, reject }) {
  const plan = load('plan.json') ?? die('nothing to apply: run `npm run specs` first');
  if (plan.fetchedAt !== load('backup.json')?.fetchedAt) die('the review page is older than the last fetch: run `npm run specs` again');
  const unknown = reject.filter((n) => !plan.rows.some((r) => r.n === n));
  if (unknown.length) die(`no row ${unknown.join(', ')} on the review page`);

  const state = load('state.json');
  const rejected = new Set([...state.rejected, ...plan.rows.filter((r) => reject.includes(r.n)).map(rowKey)]);
  const rows = plan.rows.filter((r) => (reviewed || !r.why) && !rejected.has(rowKey(r)) && (!handle || r.handle === handle));
  const waiting = plan.rows.filter((r) => r.why && (!handle || r.handle === handle)).length;
  console.log(`${rows.length} row(s), ${overwrites(rows).length} of them overwrite a value. Largest differences:\n${largest(rows).map(line).join('\n')}`);
  if (!reviewed && waiting) console.log(`${waiting} review row(s) not included (add --reviewed after checking them).`);
  if (!confirm) return console.log('\nNothing written. Add --confirm to write.');
  save('state.json', { ...state, rejected: [...rejected] });
  if (!rows.length) return commit('specs: rejected rows');
  const applied = load('applied.json', []);
  const entry = { at: new Date().toISOString(), rows: rows.map(({ pid, handle, changes }) => ({ pid, handle, changes })) };
  save('applied.json', [...applied, entry]);
  commit('specs: backup before apply');
  const result = write(entry.rows);
  // Keep only what this run wrote, so `restore` undoes exactly that.
  save('applied.json', result.written.length ? [...applied, { ...entry, rows: result.written }] : applied);
  commit(`specs: applied ${result.written.length}`);
  report(result);
}

function restore(confirm) {
  const applied = load('applied.json', []);
  const last = applied.at(-1);
  if (!last) return console.log('nothing to restore');
  // Field by field, so a half-written move can still be undone.
  const rows = last.rows.flatMap((r) => r.changes.map((c) => ({ ...r, changes: [{ key: c.key, from: c.to, to: c.from }] })));
  console.log(`apply of ${last.at}: ${rows.length} field(s) go back to their old value`);
  for (const r of rows.slice(0, 20)) console.log(`  ${r.handle}  ${r.changes[0].key}: ${r.changes[0].from ?? '—'} -> ${r.changes[0].to ?? '—'}`);
  if (!confirm) return console.log('\nNothing written. Add --confirm to write.');
  report(write(rows));
  save('applied.json', applied.slice(0, -1));
  commit('specs: restored');
}

// -------------------------------------------------------------------- main

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const usage = 'usage: npm run specs [-- <handle> | <count>] | apply [<handle>] [--reviewed] [--reject 12,45] [--confirm] | restore [--confirm]';
  const flags = { confirm: false, reviewed: false, reject: [] };
  const positional = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--confirm') flags.confirm = true;
    else if (args[i] === '--reviewed') flags.reviewed = true;
    else if (args[i] === '--reject' && /^\d+(,\d+)*$/.test(args[i + 1] ?? '')) flags.reject = args[++i].split(',').map(Number);
    else if (args[i].startsWith('-')) die(usage);
    else positional.push(args[i]);
  }
  const [cmd, arg] = positional;
  try {
    if (!existsSync(BACKUP)) die(`no backup repo at ${BACKUP}: clone unicomultiplo/store-backups there first`);
    mkdirSync(DIR, { recursive: true });
    checkScopes();
    if (cmd === 'apply') apply(arg, flags);
    else if (cmd === 'restore') restore(flags.confirm);
    else if (!arg) await specs(cmd);
    else die(usage);
  } catch (err) {
    die(err.message);
  }
}

export { write, compare, rowKey };
