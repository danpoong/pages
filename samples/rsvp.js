/* 참석 여부. 이름 없이 고르기만 한다. 같은 폰에서 다시 보내면 앞의 답을 바꾼다 */
(function () {
  var box = document.getElementById('rsvp'); if (!box || !window.fetch || !window.crypto) return;
  var $ = function (s) { return box.querySelector(s); }, form = $('form'), more = $('.rsvp-more'), send = $('[type=submit]'), note = $('[role=status]');
  var out = $('output'), less = $('[data-step="-1"]'), plus = $('[data-step="1"]'), KEY = 'wedding-rsvp', MAX = 10, people = 1, turn = 0, busy = false, mine = {};
  try { mine = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
  function keep() { try { localStorage.setItem(KEY, JSON.stringify(mine)); } catch (e) {} }
  function picked(name) { var e = form.querySelector('[name=' + name + ']:checked'); return e ? e.value : ''; }
  function count(n) { people = Math.min(MAX, Math.max(1, n)); out.textContent = people + '명'; less.disabled = people === 1; plus.disabled = people === MAX; }
  function show() { more.hidden = picked('attend') !== 'yes'; }
  function changed() { turn++; show(); send.hidden = !picked('attend'); note.textContent = ''; }
  function newId() {
    if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    var b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128;
    var x = Array.prototype.map.call(b, function (v) { return ('0' + v.toString(16)).slice(-2); }).join('');
    return [x.slice(0, 8), x.slice(8, 12), x.slice(12, 16), x.slice(16, 20), x.slice(20)].join('-');
  }
  function done() { send.hidden = true; note.textContent = '잘 받았어요. 바뀌면 다시 골라 주세요.'; }

  form.reset(); count(1);
  form.addEventListener('change', changed);
  [less, plus].forEach(function (b) { b.addEventListener('click', function () { count(people + Number(b.dataset.step)); changed(); }); });
  form.addEventListener('submit', async function (e) {
    e.preventDefault(); if (busy) return;
    var attend = picked('attend') === 'yes', ride = picked('ride'), at = turn, timer;
    if (attend && !ride) { note.textContent = '오시는 방법도 골라 주세요.'; return; }
    if (!mine.id) { mine.id = newId(); keep(); }
    var answer = attend ? { attend: true, people: people, ride: ride } : { attend: false };
    busy = true; send.disabled = true; note.textContent = '보내고 있어요…';
    try {
      var ctl = new AbortController(); timer = setTimeout(function () { ctl.abort(); }, 15000);
      var res = await fetch('/api/rsvp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ edition: box.dataset.edition, id: mine.id }, answer)), signal: ctl.signal });
      var data = await res.json(); if (!res.ok || data.saved !== true) throw Error('save');
      mine = { id: mine.id, answer: answer }; keep();
      if (at === turn) done(); else note.textContent = ''; // 보내는 사이 바꿨으면 다시 보낼 수 있게 둔다
    } catch (err) { note.textContent = '아직 보내지 못했어요. 다시 눌러 주세요.'; }
    finally { clearTimeout(timer); busy = false; send.disabled = false; }
  });

  var last = mine.answer; // 앞서 보낸 답을 그대로 보여준다
  if (last) {
    form.querySelector('[name=attend][value=' + (last.attend ? 'yes' : 'no') + ']').checked = true;
    if (last.attend) { count(last.people); var r = form.querySelector('[name=ride][value="' + last.ride + '"]'); if (r) r.checked = true; }
    show(); done();
  }
  box.hidden = false;
})();
