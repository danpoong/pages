// Inlined before the body so even a slow connection opens on the right page.
const invitationTime = (() => {
  const edition = document.currentScript.dataset.edition;
  const ceremony = Date.parse(document.currentScript.dataset.ceremony);
  const day = 86400000, kst = 9 * 3600000;
  const koreanDay = ms => Math.floor((ms + kst) / day);
  const midnight = koreanDay(ceremony) * day - kst;
  const tomorrow = midnight + day;
  const close = Number(document.currentScript.dataset.close);
  function phaseAt(ms) {
    if (ms < midnight) return 'before';
    if (ms < ceremony) return 'today';
    if (ms < tomorrow) return 'started';
    return 'thanks';
  }

  // Shared previews start at a known time. Arbitrary test dates stay local.
  const preview = new URLSearchParams(location.search).get('preview');
  const previewTime = new Map([
    ['rsvp', Math.min(Date.now(), midnight - day)],
    ['day', midnight + 12 * 3600000],
    ['started', ceremony],
    ['thanks', tomorrow],
    ['closed', close]
  ]).get(preview);
  let offset = 0;
  if (previewTime !== undefined) {
    offset = previewTime - Date.now();
  } else if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
    if (/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(preview)) {
      const start = Date.parse(preview + '+09:00');
      if (Number.isFinite(start)) offset = start - Date.now();
    }
  }
  const now = () => Date.now() + offset;
  const root = document.documentElement;
  const phase = phaseAt(now());
  root.classList.add('js');
  root.dataset.phase = phase;
  const full = /^#(full|top|invite|photos|day)$/.test(location.hash) ||
    (phase === 'thanks' && /^#(way|rides|gift)$/.test(location.hash));
  root.classList.toggle('compact', phase !== 'before' && !full);
  const photoState = () => now()<midnight?'early':now()<close?'open':'closed';
  const previewQuery = previewTime !== undefined ? '?preview='+preview : '';
  return { edition, ceremony, koreanDay, now, phaseAt, midnight, tomorrow, close, photoState, previewQuery, preview: previewTime !== undefined, rsvpPreview: preview === 'rsvp' };
})();
