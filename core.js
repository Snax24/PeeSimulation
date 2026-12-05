// Pee Simulation - core: levels, physics, solver (shared by game + tests)
// Developer: Atanu
(function (root) {
  'use strict';
  var DT = 1 / 120;          // physics step
  var EMIT = 40;             // drops per second
  var BASE_G = 900;

  // ---------- poses (relative to feet anchor, facing right) ----------
  var POSES = {
    stand: {
      hip: [0, -62], neck: [2, -128], head: [8, -164, 0], sh: [2, -118],
      legs: [[[-6, -31], [-13, 0]], [[8, -31], [13, 0]]],
      arms: [[[-20, -95], [-6, -70]], [[26, -96], [12, -72]]],
      pel: [10, -60]
    },
    lean: {
      hip: [0, -60], neck: [-56, -92], head: [-86, -110, -0.85], sh: [-48, -88],
      legs: [[[-4, -30], [-12, 0]], [[10, -30], [15, 0]]],
      arms: [[[-38, -64], [-10, -58]], [[-28, -66], [-4, -60]]],
      pel: [10, -60]
    },
    bridge: {
      hip: [0, -52], neck: [-70, -44], head: [-104, -46, -1.45], sh: [-62, -44],
      legs: [[[10, -28], [16, 0]], [[20, -28], [28, 0]]],
      arms: [[[-68, -22], [-62, 0]], [[-54, -22], [-48, 0]]],
      pel: [8, -55]
    },
    squat: {
      hip: [0, -40], neck: [-6, -104], head: [0, -140, 0], sh: [-5, -94],
      legs: [[[18, -36], [-8, 0]], [[24, -34], [10, 0]]],
      arms: [[[16, -72], [18, -40]], [[26, -74], [24, -38]]],
      pel: [10, -40]
    }
  };

  // ---------- targets: hit zones + solid parts relative to anchor (bottom centre) ----------
  var TARGETS = {
    toilet: { zones: [{ k: 'line', x1: -32, x2: 12, y: -48 }], solids: [[-38, -46, 58, 46], [14, -96, 28, 52]], w: 80, label: 'toilet' },
    bush: { zones: [{ k: 'circ', x: 0, y: -36, r: 42 }], solids: [], w: 90, label: 'bush' },
    bucket: { zones: [{ k: 'line', x1: -25, x2: 25, y: -58 }], solids: [[-28, -56, 56, 56]], w: 60, label: 'bucket' },
    plant: { zones: [{ k: 'circ', x: 0, y: -60, r: 28 }], solids: [[-22, -40, 44, 40]], w: 60, label: 'plant' },
    fire: { zones: [{ k: 'circ', x: 0, y: -30, r: 34 }], solids: [], w: 80, label: 'campfire' },
    cactus: { zones: [{ k: 'rect', x: -17, y: -104, w: 34, h: 96 }], solids: [], w: 60, label: 'cactus' },
    snowman: { zones: [{ k: 'circ', x: 0, y: -38, r: 36 }, { k: 'circ', x: 0, y: -92, r: 25 }], solids: [], w: 80, label: 'snowman' },
    cup: { zones: [{ k: 'line', x1: -14, x2: 14, y: -38 }], solids: [[-16, -36, 32, 36]], w: 34, label: 'cup' },
    bin: { zones: [{ k: 'line', x1: -26, x2: 26, y: -72 }], solids: [[-28, -70, 56, 70]], w: 60, label: 'trash bin' }
  };

  // ---------- levels ----------
  // g: ground segments [x0,x1,topY]; ch: character; tg: target; ob: obstacles [x,y,w,h,kind]
  var LEVELS = [
    { th: 'bath', g: [[-200, 740, 770]], ch: { x: 90, p: 'stand' }, tg: { t: 'toilet', x: 390 }, hint: 35, tip: 'Tap GO! to start, tap STOP! to stop. Fill the toilet!' },
    { th: 'bath', g: [[-200, 740, 770]], ch: { x: 150, p: 'lean' }, tg: { t: 'toilet', x: 440 }, hint: 55, tip: 'Leaning back! Watch the arrow and time your GO!' },
    { th: 'park', g: [[-200, 740, 780]], ch: { x: 90, p: 'stand' }, tg: { t: 'bush', x: 420 }, hint: 40, tip: 'Water the bush. Nature thanks you.' },
    { th: 'night', g: [[-200, 180, 560], [180, 740, 800]], ch: { x: 90, p: 'stand' }, tg: { t: 'bush', x: 430 }, hint: 10, tip: 'Standing on a cliff. Aim down below!' },
    { th: 'night', g: [[-200, 300, 800], [300, 740, 540]], ch: { x: 155, p: 'bridge' }, tg: { t: 'bush', x: 440 }, hint: 70, tip: 'Lying down? Shoot it up the cliff!' },
    { th: 'park', g: [[-200, 740, 780]], ch: { x: 90, p: 'squat' }, tg: { t: 'bucket', x: 360 }, hint: 40, tip: 'Squat and aim for the bucket.' },
    { th: 'beach', g: [[-200, 740, 790]], ch: { x: 80, p: 'stand' }, tg: { t: 'bucket', x: 480 }, hint: 45, tip: 'Long distance beach shot!' },
    { th: 'office', g: [[-200, 740, 780]], ob: [[280, 640, 150, 140, 'desk']], ch: { x: 90, p: 'stand' }, tg: { t: 'plant', x: 355, y: 640 }, hint: 40, tip: 'Office plant needs water. Don\'t get caught!' },
    { th: 'forest', g: [[-200, 740, 790]], ch: { x: 90, p: 'stand' }, tg: { t: 'fire', x: 400 }, hint: 35, tip: 'Put out the campfire!' },
    { th: 'bath', g: [[-200, 740, 770]], ob: [[250, 600, 18, 170, 'wall']], ch: { x: 90, p: 'stand' }, tg: { t: 'toilet', x: 440 }, hint: 55, tip: 'A wall in the way. Arc it over!' },
    { th: 'desert', g: [[-200, 740, 790]], ch: { x: 90, p: 'stand' }, tg: { t: 'cactus', x: 430 }, hint: 30, tip: 'Thirsty cactus in the desert.' },
    { th: 'snow', g: [[-200, 740, 790]], ch: { x: 90, p: 'stand' }, tg: { t: 'snowman', x: 420 }, hint: 35, tip: 'Never eat the yellow snow...' },
    { th: 'city', g: [[-200, 200, 520], [330, 740, 700]], ch: { x: 90, p: 'stand' }, tg: { t: 'bin', x: 450 }, hint: 20, tip: 'Rooftop to rooftop. Mind the gap!' },
    { th: 'night', g: [[-200, 170, 640], [360, 740, 600]], ch: { x: 150, p: 'lean' }, tg: { t: 'bush', x: 470 }, hint: 45, tip: 'Across the canyon!' },
    { th: 'park', g: [[-200, 740, 780]], ch: { x: 90, p: 'stand' }, tg: { t: 'bucket', x: 390 }, move: { a: 60, s: 0.8 }, hint: 40, tip: 'The bucket is MOVING!' },
    { th: 'beach', g: [[-200, 740, 790]], ob: [[360, 690, 90, 100, 'castle']], ch: { x: 155, p: 'bridge' }, tg: { t: 'bucket', x: 405, y: 690 }, hint: 65, tip: 'Bucket on the sandcastle.' },
    { th: 'moon', g: [[-200, 740, 790]], grav: 380, ch: { x: 90, p: 'stand' }, tg: { t: 'bucket', x: 470 }, hint: 45, tip: 'Low gravity on the Moon!' },
    { th: 'office', g: [[-200, 740, 780]], wind: -170, ch: { x: 90, p: 'squat' }, tg: { t: 'bin', x: 420 }, hint: 45, tip: 'The air conditioner blows it back!' },
    { th: 'forest', g: [[-200, 740, 790]], wind: 150, ch: { x: 90, p: 'stand' }, tg: { t: 'fire', x: 440 }, hint: 35, tip: 'Windy night. Save the forest!' },
    { th: 'bath', g: [[-200, 740, 770]], ch: { x: 90, p: 'stand' }, tg: { t: 'toilet', x: 410 }, move: { a: 70, s: 0.7 }, hint: 40, tip: 'Toilet on wheels?!' },
    { th: 'desert', g: [[-200, 740, 790]], ob: [[280, 700, 60, 90, 'rock']], ch: { x: 150, p: 'lean' }, tg: { t: 'cactus', x: 460 }, hint: 60, tip: 'Over the rock!' },
    { th: 'snow', g: [[-200, 300, 800], [300, 740, 600]], ch: { x: 155, p: 'bridge' }, tg: { t: 'snowman', x: 460 }, hint: 70, tip: 'Snowman on the hill.' },
    { th: 'city', g: [[-200, 200, 520], [300, 740, 720]], wind: 110, ch: { x: 90, p: 'stand' }, tg: { t: 'bin', x: 450 }, move: { a: 60, s: 0.9 }, hint: 25, tip: 'Wind AND a moving bin.' },
    { th: 'moon', g: [[-200, 740, 790]], grav: 380, ch: { x: 150, p: 'lean' }, tg: { t: 'cup', x: 430 }, hint: 50, tip: 'A tiny cup. In space.' },
    { th: 'night', g: [[-200, 170, 600], [400, 740, 640]], ob: [[255, 420, 70, 50, 'rock']], ch: { x: 90, p: 'stand' }, tg: { t: 'bush', x: 500 }, hint: 30, tip: 'Floating rock in the way!' },
    { th: 'beach', g: [[-200, 740, 790]], wind: -110, ch: { x: 90, p: 'squat' }, tg: { t: 'bucket', x: 420 }, move: { a: 60, s: 1.1 }, hint: 45, tip: 'Sea breeze and a sliding bucket.' },
    { th: 'forest', g: [[-200, 280, 800], [280, 740, 620]], ch: { x: 155, p: 'bridge' }, tg: { t: 'fire', x: 450 }, hint: 70, tip: 'Fire up on the hill!' },
    { th: 'office', g: [[-200, 740, 780]], ob: [[330, 650, 140, 130, 'desk']], ch: { x: 90, p: 'stand' }, tg: { t: 'cup', x: 400, y: 650 }, hint: 40, tip: 'The boss\'s coffee cup...' },
    { th: 'bath', g: [[-200, 740, 770]], ob: [[240, 620, 18, 150, 'wall']], ch: { x: 150, p: 'lean' }, tg: { t: 'toilet', x: 440 }, move: { a: 55, s: 1.1 }, hint: 55, tip: 'Wall + moving toilet. Pro level!' },
    { th: 'moon', g: [[-200, 740, 790]], grav: 380, ch: { x: 155, p: 'bridge' }, tg: { t: 'cup', x: 440 }, move: { a: 45, s: 0.9 }, hint: 60, tip: 'FINAL LEVEL: moving cup on the Moon!' }
  ];

  function groundAt(L, x) {
    var best = null;
    for (var i = 0; i < L.g.length; i++) { var s = L.g[i]; if (x >= s[0] && x <= s[1] && (best === null || s[2] < best)) best = s[2]; }
    return best === null ? 1200 : best;
  }

  function prepare(L, idx) {
    var P = POSES[L.ch.p];
    L.idx = idx;
    L.chY = groundAt(L, L.ch.x);
    L.ox = L.ch.x + P.pel[0];
    L.oy = L.chY + P.pel[1];
    L.G = L.grav || BASE_G;
    L.W = L.wind || 0;
    L.ob = L.ob || [];
    L.tgDef = TARGETS[L.tg.t];
    L.tgY = (L.tg.y !== undefined) ? L.tg.y : groundAt(L, L.tg.x);
    var d = idx / (LEVELS.length - 1);
    L.d = d;
    L.angAmp = 7 + 17 * d;                 // degrees of wobble
    L.angSpd = 1.5 + 1.5 * d;              // rad/s
    L.powAmp = 0.03 + 0.10 * d;            // fraction
    L.powSpd = 1.2 + 0.9 * d;
    L.bladder = Math.round(200 - 60 * d);  // drops
    L.patience = 30 - 8 * d;               // seconds
    return L;
  }

  function targetX(L, t) { return L.tg.x + (L.move ? L.move.a * Math.sin(L.move.s * t) : 0); }

  // one physics step for a drop. returns 0 alive, 1 hit target, 2 splash, 3 gone
  function step(L, d, t, tx) {
    var px = d.x, py = d.y;
    d.vy += L.G * DT; d.vx += L.W * DT;
    d.x += d.vx * DT; d.y += d.vy * DT;
    var ty = L.tgY, T = L.tgDef, i, z, s;
    for (i = 0; i < T.zones.length; i++) {
      z = T.zones[i];
      if (z.k === 'line') {
        var ly = ty + z.y;
        if (py < ly && d.y >= ly) {
          var f = (ly - py) / (d.y - py), ix = px + (d.x - px) * f;
          if (ix >= tx + z.x1 && ix <= tx + z.x2) { d.x = ix; d.y = ly; return 1; }
        }
      } else if (z.k === 'circ') {
        var dx = d.x - (tx + z.x), dy = d.y - (ty + z.y);
        if (dx * dx + dy * dy <= z.r * z.r) return 1;
      } else if (z.k === 'rect') {
        if (d.x >= tx + z.x && d.x <= tx + z.x + z.w && d.y >= ty + z.y && d.y <= ty + z.y + z.h) return 1;
      }
    }
    for (i = 0; i < T.solids.length; i++) {
      s = T.solids[i];
      if (d.x >= tx + s[0] && d.x <= tx + s[0] + s[2] && d.y >= ty + s[1] && d.y <= ty + s[1] + s[3]) return 2;
    }
    for (i = 0; i < L.ob.length; i++) {
      s = L.ob[i];
      if (d.x >= s[0] && d.x <= s[0] + s[2] && d.y >= s[1] && d.y <= s[1] + s[3]) return 2;
    }
    for (i = 0; i < L.g.length; i++) {
      s = L.g[i];
      if (d.x >= s[0] && d.x <= s[1] && d.y >= s[2]) { d.y = s[2]; return 2; }
    }
    if (d.y > 1300 || d.x < -300 || d.x > 900) return 3;
    return 0;
  }

  // simulate one shot fired at time t0 with angle a (deg) and power p. staticT: target fixed at base
  function shot(L, a, p, t0, staticT) {
    var r = a * Math.PI / 180;
    var d = { x: L.ox, y: L.oy, vx: p * Math.cos(r), vy: -p * Math.sin(r) };
    var t = t0;
    for (var n = 0; n < 1200; n++) {
      t += DT;
      var res = step(L, d, t, staticT ? L.tg.x : targetX(L, t));
      if (res) return res;
    }
    return 3;
  }

  // find the robust centre aim (a0,p0) for a level
  function solve(L) {
    var A0 = -20, AS = 1.5, NA = 74, P0 = 150, PS = 14, NP = 90;
    var grid = new Uint8Array(NA * NP), a, p;
    for (a = 0; a < NA; a++) for (p = 0; p < NP; p++)
      grid[a * NP + p] = shot(L, A0 + a * AS, P0 + p * PS, 0, true) === 1 ? 1 : 0;
    var best = -1e9, ba = 0, bp = 0;
    for (a = 0; a < NA; a++) for (p = 0; p < NP; p++) {
      if (!grid[a * NP + p]) continue;
      var sc = 0;
      for (var da = -3; da <= 3; da++) for (var dp = -3; dp <= 3; dp++) {
        var aa = a + da, pp = p + dp;
        if (aa >= 0 && aa < NA && pp >= 0 && pp < NP && grid[aa * NP + pp]) sc++;
      }
      var ang = A0 + a * AS;
      sc -= Math.abs(ang - (L.hint || 40)) * 0.08;
      if (sc > best) { best = sc; ba = ang; bp = P0 + p * PS; }
    }
    L.a0 = ba; L.p0 = bp; L.solvable = best > -1e9;
    return L;
  }

  // measure the hit window around (a0,p0), recentre, and size the wobble from it
  function tune(L) {
    var aL = L.a0, aR = L.a0, pL = L.p0, pR = L.p0, k;
    for (k = 0; k < 160 && shot(L, aL - 0.25, L.p0, 0, true) === 1; k++) aL -= 0.25;
    for (k = 0; k < 160 && shot(L, aR + 0.25, L.p0, 0, true) === 1; k++) aR += 0.25;
    L.a0 = (aL + aR) / 2;
    for (k = 0; k < 200 && shot(L, L.a0, pL - 2, 0, true) === 1; k++) pL -= 2;
    for (k = 0; k < 200 && shot(L, L.a0, pR + 2, 0, true) === 1; k++) pR += 2;
    L.p0 = (pL + pR) / 2;
    var halfA = Math.max(0.5, (aR - aL) / 2), halfP = Math.max(0.01, (pR - pL) / 2 / L.p0);
    var d = L.d;
    L.angAmp = Math.min(30, Math.max(8, halfA * (1.6 + 2.6 * d)));
    L.powAmp = Math.min(0.16, halfP * (0.4 + 1.3 * d));
    L.halfA = halfA; L.halfP = halfP;
    return L;
  }

  function aimAt(L, t) {
    return {
      a: L.a0 + L.angAmp * Math.sin(L.angSpd * t - 1.4),
      p: L.p0 * (1 + L.powAmp * Math.sin(L.powSpd * t + 0.7))
    };
  }

  // estimate how many drops a decent player can land, then set the goal from it
  function balance(L) {
    var dtE = 1 / EMIT, T = L.patience - 3, n = Math.round(T / dtE), slop = Math.round(0.15 / dtE);
    var win = new Uint8Array(n), on = new Uint8Array(n), i, j;
    for (i = 0; i < n; i++) { var m = aimAt(L, i * dtE); win[i] = shot(L, m.a, m.p, i * dtE, false) === 1 ? 1 : 0; }
    for (i = 0; i < n; i++) if (win[i]) for (j = Math.max(0, i - slop); j <= Math.min(n - 1, i + slop); j++) on[j] = 1;
    var used = 0, hits = 0, w = 0;
    for (i = 0; i < n; i++) { w += win[i]; if (on[i] && used < L.bladder) { used++; hits += win[i]; } }
    L.humanHits = hits; L.winFrac = w / n;
    L.goal = Math.max(6, Math.round(hits * (0.45 + 0.3 * L.d)));
    return L;
  }

  function build(idx) {
    var src = LEVELS[idx], L = JSON.parse(JSON.stringify(src));
    prepare(L, idx); solve(L); tune(L); balance(L);
    return L;
  }

  var api = { DT: DT, EMIT: EMIT, POSES: POSES, TARGETS: TARGETS, LEVELS: LEVELS, build: build, step: step, targetX: targetX, aimAt: aimAt, groundAt: groundAt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Core = api;
})(this);
