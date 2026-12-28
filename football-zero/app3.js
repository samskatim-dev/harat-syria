  /* ---------------- timeline helpers (adaptive) ---------------- */
  function wtime(li, sub) {
    var ws = WORDS_BY_LINE[li] || [], tg = strip(sub), ln = LINES[li];
    for (var i = 0; i < ws.length; i++) if (strip(ws[i].w).indexOf(tg) >= 0) return ws[i].t;
    return ln ? ln.t0 + (ln.t1 - ln.t0) * 0.45 : 0;
  }
  var OUTRO_T = LINES[15].t0 - 0.15;
  CLUBS.forEach(function (c) {
    c.t0 = LINES[c.lineStart].t0 - 0.16;
    c.t1 = LINES[c.lineEnd].t1 + 0.10;
    var line = c.countLine != null ? LINES[c.countLine] : null, ct = null;
    if (line) {
      var ws = WORDS_BY_LINE[c.countLine] || [], target = strip(c.countWord || '');
      for (var i = 0; i < ws.length; i++) if (strip(ws[i].w).indexOf(target) >= 0) { ct = ws[i].t; break; }
      if (ct == null) ct = line.t0 + (line.t1 - line.t0) * 0.45;
    } else ct = c.t0 + 0.5;
    c._ct = Math.max(ct, c.t0 + 0.45); c._cd = 0.95;
  });
  for (var ci2 = 0; ci2 < CLUBS.length - 1; ci2++) { if (CLUBS[ci2].t1 > CLUBS[ci2 + 1].t0 - 0.04) CLUBS[ci2].t1 = CLUBS[ci2 + 1].t0 - 0.04; }
  var HOOK_T = LINES[3].t0 - 0.12;
  var PHASES = [
    { name: 'hook', t0: 0, t1: HOOK_T },
    { name: 'intro', t0: HOOK_T, t1: CLUBS[0].t0 },
    { name: 'club', t0: CLUBS[0].t0, t1: CLUBS[5].t1 },
    { name: 'outro', t0: OUTRO_T, t1: DUR + 1 }
  ];
  function phaseAt(t) { for (var i = 0; i < PHASES.length; i++) if (t >= PHASES[i].t0 && t < PHASES[i].t1) return PHASES[i]; return PHASES[PHASES.length - 1]; }
  function clubAt(t) { for (var i = 0; i < CLUBS.length; i++) if (t >= CLUBS[i].t0 && t < CLUBS[i].t1) return CLUBS[i]; return null; }
  function accentAt(t) {
    var club = clubAt(t);
    if (club) return { a: club.c1, b: club.c2 };
    if (t < HOOK_T) return { a: '#F5C451', b: '#00529F' };
    if (t < CLUBS[0].t0) return { a: '#F5C451', b: '#DA291C' };
    return { a: '#F5C451', b: '#A50044' };
  }
  var EXR = {
    juve: [[LINES[6].t0 + 0.10, wtime(6, 'بس') - 0.06], [wtime(6, 'بس') + 0.04, LINES[6].t1 + 0.06]],
    liverpool: [[LINES[8].t0 - 0.04, LINES[8].t1 + 0.08]],
    manutd: [[LINES[10].t0 - 0.04, LINES[10].t1 + 0.08]],
    barca: [[LINES[12].t0 - 0.04, LINES[12].t1 + 0.08]],
    realmadrid: [[LINES[14].t0 - 0.06, LINES[14].t1 + 0.10]]
  };
  var RM_T = { lawla: wtime(14, 'لولا'), kan: wtime(14, 'كان'), muta: wtime(14, 'متعادل') };
  function inEX(id, t) { var r = EXR[id] || []; for (var i = 0; i < r.length; i++) if (t >= r[i][0] && t < r[i][1]) return true; return false; }
  var IMPACTS = [{ t: 0.05, amp: 10 }];
  CLUBS.forEach(function (c) { IMPACTS.push({ t: c._ct + c._cd, amp: 12 }); IMPACTS.push({ t: c.t0, amp: 7 }); });
  IMPACTS.push({ t: RM_T.kan, amp: 13 }); IMPACTS.push({ t: OUTRO_T, amp: 8 });

  /* ---------------- sound (playback only) ---------------- */
  var SFX = [];
  (function () {
    [0].concat(PHASES.map(function (p) { return p.t0; }), CLUBS.map(function (c) { return c.t0; })).forEach(function (t) { SFX.push({ t: t, type: 'whoosh' }); });
    CLUBS.forEach(function (c) {
      var step = c._cd / Math.max(1, c.zeros);
      for (var i = 0; i < c.zeros; i++) SFX.push({ t: c._ct + i * step + 0.04, type: 'tick', n: i });
      SFX.push({ t: c._ct + c._cd, type: 'thud' });
    });
    SFX.push({ t: RM_T.kan, type: 'boom' });
    SFX.sort(function (a, b) { return a.t - b.t; });
  })();
  var AC = null, sfxOn = true;
  function ac() {
    if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; } }
    if (AC && AC.state === 'suspended') { try { AC.resume(); } catch (e) { } }
    return AC;
  }
  function playSfx(e) {
    if (!sfxOn) return; var a = ac(); if (!a) return;
    var t0 = a.currentTime;
    try {
      if (e.type === 'whoosh') {
        var len = 0.3, buf = a.createBuffer(1, Math.floor(a.sampleRate * len), a.sampleRate), d = buf.getChannelData(0);
        for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2);
        var src = a.createBufferSource(); src.buffer = buf;
        var f = a.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.1;
        f.frequency.setValueAtTime(420, t0); f.frequency.exponentialRampToValueAtTime(2400, t0 + 0.14); f.frequency.exponentialRampToValueAtTime(520, t0 + len);
        var g = a.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.2, t0 + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
        src.connect(f); f.connect(g); g.connect(a.destination); src.start(t0); src.stop(t0 + len);
      } else if (e.type === 'tick') {
        var o = a.createOscillator(); o.type = 'triangle'; var base = 480 + (e.n || 0) * 32;
        o.frequency.setValueAtTime(base, t0); o.frequency.exponentialRampToValueAtTime(base * 1.45, t0 + 0.07);
        var g2 = a.createGain(); g2.gain.setValueAtTime(0.001, t0); g2.gain.exponentialRampToValueAtTime(0.13, t0 + 0.012); g2.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.15);
        o.connect(g2); g2.connect(a.destination); o.start(t0); o.stop(t0 + 0.17);
      } else if (e.type === 'thud') {
        var o2 = a.createOscillator(); o2.type = 'sine'; o2.frequency.setValueAtTime(160, t0); o2.frequency.exponentialRampToValueAtTime(44, t0 + 0.26);
        var g3 = a.createGain(); g3.gain.setValueAtTime(0.34, t0); g3.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.34);
        o2.connect(g3); g3.connect(a.destination); o2.start(t0); o2.stop(t0 + 0.36);
      } else if (e.type === 'boom') {
        var o3 = a.createOscillator(); o3.type = 'sine'; o3.frequency.setValueAtTime(120, t0); o3.frequency.exponentialRampToValueAtTime(36, t0 + 0.5);
        var g4 = a.createGain(); g4.gain.setValueAtTime(0.42, t0); g4.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.55);
        o3.connect(g4); g4.connect(a.destination); o3.start(t0); o3.stop(t0 + 0.56);
      }
    } catch (err) { }
  }
