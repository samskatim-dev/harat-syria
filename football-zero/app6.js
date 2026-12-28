  function card(g, cx, cy, w, h, color, p, out, inner) {
    var s = outBack(clamp(p, 0, 1), 1.3) * (1 - out * 0.25);
    g.save(); g.translate(cx, cy + (1 - outCubic(p)) * 60); g.scale(s, s); g.globalAlpha = clamp(p * 1.6, 0, 1) * (1 - out);
    g.fillStyle = 'rgba(7,10,18,0.88)'; rr(g, -w / 2, -h / 2, w, h, 34); g.fill();
    g.strokeStyle = withAlpha(color.indexOf('rgb') >= 0 ? '#ffffff' : color, 0.75); g.lineWidth = 4; rr(g, -w / 2, -h / 2, w, h, 34); g.stroke();
    g.save(); g.translate(0, 0); inner(g); g.restore();
    g.restore();
  }

  function drawClubPhase(g, t) {
    var c = clubAt(t); if (!c) return;
    var lt = t - c.t0;
    /* entrance: crest */
    var pc = seg(t, c.t0, c.t0 + 0.45);
    var csc = outBack(pc, 1.8);
    var ringP = seg(t, c.t0 + 0.05, c.t0 + 0.7);
    if (ringP > 0 && ringP < 1) {
      g.save(); g.globalAlpha = (1 - ringP) * 0.7; g.strokeStyle = c.c1; g.lineWidth = 9 * (1 - ringP) + 2;
      circle(g, 540, 470, 120 + ringP * 380); g.stroke(); g.restore();
    }
    drawCrest(g, c.id, 540, 470, 320 * csc, clamp(pc * 2, 0, 1), (1 - outCubic(pc)) * -0.5, c.c1);
    /* name */
    var pn = seg(t, c.t0 + 0.18, c.t0 + 0.55);
    if (pn > 0) {
      g.save(); g.globalAlpha = clamp(pn * 1.5, 0, 1); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '900 82px ' + FONT; g.fillStyle = '#fff';
      g.fillText(c.name, 540, 700 + (1 - outCubic(pn)) * 26);
      g.fillStyle = c.c1; var uw = 260 * outCubic(pn);
      rr(g, 540 - uw / 2, 752, uw, 10, 5); g.fill();
      g.restore();
    }
    /* big count */
    var cp = seg(t, c._ct, c._ct + c._cd);
    if (t >= c._ct - 0.12) {
      var val = Math.floor(c.zeros * outCubic(cp) + 0.0001);
      var landed = t >= c._ct + c._cd;
      var pulse = landed ? 1 + 0.10 * (1 - outCubic(seg(t, c._ct + c._cd, c._ct + c._cd + 0.32))) : 1;
      g.save(); g.translate(540, 900); g.scale(pulse, pulse);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '900 280px ' + FONT;
      var grd = g.createLinearGradient(0, -150, 0, 130);
      grd.addColorStop(0, '#ffffff'); grd.addColorStop(1, mix('#ffffff', c.c1, 0.55));
      g.fillStyle = landed ? GOLD : '#fff';
      g.shadowColor = withAlpha(c.c1, 0.85); g.shadowBlur = landed ? 55 : 25;
      g.fillText(String(val), 0, 0);
      g.restore();
      /* label */
      g.save(); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '900 50px ' + FONT; g.fillStyle = GOLD;
      g.fillText('موسم صفري', 540, 1072);
      g.font = '700 32px ' + FONT; g.fillStyle = 'rgba(255,255,255,0.5)';
      g.textAlign = 'left'; g.fillText('من أصل 25', 150, 1072);
      g.restore();
    }
    /* 25 grid */
    var extra = EXTRAS[c.id] ? EXTRAS[c.id].range : null;
    var dimGrid = 1;
    if (c.id === 'juve') { if (t >= 15.55 && t < 20.45) dimGrid = 0.25; }
    else if (c.id === 'liverpool') { if (t >= 25.62 && t <= 28.12) dimGrid = 0.25; }
    else if (c.id === 'manutd') { if (t >= 32.62 && t <= 36.34) dimGrid = 0.25; }
    else if (c.id === 'barca') { if (t >= 39.5 && t <= 42.78) dimGrid = 0.25; }
    else if (c.id === 'realmadrid') { if (t >= 46.75 && t <= 49.06) dimGrid = 0.22; }
    drawGrid(g, t, c, dimGrid);
    /* extras */
    if (EXTRAS[c.id]) EXTRAS[c.id](g, t, c);
  }
  function drawGrid(g, t, c, dim) {
    var cell = 58, gap = 12, cols = 5, n = 25;
    var totalW = cols * cell + (cols - 1) * gap, totalH = 5 * cell + 4 * gap;
    var x0 = 540 - totalW / 2, y0 = 1110;
    var step = c._cd / Math.max(1, c.zeros);
    for (var i = 0; i < n; i++) {
      var r = Math.floor(i / cols), col = i % cols;
      var x = x0 + col * (cell + gap), y = y0 + r * (cell + gap);
      var tFill = c._ct + i * step;
      var filled = i < c.zeros && t >= tFill;
      g.save(); g.globalAlpha = dim;
      if (!filled) {
        g.fillStyle = 'rgba(255,255,255,0.045)'; rr(g, x, y, cell, cell, 10); g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = 2; rr(g, x, y, cell, cell, 10); g.stroke();
      } else {
        var pp = outBack(seg(t, tFill, tFill + 0.18), 2.4);
        var cx = x + cell / 2, cy = y + cell / 2;
        g.translate(cx, cy); g.scale(pp, pp); g.translate(-cx, -cy);
        var grd = g.createLinearGradient(x, y, x + cell, y + cell);
        grd.addColorStop(0, c.c1); grd.addColorStop(1, mix(c.c1, '#000000', 0.35));
        g.fillStyle = grd; g.shadowColor = c.c1; g.shadowBlur = 14;
        rr(g, x, y, cell, cell, 10); g.fill();
        g.shadowBlur = 0;
        g.fillStyle = 'rgba(255,255,255,0.35)'; rr(g, x + 8, y + 8, cell - 16, 10, 5); g.fill();
      }
      g.restore();
    }
  }

  /* ---------------- drawing: outro ---------------- */
  function drawOutro(g, t) {
    var lt = t - 49.2;
    var pt = seg(lt, 0.02, 0.36);
    g.save(); g.globalAlpha = pt; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '900 66px ' + FONT; g.fillStyle = GOLD; g.fillText('الترتيب النهائي', 540, 300);
    g.font = '700 34px ' + FONT; g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillText('مواسم صفرية بآخر 25 سنة', 540, 358);
    g.restore();
    var order = FZ.finalOrder || CLUBS.map(function (c) { return c.id; });
    for (var k = 0; k < order.length; k++) {
      var c = null; for (var q = 0; q < CLUBS.length; q++) if (CLUBS[q].id === order[k]) c = CLUBS[q];
      if (!c) continue;
      var p = seg(lt, 0.15 + k * 0.09, 0.5 + k * 0.09); if (p <= 0) continue;
      var y = 452 + k * 122, xIn = (1 - outCubic(p)) * 120;
      g.save(); g.globalAlpha = clamp(p * 1.6, 0, 1);
      drawCrest(g, c.id, 130 + xIn, y, 92, 1, 0, null);
      g.textAlign = 'left'; g.textBaseline = 'middle';
      g.font = '900 42px ' + FONT; g.fillStyle = '#fff'; g.fillText(c.name, 192 + xIn, y - 2);
      var bx = 520, maxW = 330, bw = maxW * (c.zeros / 9) * outCubic(seg(lt, 0.25 + k * 0.09, 0.8 + k * 0.09));
      g.fillStyle = 'rgba(255,255,255,0.08)'; rr(g, bx, y - 16, maxW, 32, 16); g.fill();
      var grd = g.createLinearGradient(bx, 0, bx + maxW, 0);
      grd.addColorStop(0, mix(c.c1, '#000000', 0.25)); grd.addColorStop(1, c.c1);
      g.fillStyle = grd; rr(g, bx, y - 16, Math.max(34, bw), 32, 16); g.fill();
      g.textAlign = 'right'; g.font = '900 62px ' + FONT; g.fillStyle = GOLD;
      g.fillText(String(c.zeros), 980 - xIn, y);
      g.restore();
    }
    /* follow badge */
    var pf = seg(lt, 0.9, 1.3);
    if (pf > 0) {
      var s = outBack(pf, 1.8), cx = 540, cy = 1292;
      var ring = (lt * 0.9) % 1;
      g.save(); g.globalAlpha = (1 - ring) * 0.5; g.strokeStyle = GOLD; g.lineWidth = 4;
      rr(g, cx - 260 - ring * 60, cy - 62 - ring * 34, 520 + ring * 120, 124 + ring * 68, 62 + ring * 34); g.stroke(); g.restore();
      g.save(); g.translate(cx, cy); g.scale(s, s);
      var grd2 = g.createLinearGradient(0, -60, 0, 60); grd2.addColorStop(0, '#FFE08A'); grd2.addColorStop(1, '#E0A21B');
      g.fillStyle = grd2; rr(g, -250, -60, 500, 120, 60); g.fill();
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '900 62px ' + FONT; g.fillStyle = '#101010';
      g.fillText('تابع', -36, 4);
      g.fillStyle = '#101010';
      g.beginPath(); g.moveTo(96, 6); g.quadraticCurveTo(96, -30, 124, -34); g.quadraticCurveTo(152, -30, 152, 6); g.lineTo(160, 20); g.lineTo(88, 20); g.closePath(); g.fill();
      g.beginPath(); g.arc(124, 26, 10, 0, Math.PI); g.fill();
      g.restore();
    }
  }

