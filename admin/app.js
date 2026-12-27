(function () {
  var $ = function (s) { return document.querySelector(s); }, $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };

  // 들어가는 화면: 비밀번호 보기, 누른 뒤 기다리는 표시
  var pass = $('#p'), peek = $('.card button');
  if (pass) {
    var form = pass.form, send = $('.send'), label = send.textContent;
    peek.hidden = false;
    peek.addEventListener('click', function () {
      var show = pass.type === 'password';
      pass.type = show ? 'text' : 'password'; peek.textContent = show ? '숨기기' : '보기';
    });
    form.addEventListener('submit', function () { pass.type = 'password'; send.disabled = true; send.textContent = '여는 중'; });
    window.addEventListener('pageshow', function () { send.disabled = false; send.textContent = label; });
    return;
  }

  // 덕담과 참석을 번갈아 본다. 새로고침해도 보던 쪽이 남는다
  var tabs = $$('.bar a[href^="#"]'), panes = tabs.map(function (a) { return $(a.getAttribute('href')); });
  if (!tabs.length) return;
  var bar = $('.bar');
  function open(i, moved) {
    tabs.forEach(function (a, k) {
      panes[k].hidden = k !== i; panes[k].classList.toggle('show', !!moved && k === i);
      if (k === i) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
    var top = bar.parentNode.offsetTop;
    if (moved && window.scrollY > top) window.scrollTo(0, top);
  }
  tabs.forEach(function (a, i) {
    a.addEventListener('click', function (e) { e.preventDefault(); history.replaceState(null, '', a.hash); open(i, true); });
  });
  open(Math.max(0, tabs.findIndex(function (a) { return a.hash === location.hash; })));

  // 고른 청첩장, 신랑측·신부측, 찾는 말에 맞는 것만 남긴다
  var notes = $$('.notes li'), names = $$('.names li'), where = $('.from-where select'), find = $('#find'), who = $('#who');
  var flat = function (s) { return s.toLocaleLowerCase('ko').replace(/\s+/g, ''); };
  var from = function (li) { return !where || where.value === 'all' || li.dataset.edition === where.value; };
  var has = function (el, box) { return !box || flat(el.textContent).indexOf(flat(box.value)) > -1; };
  function update() {
    var left = 0, side = $('.pick input:checked');
    notes.forEach(function (li) { li.hidden = !(from(li) && (has(li.querySelector('.message'), find) || has(li.querySelector('strong'), find))); if (!li.hidden) left++; });
    if (notes.length) $('#words .empty').hidden = left > 0;
    left = 0;
    names.forEach(function (li) { li.hidden = !(from(li) && (!side || side.value === 'all' || li.dataset.side === side.value) && has(li.querySelector('strong'), who)); if (!li.hidden) left++; });
    $$('.names').forEach(function (ul) {
      var n = ul.querySelectorAll('li:not([hidden])').length, h = ul.previousElementSibling;
      ul.hidden = h.hidden = !n; h.querySelector('span').textContent = n;
    });
    if (names.length) $('#guests .empty').hidden = left > 0;
  }
  // 합계는 고른 청첩장에만 맞춘다
  function sum() {
    $$('[data-sum]').forEach(function (el) {
      var k = el.dataset.sum.split(' ');
      el.textContent = names.reduce(function (n, li) { var d = li.dataset; return n + (from(li) && (k[0] === 'all' || d.side === k[0]) && (k[1] === 'people' || d.meal) ? +d.people : 0); }, 0);
    });
    var count = $('#note-count'); if (count) count.textContent = notes.filter(from).length;
  }
  if (where) { where.parentNode.hidden = false; where.value = 'all'; where.addEventListener('change', function () { sum(); update(); }); }
  [find, who].forEach(function (box) { if (box) { box.value = ''; box.closest('.search').hidden = false; box.addEventListener('input', update); } });
  if ($('.pick')) { $('.pick').hidden = false; $('.pick input').checked = true; $('.pick').addEventListener('change', update); }
})();
