import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { makeHandler as rsvp } from '../api/rsvp.mjs';
import { makeHandler as message } from '../api/guestbook.mjs';
import { makePhotos } from '../api/guestphoto.mjs';

const origin = 'https://example.org';
const post = (edition, data) => new Request(origin, {
  method:'POST', headers:{origin, 'content-type':'application/json'},
  body:JSON.stringify({edition, name:'하객', ...data})
});

test('the same guest can reply on both dates and edit only one reply', async () => {
  const rows = new Map();
  const write = async (key, value) => rows.set(key, JSON.parse(value));
  const reply = rsvp({write}), send = message({write});
  const id = randomUUID();
  for (const edition of ['sample1','march14']) {
    assert.ok((await reply(post(edition, {id, side:'bride', attend:true, people:1, meal:true}))).ok);
    assert.ok((await send(post(edition, {id, message:'축하해요', website:''}))).ok);
  }
  assert.ok((await reply(post('march14', {id, side:'bride', attend:false}))).ok);
  assert.deepEqual([...rows.values()].map(r => [r.edition, r.attend ?? r.message]), [
    ['sample1',true], ['sample1','축하해요'], ['march14',false], ['march14','축하해요']
  ]);
});

test('each invitation has its own Korean midnight boundaries and upload grants', async () => {
  const start = Date.parse('2027-03-14T00:00:00+09:00');
  const end = Date.parse('2027-03-22T00:00:00+09:00');
  let now = start-1;
  const api = makePhotos({now:()=>now, key:()=>'test', issue:async grant=>grant.validUntil});
  const files = [{id:randomUUID(), size:20, type:'image/png'}];
  const upload = edition => api(post(edition, {action:'start', files}));
  const grant = async edition => (await (await upload(edition)).json()).uploads[0];
  assert.equal((await upload('march14')).status, 410);
  assert.equal((await upload('unknown')).status, 400);
  now = start;
  assert.notEqual((await grant('march14')).path, (await grant('sample1')).path);
  now = end-1;
  assert.equal((await upload('sample1')).status, 410);
  assert.equal((await grant('march14')).token, end);
  now = end;
  assert.equal((await upload('march14')).status, 410);
});
