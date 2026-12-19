import { loadCatalog } from '../lib/katalog.mjs';

export default async (request) => {
  if (request.method !== 'POST') {
    return Response.json({ error: 'Nur POST erlaubt.' }, { status: 405, headers: { Allow: 'POST' } });
  }

  const key = process.env.STRIPE_SECRET_KEY?.trim();
  const checkoutError = { error: 'Zahlung konnte nicht gestartet werden.' };
  if (!key) return Response.json(checkoutError, { status: 503 });

  const body = await request.json().catch(() => null);
  const items = body?.items;
  if (!Array.isArray(items) || !items.length || items.length > 20) {
    return Response.json({ error: 'Warenkorb ungültig.' }, { status: 400 });
  }

  const form = new URLSearchParams({
    mode: 'payment',
    success_url: new URL('/#danke', request.url).href,
    cancel_url: new URL('/#warenkorb', request.url).href,
    billing_address_collection: 'required'
  });
  form.set('custom_text[submit][message]', 'Mit Klick auf „Bezahlen“ geben Sie eine verbindliche Bestellung auf (zahlungspflichtig bestellen). Es gelten die AGB und die Widerrufsbelehrung der Maison Aurelle Mode GmbH.');
  ['DE', 'AT', 'CH'].forEach((country, index) => form.set(`shipping_address_collection[allowed_countries][${index}]`, country));

  const { products: catalog } = await loadCatalog().catch(() => ({ products: null }));
  if (!catalog) return Response.json(checkoutError, { status: 503 });

  let sum = 0;
  for (const [index, item] of items.entries()) {
    const product = catalog.find(entry => entry.id === item?.id);
    const qty = item?.qty;
    if (!product || !product.sizes.includes(item.size)) {
      return Response.json({ error: 'Ein Artikel in Ihrem Warenkorb ist nicht mehr verfügbar. Bitte entfernen Sie ihn und versuchen Sie es erneut.' }, { status: 400 });
    }
    if (!Number.isInteger(qty) || qty < 1 || qty > 10) {
      return Response.json({ error: 'Ungültige Menge im Warenkorb.' }, { status: 400 });
    }
    const cents = Math.round(product.price * 100);
    if (!(cents >= 50)) return Response.json(checkoutError, { status: 400 });
    sum += cents * qty;
    const prefix = `line_items[${index}]`;
    form.set(`${prefix}[quantity]`, qty);
    form.set(`${prefix}[price_data][currency]`, 'eur');
    form.set(`${prefix}[price_data][unit_amount]`, cents);
    form.set(`${prefix}[price_data][product_data][name]`, `${product.name} (Größe ${item.size})`);
    form.set(`${prefix}[price_data][product_data][metadata][size]`, item.size);
    form.set(`${prefix}[price_data][product_data][metadata][product_id]`, product.id);
  }
  form.set('shipping_options[0][shipping_rate_data][type]', 'fixed_amount');
  form.set('shipping_options[0][shipping_rate_data][display_name]', 'Standardversand');
  form.set('shipping_options[0][shipping_rate_data][fixed_amount][amount]', sum >= 15000 ? 0 : 690);
  form.set('shipping_options[0][shipping_rate_data][fixed_amount][currency]', 'eur');

  const stripe = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form
  }).catch(() => null);
  const session = stripe?.ok ? await stripe.json().catch(() => null) : null;
  return session?.url ? Response.json({ url: session.url }) : Response.json(checkoutError, { status: 502 });
};
