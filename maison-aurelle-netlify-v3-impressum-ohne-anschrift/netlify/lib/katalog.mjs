import { getStore } from '@netlify/blobs';
import seed from '../../maison-aurelle-netlify/produkte.json' with { type: 'json' };

// Gleiche Regel wie im Browser (index.html), damit Marken-Schlüssel übereinstimmen.
export const slug = s =>
  String(s ?? '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'x';

// globalThis.__MA_STORE__ nur für automatisierte Tests
export const store = () => globalThis.__MA_STORE__ || getStore({ name: 'maison-aurelle', consistency: 'strong' });

export const demoSeed = seed;
const normalize = p => ({ ...p, brand: p.brand || 'Maison Aurelle', more: p.more || [] });

// Der Katalog liegt dauerhaft im Netlify-Speicher (Blobs). Beim allerersten Aufruf
// wird er aus produkte.json übernommen.
export async function loadCatalog() {
  const data = await store().get('katalog', { type: 'json' }).catch(() => null);
  if (data && Array.isArray(data.products)) return { products: data.products, brands: data.brands || {} };
  return { products: seed.map(normalize), brands: {} };
}

export const saveCatalog = c => store().setJSON('katalog', { products: c.products, brands: c.brands });
