import { cp, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { domainToASCII, fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { weddings, period, count, photoMB, videoMB } from './guestphoto/config.mjs';

const here = (path) => new URL(path, import.meta.url);
const page = await readFile(here('./index.html'), 'utf8');
const theme = await readFile(here('./themes/friend.css'), 'utf8');
const matchOnce = (input, before, after) => {
  const parts = input.split(before);
  if (parts.length !== 2) throw new Error('Expected one template marker: ' + before);
  return parts.join(after);
};

// Both editions use the same invitation HTML and behavior.
// Only visual markup and styling change for the friend edition.
const friend = matchOnce(
  matchOnce(page, '</head>', '<style>\n' + theme + '\n</style></head>'),
  '<body><main class="shell">',
  '<body class="friend"><main class="shell">'
);
const out = './dist/';
// The invitation shown at the bare domain and at /main. Change this name to switch it.
// The original /main page is still the source of /friend (index.html).
const HOME = 'sample1';
const basename = domainToASCII('지홍유진.love');
if (!basename || !basename.startsWith('xn--')) throw new Error('Invalid IDN');
const publicUrl = (html, path) => html.replace(/(<meta property="og:url" content=")[^"]*/, (_, tag) => tag + 'https://' + basename + '/' + path);

await mkdir(here(out), { recursive: true });
const write = (filename, content) => writeFile(here(out + filename), content, 'utf8');
await Promise.all([
  write('friend.html', friend),
  write('404.html', '<!doctype html><html lang="ko"><meta charset="utf-8"><title>청첩장을 찾을 수 없어요</title><p>주소를 다시 확인해 주세요.</p><a href="/">청첩장으로</a></html>\n'),
]);

// samples/<name>/index.html is served at /<name>. Everything else in that
// folder goes to /assets/<name>/, the shared photos to /assets/photos/ and
// the scripts both samples share to /assets/rsvp.js and /assets/common.js.
// <!-- accounts --> in a sample is filled from accounts.json, <!-- map --> from map.html.
await cp(here('./photos/'), here(out + 'assets/photos/'), { recursive: true });
// admin/ holds the look of /guestbook-admin, whose page is made by api/guestbook-admin.mjs.
await cp(here('./admin/'), here(out + 'assets/admin/'), { recursive: true });
for (const file of ['rsvp.js', 'common.js']) await cp(here('./samples/' + file), here(out + 'assets/' + file));
const escape = text => text.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const accountData = JSON.parse(await readFile(here('./accounts.json'), 'utf8'));
// Only the live invitation receives these accounts. Keep the other sample unchanged.
const homeAccounts = structuredClone(accountData);
for (const [side, key] of [['신랑측', 'WEDDING_GROOM_PARENTS'], ['신부측', 'WEDDING_BRIDE_PARENTS']]) {
  if (!process.env[key]) continue;
  let parents;
  try { parents = JSON.parse(process.env[key]); }
  catch { throw new Error('Invalid JSON for ' + key); }
  if (!Array.isArray(parents) || parents.length !== 2) throw new Error('Expected two parent accounts in ' + key);
  for (const who of ['아버지', '어머니']) {
    const person = homeAccounts[side].find(p => p.who === who);
    const entry = parents.find(p => p?.who === who && p.name === person?.name);
    if (!person || !entry || typeof entry.bank !== 'string' || !entry.bank.trim() ||
        typeof entry.number !== 'string' || !/^\d+(?:-\d+)*$/.test(entry.number)) {
      throw new Error('Check the parent account for ' + side + ' ' + who);
    }
    person.bank = entry.bank.trim();
    person.number = entry.number;
  }
}
const accounts = name => Object.entries(name === HOME ? homeAccounts : accountData).map(([side, people]) =>
  '<details><summary>' + escape(name === 'sample1' ? side.replace(/측$/, ' 측') + ' 계좌번호' : side) + '</summary><ul>' + people.map(({ who, name, bank, number }) => {
    if (!bank !== !number || (number && !/^[\d-]+$/.test(number))) throw new Error('Check the account of ' + name);
    const text = escape(bank + ' ' + number), person = escape(who + ' ' + name);
    return '<li><p><span>' + escape(who) + '</span> ' + escape(name) + '</p>' + (number
      ? '<p class="no">' + text + '</p><button type="button" data-copy="' + text + '" aria-label="' + person + ' 계좌 복사" hidden>복사</button>'
      : '<p class="no none">준비 중</p>') + '</li>';
  }).join('') + '</ul></details>').join('\n    ');
const map = (await readFile(here('./samples/map.html'), 'utf8')).trim();
const sample = async name => matchOnce(matchOnce(await readFile(here('./samples/' + name + '/index.html'), 'utf8'),
  '<!-- accounts -->', accounts(name)), '<!-- map -->', map);
const samples = (await readdir(here('./samples/'), { withFileTypes: true })).filter(d => d.isDirectory()).map(d => d.name);
for (const name of samples) {
  const source = here('./samples/' + name + '/');
  let html = await sample(name);
  await cp(source, here(out + 'assets/' + name + '/'), {
    recursive: true,
    filter: path => !path.endsWith('index.html'),
  });
  // A cached subset can lack characters added to the invitation later.
  if (name === 'sample1') {
    const schedule = await readFile(new URL('schedule.js', source), 'utf8');
    const version = data => createHash('sha256').update(data).digest('hex').slice(0, 12);
    const assets = 'assets/' + name + '/';
    let css = await readFile(new URL('style.css', source), 'utf8');
    for (const file of (await readdir(source)).filter(file => file.endsWith('.woff2'))) {
      const url = '/' + assets + file;
      const updated = url + '?v=' + version(await readFile(new URL(file, source)));
      css = css.replaceAll(url, updated);
      html = html.replaceAll(url, updated);
    }
    await write(assets + 'style.css', css);
    html = html.replace('/' + assets + 'style.css', '/' + assets + 'style.css?v=' + version(css));
    const upload = await build({entryPoints:[fileURLToPath(here('./guestphoto/app.js'))],
      bundle:true,platform:'browser',minify:true,write:false,target:'es2020'});
    const js = upload.outputFiles[0].text;
    await write('assets/guestphoto.js',js);
    const badge = html.match(/<svg class="seal" [^>]*>\s*<g id="jy">[\s\S]*?<\/svg>/)[0];
    let uploadPage = await readFile(here('./guestphoto/index.html'),'utf8');
    uploadPage = matchOnce(uploadPage,'<!-- seal -->',badge)
      .replace('<!-- limits -->',`한 번에 ${count}개 · 사진 ${photoMB}MB · 영상 ${videoMB}MB 이하`)
      .replace('style.css','style.css?v='+version(css)).replace('guestphoto.js','guestphoto.js?v='+version(js));
    // Inline the strokes so the curtain can pause the handwriting on touch.
    html = matchOnce(html, '<!-- signature -->', await readFile(new URL('signature.svg', source), 'utf8'));
    html = html.replace('/assets/rsvp.js', '/assets/rsvp.js?v=' + version(await readFile(here('./samples/rsvp.js'))));
    for (const file of ['app.js', 'veil.js', 'rsvp-dialog.js']) {
      const script = '/' + assets + file;
      html = html.replace(script, script + '?v=' + version(await readFile(new URL(file, source))));
    }
    // Render both invitations from the same content, including link previews for crawlers.
    const ics = await readFile(new URL('wedding.ics', source), 'utf8');
    const instant = ceremony => new Date(ceremony).toISOString().replace(/[-:]|\.000/g, '');
    const original = instant(weddings.sample1.ceremony);
    if (!ics.includes('DTSTART:' + original)) throw Error('Check the calendar start time');
    for (const [edition, path] of [['sample1', ''], ['march14', '0314']]) {
      const wedding = weddings[edition];
      const { day, ceremony, closes } = wedding;
      const weekday = new Intl.DateTimeFormat('ko-KR', {weekday:'long', timeZone:'Asia/Seoul'}).format(Date.parse(ceremony));
      const suffix = path ? '-' + path : '';
      const upload = 'guestphoto' + suffix, calendar = 'wedding' + suffix + '.ics';
      const clock = `<script data-ceremony="${ceremony}" data-close="${closes}" data-edition="${edition}">${schedule}</script>`;
      const render = template => matchOnce(template, '<!-- schedule -->', clock).replaceAll('<!-- period -->', period(wedding));
      const fields = {day, weekday, ceremony, edition, upload, calendar, card:'og' + suffix + '.jpg', replyKey:'wedding-rsvp' + suffix};
      const invite = render(html).replace(/\{\{(\w+)\}\}/g, (_, key) => {
        if (!Object.hasOwn(fields, key)) throw Error('Unknown invitation field: ' + key);
        return escape(String(fields[key]));
      });
      const dated = matchOnce(invite, `<td>${day}</td>`, `<td><b aria-label="${day}일 결혼식">${day}</b></td>`);
      await write((path || name) + '.html', path ? publicUrl(dated, path) : dated);
      await write(upload + '.html', matchOnce(render(uploadPage), 'class="return" href="/"', `class="return" href="/${path}"`));
      // Both the UID and the start time carry the date.
      if (path) await write(assets + calendar, ics.replaceAll(original, instant(ceremony)));
    }
    continue;
  }
  await write(name + '.html', html);
}
const home = await readFile(here(out + HOME + '.html'), 'utf8');
const front = publicUrl(home, '');
await Promise.all([write('index.html', front), write('main.html', front)]);
console.log('Built ' + ['main', '0314', 'friend', 'guestphoto', 'guestphoto-0314', ...samples].map(name => '/' + name).join(', ') + ' for ' + basename + ', home is /' + HOME);
