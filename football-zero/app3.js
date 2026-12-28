  /* ---------------- sound (playback only) ---------------- */
  var SFX = [];
  (function () {
    [0, 5.25, 8.45, 11.45, 20.65, 28.30, 36.45, 42.95, 49.2].forEach(function (t) { SFX.push({ t: t, type: 'whoosh' }); });
    CLUBS.forEach(function (c) {
      var step = c._cd / Math.max(1, c.zeros);
      for (var i = 0; i < c.zeros; i++) SFX.push({ t: c._ct + i * step + 0.04, type: 'tick', n: i });
      SFX.push({ t: c._ct + c._cd, type: 'thud' });
    });
    SFX.push({ t: 48.05, type: 'boom' });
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
  function fireSfx(prev, t) { for (var i = 0; i < SFX.length; i++) { var e = SFX[i]; if (e.t > prev && e.t <= t) playSfx(e); } }

  /* ---------------- drawing: background ---------------- */
  var noiseCv = null;
  function makeNoise() {
    var c = document.createElement('canvas'); c.width = 160; c.height = 160; var g = c.getContext('2d');
    var im = g.createImageData(160, 160);
    for (var i = 0; i < im.data.length; i += 4) { var v = Math.random() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 26; }
    g.putImageData(im, 0, 0); noiseCv = c;
  }
  function drawBg(g, t) {
    var acc = accentAt(t);
    var grd = g.createRadialGradient(W * 0.5, H * 0.30, 80, W * 0.5, H * 0.42, 1250);
    grd.addColorStop(0, '#0c1220'); grd.addColorStop(0.55, '#070a12'); grd.addColorStop(1, '#03040a');
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    /* moving colour glows */
    var bx = W * 0.5 + Math.sin(t * 0.35) * 140, by = H * 0.24 + Math.cos(t * 0.27) * 60;
    var g1 = g.createRadialGradient(bx, by, 20, bx, by, 760);
    g1.addColorStop(0, withAlpha(acc.a, 0.30)); g1.addColorStop(0.5, withAlpha(acc.a, 0.09)); g1.addColorStop(1, withAlpha(acc.a, 0));
    g.fillStyle = g1; g.fillRect(0, 0, W, H);
    var bx2 = W * 0.18 + Math.cos(t * 0.22) * 100, by2 = H * 0.80 + Math.sin(t * 0.3) * 90;
    var g2 = g.createRadialGradient(bx2, by2, 20, bx2, by2, 700);
    g2.addColorStop(0, withAlpha(acc.b, 0.24)); g2.addColorStop(0.55, withAlpha(acc.b, 0.07)); g2.addColorStop(1, withAlpha(acc.b, 0));
    g.fillStyle = g2; g.fillRect(0, 0, W, H);
    /* diagonal light streaks */
    g.save(); g.translate(W / 2, H / 2); g.rotate(-0.42);
    for (var i = -3; i <= 3; i++) {
      var off = ((t * 46 + i * 260) % 1700) - 850;
      var lg = g.createLinearGradient(off, 0, off + 150, 0);
      lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, 'rgba(255,255,255,0.035)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = lg; g.fillRect(off, -1500, 150, 3000);
    }
    g.restore();
    /* fine grid lines */
    g.strokeStyle = 'rgba(255,255,255,0.028)'; g.lineWidth = 2;
    for (var y = 120; y < H; y += 120) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    /* gold dust particles */
    for (var p = 0; p < 64; p++) {
      var h1 = hash(p * 3.1), h2 = hash(p * 7.7 + 2), h3 = hash(p * 1.3 + 9);
      var px = ((h1 * W + t * (10 + h3 * 26)) % W + W) % W;
      var py = ((h2 * H - t * (16 + h3 * 42)) % H + H) % H;
      var pr = 1.2 + h3 * 3.4, pa = 0.10 + 0.35 * Math.abs(Math.sin(t * (0.4 + h3) + p));
      g.fillStyle = 'rgba(245,196,81,' + pa.toFixed(3) + ')';
      circle(g, px, py, pr); g.fill();
    }
    /* vignette */
    var v = g.createRadialGradient(W / 2, H / 2, 480, W / 2, H / 2, 1280);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.72)');
    g.fillStyle = v; g.fillRect(0, 0, W, H);
    /* grain */
    if (noiseCv) {
      g.save(); g.globalAlpha = 0.55;
      var ox = Math.floor(hash(Math.floor(t * 24)) * 160), oy = Math.floor(hash(Math.floor(t * 24) + 5) * 160);
      g.translate(-ox, -oy);
      g.fillStyle = g.createPattern(noiseCv, 'repeat'); g.fillRect(0, 0, W + 160, H + 160);
      g.restore();
    }
  }

