import { Application, Container, Graphics, Text, TextStyle, FillGradient } from 'pixi.js';
import { W, H, clamp01, remap, easeOutExpo, easeOutCubic, easeInOutCubic, easeOutBack, rng, expose } from '../../shared/scene.js';

const app = new Application();

async function boot() {
  await document.fonts.load("400 340px 'Lalezar'");
  await document.fonts.load("900 108px 'Cairo'");
  await document.fonts.load("700 34px 'Cairo'");
  await document.fonts.ready;
  await app.init({ width: W, height: H, backgroundAlpha: 0, antialias: true, preserveDrawingBuffer: true });
  document.getElementById('stage').appendChild(app.canvas);

  const bg = new Graphics();
  bg.rect(0, 0, W, H).fill({ color: 0x0b0504 });
  for (let i = 14; i >= 1; i--) bg.circle(W / 2, H * 0.4, i * 70).fill({ color: 0x5a2414, alpha: 0.035 });
  app.stage.addChild(bg);

  const glow = new Graphics();
  for (let i = 10; i >= 1; i--) glow.circle(0, 0, i * 48).fill({ color: 0xd98a4a, alpha: 0.045 });
  glow.x = W / 2; glow.y = 940; glow.alpha = 0;
  app.stage.addChild(glow);

  const streak = new Graphics();
  streak.rect(-230, -1250, 460, 2500).fill({ color: 0xf3c07a, alpha: 0.18 });
  streak.rotation = (24 * Math.PI) / 180;
  streak.y = H / 2 - 200; streak.alpha = 0;
  app.stage.addChild(streak);

  const r = rng(7);
  const dots = [];
  for (let i = 0; i < 16; i++) {
    const g = new Graphics();
    const s = 4 + r() * 9;
    g.circle(0, 0, s / 2).fill({ color: 0xf3c07a, alpha: 0.9 });
    g.x = 80 + r() * 920; g.y = r() * H;
    app.stage.addChild(g);
    dots.push({ g, y: g.y, baseX: g.x, v: 14 + r() * 36, ph: r() * 6.28, sw: 0.6 + r() * 1.4 });
  }

  // Scene A
  const sA = new Container();
  sA.pivot.set(W / 2, 860); sA.position.set(W / 2, 860);
  const w1 = new Text({ text: 'فَخْم', style: new TextStyle({ fontFamily: 'Lalezar', fontSize: 340, fill: 0xf6e7d3, letterSpacing: 2, dropShadow: { color: 0x000000, alpha: 0.55, blur: 26, distance: 16, angle: Math.PI / 2 } }) });
  w1.anchor.set(0.5); w1.x = W / 2; w1.y = 800;
  const rule = new Graphics();
  const w2 = new Text({ text: 'بالكود', style: new TextStyle({ fontFamily: 'Cairo', fontWeight: '900', fontSize: 108, fill: 0xe8b47c, letterSpacing: 8 }) });
  w2.anchor.set(0.5); w2.x = W / 2; w2.y = 1105;
  const cap = new Text({ text: 'MOTION GRAPHICS TEST · 2027', style: new TextStyle({ fontFamily: 'Cairo', fontWeight: '700', fontSize: 34, fill: 0xa67c5b, letterSpacing: 10 }) });
  cap.anchor.set(0.5); cap.x = W / 2; cap.y = 1215;
  sA.addChild(w1, rule, w2, cap);
  app.stage.addChild(sA);

  // Scene B
  const sB = new Container();
  const grad = new FillGradient({ start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, colorStops: [{ offset: 0, color: 0xf3c07a }, { offset: 0.5, color: 0xfff3d8 }, { offset: 1, color: 0xb3521f }] });
  const w3 = new Text({ text: 'موشن', style: new TextStyle({ fontFamily: 'Lalezar', fontSize: 310, fill: grad, letterSpacing: 2 }) });
  w3.anchor.set(0.5); w3.x = W / 2; w3.y = 790;
  const w4 = new Text({ text: 'فَخْم', style: new TextStyle({ fontFamily: 'Lalezar', fontSize: 310, fill: 0xf6e7d3, letterSpacing: 2, dropShadow: { color: 0x000000, alpha: 0.55, blur: 26, distance: 16, angle: Math.PI / 2 } }) });
  w4.anchor.set(0.5); w4.x = W / 2; w4.y = 1090;
  const cap2 = new Text({ text: 'MOTION TEST', style: new TextStyle({ fontFamily: 'Cairo', fontWeight: '700', fontSize: 34, fill: 0xa67c5b, letterSpacing: 10 }) });
  cap2.anchor.set(0.5); cap2.x = W / 2; cap2.y = 1290;
  const corners = new Graphics();
  const L = 120, m = 120;
  corners.moveTo(m + L, 270).lineTo(m, 270).lineTo(m, 270 + L);
  corners.moveTo(W - m - L, 270).lineTo(W - m, 270).lineTo(W - m, 270 + L);
  corners.moveTo(m + L, H - 270).lineTo(m, H - 270).lineTo(m, H - 270 - L);
  corners.moveTo(W - m - L, H - 270).lineTo(W - m, H - 270).lineTo(W - m, H - 270 - L);
  corners.stroke({ width: 6, color: 0xf3c07a, alpha: 0.85 });
  corners.pivot.set(W / 2, H / 2); corners.position.set(W / 2, H / 2);
  sB.addChild(corners, w3, w4, cap2);
  sB.visible = false;
  app.stage.addChild(sB);

  // Wipe
  const wipeGrad = new FillGradient({ start: { x: 0, y: 0 }, end: { x: 1, y: 0 }, colorStops: [{ offset: 0, color: 0x2a0f0a }, { offset: 0.45, color: 0x7a1f1f }, { offset: 0.55, color: 0xd98a4a }, { offset: 1, color: 0x2a0f0a }] });
  const wipe = new Graphics();
  wipe.rect(0, -300, 1200, 2520).fill(wipeGrad);
  wipe.x = -1250;
  app.stage.addChild(wipe);

  function draw(t) {
    const sp = remap(t, 0, 0.95);
    streak.alpha = sp <= 0 || sp >= 1 ? 0 : 0.95 * Math.sin(Math.PI * sp);
    streak.x = -700 + easeInOutCubic(sp) * 2100;

    const p1 = easeOutExpo(remap(t, 0.12, 1.02));
    w1.alpha = clamp01(remap(t, 0.12, 0.55));
    w1.y = 800 + (1 - p1) * 420;

    const pr = easeOutCubic(remap(t, 0.72, 1.32));
    rule.clear().roundRect(W / 2 - 310 * pr, 1000, 620 * pr, 8, 4).fill(0xd98a4a);

    const p2 = easeOutExpo(remap(t, 0.95, 1.85));
    w2.alpha = clamp01(remap(t, 0.95, 1.4));
    w2.y = 1105 + (1 - p2) * 70;
    cap.alpha = clamp01(remap(t, 1.45, 2.1));

    const po = remap(t, 2.32, 2.72);
    sA.alpha = 1 - po; sA.scale.set(1 + 0.06 * po);

    let wx;
    if (t < 2.36) wx = -1250;
    else if (t < 2.70) wx = -1250 + 1250 * easeInOutCubic(remap(t, 2.36, 2.70));
    else if (t < 3.06) wx = 1260 * easeInOutCubic(remap(t, 2.70, 3.06));
    else wx = 1260;
    wipe.x = wx;

    sB.visible = t >= 2.66;
    const p3 = easeOutExpo(remap(t, 2.95, 3.70));
    w3.alpha = clamp01(remap(t, 2.95, 3.4));
    w3.y = 790 + (1 - p3) * 130;
    const p4 = easeOutExpo(remap(t, 3.12, 3.87));
    w4.alpha = clamp01(remap(t, 3.12, 3.57));
    w4.x = W / 2 + (1 - p4) * 190;
    const pc = easeOutBack(remap(t, 3.02, 3.55));
    corners.alpha = clamp01(remap(t, 3.02, 3.3));
    corners.scale.set(0.4 + 0.6 * pc);
    cap2.alpha = clamp01(remap(t, 3.7, 4.3));
    glow.alpha = Math.min(1, remap(t, 3.0, 3.8)) * 0.95;
    glow.scale.set(0.7 + 0.45 * easeInOutCubic(remap(t, 3.0, 4.1)));

    for (const d of dots) {
      let y = d.y - t * d.v;
      y = ((y % 2000) + 2000) % 2000 - 40;
      d.g.y = y;
      d.g.x = d.baseX + Math.sin(t * d.sw + d.ph) * 18;
      d.g.alpha = 0.18 + 0.55 * Math.pow(Math.sin(t * d.sw * 1.4 + d.ph) * 0.5 + 0.5, 2);
    }
    app.renderer.render(app.stage);
  }
  expose(draw);
}
boot();
