import { createHash } from 'node:crypto';
import { put } from '@vercel/blob';
import { EDITIONS, UUID, readSmallJson, reply } from './guestbook.mjs';

export const SIDES = { groom: '신랑측', bride: '신부측' };
export const MAX_PEOPLE = 10;

export function makeHandler({ write = put } = {}) {
  return async function (request) {
    if (request.method !== 'POST') return reply(405, { saved: false }, { Allow: 'POST' });
    if (request.headers.get('origin') !== new URL(request.url).origin) return reply(403, { saved: false });
    if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
      return reply(415, { saved: false });
    }
    let input;
    try { input = await readSmallJson(request); } catch { return reply(400, { saved: false }); }
    if (!input || typeof input !== 'object' || Array.isArray(input)) return reply(400, { saved: false });
    const { attend, side, people, meal, edition, id } = input;
    const name = typeof input.name === 'string' ? input.name.normalize('NFC').trim().replace(/\s+/g, ' ') : '';
    const coming = attend === true && Number.isInteger(people) && people >= 1 && people <= MAX_PEOPLE && typeof meal === 'boolean';
    if (!(coming || attend === false) || !name || name.length > 40 || /[\x00-\x1f\x7f]/.test(name) ||
        typeof side !== 'string' || !Object.hasOwn(SIDES, side) || !EDITIONS.includes(edition) || typeof id !== 'string' || !UUID.test(id)) {
      return reply(400, { saved: false });
    }
    // One file per phone and name: answering again replaces the earlier answer,
    // and one phone can still answer for several guests.
    const hash = text => createHash('sha256').update(text).digest('hex');
    const phone = hash((edition === 'march14' ? '0314:' : '') + id.toLowerCase());
    const path = 'rsvp/' + hash(phone + name.replaceAll(' ', '')) + '.json';
    const answer = coming ? { name, side, attend, people, meal } : { name, side, attend };
    const payload = JSON.stringify({ ...answer, edition, phone, receivedAt: new Date().toISOString() }, null, 2) + '\n';
    try {
      await write(path, payload, { access: 'private', addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 60, contentType: 'application/json; charset=utf-8' });
      return reply(201, { saved: true });
    } catch {
      return reply(503, { saved: false });
    }
  };
}

export default { fetch: makeHandler() };
