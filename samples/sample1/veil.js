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
    const shift = height * (.043 * breeze + .14 * ease(clamp(progress / .71)));
    const sun = ctx.createLinearGradient(0, shift, width*.32, height + shift);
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
      strokeIndex++;
    }
    veil.classList.add('signed');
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
