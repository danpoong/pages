// Two pleated curtains, drawn apart from the same height.
(() => {
  const veil = document.querySelector('.veil');
  if (!veil.open) return;
  const canvas = veil.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Sample the same translucent fabric at different widths along its height.
  const silk = document.createElement('canvas');
  silk.width = 1024;
  silk.height = 4;
  const paint = silk.getContext('2d');
  const light = paint.createLinearGradient(0, 0, silk.width, 0);
  const stops = [
    [0, '#fffaf2ef'], [.11, '#f5e9d99c'], [.21, '#fffefbea'],
    [.32, '#fffaf289'], [.42, '#f9f0e1bd'], [.48, '#fffefbf5'],
    [.54, '#fffaf1b0'], [.69, '#fffdf674'], [.77, '#fffefae6'],
    [.83, '#f1e3cc8a'], [.89, '#fffdf866'], [.94, '#fffefaec'],
    [.965, '#fffefb88'], [.986, '#fffdf861'], [.99, '#fffefcca'], [1, '#fffefa00']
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
    const pull = ease(progress);
    // One continuous pull at hip height. The rail and hem follow more slowly.
    const tension = pull * (1 - pull);
    const waist = .52 * (1 - pull);
    const drift = .005 * Math.sin(time / 1500) * (1 - pull);
    ctx.clearRect(0, 0, width, height);
    for (const side of [1, -1]) {
      ctx.setTransform(side, 0, 0, 1, side > 0 ? 0 : width, 0);
      for (let row = 0; row < height; row++) {
        const y = row / height;
        const distance = (y - .61) / .61;
        const drape = distance * distance * (y < .61 ? .48 : .64);
        const edge = waist + tension * (drape - .20) + side * drift * y;
        // Pleats pack closer together as the fabric gathers at the sides.
        const foldWidth = edge + .062 + .075 * pull;
        ctx.drawImage(silk, (edge - foldWidth) * width, row, foldWidth * width, 1);
      }
    }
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
