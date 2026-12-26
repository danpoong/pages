// A fold travels from the loose lower hem towards the gathered top.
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
  let frame, start, last = 0;
  function resize() {
    const scale = Math.min(devicePixelRatio, 1.5, 960 / canvas.clientHeight);
    canvas.width = Math.round(canvas.clientWidth * scale);
    canvas.height = Math.round(canvas.clientHeight * scale);
    draw(last);
  }
  function draw(time) {
    const {width, height} = canvas;
    const progress = start == null ? 0 : clamp((time - start) / 2400);
    const breeze = Math.sin(Math.PI * progress);
    ctx.clearRect(0, 0, width, height);
    for (const side of [1, -1]) {
      ctx.setTransform(side, 0, 0, 1, side > 0 ? 0 : width, 0);
      for (let row = 0; row < height; row++) {
        const y = row / height;
        // Both panels start together. The waist catches the wind first.
        const pull = ease(clamp(progress + breeze * (.145 * Math.sin(5.6*y - .68) + .04*y)));
        const phase = 6.4*y + time*.00115 + progress*4 + side*1.15;
        const ripple = (.033 + .067*breeze) * Math.sin(phase) +
          (.012 + .023*breeze) * Math.cos(phase*1.85 - side);
        const edge = .59 + ripple - .75*pull;
        if (edge <= 0) continue;
        const gather = .19 + .09*Math.sin(phase - 1.2) + .08*breeze;
        ctx.drawImage(silk, -gather*width, row, (edge+gather)*width, 1);
      }
    }
  }
  function animate(time) {
    if (!veil.open) return;
    if (start != null || time - last >= 40) {
      last = time;
      draw(time);
    }
    if (start != null && time - start >= 2400) {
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
