  /* ---------------- drawing: club scenes ---------------- */
  function trophy(g, x, y, s, alpha) {
    g.save(); g.translate(x, y); g.scale(s, s); g.globalAlpha = alpha == null ? 1 : alpha;
    g.fillStyle = '#F5C451';
    g.beginPath(); g.moveTo(-34, -58); g.lineTo(34, -58); g.quadraticCurveTo(34, 6, 10, 20); g.lineTo(10, 34); g.lineTo(-10, 34); g.lineTo(-10, 20); g.quadraticCurveTo(-34, 6, -34, -58); g.closePath(); g.fill();
    g.strokeStyle = '#F5C451'; g.lineWidth = 9;
    g.beginPath(); g.arc(-38, -34, 20, Math.PI * 0.5, Math.PI * 1.5); g.stroke();
    g.beginPath(); g.arc(38, -34, 20, -Math.PI * 0.5, Math.PI * 0.5); g.stroke();
    g.fillStyle = '#8a6a1a'; g.fillRect(-26, 36, 52, 12); g.fillRect(-34, 48, 68, 14);
    g.restore();
  }
  var EXTRAS = {
    juve: function (g, t, c) {
      var A0 = EXR.juve[0][0], A1 = EXR.juve[0][1], B1 = EXR.juve[1][1];
      if (t >= A0 && t < A1) {
        var p = seg(t, A0, A0 + 0.3), out = seg(t, A1 - 0.2, A1);
        card(g, 540, 1280, 900, 430, c.c1, p, out, function (gg) {
          gg.textAlign = 'center'; gg.textBaseline = 'middle';
          gg.font = '900 68px ' + FONT; gg.fillStyle = GOLD; gg.fillText('فترة هيمنة', 0, -120);
          gg.font = '900 54px ' + FONT; gg.fillStyle = '#fff'; gg.fillText('على الدوري الإيطالي', 0, -44);
          for (var i = 0; i < 3; i++) {
            var pt = seg(t, A0 + 0.35 + i * 0.16, A0 + 0.65 + i * 0.16);
            if (pt > 0) trophy(gg, (i - 1) * 170, 70, outBack(pt, 2) * 1.15, clamp(pt * 1.5, 0, 1));
          }
        });
      } else if (t >= A1 && t < B1) {
        var p2 = seg(t, A1, A1 + 0.3), out2 = seg(t, B1 - 0.2, B1);
        card(g, 540, 1280, 900, 430, c.c1, p2, out2, function (gg) {
          gg.textAlign = 'center'; gg.textBaseline = 'middle';
          gg.font = '900 60px ' + FONT; gg.fillStyle = '#fff'; gg.fillText('قبل الهيمنة… وبعدها', 0, -110);
          gg.font = '900 50px ' + FONT; gg.fillStyle = GOLD2; gg.fillText('ما كان دائمًا منافس على البطولات', 0, 10);
          gg.strokeStyle = 'rgba(255,255,255,0.35)'; gg.lineWidth = 8; gg.lineCap = 'round';
          gg.beginPath(); gg.moveTo(-320, 110); gg.lineTo(320, 110); gg.stroke();
          gg.fillStyle = GOLD; gg.fillRect(-40, 88, 80, 44);
        });
      }
    },
    liverpool: function (g, t, c) {
      var A0 = EXR.liverpool[0][0], A1 = EXR.liverpool[0][1];
      if (t < A0 || t > A1) return;
      var p = seg(t, A0, A0 + 0.3), out = seg(t, A1 - 0.18, A1);
      card(g, 540, 1280, 900, 430, c.c1, p, out, function (gg) {
        gg.textAlign = 'center'; gg.textBaseline = 'middle';
        gg.font = '900 66px ' + FONT; gg.fillStyle = '#FF6B6B'; gg.fillText('الفترة السيئة', 0, -104);
        gg.font = '900 52px ' + FONT; gg.fillStyle = '#fff'; gg.fillText('غاب فيها عن البطولات', 0, -20);
        gg.strokeStyle = 'rgba(255,255,255,0.28)'; gg.lineWidth = 10; gg.lineCap = 'round';
        for (var i = 0; i < 5; i++) {
          var w = seg(t, A0 + 0.4 + i * 0.1, A0 + 0.7 + i * 0.1);
          gg.globalAlpha = 0.15 + 0.0; gg.beginPath(); gg.moveTo(-300 + i * 125, 96); gg.lineTo(-300 + i * 125 + 85 * outCubic(w), 96); gg.stroke();
        }
      });
    },
    manutd: function (g, t, c) {
      var A0 = EXR.manutd[0][0], A1 = EXR.manutd[0][1];
      if (t < A0 || t > A1) return;
      var p = seg(t, A0, A0 + 0.3), out = seg(t, A1 - 0.18, A1);
      card(g, 540, 1280, 900, 450, c.c1, p, out, function (gg) {
        gg.textAlign = 'center'; gg.textBaseline = 'middle';
        gg.font = '900 60px ' + FONT; gg.fillStyle = GOLD; gg.fillText('أغلبها بعد فيرغسون', 0, -120);
        gg.font = '700 42px ' + FONT; gg.fillStyle = '#fff'; gg.fillText('ترك النادي سنة 2013', 0, -48);
        /* timeline bar 2001..2026, marker 2013 → (2013-2001)/25 = 0.48 */
        var bx = -350, bw = 700, by = 60;
        gg.fillStyle = 'rgba(255,255,255,0.12)'; rr(gg, bx, by, bw, 16, 8); gg.fill();
        gg.fillStyle = withAlpha(c.c1, 0.9); rr(gg, bx + bw * 0.48, by, bw * 0.52 * outCubic(seg(t, A0 + 0.2, A0 + 0.8)), 16, 8); gg.fill();
        gg.strokeStyle = '#FBE122'; gg.lineWidth = 6; gg.beginPath(); gg.moveTo(bx + bw * 0.48, by - 42); gg.lineTo(bx + bw * 0.48, by + 54); gg.stroke();
        var dots = [0.22, 0.36, 0.56, 0.62, 0.68, 0.74, 0.80, 0.86, 0.92];
        for (var i = 0; i < dots.length; i++) {
          var pd = seg(t, A0 + 0.5 + i * 0.09, A0 + 0.72 + i * 0.09); if (pd <= 0) continue;
          gg.fillStyle = dots[i] > 0.5 ? '#FF6B6B' : 'rgba(255,255,255,0.55)';
          circle(gg, bx + bw * dots[i], by + 84, 13 * outBack(pd, 2)); gg.fill();
        }
      });
    },
    barca: function (g, t, c) {
      var A0 = EXR.barca[0][0], A1 = EXR.barca[0][1];
      if (t < A0 || t > A1) return;
      var p = seg(t, A0, A0 + 0.3), out = seg(t, A1 - 0.18, A1);
      card(g, 540, 1280, 900, 430, c.c1, p, out, function (gg) {
        gg.textAlign = 'center'; gg.textBaseline = 'middle';
        gg.font = '900 58px ' + FONT; gg.fillStyle = '#9CC3FF'; gg.fillText('فترة سيئة', 0, -118);
        gg.font = '900 58px ' + FONT; gg.fillStyle = GOLD2; gg.fillText('بس ما غاب عن البطولات', 0, -40);
        for (var i = 0; i < 4; i++) {
          var pt = seg(t, A0 + 0.5 + i * 0.14, A0 + 0.8 + i * 0.14);
          if (pt > 0) trophy(gg, (i - 1.5) * 150, 86, outBack(pt, 2) * 1.05, clamp(pt * 1.5, 0, 1));
        }
      });
    },
    realmadrid: function (g, t, c) {
      var A0 = EXR.realmadrid[0][0], A1 = EXR.realmadrid[0][1];
      if (t < A0 || t > A1) return;
      var p = seg(t, A0, A0 + 0.3), out = seg(t, A1 - 0.2, A1);
      card(g, 540, 1280, 940, 470, c.c1, p, out, function (gg) {
        gg.textAlign = 'center'; gg.textBaseline = 'middle';
        var remove = outCubic(seg(t, RM_T.lawla + 0.05, RM_T.kan - 0.05));
        var back = outCubic(seg(t, RM_T.muta + 0.55, RM_T.muta + 1.0));
        var rmVal = 6 - 2 * remove + 2 * back;
        var tie = t >= RM_T.kan && t < RM_T.muta + 0.55;
        /* RM column (right) */
        drawCrest(gg, 'realmadrid', 250, -60, 150, 1, 0, null);
        gg.font = '900 120px ' + FONT; gg.fillStyle = GOLD; gg.fillText(String(Math.round(rmVal)), 250, 110);
        gg.font = '700 34px ' + FONT; gg.fillStyle = '#fff'; gg.fillText('ريال مدريد', 250, 186);
        /* Barca column (left) */
        drawCrest(gg, 'barca', -250, -60, 150, 1, 0, null);
        gg.font = '900 120px ' + FONT; gg.fillStyle = '#fff'; gg.fillText('4', -250, 110);
        gg.font = '700 34px ' + FONT; gg.fillStyle = '#fff'; gg.fillText('برشلونة', -250, 186);
        /* center relation */
        var sc = tie ? outBack(seg(t, RM_T.kan, RM_T.kan + 0.22), 2.6) : 1;
        gg.save(); gg.translate(0, 20); gg.scale(sc, sc);
        gg.font = '900 140px ' + FONT; gg.fillStyle = tie ? '#FF6B6B' : GOLD;
        gg.fillText(tie ? '=' : '>', 0, 0);
        gg.restore();
        if (tie) {
          gg.font = '900 46px ' + FONT; gg.fillStyle = '#FF6B6B'; gg.fillText('تعادل 4 - 4', 0, -190);
        } else if (remove > 0.5 && back < 0.5) {
          gg.font = '900 42px ' + FONT; gg.fillStyle = GOLD2; gg.fillText('لولا آخر موسمين… 4 فقط', 0, -196);
        }
      });
    }
  };
