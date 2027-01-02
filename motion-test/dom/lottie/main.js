import lottie from 'lottie-web';
import { W, H, clamp01, remap, easeOutExpo, easeInOutCubic, easeOutBack, expose } from '../../shared/scene.js';

const EZ = { i: { x: [0.6], y: [1] }, o: { x: [0.4], y: [0] } };
const LZ = { i: { x: [0.5], y: [0.5] }, o: { x: [0.5], y: [0.5] } };

function rectLayer(ind, nm, pos, size, color, extra) {
  return {
    ddd: 0, ind, ty: 4, nm, sr: 1, ao: 0, ip: 0, op: 150, st: 0, bm: 0,
    ks: Object.assign({
      o: { a: 0, k: 100 }, r: { a: 0, k: 0 }, a: { a: 0, k: [0, 0, 0] },
      p: { a: 0, k: pos }, s: { a: 0, k: [100, 100, 100] }
    }, extra || {}),
    shapes: [{
      ty: 'gr', nm: 'g', it: [
        { ty: 'rc', d: 1, s: { a: 0, k: size }, p: { a: 0, k: [0, 0] }, r: { a: 0, k: 0 }, nm: 'rect' },
        { ty: 'fl', c: { a: 0, k: color }, o: { a: 0, k: 100 }, r: 1, bm: 0, nm: 'fill' },
        { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 }, sk: { a: 0, k: 0 }, sa: { a: 0, k: 0 }, nm: 'tr' }
      ]
    }]
  };
}

function dotLayer(ind, x, y, s) {
  return {
    ddd: 0, ind, ty: 4, nm: 'dot' + ind, sr: 1, ao: 0, ip: 0, op: 150, st: 0, bm: 0,
    ks: {
      o: { a: 0, k: 55 }, r: { a: 0, k: 0 }, a: { a: 0, k: [0, 0, 0] },
      p: { a: 1, k: [
        { t: 0, s: [x, y, 0], i: LZ.i, o: LZ.o },
        { t: 150, s: [x + 40, y - 280, 0] }
      ] },
      s: { a: 0, k: [100, 100, 100] }
    },
    shapes: [{
      ty: 'gr', nm: 'g', it: [
        { ty: 'el', d: 1, s: { a: 0, k: [s, s] }, p: { a: 0, k: [0, 0] }, nm: 'el' },
        { ty: 'fl', c: { a: 0, k: [0.95, 0.75, 0.48, 1] }, o: { a: 0, k: 100 }, r: 1, bm: 0, nm: 'fill' },
        { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 }, nm: 'tr' }
      ]
    }]
  };
}

const DATA = {
  v: '5.7.4', fr: 30, ip: 0, op: 150, w: W, h: H, nm: 'motion-test', ddd: 0, assets: [],
  layers: [
    rectLayer(1, 'wipe', { a: 1, k: [
      { t: 70, s: [-1450, 960, 0], i: EZ.i, o: EZ.o },
      { t: 82, s: [0, 960, 0], i: EZ.i, o: EZ.o },
      { t: 84, s: [0, 960, 0], i: EZ.i, o: EZ.o },
      { t: 96, s: [1450, 960, 0] }
    ] }, [1800, 3200], [0.55, 0.16, 0.12, 1], { r: { a: 0, k: 22 } }),
    rectLayer(2, 'rule', [540, 1000, 0], [620, 8], [0.85, 0.54, 0.29, 1], {
      s: { a: 1, k: [
        { t: 21, s: [0, 100, 100], i: EZ.i, o: EZ.o },
        { t: 40, s: [100, 100, 100] }
      ] }
    }),
    {
      ddd: 0, ind: 3, ty: 4, nm: 'ring', sr: 1, ao: 0, ip: 88, op: 150, st: 0, bm: 0,
      ks: {
        o: { a: 1, k: [
          { t: 88, s: [0], i: EZ.i, o: EZ.o },
          { t: 104, s: [55] }
        ] },
        r: { a: 0, k: 0 }, a: { a: 0, k: [0, 0, 0] }, p: { a: 0, k: [540, 940, 0] },
        s: { a: 1, k: [
          { t: 88, s: [40, 40, 100], i: EZ.i, o: EZ.o },
          { t: 120, s: [115, 115, 100] }
        ] }
      },
      shapes: [{
        ty: 'gr', nm: 'g', it: [
          { ty: 'el', d: 1, p: { a: 0, k: [0, 0] }, s: { a: 0, k: [620, 620] }, nm: 'el' },
          { ty: 'st', c: { a: 0, k: [0.95, 0.75, 0.48, 1] }, o: { a: 0, k: 100 }, w: { a: 0, k: 6 }, lc: 2, lj: 2, bm: 0, nm: 'st' },
          { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 }, nm: 'tr' }
        ]
      }]
    },
    dotLayer(4, 180, 1500, 12),
    dotLayer(5, 860, 1250, 16),
    dotLayer(6, 360, 700, 10),
    dotLayer(7, 760, 300, 14),
    dotLayer(8, 520, 1750, 9)
  ]
};

const q = s => document.querySelector(s);
const qa = s => [...document.querySelectorAll(s)];

function boot() {
  let started = false;
  const anim = lottie.loadAnimation({
    container: q('#lottie'), renderer: 'svg', loop: false, autoplay: false,
    animationData: DATA, rendererSettings: { preserveAspectRatio: 'xMidYMid meet', progressiveLoad: false }
  });
  anim.addEventListener('DOMLoaded', () => { if (!started) { started = true; init(); } });
  setTimeout(() => { if (!started) { started = true; init(); } }, 2500);

  function init() {
    const w1 = q('#w1'), w2 = q('#w2'), cap = q('#cap'), sA = q('#sceneA'), sB = q('#sceneB');
    const w3 = q('#w3'), w4 = q('#w4'), cap2 = q('#cap2'), halo = q('#halo'), frames = qa('.frame');

    function draw(t) {
      try { anim.goToAndStop(Math.max(0, Math.min(149.5, t * 30)), true); } catch (e) {}
      const p1 = easeOutExpo(remap(t, 0.12, 1.02));
      w1.style.opacity = clamp01(remap(t, 0.12, 0.55)).toFixed(3);
      w1.style.transform = 'translateY(' + ((1 - p1) * 120).toFixed(2) + '%)';
      const p2 = easeOutExpo(remap(t, 0.95, 1.85));
      w2.style.opacity = clamp01(remap(t, 0.95, 1.4)).toFixed(3);
      w2.style.transform = 'translateY(' + ((1 - p2) * 70).toFixed(2) + 'px)';
      cap.style.opacity = clamp01(remap(t, 1.45, 2.1)).toFixed(3);
      const po = remap(t, 2.32, 2.72);
      sA.style.opacity = (1 - po).toFixed(3);
      sA.style.transform = 'scale(' + (1 + 0.06 * po).toFixed(4) + ')';
      sB.style.opacity = t >= 2.66 ? 1 : 0;
      const p3 = easeOutExpo(remap(t, 2.95, 3.70));
      w3.style.opacity = clamp01(remap(t, 2.95, 3.4)).toFixed(3);
      w3.style.transform = 'translateY(' + ((1 - p3) * 130).toFixed(2) + 'px)';
      const p4 = easeOutExpo(remap(t, 3.12, 3.87));
      w4.style.opacity = clamp01(remap(t, 3.12, 3.57)).toFixed(3);
      w4.style.transform = 'translateX(' + ((1 - p4) * 190).toFixed(2) + 'px)';
      const pc = easeOutBack(remap(t, 3.02, 3.55));
      frames.forEach((f, i) => {
        f.style.opacity = clamp01(remap(t, 3.02 + i * 0.06, 3.3 + i * 0.06)).toFixed(3);
        f.style.transform = 'scale(' + (0.4 + 0.6 * pc).toFixed(3) + ')';
      });
      halo.style.opacity = (Math.min(1, remap(t, 3.0, 3.8)) * 0.9).toFixed(3);
      halo.style.transform = 'scale(' + (0.7 + 0.45 * easeInOutCubic(remap(t, 3.0, 4.1))).toFixed(3) + ')';
      cap2.style.opacity = clamp01(remap(t, 3.7, 4.3)).toFixed(3);
    }
    expose(draw);
  }
}
boot();
