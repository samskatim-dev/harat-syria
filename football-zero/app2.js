  function crestBarca(g) {
    g.beginPath(); g.moveTo(-172, -208); g.lineTo(172, -208); g.lineTo(172, 52); g.quadraticCurveTo(172, 178, 0, 236); g.quadraticCurveTo(-172, 178, -172, 52); g.closePath();
    g.fillStyle = '#004D98'; g.fill(); g.strokeStyle = '#F2C230'; g.lineWidth = 18; g.stroke();
    g.save(); g.beginPath(); g.moveTo(-163, -199); g.lineTo(163, -199); g.lineTo(163, 52); g.quadraticCurveTo(163, 170, 0, 227); g.quadraticCurveTo(-163, 170, -163, 52); g.closePath(); g.clip();
    /* top-left: white + red cross */
    g.fillStyle = '#fff'; g.fillRect(-170, -210, 170, 130);
    g.fillStyle = '#DA291C'; g.fillRect(-104, -210, 34, 130); g.fillRect(-170, -162, 170, 34);
    /* top-right: yellow + red bars */
    g.fillStyle = '#F2C230'; g.fillRect(0, -210, 170, 130);
    g.fillStyle = '#DA291C'; for (var i = 0; i < 3; i++) g.fillRect(8 + i * 56, -210, 26, 130);
    /* bottom: blaugrana stripes */
    for (var k = 0; k < 6; k++) { g.fillStyle = (k % 2 ? '#004D98' : '#A50044'); g.fillRect(-170 + k * 57, -80, 57, 310); }
    g.fillStyle = '#F2C230'; circle(g, 0, 98, 42); g.fill();
    g.strokeStyle = '#5a3b00'; g.lineWidth = 6; g.beginPath(); g.arc(0, 98, 42, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(-26, 82); g.lineTo(26, 114); g.moveTo(26, 82); g.lineTo(-26, 114); g.stroke();
    g.restore();
  }
  function crestReal(g) {
    /* crown */
    g.fillStyle = '#F3C24F'; g.strokeStyle = '#7a5a12'; g.lineWidth = 6;
    g.beginPath(); g.moveTo(-92, -176); g.lineTo(-66, -262); g.lineTo(-26, -206); g.lineTo(0, -286); g.lineTo(26, -206); g.lineTo(66, -262); g.lineTo(92, -176); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#F3C24F'; g.fillRect(-10, -324, 20, 46); g.fillRect(-24, -310, 48, 18);
    g.fillStyle = '#DA291C'; circle(g, -62, -206, 10); g.fill(); circle(g, 62, -206, 10); g.fill(); circle(g, 0, -226, 11); g.fill();
    g.fillStyle = '#F3C24F'; rr(g, -104, -178, 208, 30, 12); g.fill(); g.stroke();
    /* white circle */
    g.fillStyle = '#fff'; circle(g, 0, 40, 196); g.fill();
    g.strokeStyle = '#F3C24F'; g.lineWidth = 18; circle(g, 0, 40, 196); g.stroke();
    g.strokeStyle = '#00529F'; g.lineWidth = 7; circle(g, 0, 40, 170); g.stroke();
    /* blue diagonal band + M */
    g.save(); circle(g, 0, 40, 166); g.clip();
    g.fillStyle = '#00529F'; g.save(); g.translate(0, 40); g.rotate(-Math.PI / 4); g.fillRect(-300, -22, 600, 44); g.restore();
    g.restore();
    g.strokeStyle = '#F3C24F'; g.lineWidth = 30; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(-72, 118); g.lineTo(-72, -34); g.lineTo(0, 56); g.lineTo(72, -34); g.lineTo(72, 118); g.stroke();
  }
  var CREST_FN = { bayern: crestBayern, juve: crestJuve, liverpool: crestLiverpool, manutd: crestManUtd, barca: crestBarca, realmadrid: crestReal };
  var crestCache = {};
  function buildCrests() {
    for (var id in CREST_FN) {
      var c = document.createElement('canvas'); c.width = 600; c.height = 600;
      var g = c.getContext('2d'); g.translate(300, 300);
      try { CREST_FN[id](g); } catch (e) { window.__ERR = window.__ERR || []; window.__ERR.push('crest ' + id + ': ' + e.message); }
      crestCache[id] = c;
    }
  }
  function drawCrest(g, id, cx, cy, size, alpha, rot, glow) {
    var c = crestCache[id]; if (!c) return;
    g.save(); g.globalAlpha = alpha == null ? 1 : alpha;
    g.translate(cx, cy); if (rot) g.rotate(rot);
    if (glow) { g.shadowColor = glow; g.shadowBlur = 55; }
    g.drawImage(c, -size / 2, -size / 2, size, size);
    g.restore();
  }

  /* ---------------- words & captions ---------------- */
  function buildWords() {
    return LINES.map(function (ln, i) {
      var w = WORDS && WORDS[i];
      if (w && w.length) return w.map(function (x) { return { w: String(x.w), t: x.t, d: Math.max(0.08, x.d || 0.2) }; });
      var toks = ln.text.split(/\s+/).filter(Boolean);
      var wt = toks.map(function (t) { return Math.max(1, strip(t).replace(/[^\u0621-\u064A0-9]/g, '').length); });
      var tot = wt.reduce(function (a, b) { return a + b; }, 0) || 1;
      var acc = 0, span = (ln.t1 - ln.t0) * 0.94;
      return toks.map(function (t, k) { var d = wt[k] / tot * span; var o = { w: t, t: ln.t0 + acc, d: d }; acc += d; return o; });
    });
  }
  var WORDS_BY_LINE = buildWords();
  var CHUNKS = (function () {
    var out = [];
    for (var i = 0; i < LINES.length; i++) {
      var ws = WORDS_BY_LINE[i], ln = LINES[i], cur = [], curLen = 0;
      var flush = function () { if (!cur.length) return; out.push({ line: i, words: cur.slice(), t0: cur[0].t, t1: ln.t1 }); cur = []; curLen = 0; };
      for (var k = 0; k < ws.length; k++) {
        var w = ws[k], L = strip(w.w).length;
        if (cur.length >= 4 || (cur.length && curLen + L > 24)) flush();
        cur.push(w); curLen += L;
        if (/[؟?!.]$/.test(w.w)) flush();
      }
      flush();
    }
    for (var j = 0; j < out.length; j++) {
      var nx = out[j + 1], ln2 = LINES[out[j].line];
      out[j].t1 = (nx && nx.line === out[j].line) ? nx.t0 : ln2.t1;
    }
    return out;
  })();

  /* ---------------- timeline helpers ---------------- */
  var PHASES = (FZ.phases || []);
  function phaseAt(t) { for (var i = 0; i < PHASES.length; i++) if (t >= PHASES[i].t0 && t < PHASES[i].t1) return PHASES[i]; return PHASES[PHASES.length - 1]; }
  function clubAt(t) { for (var i = 0; i < CLUBS.length; i++) if (t >= CLUBS[i].t0 && t < CLUBS[i].t1) return CLUBS[i]; return null; }
  var P_START = [];
  CLUBS.forEach(function (c) {
    var line = c.countLine != null ? LINES[c.countLine] : null, ct = null;
    if (line) {
      var ws = WORDS_BY_LINE[c.countLine] || [], target = strip(c.countWord || '');
      for (var i = 0; i < ws.length; i++) if (strip(ws[i].w).indexOf(target) >= 0) { ct = ws[i].t; break; }
      if (ct == null) ct = line.t0 + (line.t1 - line.t0) * 0.45;
    } else ct = c.t0 + 0.6;
    c._ct = ct; c._cd = 1.05;
  });
  var IMPACTS = [{ t: 0.05, amp: 10 }];
  CLUBS.forEach(function (c) { IMPACTS.push({ t: c._ct + c._cd, amp: 12 }); IMPACTS.push({ t: c.t0, amp: 7 }); });
  IMPACTS.push({ t: 48.05, amp: 14 }); IMPACTS.push({ t: 49.2, amp: 8 });

  function accentAt(t) {
    var club = clubAt(t);
    if (club) return { a: club.c1, b: club.c2 };
    if (t < 5.25) return { a: '#F5C451', b: '#00529F' };
    if (t < 8.45) return { a: '#F5C451', b: '#DA291C' };
    return { a: '#F5C451', b: '#A50044' };
  }

