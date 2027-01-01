import { createHash } from 'node:crypto';
import { head, put } from '@vercel/blob';

const MAX_BYTES = 4096;
export const EDITIONS = ['main', 'friend', 'sample1', 'sample2', 'march14'];
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const reply = (status, body, extra = {}) => Response.json(body, {
  status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...extra },
});

export async function readSmallJson(request) {
  const reader = request.body?.getReader();
  if (!reader || Number(request.headers.get('content-length')) > MAX_BYTES) throw Error('size');
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let total = 0, text = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BYTES) throw Error('size');
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  } finally {
    reader.releaseLock();
  }
}

export function makeHandler({ write = put, lookup = head } = {}) {
  return async function (request) {
    if (request.method !== 'POST') return reply(405, { saved: false }, { Allow: 'POST' });
    if (request.headers.get('origin') !== new URL(request.url).origin) return reply(403, { saved: false });
    if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
      return reply(415, { saved: false });
    }
    let input;
    try { input = await readSmallJson(request); } catch { return reply(400, { saved: false }); }
    if (!input || typeof input !== 'object' || Array.isArray(input)) return reply(400, { saved: false });
    const name = typeof input.name === 'string' ? input.name.normalize('NFC').trim() : '';
    const message = typeof input.message === 'string' ? input.message.normalize('NFC').replace(/\r\n?/g,'\n').trim() : '';
    const { edition, id, website } = input;
    if (!name || name.length > 40 || /[\x00-\x1f\x7f]/.test(name) ||
        !message || message.length > 500 || /[\x00-\x08\x0b-\x1f\x7f]/.test(message) ||
        !EDITIONS.includes(edition) || typeof id !== 'string' || !UUID.test(id) ||
        typeof website !== 'string' || website !== '') {
      return reply(400, { saved: false });
    }
    // Keep names and messages out of filenames and logs. Identical retries use the same key.
    const key = createHash('sha256').update(JSON.stringify([id, edition, name, message])).digest('hex');
    const path = 'messages/' + key + '.json';
    const payload = JSON.stringify({ name, message, edition, receivedAt: new Date().toISOString() }, null, 2) + '\n';
    try {
      await write(path, payload, { access: 'private', addRandomSuffix: false, allowOverwrite: false, contentType: 'application/json; charset=utf-8' });
      return reply(201, { saved: true });
    } catch {
      try {
        const existing = await lookup(path);
        if (existing && existing.pathname === path) return reply(200, { saved: true });
      } catch { /* do not log guest data or storage secrets */ }
      return reply(503, { saved: false });
    }
  };
}

export default { fetch: makeHandler() };
