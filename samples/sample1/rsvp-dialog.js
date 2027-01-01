// The introductions and RSVP share a paper dialog and return focus to the invitation.
(() => {
  const root = document.documentElement;
  function setupDialog(panel, fallback) {
    let opener;
    const close = () => panel.close();
    panel.addEventListener('close', () => {
      root.classList.remove('rsvp-open');
      const target = opener && opener !== document.body ? opener : fallback;
      target.focus({ preventScroll: true });
    });
    panel.querySelectorAll('[data-dismiss]').forEach(button => button.addEventListener('click', close));
    panel.addEventListener('click', event => {
      if (event.target !== panel) return;
      const r = panel.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) close();
    });
    return () => {
      if (!panel.open) {
        opener = document.activeElement;
        root.classList.add('rsvp-open');
        panel.showModal();
      }
      panel.scrollTop = 0;
      panel.querySelector('h2').focus({ preventScroll: true });
    };
  }

  const couple = document.querySelector('#couple');
  if (!couple.showModal) return;
  const read = document.querySelector('.couple-link');
  read.addEventListener('click', setupDialog(couple, read));
  read.hidden = false;

  const box = document.querySelector('#rsvp');
  const dialog = box.querySelector('dialog');
  if (root.dataset.phase !== 'before') return;
  const openResponse = setupDialog(dialog, document.querySelector('#day-title'));
  const preview = invitationTime.rsvpPreview;

  const summary = box.querySelector('.rsvp-summary');
  const edit = summary.querySelector('button');
  const form = box.querySelector('form');
  const heading = dialog.querySelector('h2');
  const prompt = dialog.querySelector('.rsvp-prompt');
  const receipt = dialog.querySelector('.rsvp-receipt');
  const calendar = document.querySelector('.month');
  const replyKey = box.dataset.replyKey || 'wedding-rsvp';
  const skipKey = replyKey + '-skip-day';
  const today = () => String(invitationTime.koreanDay(invitationTime.now()));
  let answered = false, observer, timer;

  dialog.querySelector('.rsvp-content').append(form);
  summary.hidden = false;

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
      panel === receipt ? (preview ? '응답 결과 미리보기' : '참석 여부를 전달했어요') :
      answered ? '참석 여부 수정' : '참석 여부 전달';
    dialog.classList.toggle('editing', panel === form);
    openResponse();
  }

  dialog.querySelector('[data-today]').addEventListener('click', () => {
    if (!preview) {
      try { localStorage.setItem(skipKey, today()); } catch {}
    }
    dialog.close();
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

  if (preview) {
    dialog.querySelector('.caption').textContent = 'RSVP · 미리보기';
    const replay = document.createElement('button');
    replay.type = 'button';
    replay.className = 'link';
    replay.textContent = '안내 팝업 다시 보기';
    replay.addEventListener('click', () => show(prompt));
    summary.append(replay);
    // The shared form is initialized by the next deferred script.
    document.addEventListener('DOMContentLoaded', () => {
      if (box.hidden) return;
      document.querySelector('#day').scrollIntoView({behavior: 'instant'});
      show(prompt);
    }, { once: true });
    return;
  }

  // Do not interrupt shortcuts, including a smooth jump past the calendar.
  const shortcut = () => !['', '#top', '#invite', '#day'].includes(location.hash);
  function checkShortcut() { if (shortcut()) stopPrompt(); }
  // An existing reply may predate the name field or come from another tab.
  // A device ID alone is also saved on failed submissions, so check the answer.
  function hasReply() {
    try {
      const saved = JSON.parse(localStorage.getItem(replyKey));
      return typeof saved?.answer?.attend === 'boolean';
    } catch { return false; }
  }
  if (shortcut() || !window.IntersectionObserver || hasReply()) return;
  window.addEventListener('storage', event => {
    if (event.key !== replyKey || !hasReply()) return;
    stopPrompt();
    if (dialog.open && !prompt.hidden) dialog.close();
  });
  let visible = false;
  function schedule() {
    clearTimeout(timer);
    if (!visible || document.hidden) return;
    timer = setTimeout(() => {
      if (box.hidden || answered || shortcut() || document.hidden ||
          invitationTime.phaseAt(invitationTime.now()) !== 'before' ||
          document.querySelector('dialog[open], form:focus-within, #viewer:not([hidden])')) return;
      if (hasReply()) return stopPrompt();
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
