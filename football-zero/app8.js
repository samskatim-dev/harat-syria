  /* ---------------- drawing: progress / flash / shake ---------------- */
  function drawProgress(g, t) {
    g.save();
    g.fillStyle = 'rgba(255,255,255,0.10)'; rr(g, 60, 1846, W - 120, 8, 4); g.fill();
    var w = (W - 120) * clamp(t / DUR, 0, 1);
    var grd = g.createLinearGradient(60, 0, W - 60, 0); grd.addColorStop(0, '#C99A2E'); grd.addColorStop(1, GOLD2);
    g.fillStyle = grd; rr(g, 60, 1846, Math.max(8, w), 8, 4); g.fill();
    g.restore();
  }
  function drawFlash(g, t) {
    var starts = PHASES.map(function (p) { return p.t0; }).concat(CLUBS.map(function (c) { return c.t0; }));
    for (var i = 0; i < starts.length; i++) {
      var p = seg(t, starts[i], starts[i] + 0.18);
      if (t >= starts[i] && p < 1) { g.fillStyle = 'rgba(255,255,255,' + (0.20 * (1 - p)).toFixed(3) + ')'; g.fillRect(0, 0, W, H); }
    }
  }
  function shakeAt(t) {
    var dx = 0, dy = 0;
    for (var i = 0; i < IMPACTS.length; i++) {
      var im = IMPACTS[i], d = t - im.t;
      if (d >= 0 && d < 0.34) { var a = im.amp * Math.pow(1 - d / 0.34, 2); dx += Math.sin(t * 97 + i) * a; dy += Math.cos(t * 83 + i * 2) * a; }
    }
    return [dx, dy];
  }

  /* ---------------- render ---------------- */
  var cv, ctx;
  function render(t) {
    t = clamp(t, 0, DUR);
    ctx.save();
    var sh = shakeAt(t); ctx.translate(sh[0], sh[1]);
    drawBg(ctx, t);
    var ph = phaseAt(t);
    if (ph.name === 'hook') drawHook(ctx, t);
    else if (ph.name === 'intro') drawIntro(ctx, t);
    else if (ph.name === 'club') drawClubPhase(ctx, t);
    else drawOutro(ctx, t);
    drawChips(ctx, t);
    drawHeader(ctx, t);
    drawCaption(ctx, t);
    drawProgress(ctx, t);
    drawFlash(ctx, t);
    ctx.restore();
  }

  /* ---------------- playback ---------------- */
  var audioEl = null, playing = false, tCur = 0, lastTs = 0, clockMode = 'perf', audioReady = false;
  function fmt(s) { s = Math.max(0, s); var m = Math.floor(s / 60), ss = Math.floor(s % 60); return m + ':' + (ss < 10 ? '0' : '') + ss; }
  function ui() {
    var pp = document.getElementById('pp'), tm = document.getElementById('tm'), sl = document.getElementById('t');
    if (pp) pp.textContent = playing ? '❚❚' : '▶';
    if (tm) tm.textContent = fmt(tCur);
    if (sl && !sl._drag) sl.value = tCur.toFixed(3);
  }
  function tick(ts) {
    if (playing) {
      var prev = tCur;
      if (clockMode === 'audio' && audioEl && !audioEl.paused) tCur = audioEl.currentTime;
      else { var dt = Math.min(0.06, (ts - lastTs) / 1000); tCur = Math.min(DUR, tCur + dt); }
      lastTs = ts;
      fireSfx(prev, tCur);
      if (tCur >= DUR - 0.02) { tCur = DUR; stopPlay(); }
      render(tCur); ui();
    }
    requestAnimationFrame(tick);
  }
  function playVid() {
    if (tCur >= DUR - 0.05) tCur = 0;
    playing = true; ac();
    if (audioEl && audioReady) { try { audioEl.currentTime = tCur; audioEl.play(); clockMode = 'audio'; } catch (e) { clockMode = 'perf'; } }
    else clockMode = 'perf';
    lastTs = performance.now(); ui();
    if (window.__sfx_unlock !== true) { /* first gesture already here */ }
  }
  function stopPlay() { playing = false; if (audioEl) { try { audioEl.pause(); } catch (e) { } } ui(); }

  function init() {
    cv = document.getElementById('c'); ctx = cv.getContext('2d');
    makeNoise(); var crestsReady = buildCrests();
    audioEl = document.getElementById('au');
    if (audioEl) {
      audioEl.addEventListener('canplaythrough', function () { audioReady = true; });
      audioEl.addEventListener('ended', function () { tCur = DUR; stopPlay(); render(DUR); });
      audioEl.addEventListener('error', function () { audioReady = false; });
    }
    var pp = document.getElementById('pp'), sl = document.getElementById('t');
    if (pp) pp.addEventListener('click', function () { if (playing) stopPlay(); else playVid(); });
    if (sl) {
      sl.max = DUR.toFixed(3);
      sl.addEventListener('input', function () { sl._drag = true; stopPlay(); tCur = parseFloat(sl.value) || 0; render(tCur); ui(); });
      sl.addEventListener('change', function () { sl._drag = false; });
    }
    var sf = document.getElementById('sfx');
    if (sf) sf.addEventListener('click', function () { sfxOn = !sfxOn; sf.textContent = sfxOn ? '🔊' : '🔇'; });
    window.__seek = function (t) { stopPlay(); tCur = clamp(t, 0, DUR); render(tCur); ui(); return true; };
    window.__probe = function (t) { window.__seek(t); var d = ctx.getImageData(0, 0, W, H).data, n = 0, sum = 0; for (var i = 0; i < d.length; i += 4000) { var l = (d[i] + d[i + 1] + d[i + 2]) / 3; sum += l; if (l > 18) n++; } var cnt = Math.ceil(d.length / 4000); return { mean: +(sum / cnt).toFixed(1), nonblack: +(n / cnt).toFixed(2) }; };
    window.__diag = function () {
      return {
        duration: DUR, lines: LINES.length, words: WORDS_BY_LINE.reduce(function (a, b) { return a + b.length; }, 0),
        wordsSource: WORDS ? 'tts' : 'estimated', chunks: CHUNKS.length, crests: Object.keys(crestCache).length,
        audio: !!(audioEl && audioEl.src), audioReady: audioReady, audioDuration: audioEl ? audioEl.duration : 0,
        font900: document.fonts ? document.fonts.check('900 60px Cairo') : null, err: (window.__ERR || []).slice(0, 10)
      };
    };
    render(0); ui(); requestAnimationFrame(tick);
    var fontsReady = (document.fonts && document.fonts.ready) ? document.fonts.ready.then(function () { mcache = {}; }) : Promise.resolve();
    Promise.all([crestsReady, fontsReady]).then(function () { render(tCur); window.__ready = true; });
    setTimeout(function () { if (!window.__ready) window.__ready = true; }, 8000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
