// The office, drawn on a canvas and seen from above. One floor plan, five art styles.
// People walk only for a reason that comes from the engine: a talk, a team talk, shared work or a meeting.
// Somebody without a task may take a coffee break, and the card then says so.
const OfficeScene = (() => {
  const T = 16, W = 44, H = 34, WW = W * T, HH = H * T;
  // Seat of each person: x, y of the feet, and where they look. Groups share a table and look at each other.
  const SEAT = {
    commander: [2, 7.9, 'right'], scout: [4.3, 5.8, 'down'], product: [6.8, 5.8, 'down'], architect: [9.1, 7.9, 'left'], referee: [4.3, 9.2, 'up'], clerk: [6.8, 9.2, 'up'],
    designer: [2.4, 27.6, 'down'], writer: [4.7, 27.6, 'down'], protection: [8.7, 27.6, 'down'], privacy: [11, 27.6, 'down'],
    mobileapp: [17, 20.4, 'left'], aiengineer: [5.6, 22.3, 'up'], payments: [7.9, 22.3, 'up'],
    sre: [30.6, 6.9, 'up'], watcher: [33.7, 6.9, 'up'], support: [36.8, 6.9, 'up'],
    frontend: [3.3, 14.5, 'down'], backend: [5.6, 14.5, 'down'], data: [3.3, 18, 'up'], medic: [12.4, 16.4, 'right'], platform: [17, 16.4, 'left'],
    identity: [7.9, 14.5, 'down'], integrations: [5.6, 18, 'up'], backoffice: [7.9, 18, 'up'], delivery: [12.4, 20.4, 'right'], monitoring: [39.9, 6.9, 'up'], recovery: [41.5, 14.5, 'down'],
    unit: [30.9, 14.5, 'down'], integration: [33.3, 14.5, 'down'], ui: [30.9, 18, 'up'], performance: [33.3, 18, 'up'],
    api: [37, 14.5, 'down'], security: [39.3, 14.5, 'down'], accessibility: [37, 18, 'up'], chaos: [39.3, 18, 'up'],
    flow: [24.6, 27.3, 'down'], firsttime: [28, 27.3, 'down'], look: [22.3, 29.5, 'right'], mobile: [30.3, 29.5, 'left'], business: [26.3, 31.1, 'up'],
    evaluator: [37.4, 27.6, 'down'],
  };
  const LOUNGE = { flow: '#7f8ec4', firsttime: '#e08a6a', look: '#6f6a86', mobile: '#5fa79b', business: '#b98a5e' };
  // Tables: x, y, width, depth
  const TABLES = [[2.9, 5.9, 5.2, 2.3], [1.9, 14.6, 7.4, 2.4], [1.9, 19.8, 7.4, 1.5], [1.4, 27.7, 4.3, 1.9], [7.7, 27.7, 4.3, 1.9], [13.4, 14, 2.6, 6.3], [29.6, 14.6, 4.9, 2.4], [35.7, 14.6, 7, 2.4], [35.2, 27.7, 4.4, 1.9]];
  // Free chairs, for a bigger team
  const SPARE = [[3.3, 22.3, 'up'],
    [41.5, 18, 'up'], [17.5, 9.5, 'up'], [23.5, 9.5, 'up'], [16.6, 7.8, 'right'], [24.4, 7.8, 'left']];
  const MEET = [[20.5, 5.7, 'down'], [18.5, 5.9, 'down'], [22.5, 5.9, 'down'], [16.7, 7.9, 'right'], [24.3, 7.9, 'left']];
  const HUDDLE = [[23.9, 15.4], [21.3, 16.7], [26.5, 16.7], [21.1, 18.9], [26.7, 18.9], [21.6, 21.1], [24, 21.3], [26.3, 21.1]];
  const SHARED = [[21.9, 19.2, 'right'], [25.9, 19.2, 'left'], [23.9, 17.6, 'down']];
  const BREAK = [[14.7, 27.9, 'up'], [17.2, 27.9, 'up'], [15.3, 29.7, 'down'], [17, 29.7, 'down'], [14.2, 31.8, 'right']];
  // The floor plan: work moves in the order of the numbers and passes the test lab before the release desk
  const ZONES = [
    ['managers', .6, 3.4, 12.8, 7.2, '#d9a441'], ['meet', 13.9, 3.4, 13.2, 7.2, '#8fc0d2'], ['ops', 27.6, 3.4, 15.8, 7.2, '#6f6db0'],
    ['dev', .6, 11.3, 18.4, 12.2, '#5a97bd'], ['idea', 19.5, 11.3, 8.8, 12.2, '#dc8a66'], ['lab', 28.8, 11.3, 14.6, 12.2, '#5fa77f'],
    ['design', .6, 24.2, 5.9, 8.6, '#6fb3ab'], ['security', 6.9, 24.2, 5.9, 8.6, '#8b96b5'], ['cafe', 13.2, 24.2, 5.8, 8.6, '#c98a5e'], ['panel', 19.5, 24.2, 13.6, 8.6, '#a878a2'], ['release', 33.6, 24.2, 9.8, 8.6, '#e6b64c'],
  ];
  const STYLES = { pixel: 'Pixel', story: 'Storybook', clay: 'Clay', flat: 'Flat', sketch: 'Sketch' };

  // ---- colour helpers
  const rgb = (h) => (h.length === 4 ? [1, 2, 3].map((i) => parseInt(h[i] + h[i], 16)) : [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
  const hex = (a) => '#' + a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
  const dark = (c, t) => mix(c, '#1d1420', t), light = (c, t) => mix(c, '#fff8ea', t);
  const noise = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };

  // ---- a brush paints the same shapes in a different material for each style
  function brush(c, style) {
    let seed = 1;
    const j = (a) => (noise(seed++) - .5) * a;
    const shape = (x, y, w, h, r) => {
      c.beginPath();
      if (style === 'story' || style === 'sketch') {
        const a = Math.min(1, w / 9, h / 9), q = Math.min(r, w / 2, h / 2), p = [[x + j(a), y + j(a)], [x + w + j(a), y + j(a)], [x + w + j(a), y + h + j(a)], [x + j(a), y + h + j(a)]];
        for (let i = 0; i < 4; i++) {
          const A = p[i], B = p[(i + 1) % 4], C = p[(i + 2) % 4], L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, M = Math.hypot(C[0] - B[0], C[1] - B[1]) || 1, d = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], e = [(C[0] - B[0]) / M, (C[1] - B[1]) / M];
          if (!i) c.moveTo(A[0] + d[0] * q, A[1] + d[1] * q);
          c.lineTo(B[0] - d[0] * q, B[1] - d[1] * q); c.quadraticCurveTo(B[0], B[1], B[0] + e[0] * q, B[1] + e[1] * q);
        }
        c.closePath();
      } else if (style === 'pixel') c.rect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
      else c.roundRect(x, y, w, h, Math.min(style === 'clay' ? r * 1.5 + .8 : r, w / 2, h / 2));
    };
    const finish = (col, x, y, w, h, line) => {
      if (style === 'clay') { const g = c.createLinearGradient(x, y, x + w * .25, y + h); g.addColorStop(0, light(col, .28)); g.addColorStop(.5, col); g.addColorStop(1, dark(col, .2)); c.fillStyle = g; c.fill(); }
      else if (style === 'story') {
        const g = c.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, light(col, .16)); g.addColorStop(1, dark(col, .07)); c.fillStyle = g; c.fill();
        if (line) { c.strokeStyle = dark(col, .55); c.lineWidth = .8; c.lineJoin = 'round'; c.stroke(); }
      } else if (style === 'sketch') {
        c.fillStyle = mix(col, '#fdfbf4', .4); c.fill();
        if (line) { c.strokeStyle = '#33303a'; c.lineWidth = .7; c.lineJoin = 'round'; c.stroke(); }
      } else { c.fillStyle = col; c.fill(); }
    };
    const B = {
      style,
      box(x, y, w, h, col, r = 2, line = true) { shape(x, y, w, h, r); finish(col, x, y, w, h, line); if (style === 'pixel' && w > 5 && h > 5 && r > 1) for (const [a, b] of [[x, y], [x + w - 1, y], [x, y + h - 1], [x + w - 1, y + h - 1]]) c.clearRect(Math.round(a), Math.round(b), 1, 1); },
      // for things on the floor: no cut corners, the floor would show a hole
      slab(x, y, w, h, col, r = 1, line = true) { shape(x, y, w, h, r); finish(col, x, y, w, h, line); },
      dot(x, y, rx, ry, col, line = true) { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); finish(col, x - rx, y - ry, rx * 2, ry * 2, line); },
      poly(p, col, line = true) { c.beginPath(); p.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b))); c.closePath(); const X = p.map((q) => q[0]), Y = p.map((q) => q[1]), x = Math.min(...X), y = Math.min(...Y); finish(col, x, y, Math.max(...X) - x, Math.max(...Y) - y, line); },
      // furniture: a top you see from above and a front below it
      block(x, y, w, d, h, col, r = 2) {
        B.shade(x + w / 2, y + d + h * .1, w * .54, 3.4);
        B.slab(x, y - h + 2, w, d + h - 2, dark(col, .28), r); B.slab(x, y - h, w, d, col, r);
        if (style === 'pixel') { c.fillStyle = light(col, .3); c.fillRect(Math.round(x), Math.round(y - h), Math.round(w), 1); }
        if (style === 'sketch') { c.strokeStyle = '#33303a55'; c.lineWidth = .5; c.beginPath(); for (let i = 3; i < w; i += 3.5) { c.moveTo(x + i, y + d - h + 1); c.lineTo(x + i - 2, y + d - .5); } c.stroke(); }
      },
      shade(x, y, rx, ry) {
        if (style === 'sketch') return;
        c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7);
        if (style === 'clay') { const g = c.createRadialGradient(x, y, 0, x, y, rx); g.addColorStop(0, '#2a183870'); g.addColorStop(1, '#2a183800'); c.fillStyle = g; } else c.fillStyle = '#2a183830';
        c.fill();
      },
      shift(x, y) { c.translate(x, y); },
      line(p, col, w = 1) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = style === 'pixel' ? 'butt' : 'round'; c.beginPath(); p.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b))); c.stroke(); },
    };
    return B;
  }

  // ---- things in the office
  const plant = (B, x, y, big = 1) => {
    B.shade(x, y, 8 * big, 3); B.box(x - 5 * big, y - 9 * big, 10 * big, 9 * big, '#c06a45', 2);
    for (const [dx, dy, r, k] of [[-6, -15, 5, 0], [6, -15, 5, .12], [-3, -21, 5.5, .1], [4, -21, 5, 0], [0, -14, 5.5, .2], [0, -26, 4, .22]]) B.dot(x + dx * big, y + dy * big, r * big, r * big * 1.1, light('#3f8a55', k));
  };
  const lamp = (B, x, y) => { B.shade(x, y, 6, 2.5); B.box(x - 4, y - 2, 8, 2.5, '#5b4a44', 1); B.box(x - .8, y - 26, 1.6, 25, '#5b4a44', .5, false); B.poly([[x - 7, y - 24], [x - 4, y - 34], [x + 4, y - 34], [x + 7, y - 24]], '#ffd98a'); };
  const books = (B, x, y, w, rows) => {
    B.block(x, y - 2, w, 4, rows * 11 + 3, '#8d5a3a', 1);
    for (let r = 0; r < rows; r++) { B.slab(x + 2, y - rows * 11 + r * 11 + 1, w - 4, 9, '#5a3726', 0, false);
      for (let i = 0, a = x + 3; a < x + w - 5; i++) { const k = 2 + Math.floor(noise(i + r * 9 + x) * 2), hh = 6 + noise(i * 3 + r) * 2.6; B.slab(a, y - rows * 11 + r * 11 + 10 - hh, k, hh, ['#d9644a', '#e8b84f', '#4a9a8c', '#e9e2d0', '#6c83b8', '#a56a9c'][Math.floor(noise(i * 7 + r * 5 + x) * 6)], 0, false); a += k + (noise(i + r) > .86 ? 3 : .4); } }
  };
  const sofa = (B, x, y, w, col) => { B.shade(x + w / 2, y + 9, w * .54, 4); B.box(x, y - 13, w, 15, dark(col, .15), 4); B.box(x + 3, y - 3, w - 6, 10, light(col, .15), 3); B.box(x - 2, y - 7, 6, 15, col, 3); B.box(x + w - 4, y - 7, 6, 15, col, 3); };

  function room(c, B, st, night) {
    const s = B.style, wall = night ? '#6f5b78' : s === 'flat' ? '#cfe3e6' : '#efd9b6', wood = night ? '#a87a58' : s === 'flat' ? '#e6cfae' : '#d8a873';
    B.slab(0, 0, WW, HH, wood, 0, false);
    // wooden floor
    for (let y = 48, r = 0; y < HH; y += 8, r++) {
      if (s !== 'clay') B.line([[0, y + .5], [WW, y + .5]], s === 'sketch' ? '#33303a1c' : dark(wood, .12), s === 'pixel' ? 1 : .6);
      for (let x = (r * 37) % 60; x < WW; x += 60) B.line([[x + .5, y], [x + .5, y + 8]], s === 'sketch' ? '#33303a1c' : dark(wood, .14), s === 'pixel' ? 1 : .6);
      if (s === 'pixel' || s === 'story') for (let i = 0; i < 9; i++) { const x = noise(r * 31 + i) * WW; c.fillStyle = noise(i + r) > .5 ? light(wood, .12) + '99' : dark(wood, .08) + '66'; c.fillRect(Math.round(x), y + 3, 7 + noise(i) * 12, 1); }
    }
    // wall with windows
    B.slab(0, 0, WW, 46, wall, 0, false); B.slab(0, 30, WW, 14, dark(wall, .13), 0, false);
    if (s !== 'flat') for (let x = 0; x < WW; x += 14) B.line([[x, 31], [x, 43]], dark(wall, .24), .7);
    B.slab(0, 43, WW, 4, dark('#8d5a3a', night ? .3 : 0), 0, false);
    const win = (x, w) => {
      B.slab(x - 2, 4, w + 4, 26, '#fff4df', 2);
      const g = c.createLinearGradient(0, 6, 0, 28); for (const [o, k] of night ? [[0, '#1b2450'], [1, '#5d4a86']] : [[0, '#83c9ea'], [1, '#fbe6c4']]) g.addColorStop(o, s === 'sketch' ? mix(k, '#ffffff', .5) : k);
      c.fillStyle = g; c.fillRect(x, 6, w, 22);
      for (let i = 0; i < w / 7; i++) { const hh = 4 + noise(x + i) * 10; c.fillStyle = night ? '#2a2c55' : '#8fb0b8'; c.fillRect(x + i * 7, 28 - hh, 6, hh); if (night) { c.fillStyle = '#ffd77a'; for (let k = 0; k < 2; k++) if (noise(x + i * 5 + k) > .4) c.fillRect(Math.round(x + i * 7 + 1 + k * 2.5), Math.round(28 - hh + 2 + k * 2), 1, 1); } }
      if (night) { c.fillStyle = '#fff1c4'; c.beginPath(); c.arc(x + w - 9, 11, 2.6, 0, 7); c.fill(); }
      for (let i = 1; i < Math.round(w / 22); i++) B.slab(x + i * w / Math.round(w / 22) - 1, 5, 2, 24, '#fff4df', 0, false);
      B.slab(x - 3, 29, w + 6, 3, '#fff4df', 1);
      for (let i = 0; i < 2; i++) { const a = x + 7 + i * (w - 14); B.box(a - 3, 25, 6, 5, '#c06a45', 1); B.dot(a, 23, 4, 3.4, '#4f9a63'); }
    };
    win(100, 66); win(300, 60); win(478, 60); win(640, 50); win(26, 44);
    // carpets give every department its colour
    for (const [k, x, y, w, h, col] of ZONES) {
      const q = night ? dark(col, .3) : col; B.slab(x * T, y * T, w * T, h * T, mix(q, wood, s === 'flat' ? .45 : .3), 5);
      if (s !== 'clay') { c.strokeStyle = light(q, .35) + 'aa'; c.lineWidth = 1; c.strokeRect(Math.round(x * T) + 3.5, Math.round(y * T) + 3.5, Math.round(w * T) - 7, Math.round(h * T) - 7); }
      if (k === 'cafe') for (let i = 0; i < 4; i++) B.line([[x * T + 8 + i * 20, y * T + 6], [x * T + 16 + i * 20, (y + h) * T - 6]], light(q, .3) + '66', 1.6);
    }
    // string lights
    for (let i = 0; i < 8; i++) { const a = i * 112 + 4, p = []; for (let k = 0; k <= 8; k++) p.push([a + k * 13, 3 + Math.sin(k / 8 * Math.PI) * 5]); B.line(p, '#5b4a44', .7); p.forEach((q, k) => { if (k % 2) B.dot(q[0], q[1] + 2, 1.5, 1.8, '#ffd98a', false); }); }
    // meeting room: table and glass wall
    for (const x of [13.9, 27.1]) { c.fillStyle = '#cfeef433'; c.fillRect(x * T - 2, 50, 4, 112); B.line([[x * T, 48], [x * T, 163]], '#e9f6f6cc', 1.4); }
    for (const [a, b] of [[13.9, 18.8], [22.2, 27.1]]) { c.fillStyle = '#cfeef444'; c.fillRect(a * T, 152, (b - a) * T, 11); B.line([[a * T, 163], [b * T, 163]], '#e9f6f6dd', 2); B.line([[a * T, 152], [b * T, 152]], '#e9f6f6aa', 1); }
  }

  // Objects that people can walk behind: [baseline y, draw]
  function things(night) {
    const L = [], add = (y, f) => L.push({ y, f }), low = (n, y, f) => add(y + n * T, (B) => { B.shift(0, n * T); f(B); B.shift(0, -n * T); });
    add(8 * T + 6, (B) => { B.shift(3.5 * T, 0); B.shade(17 * T, 8 * T + 6, 58, 8); B.dot(17 * T, 7.7 * T, 54, 17, dark('#a86a42', .25)); B.dot(17 * T, 7.4 * T, 54, 17, '#b87a4c'); B.dot(16.6 * T, 7.2 * T, 40, 10, '#c98d5e', false); B.slab(14.8 * T, 7 * T, 9, 6, '#fff', 0); B.slab(18.6 * T, 7.3 * T, 9, 6, '#fff', 0); B.dot(17.2 * T, 7 * T, 3.6, 2.6, '#5c9a6b'); B.dot(17.2 * T, 6.8 * T, 2, 1.6, '#e8a0a0'); B.shift(-3.5 * T, 0); });
    // coffee bar and sofa
    add(26.8 * T, (B) => { B.shift(-21.5 * T, 23.1 * T); B.block(35 * T, 3.3 * T, 5.2 * T, 8, 13, '#a56f49'); B.box(35.6 * T, 2.3 * T - 2, 14, 17, '#4d4a57', 2); B.slab(35.6 * T + 3, 2.3 * T + 2, 8, 3, '#e0654a', 0, false); B.slab(35.6 * T + 4, 2.3 * T + 8, 6, 5, '#fff', 0, false); for (let i = 0; i < 4; i++) B.box(37.4 * T + i * 7, 2.7 * T + 1, 5, 5, ['#fff', '#e8b84f', '#6fb0a5', '#e58f7a'][i], 1); B.dot(39.5 * T, 2.8 * T, 5, 4, '#e8b84f'); B.shift(21.5 * T, -23.1 * T); });
    add(29.9 * T, (B) => { B.shift(-20.9 * T, 21.6 * T); sofa(B, 35 * T, 7.8 * T, 4 * T, '#d07a55'); B.shift(20.9 * T, -21.6 * T); });
    add(31.5 * T, (B) => { B.shift(-20.9 * T, 21.6 * T); B.shade(37 * T, 9.8 * T, 17, 5); B.dot(37 * T, 9.4 * T, 15, 6, '#7c5238'); B.dot(37 * T, 9.1 * T, 15, 6, '#9c6a48'); B.box(36.4 * T, 8.8 * T, 5, 4, '#fff', 1); B.shift(20.9 * T, -21.6 * T); });
    // design studio: a wall of samples. Security room: a safe and a cabinet with locks
    add(31.9 * T, (B) => { const a = 1.2 * T, b = 31.9 * T; B.shade(a + 32, b, 34, 4); B.box(a, b - 32, 64, 28, '#7c5238', 2); B.slab(a + 2, b - 30, 60, 24, '#fdfcf6', 1, false); ['#12743f', '#ffc838', '#1d2a33', '#ad2e1c', '#d6e8f0'].forEach((q, i) => B.slab(a + 5 + i * 11, b - 27, 9, 8, q, 1, false)); B.slab(a + 5, b - 16, 24, 7, '#e6d8be', 1, false); for (let i = 0; i < 3; i++) B.slab(a + 33, b - 16 + i * 3, 25 - i * 6, 1.6, '#8a7a5c', 0, false); for (const q of [4, 57]) B.box(a + q, b - 5, 3, 5, '#7c5238', 0); });
    add(31.9 * T, (B) => { const a = 7.4 * T, b = 31.9 * T; B.shade(a + 14, b, 17, 4); B.box(a, b - 28, 29, 28, '#4c506b', 3); B.slab(a + 3, b - 25, 23, 22, '#6b7096', 2, false); B.dot(a + 14, b - 14, 6, 6, '#d6e8f0'); B.dot(a + 14, b - 14, 2, 2, '#4c506b', false); B.slab(a + 13.4, b - 20, 1.4, 4, '#4c506b', 0, false);
      B.shade(a + 48, b, 15, 4); B.box(a + 36, b - 34, 25, 34, '#5d6484', 2); for (let i = 0; i < 3; i++) { B.slab(a + 38.500, b - 31 + i * 10.500, 20, 8.500, '#7b83a8', 1, false); B.slab(a + 47, b - 28 + i * 10.500, 3.4, 3.4, '#ffd36a', .6, false); } });
    // free chairs
    for (const [x, y, d] of SPARE) add(y * T + (d === 'up' ? 2 : -3), (B) => { B.shift(x * T, y * T); if (d === 'down') B.box(-8, -17, 16, 13, '#6b7590', 3); else chair(B, d, '#6b7590'); B.shift(-x * T, -y * T); });
    // servers
    low(.5, 9.9 * T, (B) => { for (let i = 0; i < 5; i++) { B.block((28.6 + i * 1.5) * T, 9.4 * T, 20, 6, 27, '#4c506b', 1); for (let k = 0; k < 4; k++) { B.slab((28.6 + i * 1.5) * T + 3, 9.4 * T - 18 + k * 5, 14, 3, '#2b2d42', 0, false); B.slab((28.6 + i * 1.5) * T + 5, 9.4 * T - 17 + k * 5, 1.5, 1.5, ['#7be0a0', '#ffd36a', '#7be0a0', '#7ac8ff'][(i + k) % 4], 0, false); } } });
    // table groups
    for (const [x, y, w, d] of TABLES) add((y + d) * T + 2, (B) => {
      B.block(x * T, y * T + 1, w * T, d * T, 9, '#c08a58', 3);
      B.line([[(x + .3) * T, (y + d / 2) * T - 8], [(x + w - .3) * T, (y + d / 2) * T - 8]], dark('#c08a58', .22), 1);
      B.dot((x + w / 2) * T, (y + d / 2) * T - 12, 4, 4, '#4f9a63'); B.box((x + w / 2) * T - 3, (y + d / 2) * T - 10, 6, 5, '#e9e2d0', 1);
    });
    // control desk: the operations team looks at the big screens
    low(-.4, 5.6 * T, (B) => {
      B.block(28.8 * T, 5 * T, 13.2 * T, 10, 9, '#5d5f7c', 2);
      for (let i = 0; i < 4; i++) { const x = (29.6 + i * 3.1) * T; B.box(x, 5 * T - 28, 33, 20, '#2b2d42', 2); B.slab(x + 2, 5 * T - 26, 29, 15, night ? '#1d3550' : '#244763', 1, false); B.line([[x + 4, 5 * T - 16], [x + 9, 5 * T - 20], [x + 14, 5 * T - 17], [x + 20, 5 * T - 23], [x + 28, 5 * T - 21]], ['#7be0a0', '#7ac8ff', '#ffd36a', '#f2a48f'][i], 1.3); B.slab(x + 14, 5 * T - 8, 5, 3, '#2b2d42', 0, false); }
    });
    // brainstorm boards with notes: one for the plan, three around the ideas hub and one in the test lab
    const notes = ['#ffd36a', '#8fd0a8', '#f2a48f', '#9fc6ee', '#d3b2e6'];
    const board = (x, y, w, seed, glass) => add(y * T, (B) => {
      B.shade((x + w / 2) * T, y * T, w * T * .5, 3.4); for (const a of [x + .25, x + w - .4]) B.box(a * T, y * T - 14, 2.6, 14, glass ? '#8e98a8' : '#7c5238', 1);
      B.box(x * T, y * T - 37, w * T, 27, glass ? '#dff0f2' : '#7c5238', 2); B.slab(x * T + 2, y * T - 35, w * T - 4, 23, glass ? '#f1fafa' : '#fdfcf6', 1, false);
      for (let i = 0; i < Math.floor(w * 2.4); i++) B.slab(x * T + 5 + (i % Math.ceil(w * 1.2)) * 12 + noise(seed + i) * 3, y * T - 33 + Math.floor(i / Math.ceil(w * 1.2)) * 11 + noise(seed + i * 3) * 2, 8, 7, notes[Math.floor(noise(seed + i * 5) * 5)], 0, false);
      B.line([[(x + w * .3) * T, y * T - 24], [(x + w * .55) * T, y * T - 19], [(x + w * .8) * T, y * T - 24]], '#d9644a', 1.1);
    });
    board(9.3, 6.4, 3.6, 3, false); board(20.9, 14.2, 6, 11, false);
    const sideboard = (x, y, h, seed) => add(y * T, (B) => { B.shade(x * T + 3, y * T, 6, 3); B.box(x * T, y * T - h * T, 7, h * T, '#7c5238', 2); B.slab(x * T + 2, y * T - h * T + 2, 3, h * T - 6, '#fdfcf6', 0, false); for (let i = 0; i < h - 1; i++) B.slab(x * T + 1.5, (y - h + .5 + i) * T, 4, 8, notes[Math.floor(noise(seed + i * 5) * 5)], 0, false); });
    sideboard(19.8, 20, 5, 4); sideboard(27.5, 20, 5, 9); sideboard(42.6, 23, 3.6, 6);
    // the plan on a table in the planning studio
    add(9.2 * T, (B) => { B.block(9.8 * T, 8 * T, 2.6 * T, 14, 8, '#c08a58', 2); B.slab(10.1 * T, 8 * T - 6, 2 * T, 11, '#fff', 0); B.line([[10.4 * T, 8 * T - 2], [11.2 * T, 8 * T + 1], [11.8 * T, 8 * T - 3]], '#5a97bd', 1.2); });
    // phone booths
    for (const x of [13.9, 15.9]) add(23.1 * T, (B) => { B.shade((x + .8) * T, 23.1 * T, 15, 4); B.box(x * T, 23.1 * T - 40, 26, 40, '#4c6f86', 3); B.slab(x * T + 4, 23.1 * T - 35, 18, 31, '#cfeef4', 2, false); B.box(x * T + 8, 23.1 * T - 15, 10, 9, '#e8b84f', 2); B.line([[x * T + 7, 23.1 * T - 32], [x * T + 13, 23.1 * T - 24]], '#ffffff', 1.4); });
    // test benches: phones, a slow network and a load test
    for (const [i, x] of [29.8, 33.8, 37.8].entries()) add(22.6 * T, (B) => {
      B.block(x * T, 21.3 * T, 3 * T, 12, 10, '#d9d2c0', 2); const a = x * T, b = 21.3 * T - 9;
      if (i === 0) for (let q = 0; q < 4; q++) { B.box(a + 4 + q * 11, b - 5, 7, 12, '#2b2d42', 1.4); B.slab(a + 5.4 + q * 11, b - 3.4, 4.2, 8, ['#7ac8ff', '#ffd36a', '#8fd0a8', '#f2a48f'][q], 0, false); }
      if (i === 1) { B.box(a + 9, b - 1, 28, 8, '#4d4a57', 2); for (const q of [13, 32]) B.line([[a + q, b - 1], [a + q + (q < 20 ? -3 : 3), b - 14]], '#4d4a57', 2); for (let q = 0; q < 3; q++) B.slab(a + 15 + q * 6, b + 2, 3, 2, ['#7be0a0', '#ffd36a', '#e0654a'][q], 0, false); }
      if (i === 2) { B.box(a + 9, b - 13, 30, 19, '#2b2d42', 2); for (let q = 0; q < 5; q++) B.slab(a + 13 + q * 5, b + 2 - 3 - q * 2, 3, 3 + q * 2, q > 3 ? '#e0654a' : '#7be0a0', 0, false); }
    });
    // round table and soft seats in the ideas hub
    add(19.6 * T, (B) => { B.shade(23.9 * T, 19.5 * T, 24, 7); B.dot(23.9 * T, 19.2 * T, 22, 9, dark('#b87a4c', .25)); B.dot(23.9 * T, 18.8 * T, 22, 9, '#c98d5e'); });
    for (const [x, y, k] of [[21.3, 22.9, '#e8b84f'], [23.9, 23.1, '#7f9ec4'], [26.5, 22.9, '#6fb08a']]) add(y * T, (B) => { B.shade(x * T, y * T, 10, 3.4); B.dot(x * T, y * T - 6, 9.5, 7.5, k); B.dot(x * T, y * T - 9, 6.5, 3.8, light(k, .2), false); });
    add(29.8 * T, (B) => { B.shift(-10.7 * T, 11.4 * T); B.shade(37 * T, 18.3 * T, 19, 6); B.dot(37 * T, 18.1 * T, 17, 6.5, '#7c5238'); B.dot(37 * T, 17.7 * T, 17, 6.5, '#9c6a48'); B.slab(36.4 * T, 17.5 * T, 7, 4, '#e8b84f', 0); B.box(37.4 * T, 17.4 * T, 4, 4, '#fff', 1); B.shift(10.7 * T, -11.4 * T); });
    for (const [x, y, z] of [[12.7, 10.2, .9], [42.5, 10.2, 1.1], [10.7, 14.4, 1], [10.6, 19.8, 1], [18.2, 23, 1.1], [5.9, 32.3, .9], [12.1, 32.3, .9], [18.4, 32.3, 1], [32.2, 32.3, 1.1], [20.4, 26.2, 1], [34.5, 26.2, .9], [42.5, 26.4, 1.1], [27.4, 10.9, .9]]) add(y * T, (B) => plant(B, x * T, y * T, z));
    for (const [x, y] of LAMPS) add(y * T, (B) => lamp(B, x * T, y * T));
    for (const [x, y] of [[26.3, 9.8]]) add(y * T, (B) => { B.box(x * T - 5, y * T - 14, 10, 14, '#eef6f7', 2); B.dot(x * T, y * T - 18, 5, 6, '#9fd8ee'); });
    return L;
  }
  const LAMPS = [[8.8, 10.3], [14.7, 9.8], [42.4, 7.6], [1.2, 19.6], [18.2, 13.4], [35.1, 19.4], [20.3, 23.2], [13.8, 32.2], [32.2, 26.4], [20.5, 31.8], [42.3, 31.4]];

  // A laptop in front of a person. Seen from behind, from the front or from the side.
  function laptop(B, dir, on, tick) {
    const glow = on ? (tick % 2 ? '#9fe0ff' : '#b9ecff') : '#6d7186', body = on ? '#e8f7ff' : '#9a9fb0';
    if (dir === 'down') { B.box(-6.5, -8, 13, 8, body, 1.5); B.slab(-5, -6.5, 10, 5, glow, 0, false); } // the light of the lid shows that it is on
    else if (dir === 'up') { B.box(-7, -11, 14, 9, '#3c4058', 1.5); B.slab(-5.5, -9.5, 11, 6, glow, 0, false); B.slab(-7, -2, 14, 3.5, body, .5); }
    else { const m = dir === 'right' ? 1 : -1; B.slab(m > 0 ? -6 : -3, -2, 9, 2.4, body, .5); B.poly([[3 * m, -2], [5.5 * m, -11], [7 * m, -11], [4.8 * m, 0]], on ? '#cfeeff' : '#7d8296'); }
  }
  // Chairs. For somebody seen from behind, the chair back is in front of the person.
  function chair(B, dir, col) {
    if (dir === 'up') { B.box(-8, -15, 16, 12, col, 3); B.slab(-1, -3, 2, 5, '#4a4454', 0, false); B.slab(-6, 1, 12, 2, '#4a4454', 1, false); }
    else { const m = dir === 'right' ? -1 : 1; B.shade(0, 2, 9, 3); B.slab(-6, -4, 12, 4, col, 2); B.slab(-1, 0, 2, 3, '#4a4454', 0, false); B.box(m > 0 ? 5 : -8, -16, 3.4, 14, col, 1.5); }
  }
  function armchair(B, dir, c) {
    B.shade(0, 4, 18, 5);
    if (dir === 'down') { B.box(-14, -22, 28, 24, dark(c, .1), 6); B.box(-10, -5, 20, 9, light(c, .18), 3); B.box(-16, -11, 7, 16, c, 3); B.box(9, -11, 7, 16, c, 3); }
    else if (dir === 'up') { B.box(-15, -17, 30, 21, c, 6); B.slab(-11, -13, 22, 12, light(c, .12), 4, false); }
    else { const m = dir === 'right' ? 1 : -1; B.box(m > 0 ? -15 : 7, -21, 8, 25, dark(c, .1), 4); B.box(-9, -5, 20, 9, light(c, .18), 3); B.box(m > 0 ? -12 : -9, 1, 21, 6, c, 3); }
  }

  // ---- people. Feet are at 0,0. dir: down, up, left, right. f: 0 stand, 1 and 2 walk. sit: at a desk
  function person(B, p, id, dir, f, sit, type) {
    const [, , , , shirt, skin, hair, k] = p, up = dir === 'up', side = dir === 'left' || dir === 'right', m = dir === 'left' ? -1 : 1, pants = dark(shirt, .55);
    const X = (x, w) => (m < 0 && side ? -x - w : x), bx = (x, y, w, h, c, r, l) => B.box(X(x, w), y, w, h, c, r, l);
    if (!sit) { const a = f === 1 ? 2 : 0, b = f === 2 ? 2 : 0; if (side) { bx(-3 + (f === 1 ? 2 : f === 2 ? -2 : 0), -8, 5, 8, pants, 1); bx(-2 + (f === 2 ? 2 : f === 1 ? -2 : 0), -8, 5, 8 - (f ? 1 : 0), dark(pants, .2), 1); } else { bx(-5.5, -8, 5, 8 - a, pants, 1); bx(.5, -8, 5, 8 - b, pants, 1); } }
    if (k === 1 && !side) bx(-9, -31, 18, 20, dark(hair, .15), 6);
    if (side && k === 1) bx(-9, -30, 9, 18, dark(hair, .15), 4);
    bx(side ? -5.5 : -7.5, -18, side ? 11 : 15, 12, shirt, 4);
    if (id === 'medic' && !up && !side) { bx(-1, -15.5, 2, 7, '#d9384a', 0, false); bx(-3.5, -13, 7, 2, '#d9384a', 0, false); }
    if (id === 'platform' && !up && !side) bx(-5, -13, 10, 6, '#e8a23c', 1);
    const arm = dark(shirt, .14), sw = f === 1 ? 1.5 : f === 2 ? -1.5 : 0;
    if (type) { const t = type === 2 ? 1 : 0; bx(-8.5, -15, 4, 6, arm, 2); bx(4.5, -15, 4, 6, arm, 2); bx(-6, -9 + t, 4, 3, skin, 1); bx(2, -9 + (1 - t), 4, 3, skin, 1); }
    else if (side) { bx(-2 + sw, -16, 4, 8, arm, 2); bx(-1.5 + sw * 1.4, -9, 3, 3, skin, 1); }
    else { bx(-9.5, -16 + sw * .5, 3.6, 8, arm, 1.8); bx(6, -16 - sw * .5, 3.6, 8, arm, 1.8); bx(-9.2, -9 + sw * .5, 3, 3, skin, 1); bx(6.3, -9 - sw * .5, 3, 3, skin, 1); }
    const h = f ? .6 : 0; // the head bobs a little while walking
    if (k === 2) B.dot((side ? -5 * m : 0), -34 - h, 4.4, 4, hair);
    bx(side ? -7 : -8.5, -32 - h, side ? 15 : 17, 16, skin, 6);
    if (up) bx(-9, -34 - h, 18, 16, hair, 6);
    else if (side) { bx(-8.5, -34 - h, 15, 7, hair, 4); bx(-8.5, -30 - h, 6, k === 0 ? 7 : 11, hair, 3); bx(3.2, -25 - h, 2, 3.4, '#2a2230', .8, false); }
    else {
      bx(-9, -34.5 - h, 18, 7.5, hair, 4); bx(-9.2, -29 - h, 3, k === 0 ? 4 : 8, hair, 1.2, false); bx(6.2, -29 - h, 3, k === 0 ? 4 : 8, hair, 1.2, false); if (k !== 0) bx(-7, -28.5 - h, 7, 2.6, hair, 1, false);
      bx(-4.9, -25 - h, 2.2, 3.4, '#2a2230', 1, false); bx(2.7, -25 - h, 2.2, 3.4, '#2a2230', 1, false);
      if (B.style !== 'pixel') { B.dot(-5.8, -20.6 - h, 1.6, 1, mix(skin, '#e8705a', .4), false); B.dot(5.8, -20.6 - h, 1.6, 1, mix(skin, '#e8705a', .4), false); } else { bx(-7, -21, 2, 1, mix(skin, '#e8705a', .4), 0, false); bx(5, -21, 2, 1, mix(skin, '#e8705a', .4), 0, false); }
      bx(-1.4, -20 - h, 2.8, 1, dark(skin, .45), .5, false);
      if (['referee', 'flow', 'data'].includes(id)) for (const a of [-6.4, 1.2]) { if (B.style === 'pixel') { bx(a, -26, 5, 1, '#3b3540', 0, false); bx(a, -22, 5, 1, '#3b3540', 0, false); bx(a, -26, 1, 5, '#3b3540', 0, false); bx(a + 4, -26, 1, 5, '#3b3540', 0, false); } else B.line([[a, -26 - h], [a + 5.2, -26 - h], [a + 5.2, -21 - h], [a, -21 - h], [a, -26 - h]], '#3b3540', .8); }
      if (id === 'support') { bx(-10.4, -27, 3, 6, '#2f3548', 1); B.line([[-9, -22], [-5, -18.6]], '#2f3548', 1); }
    }
    if (id === 'platform') bx(side ? -8.5 : -9, -36 - h, side ? 16 : 18, 6, '#e8a23c', 3);
  }

  function cat(B, f, dir, sleep) {
    const m = dir === 'left' ? -1 : 1, c = '#e09a54'; B.shade(0, 0, 8, 2.6);
    if (sleep) { B.dot(0, -4, 8, 4.4, c); B.dot(5, -5, 4, 3.4, light(c, .12)); B.poly([[2.5, -7.5], [3.6, -10.5], [5, -8]], c); B.poly([[5.4, -8], [7, -10.4], [8, -7]], c); return; }
    B.line([[-7 * m, -6], [-10 * m, -11 + f]], c, 2.2); B.box(-7, -9, 13, 6.4, c, 3); for (const a of [-6, -2, 2, 4]) B.slab(a, -3.4, 2, 3.4 - ((a + f * 4) % 3 === 0 ? 1 : 0), dark(c, .1), .5, false);
    B.dot(7 * m, -10, 4.4, 4, light(c, .1)); B.poly([[4 * m, -12.6], [4.8 * m, -16], [6.6 * m, -13.4]], c); B.poly([[7.4 * m, -13.4], [9.4 * m, -16], [10.4 * m, -12]], c); B.slab(8 * m - .6, -11, 1.4, 1.6, '#2a2230', .5, false);
  }

  // ---- walking
  const blocked = (() => {
    const g = Array.from({ length: H }, (_, y) => Array.from({ length: W }, () => y < 3)), no = (x, y, w, h) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (g[j]) g[j][i] = true; };
    for (const [x, y, w, d] of TABLES) no(Math.floor(x), Math.floor(y), Math.ceil(x + w) - Math.floor(x), Math.ceil(d));
    for (const [x, y, w, h] of [[17, 7, 7, 1], [13, 3, 1, 8], [27, 3, 1, 8], [13, 10, 6, 1], [22, 10, 5, 1], [28, 5, 14, 1], [28, 9, 8, 1], [9, 5, 4, 1], [9, 8, 3, 1], [21, 13, 6, 1], [19, 15, 2, 5], [27, 15, 1, 5], [23, 18, 2, 1], [42, 19, 1, 4],
      [13, 22, 5, 1], [29, 21, 12, 1], [13, 26, 6, 1], [14, 29, 5, 1], [15, 31, 3, 1], [1, 31, 4, 1], [7, 31, 4, 1], [25, 29, 3, 1], [34, 31, 8, 1]]) no(x, y, w, h);
    return g;
  })();
  const free = (x, y) => x >= 0 && y >= 3 && x < W && y < H && !blocked[y][x];
  function near(x, y) { x = Math.max(0, Math.min(W - 1, Math.floor(x))); y = Math.max(3, Math.min(H - 1, Math.floor(y))); for (let r = 0; r < 5; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.max(Math.abs(i), Math.abs(j)) === r && free(x + i, y + j)) return [x + i, y + j]; return [19, 11]; }
  function route(ax, ay, bx, by) {
    const [sx, sy] = near(ax, ay), [ex, ey] = near(bx, by), from = new Map([[sy * W + sx, -1]]), q = [[sx, sy]];
    for (let i = 0; i < q.length; i++) {
      const [x, y] = q[i];
      if (x === ex && y === ey) { const p = []; for (let k = y * W + x; k !== -1; k = from.get(k)) p.unshift([(k % W) + .5, Math.floor(k / W) + .75]); p.push([bx, by]); return p.slice(p.length > 2 ? 1 : 0); }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = x + dx, b = y + dy, k = b * W + a; if (free(a, b) && !from.has(k)) { from.set(k, y * W + x); q.push([a, b]); } }
    }
    return [[bx, by]];
  }

  function create({ canvas, overlay, people, busy, onHover, onOpen, still }) {
    const ctx = canvas.getContext('2d'), ids = Object.keys(SEAT), who = {}, seat = (id) => SEAT[id];
    let V = null, style = 'pixel', night = false, k = 1, dpr = 1, back = null, sprites = new Map(), items = [], low = null, tick = 0, last = 0, dirty = true, seen = null, hot = null, kick = null, seenKick = 0, nextBreak = performance.now() + 6000;
    // Rooms where nobody works are a little darker, so the eye finds the work first.
    const shade = Object.fromEntries(ZONES.map(([z]) => [z, 0]));
    const quiet = () => { const used = new Set(), on = Object.values(who).filter((p) => (busy(p.id) && p.id !== 'clerk') || p.w?.key === 'huddle' || p.w?.key === 'shared'); for (const p of on) for (const [z, x, y, w, h] of ZONES) if (p.x >= x && p.x <= x + w && p.y >= y - 1.5 && p.y <= y + h) used.add(z); return (z) => (on.length && !used.has(z) ? 1 : 0); };
    const pet = { x: 38, y: 12, path: [], dir: 'left', until: 0, sleep: true };
    for (const id of ids) {
      const [x, y] = seat(id), b = document.createElement('button');
      b.type = 'button'; b.setAttribute('aria-label', `${people[id][0]}, ${people[id][1]}`);
      b.onpointerenter = () => { hot = id; dirty = true; onHover(id, b); }; b.onpointerleave = () => { hot = null; dirty = true; onHover(null); };
      b.onfocus = () => { if (b.matches(':focus-visible')) b.onpointerenter(); }; b.onblur = b.onpointerleave; b.onclick = () => onOpen(id, b);
      overlay.append(b);
      who[id] = { id, x, y, path: [], dir: SEAT[id][2], goal: '', visits: [], bubble: null, rest: null, b, walk: 0 };
    }

    const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
    const res = () => (style === 'pixel' ? 1 : k * dpr);

    function rebuild() {
      const r = res(); back = canvasOf(WW * r, HH * r); const c = back.getContext('2d'); c.scale(r, r); room(c, brush(c, style), style, night);
      if (style === 'story' || style === 'sketch') { c.globalAlpha = style === 'story' ? .1 : .05; for (let i = 0; i < 2600; i++) { c.fillStyle = noise(i) > .5 ? '#fff' : '#5a3a2a'; c.fillRect(noise(i * 3) * WW, noise(i * 5) * HH, .5 + noise(i * 7) * 1.6, .5 + noise(i * 11)); } c.globalAlpha = 1; }
      low = style === 'pixel' ? canvasOf(WW, HH) : null; sprites = new Map(); items = things(night); dirty = true;
    }

    // Every pose is painted once and then reused.
    function sprite(key, w, h, ox, oy, paint) {
      let s = sprites.get(key);
      if (!s) {
        const r = res(); s = canvasOf(w * r, h * r); const c = s.getContext('2d', { willReadFrequently: style === 'pixel' }); c.scale(r, r); c.translate(ox, oy); paint(brush(c, style));
        if (style === 'pixel') { // hard edges and a dark outline
          const d = c.getImageData(0, 0, s.width, s.height), a = d.data, on = (x, y) => x >= 0 && y >= 0 && x < s.width && y < s.height && solid[y * s.width + x], solid = [];
          for (let i = 0; i < a.length; i += 4) solid.push(a[i + 3] > 110);
          for (let y = 0; y < s.height; y++) for (let x = 0; x < s.width; x++) { const i = (y * s.width + x) * 4; if (on(x, y)) a[i + 3] = 255; else if (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)) { a[i] = 44; a[i + 1] = 28; a[i + 2] = 42; a[i + 3] = 255; } else if (a[i + 3]) a[i + 3] = Math.min(a[i + 3], 70); }
          c.putImageData(d, 0, 0);
        }
        sprites.set(key, s);
      }
      return s;
    }

    // Where a person should be now, and why
    function want(p) {
      const { id } = p, h = V.huddle;
      if (h?.place === 'meeting') { const i = h.people.indexOf(id); if (i >= 0 && i < MEET.length) return { key: 'meet', at: MEET[i], dir: MEET[i][2], firm: true }; }
      else if (h) { const i = h.people.indexOf(id); if (i >= 0 && i < HUDDLE.length) return { key: 'huddle', at: HUDDLE[i], dir: i ? 'up' : 'down', firm: true }; }
      if (kick) { const i = kick.people.indexOf(id); if (i >= 0 && i < HUDDLE.length) return { key: 'huddle', at: HUDDLE[i], dir: i ? 'up' : 'down', firm: true }; }
      if (p.visits.length) { const v = p.visits[0], o = who[v.to], q = SEAT[v.to], s = !o.path.length && o.goal === 'desk' ? (q[2] === 'left' ? [q[0] + 1.7, q[1] + .2] : q[2] === 'right' ? (q[0] < 3 ? [q[0] + .2, q[1] - 2.7] : [q[0] - 1.7, q[1] + .2]) : [q[0] + 1.25, q[1] + (q[2] === 'up' ? .3 : -.25)]) : [o.x + 1.3, o.y + .1]; v.spot ??= s; return { key: 'visit' + v.id, at: v.spot, dir: 'left', visit: v }; }
      const t = V.together.indexOf(id); if (t >= 0) return { key: 'shared', at: SHARED[t], dir: SHARED[t][2] };
      if (p.rest && !busy(id)) return { key: 'rest' + p.rest.i, at: BREAK[p.rest.i], dir: BREAK[p.rest.i][2] };
      p.rest = null; return { key: 'desk', at: seat(id), dir: SEAT[id][2], sit: true };
    }

    function step(p, dt, now) {
      const w = want(p); p.w = w;
      if (p.goal !== w.key) { p.goal = w.key; p.there = 0; if (still()) { p.x = w.at[0]; p.y = w.at[1]; p.path = []; } else p.path = route(p.x, p.y, w.at[0], w.at[1]); dirty = true; }
      if (p.path.length) {
        let left = dt * (w.firm ? 5 : 3.6);
        while (left > 0 && p.path.length) { const [a, b] = p.path[0], dx = a - p.x, dy = b - p.y, d = Math.hypot(dx, dy); if (d <= left) { p.x = a; p.y = b; p.path.shift(); left -= d; } else { p.x += dx / d * left; p.y += dy / d * left; if (Math.abs(dx) > Math.abs(dy) * .8) p.dir = dx > 0 ? 'right' : 'left'; else p.dir = dy > 0 ? 'down' : 'up'; left = 0; } }
        p.walk += dt; dirty = true; if (p.path.length) return;
      }
      if (!p.there) { p.there = now; p.dir = w.dir; dirty = true; }
      if (w.visit) { p.dir = who[w.visit.to].x < p.x ? 'left' : 'right'; if (now - p.there > 5200) { p.visits.shift(); dirty = true; } }
      if (p.rest && now > p.rest.until) p.rest = null;
    }

    function update(v) {
      V = v; dirty = true;
      const max = Math.max(0, ...V.talks.map((t) => t.id));
      if (seen === null || max < seen) seen = Math.max(0, ...V.talks.filter((t) => Date.now() - Date.parse(t.at) > 15000).map((t) => t.id));
      for (const t of V.talks) if (t.id > seen && who[t.from] && who[t.to] && t.from !== t.to) { const p = who[t.from]; p.visits.push({ ...t }); p.visits = p.visits.slice(-3); }
      seen = max;
      if (V.kickoff && V.kickoff.id !== seenKick) { seenKick = V.kickoff.id; if (Date.now() - Date.parse(V.kickoff.at) < 15000 && !still()) kick = { ...V.kickoff, until: performance.now() + 9000 }; }
      // a talk that is no longer fresh is not played later
      if (kick && (!V.kickoff || Date.now() - Date.parse(V.kickoff.at) > 60000)) kick = null;
      for (const p of Object.values(who)) p.visits = p.visits.filter((q) => V.talks.some((t) => t.id === q.id && Date.now() - Date.parse(t.at) < 45000));
      if (still()) for (const p of Object.values(who)) p.visits = [];
    }

    // ---- painting a frame
    const cut = (t, n) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);
    function pill(text, x, y, o = {}) { const f = o.size ?? 12; ctx.font = `${o.bold ? 700 : 600} ${f}px Hanken,"Avenir Next",Avenir,"Segoe UI",system-ui,sans-serif`; const w = ctx.measureText(text).width + 10; if (o.left) x += w / 2; ctx.fillStyle = o.bg ?? '#fffdf6ee'; ctx.beginPath(); ctx.roundRect(x - w / 2, y - f / 2 - 3, w, f + 6, 5); ctx.fill(); ctx.fillStyle = o.fg ?? '#2a2230'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y + .5); return w; }
    function bubble(text, x, y) {
      ctx.font = '600 13px Hanken,"Avenir Next",Avenir,"Segoe UI",system-ui,sans-serif'; const words = cut(text, 84).split(' '), lines = ['']; for (const w of words) { const n = `${lines.at(-1)} ${w}`.trim(); if (ctx.measureText(n).width > 170 && lines.at(-1)) lines.push(w); else lines[lines.length - 1] = n; }
      const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 18, h = lines.length * 17 + 11, a = Math.max(4, Math.min(WW * k - w - 4, x - w / 2)), b = Math.max(4, y - h - 8);
      ctx.fillStyle = '#fffdf6'; ctx.strokeStyle = '#2a2230'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(a, b, w, h, 9); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x - 6, b + h - 1); ctx.lineTo(x, b + h + 7); ctx.lineTo(x + 6, b + h - 1); ctx.fill(); ctx.beginPath(); ctx.moveTo(x - 6, b + h); ctx.lineTo(x, b + h + 7); ctx.lineTo(x + 6, b + h); ctx.stroke();
      ctx.fillStyle = '#2a2230'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; lines.forEach((l, i) => ctx.fillText(l, a + 9, b + 14 + i * 17));
    }

    function paint() {
      const r = res(), c = low ? low.getContext('2d') : ctx, R = low ? Math.round : (v) => v, B = brush(c, style);
      c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = !low; c.drawImage(back, 0, 0);
      const put = (s, x, y, ox, oy) => { c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(s, R((x - ox) * r), R((y - oy) * r)); };
      const list = items.map((it, i) => ({ y: it.y, d: () => { const key = `item${i}`; let s = sprites.get(key); if (!s) { s = canvasOf(WW * r, HH * r); const q = s.getContext('2d'); q.scale(r, r); it.f(brush(q, style)); s = trim(s); sprites.set(key, s); } c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(s.c, s.x, s.y); } }));
      const working = (id) => { const p = who[id]; return busy(id) && p.goal === 'desk' && !p.path.length; };
      ids.forEach((id, n) => {
        const p = who[id], [sx, sy, sd] = SEAT[id], on = working(id), t = on ? 1 + ((tick + n) % 2) : 0, soft = LOUNGE[id], px = sx * T, py = sy * T;
        if (soft) list.push({ y: py + (sd === 'up' ? 3 : -4), d: () => put(sprite(`arm${id}`, 44, 44, 22, 30, (b) => armchair(b, sd, soft)), px, py, 22, 30) });
        else {
          // the laptop lies on the table in front of the seat
          const [lx, ly, z] = sd === 'down' ? [px, py + 1, py + 2.6 * T + 1] : sd === 'up' ? (id === 'sre' || id === 'watcher' || id === 'support' || id === 'monitoring' ? [px, py - 1.85 * T, 5.2 * T + 1] : [px, py - 1.8 * T, py - .95 * T + 1]) : [px + (sd === 'right' ? 19 : -19), py - 13, py + 5 * T];
          list.push({ y: z, d: () => put(sprite(`lap${sd}${t}`, 24, 22, 12, 16, (b) => laptop(b, sd, on, t)), lx, ly, 12, 16) });
          if (sd !== 'down') list.push({ y: py + (sd === 'up' ? 2 : -3), d: () => put(sprite(`chair${sd}`, 28, 30, 14, 22, (b) => chair(b, sd, '#6b7590')), px, py, 14, 22) });
        }
        const walk = p.path.length > 0, f = walk ? 1 + (Math.floor(p.walk * 7) % 2) : 0, sit = !walk && p.w.sit, type = sit && sd === 'down' && busy(id) ? 1 + ((tick + n) % 2) : 0, dir = p.dir;
        const lift = sit ? (soft ? (sd === 'up' ? 3 : 5) : sd === 'down' ? 10 : 5) : p.goal === 'meet' && !walk ? 2 : 0;
        list.push({ y: p.y * T - (sit && sd === 'down' ? 2 : 0), d: () => { if (!sit) { c.setTransform(r, 0, 0, r, 0, 0); B.shade(p.x * T, p.y * T, 8, 2.8); } put(sprite(`p${id}${dir}${f}${sit ? 's' : ''}${type}`, 34, 48, 17, 43, (b) => person(b, people[id], id, dir, f, sit, type)), p.x * T, p.y * T - lift, 17, 43); } });
      });
      // The barrier at the release desk opens only when the engine says that the product is ready.
      const go = V.status === 'done' && V.ready === true;
      list.push({ y: 31.4 * T, d: () => put(sprite(`gate${go}`, 150, 100, 20, 85, (b) => {
        b.box(100, -26, 9, 26, '#4c506b', 2); b.dot(104.5, -29, 4, 4, go ? '#7be0a0' : '#e0654a'); b.box(0, -18, 5, 18, '#4c506b', 1);
        for (let i = 0; i < 8; i++) { const q = i % 2 ? '#ffffff' : go ? '#4f9a63' : '#c8412c'; if (go) b.slab(100 - i * 2, -32 - i * 6, 6, 7, q, 0, false); else b.slab(2 + i * 12.4, -20, 12.4, 6, q, 0, false); }
      }), 34.8 * T, 31.4 * T, 20, 85) });
      if (V.together.length) list.push({ y: 19.6 * T + 1, d: () => { V.together.forEach((id, i) => { const [x, y, d] = SHARED[i], p = who[id]; if (p.goal === 'shared' && !p.path.length) put(sprite(`lap${d}${1 + (tick % 2)}`, 24, 22, 12, 16, (b) => laptop(b, d, true, 1 + (tick % 2))), x * T + (d === 'right' ? 17 : d === 'left' ? -17 : 0), y * T - (d === 'down' ? -9 : 10), 12, 16); }); } });
      const cf = pet.path.length ? 1 + (tick % 2) : 0; list.push({ y: pet.y * T, d: () => put(sprite(`cat${pet.dir}${cf}${pet.sleep}`, 30, 26, 15, 22, (b) => cat(b, cf, pet.dir, pet.sleep)), pet.x * T, pet.y * T, 15, 22) });
      list.sort((a, b) => a.y - b.y).forEach((o) => o.d());

      // light: warm lamps at night, soft sun by day, and a glow where somebody works
      c.setTransform(r, 0, 0, r, 0, 0);
      const glow = (x, y, q, col) => { const g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, col); g.addColorStop(1, col.slice(0, 7) + '00'); c.fillStyle = g; c.fillRect(x - q, y - q, q * 2, q * 2); };
      if (night) { c.globalCompositeOperation = 'multiply'; c.fillStyle = style === 'sketch' ? '#cbc6e2' : '#b9add6'; c.fillRect(0, 0, WW, HH); c.globalCompositeOperation = 'soft-light'; for (const [x, y] of LAMPS) glow(x * T, y * T - 24, 92, '#ffcf7aff'); c.globalCompositeOperation = 'lighter'; for (const [x, y] of LAMPS) glow(x * T, y * T - 26, 46, '#ffb8543c'); for (let i = 0; i < 8; i++) glow(i * 112 + 56, 8, 58, '#ffb85426'); }
      else if (style !== 'sketch') { c.globalCompositeOperation = 'soft-light'; for (const x of [26, 100, 300, 478, 640]) { const g = c.createLinearGradient(0, 46, 0, 190); g.addColorStop(0, '#fff6d088'); g.addColorStop(1, '#fff6d000'); c.fillStyle = g; c.beginPath(); c.moveTo(x, 46); c.lineTo(x + 56, 46); c.lineTo(x + 108, 190); c.lineTo(x + 40, 190); c.fill(); } }
      c.globalCompositeOperation = 'source-over';
      for (const [z, x, y, w, h] of ZONES) if (shade[z] > .01) { c.fillStyle = night ? `rgba(14,12,32,${.38 * shade[z]})` : `rgba(70,74,92,${.26 * shade[z]})`; c.beginPath(); c.roundRect(x * T, y * T - (y < 4 ? 6 : 0), w * T, h * T + (y < 4 ? 6 : 0), 5); c.fill(); }
      c.globalCompositeOperation = night ? 'lighter' : 'soft-light';
      for (const id of ids) if (working(id)) glow(who[id].x * T, who[id].y * T - 14, 30, night ? '#8fd8ff48' : '#fff3b0cc');
      if (kick || (V.huddle && V.huddle.place !== 'meeting')) glow(23.9 * T, 18 * T, 70, night ? '#ffb8543c' : '#fff3b0bb'); if (V.huddle?.place === 'meeting') glow(20.5 * T, 7 * T, 90, night ? '#ffb85440' : '#fff3b099');
      c.globalCompositeOperation = 'source-over';
      if (low) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(low, 0, 0, canvas.width, canvas.height); }

      // words are always painted sharp, on top of any style
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); const K = k * T, open = V.bugs.filter((b) => b.status === 'open').length, w = V.watch, down = w && w.incidents.some((i) => !i.until), wh = V.reviews.at(-1)?.where, R2 = V.reviews.filter((q) => q.where === wh);
      const sign = (t, x, y, bad) => pill(t, x * K, y * K, { left: true, size: k > 1.4 ? 14 : k > 1.15 ? 12 : 11, bold: true, bg: bad ? '#b3261e' : '#2f2738ee', fg: '#fff' });
      const E = V.grade, won = E ? E.results.filter((q) => q.result === 'pass').length : 0;
      sign(`1  Planning studio: phase ${Math.min(V.phase + 1, V.phases.length)} of ${V.phases.length} ›`, .8, 10.6); sign('Glass meeting room ›', 14.1, 10.6);
      sign(`7  ${!w || !w.live ? 'Operations room' : down ? 'The live app is down' : 'The live app is up'} ›`, 27.8, 10.6, down);
      sign('2  Developer tables ›', .8, 23.8); sign('3  Ideas hub ›', 19.7, 23.45); sign(`4  Test lab: ${open} open bug${open === 1 ? '' : 's'} ›`, 29, 23.45, open > 0);
      sign('Design studio ›', .8, 33.05); sign('Security room ›', 7.1, 33.05); sign('Coffee', 13.4, 33.05); sign(R2.length ? `5  User lab: ${R2.filter((q) => q.finished).length} of ${R2.length} finished ›` : '5  User lab ›', 19.7, 33.05);
      sign(V.ready === false && V.status === 'done' ? '6  Release desk: closed ›' : go ? '6  Release desk: open ›' : E ? `6  Release desk: ${won} of ${E.results.length} ›` : '6  Release desk ›', 33.8, 33.05, V.ready === false && V.status === 'done');
      for (const p of Object.values(who)) {
        const on = busy(p.id), seated = !p.path.length && p.w.sit;
        if (on && seated && !still()) { const hx = p.x * K + 11 * k, hy = (p.y - 2.45) * K; ctx.fillStyle = '#fffdf6'; ctx.beginPath(); ctx.roundRect(hx, hy, 24, 13, 6); ctx.fill(); ctx.fillStyle = '#2a2230'; for (let i = 0; i < 3; i++) { ctx.globalAlpha = (tick + i) % 3 ? .35 : 1; ctx.beginPath(); ctx.arc(hx + 6 + i * 6, hy + 6.5, 1.8, 0, 7); ctx.fill(); } ctx.globalAlpha = 1; }
      }
      for (const p of Object.values(who).sort((a, b) => a.y - b.y)) {
        const on = busy(p.id), seated = !p.path.length && p.w.sit, above = (seated && SEAT[p.id][2] === 'down') || (!p.path.length && p.goal === 'meet' && p.dir === 'down');
        // The job stands next to the name only while you point at a person. Free people have a quiet name.
        const role = people[p.id][1].split(':')[0], y = above ? (p.y - 2.82 - (seated ? 0 : -.35)) * K : (p.y + (seated && LOUNGE[p.id] ? .7 : .5)) * K;
        ctx.globalAlpha = on || hot === p.id ? 1 : .78;
        pill(hot === p.id ? `${people[p.id][0]}, ${role}` : people[p.id][0], p.x * K, y, { size: k > 1.25 ? 12 : 11, bg: hot === p.id ? '#ffe27a' : on ? '#ffd95e' : '#fffdf6' });
        ctx.globalAlpha = 1;
      }
      // speech
      for (const p of Object.values(who)) if (p.w.visit && !p.path.length && p.there) bubble(p.w.visit.text, p.x * K, (p.y - 2.7) * K);
      const talk = V.huddle?.lines.at(-1), sp = talk && who[talk.who]; if (sp && !sp.path.length && sp.w.key !== 'desk') bubble(talk.text, sp.x * K, (sp.y - 2.3) * K);
      else if (V.huddle && !talk) bubble(V.huddle.place === 'meeting' ? 'We need a new approach. What do you see?' : 'The fix did not work. Let us look at it together.', who.commander.x * K, (who.commander.y - 2.3) * K);
      if (kick && !who.commander.path.length) bubble(kick.text, who.commander.x * K, (who.commander.y - 2.3) * K);
      for (const p of Object.values(who)) p.b.style.transform = `translate(${(p.x - .7) * K}px,${(p.y - 2.3) * K}px)`;
    }
    function trim(s) { const d = s.getContext('2d').getImageData(0, 0, s.width, s.height).data; let a = s.width, b = s.height, x2 = 0, y2 = 0; for (let y = 0; y < s.height; y++) for (let x = 0; x < s.width; x++) if (d[(y * s.width + x) * 4 + 3]) { if (x < a) a = x; if (x > x2) x2 = x; if (y < b) b = y; if (y > y2) y2 = y; } const c = canvasOf(x2 - a + 1, y2 - b + 1); c.getContext('2d').drawImage(s, -a, -b); return { c, x: a, y: b }; }

    function frame(now) {
      requestAnimationFrame(frame);
      if (!V || !back || now - last < 33) return;
      const dt = Math.min(.5, (now - last) / 1000); last = now;
      const t = Math.floor(now / 300); if (t !== tick && !still()) { tick = t; dirty = true; }
      if (kick && now > kick.until) { kick = null; dirty = true; }
      for (const p of Object.values(who)) step(p, dt, now);
      if (!still()) {
        if (now > nextBreak && V.live !== false) { nextBreak = now + 5000 + Math.random() * 9000; const out = Object.values(who).filter((p) => p.rest), idle = Object.values(who).filter((p) => p.goal === 'desk' && !busy(p.id)), spots = BREAK.map((_, i) => i).filter((i) => !out.some((p) => p.rest.i === i)); if (out.length < 3 && idle.length) idle[Math.floor(Math.random() * idle.length)].rest = { i: spots[Math.floor(Math.random() * spots.length)], until: now + 14000 + Math.random() * 9000 }; }
        if (now > pet.until) { pet.sleep = Math.random() < .45; pet.until = now + (pet.sleep ? 16000 : 7000); if (!pet.sleep) { const [x, y] = near(Math.random() * W, 4 + Math.random() * 22); pet.path = route(pet.x, pet.y, x + .5, y + .7); } }
        if (pet.path.length) { const [a, b] = pet.path[0], dx = a - pet.x, dy = b - pet.y, d = Math.hypot(dx, dy), l = dt * 2.2; pet.sleep = false; if (d <= l) { pet.x = a; pet.y = b; pet.path.shift(); } else { pet.x += dx / d * l; pet.y += dy / d * l; if (Math.abs(dx) > .1) pet.dir = dx > 0 ? 'right' : 'left'; } dirty = true; }
      }
      { const q = quiet(); for (const z in shade) { const to = q(z), d = to - shade[z]; if (Math.abs(d) > .01) { shade[z] = still() ? to : shade[z] + d * Math.min(1, dt * 3); dirty = true; } } }
      if (dirty) { dirty = false; paint(); }
    }
    function resize() { const w = canvas.clientWidth; if (!w) return; const d = Math.min(2, devicePixelRatio || 1), n = w / WW; if (n === k && d === dpr && back) return; k = n; dpr = d; canvas.width = Math.round(w * dpr); canvas.height = Math.round(w * HH / WW * dpr); for (const p of Object.values(who)) { p.b.style.width = `${1.4 * T * k}px`; p.b.style.height = `${2.9 * T * k}px`; } if (style !== 'pixel' || !back) rebuild(); dirty = true; }
    const ro = new ResizeObserver(resize); ro.observe(canvas);
    requestAnimationFrame(frame);
    return {
      update, setStyle(s) { style = STYLES[s] ? s : 'pixel'; if (canvas.clientWidth) { resize(); rebuild(); } }, setNight(n) { if (n !== night) { night = n; if (back) rebuild(); } },
      // What the walk is for, for the card next to a person
      reason(id) { const p = who[id], v = p.w?.visit; return v ? `${p.path.length ? 'Walking to' : 'Talking with'} ${people[v.to][0]}: ${v.text}` : p.rest ? 'On a coffee break. No task right now' : ''; },
      // The middle of the work, as parts of the floor. A phone shows only a part and moves there.
      focus() { const on = Object.values(who).filter((p) => busy(p.id)); return on.length ? [on.reduce((a, p) => a + p.x, 0) / on.length / W, on.reduce((a, p) => a + p.y, 0) / on.length / H] : null; },
    };
  }
  // The sky around the building. It uses the same brush, so it follows the art style and the light.
  function sky(canvas, still) {
    let o = { style: 'pixel', night: false, left: 0, right: 0, top: 0 }, puffs = [], last = 0, base = null, seen = '';
    const make = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
    const cloud = (B, w, n, tone) => {
      const h = w * .42, b = (x, y, q, col) => B.dot(w * x, h * y, w * q, w * q * .62, col, false);
      for (const [dy, col] of [[.07, tone[1]], [0, tone[0]]]) { b(.2, .74 + dy, .14, col); b(.38, .5 + dy, .17 + noise(n) * .03, col); b(.6, .55 + dy, .16 + noise(n + 1) * .03, col); b(.8, .76 + dy, .13, col); b(.5, .78 + dy, .3, col); }
    };
    function build() {
      const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight, px = o.style === 'pixel' ? 3 : 1, d = px > 1 ? 1 / px : Math.min(2, devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(w * d)); canvas.height = Math.max(1, Math.round(h * d)); canvas.style.imageRendering = px > 1 ? 'pixelated' : '';
      base = make(canvas.width, canvas.height); const c = base.getContext('2d'); c.scale(d, d);
      const stops = o.night ? ['#171a3d', '#2f2d63', '#6a4a7c'] : ['#5fb0e6', '#9ad2f2', '#dff1f8'];
      if (o.style === 'pixel' || o.style === 'flat') for (let i = 0; i < 14; i++) { const t = i / 13; c.fillStyle = t < .5 ? mix(stops[0], stops[1], t * 2) : mix(stops[1], stops[2], t * 2 - 1); c.fillRect(0, Math.floor(h * i / 14), w, Math.ceil(h / 14) + 1); }
      else { const g = c.createLinearGradient(0, 0, 0, h); stops.forEach((q, i) => g.addColorStop(i / 2, q)); c.fillStyle = g; c.fillRect(0, 0, w, h); }
      const L = o.left, R = o.right, B = brush(c, o.style);
      if (o.night) { for (let i = 0; i < 260; i++) { const x = noise(i * 3 + 1) * w, y = noise(i * 7 + 2) * h * .85, q = noise(i) > .85 ? 3 : 2; c.fillStyle = noise(i + 9) > .5 ? '#fff6d8' : '#c9d4ff'; c.globalAlpha = .4 + noise(i * 5) * .6; c.fillRect(x, y, q, q); } c.globalAlpha = 1; }
      if (R > 44) { const q = Math.min(30, R * .3), x = w - R / 2, y = 60 + q; if (o.night) { B.dot(x, y, q, q, '#fff1c4', false); B.dot(x + q * .42, y - q * .2, q * .82, q * .82, stops[0], false); } else { c.globalAlpha = .35; B.dot(x, y, q * 1.45, q * 1.45, '#fff3b8', false); c.globalAlpha = 1; B.dot(x, y, q, q, '#ffe08a', false); } }
      // Clouds live where the sky is visible: left, right and above the building
      puffs = []; const tone = o.night ? ['#6f6aa0', '#544f86'] : ['#ffffff', '#cfe6f3'], add = (x, y, q, n, sway) => { const e = make(q * d * 1.1, q * .55 * d), k = e.getContext('2d'); k.scale(d, d); k.translate(q * .05, 0); cloud(brush(k, o.style === 'sketch' ? 'flat' : o.style), q, n, tone); puffs.push({ e, x, y, q, n, sway }); };
      const side = (x0, m, s0) => { if (m < 14) return; const n = Math.max(3, Math.round(h / 165)); for (let i = 0; i < n; i++) { const q = Math.max(84, Math.min(230, m * (.85 + noise(s0 + i) * .55))); add(x0 + m * (.28 + noise(s0 + i * 3) * .44) - q / 2, h * ((i + .35 + noise(s0 + i * 5) * .4) / n) - q * .2, q, s0 + i, Math.min(34, m * .28)); } };
      side(0, L, 11); side(w - R, R, 47);
      if (o.top > 26) for (let i = 0; i < Math.ceil(w / 300); i++) { const q = Math.min(210, o.top * 2.4); add(w * (i + noise(i + 70)) / Math.ceil(w / 300), o.top * (.1 + noise(i + 80) * .4) - q * .08, q, 70 + i, 30); }
    }
    function paint(now) {
      const c = canvas.getContext('2d'), d = canvas.width / (canvas.clientWidth || innerWidth); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(base, 0, 0);
      for (const p of puffs) { const x = p.x + (still() ? 0 : Math.sin(now / 15000 + p.n * 1.7) * p.sway), q = d < 1 ? Math.round : (v) => v; c.globalAlpha = o.night ? .8 : .96; c.drawImage(p.e, q(x * d), q(p.y * d)); } c.globalAlpha = 1;
    }
    const loop = (now) => { requestAnimationFrame(loop); if (!base || document.hidden || now - last < 70 || (still() && last)) return; last = now; paint(now); };
    requestAnimationFrame(loop);
    return { set(v) { o = { ...o, ...v }; const key = JSON.stringify([o, canvas.clientWidth, canvas.clientHeight]); if (key === seen) return; seen = key; build(); paint(performance.now()); last = 1; } };
  }
  return { create, sky, STYLES, ZONES, W, H };
})();
