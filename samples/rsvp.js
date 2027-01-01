/* 참석 여부. 같은 폰에서 같은 이름으로 다시 보내면 앞의 답을 바꾼다 */
(function () {
  var box = document.getElementById('rsvp'); if (!box || !window.fetch || !window.crypto) return;
  var $ = function (s) { return box.querySelector(s); }, form = $('form'), more = $('.rsvp-more'), yes = $('.rsvp-yes'), who = $('[name=name]'), send = $('[type=submit]'), note = form.querySelector('[role=status]');
  var inDialog = !!form.closest('dialog');
  var preview = typeof invitationTime !== 'undefined' && invitationTime.rsvpPreview;
  var out = $('output'), less = $('[data-step="-1"]'), plus = $('[data-step="1"]'), KEY = box.dataset.replyKey || 'wedding-rsvp', MAX = 10, people = 1, turn = 0, busy = false, mine = {};
  if (preview) {
    send.textContent = '전송 결과 미리보기';
    $('.help').textContent = '미리보기에서는 실제 응답이 전송되거나 저장되지 않아요.';
  } else {
    try { mine = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
  }
  function keep() { try { localStorage.setItem(KEY, JSON.stringify(mine)); } catch (e) {} }
  function picked(name) { var e = form.querySelector('[name=' + name + ']:checked'); return e ? e.value : ''; }
  function count(n) { people = Math.min(MAX, Math.max(1, n)); out.textContent = people + '명'; less.disabled = people === 1; plus.disabled = people === MAX; }
  function show() { var a = picked('attend'); more.hidden = !a && !inDialog; yes.hidden = a !== 'yes'; }
  function changed() { turn++; show(); send.hidden = !picked('attend'); note.textContent = ''; }
  function newId() {
    if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    var b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128;
    var x = Array.prototype.map.call(b, function (v) { return ('0' + v.toString(16)).slice(-2); }).join('');
    return [x.slice(0, 8), x.slice(8, 12), x.slice(12, 16), x.slice(16, 20), x.slice(20)].join('-');
  }
  function done() { send.hidden = true; note.textContent = inDialog ? '' : '잘 받았어요. 바뀌면 다시 골라 주세요.'; }
  function announceAnswer() {
    if (inDialog) box.dispatchEvent(new CustomEvent('rsvp:answer', { detail: mine.answer }));
  }

  form.reset(); count(1);
  form.addEventListener('change', function (e) { if (e.target !== who) changed(); });
  who.addEventListener('input', changed);
  [less, plus].forEach(function (b) { b.addEventListener('click', function () { count(people + Number(b.dataset.step)); changed(); }); });
  form.addEventListener('submit', async function (e) {
    e.preventDefault(); if (busy) return;
    if (!picked('attend')) { note.textContent = '참석 여부를 골라 주세요.'; return; }
    var attend = picked('attend') === 'yes', side = picked('side'), meal = picked('meal'), name = who.value.trim(), at = turn, timer;
    if (!side) { note.textContent = '신랑측인지 신부측인지 골라 주세요.'; return; }
    if (!name) { note.textContent = '이름을 적어 주세요.'; who.focus(); return; }
    if (attend && !meal) { note.textContent = '식사 여부를 골라 주세요.'; return; }
    var answer = attend ? { attend: true, name: name, side: side, people: people, meal: meal === 'yes' } : { attend: false, name: name, side: side };
    if (preview) {
      // Exercise the same receipt and edit UI without touching the device ID or the API.
      mine.answer = answer;
      done();
      announceAnswer();
      return;
    }
    if (!mine.id) { mine.id = newId(); keep(); }
    busy = true; send.disabled = true; note.textContent = '보내고 있어요…';
    try {
      var ctl = new AbortController(); timer = setTimeout(function () { ctl.abort(); }, 15000);
      var res = await fetch('/api/rsvp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ edition: box.dataset.edition, id: mine.id }, answer)), signal: ctl.signal });
      var data = await res.json(); if (!res.ok || data.saved !== true) throw Error('save');
      mine = { id: mine.id, answer: answer }; keep();
      if (at === turn) done(); else note.textContent = ''; // 보내는 사이 바꿨으면 다시 보낼 수 있게 둔다
      announceAnswer();
    } catch (err) { note.textContent = '아직 보내지 못했어요. 다시 눌러 주세요.'; }
    finally { clearTimeout(timer); busy = false; send.disabled = false; }
  });

  var last = mine.answer; // 앞서 보낸 답을 그대로 보여준다
  if (last) {
    var check = function (name, value) { var e = form.querySelector('[name=' + name + '][value=' + value + ']'); if (e) e.checked = true; };
    check('attend', last.attend ? 'yes' : 'no');
    if (last.attend) count(last.people);
    if (last.name) { who.value = last.name; check('side', last.side); if (last.attend) check('meal', last.meal ? 'yes' : 'no'); done(); }
    else send.hidden = false; // 이름을 묻기 전에 보낸 답
  }
  show();
  box.hidden = false;
  if (last && last.name) announceAnswer();
})();
