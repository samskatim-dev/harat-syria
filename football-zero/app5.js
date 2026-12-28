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
    var l1 = LINES[1];
    var times = [l1.t0 + 0.06, l1.t0 + (l1.t1 - l1.t0) * 0.58];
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
    var pl = seg(t, LINES[2].t0 + 0.02, LINES[2].t0 + 0.30);
    if (pl > 0) {
      g.save(); g.globalAlpha = pl; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '900 62px ' + FONT; g.fillStyle = GOLD;
      g.fillText('موسمين صفريين', 540, 1200 + (1 - outCubic(pl)) * 30);
      g.restore();
    }
  }

  /* ---------------- drawing: intro ---------------- */
  function drawIntro(g, t) {
    var lt = t - HOOK_T;
    var l3d = Math.max(0.6, LINES[3].t1 - LINES[3].t0);
    /* title */
    var pt = seg(lt, 0.04, 0.4);
    g.save(); g.globalAlpha = pt; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '900 78px ' + FONT; g.fillStyle = '#fff';
    g.fillText('الأندية الكبيرة', 540, 300 - (1 - outCubic(pt)) * 30);
    g.restore();
    /* big 25 */
    var p25 = seg(t, LINES[3].t0 + 0.05, LINES[3].t0 + Math.min(1.1, l3d * 0.6));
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
      var p = seg(lt, 0.05 + i * 0.06, 0.45 + i * 0.06); if (p <= 0) continue;
      var s = outBack(p, 1.9);
      var fx = lerp((i % 3 - 1) * 900 + 540, pos[i][0], outCubic(p));
      var fy = lerp(i < 3 ? -200 : H + 200, pos[i][1], outCubic(p));
      drawCrest(g, CLUBS[i].id, fx, fy, 200 * s, clamp(p * 2, 0, 1), (1 - p) * 0.8, CLUBS[i].c1);
    }
    /* question banner */
    var pq = seg(t, wtime(3, 'بكم') - 0.35, wtime(3, 'بكم') - 0.05);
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
