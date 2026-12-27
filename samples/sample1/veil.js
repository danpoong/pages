// Two pleated curtains, opening from the hem up.
(() => {
  const veil = document.querySelector('.veil');
  if (!veil.open) return;
  const openButton = veil.querySelector('.veil-open');
  if (!veil.classList.contains('lifting')) {
    // Count only time spent viewing the cover, including the handwriting.
    let remaining = 10000, visibleSince = null, timer;
    function updateCountdown() {
      if (document.hidden) {
        clearTimeout(timer);
        if (visibleSince !== null) remaining -= performance.now() - visibleSince;
        visibleSince = null;
      } else if (visibleSince === null) {
        visibleSince = performance.now();
        timer = setTimeout(() => {
          if (veil.open && !document.hidden) openButton.click();
        }, Math.max(0, remaining));
      }
    }
    function stopCountdown() {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', updateCountdown);
    }
    document.addEventListener('visibilitychange', updateCountdown);
    openButton.addEventListener('click', stopCountdown, {once:true});
    veil.addEventListener('close', stopCountdown, {once:true});
    updateCountdown();
  }

  const canvas = veil.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    veil.classList.add('signed');
    return;
  }

  // Keep the responsive hero image and the original scroll target in place.
  const root = document.documentElement;
  const box = document.querySelector('.open-photo');
  function measure() {
    const r = box.getBoundingClientRect();
    const inset = [-r.top, r.right - root.clientWidth, r.bottom - innerHeight, -r.left];
    box.style.setProperty('--bleed', inset.map(v => v + 'px').join(' '));
  }
  root.classList.add('portrait');
  measure();
  const observer = new ResizeObserver(measure);
  observer.observe(box);
  window.addEventListener('resize', measure);
  veil.addEventListener('close', () => {
    const animate = veil.classList.contains('lifting') && !location.hash;
    function settle() {
      observer.disconnect();
      window.removeEventListener('resize', measure);
      if (animate && !location.hash) {
        root.classList.add('settle');
        setTimeout(() => root.classList.remove('settle'), 3300);
      }
      root.classList.remove('portrait');
      box.style.removeProperty('--bleed');
    }
    if (animate) setTimeout(settle, 550);
    else settle();
  }, {once:true});

  // Sample the same opaque fabric at different widths along its height.
  const silk = document.createElement('canvas');
  silk.width = 1024;
  silk.height = 4;
  const paint = silk.getContext('2d');
  const light = paint.createLinearGradient(0, 0, silk.width, 0);
  const stops = [
    [0, '#fffaf2'], [.11, '#ebdfcf'], [.21, '#fffefb'],
    [.32, '#f9f2e8'], [.42, '#eee3d4'], [.48, '#fffefb'],
    [.54, '#f8efe4'], [.69, '#fffaf3'], [.77, '#fffefa'],
    [.83, '#eadcc9'], [.89, '#fbf4e9'], [.94, '#fffefa'],
    [.97, '#f5ecde'], [.986, '#e5d6c3'], [.995, '#fffefc'], [1, '#f9f1e6']
  ];
  for (const [position, color] of stops) light.addColorStop(position, color);
  paint.fillStyle = light;
  paint.fillRect(0, 0, silk.width, silk.height);

  const ease = x => x * x * (3 - 2 * x);
  const clamp = x => Math.max(0, Math.min(1, x));
  // The nib and the finished strokes share the same light and satin relief.
  // Keep this clock independent of the pen, the curtain and pointer release.
  const goldStops = [
    [0,'#966627'], [.21,'#cd9e47'], [.34,'#86531e'], [.42,'#b78027'],
    [.461,'#d7a74d'], [.50,'#f6d98f'], [.531,'#e4b967'], [.57,'#bf872e'],
    [.656,'#82521b'], [.76,'#b67b2a'], [.86,'#d4a452'], [1,'#7f4d17']
  ];
  function gradient(parent, id) {
    const el = document.createElementNS(parent.namespaceURI, 'linearGradient');
    el.id = id;
    el.setAttribute('gradientUnits', 'userSpaceOnUse');
    for (const [offset, color] of goldStops) {
      const stop = document.createElementNS(parent.namespaceURI, 'stop');
      stop.setAttribute('offset', offset);
      stop.setAttribute('stop-color', color);
      el.append(stop);
    }
    parent.prepend(el);
    return el;
  }
  const foil = gradient(veil.querySelector('.signature defs'), 'specular');
  const leaf = gradient(document.querySelector('.invite .seal'), 'leaf');
  const cover = document.querySelector('.open');
  const month = document.querySelector('.month b');
  const names = cover.querySelector('.open-date img');
  const plate = document.createElement('div');
  plate.className = 'nameplate';
  names.replaceWith(plate);
  plate.append(names);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let x = .08, y = .42, tx = x, ty = y, manual = -Infinity, rake = 0;
  let lamp, previous = performance.now(), elapsedLight = 0, near = true;
  function shine(el, w, h) {
    el.setAttribute('x1', (x - .64) * w);
    el.setAttribute('x2', (x + .64) * w);
    el.setAttribute('y1', (y - .27) * h);
    el.setAttribute('y2', (y + .27) * h);
  }
  function lightFrame(time) {
    lamp = null;
    const dt = Math.min(66, Math.max(0, time - previous));
    previous = time;
    elapsedLight += dt;
    const phase = elapsedLight * .00103;
    const blend = 1 - ease(clamp((time - manual - 120) / 1830));
    const horizontal = .50 - .459 * Math.cos(phase + .24 + (veil.open ? 0 : scrollY * .0063));
    const vertical = .5 + .235 * Math.sin(.72 * phase - .38);
    const follow = 1 - Math.exp(-dt / (110 + 98 * (1 - blend)));
    x += (horizontal * (1 - blend) + tx * blend - x) * follow;
    y += (vertical * (1 - blend) + ty * blend - y) * follow;
    const gleam = (100 * (x * .85 + y * .15)).toFixed(2) + '%';
    if (veil.open) {
      shine(foil, 680, 430);
      veil.style.setProperty('--gleam', gleam);
      rake = (x - .5) * 1.12 + (y - .5) * .62;
    } else {
      shine(leaf, 68, 90);
      cover.style.setProperty('--gleam', gleam);
      month.style.setProperty('--gleam', gleam);
    }
    wake();
  }
  function wake() {
    if (!lamp && !document.hidden && !reduced.matches && (veil.open || near)) {
      lamp = requestAnimationFrame(lightFrame);
    }
  }
  if ('IntersectionObserver' in window) {
    const visible = new Set();
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      near = visible.size > 0;
      wake();
    }, {rootMargin:'100px 0px'});
    for (const section of document.querySelectorAll('.open,.invite,.day')) observer.observe(section);
  }
  document.addEventListener('visibilitychange', wake);
  reduced.addEventListener?.('change', wake);
  let drag, moved = false;
  openButton.addEventListener('pointerdown', e => {
    drag = [e.clientX, e.clientY];
    moved = false;
    openButton.setPointerCapture(e.pointerId);
  });
  window.addEventListener('pointermove', e => {
    if (drag && Math.hypot(e.clientX - drag[0], e.clientY - drag[1]) > 7) moved = true;
    if (e.pointerType === 'touch' && drag && !moved) return;
    if (veil.open && veil.classList.contains('lifting')) return;
    manual = performance.now();
    tx = clamp(e.clientX / innerWidth);
    ty = clamp(e.clientY / innerHeight);
  }, {passive:true});
  openButton.addEventListener('lostpointercapture', () => { drag = null; });
  openButton.addEventListener('click', e => {
    if (moved && e.detail) {
      moved = false;
      e.stopImmediatePropagation();
    }
  }, true);
  root.classList.add('foil');
  wake();
  // Cross the screen edge at speed and keep moving beyond it.
  const pullThrough = x => x < 1 ? x*x*(2-x) : x;
  const takeUp = 1680, pause = 220;
  const travelTime = 3840;
  const duration = travelTime + pause + takeUp / 2;
  let frame, start, last = 0;
  function resize() {
    const scale = Math.min(devicePixelRatio, 1.5, 960 / canvas.clientHeight);
    canvas.width = Math.round(canvas.clientWidth * scale);
    canvas.height = Math.round(canvas.clientHeight * scale);
    draw(last);
  }
  function draw(time) {
    const {width, height} = canvas;
    // Let the lower cloth sway as the pull gathers tension.
    const elapsed = start == null ? 0 : Math.max(0,time-start);
    const t = Math.max(0,elapsed-pause);
    const travel = t < takeUp ? t*t/(2*takeUp) : t-takeUp/2;
    const progress = clamp(travel/travelTime);
    const nudge = Math.sin(Math.PI*clamp(elapsed/1940))**2;
    const lead = ease(clamp((elapsed-120)/1580)) * (1-ease(clamp((elapsed-1700)/1550)));
    const unfurl = ease(clamp((elapsed-1310)/1270));
    // The hem clears the frame first. The cloth straightens as the rail follows.
    const rail = pullThrough(Math.max(0, (progress - .26) / .74));
    const hem = pullThrough(progress / .63);
    const straighten = ease(clamp((progress - .43) / .35));
    const breeze = .72 * Math.sin(time / 1120) + .28 * Math.sin(time / 731);
    const rest = 1 - ease(clamp(progress / .67));
    const tension = Math.sin(progress * Math.PI);
    const glow = Math.sin(Math.PI * ease(clamp((progress - .05) / .85)));
    const hems = [];
    ctx.clearRect(0, 0, width, height);
    for (const side of [1, -1]) {
      ctx.setTransform(side, 0, 0, 1, side > 0 ? 0 : width, 0);
      const motion = time / 1080 + side * .64;
      const lag = .8 * Math.sin(motion) + .2 * Math.sin(motion * 1.7);
      const edgePath = glow > 0 ? new Path2D() : null;
      for (let row = 0; row < height; row++) {
        const y = row / height;
        const weight = y * (1.48 - .48*y) + .071 * Math.sin(Math.PI*y)**2;
        const billow = y*y*(.042*breeze + .018*Math.sin(time/905 - 1.55*y));
        const ripple = Math.sin(6.4*y - 10.8*progress + .6*side);
        const inertia = .056 * tension * tension * y * (.6 + .4*y) * ripple + .023 * side * tension * y;
        const trail = y*y*y*y;
        const spread = trail + (weight-trail)*unfurl + (y-weight)*straighten;
        const pull = rail + (hem-rail)*spread + .096*lead*trail + inertia*unfurl;
        const sway = .023 * nudge * y*y * Math.sin(elapsed/270 - 1.55*y + .68);
        const edge = .508*(1-pull) + side*(billow*rest+sway);
        if (edge <= 0) continue;
        const fold = .064*lag*y*rest + .036*tension*ripple*y
          + .028*nudge*y*Math.sin(elapsed/290 - y*1.85 + side*.87);
        const foldWidth = edge + Math.max(.009,.072 + .048*pull + fold);
        ctx.drawImage(silk, (edge-foldWidth)*width, row, foldWidth*width, 1);
        if (edgePath && (row % 5 === 0 || row === height - 1)) {
          if (!row) edgePath.moveTo(edge*width,0);
          else edgePath.lineTo(edge*width,row);
        }
      }
      if (edgePath) hems.push(edgePath);
    }
    // Soft window light falls only on the cloth, never on the revealed photo.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-atop';
    const shift = height * (.085 * rake + .043 * breeze + .14 * ease(clamp(progress / .71)));
    const sun = ctx.createLinearGradient(0, shift, width*.32 + rake*height*.19, height + shift);
    sun.addColorStop(0, '#8d683e24');
    sun.addColorStop(.14, '#b38a5614');
    sun.addColorStop(.24, '#fffdf4a8');
    sun.addColorStop(.34, '#fff7de30');
    sun.addColorStop(.48, '#fffdf594');
    sun.addColorStop(.63, '#fffdf544');
    sun.addColorStop(.88, '#b48a5410');
    sun.addColorStop(1, '#87664021');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, width, height);
    if (glow > 0) {
      // Glancing light on the moving inner folds. Keep the portrait unobscured.
      ctx.save();
      ctx.globalAlpha = glow;
      const rayY = height * (.24 + .52*progress);
      const ray = ctx.createLinearGradient(0,rayY-height*.25,width*.28,rayY+height*.11);
      ray.addColorStop(0,'#ffdaa000');
      ray.addColorStop(.39,'#ffe3ae60');
      ray.addColorStop(.57,'#fffceac8');
      ray.addColorStop(.78,'#ffe6b644');
      ray.addColorStop(1,'#ffe9c600');
      ctx.fillStyle=ray;
      ctx.fillRect(0,0,width,height);
      for (const [i,edgePath] of hems.entries()) {
        ctx.setTransform(i ? -1 : 1, 0, 0, 1, i ? width : 0, 0);
        ctx.lineJoin='round';
        const rim = ctx.createLinearGradient(0,0,0,height);
        rim.addColorStop(0,'#ffebc74d');
        rim.addColorStop(.22,'#fff4d6cc');
        rim.addColorStop(.42,'#fffcf0ff');
        rim.addColorStop(.62,'#ffe6b6a1');
        rim.addColorStop(1,'#ffdb8d1a');
        ctx.strokeStyle=rim;
        for(let n=12;n>0;n--){
          ctx.globalAlpha = glow * (.02 + .27 * Math.exp(-n * .32)) * (i === 0 ? .92 : 1);
          ctx.lineWidth=(n/12)**1.5*.26*Math.min(width,height);
          ctx.stroke(edgePath);
        }
      }
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  // Advance the pen only on visible frames. A webview can preload the page
  // or suspend painting for several seconds before the user sees it.
  const strokes = Array.from(veil.querySelectorAll('.signature mask path'), path => ({
    path,
    letter: veil.querySelector('.ink [mask="url(#' + path.closest('mask').id + ')"]'),
    begin: Number(path.dataset.start),
    duration: Number(path.dataset.duration),
    length: path.getTotalLength()
  }));
  let penTime = 0, previousFrame = null, strokeIndex = 0;
  function resetFrame() {
    previousFrame = null;
  }
  document.addEventListener('visibilitychange', resetFrame);
  function writeNames(time) {
    if (document.hidden || strokeIndex === strokes.length) return;
    if (previousFrame !== null) penTime += Math.min(64, Math.max(0, time - previousFrame));
    previousFrame = time;
    while (strokeIndex < strokes.length) {
      const {path, letter, begin, duration, length} = strokes[strokeIndex];
      if (penTime <= begin) return;
      const fraction = Math.min(1, (penTime - begin) / duration);
      path.setAttribute('stroke-dasharray', (length * fraction) + ' ' + (length + 1));
      path.style.visibility = 'visible';
      letter.style.visibility = 'visible';
      if (fraction < 1) return;
      letter.removeAttribute('mask');
      strokeIndex++;
    }
    veil.classList.add('signed', 'pen-complete');
  }
  function animate(time) {
    if (!veil.open) return;
    if (start == null) writeNames(time);
    if (start != null || time - last >= 40) {
      last = time;
      draw(time);
    }
    if (start != null && time - start >= duration) {
      veil.close();
      return;
    }
    frame = requestAnimationFrame(animate);
  }
  resize();
  window.addEventListener('resize', resize);
  veil.addEventListener('close', () => {
    document.removeEventListener('visibilitychange', resetFrame);
    cancelAnimationFrame(frame);
    window.removeEventListener('resize', resize);
  }, {once:true});
  function lift() {
    // Reloading a scrolled page may restore its old scroll position.
    if (window.scrollY) window.scrollTo({top: 0, behavior: 'instant'});
    measure();
    start = performance.now();
  }
  if (veil.classList.contains('lifting')) lift();
  else openButton.addEventListener('click', lift, {once:true});
  frame = requestAnimationFrame(animate);
})();
