// Enhance the shared inline form only on the invitation that supports the dialog.
(() => {
  const root = document.documentElement;
  const box = document.querySelector('#rsvp');
  const dialog = box.querySelector('dialog');
  if (root.dataset.phase !== 'before' || !dialog.showModal) return;

  const summary = box.querySelector('.rsvp-summary');
  const edit = summary.querySelector('button');
  const form = box.querySelector('form');
  const heading = dialog.querySelector('h2');
  const prompt = dialog.querySelector('.rsvp-prompt');
  const receipt = dialog.querySelector('.rsvp-receipt');
  const calendar = document.querySelector('.month');
  const skipKey = 'wedding-rsvp-skip-day';
  const today = () => String(invitationTime.koreanDay(invitationTime.now()));
  let answered = false, opener, observer, timer;

  dialog.querySelector('.rsvp-content').append(form);
  summary.hidden = false;
  dialog.querySelector('.rsvp-when').textContent = document.querySelector('.open-when').textContent;
  dialog.querySelector('.rsvp-where').textContent = document.querySelector('.open-where').textContent;

  function stopPrompt() {
    clearTimeout(timer);
    observer?.disconnect();
    window.removeEventListener('scroll', schedule);
    window.removeEventListener('hashchange', checkShortcut);
    document.removeEventListener('visibilitychange', schedule);
  }

  function show(panel) {
    stopPrompt();
    prompt.hidden = panel !== prompt;
    form.hidden = panel !== form;
    receipt.hidden = panel !== receipt;
    heading.textContent = panel === prompt ? document.querySelector('.open h1').textContent :
      panel === receipt ? '참석 여부를 전달했어요' : answered ? '참석 여부 수정' : '참석 여부 전달';
    dialog.classList.toggle('editing', panel === form);
    if (!dialog.open) {
      opener = document.activeElement;
      root.classList.add('rsvp-open');
      dialog.showModal();
    }
    dialog.scrollTop = 0;
    heading.focus({ preventScroll: true });
  }

  function close() { dialog.close(); }
  dialog.addEventListener('close', () => {
    root.classList.remove('rsvp-open');
    const target = opener && opener !== document.body ? opener : document.querySelector('#day-title');
    target.focus({ preventScroll: true });
  });
  dialog.querySelectorAll('[data-dismiss]').forEach(button => button.addEventListener('click', close));
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) close();
  });
  dialog.querySelector('[data-today]').addEventListener('click', () => {
    try { localStorage.setItem(skipKey, today()); } catch {}
    close();
  });
  dialog.querySelector('[data-start]').addEventListener('click', () => show(form));
  edit.addEventListener('click', () => show(form));

  // Only the shared form knows when a response has actually been saved.
  box.addEventListener('rsvp:answer', event => {
    answered = true;
    stopPrompt();
    const {name, side, attend, people, meal} = event.detail;
    const reply = attend ? '참석 ' + people + '명 · ' + (meal ? '식사 예정' : '식사 안 함') : '불참';
    const text = name + ' 님 · ' + (side === 'groom' ? '신랑 측' : '신부 측') + '\n' + reply;
    summary.querySelector('p').textContent = text;
    receipt.querySelector('p').textContent = text;
    edit.textContent = '참석 여부 수정하기';
    if (dialog.open && form.querySelector('[type=submit]').hidden) show(receipt);
  });

  // Do not interrupt shortcuts, including a smooth jump past the calendar.
  const shortcut = () => !['', '#top', '#invite', '#day'].includes(location.hash);
  function checkShortcut() { if (shortcut()) stopPrompt(); }
  if (shortcut() || !window.IntersectionObserver) return;
  let visible = false;
  function schedule() {
    clearTimeout(timer);
    if (!visible || document.hidden) return;
    timer = setTimeout(() => {
      if (box.hidden || answered || shortcut() || document.hidden ||
          invitationTime.phaseAt(invitationTime.now()) !== 'before' ||
          document.querySelector('dialog[open], form:focus-within, #viewer:not([hidden])')) return;
      try { if (localStorage.getItem(skipKey) === today()) return stopPrompt(); } catch {}
      show(prompt);
    }, 500);
  }
  observer = new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= 0.5;
    schedule();
  }, { threshold: 0.5, rootMargin: '-50px 0px 0px' });
  observer.observe(calendar);
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('hashchange', checkShortcut);
  document.addEventListener('visibilitychange', schedule);
})();
