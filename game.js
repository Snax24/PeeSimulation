// Pee Simulation - game renderer, UI, sound
// Developer: Atanu
(function () {
  'use strict';
  var Core = window.Core, DT = Core.DT, EMIT = Core.EMIT, NLEV = Core.LEVELS.length;
  var C = document.getElementById('c'), X = C.getContext('2d');
  var HEAD = new Image(); HEAD.src = 'head.png';
  var HEAD_R = 234 / 200;

  // ---------------- storage ----------------
  var Store = {
    get: function (k, d) {
      try {
        var v = window.AndroidStore ? window.AndroidStore.get(k) : localStorage.getItem(k);
        return (v === null || v === undefined || v === '') ? d : JSON.parse(v);
      } catch (e) { return d; }
    },
    set: function (k, v) {
      try { var s = JSON.stringify(v); if (window.AndroidStore) window.AndroidStore.set(k, s); else localStorage.setItem(k, s); } catch (e) { }
    }
  };
  var save = Store.get('ps_save', { u: 1, st: {} });
  var soundOn = Store.get('ps_snd', true);

  // ---------------- view ----------------
  var DPR = 1, SW = 0, SH = 0, K = 1, VW = 540, VH = 960, OX = 0, OY = 0;
  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2.5);
    SW = window.innerWidth; SH = window.innerHeight;
    C.width = Math.round(SW * DPR); C.height = Math.round(SH * DPR);
    C.style.width = SW + 'px'; C.style.height = SH + 'px';
    K = Math.min(SW / 540, SH / 960);
    VW = SW / K; VH = SH / K;
    OX = (VW - 540) / 2; OY = (VH - 960) * 0.55;
  }
  window.addEventListener('resize', resize); resize();

  function rng(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  // ---------------- audio ----------------
  var AC = null, master = null, noiseG = null, lastHitSnd = 0;
  function ensureAudio() {
    if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      master = AC.createGain(); master.gain.value = soundOn ? 0.9 : 0; master.connect(AC.destination);
      var buf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate), ch = buf.getChannelData(0);
      for (var i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
      var src = AC.createBufferSource(); src.buffer = buf; src.loop = true;
      var bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1700; bp.Q.value = 0.8;
      noiseG = AC.createGain(); noiseG.gain.value = 0;
      src.connect(bp); bp.connect(noiseG); noiseG.connect(master); src.start();
    } catch (e) { AC = null; }
  }
  function setSound(on) { soundOn = on; Store.set('ps_snd', on); if (master) master.gain.value = on ? 0.9 : 0; }
  function streamSnd(on) { if (noiseG) noiseG.gain.setTargetAtTime(on ? 0.2 : 0, AC.currentTime, 0.04); }
  function tone(f, dur, type, vol, f2, delay) {
    if (!AC) return;
    var t0 = AC.currentTime + (delay || 0), o = AC.createOscillator(), g = AC.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    g.gain.setValueAtTime(vol || 0.1, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  var sfx = {
    hit: function () { var n = performance.now(); if (n - lastHitSnd < 45) return; lastHitSnd = n; tone(600 + Math.random() * 500, 0.07, 'sine', 0.08, 1100); },
    click: function () { tone(520, 0.06, 'square', 0.06, 700); },
    win: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.22, 'triangle', 0.16, 0, i * 0.12); }); },
    fail: function () { tone(330, 0.55, 'sawtooth', 0.1, 110); },
    go: function () { tone(300, 0.08, 'square', 0.05, 500); }
  };

  // ---------------- themes ----------------
  var TH = {
    bath: { sky: ['#7d9dad', '#b7ced8'], top: '#dfe2e4', body: '#bfc4c8', tiles: true, text: '#fff' },
    night: { sky: ['#121833', '#34416f'], top: '#3ea343', body: '#4b3323', stars: true, glow: true },
    park: { sky: ['#5ab9ee', '#d6f2ff'], top: '#5dc04b', body: '#7b5533', sun: '#ffe066', clouds: true, hills: '#86cf77' },
    beach: { sky: ['#66bff3', '#fde2b6'], top: '#f6e2a8', body: '#e5c784', sea: true, sun: '#fff0a0', clouds: true },
    office: { sky: ['#ebdfc7', '#d8c7a8'], top: '#b37e4c', body: '#93643a', window: true, planks: true },
    forest: { sky: ['#0b222d', '#1f4b45'], top: '#2f7c38', body: '#3b291b', stars: true, trees: true, moon: true, glow: true },
    desert: { sky: ['#f2924d', '#ffe3a6'], top: '#efc27f', body: '#d9a262', sun: '#fff3b0', dunes: true },
    snow: { sky: ['#8ea8c2', '#e6eff7'], top: '#ffffff', body: '#e1ebf3', snowfall: true, hills: '#f3f8fc' },
    city: { sky: ['#21123b', '#6a3262'], top: '#85859a', body: '#5a5a6a', stars: true, buildings: true },
    moon: { sky: ['#04040a', '#16162c'], top: '#c2c2c7', body: '#96969d', stars: true, earth: true, craters: true }
  };

  function makeDeco(th, seed) {
    var r = rng(seed * 977 + 13), D = { stars: [], clouds: [], trees: [], bld: [], flakes: [], specks: [], craters: [] }, i;
    for (i = 0; i < 90; i++) D.stars.push([r() * 900 - 180, r() * 900 - 300, r() * 1.6 + 0.6, r() * 6]);
    for (i = 0; i < 5; i++) D.clouds.push([r() * 700 - 80, 120 + r() * 260, 0.6 + r() * 0.7, 6 + r() * 10]);
    for (i = 0; i < 14; i++) D.trees.push([r() * 760 - 110, 0.7 + r() * 0.7]);
    var x = -200; while (x < 760) { var w = 50 + r() * 70; D.bld.push([x, w, 150 + r() * 320, r()]); x += w + 4; }
    for (i = 0; i < 70; i++) D.flakes.push([r() * 760 - 110, r() * 1200 - 200, 1 + r() * 2.4, 20 + r() * 40, r() * 6]);
    for (i = 0; i < 140; i++) D.specks.push([r(), r(), 2 + r() * 7]);
    for (i = 0; i < 10; i++) D.craters.push([r() * 760 - 110, r(), 8 + r() * 22]);
    return D;
  }

  // ---------------- game state ----------------
  var S = {
    scr: 'splash', splashT: 0, L: null, t: 0, stream: false, used: 0, hits: 0, lives: 3, lost: 0,
    drops: [], parts: [], puddles: {}, patience: 0, emitAcc: 0, timer: 0, msg: '',
    anim: 0, deco: null, demo: null, done: false, flash: 0
  };
  var acc = 0;

  function resetRun() {
    S.t = 0; S.stream = false; S.used = 0; S.hits = 0; S.drops = []; S.parts = []; S.puddles = {};
    S.patience = S.L.patience; S.emitAcc = 0; S.done = false; acc = 0; streamSnd(false);
  }
  function startLevel(i, keepLives) {
    S.L = Core.build(i);
    S.deco = makeDeco(S.L.th, i + 1);
    if (!keepLives) { S.lives = 3; S.lost = 0; }
    resetRun();
    S.scr = 'ready';
  }
  function setStream(on) {
    if (S.stream === on) return;
    if (on && S.used >= S.L.bladder) return;
    S.stream = on; streamSnd(on); if (on) sfx.go();
  }
  function fail(reason) {
    setStream(false);
    S.lives--; S.lost++;
    S.msg = reason; S.scr = S.lives > 0 ? 'fail' : 'over';
    sfx.fail();
  }
  function winLevel() {
    var i = S.L.idx, st = Math.max(1, 3 - S.lost);
    save.st[i] = Math.max(save.st[i] || 0, st);
    save.u = Math.max(save.u, Math.min(NLEV, i + 2));
    Store.set('ps_save', save);
    S.stars = st; S.scr = 'win'; sfx.win();
  }

  function emitDrop(L, tx) {
    var m = Core.aimAt(L, S.t), a = (m.a + (Math.random() - 0.5) * 1.2) * Math.PI / 180, p = m.p * (1 + (Math.random() - 0.5) * 0.02);
    S.drops.push({ x: L.ox, y: L.oy, vx: p * Math.cos(a), vy: -p * Math.sin(a) });
  }
  function splash(x, y, n, col, up) {
    for (var i = 0; i < n; i++) {
      var a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
      var sp = 60 + Math.random() * (up || 140);
      S.parts.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.35 + Math.random() * 0.3, col: col || '#f1e66d', r: 1.5 + Math.random() * 2 });
    }
  }
  function addPuddle(x, y) {
    var k = Math.round(x / 14) + ':' + Math.round(y);
    var p = S.puddles[k] || (S.puddles[k] = { x: Math.round(x / 14) * 14, y: y, r: 3 });
    p.r = Math.min(26, p.r + 0.7);
  }

  function physStep(L, checks) {
    S.t += DT;
    var tx = Core.targetX(L, S.t);
    if (S.stream) {
      S.emitAcc += DT;
      while (S.emitAcc >= 1 / EMIT) {
        S.emitAcc -= 1 / EMIT;
        if (S.used < L.bladder) { emitDrop(L, tx); S.used++; }
        else { setStream(false); break; }
      }
    }
    for (var i = S.drops.length - 1; i >= 0; i--) {
      var d = S.drops[i], r = Core.step(L, d, S.t, tx);
      if (!r) continue;
      S.drops.splice(i, 1);
      if (r === 1) {
        if (!S.done) S.hits++;
        splash(d.x, d.y, 2, L.tg.t === 'fire' ? '#ffffff' : '#f1e66d', 80);
        sfx.hit();
      } else if (r === 2) {
        splash(d.x, d.y, 3);
        for (var g = 0; g < L.g.length; g++) if (Math.abs(d.y - L.g[g][2]) < 0.5 && d.x >= L.g[g][0] && d.x <= L.g[g][1]) addPuddle(d.x, d.y);
      }
    }
    if (!checks) return;
    S.patience -= DT;
    if (S.hits >= L.goal && !S.done) {
      S.done = true; setStream(false); S.scr = 'winwait'; S.timer = 1.0; S.flash = 1;
    } else if (S.used >= L.bladder && S.drops.length === 0) {
      fail('You ran dry!');
    } else if (S.patience <= 0) {
      S.patience = 0; fail('Out of patience!');
    }
  }

  // title demo
  function demoInit() {
    var L = Core.build(2); S.demo = { L: L, drops: [], t: 0, acc: 0, deco: makeDeco('night', 99) };
  }
  function demoStep(dt) {
    var D = S.demo, L = D.L; D.acc += dt;
    while (D.acc >= DT) {
      D.acc -= DT; D.t += DT;
      var on = (D.t % 5) < 3.2;
      if (on && Math.random() < EMIT * DT) {
        var a = (L.a0 + Math.sin(D.t * 2) * 1.2) * Math.PI / 180;
        D.drops.push({ x: L.ox, y: L.oy, vx: L.p0 * Math.cos(a), vy: -L.p0 * Math.sin(a) });
      }
      for (var i = D.drops.length - 1; i >= 0; i--) { if (Core.step(L, D.drops[i], D.t, L.tg.x)) D.drops.splice(i, 1); }
    }
  }

  function update(dt) {
    S.anim += dt;
    if (S.scr === 'splash') { S.splashT += dt; if (S.splashT > 4.2) S.scr = 'title'; }
    S.flash = Math.max(0, S.flash - dt * 2);
    if (S.scr === 'title' || S.scr === 'levels') { if (!S.demo) demoInit(); demoStep(dt); }
    if (S.scr === 'play' || S.scr === 'winwait') {
      acc += dt;
      while (acc >= DT) { physStep(S.L, S.scr === 'play'); acc -= DT; if (S.scr !== 'play' && S.scr !== 'winwait') break; }
      if (S.scr === 'winwait') { S.timer -= dt; if (S.timer <= 0) winLevel(); }
    }
    for (var i = S.parts.length - 1; i >= 0; i--) {
      var p = S.parts[i]; p.life -= dt; p.vy += 700 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.life <= 0) S.parts.splice(i, 1);
    }
  }

  // ---------------- drawing helpers ----------------
  function rr(x, y, w, h, r) {
    X.beginPath(); X.moveTo(x + r, y); X.arcTo(x + w, y, x + w, y + h, r); X.arcTo(x + w, y + h, x, y + h, r);
    X.arcTo(x, y + h, x, y, r); X.arcTo(x, y, x + w, y, r); X.closePath();
  }
  function font(sz, w) { return (w || '900') + ' ' + sz + 'px "Arial Black","Trebuchet MS",Roboto,sans-serif'; }
  function txt(s, x, y, sz, col, align, stroke, w) {
    X.font = font(sz, w); X.textAlign = align || 'left'; X.textBaseline = 'middle';
    if (stroke !== false) { X.lineJoin = 'round'; X.lineWidth = Math.max(3, sz * 0.22); X.strokeStyle = stroke || '#111'; X.strokeText(s, x, y); }
    X.fillStyle = col || '#fff'; X.fillText(s, x, y);
  }
  function wrap(s, maxW, sz) {
    X.font = font(sz, '700'); var words = s.split(' '), lines = [], cur = '';
    words.forEach(function (w) { var t = cur ? cur + ' ' + w : w; if (X.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; });
    if (cur) lines.push(cur); return lines;
  }
  function circ(x, y, r, fill, stroke, lw) {
    X.beginPath(); X.arc(x, y, r, 0, Math.PI * 2);
    if (fill) { X.fillStyle = fill; X.fill(); }
    if (stroke) { X.lineWidth = lw || 3; X.strokeStyle = stroke; X.stroke(); }
  }
  function star(x, y, r, fill) {
    X.beginPath();
    for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr2 = i % 2 ? r * 0.45 : r; X.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); }
    X.closePath(); X.fillStyle = fill; X.fill(); X.lineWidth = 3; X.strokeStyle = '#111'; X.stroke();
  }

  var ui = [];
  function button(label, x, y, w, h, col, cb, sz) {
    var pressed = false;
    X.save();
    rr(x, y + 5, w, h, 16); X.fillStyle = 'rgba(0,0,0,0.45)'; X.fill();
    rr(x, y, w, h, 16); X.fillStyle = col; X.fill(); X.lineWidth = 4; X.strokeStyle = '#111'; X.stroke();
    rr(x + 6, y + 5, w - 12, h * 0.38, 10); X.fillStyle = 'rgba(255,255,255,0.25)'; X.fill();
    txt(label, x + w / 2, y + h / 2 + 1, sz || 26, '#fff', 'center');
    X.restore();
    ui.push({ x: x, y: y, w: w, h: h, f: cb });
    return pressed;
  }

  // ---------------- background ----------------
  function bounds() { return { l: -OX, t: -OY, r: VW - OX, b: VH - OY }; }
  function drawBG(th, D, L, b) {
    var T = TH[th], gy = L ? Core.groundAt(L, 270) : 780, i;
    if (gy > 1000) gy = 780;
    var g = X.createLinearGradient(0, b.t, 0, gy); g.addColorStop(0, T.sky[0]); g.addColorStop(1, T.sky[1]);
    X.fillStyle = g; X.fillRect(b.l, b.t, b.r - b.l, b.b - b.t);
    if (th === 'bath') {
      var rg = X.createRadialGradient(270, 420, 20, 270, 420, 420); rg.addColorStop(0, 'rgba(255,255,255,0.35)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
      X.fillStyle = rg; X.fillRect(b.l, b.t, b.r - b.l, gy - b.t);
      X.strokeStyle = 'rgba(255,255,255,0.12)'; X.lineWidth = 2;
      for (var yy = gy - 60; yy > b.t; yy -= 60) { X.beginPath(); X.moveTo(b.l, yy); X.lineTo(b.r, yy); X.stroke(); }
      for (var xx = -180; xx < 760; xx += 60) { X.beginPath(); X.moveTo(xx, b.t); X.lineTo(xx, gy); X.stroke(); }
    }
    if (T.stars) {
      D.stars.forEach(function (s) {
        var a = 0.5 + 0.5 * Math.sin(S.anim * 2 + s[3]);
        X.globalAlpha = 0.35 + 0.65 * a; circ(s[0], s[1], s[2], '#fff'); X.globalAlpha = 1;
      });
    }
    if (T.moon) { circ(420, 170, 34, '#f4f1d0'); circ(408, 162, 7, 'rgba(0,0,0,0.08)'); circ(430, 182, 5, 'rgba(0,0,0,0.08)'); }
    if (T.earth) { circ(420, 170, 42, '#2f6fd1'); X.save(); X.beginPath(); X.arc(420, 170, 42, 0, 7); X.clip(); circ(405, 160, 18, '#3fae4c'); circ(440, 190, 14, '#3fae4c'); circ(430, 145, 8, '#fff'); X.restore(); }
    if (T.sun) { X.globalAlpha = 0.35; circ(430, 180, 70, T.sun); X.globalAlpha = 1; circ(430, 180, 46, T.sun); }
    if (T.clouds) {
      D.clouds.forEach(function (c) {
        var x = ((c[0] + S.anim * c[3]) % 900) - 200, y = c[1], s = c[2];
        X.fillStyle = 'rgba(255,255,255,0.9)';
        [[0, 0, 26], [24, -10, 30], [52, 0, 24], [26, 8, 24]].forEach(function (q) { X.beginPath(); X.arc(x + q[0] * s, y + q[1] * s, q[2] * s, 0, 7); X.fill(); });
      });
    }
    if (T.hills) {
      X.fillStyle = T.hills;
      [[-60, 160], [160, 120], [400, 170], [620, 140]].forEach(function (h) { X.beginPath(); X.ellipse(h[0], gy, 200, h[1], 0, Math.PI, 0); X.fill(); });
    }
    if (T.dunes) {
      X.fillStyle = '#e8a961';
      X.beginPath(); X.moveTo(b.l, gy); for (var dx = b.l; dx <= b.r; dx += 20) X.lineTo(dx, gy - 70 - 40 * Math.sin(dx / 120)); X.lineTo(b.r, gy); X.fill();
    }
    if (T.sea) {
      X.fillStyle = '#2b8bc6'; X.fillRect(b.l, gy - 80, b.r - b.l, 80);
      X.strokeStyle = 'rgba(255,255,255,0.5)'; X.lineWidth = 3;
      for (i = 0; i < 4; i++) {
        X.beginPath(); var wy = gy - 70 + i * 18;
        for (var wx = b.l; wx < b.r; wx += 10) X.lineTo(wx, wy + Math.sin(wx / 30 + S.anim * 2 + i) * 3);
        X.stroke();
      }
    }
    if (T.trees) {
      D.trees.forEach(function (t) {
        var s = t[1], x = t[0];
        X.fillStyle = '#0a1d18'; X.beginPath(); X.moveTo(x, gy - 300 * s); X.lineTo(x - 60 * s, gy); X.lineTo(x + 60 * s, gy); X.fill();
      });
    }
    if (T.buildings) {
      D.bld.forEach(function (bd) {
        var x = bd[0], w = bd[1], h = bd[2];
        X.fillStyle = '#1a0f2e'; X.fillRect(x, gy - h + 60, w, h + 400);
        var rr3 = rng(Math.floor(x * 7 + 3));
        for (var wy = gy - h + 76; wy < gy + 40; wy += 22) for (var wx = x + 8; wx < x + w - 10; wx += 16) {
          if (rr3() < 0.45) { X.fillStyle = rr3() < 0.5 ? '#ffd86b' : '#ffeaa0'; X.fillRect(wx, wy, 8, 11); }
        }
      });
    }
    if (T.window) {
      rr(50, 260, 190, 170, 6); X.fillStyle = '#8fd0f5'; X.fill(); X.lineWidth = 10; X.strokeStyle = '#fff'; X.stroke();
      X.fillStyle = '#fff'; X.fillRect(142, 262, 6, 166); X.fillRect(52, 342, 186, 6);
      X.fillStyle = 'rgba(255,255,255,0.8)'; X.beginPath(); X.arc(100, 300, 16, 0, 7); X.arc(122, 296, 20, 0, 7); X.fill();
      circ(400, 260, 34, '#fff', '#333', 5); X.strokeStyle = '#333'; X.lineWidth = 4;
      X.beginPath(); X.moveTo(400, 260); X.lineTo(400, 236); X.moveTo(400, 260); X.lineTo(418, 268); X.stroke();
    }
    if (T.snowfall) {
      X.fillStyle = 'rgba(255,255,255,0.9)';
      D.flakes.forEach(function (f) {
        var y = ((f[1] + S.anim * f[3]) % 1200) - 240, x = f[0] + Math.sin(S.anim + f[4]) * 12;
        X.beginPath(); X.arc(x, y, f[2], 0, 7); X.fill();
      });
    }
  }

  function drawGround(th, D, L, b) {
    var T = TH[th];
    L.g.forEach(function (s, si) {
      var x0 = Math.max(s[0], b.l - 10), x1 = Math.min(s[1], b.r + 10), y = s[2];
      if (x1 <= x0) return;
      X.fillStyle = T.body; X.fillRect(x0, y, x1 - x0, b.b - y + 10);
      if (T.tiles) {
        X.strokeStyle = 'rgba(80,90,100,0.35)'; X.lineWidth = 2;
        for (var k = 1, yy = y + 10; yy < b.b; k++, yy += 10 + k * 7) { X.beginPath(); X.moveTo(x0, yy); X.lineTo(x1, yy); X.stroke(); }
        for (var vx = -600; vx < 1200; vx += 70) { X.beginPath(); X.moveTo(270 + (vx - 270) * 0.35, y); X.lineTo(270 + (vx - 270) * 2.2, b.b + 50); X.stroke(); }
        X.fillStyle = '#9aa3a9'; X.fillRect(x0, y - 8, x1 - x0, 8);
      } else if (T.planks) {
        X.strokeStyle = 'rgba(60,35,15,0.4)'; X.lineWidth = 2;
        for (var py = y + 22; py < b.b; py += 22) { X.beginPath(); X.moveTo(x0, py); X.lineTo(x1, py); X.stroke(); }
        X.fillStyle = '#6e4826'; X.fillRect(x0, y - 10, x1 - x0, 10);
      } else {
        var r = rng(si * 31 + L.idx * 7 + 1);
        D.specks.forEach(function (sp) {
          var sx = x0 + sp[0] * (x1 - x0), sy = y + 26 + sp[1] * (b.b - y);
          X.fillStyle = th === 'moon' ? 'rgba(0,0,0,0.12)' : 'rgba(0,0,0,0.16)';
          X.beginPath(); X.ellipse(sx, sy, sp[2] * 1.6, sp[2], 0, 0, 7); X.fill();
        });
        if (T.craters) D.craters.forEach(function (c) {
          if (c[0] > x0 && c[0] < x1) { X.fillStyle = 'rgba(0,0,0,0.18)'; X.beginPath(); X.ellipse(c[0], y + 16 + c[1] * 60, c[2], c[2] * 0.35, 0, 0, 7); X.fill(); }
        });
        // top band
        X.fillStyle = T.top; X.beginPath(); X.moveTo(x0, y + 16);
        for (var tx = x0; tx <= x1; tx += 8) X.lineTo(tx, y - 2 + Math.sin(tx * 0.37 + si) * 2);
        X.lineTo(x1, y + 18);
        for (tx = x1; tx >= x0; tx -= 12) X.lineTo(tx, y + 16 + Math.sin(tx * 0.21) * 5);
        X.closePath(); X.fill();
        if (T.glow) {
          X.strokeStyle = 'rgba(140,255,120,0.55)'; X.lineWidth = 2;
          for (tx = x0 + 6; tx < x1; tx += 17) { var hgt = 6 + (Math.sin(tx * 1.7) + 1) * 4; X.beginPath(); X.moveTo(tx, y + 2); X.lineTo(tx + 2, y - hgt); X.stroke(); }
        }
        if (th === 'park' || th === 'forest' || th === 'night') {
          X.fillStyle = 'rgba(255,255,255,0.12)'; X.fillRect(x0, y, x1 - x0, 3);
        }
      }
      X.strokeStyle = '#111'; X.lineWidth = 3;
      X.beginPath();
      if (s[0] > b.l) { X.moveTo(s[0], b.b + 10); X.lineTo(s[0], y); } else X.moveTo(x0, y);
      X.lineTo(x1, y);
      if (s[1] < b.r) X.lineTo(s[1], b.b + 10);
      X.stroke();
    });
  }

  function drawObstacles(L) {
    L.ob.forEach(function (o) {
      var x = o[0], y = o[1], w = o[2], h = o[3], k = o[4];
      X.lineWidth = 3; X.strokeStyle = '#111';
      if (k === 'wall') {
        rr(x, y, w, h, 3); X.fillStyle = '#e9edf0'; X.fill(); X.stroke();
        X.fillStyle = '#b7bec4'; X.fillRect(x + 4, y + 20, w - 8, 6); X.fillRect(x + 4, y + h - 30, w - 8, 6);
      } else if (k === 'desk') {
        X.fillStyle = '#a8723e'; X.fillRect(x + 6, y + 10, w - 12, h - 10); X.strokeRect(x + 6, y + 10, w - 12, h - 10);
        rr(x, y, w, 14, 4); X.fillStyle = '#7d4f25'; X.fill(); X.stroke();
        X.strokeStyle = 'rgba(0,0,0,0.5)'; X.lineWidth = 2;
        for (var dy = y + 40; dy < y + h - 10; dy += 36) { X.strokeRect(x + 18, dy, w - 36, 26); circ(x + w / 2, dy + 13, 3, '#333'); }
      } else if (k === 'rock') {
        rr(x, y, w, h, Math.min(w, h) * 0.4); X.fillStyle = '#80838c'; X.fill(); X.stroke();
        circ(x + w * 0.3, y + h * 0.35, 5, 'rgba(0,0,0,0.2)'); circ(x + w * 0.65, y + h * 0.6, 7, 'rgba(0,0,0,0.15)');
        rr(x + 5, y + 4, w * 0.5, 6, 3); X.fillStyle = 'rgba(255,255,255,0.25)'; X.fill();
      } else if (k === 'castle') {
        X.fillStyle = '#e2c07a';
        X.fillRect(x, y + 20, w, h - 20); X.strokeRect(x, y + 20, w, h - 20);
        [x, x + w - 22].forEach(function (tx) { X.fillRect(tx, y, 22, 24); X.strokeRect(tx, y, 22, 24); X.fillRect(tx + 3, y - 8, 6, 8); X.fillRect(tx + 13, y - 8, 6, 8); });
        X.fillStyle = '#7a5a2b'; rr(x + w / 2 - 10, y + h - 34, 20, 34, 9); X.fill();
      }
    });
  }

  // ---------------- targets ----------------
  var THEIGHT = { toilet: 100, bush: 86, bucket: 66, plant: 100, fire: 74, cactus: 112, snowman: 124, cup: 46, bin: 84 };
  function liquid(pr, base) { // mix base water color toward pee yellow
    return pr > 0.02 ? 'rgba(236,222,90,' + (0.35 + pr * 0.6) + ')' : base;
  }
  function drawTarget(L, tx, ty, pr) {
    var t = L.tg.t;
    X.save(); X.lineJoin = 'round'; X.lineWidth = 3; X.strokeStyle = '#111';
    // shadow
    X.fillStyle = 'rgba(0,0,0,0.18)'; X.beginPath(); X.ellipse(tx, ty, 40, 6, 0, 0, 7); X.fill();
    if (L.move) { // little skateboard for moving targets
      rr(tx - 36, ty - 9, 72, 7, 3); X.fillStyle = '#d84a3a'; X.fill(); X.stroke();
      var sp = S.anim * 8; [tx - 24, tx + 24].forEach(function (wx) { circ(wx, ty - 2, 5, '#333', '#111', 2); X.strokeStyle = '#999'; X.beginPath(); X.moveTo(wx, ty - 2); X.lineTo(wx + Math.cos(sp) * 4, ty - 2 + Math.sin(sp) * 4); X.stroke(); X.strokeStyle = '#111'; });
      X.lineWidth = 3;
    }
    if (t === 'toilet') {
      rr(tx + 14, ty - 98, 28, 54, 6); X.fillStyle = '#fbfbfb'; X.fill(); X.stroke();
      rr(tx + 10, ty - 104, 36, 9, 4); X.fillStyle = '#ececec'; X.fill(); X.stroke();
      X.beginPath(); X.ellipse(tx + 8, ty - 74, 7, 26, -0.08, 0, 7); X.fillStyle = '#f1f1f1'; X.fill(); X.stroke();
      X.beginPath(); X.moveTo(tx - 39, ty - 48); X.quadraticCurveTo(tx - 38, ty - 18, tx - 14, ty - 12);
      X.lineTo(tx - 12, ty); X.lineTo(tx + 14, ty); X.lineTo(tx + 14, ty - 14); X.quadraticCurveTo(tx + 22, ty - 26, tx + 21, ty - 48); X.closePath();
      X.fillStyle = '#ffffff'; X.fill(); X.stroke();
      X.beginPath(); X.ellipse(tx - 9, ty - 48, 31, 8, 0, 0, 7); X.fillStyle = '#f4f4f4'; X.fill(); X.stroke();
      X.beginPath(); X.ellipse(tx - 9, ty - 48, 22, 4.5, 0, 0, 7); X.fillStyle = liquid(pr, '#9fd2ea'); X.fill(); X.lineWidth = 2; X.stroke();
      X.fillStyle = 'rgba(0,0,0,0.06)'; X.fillRect(tx - 10, ty - 40, 22, 26);
    } else if (t === 'bush') {
      var sc = 1 + pr * 0.18;
      var blobs = [[0, -36, 32], [-26, -28, 22], [26, -28, 22], [-14, -52, 22], [16, -54, 22], [0, -18, 26], [-30, -14, 16], [30, -14, 16]];
      blobs.forEach(function (q) { circ(tx + q[0] * sc, ty + (q[1] + 2) * sc, q[2] * sc + 3, '#111'); });
      blobs.forEach(function (q) { circ(tx + q[0] * sc, ty + q[1] * sc, q[2] * sc, '#3a9d3d'); });
      blobs.forEach(function (q) { circ(tx + q[0] * sc - 5, ty + q[1] * sc - 6, q[2] * sc * 0.45, 'rgba(140,230,110,0.45)'); });
      for (var f = 0; f < Math.floor(pr * 7); f++) { var fa = f * 2.4, fx = tx + Math.cos(fa) * 26 * sc, fy = ty - 36 * sc + Math.sin(fa) * 22 * sc; circ(fx, fy, 5, '#ff6fb1', '#111', 1.5); circ(fx, fy, 2, '#ffe14d'); }
    } else if (t === 'bucket') {
      X.beginPath(); X.moveTo(tx - 28, ty - 58); X.lineTo(tx + 28, ty - 58); X.lineTo(tx + 21, ty); X.lineTo(tx - 21, ty); X.closePath();
      X.fillStyle = '#7f9db6'; X.fill(); X.stroke();
      X.fillStyle = '#6a879f'; X.fillRect(tx - 25, ty - 42, 50, 6); X.fillRect(tx - 22, ty - 16, 44, 6);
      X.beginPath(); X.ellipse(tx, ty - 58, 28, 6, 0, 0, 7); X.fillStyle = liquid(pr, '#3d556a'); X.fill(); X.stroke();
      X.beginPath(); X.arc(tx, ty - 58, 30, Math.PI * 1.05, Math.PI * 1.95); X.lineWidth = 3; X.stroke();
    } else if (t === 'plant') {
      var gs = 0.7 + pr * 0.6;
      X.fillStyle = '#3f9a3f';
      for (var lf = 0; lf < 7; lf++) {
        var la = -Math.PI / 2 + (lf - 3) * 0.38 + Math.sin(S.anim * 1.5 + lf) * 0.04;
        X.save(); X.translate(tx, ty - 44); X.rotate(la + Math.PI / 2);
        X.beginPath(); X.ellipse(0, -30 * gs, 8, 30 * gs, 0, 0, 7); X.fill(); X.stroke(); X.restore();
      }
      X.beginPath(); X.moveTo(tx - 24, ty - 46); X.lineTo(tx + 24, ty - 46); X.lineTo(tx + 18, ty); X.lineTo(tx - 18, ty); X.closePath();
      X.fillStyle = '#c8643b'; X.fill(); X.stroke();
      rr(tx - 27, ty - 50, 54, 10, 3); X.fillStyle = '#b4532d'; X.fill(); X.stroke();
    } else if (t === 'fire') {
      var fs = Math.max(0.12, 1 - pr * 0.9);
      X.save(); X.translate(tx, ty - 8);
      [[-1, 0.35], [1, -0.35]].forEach(function (lg) { X.save(); X.rotate(lg[1]); rr(-34, -7, 68, 14, 6); X.fillStyle = '#7a4a24'; X.fill(); X.stroke(); X.restore(); });
      X.restore();
      var fl = [['#ff5a1f', 1], ['#ffa21f', 0.7], ['#ffe066', 0.42]];
      fl.forEach(function (c, ci) {
        var h = (70 + Math.sin(S.anim * 12 + ci) * 6) * c[1] * fs, w = 30 * c[1] * Math.max(0.4, fs);
        X.beginPath(); X.moveTo(tx - w, ty - 14);
        X.quadraticCurveTo(tx - w * 1.1, ty - 14 - h * 0.6, tx + Math.sin(S.anim * 9 + ci) * 6, ty - 14 - h);
        X.quadraticCurveTo(tx + w * 1.1, ty - 14 - h * 0.6, tx + w, ty - 14); X.closePath();
        X.fillStyle = c[0]; X.fill(); if (ci === 0) { X.lineWidth = 2.5; X.stroke(); }
      });
      if (pr > 0.3) { for (var sm = 0; sm < 4; sm++) { var sy = ((S.anim * 40 + sm * 30) % 120); X.globalAlpha = 0.4 * (1 - sy / 120) * pr; circ(tx + Math.sin(sy / 15 + sm) * 10, ty - 40 - sy, 10 + sy / 8, '#cfd4d8'); } X.globalAlpha = 1; }
    } else if (t === 'cactus') {
      X.fillStyle = '#3e9b48';
      rr(tx - 14, ty - 108, 28, 108, 14); X.fill(); X.stroke();
      X.beginPath(); X.moveTo(tx - 14, ty - 50); X.lineTo(tx - 34, ty - 50); X.lineTo(tx - 34, ty - 80); X.stroke();
      rr(tx - 42, ty - 86, 16, 42, 8); X.fill(); X.stroke(); X.fillRect(tx - 30, ty - 56, 18, 10);
      rr(tx + 26, ty - 96, 16, 46, 8); X.fill(); X.stroke(); X.fillRect(tx + 12, ty - 66, 18, 10);
      X.strokeStyle = 'rgba(0,0,0,0.25)'; X.lineWidth = 2; X.beginPath(); X.moveTo(tx, ty - 100); X.lineTo(tx, ty - 6); X.stroke();
      if (pr > 0.4) { circ(tx, ty - 112, 8 * Math.min(1, pr * 1.5), '#ff5fa2', '#111', 2); circ(tx, ty - 112, 3, '#ffe14d'); }
    } else if (t === 'snowman') {
      var yl = pr * 0.7;
      [[0, -38, 36], [0, -92, 25]].forEach(function (q) { circ(tx + q[0], ty + q[1], q[2], '#fdfdfd', '#111', 3); });
      X.globalAlpha = yl; circ(tx, ty - 38, 34, '#f0e05a'); circ(tx, ty - 92, 23, '#f0e05a'); X.globalAlpha = 1;
      circ(tx - 8, ty - 98, 3, '#111'); circ(tx + 8, ty - 98, 3, '#111');
      X.fillStyle = '#ff8a1f'; X.beginPath(); X.moveTo(tx - 2, ty - 92); X.lineTo(tx - 24, ty - 88); X.lineTo(tx - 2, ty - 86); X.fill();
      X.fillStyle = '#c0392b'; X.fillRect(tx - 22, ty - 72, 44, 8);
      rr(tx - 18, ty - 132, 36, 18, 2); X.fillStyle = '#222'; X.fill(); X.fillRect(tx - 26, ty - 116, 52, 5);
      circ(tx, ty - 50, 3, '#111'); circ(tx, ty - 34, 3, '#111');
    } else if (t === 'cup') {
      X.beginPath(); X.arc(tx + 17, ty - 20, 9, -Math.PI / 2, Math.PI / 2); X.lineWidth = 5; X.stroke(); X.lineWidth = 3;
      X.beginPath(); X.moveTo(tx - 16, ty - 38); X.lineTo(tx + 16, ty - 38); X.lineTo(tx + 13, ty); X.lineTo(tx - 13, ty); X.closePath();
      X.fillStyle = '#ffffff'; X.fill(); X.stroke();
      X.beginPath(); X.ellipse(tx, ty - 38, 16, 4, 0, 0, 7); X.fillStyle = liquid(pr, '#6b4226'); X.fill(); X.stroke();
      X.fillStyle = '#e74c3c'; X.fillRect(tx - 12, ty - 24, 24, 6);
    } else if (t === 'bin') {
      rr(tx - 28, ty - 70, 56, 70, 4); X.fillStyle = '#3e8a52'; X.fill(); X.stroke();
      X.strokeStyle = 'rgba(0,0,0,0.35)'; X.lineWidth = 2;
      for (var bx = -16; bx <= 16; bx += 11) { X.beginPath(); X.moveTo(tx + bx, ty - 62); X.lineTo(tx + bx, ty - 6); X.stroke(); }
      X.strokeStyle = '#111'; X.lineWidth = 3;
      X.beginPath(); X.ellipse(tx, ty - 72, 28, 6, 0, 0, 7); X.fillStyle = liquid(pr, '#1e3d27'); X.fill(); X.stroke();
      X.save(); X.translate(tx + 28, ty - 72); X.rotate(-1.2); rr(0, -4, 58, 9, 3); X.fillStyle = '#4fa565'; X.fill(); X.stroke(); X.restore();
    }
    X.restore();
  }

  function drawGoal(L, tx, ty) {
    var h = THEIGHT[L.tg.t] || 90, y = ty - h - 34, w = 92, pr = Math.min(1, S.hits / L.goal);
    if (L.tg.t === 'bush') y -= pr * 14;
    X.save();
    rr(tx - w / 2, y - 14, w, 30, 12); X.fillStyle = 'rgba(0,0,0,0.6)'; X.fill();
    X.fillStyle = '#f1e66d'; rr(tx - w / 2 + 4, y + 9, (w - 8) * pr, 4, 2); X.fill();
    txt(Math.min(S.hits, L.goal) + ' / ' + L.goal, tx, y - 1, 15, '#fff', 'center', false);
    X.beginPath(); X.moveTo(tx - 6, y + 16); X.lineTo(tx + 6, y + 16); X.lineTo(tx, y + 23); X.fillStyle = 'rgba(0,0,0,0.6)'; X.fill();
    X.restore();
  }

  // ---------------- character ----------------
  function drawChar(L, pose, fx, fy, mood) {
    var P = Core.POSES[pose], sh = (S.stream && S.scr === 'play') ? Math.sin(S.anim * 60) * 0.7 : 0;
    var q = function (p) { return [fx + p[0], fy + p[1] + (p === P.hip || p === P.neck || p === P.sh ? sh : 0)]; };
    var hip = q(P.hip), neck = q(P.neck), shd = q(P.sh);
    var lines = [];
    P.legs.forEach(function (lg) { lines.push([hip, q(lg[0]), q(lg[1])]); });
    lines.push([hip, neck]);
    P.arms.forEach(function (am) { lines.push([shd, q(am[0]), q(am[1])]); });
    X.save(); X.lineCap = 'round'; X.lineJoin = 'round';
    [['#111', 12], ['#f2f2f2', 6.5]].forEach(function (st) {
      X.strokeStyle = st[0]; X.lineWidth = st[1];
      lines.forEach(function (ln) { X.beginPath(); X.moveTo(ln[0][0], ln[0][1]); for (var i = 1; i < ln.length; i++) X.lineTo(ln[i][0], ln[i][1]); X.stroke(); });
    });
    // shorts so the stick figure isn't naked
    X.fillStyle = '#2d5fb8'; X.strokeStyle = '#111'; X.lineWidth = 2.5;
    X.beginPath(); X.arc(hip[0], hip[1] + 2, 9, 0, 7); X.fill(); X.stroke();
    // head
    var hw = 80, hh = hw * HEAD_R, hx = fx + P.head[0], hy = fy + P.head[1], rot = P.head[2];
    if (mood === 'win') { hy -= Math.abs(Math.sin(S.anim * 9)) * 10; rot += Math.sin(S.anim * 9) * 0.08; }
    if (mood === 'sad') { rot += 0.25; }
    if (S.stream && S.scr === 'play') rot += Math.sin(S.anim * 3) * 0.04 - 0.05;
    X.translate(hx, hy); X.rotate(rot);
    if (HEAD.complete && HEAD.naturalWidth) X.drawImage(HEAD, -hw / 2, -hh / 2, hw, hh);
    else circ(0, 0, 36, '#c58a62', '#111', 4);
    X.restore();
  }

  function drawArrow(L) {
    var m = Core.aimAt(L, S.t), a = m.a * Math.PI / 180, len = 34 + m.p * 0.13;
    X.save(); X.translate(L.ox, L.oy); X.rotate(-a);
    X.beginPath(); X.moveTo(6, -6); X.lineTo(len - 22, -6); X.lineTo(len - 22, -15); X.lineTo(len, 0); X.lineTo(len - 22, 15); X.lineTo(len - 22, 6); X.lineTo(6, 6); X.closePath();
    X.fillStyle = 'rgba(176,182,192,0.82)'; X.fill(); X.lineWidth = 2.5; X.strokeStyle = 'rgba(30,30,40,0.85)'; X.stroke();
    X.restore();
  }

  function drawDrops(list) {
    X.fillStyle = '#efe56a'; X.strokeStyle = 'rgba(110,100,20,0.55)'; X.lineWidth = 1;
    X.beginPath();
    list.forEach(function (d) { X.moveTo(d.x + 3.8, d.y); X.arc(d.x, d.y, 3.8, 0, 7); });
    X.fill(); X.stroke();
  }

  function drawScene(L, th, D, mood) {
    var b = bounds();
    X.save(); X.translate(OX, OY);
    drawBG(th, D, L, b);
    drawObstacles(L);
    drawGround(th, D, L, b);
    for (var k in S.puddles) { var p = S.puddles[k]; X.fillStyle = 'rgba(236,222,90,0.55)'; X.beginPath(); X.ellipse(p.x, p.y + 1, p.r, p.r * 0.22, 0, 0, 7); X.fill(); }
    var tx = Core.targetX(L, S.t), pr = Math.min(1, S.hits / L.goal);
    drawTarget(L, tx, L.tgY, pr);
    drawChar(L, L.ch.p, L.ch.x, L.chY, mood);
    if (S.scr === 'play' || S.scr === 'ready' || S.scr === 'pause') drawArrow(L);
    drawDrops(S.drops);
    S.parts.forEach(function (p) { X.globalAlpha = Math.min(1, p.life * 3); circ(p.x, p.y, p.r, p.col); });
    X.globalAlpha = 1;
    if (S.scr !== 'win' && S.scr !== 'end') drawGoal(L, tx, L.tgY);
    X.restore();
  }

  // ---------------- HUD ----------------
  function drawHUD(L) {
    var lines = [
      'Concentration: ' + Math.max(0.5, 10 - L.angAmp * 0.3).toFixed(1),
      'Disposition: ' + Math.max(1, Math.round(L.bladder / 40)),
      'Pressure: ' + Math.round(L.powAmp * 40)
    ];
    lines.forEach(function (s, i) { txt(s, 14, 28 + i * 22, 15, '#fff', 'left', '#111', '700'); });
    var extra = 0;
    if (L.W) { txt('Wind ' + (L.W > 0 ? '→' : '←') + ' ' + Math.round(Math.abs(L.W) / 50), 14, 96, 15, '#9fe8ff', 'left', '#111', '700'); extra = 22; }
    if (L.G < 900) { txt('Low gravity', 14, 96 + extra, 15, '#d6c2ff', 'left', '#111', '700'); }
    // GO / STOP
    var bx = VW - 62, by = 64, r = 44, on = S.stream;
    X.save(); X.translate(bx, by); X.rotate(-0.08 + Math.sin(S.anim * 4) * 0.02);
    circ(0, 4, r, 'rgba(0,0,0,0.45)');
    circ(0, 0, r, on ? '#e53935' : '#4cd137', '#111', 4);
    circ(0, 0, r - 8, null, on ? '#ff8a80' : '#a6f58c', 3);
    txt(on ? 'STOP!' : 'GO!', 0, 2, on ? 20 : 26, '#fff', 'center');
    X.restore();
    ui.push({ x: bx - r, y: by - r, w: r * 2, h: r * 2, f: function () { ensureAudio(); if (S.scr === 'play') setStream(!S.stream); } });
    // pause
    var px = VW - 150, py = 42;
    rr(px, py, 44, 44, 10); X.fillStyle = 'rgba(0,0,0,0.5)'; X.fill(); X.lineWidth = 3; X.strokeStyle = '#fff'; X.stroke();
    X.fillStyle = '#fff'; X.fillRect(px + 14, py + 12, 6, 20); X.fillRect(px + 25, py + 12, 6, 20);
    ui.push({ x: px - 6, y: py - 6, w: 56, h: 56, f: function () { if (S.scr === 'play') { setStream(false); S.scr = 'pause'; sfx.click(); } } });
    // bottom
    var yb = VH - 92;
    rr(8, yb - 12, 250, 92, 12); X.fillStyle = 'rgba(0,0,0,0.45)'; X.fill();
    txt('Lives:', 18, yb + 6, 16, '#fff', 'left', false, '700');
    for (var i = 0; i < 3; i++) heart(84 + i * 26, yb + 6, i < S.lives);
    bar(18, yb + 26, 'Patience', S.patience / L.patience, '#8ad7ff');
    bar(18, yb + 52, 'Bladder', 1 - S.used / L.bladder, '#f1e66d');
    txt('Level ' + (L.idx + 1) + '/' + NLEV, VW - 14, VH - 50, 18, '#fff', 'right', '#111');
    txt('Developer: Atanu', VW - 14, VH - 24, 12, 'rgba(255,255,255,0.85)', 'right', '#111', '700');
  }
  function heart(x, y, full) {
    X.save(); X.translate(x, y); X.beginPath();
    X.moveTo(0, 7); X.bezierCurveTo(-14, -2, -8, -12, 0, -5); X.bezierCurveTo(8, -12, 14, -2, 0, 7);
    X.fillStyle = full ? '#ff4d6d' : 'rgba(255,255,255,0.2)'; X.fill(); X.lineWidth = 2; X.strokeStyle = '#111'; X.stroke(); X.restore();
  }
  function bar(x, y, label, v, col) {
    v = Math.max(0, Math.min(1, v));
    rr(x, y - 9, 230, 20, 5); X.fillStyle = '#1b1b1b'; X.fill();
    if (v > 0) { rr(x + 2, y - 7, 226 * v, 16, 4); X.fillStyle = col; X.globalAlpha = 0.85; X.fill(); X.globalAlpha = 1; }
    txt(label, x + 8, y + 1, 12, '#fff', 'left', '#111', '700');
  }

  // ---------------- overlays ----------------
  function dim(a) { X.fillStyle = 'rgba(0,0,0,' + a + ')'; X.fillRect(0, 0, VW, VH); }
  function headBig(x, y, w, bounce) {
    if (!(HEAD.complete && HEAD.naturalWidth)) return;
    var h = w * HEAD_R, by = bounce ? Math.abs(Math.sin(S.anim * 4)) * 14 : 0;
    X.save(); X.translate(x, y - by); X.rotate(Math.sin(S.anim * 2.5) * 0.06);
    X.drawImage(HEAD, -w / 2, -h / 2, w, h); X.restore();
  }
  function panel(y, h) {
    rr(30, y, VW - 60, h, 22); X.fillStyle = 'rgba(20,24,44,0.92)'; X.fill(); X.lineWidth = 4; X.strokeStyle = '#f1e66d'; X.stroke();
  }

  function drawReady(L) {
    dim(0.5);
    var cy = VH * 0.36;
    panel(cy - 120, 300);
    txt('LEVEL ' + (L.idx + 1), VW / 2, cy - 78, 40, '#f1e66d', 'center');
    var lines = wrap(L.tip, VW - 120, 20);
    lines.forEach(function (s, i) { txt(s, VW / 2, cy - 30 + i * 26, 20, '#fff', 'center', false, '700'); });
    var yy = cy - 30 + lines.length * 26 + 12;
    txt('Goal: ' + L.goal + ' drops in the ' + L.tgDef.label, VW / 2, yy, 19, '#9fe8ff', 'center', false, '700');
    txt('GO! = start  •  STOP! = stop', VW / 2, yy + 30, 16, 'rgba(255,255,255,0.75)', 'center', false, '700');
    var p = 0.6 + 0.4 * Math.sin(S.anim * 5);
    X.globalAlpha = p; txt('Tap to start', VW / 2, cy + 150, 26, '#fff', 'center'); X.globalAlpha = 1;
  }
  function drawWin() {
    dim(0.78);
    headBig(VW / 2, VH * 0.27, 190, true);
    txt('YOU DID IT', VW / 2, VH * 0.45, 44, '#f1e66d', 'center');
    for (var i = 0; i < 3; i++) star(VW / 2 - 70 + i * 70, VH * 0.53, 26, i < S.stars ? '#ffd23f' : 'rgba(255,255,255,0.3)');
    var last = S.L.idx >= NLEV - 1;
    X.globalAlpha = 0.6 + 0.4 * Math.sin(S.anim * 5);
    txt(last ? 'Tap to finish' : 'Tap for next level', VW / 2, VH * 0.66, 24, '#fff', 'center');
    X.globalAlpha = 1;
    txt('Developer: Atanu', VW / 2, VH - 40, 14, 'rgba(255,255,255,0.8)', 'center', false, '700');
  }
  function drawFail(over) {
    dim(0.72);
    headBig(VW / 2, VH * 0.27, 160, false);
    txt(over ? 'GAME OVER' : 'OOPS!', VW / 2, VH * 0.43, 46, over ? '#ff5a5a' : '#ffb347', 'center');
    txt(S.msg, VW / 2, VH * 0.49, 24, '#fff', 'center', false, '700');
    for (var i = 0; i < 3; i++) heart(VW / 2 - 30 + i * 30, VH * 0.55, i < S.lives);
    X.globalAlpha = 0.6 + 0.4 * Math.sin(S.anim * 5);
    txt(over ? 'Tap to restart level' : 'Tap to try again', VW / 2, VH * 0.64, 24, '#fff', 'center');
    X.globalAlpha = 1;
  }
  function drawPause() {
    dim(0.65);
    txt('PAUSED', VW / 2, VH * 0.28, 46, '#fff', 'center');
    var w = 260, x = (VW - w) / 2, y = VH * 0.36;
    button('RESUME', x, y, w, 62, '#4cd137', function () { S.scr = 'play'; sfx.click(); });
    button('RESTART', x, y + 80, w, 62, '#ff9f1a', function () { startLevel(S.L.idx, false); sfx.click(); });
    button('LEVELS', x, y + 160, w, 62, '#3b82f6', function () { S.scr = 'levels'; sfx.click(); });
    button(soundOn ? 'SOUND: ON' : 'SOUND: OFF', x, y + 240, w, 62, '#8e44ad', function () { setSound(!soundOn); ensureAudio(); sfx.click(); }, 22);
  }
  function drawEnd() {
    dim(0.8);
    headBig(VW / 2, VH * 0.27, 200, true);
    txt('LEGEND!', VW / 2, VH * 0.44, 50, '#f1e66d', 'center');
    txt('All ' + NLEV + ' levels complete', VW / 2, VH * 0.5, 24, '#fff', 'center', false, '700');
    txt('Pee Simulation', VW / 2, VH * 0.56, 26, '#9fe8ff', 'center');
    txt('Developer: Atanu', VW / 2, VH * 0.61, 20, '#fff', 'center', false, '700');
    X.globalAlpha = 0.6 + 0.4 * Math.sin(S.anim * 5);
    txt('Tap for menu', VW / 2, VH * 0.7, 22, '#fff', 'center'); X.globalAlpha = 1;
  }

  function drawTitle() {
    var D = S.demo, L = D.L, b = bounds();
    X.save(); X.translate(OX, OY);
    drawBG('night', D.deco, L, b); drawGround('night', D.deco, L, b);
    drawTarget(L, L.tg.x, L.tgY, 0.3);
    drawChar(L, L.ch.p, L.ch.x, L.chY, null);
    drawDrops(D.drops);
    X.restore();
    if (S.scr !== 'title') return;
    var ty = VH * 0.12;
    X.save(); X.translate(VW / 2, ty); X.rotate(-0.04);
    txt('PEE', 0, 0, 72, '#f1e66d', 'center', '#111');
    txt('SIMULATION', 0, 64, 46, '#fff', 'center', '#111');
    X.restore();
    headBig(VW / 2, VH * 0.36, 150, true);
    var w = 270, x = (VW - w) / 2, y = VH * 0.5;
    var nxt = Math.min(save.u, NLEV);
    button('PLAY', x, y, w, 70, '#4cd137', function () { startLevel(nxt - 1, false); sfx.click(); }, 34);
    txt('Level ' + nxt, VW / 2, y + 88, 16, '#fff', 'center', '#111', '700');
    button('LEVELS', x, y + 110, w, 62, '#3b82f6', function () { S.scr = 'levels'; sfx.click(); });
    button(soundOn ? 'SOUND: ON' : 'SOUND: OFF', x, y + 190, w, 62, '#8e44ad', function () { setSound(!soundOn); ensureAudio(); sfx.click(); }, 22);
    rr(VW / 2 - 130, VH - 62, 260, 40, 20); X.fillStyle = 'rgba(0,0,0,0.55)'; X.fill();
    txt('Developer: Atanu', VW / 2, VH - 42, 20, '#f1e66d', 'center', false);
  }

  function drawLevels() {
    dim(0.55);
    txt('SELECT LEVEL', VW / 2, 70, 36, '#f1e66d', 'center');
    button('‹ BACK', 14, 18, 110, 46, '#e74c3c', function () { S.scr = (S.L && S.prevScr === 'pause') ? 'pause' : 'title'; sfx.click(); }, 18);
    var cols = 5, cw = 84, gap = 12, gw = cols * cw + (cols - 1) * gap, x0 = (VW - gw) / 2, y0 = 120;
    var rows = Math.ceil(NLEV / cols), avail = VH - y0 - 70, ch = Math.min(96, (avail - (rows - 1) * gap) / rows);
    for (var i = 0; i < NLEV; i++) {
      (function (i) {
        var cx = x0 + (i % cols) * (cw + gap), cy = y0 + Math.floor(i / cols) * (ch + gap), open = i < save.u;
        rr(cx, cy + 4, cw, ch, 14); X.fillStyle = 'rgba(0,0,0,0.4)'; X.fill();
        rr(cx, cy, cw, ch, 14); X.fillStyle = open ? '#ffd84a' : '#555b66'; X.fill(); X.lineWidth = 3; X.strokeStyle = '#111'; X.stroke();
        if (open) {
          txt(String(i + 1), cx + cw / 2, cy + ch * 0.42, 30, '#fff', 'center');
          var st = save.st[i] || 0;
          for (var s = 0; s < 3; s++) star(cx + cw / 2 - 22 + s * 22, cy + ch * 0.78, 8, s < st ? '#ff9f1a' : 'rgba(255,255,255,0.55)');
          ui.push({ x: cx, y: cy, w: cw, h: ch, f: function () { startLevel(i, false); sfx.click(); } });
        } else {
          var lx = cx + cw / 2, ly = cy + ch / 2;
          X.lineWidth = 4; X.strokeStyle = '#ccc'; X.beginPath(); X.arc(lx, ly - 6, 9, Math.PI, 0); X.stroke();
          rr(lx - 13, ly - 6, 26, 20, 4); X.fillStyle = '#ccc'; X.fill();
        }
      })(i);
    }
    txt('Developer: Atanu', VW / 2, VH - 30, 16, 'rgba(255,255,255,0.85)', 'center', '#111', '700');
  }

  // ---------------- Atanu splash + watermark ----------------
  function watermark() {
    X.save();
    X.translate(VW / 2, VH * 0.42); X.rotate(-0.38);
    X.globalAlpha = 0.09;
    X.font = font(130); X.textAlign = 'center'; X.textBaseline = 'middle';
    X.lineWidth = 6; X.strokeStyle = '#000'; X.strokeText('Atanu', 0, 0);
    X.fillStyle = '#fff'; X.fillText('Atanu', 0, 0);
    X.restore();
    X.save(); X.globalAlpha = 0.55;
    txt('\u00A9 Atanu', VW - 12, VH * 0.5, 13, '#fff', 'right', '#000', '700');
    X.restore();
  }
  function ease(t) { t = Math.max(0, Math.min(1, t)); return 1 - Math.pow(1 - t, 3); }
  function drawSplash() {
    var t = S.splashT;
    var g = X.createRadialGradient(VW / 2, VH * 0.4, 30, VW / 2, VH * 0.4, VH * 0.8);
    g.addColorStop(0, '#2b3a78'); g.addColorStop(1, '#05060f');
    X.fillStyle = g; X.fillRect(0, 0, VW, VH);
    for (var i = 0; i < 40; i++) { var sx = (i * 137.5) % VW, sy = (i * 91.3) % VH; X.globalAlpha = 0.3 + 0.3 * Math.sin(t * 3 + i); circ(sx, sy, 1.5, '#fff'); }
    X.globalAlpha = 1;
    var a1 = ease(t / 0.7);
    if (HEAD.complete && HEAD.naturalWidth) {
      var w = 200 * (0.6 + 0.4 * a1), h = w * HEAD_R;
      X.save(); X.globalAlpha = a1; X.translate(VW / 2, VH * 0.33); X.rotate(Math.sin(t * 2) * 0.04);
      X.drawImage(HEAD, -w / 2, -h / 2, w, h); X.restore();
    }
    var a2 = ease((t - 0.6) / 0.6);
    X.save(); X.globalAlpha = a2; X.translate(VW / 2, VH * 0.53); var sc = 1.6 - 0.6 * a2; X.scale(sc, sc);
    txt('ATANU', 0, 0, 64, '#f1e66d', 'center', '#111');
    X.restore();
    var a3 = ease((t - 1.3) / 0.5);
    X.globalAlpha = a3; txt('presents', VW / 2, VH * 0.6, 26, '#fff', 'center', false, '700');
    var a4 = ease((t - 2.0) / 0.6);
    X.globalAlpha = a4; txt('PEE SIMULATION', VW / 2, VH * 0.69 + (1 - a4) * 20, 36, '#9fe8ff', 'center', '#111');
    X.globalAlpha = a4 * 0.8; txt('Developer: Atanu', VW / 2, VH - 50, 18, '#fff', 'center', false, '700');
    var out = ease((t - 3.7) / 0.5);
    X.globalAlpha = 1;
    if (out > 0) { X.fillStyle = 'rgba(0,0,0,' + out + ')'; X.fillRect(0, 0, VW, VH); }
  }

  // ---------------- main draw ----------------
  function draw() {
    ui = [];
    X.setTransform(DPR * K, 0, 0, DPR * K, 0, 0);
    X.clearRect(0, 0, VW, VH);
    if (S.scr === 'splash') { drawSplash(); return; }
    if (S.scr === 'title' || S.scr === 'levels') { drawTitle(); watermark(); if (S.scr === 'levels') drawLevels(); return; }
    var L = S.L, mood = (S.scr === 'win' || S.scr === 'winwait' || S.scr === 'end') ? 'win' : (S.scr === 'fail' || S.scr === 'over') ? 'sad' : null;
    drawScene(L, L.th, S.deco, mood);
    watermark();
    if (S.flash > 0) { X.fillStyle = 'rgba(255,255,255,' + S.flash * 0.5 + ')'; X.fillRect(0, 0, VW, VH); }
    if (S.scr === 'play' || S.scr === 'winwait') drawHUD(L);
    if (S.scr === 'ready') { drawHUD(L); ui = []; drawReady(L); }
    if (S.scr === 'win') drawWin();
    if (S.scr === 'fail') drawFail(false);
    if (S.scr === 'over') drawFail(true);
    if (S.scr === 'pause') { drawPause(); }
    if (S.scr === 'end') drawEnd();
  }

  // ---------------- input ----------------
  function tapAnywhere() {
    switch (S.scr) {
      case 'splash': if (S.splashT > 0.8) S.scr = 'title'; break;
      case 'ready': S.scr = 'play'; break;
      case 'play': setStream(!S.stream); break;
      case 'win':
        if (S.L.idx >= NLEV - 1) { S.scr = 'end'; sfx.win(); }
        else startLevel(S.L.idx + 1, false);
        sfx.click(); break;
      case 'fail': resetRun(); S.scr = 'ready'; sfx.click(); break;
      case 'over': startLevel(S.L.idx, false); sfx.click(); break;
      case 'end': S.scr = 'title'; S.L = null; sfx.click(); break;
    }
  }
  C.addEventListener('pointerdown', function (e) {
    e.preventDefault(); ensureAudio();
    var x = e.clientX / K, y = e.clientY / K;
    if (S.scr === 'levels') S.prevScr = S.prevScr || null;
    for (var i = ui.length - 1; i >= 0; i--) {
      var u = ui[i];
      if (x >= u.x && x <= u.x + u.w && y >= u.y && y <= u.y + u.h) {
        var before = S.scr; u.f();
        if (S.scr === 'levels' && before !== 'levels') S.prevScr = before;
        return;
      }
    }
    tapAnywhere();
  }, { passive: false });
  window.addEventListener('keydown', function (e) {
    if (e.code === 'Space' || e.code === 'Enter') { ensureAudio(); tapAnywhere(); }
    if (e.code === 'Escape') window.onAndroidBack();
  });

  window.onAndroidBack = function () {
    switch (S.scr) {
      case 'play': setStream(false); S.scr = 'pause'; return true;
      case 'pause': S.scr = 'play'; return true;
      case 'ready': case 'fail': case 'over': case 'win': case 'end': S.scr = 'levels'; S.prevScr = null; S.L = null; return true;
      case 'levels': S.scr = 'title'; S.L = null; return true;
      default: return false;
    }
  };
  // Android back button: the app does WebView.goBack() while history exists, so every
  // non-title screen keeps one '#g' history entry; going back fires hashchange.
  function syncHistory() {
    var want = S.scr !== 'title' && S.scr !== 'splash';
    if (want && location.hash !== '#g') { try { location.hash = 'g'; } catch (e) { } }
    else if (!want && location.hash === '#g') { try { history.back(); } catch (e) { } }
  }
  window.addEventListener('hashchange', function () {
    if (location.hash !== '#g' && S.scr !== 'title') window.onAndroidBack();
  });
  window.onAndroidPause = function () { if (S.scr === 'play') { setStream(false); S.scr = 'pause'; } streamSnd(false); if (AC && AC.suspend) AC.suspend(); };
  document.addEventListener('visibilitychange', function () { if (document.hidden) window.onAndroidPause(); });

  // debug hooks for testing
  window.__ps = { S: S, startLevel: startLevel, setStream: setStream };

  var last = 0;
  function frame(ts) {
    var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0; last = ts;
    update(dt); draw(); syncHistory();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
