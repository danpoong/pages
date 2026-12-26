// Two pleated curtains, opening from the hem up.
(() => {
  const veil = document.querySelector('.veil');
  if (!veil.open) return;
  const canvas = veil.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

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
  const duration = 2950;
  let frame, start, last = 0;
  function resize() {
    const scale = Math.min(devicePixelRatio, 1.5, 960 / canvas.clientHeight);
    canvas.width = Math.round(canvas.clientWidth * scale);
    canvas.height = Math.round(canvas.clientHeight * scale);
    draw(last);
  }
  function draw(time) {
    const {width, height} = canvas;
    const progress = start == null ? 0 : clamp((time - start) / duration);
    // The loose hem leads the rail, with both settling at the same time.
    const hem = ease(progress);
    const rail = ease(progress ** 1.48);
    // A slow, uneven breeze moves the lower fabric without moving the rail.
    const breeze = .72 * Math.sin(time / 1570) + .28 * Math.sin(time / 920);
    const drift = .022 * breeze * (1 - hem);
    ctx.clearRect(0, 0, width, height);
    for (const side of [1, -1]) {
      ctx.setTransform(side, 0, 0, 1, side > 0 ? 0 : width, 0);
      const pleat = .048 * Math.sin(time / 1830 + side * .8) * (1 - hem);
      for (let row = 0; row < height; row++) {
        const y = row / height;
        const pull = rail + (hem - rail) * y * (2 - y);
        const edge = .508 * (1 - pull) + side * drift * y * y;
        // Pleats pack closer together as the fabric gathers at the sides.
        const foldWidth = edge + .075 + .075 * pull + pleat * y;
        ctx.drawImage(silk, (edge - foldWidth) * width, row, foldWidth * width, 1);
      }
    }
    // Soft window light falls only on the cloth, never on the revealed photo.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-atop';
    const shift = height * .025 * breeze;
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
    ctx.globalCompositeOperation = 'source-over';
  }
  function animate(time) {
    if (!veil.open) return;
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
    cancelAnimationFrame(frame);
    window.removeEventListener('resize', resize);
  }, {once:true});
  veil.querySelector('button').addEventListener('click', () => {
    start = performance.now();
  }, {once:true});
  frame = requestAnimationFrame(animate);
})();
