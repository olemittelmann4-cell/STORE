import { store } from '../lib/katalog.mjs';

export const config = { path: '/api/bild/*' };

export default async (req) => {
  const key = decodeURIComponent(new URL(req.url).pathname.replace(/^\/api\/bild\//, ''));
  if (!/^[A-Za-z0-9_-]{3,120}$/.test(key)) return new Response('Nicht gefunden', { status: 404 });
  const r = await store().getWithMetadata(key, { type: 'arrayBuffer' }).catch(() => null);
  if (!r) return new Response('Nicht gefunden', { status: 404 });
  return new Response(r.data, {
    headers: {
      'Content-Type': r.metadata?.contentType || 'image/jpeg',
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff'
    }
  });
};
