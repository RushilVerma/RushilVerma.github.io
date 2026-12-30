const still = matchMedia('(prefers-reduced-motion: reduce)');

// Changing tagline
{
  const el = document.getElementById('word');
  const words = ['faster', 'correctly', 'on your phone', 'on small GPUs'];
  let i = 0;
  setInterval(() => {
    if (still.matches || document.hidden) return;
    i = (i + 1) % words.length;
    el.textContent = words[i];
  }, 2400);
}

// The ring: one square per work-item, filled in one work-group at a time
{
  const canvas = document.getElementById('ring');
  const ctx = canvas.getContext('2d');
  const GROUP = 8;
  const FRAME_MS = 50;
  const FILL_MS = 1600;

  // Black, deep red, orange, pale yellow
  const stops = [[12, 6, 5], [74, 18, 7], [190, 52, 10], [255, 132, 28], [255, 226, 150]];
  const palette = Array.from({ length: 64 }, (_, i) => {
    const x = (i / 63) * (stops.length - 1);
    const k = Math.min(Math.floor(x), stops.length - 2);
    const c = stops[k].map((v, j) => Math.round(v + (stops[k + 1][j] - v) * (x - k)));
    return `rgb(${c})`;
  });

  let cols, rows, cell, cx, cy, radius, order;
  let start = performance.now();
  let last = 0;
  let visible = true;

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const narrow = w <= 760;
    cell = narrow ? 9 : 12;
    cols = Math.ceil(w / cell);
    rows = Math.ceil(h / cell);
    radius = narrow ? Math.min(w * 0.26, 118) : Math.min(w * 0.17, h * 0.27);
    cx = narrow ? w * 0.5 : w * 0.76;
    cy = narrow ? Math.min(w * 0.38, 172) : h * 0.4;
    // Each work-group starts at a slightly random moment, left to right
    const gx = Math.ceil(cols / GROUP), gy = Math.ceil(rows / GROUP);
    order = Array.from({ length: gx * gy }, (_, i) => ((i % gx) / gx) * 0.7 + Math.random() * 0.3);
    document.getElementById('range').textContent =
      `${cols} × ${rows} work-items, in groups of ${GROUP} × ${GROUP}`;
    draw(performance.now());
  }

  function heat(x, y, t) {
    const dx = (x - cx) / radius, dy = (y - cy) / radius;
    const r = Math.hypot(dx, dy);
    if (r > 3) return 0;
    const a = Math.atan2(dy, dx);
    const width = r < 1 ? 0.2 : 0.36;
    const ring = Math.exp(-(((r - 1) / width) ** 2));
    const lit = 0.6 + 0.4 * Math.sin(a + 0.25); // brighter along the bottom
    const swirl = 1 + 0.16 * Math.sin(3 * a - t * 1.1 + r * 5) + 0.09 * Math.sin(7 * a + t * 1.7);
    const haze = 0.24 * (r > 1 ? Math.exp(-(r - 1) * 2.1) * (3 - r) / 2 : Math.exp((r - 1) * 9));
    return Math.min(1, ring * lit * swirl + haze);
  }

  function draw(now) {
    const done = still.matches ? 2 : (now - start) / FILL_MS;
    const t = still.matches ? 0 : now / 1000;
    const gx = Math.ceil(cols / GROUP);
    ctx.fillStyle = palette[0];
    ctx.fillRect(0, 0, canvas.clientWidth, canvas.clientHeight);
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const age = done - order[Math.floor(j / GROUP) * gx + Math.floor(i / GROUP)];
        if (age < 0) continue;
        let v = heat((i + 0.5) * cell, (j + 0.5) * cell, t);
        if (age < 0.14) v = Math.max(v, 0.32 * (1 - age / 0.14)); // flash as the group runs
        const k = Math.round(v * 63);
        if (k < 2) continue;
        ctx.fillStyle = palette[k];
        ctx.fillRect(i * cell + 1, j * cell + 1, cell - 2, cell - 2);
      }
    }
  }

  function loop(now) {
    requestAnimationFrame(loop);
    if (!visible || still.matches || now - last < FRAME_MS) return;
    last = now;
    draw(now);
  }

  const sizes = new ResizeObserver(resize);
  sizes.observe(canvas);
  const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
  seen.observe(canvas);
  still.addEventListener('change', () => draw(performance.now()));
  document.getElementById('replay').addEventListener('click', () => { start = performance.now(); });
  requestAnimationFrame(loop);
}
