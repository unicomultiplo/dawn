import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';

const code = fs.readFileSync(new URL('./posthog.js', import.meta.url), 'utf8');
const TOKEN = 'phc_ojFENTkTQSNcL85T5pMmwm8JzvW6ubCB6PNmWpharcTF';
const GRANTED = JSON.stringify({ consent: true });

// Loads the pixel with mocked sandbox globals; returns the handlers and the fetch calls.
function load(cookies) {
  const handlers = {}, calls = [];
  const sandbox = {
    analytics: { subscribe: (n, h) => { handlers[n] = h; } },
    browser: { cookie: { get: async (k) => cookies[k] } },
    fetch: (url, init) => { calls.push({ url, init, body: JSON.parse(init.body) }); return Promise.resolve(); },
    Intl, Date, JSON, URL, Array, Object, Number, String, Set, Promise,
  };
  vm.runInNewContext(code, sandbox);
  return { handlers, calls };
}

const ctx = (pathname = '/checkouts/cn/abc123/en-it') => ({
  document: { location: { origin: 'https://www.unicoemultiplo.com', pathname, host: 'www.unicoemultiplo.com', search: '?key=secret' }, referrer: '' },
  navigator: { userAgent: 'UA' }, window: { innerWidth: 400 },
});
const ev = (data, pathname) => ({ id: 'e1', timestamp: '2026-12-20T10:00:00Z', context: ctx(pathname), data });
const completed = {
  checkout: {
    token: 'tok', email: ' Foo@Bar.it ', currencyCode: 'EUR', totalPrice: { amount: 120.5 }, subtotalPrice: { amount: 100 },
    order: { id: 'gid://shopify/OrderIdentity/12345', customer: { isFirstOrder: true } },
    discountApplications: [{ type: 'DISCOUNT_CODE', title: 'SAVE' }, { type: 'AUTOMATIC', title: 'Auto' }],
    transactions: [{ gateway: 'stripe', paymentMethod: { type: 'creditCard', name: 'visa' } }],
    lineItems: [{ title: 'Tazza', quantity: 2, variant: { id: 'v1', price: { amount: 50 }, product: { id: 'p1', vendor: 'Seletti' } } }],
  },
};
const phCookie = (o) => encodeURIComponent(JSON.stringify(o));
const fresh = Date.now();
const key = `ph_${TOKEN}_posthog`;
const run = async (cookies, name, e) => { const l = load(cookies); await l.handlers[name](e); return l.calls; };

test('consented + identified cookie: cookie id, session, no identify', async () => {
  const calls = await run({ '_iub_cs-56419939': GRANTED, [key]: phCookie({ distinct_id: 'me@x.it', $device_id: 'd', $user_state: 'identified', $sesid: [fresh - 1000, 'sess', fresh - 5000] }) }, 'checkout_completed', ev(completed));
  const b = calls[0].body.batch;
  assert.equal(b.length, 1);
  assert.equal(b[0].distinct_id, 'me@x.it');
  assert.equal(b[0].properties.$session_id, 'sess');
  assert.equal(b[0].properties.$device_id, 'd');
  assert.equal(b[0].properties.order_id, 'gid://shopify/OrderIdentity/12345');
  assert.equal(b[0].properties.revenue, 120.5);
  assert.equal(b[0].properties.coupon, 'SAVE');
  assert.equal(b[0].properties.is_first_order, true);
  assert.deepEqual(b[0].properties.vendors, ['Seletti']);
  assert.match(b[0].uuid, /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
});

test('consented + anonymous cookie: identify batch, anon id, set_once UTMs', async () => {
  const c = { distinct_id: 'anon1', $device_id: 'd', $user_state: 'anonymous', $sesid: [fresh, 's', fresh], $initial_person_info: { r: 'https://google.com/x', u: 'https://www.unicoemultiplo.com/?utm_source=nl&utm_medium=mail' } };
  const calls = await run({ '_iub_cs-56419939': GRANTED, [key]: phCookie(c) }, 'checkout_completed', ev(completed));
  const [idn, pur] = calls[0].body.batch;
  assert.equal(idn.event, '$identify');
  assert.equal(idn.distinct_id, 'foo@bar.it');
  assert.equal(idn.properties.$process_person_profile, true);
  assert.equal(idn.properties.$anon_distinct_id, 'anon1');
  assert.deepEqual(idn.properties.$set, { email: 'foo@bar.it' });
  assert.equal(idn.properties.$set_once.$initial_utm_source, 'nl');
  assert.equal(idn.properties.$set_once.$initial_referring_domain, 'google.com');
  assert.equal(pur.event, 'checkout_completed');
  assert.equal(pur.distinct_id, 'foo@bar.it');
});

test('stale $sesid is not sent', async () => {
  const c = { distinct_id: 'a', $sesid: [fresh - 31 * 60e3, 'old', fresh - 60e3] };
  const calls = await run({ '_iub_cs-56419939': GRANTED, [key]: JSON.stringify(c) }, 'checkout_started', ev(completed));
  assert.equal('$session_id' in calls[0].body.batch[0].properties, false);
  const c2 = { distinct_id: 'a', $sesid: [fresh, 'old', fresh - 25 * 3600e3] };
  const calls2 = await run({ '_iub_cs-56419939': GRANTED, [key]: JSON.stringify(c2) }, 'checkout_started', ev(completed));
  assert.equal('$session_id' in calls2[0].body.batch[0].properties, false);
});

test('consented, no PostHog cookie: purchase under the email', async () => {
  const calls = await run({ '_iub_cs-56419939': GRANTED }, 'checkout_completed', ev(completed));
  const b = calls[0].body.batch;
  assert.equal(b.length, 1);
  assert.equal(b[0].distinct_id, 'foo@bar.it');
  assert.deepEqual(b[0].properties.$set, { email: 'foo@bar.it' });
  assert.equal(b[0].properties.order_id, 'gid://shopify/OrderIdentity/12345');
});

test('not consented: cookieless, no order id, token, uuid or email', async () => {
  const calls = await run({ [key]: phCookie({ distinct_id: 'a' }) }, 'checkout_completed', ev(completed));
  const b = calls[0].body.batch;
  assert.equal(b.length, 1);
  const p = b[0].properties;
  assert.equal(b[0].distinct_id, '$posthog_cookieless');
  assert.equal(p.$cookieless_mode, true);
  assert.equal(p.$process_person_profile, false);
  assert.equal(p.$raw_user_agent, 'UA');
  assert.equal(p.$host, 'www.unicoemultiplo.com');
  assert.ok(p.$timezone);
  assert.equal(p.revenue, 120.5);
  assert.equal(b[0].uuid, undefined);
  for (const k of ['order_id', 'checkout_token', '$session_id', '$set']) assert.equal(k in p, false, k);
  assert.equal(calls[0].init.body.includes('foo@bar.it'), false);
});

test('consented, no cookie, no email: cookieless', async () => {
  const d = { checkout: { ...completed.checkout, email: null } };
  const calls = await run({ '_iub_cs-56419939': GRANTED }, 'checkout_completed', ev(d));
  const b = calls[0].body.batch[0];
  assert.equal(b.distinct_id, '$posthog_cookieless');
  assert.equal('order_id' in b.properties, false);
  assert.equal(b.uuid, undefined);
});

test('alert_displayed never sends value', async () => {
  const calls = await run({}, 'alert_displayed', ev({ alert: { type: 'error', target: 'email', message: 'Invalid', value: 'me@secret.it' } }));
  const b = calls[0].body.batch[0];
  assert.equal(b.event, 'checkout_alert_displayed');
  assert.equal(b.properties.alert_message, 'Invalid');
  assert.equal(calls[0].init.body.includes('secret'), false);
});

test('checkout token is masked in the URL and the query is dropped', async () => {
  const calls = await run({}, 'checkout_started', ev(completed));
  const p = calls[0].body.batch[0].properties;
  assert.equal(p.$pathname, '/checkouts/cn/:token/en-it');
  assert.equal(p.$current_url, 'https://www.unicoemultiplo.com/checkouts/cn/:token/en-it');
});

test('referrer is masked like the current URL, for cookieless too', async () => {
  const e = ev(completed);
  e.context.document.referrer = 'https://www.unicoemultiplo.com/checkouts/cn/abc123/en-it?key=secret#x';
  const p = (await run({}, 'checkout_started', e))[0].body.batch[0].properties;
  assert.equal(p.$referrer, 'https://www.unicoemultiplo.com/checkouts/cn/:token/en-it');
  e.context.document.referrer = 'not a url';
  assert.equal((await run({}, 'checkout_started', e))[0].body.batch[0].properties.$referrer, '');
});

test('request: POST, keepalive, no Content-Type, api key', async () => {
  const calls = await run({}, 'checkout_started', ev(completed));
  assert.equal(calls[0].url, 'https://t.unicoemultiplo.com/batch/');
  assert.equal(calls[0].init.keepalive, true);
  assert.equal(calls[0].init.method, 'POST');
  assert.equal(calls[0].init.headers, undefined);
  assert.equal(calls[0].body.api_key, TOKEN);
});

test('cookie values parse both URI-encoded and plain', async () => {
  const c = { distinct_id: 'enc', $user_state: 'identified' };
  for (const raw of [JSON.stringify(c), phCookie(c)]) {
    const calls = await run({ '_iub_cs-56419939': encodeURIComponent(GRANTED), [key]: raw }, 'checkout_started', ev(completed));
    assert.equal(calls[0].body.batch[0].distinct_id, 'enc');
  }
});

test('product_added_to_cart maps the cart line, null-safe', async () => {
  const d = { cartLine: { quantity: 2, cost: { totalAmount: { amount: 20 } }, merchandise: { id: 'v', title: 'T', price: { amount: 10 }, product: { id: 'p', title: 'Tazza', vendor: 'S', type: 'Cup' } } } };
  const calls = await run({}, 'product_added_to_cart', ev(d, '/products/x'));
  const p = calls[0].body.batch[0].properties;
  assert.equal(p.line_cost, 20); assert.equal(p.quantity, 2); assert.equal(p.product_title, 'Tazza');
  const empty = await run({}, 'product_added_to_cart', ev({}, '/'));
  assert.equal(empty[0].body.batch[0].event, 'product_added_to_cart');
});

test('a throwing handler is swallowed', async () => {
  const l = load({});
  await l.handlers.checkout_started({ data: null });
  assert.equal(l.calls.length, 0);
});
