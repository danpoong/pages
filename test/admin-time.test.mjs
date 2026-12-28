import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { makeAdmin } from '../api/guestbook-admin.mjs';

test('admin shows Seoul receipt dates across the new year for messages, RSVP and uploads', async () => {
  const receivedAt = '2026-12-31T15:05:00.000Z';
  const earlier = '2026-12-31T14:59:00.000Z';
  const entries = new Map([
    ['messages/'+'a'.repeat(64)+'.json', {name:'가을', message:'축하해요', receivedAt}],
    ['rsvp/'+'b'.repeat(64)+'.json', {name:'겨울', side:'groom', attend:true, people:2, meal:true, receivedAt}],
    ['rsvp/'+'c'.repeat(64)+'.json', {name:'봄', side:'bride', attend:false, receivedAt:earlier}],
    ['photo-notes/'+'d'.repeat(64)+'.json', {name:'여름', type:'image/jpeg', size:2345678,
      path:'guestphotos/'+'e'.repeat(64)+'.jpg', receivedAt}],
  ]);
  const secret = randomUUID();
  const admin = makeAdmin({
    secret:()=>secret,
    listFiles:async ({prefix})=>({blobs:[...entries.keys()].filter(p=>p.startsWith(prefix)).map(pathname=>({pathname}))}),
    readFile:async path=>({stream:Response.json(entries.get(path)).body}),
  });
  const origin = 'https://example.org', url = origin+'/guestbook-admin';
  assert.doesNotMatch(await (await admin(new Request(url))).text(), /<time|축하해요/);
  const login = await admin(new Request(url, {method:'POST', headers:{origin},
    body:new URLSearchParams({action:'login',password:secret})}));
  assert.equal(login.status,303);
  const headers = {cookie:login.headers.get('set-cookie').split(';')[0]};
  const dashboard = await (await admin(new Request(url,{headers}))).text();
  const photos = await (await admin(new Request(url+'?photos',{headers}))).text();
  const time = '<time datetime="'+receivedAt+'">2027년 1월 1일 오전 12:05</time>';
  assert.ok(dashboard.includes('<strong>가을</strong>'+time));
  assert.ok(dashboard.includes('2명 · 식사</b><small>최종 응답 · '+time));
  assert.ok(dashboard.includes('불참</i></b><small>최종 응답 · <time datetime="'+earlier+'">2026년 12월 31일 오후 11:59</time>'));
  assert.ok(photos.includes(time+'JPG'));
});
