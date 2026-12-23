import { createHash } from 'node:crypto';
import { put } from '@vercel/blob';
import { EDITIONS, UUID, readSmallJson, reply } from './guestbook.mjs';

export const RIDES = { subway: '지하철', bus: '버스', car: '자가용', taxi: '택시' };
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
    const { attend, people, ride, edition, id } = input;
    const coming = attend === true && Number.isInteger(people) && people >= 1 && people <= MAX_PEOPLE &&
      typeof ride === 'string' && Object.hasOwn(RIDES, ride);
    if (!(coming || attend === false) || !EDITIONS.includes(edition) || typeof id !== 'string' || !UUID.test(id)) {
      return reply(400, { saved: false });
    }
    // One file per phone: answering again replaces the earlier answer instead of counting twice.
    const path = 'rsvp/' + createHash('sha256').update(id.toLowerCase()).digest('hex') + '.json';
    const answer = coming ? { attend, people, ride } : { attend };
    const payload = JSON.stringify({ ...answer, edition, receivedAt: new Date().toISOString() }, null, 2) + '\n';
    try {
      await write(path, payload, { access: 'private', addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 60, contentType: 'application/json; charset=utf-8' });
      return reply(201, { saved: true });
    } catch {
      return reply(503, { saved: false });
    }
  };
}

export default { fetch: makeHandler() };
