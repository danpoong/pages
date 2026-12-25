/* 두 샘플이 함께 쓰는 계좌 복사와 T맵 열기 */
(function () {
  function oldCopy(text) {
    var t = document.createElement('textarea'), ok = false;
    t.value = text; t.readOnly = true; t.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
    document.body.appendChild(t); t.focus({ preventScroll: true }); t.select(); t.setSelectionRange(0, text.length);
    try { ok = document.execCommand('copy'); } catch (e) {}
    t.remove(); return ok;
  }
  document.querySelectorAll('[data-copy]').forEach(function (b) {
    var text = b.dataset.copy, timer;
    function done(ok) {
      b.focus({ preventScroll: true });
      if (!ok) { // 복사가 막힌 브라우저에서는 번호를 골라 둔다
        var r = document.createRange(), s = getSelection(); r.selectNodeContents(b.parentNode.querySelector('.no')); s.removeAllRanges(); s.addRange(r); return;
      }
      b.textContent = '복사됨'; clearTimeout(timer); timer = setTimeout(function () { b.textContent = '복사'; }, 2000);
    }
    b.hidden = false;
    b.addEventListener('click', function () {
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(oldCopy(text)); });
      else done(oldCopy(text));
    });
  });

  // T맵은 웹 지도가 없어 휴대폰에서만 길 안내를 열고, 그 밖에는 T맵 누리집을 연다.
  // 아이폰과 안드로이드는 받는 이름이 다르다
  var tmap = document.getElementById('tmap'), ua = navigator.userAgent, android = /Android/i.test(ua);
  if (!tmap || !(android || /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1))) return;
  var d = tmap.dataset, name = encodeURIComponent(d.name), note = document.getElementById(d.note);
  tmap.href = android ? 'tmap://route?referrer=com.skt.Tmap&goalname=' + name + '&goalx=' + d.x + '&goaly=' + d.y : 'tmap://route?rGoName=' + name + '&rGoX=' + d.x + '&rGoY=' + d.y;
  tmap.removeAttribute('target');
  tmap.addEventListener('click', function () {
    setTimeout(function () { if (!document.hidden) note.textContent = 'T맵 앱이 있어야 열려요.'; }, 1800);
  });
})();
