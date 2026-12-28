/* football-zero - motion graphics preview. Canvas 1080x1920, deterministic render(t). */

  var W = 1080, H = 1920;
  var FZ = window.FZ || {};
  var LINES = (FZ.lines || []).map(function (l) { return { t0: l.t0, t1: l.t1, text: l.text }; });
  var CLUBS = (FZ.clubs || []).map(function (c) { return Object.assign({}, c); });
  var DUR = FZ.duration || 52.23;
  var WORDS = window.FZ_WORDS || null;
  var FONT = "Cairo, 'Noto Kufi Arabic', 'Droid Arabic Kufi', 'Tahoma', sans-serif";
  var GOLD = '#F5C451', GOLD2 = '#FFE08A', WHITE = '#FFFFFF', BG0 = '#05070d';
  if (window.FZ_TIMING && window.FZ_TIMING.lines) {
    var TL = window.FZ_TIMING.lines;
    for (var ti = 0; ti < LINES.length && ti < TL.length; ti++) { LINES[ti].t0 = TL[ti].t0; LINES[ti].t1 = TL[ti].t1; }
    if (window.FZ_TIMING.duration) DUR = window.FZ_TIMING.duration;
  }

  /* ---------------- utils ---------------- */
  function clamp(x, a, b) { return x < a ? a : (x > b ? b : x); }
  function lerp(a, b, p) { return a + (b - a) * p; }
  function seg(t, a, b) { return clamp((t - a) / (b - a), 0, 1); }
  function outCubic(p) { return 1 - Math.pow(1 - p, 3); }
  function outQuint(p) { return 1 - Math.pow(1 - p, 5); }
  function inOut(p) { return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; }
  function outBack(p, s) { s = (s == null ? 1.7 : s); var c3 = s + 1; return 1 + c3 * Math.pow(p - 1, 3) + s * Math.pow(p - 1, 2); }
  function hash(n) { var s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
  function rr(g, x, y, w, h, r) {
    r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function circle(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); }
  function poly(g, pts) { g.beginPath(); for (var i = 0; i < pts.length; i++) { if (i) g.lineTo(pts[i][0], pts[i][1]); else g.moveTo(pts[i][0], pts[i][1]); } g.closePath(); }
  function mix(c1, c2, p) {
    function h(c) { c = c.replace('#', ''); if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2]; return [parseInt(c.substr(0, 2), 16), parseInt(c.substr(2, 2), 16), parseInt(c.substr(4, 2), 16)]; }
    var a = h(c1), b = h(c2);
    return 'rgb(' + Math.round(lerp(a[0], b[0], p)) + ',' + Math.round(lerp(a[1], b[1], p)) + ',' + Math.round(lerp(a[2], b[2], p)) + ')';
  }
  function withAlpha(hex, a) {
    var c = hex.replace('#', ''); if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
    return 'rgba(' + parseInt(c.substr(0, 2), 16) + ',' + parseInt(c.substr(2, 2), 16) + ',' + parseInt(c.substr(4, 2), 16) + ',' + a + ')';
  }
  function strip(w) { return String(w).replace(/[\u064B-\u0652\u0640\u0670]/g, ''); }
  function arDigits(s) { return String(s).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; }); }

  /* ---------------- crests: real club logos (transparent PNG) ---------------- */
  var CREST_SRC = {
    bayern: 'logos/bayern.png',
    juve: 'logos/juventus.png',
    liverpool: 'logos/liverpool.png',
    manutd: 'logos/manutd.png',
    barca: 'logos/barcelona.png',
    realmadrid: 'logos/realmadrid.png'
  };
  var crestCache = {};
  function buildCrests() {
    var ids = Object.keys(CREST_SRC);
    return Promise.all(ids.map(function (id) {
      return new Promise(function (resolve) {
        var img = new Image();
        img.onload = function () {
          try {
            var c = document.createElement('canvas'); c.width = 600; c.height = 600;
            var g = c.getContext('2d');
            var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
            if (id === 'juve') {
              g.fillStyle = '#ffffff'; g.beginPath(); g.arc(300, 300, 276, 0, Math.PI * 2); g.fill();
              var sj = Math.min(360 / iw, 372 / ih), wj = iw * sj, hj = ih * sj;
              g.drawImage(img, (600 - wj) / 2, (600 - hj) / 2 + 4, wj, hj);
            } else {
              var s = Math.min(552 / iw, 552 / ih), w = iw * s, h = ih * s;
              g.drawImage(img, (600 - w) / 2, (600 - h) / 2, w, h);
            }
            crestCache[id] = c;
          } catch (e) {
            window.__ERR = window.__ERR || []; window.__ERR.push('crest ' + id + ': ' + e.message);
          }
          resolve();
        };
        img.onerror = function () {
          window.__ERR = window.__ERR || []; window.__ERR.push('crest load failed: ' + id);
          resolve();
        };
        img.src = CREST_SRC[id];
      });
    }));
  }
