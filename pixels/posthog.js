// Shopify custom pixel (Settings > Customer events): paste after every merge. Uses sandbox globals analytics, browser.
const TOKEN = 'phc_ojFENTkTQSNcL85T5pMmwm8JzvW6ubCB6PNmWpharcTF';
const API = 'https://t.unicoemultiplo.com/batch/';

const parse = (v) => {
  if (!v) return null;
  try { return JSON.parse(v); } catch (e) {}
  try { return JSON.parse(decodeURIComponent(v)); } catch (e) { return null; }
};
const num = (m) => (m && m.amount != null ? Number(m.amount) : undefined);
const lines = (c) => (c.lineItems || []).map((l) => ({
  product_id: l.variant?.product?.id, variant_id: l.variant?.id, title: l.title,
  vendor: l.variant?.product?.vendor, quantity: l.quantity, price: num(l.variant?.price),
}));
const common = (c) => ({
  subtotal: num(c.subtotalPrice), item_count: (c.lineItems || []).reduce((n, l) => n + (l.quantity || 0), 0),
  line_items: lines(c),
});

function initialProps(i) {
  const p = {};
  if (!i) return p;
  let ref = '';
  try { ref = new URL(i.r).host; } catch (e) {}
  p.$initial_referrer = i.r || '$direct';
  p.$initial_referring_domain = ref || '$direct';
  try {
    const u = new URL(i.u);
    p.$initial_current_url = i.u;
    u.searchParams.forEach((v, k) => { if (/^utm_/.test(k)) p['$initial_' + k] = v; });
  } catch (e) {}
  return p;
}

// Digits are valid hex; the checkout fires once, this only guards a replayed event.
const uuidFromDigits = (id) => {
  const d = String(id).replace(/\D/g, '').slice(-32).padStart(32, '0');
  return [d.slice(0, 8), d.slice(8, 12), d.slice(12, 16), d.slice(16, 20), d.slice(20)].join('-');
};

async function who() {
  const iub = parse(await browser.cookie.get('_iub_cs-56419939'));
  const granted = !!iub && (iub.consent === true || iub.purposes?.['4'] === true);
  const ph = granted ? parse(await browser.cookie.get(`ph_${TOKEN}_posthog`)) : null;
  return { granted, ph: ph?.distinct_id && ph.distinct_id !== '$posthog_cookieless' ? ph : null };
}

async function send(name, ev, props, ids) {
  const { granted, ph } = await who();
  const doc = ev.context.document, loc = doc.location, now = Date.now();
  // Checkout token sits in the path; query strings can carry recovery keys.
  const path = loc.pathname.replace(/(\/checkouts\/(?:cn?\/)?)[^/]+/, '$1:token');
  const ua = ev.context.navigator.userAgent || '';
  const p = {
    ...props, $current_url: loc.origin + path, $pathname: path, $host: loc.host, $referrer: doc.referrer,
    $timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    $raw_user_agent: ua.length > 1000 ? ua.slice(0, 997) + '...' : ua,
    $viewport_width: ev.context.window?.innerWidth,
    $lib: 'shopify_custom_pixel', source: 'shopify_pixel', shopify_event_id: ev.id,
  };
  let id = null, uuid;
  const batch = [];
  if (ph) {
    id = ph.distinct_id; p.$device_id = ph.$device_id; Object.assign(p, ids);
    const s = ph.$sesid;
    if (Array.isArray(s) && now - s[0] < 18e5 && now - s[2] < 864e5) p.$session_id = s[1];
    p.$process_person_profile = ph.$user_state === 'identified' || ph.$epp === true;
  } else if (granted) Object.assign(p, ids);
  const email = granted && name === 'checkout_completed' && ev.data.checkout?.email?.trim().toLowerCase();
  if (email && ph?.$user_state !== 'identified') {
    if (ph) {
      batch.push({
        event: '$identify', distinct_id: email, timestamp: ev.timestamp,
        properties: { ...p, $anon_distinct_id: ph.distinct_id, $set: { email }, $set_once: initialProps(ph.$initial_person_info) },
      });
    } else p.$set = { email };
    id = email; p.$process_person_profile = true;
  }
  if (!id) {
    id = '$posthog_cookieless'; p.$cookieless_mode = true; p.$process_person_profile = false;
    delete p.order_id; delete p.checkout_token; delete p.$device_id; delete p.$session_id;
  }
  if (p.order_id) uuid = uuidFromDigits(p.order_id);
  batch.push({ event: name, distinct_id: id, timestamp: ev.timestamp, properties: p, uuid });
  // No Content-Type: a text/plain body is a CORS-simple request, so keepalive needs no preflight.
  fetch(API, { method: 'POST', keepalive: true, body: JSON.stringify({ api_key: TOKEN, batch }) }).catch(() => {});
}

const on = (shopifyName, name, build) => analytics.subscribe(shopifyName, async (ev) => {
  try {
    const c = ev.data?.checkout;
    const [props, ids] = build(ev.data, c) || [];
    await send(name, ev, props || {}, ids || {});
  } catch (e) {}
});
const withToken = (c) => ({ checkout_token: c?.token });

on('product_added_to_cart', 'product_added_to_cart', (d) => {
  const l = d.cartLine, m = l?.merchandise;
  return [{
    product_id: m?.product?.id, product_title: m?.product?.title, vendor: m?.product?.vendor,
    product_type: m?.product?.type, variant_id: m?.id, variant_title: m?.title, price: num(m?.price),
    quantity: l?.quantity, line_cost: num(l?.cost?.totalAmount),
  }];
});
on('checkout_started', 'checkout_started', (d, c) => [common(c), withToken(c)]);
on('checkout_contact_info_submitted', 'checkout_contact_info_submitted', (d, c) => [{}, withToken(c)]);
on('checkout_address_info_submitted', 'checkout_address_info_submitted', (d, c) => [
  { shipping_country: c.shippingAddress?.countryCode, shipping_province: c.shippingAddress?.provinceCode }, withToken(c)]);
on('checkout_shipping_info_submitted', 'checkout_shipping_info_submitted', (d, c) => {
  const o = c.delivery?.selectedDeliveryOptions?.[0];
  return [{ delivery_type: o?.type, delivery_title: o?.title, shipping_price: num(c.shippingLine?.price) }, withToken(c)];
});
on('payment_info_submitted', 'payment_info_submitted', (d, c) => [{}, withToken(c)]);
on('checkout_completed', 'checkout_completed', (d, c) => {
  const o = c.delivery?.selectedDeliveryOptions?.[0], t = c.transactions?.[0], disc = c.discountApplications || [];
  const codes = disc.filter((x) => x.type === 'DISCOUNT_CODE').map((x) => x.title);
  return [{
    ...common(c), revenue: num(c.totalPrice), currency: c.currencyCode, shipping: num(c.shippingLine?.price),
    tax: num(c.totalTax), discount_total: num(c.discountsAmount), coupon: codes.join(',') || undefined,
    discount_titles: disc.map((x) => x.title), is_first_order: c.order?.customer?.isFirstOrder,
    gateway: t?.gateway, payment_method: t?.paymentMethod?.type, payment_method_name: t?.paymentMethod?.name,
    delivery_type: o?.type, delivery_title: o?.title,
    vendors: [...new Set((c.lineItems || []).map((l) => l.variant?.product?.vendor).filter(Boolean))],
  }, { order_id: c.order?.id, ...withToken(c) }];
});
analytics.subscribe('alert_displayed', async (ev) => {
  try {
    const a = ev.data?.alert; // never a.value: it is what the buyer typed
    await send('checkout_alert_displayed', ev, { alert_type: a?.type, alert_target: a?.target, alert_message: a?.message }, {});
  } catch (e) {}
});
