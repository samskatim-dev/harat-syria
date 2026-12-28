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

  /* ---------------- drawing: header ---------------- */
  function drawHeader(g, t) {
    g.save(); g.textBaseline = 'middle';
    /* left title */
    g.textAlign = 'left'; g.direction = 'ltr';
    g.font = '900 46px ' + FONT; g.fillStyle = GOLD;
    g.fillText('مواسم صفرية', 66, 116);
    g.fillStyle = 'rgba(255,255,255,0.55)'; g.font = '700 26px ' + FONT;
    g.fillText('الأندية الكبيرة بآخر 25 سنة', 68, 158);
    /* right pill */
    var px = W - 66; g.textAlign = 'right';
    var label = 'آخر 25 سنة';
    g.font = '700 30px ' + FONT;
    var wl = g.measureText(label).width + 46;
    g.fillStyle = 'rgba(255,255,255,0.07)'; rr(g, px - wl, 90, wl, 54, 27); g.fill();
    g.strokeStyle = 'rgba(245,196,81,0.55)'; g.lineWidth = 2; rr(g, px - wl, 90, wl, 54, 27); g.stroke();
    g.fillStyle = '#fff'; g.fillText(label, px - 23, 118);
    /* hairline */
    g.strokeStyle = 'rgba(255,255,255,0.08)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(66, 190); g.lineTo(W - 66, 190); g.stroke();
    g.restore();
  }

  /* ---------------- drawing: chips strip ---------------- */
  function drawChips(g, t) {
    if (t < CLUBS[0].t0 || t > OUTRO_T) return;
    var cur = clubAt(t);
    for (var i = 0; i < CLUBS.length; i++) {
      var c = CLUBS[i]; if (t < c.t0) continue;
      var x = 540 + (i - 2.5) * 152, y = 256;
      var isCur = cur && cur.id === c.id;
      var entered = outBack(seg(t, c.t0, c.t0 + 0.35), 1.4);
      if (entered <= 0) continue;
      g.save(); g.globalAlpha = isCur ? 1 : 0.5;
      g.translate(x, y); g.scale(entered * (isCur ? 1.16 : 0.86), entered * (isCur ? 1.16 : 0.86));
      if (isCur) { g.shadowColor = c.c1; g.shadowBlur = 30; }
      var cv = crestCache[c.id]; if (cv) g.drawImage(cv, -46, -46, 92, 92);
      g.restore();
      /* count under chip */
      var done = t >= c._ct + c._cd;
      if (t >= c._ct) {
        var val = done ? c.zeros : Math.floor(c.zeros * outCubic(seg(t, c._ct, c._ct + c._cd)));
        g.save(); g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = '900 40px ' + FONT; g.fillStyle = isCur ? GOLD : 'rgba(255,255,255,0.75)';
        g.fillText(String(val), x, y + 76);
        g.restore();
      }
    }
  }

  /* ---------------- drawing: captions ---------------- */
  var mcache = {};
  function tw(g, s, font) {
    var k = font + '|' + s; if (mcache[k] != null) return mcache[k];
    g.save(); g.font = font; var w = g.measureText(s).width; g.restore(); mcache[k] = w; return w;
  }
