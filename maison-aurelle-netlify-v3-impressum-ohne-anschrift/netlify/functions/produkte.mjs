import { pbkdf2, timingSafeEqual, randomBytes } from 'node:crypto';
import { promisify } from 'node:util';
import { loadCatalog, saveCatalog, store, slug, demoSeed } from '../lib/katalog.mjs';

export const config = { path: '/api/produkte' };

// Passwort-Prüfung: derselbe PBKDF2-Hash wie bisher im Admin-Bereich. Optional kann in Netlify
// die Variable ADMIN_PW_HASH gesetzt werden, um das Passwort zu ändern.
const SALT = Buffer.from('36764b32c05340f6553b26949423430e', 'hex');
const HASH = (process.env.ADMIN_PW_HASH || '84f78154e7370658b117761c3c9c53457bf32711551f1e4e3824be50781b8ac5').trim().toLowerCase();

class UErr extends Error {}
const json = (d, status = 200) => Response.json(d, { status, headers: { 'Cache-Control': 'no-store' } });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' ? parseFloat(v) : NaN);
const r2 = n => Math.round(n * 100) / 100;

async function isAdmin(pw) {
  if (typeof pw !== 'string' || !pw || pw.length > 200) return false;
  const dk = await promisify(pbkdf2)(Buffer.from(pw, 'utf8'), SALT, 200000, 32, 'sha256');
  const want = Buffer.from(HASH, 'hex');
  return want.length === dk.length && timingSafeEqual(dk, want);
}

const blobKey = url => (typeof url === 'string' && url.startsWith('/api/bild/') ? url.slice(10) : null);
const dropBlob = async url => { const k = blobKey(url); if (k) await store().delete(k).catch(() => {}); };

async function putImage(dataUrl, prefix) {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl));
  if (!m) throw new UErr('Ein Bild hat ein ungültiges Format (erlaubt: JPG, PNG, WebP).');
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > 2_000_000) throw new UErr('Ein Bild ist zu groß. Bitte ein kleineres Bild wählen.');
  const key = `${prefix}-${randomBytes(5).toString('hex')}`;
  await store().set(key, buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), { metadata: { contentType: m[1] } });
  return '/api/bild/' + key;
}

// Titelbild muss ein Freisteller sein: Dateiformat mit Transparenz (PNG mit Alpha, WebP mit Alpha)
function coverHasAlpha(dataUrl) {
  const m = /^data:image\/(png|webp|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl));
  if (!m) return false;
  const b = Buffer.from(m[2], 'base64');
  if (m[1] === 'png') {
    if (b.length < 33 || b.toString('latin1', 1, 4) !== 'PNG') return false;
    return b[25] === 4 || b[25] === 6 || b.includes(Buffer.from('tRNS'));
  }
  if (m[1] === 'webp') {
    if (b.length < 30 || b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WEBP') return false;
    const ty = b.toString('latin1', 12, 16);
    if (ty === 'VP8X') return (b[20] & 0x10) !== 0;
    if (ty === 'VP8L') return ((((b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24)) >>> 28) & 1) === 1);
    return false;
  }
  return false;
}

// Markenbilder, deren Marke keine Produkte mehr hat, aufräumen
async function pruneBrands(c) {
  const used = new Set(c.products.map(p => slug(p.brand)));
  for (const k of Object.keys(c.brands)) {
    if (!used.has(k)) { await dropBlob(c.brands[k]?.img); delete c.brands[k]; }
  }
}

export default async (req) => {
  if (req.method === 'GET') return json(await loadCatalog());
  if (req.method !== 'POST') return json({ error: 'Nicht erlaubt.' }, 405);

  if (!(await isAdmin(req.headers.get('x-admin-pw')))) {
    await sleep(1500);
    return json({ error: 'Falsches Passwort.' }, 401);
  }
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') return json({ error: 'Ungültige Anfrage.' }, 400);

  try {
    if (body.op === 'login') return json({ ok: true });
    const c = await loadCatalog();

    if (body.op === 'save') {
      const src = body.product || {};
      const name = str(src.name, 120);
      const price = num(src.price), old = num(src.old) || 0;
      if (!name) throw new UErr('Bitte einen Produktnamen angeben.');
      if (!(price >= 0.5 && price <= 100000)) throw new UErr('Der Preis muss zwischen 0,50 € und 100.000 € liegen.');
      if (!(old >= 0 && old <= 1000000)) throw new UErr('Der Neupreis ist ungültig.');
      const sizes = Array.isArray(src.sizes) ? [...new Set(src.sizes.map(s => str(s, 20)).filter(Boolean))].slice(0, 100) : [];
      if (!sizes.length) throw new UErr('Bitte mindestens eine Größe wählen.');
      const images = Array.isArray(body.images) ? body.images : [];
      if (images.length > 10) throw new UErr('Maximal 10 Bilder pro Produkt.');
      if (images.length && !body.legacy && !coverHasAlpha(images[0])) throw new UErr('Das Titelbild (erstes Bild) muss ein Freisteller ohne Hintergrund sein (PNG oder WebP mit transparentem Hintergrund).');

      let id = typeof src.id === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(src.id) ? src.id : null;
      const existing = id ? c.products.find(p => p.id === id) : null;
      if (!id) id = 'p' + Date.now().toString(36) + randomBytes(3).toString('hex');
      if (!existing && !images.length) throw new UErr('Bitte mindestens ein Bild wählen.');

      let urls = null;
      if (images.length) { urls = []; for (const d of images) urls.push(await putImage(d, 'bild-' + id)); }
      const oldImgs = existing ? [existing.img, ...(existing.more || [])] : [];

      const product = {
        id, name, brand: str(src.brand, 60) || 'Maison Aurelle', cat: str(src.cat, 40) || 'Neu',
        price: r2(price), old: r2(old), sizes, desc: str(src.desc, 2000), note: str(src.note, 240),
        img: urls ? urls[0] : existing.img, more: urls ? urls.slice(1) : existing.more || [],
        added: existing ? existing.added : Date.now()
      };
      if (existing) c.products[c.products.indexOf(existing)] = product; else c.products.push(product);
      await pruneBrands(c);
      await saveCatalog(c);
      if (urls) for (const u of oldImgs) await dropBlob(u);
      return json(c);
    }

    if (body.op === 'demo') {
      const have = new Set(c.products.map(p => p.id));
      let n = 0;
      for (const p of demoSeed) {
        if (!have.has(p.id)) { c.products.push({ ...p, brand: p.brand || 'Maison Aurelle', more: p.more || [] }); n++; continue; }
        // Beispielprodukte mit alten Platzhalter-Bildern bekommen die neuen Produktbilder
        const ex = c.products.find(x => x.id === p.id);
        if (ex && typeof ex.img === 'string' && ex.img.startsWith('data:image/svg+xml') && ex.img !== p.img) { ex.img = p.img; ex.more = p.more || []; n++; }
        if (ex && !ex.note && p.note) { ex.note = p.note; n++; }
      }
      if (n) await saveCatalog(c);
      return json(c);
    }

    if (body.op === 'delete') {
      const p = c.products.find(x => x.id === body.id);
      if (!p) throw new UErr('Produkt nicht gefunden.');
      c.products = c.products.filter(x => x !== p);
      await pruneBrands(c);
      await saveCatalog(c);
      for (const u of [p.img, ...(p.more || [])]) await dropBlob(u);
      return json(c);
    }

    if (body.op === 'brand') {
      const sl = str(body.slug, 80);
      const prods = c.products.filter(p => slug(p.brand) === sl);
      if (!prods.length) throw new UErr('Marke nicht gefunden.');
      const newName = str(body.name, 60);
      let cur = sl;
      if (newName && slug(newName) !== sl) {
        const ns = slug(newName);
        prods.forEach(p => { p.brand = newName; });
        if (c.brands[sl] && !c.brands[ns]) c.brands[ns] = c.brands[sl];
        else if (c.brands[sl]) await dropBlob(c.brands[sl].img);
        delete c.brands[sl];
        cur = ns;
      } else if (newName) prods.forEach(p => { p.brand = newName; });
      if (body.removeImage && c.brands[cur]) { await dropBlob(c.brands[cur].img); delete c.brands[cur]; }
      if (body.image) {
        const url = await putImage(body.image, 'marke-' + cur);
        if (c.brands[cur]) await dropBlob(c.brands[cur].img);
        c.brands[cur] = { img: url };
      }
      await saveCatalog(c);
      return json(c);
    }
    return json({ error: 'Unbekannte Aktion.' }, 400);
  } catch (e) {
    if (e instanceof UErr) return json({ error: e.message }, 400);
    console.error('produkte:', e);
    return json({ error: 'Speichern fehlgeschlagen. Bitte erneut versuchen.' }, 500);
  }
};
