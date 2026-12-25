/* 두 샘플이 함께 쓰는 계좌 복사, 카카오 지도, T맵 열기 */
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

  // 카카오 지도. 화면을 내리다 손가락이 걸리지 않게 단추를 누른 뒤에만 움직인다
  function drawMap(box) {
    var K = kakao.maps, view = box.querySelector('.map-view'), live = false;
    var spots = [['빌라드지디 논현', 37.5140775104945, 127.037294911971, 'here'], ['셔틀 타는 곳', 37.516726, 127.040199, '']];
    var map = new K.Map(view, { center: new K.LatLng(spots[0][1], spots[0][2]), level: 4 }), all = new K.LatLngBounds();
    spots.forEach(function (s) {
      var at = new K.LatLng(s[1], s[2]), e = document.createElement('p');
      e.className = 'spot ' + s[3]; e.textContent = s[0]; all.extend(at);
      new K.CustomOverlay({ map: map, position: at, content: e, yAnchor: 1, zIndex: s[3] ? 2 : 1 });
    });
    function fit() { map.relayout(); if (!live) map.setBounds(all, 70, 60, 50, 60); }
    function move(on) { live = on; box.classList.toggle('live', on); map.setDraggable(on); map.setZoomable(on); }
    fit(); move(false); window.addEventListener('resize', fit);
    box.addEventListener('click', function () { if (!live) move(true); });
    new IntersectionObserver(function (e) { if (live && !e[0].isIntersecting) move(false); }).observe(box);
  }
  var box = document.getElementById('map');
  if (box && window.IntersectionObserver) {
    box.hidden = false;
    var near = new IntersectionObserver(function (e) {
      if (!e.some(function (x) { return x.isIntersecting; })) return;
      near.disconnect();
      var s = document.createElement('script'), fail = function () { box.hidden = true; }; // 지도를 못 불러오면 아래 지도 앱 버튼만 남긴다
      var late = setTimeout(fail, 12000);
      s.referrerPolicy = 'origin'; s.onerror = fail;
      s.onload = function () { try { kakao.maps.load(function () { clearTimeout(late); box.hidden = false; try { drawMap(box); } catch (e) { fail(); } }); } catch (e) { fail(); } };
      s.src = 'https://dapi.kakao.com/v2/maps/sdk.js?autoload=false&appkey=' + box.dataset.key; document.head.appendChild(s);
    }, { rootMargin: '900px 0px' });
    near.observe(box);
  }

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
