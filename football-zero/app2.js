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
