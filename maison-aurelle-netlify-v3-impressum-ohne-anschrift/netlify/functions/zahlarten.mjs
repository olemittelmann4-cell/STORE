// Liefert die Zahlarten, die im Stripe-Konto (Dashboard > Einstellungen > Zahlungsmethoden) wirklich aktiv sind.
// Der Checkout selbst nutzt "dynamische Zahlungsmethoden": Stripe zeigt dort automatisch genau diese Auswahl an.
export const config = { path: '/api/zahlarten' };

const STANDARD = ['card', 'apple_pay', 'google_pay', 'paypal', 'klarna', 'sepa_debit', 'link'];
const BEKANNT = ['card', 'apple_pay', 'google_pay', 'paypal', 'klarna', 'sepa_debit', 'link', 'revolut_pay', 'eps'];
let cache = null;

export default async () => {
  const headers = { 'Cache-Control': 'public, max-age=300' };
  if (cache && Date.now() - cache.at < 600000) return Response.json(cache.body, { headers });

  let body = { methods: STANDARD, source: 'standard' };
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (key) {
    try {
      const r = await fetch('https://api.stripe.com/v1/payment_method_configurations?limit=10', {
        headers: { Authorization: `Bearer ${key}` }
      });
      if (r.ok) {
        const j = await r.json();
        const liste = (j.data || []).filter(c => c && c.active !== false);
        const cfg = liste.find(c => c.is_default) || liste[0];
        if (cfg) {
          const methods = BEKANNT.filter(k => cfg[k]?.available && cfg[k]?.display_preference?.value === 'on');
          if (methods.length) body = { methods, source: 'stripe' };
        }
      }
    } catch { /* Standardliste bleibt */ }
  }
  cache = { at: Date.now(), body };
  return Response.json(body, { headers });
};
