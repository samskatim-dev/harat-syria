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
    if (t < 8.45 || t > 49.2) return;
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
  function drawCaption(g, t) {
    var chunk = null;
    for (var i = 0; i < CHUNKS.length; i++) { if (t >= CHUNKS[i].t0 - 0.04 && t < CHUNKS[i].t1) { chunk = CHUNKS[i]; break; } }
    if (!chunk) return;
    var ws = chunk.words, fs = 76, space = 20, font = '900 ' + fs + 'px ' + FONT;
    var total = 0;
    for (var k = 0; k < ws.length; k++) total += tw(g, ws[k].w, font);
    total += space * (ws.length - 1);
    if (total > 940) { var f2 = fs * 940 / total; font = '900 ' + f2 + 'px ' + FONT; fs = f2; space = fs * 0.26; total = 0; for (k = 0; k < ws.length; k++) total += tw(g, ws[k].w, font); total += space * (ws.length - 1); }
    var cx = 540, cy = 1552, x = cx + total / 2;
    g.save(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    for (k = 0; k < ws.length; k++) {
      var wd = ws[k], ww = tw(g, wd.w, font);
      var appear = seg(t, wd.t - 0.06, wd.t + 0.10);
      if (appear > 0) {
        var active = t < wd.t + Math.max(wd.d, 0.26);
        var pop = 1 + 0.16 * (1 - outCubic(appear));
        var dy = (1 - outCubic(appear)) * 16;
        g.save(); g.translate(x - ww / 2, cy + dy); g.scale(pop, pop);
        g.font = font;
        g.strokeStyle = 'rgba(0,0,0,0.94)'; g.lineWidth = fs * 0.17; g.strokeText(wd.w, 0, 0);
        g.fillStyle = active ? GOLD2 : WHITE; g.fillText(wd.w, 0, 0);
        g.restore();
      }
      x -= ww + space;
    }
    g.restore();
  }

  /* ---------------- drawing: hook ---------------- */
  function drawHook(g, t) {
    var pIn = seg(t, 0.04, 0.55);
    var sc = lerp(2.6, 1, outQuint(pIn));
    /* burst ring */
    var rp = seg(t, 0.05, 0.75);
    if (rp > 0 && rp < 1) {
      g.save(); g.globalAlpha = (1 - rp) * 0.8; g.strokeStyle = GOLD; g.lineWidth = 10 * (1 - rp) + 2;
      circle(g, 540, 500, 120 + rp * 520); g.stroke(); g.restore();
    }
    drawCrest(g, 'realmadrid', 540, 490, 340 * sc, 1, (1 - outCubic(pIn)) * -0.7, '#F5C451');
    /* name */
    var pn = seg(t, 0.35, 0.8);
    if (pn > 0) {
      g.save(); g.globalAlpha = pn; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '900 100px ' + FONT; g.fillStyle = '#fff';
      g.shadowColor = 'rgba(0,0,0,0.8)'; g.shadowBlur = 24;
      g.fillText('ريال مدريد', 540, 780 + (1 - outCubic(pn)) * 40);
      g.restore();
    }
    /* two zero-season chips */
    var times = [2.08, 2.5];
    for (var i = 0; i < 2; i++) {
      var p = seg(t, times[i], times[i] + 0.34); if (p <= 0) continue;
      var s = outBack(p, 2.2), cx = 540 + (i === 0 ? -135 : 135), cy = 1000;
      g.save(); g.translate(cx, cy); g.scale(s, s); g.rotate((1 - p) * (i ? 0.4 : -0.4));
      var grd = g.createLinearGradient(0, -95, 0, 95);
      grd.addColorStop(0, '#ff4a55'); grd.addColorStop(1, '#8c0d1c');
      g.fillStyle = grd; rr(g, -95, -95, 190, 190, 30); g.fill();
      g.strokeStyle = GOLD; g.lineWidth = 6; rr(g, -95, -95, 190, 190, 30); g.stroke();
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#fff'; g.font = '900 82px ' + FONT; g.fillText('0', 0, -8);
      g.fillStyle = 'rgba(255,255,255,0.85)'; g.font = '700 30px ' + FONT; g.fillText('موسم صفري', 0, 54);
      g.restore();
    }
    var pl = seg(t, 3.62, 4.0);
    if (pl > 0) {
      g.save(); g.globalAlpha = pl; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '900 62px ' + FONT; g.fillStyle = GOLD;
      g.fillText('موسمين صفريين', 540, 1200 + (1 - outCubic(pl)) * 30);
      g.restore();
    }
  }

  /* ---------------- drawing: intro ---------------- */
  function drawIntro(g, t) {
    var lt = t - 5.25;
    /* title */
    var pt = seg(lt, 0.04, 0.4);
    g.save(); g.globalAlpha = pt; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '900 78px ' + FONT; g.fillStyle = '#fff';
    g.fillText('الأندية الكبيرة', 540, 300 - (1 - outCubic(pt)) * 30);
    g.restore();
    /* big 25 */
    var p25 = seg(lt, 0.15, 1.15);
    var val = Math.round(25 * outCubic(p25));
    g.save(); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '900 300px ' + FONT;
    g.fillStyle = GOLD; g.shadowColor = 'rgba(245,196,81,0.55)'; g.shadowBlur = 40;
    g.fillText(String(val), 430, 520);
    g.shadowBlur = 0; g.font = '900 86px ' + FONT; g.fillStyle = '#fff';
    g.textAlign = 'left'; g.fillText('سنة', 590, 575);
    g.restore();
    /* six crests */
    var pos = [[225, 830], [540, 800], [855, 830], [225, 1090], [540, 1120], [855, 1090]];
    for (var i = 0; i < CLUBS.length && i < 6; i++) {
      var p = seg(lt, 0.3 + i * 0.1, 0.72 + i * 0.1); if (p <= 0) continue;
      var s = outBack(p, 1.9);
      var fx = lerp((i % 3 - 1) * 900 + 540, pos[i][0], outCubic(p));
      var fy = lerp(i < 3 ? -200 : H + 200, pos[i][1], outCubic(p));
      drawCrest(g, CLUBS[i].id, fx, fy, 200 * s, clamp(p * 2, 0, 1), (1 - p) * 0.8, CLUBS[i].c1);
    }
    /* question banner */
    var pq = seg(lt, 1.3, 1.7);
    if (pq > 0) {
      var s2 = outBack(pq, 1.6);
      g.save(); g.translate(540, 1318); g.scale(s2, s2);
      g.fillStyle = 'rgba(6,8,14,0.82)'; rr(g, -430, -62, 860, 124, 62); g.fill();
      g.strokeStyle = GOLD; g.lineWidth = 4; rr(g, -430, -62, 860, 124, 62); g.stroke();
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '900 56px ' + FONT; g.fillStyle = GOLD2;
      g.fillText('بكم موسم صفري طلعوا؟', 0, 2);
      g.restore();
    }
  }

