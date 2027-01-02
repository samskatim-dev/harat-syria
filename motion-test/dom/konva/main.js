import Konva from 'konva';
import { W, H, clamp01, remap, easeOutExpo, easeOutCubic, easeInOutCubic, easeOutBack, rng, expose } from '../../shared/scene.js';

async function boot() {
  await document.fonts.load("400 340px 'Lalezar'");
  await document.fonts.load("900 108px 'Cairo'");
  await document.fonts.load("700 34px 'Cairo'");
  await document.fonts.ready;

  const stage = new Konva.Stage({ container: 'stage', width: W, height: H });
  const layer = new Konva.Layer();
  stage.add(layer);

  layer.add(new Konva.Rect({
    x: 0, y: 0, width: W, height: H,
    fillRadialGradientStartPoint: { x: W / 2, y: 760 }, fillRadialGradientStartRadius: 0,
    fillRadialGradientEndPoint: { x: W / 2, y: 760 }, fillRadialGradientEndRadius: 1150,
    fillRadialGradientColorStops: [0, '#2a130b', 0.45, '#150906', 0.8, '#080403', 1, '#050202']
  }));

  const streak = new Konva.Rect({ x: -740, y: -240, width: 460, height: 2500, rotation: 24, opacity: 0,
    fillLinearGradientStartPoint: { x: 0, y: 0 }, fillLinearGradientEndPoint: { x: 460, y: 0 },
    fillLinearGradientColorStops: [0, 'rgba(243,192,122,0)', 0.5, 'rgba(243,192,122,0.34)', 1, 'rgba(243,192,122,0)'] });
  layer.add(streak);

  const r = rng(7);
  const dots = [];
  for (let i = 0; i < 16; i++) {
    const s = 4 + r() * 9;
    const c = new Konva.Circle({ x: 80 + r() * 920, y: r() * H, radius: s / 2, fill: '#f3c07a', opacity: 0, shadowColor: '#f3c07a', shadowBlur: 12 });
    layer.add(c);
    dots.push({ c, y: c.y(), baseX: c.x(), v: 14 + r() * 36, ph: r() * 6.28, sw: 0.6 + r() * 1.4 });
  }

  const mk = o => { const t = new Konva.Text(o); t.offsetX(t.width() / 2); t.offsetY(t.height() / 2); return t; };

  // Scene A
  const grpA = new Konva.Group();
  const w1 = mk({ text: 'فَخْم', fontFamily: 'Lalezar', fontSize: 340, fill: '#f6e7d3', x: W / 2, y: 800, opacity: 0, shadowColor: '#000', shadowBlur: 30, shadowOpacity: 0.6, shadowOffsetY: 18 });
  const rule = new Konva.Rect({ x: W / 2, y: 1000, width: 0, height: 8, fill: '#d98a4a', cornerRadius: 4 });
  const w2 = mk({ text: 'بالكود', fontFamily: 'Cairo', fontStyle: '900', fontSize: 108, fill: '#e8b47c', x: W / 2, y: 1105, opacity: 0 });
  const cap = mk({ text: 'MOTION GRAPHICS TEST · 2027', fontFamily: 'Cairo', fontStyle: '700', fontSize: 34, fill: '#a67c5b', x: W / 2, y: 1215, opacity: 0 });
  grpA.add(w1, rule, w2, cap);
  layer.add(grpA);

  // Scene B
  const grpB = new Konva.Group({ visible: false });
  const halo = new Konva.Circle({ x: W / 2, y: 940, radius: 500, opacity: 0,
    fillRadialGradientStartPoint: { x: 0, y: 0 }, fillRadialGradientStartRadius: 0,
    fillRadialGradientEndPoint: { x: 0, y: 0 }, fillRadialGradientEndRadius: 500,
    fillRadialGradientColorStops: [0, 'rgba(243,192,122,0.30)', 0.45, 'rgba(217,138,74,0.08)', 1, 'rgba(0,0,0,0)'] });
  const cornerGroup = new Konva.Group();
  const pts = [
    [[240, 270], [120, 270], [120, 390]],
    [[840, 270], [960, 270], [960, 390]],
    [[240, H - 270], [120, H - 270], [120, H - 390]],
    [[840, H - 270], [960, H - 270], [960, H - 390]]
  ];
  for (const p of pts) cornerGroup.add(new Konva.Line({ points: p.flat(), stroke: '#f3c07a', strokeWidth: 6, opacity: 0.85 }));
  const w3 = mk({ text: 'موشن', fontFamily: 'Lalezar', fontSize: 310, x: W / 2, y: 790, opacity: 0,
    fillLinearGradientStartPoint: { x: 0, y: -150 }, fillLinearGradientEndPoint: { x: 0, y: 150 },
    fillLinearGradientColorStops: [0, '#f3c07a', 0.5, '#fff3d8', 1, '#b3521f'] });
  const w4 = mk({ text: 'فَخْم', fontFamily: 'Lalezar', fontSize: 310, fill: '#f6e7d3', x: W / 2, y: 1090, opacity: 0, shadowColor: '#000', shadowBlur: 30, shadowOpacity: 0.6, shadowOffsetY: 18 });
  const cap2 = mk({ text: 'MOTION TEST', fontFamily: 'Cairo', fontStyle: '700', fontSize: 34, fill: '#a67c5b', x: W / 2, y: 1290, opacity: 0 });
  grpB.add(halo, cornerGroup, w3, w4, cap2);
  layer.add(grpB);

  const wipe = new Konva.Rect({ x: -1250, y: -300, width: 1200, height: 2520,
    fillLinearGradientStartPoint: { x: 0, y: 0 }, fillLinearGradientEndPoint: { x: 1200, y: 0 },
    fillLinearGradientColorStops: [0, '#2a0f0a', 0.45, '#7a1f1f', 0.55, '#d98a4a', 1, '#2a0f0a'] });
  layer.add(wipe);

  function draw(t) {
    const sp = remap(t, 0, 0.95);
    streak.opacity(sp <= 0 || sp >= 1 ? 0 : 0.95 * Math.sin(Math.PI * sp));
    streak.x(-740 + easeInOutCubic(sp) * 2100);

    const p1 = easeOutExpo(remap(t, 0.12, 1.02));
    w1.opacity(clamp01(remap(t, 0.12, 0.55)));
    w1.y(800 + (1 - p1) * 420);

    const pr = easeOutCubic(remap(t, 0.72, 1.32));
    rule.width(620 * pr); rule.x(W / 2 - 310 * pr);

    const p2 = easeOutExpo(remap(t, 0.95, 1.85));
    w2.opacity(clamp01(remap(t, 0.95, 1.4)));
    w2.y(1105 + (1 - p2) * 70);
    cap.opacity(clamp01(remap(t, 1.45, 2.1)));

    const po = remap(t, 2.32, 2.72);
    grpA.opacity(1 - po);
    grpA.offset({ x: W / 2, y: 860 }); grpA.position({ x: W / 2, y: 860 });
    grpA.scale({ x: 1 + 0.06 * po, y: 1 + 0.06 * po });

    let wx;
    if (t < 2.36) wx = -1250;
    else if (t < 2.70) wx = -1250 + 1250 * easeInOutCubic(remap(t, 2.36, 2.70));
    else if (t < 3.06) wx = 1260 * easeInOutCubic(remap(t, 2.70, 3.06));
    else wx = 1260;
    wipe.x(wx);

    grpB.visible(t >= 2.66);
    const p3 = easeOutExpo(remap(t, 2.95, 3.70));
    w3.opacity(clamp01(remap(t, 2.95, 3.4)));
    w3.y(790 + (1 - p3) * 130);
    const p4 = easeOutExpo(remap(t, 3.12, 3.87));
    w4.opacity(clamp01(remap(t, 3.12, 3.57)));
    w4.x(W / 2 + (1 - p4) * 190);
    const pc = easeOutBack(remap(t, 3.02, 3.55));
    cornerGroup.opacity(clamp01(remap(t, 3.02, 3.3)));
    cornerGroup.scale({ x: 0.4 + 0.6 * pc, y: 0.4 + 0.6 * pc });
    cornerGroup.offset({ x: W / 2, y: H / 2 }); cornerGroup.position({ x: W / 2, y: H / 2 });
    cap2.opacity(clamp01(remap(t, 3.7, 4.3)));
    halo.opacity(Math.min(1, remap(t, 3.0, 3.8)) * 0.95);
    halo.scale({ x: 0.7 + 0.45 * easeInOutCubic(remap(t, 3.0, 4.1)), y: 0.7 + 0.45 * easeInOutCubic(remap(t, 3.0, 4.1)) });
    halo.offset({ x: 0, y: 0 });

    for (const d of dots) {
      let y = d.y - t * d.v;
      y = ((y % 2000) + 2000) % 2000 - 40;
      d.c.y(y);
      d.c.x(d.baseX + Math.sin(t * d.sw + d.ph) * 18);
      d.c.opacity(0.18 + 0.55 * Math.pow(Math.sin(t * d.sw * 1.4 + d.ph) * 0.5 + 0.5, 2));
    }
    layer.draw();
  }
  expose(draw);
}
boot();
