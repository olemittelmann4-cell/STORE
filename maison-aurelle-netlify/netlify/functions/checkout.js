// Läuft auf dem Server (Netlify). Der geheime Schlüssel steht nur in der Umgebungsvariable STRIPE_SECRET_KEY.
const J = (statusCode, obj) => ({ statusCode, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(obj) });

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return J(405, { error: 'Nur POST erlaubt.' });
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return J(500, { error: 'STRIPE_SECRET_KEY fehlt auf dem Server.' });

  // Adresse der eigenen Seite (Netlify setzt URL automatisch; SITE_URL kann sie überschreiben)
  const base = (process.env.SITE_URL || process.env.URL || ('https://' + (event.headers['x-forwarded-host'] || event.headers.host))).replace(/\/$/, '');

  // Preise kommen NUR aus produkte.json der veröffentlichten Seite, nie vom Browser.
  let cat;
  try {
    const r = await fetch(base + '/produkte.json');
    if (!r.ok) throw new Error('HTTP ' + r.status);
    cat = await r.json();
  } catch (e) { return J(500, { error: 'Produktkatalog nicht gefunden.' }); }

  let body = {};
  try { body = JSON.parse(event.body || '{}'); } catch (e) { return J(400, { error: 'Warenkorb ungültig.' }); }
  const items = body.items || [];
  if (!Array.isArray(items) || !items.length || items.length > 20) return J(400, { error: 'Warenkorb ungültig.' });

  const f = new URLSearchParams();
  f.set('mode', 'payment');
  f.set('success_url', base + '/#danke');
  f.set('cancel_url', base + '/#warenkorb');
  f.set('billing_address_collection', 'required');
  ['DE', 'AT', 'CH'].forEach((c, i) => f.set(`shipping_address_collection[allowed_countries][${i}]`, c));
  let sum = 0;
  for (let n = 0; n < items.length; n++) {
    const it = items[n], p = cat.find(x => x.id === it.id), q = Math.floor(Number(it.qty));
    if (!p || !p.sizes.includes(it.size) || !(q >= 1 && q <= 10)) return J(400, { error: 'Ungültiger Artikel im Warenkorb.' });
    const cents = Math.round(p.price * 100); sum += cents * q;
    f.set(`line_items[${n}][quantity]`, q);
    f.set(`line_items[${n}][price_data][currency]`, 'eur');
    f.set(`line_items[${n}][price_data][unit_amount]`, cents);
    f.set(`line_items[${n}][price_data][product_data][name]`, `${p.name} (Größe ${it.size})`);
    f.set(`line_items[${n}][price_data][product_data][metadata][size]`, it.size);
    f.set(`line_items[${n}][price_data][product_data][metadata][product_id]`, p.id);
  }
  f.set('shipping_options[0][shipping_rate_data][type]', 'fixed_amount');
  f.set('shipping_options[0][shipping_rate_data][display_name]', 'Standardversand');
  f.set('shipping_options[0][shipping_rate_data][fixed_amount][amount]', sum >= 15000 ? 0 : 690);
  f.set('shipping_options[0][shipping_rate_data][fixed_amount][currency]', 'eur');

  const r = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: f
  });
  const d = await r.json();
  if (!r.ok) return J(502, { error: 'Stripe: ' + ((d.error && d.error.message) || 'Fehler') });
  return J(200, { url: d.url });
};
