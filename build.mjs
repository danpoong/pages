import { cp, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { domainToASCII } from 'node:url';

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

await mkdir(here(out), { recursive: true });
const write = (filename, content) => writeFile(here(out + filename), content, 'utf8');
await Promise.all([
  write('friend.html', friend),
  write('404.html', '<!doctype html><html lang="ko"><meta charset="utf-8"><title>청첩장을 찾을 수 없어요</title><p>주소를 다시 확인해 주세요.</p><a href="/">청첩장으로</a></html>\n'),
]);

// samples/<name>/index.html is served at /<name>. Everything else in that
// folder goes to /assets/<name>/, the shared photos to /assets/photos/ and
// the shared attendance form script to /assets/rsvp.js.
await cp(here('./photos/'), here(out + 'assets/photos/'), { recursive: true });
await cp(here('./samples/rsvp.js'), here(out + 'assets/rsvp.js'));
const samples = (await readdir(here('./samples/'), { withFileTypes: true })).filter(d => d.isDirectory()).map(d => d.name);
for (const name of samples) {
  const source = here('./samples/' + name + '/');
  await write(name + '.html', await readFile(new URL('index.html', source), 'utf8'));
  await cp(source, here(out + 'assets/' + name + '/'), {
    recursive: true,
    filter: path => !path.endsWith('index.html'),
  });
}
const home = await readFile(here('./samples/' + HOME + '/index.html'), 'utf8');
const front = home.replace(/(<meta property="og:url" content=")[^"]*/, (_, tag) => tag + 'https://' + basename + '/');
await Promise.all([write('index.html', front), write('main.html', front)]);
console.log('Built ' + ['main', 'friend', ...samples].map(name => '/' + name).join(', ') + ' for ' + basename + ', home is /' + HOME);
