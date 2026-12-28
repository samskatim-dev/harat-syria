/* football-zero - motion graphics preview. Canvas 1080x1920, deterministic render(t). */

  var W = 1080, H = 1920;
  var FZ = window.FZ || {};
  var LINES = (FZ.lines || []).map(function (l) { return { t0: l.t0, t1: l.t1, text: l.text }; });
  var CLUBS = (FZ.clubs || []).map(function (c) { return Object.assign({}, c); });
  var DUR = FZ.duration || 52.23;
  var WORDS = window.FZ_WORDS || null;
  var FONT = "Cairo, 'Noto Kufi Arabic', 'Droid Arabic Kufi', 'Tahoma', sans-serif";
  var GOLD = '#F5C451', GOLD2 = '#FFE08A', WHITE = '#FFFFFF', BG0 = '#05070d';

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

  /* ---------------- crests ---------------- */
  function crestBayern(g) {
    g.fillStyle = '#fff'; circle(g, 0, 0, 250); g.fill();
    g.fillStyle = '#DC052D'; circle(g, 0, 0, 236); g.fill();
    g.save(); circle(g, 0, 0, 196); g.clip();
    g.fillStyle = '#fff'; g.fillRect(-220, -220, 440, 440);
    g.fillStyle = '#0066B2';
    for (var j = -6; j <= 6; j++) for (var i = -6; i <= 6; i++) {
      var x = i * 84 + (Math.abs(j % 2) ? 42 : 0), y = j * 48;
      g.beginPath(); g.moveTo(x, y - 24); g.lineTo(x + 42, y); g.lineTo(x, y + 24); g.lineTo(x - 42, y); g.closePath(); g.fill();
    }
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 8; circle(g, 0, 0, 198); g.stroke();
  }
  function crestJuve(g) {
    g.fillStyle = '#0c0d10'; circle(g, 0, 0, 250); g.fill();
    g.fillStyle = '#fff'; circle(g, 0, 0, 234); g.fill();
    g.strokeStyle = '#0c0d10'; g.lineCap = 'butt'; g.lineJoin = 'round';
    g.lineWidth = 72;
    g.beginPath(); g.moveTo(120, -168); g.lineTo(120, 26); g.bezierCurveTo(120, 122, 36, 154, -40, 154); g.stroke();
    g.beginPath(); g.moveTo(-62, -168); g.lineTo(-62, -32); g.stroke();
  }
  function crestLiverpool(g) {
    function shield() { g.beginPath(); g.moveTo(-185, -215); g.lineTo(185, -215); g.lineTo(185, 48); g.quadraticCurveTo(185, 176, 0, 238); g.quadraticCurveTo(-185, 176, -185, 48); g.closePath(); }
    shield(); g.fillStyle = '#C8102E'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 16; g.stroke();
    g.fillStyle = '#fff'; g.font = '900 54px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('LIVERPOOL', 0, -142);
    g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.moveTo(-160, -100); g.lineTo(160, -100); g.stroke();
    /* liver bird (stylised) */
    g.fillStyle = '#fff';
    g.beginPath(); g.ellipse(-6, -8, 82, 44, -0.12, 0, Math.PI * 2); g.fill();          // body
    g.beginPath(); g.moveTo(-86, -22); g.lineTo(-150, -64); g.lineTo(-128, -8); g.lineTo(-158, 6); g.lineTo(-84, 16); g.closePath(); g.fill(); // tail
    g.beginPath(); g.ellipse(44, -64, 26, 52, 0.42, 0, Math.PI * 2); g.fill();         // neck
    g.beginPath(); g.arc(64, -112, 27, 0, Math.PI * 2); g.fill();                        // head
    g.beginPath(); g.moveTo(86, -118); g.lineTo(138, -104); g.lineTo(86, -96); g.closePath(); g.fill(); // beak
    g.beginPath(); g.moveTo(-28, 12); g.quadraticCurveTo(22, 44, 88, 10); g.quadraticCurveTo(40, 66, -28, 12); g.closePath(); g.fill(); // wing
    g.fillRect(-16, 34, 8, 42); g.fillRect(10, 34, 8, 42);                               // legs
    g.font = '700 21px Arial, sans-serif'; g.fillText("YOU'LL NEVER WALK ALONE", 0, 168);
  }
  function crestManUtd(g) {
    g.beginPath(); g.moveTo(-185, -200); g.lineTo(185, -200); g.lineTo(185, 66); g.quadraticCurveTo(185, 190, 0, 242); g.quadraticCurveTo(-185, 190, -185, 66); g.closePath();
    g.fillStyle = '#DA291C'; g.fill(); g.strokeStyle = '#FBE122'; g.lineWidth = 16; g.stroke();
    /* top ribbon */
    g.fillStyle = '#FBE122'; rr(g, -168, -186, 336, 66, 14); g.fill();
    g.fillStyle = '#DA291C'; g.font = '900 44px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('MANCHESTER', 0, -151);
    /* trident/ship */
    g.strokeStyle = '#FBE122'; g.lineWidth = 14; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, -96); g.lineTo(0, 96); g.stroke();
    g.beginPath(); g.moveTo(-58, -96); g.lineTo(-58, 20); g.stroke();
    g.beginPath(); g.moveTo(58, -96); g.lineTo(58, 20); g.stroke();
    g.beginPath(); g.moveTo(-58, 20); g.quadraticCurveTo(0, 78, 58, 20); g.stroke();
    g.beginPath(); g.moveTo(-30, -60); g.lineTo(0, -112); g.lineTo(30, -60); g.stroke();
    /* bottom banner */
    g.fillStyle = '#FBE122'; rr(g, -132, 112, 264, 58, 12); g.fill();
    g.fillStyle = '#DA291C'; g.font = '900 40px Arial, sans-serif'; g.fillText('UNITED', 0, 142);
  }
