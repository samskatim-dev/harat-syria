import Typed from 'typed.js';
import { initStage, updateParticles } from '../../shared/scene.js';

const { dots } = initStage();
const q = s => document.querySelector(s);
const qa = s => [...document.querySelectorAll(s)];
function st(el, props) { Object.assign(el.style, props); }

async function boot() {
  await document.fonts.load("400 340px 'Lalezar'");
  await document.fonts.load("900 108px 'Cairo'");
  await document.fonts.load("700 34px 'Cairo'");
  await document.fonts.ready;

  const w1 = q('#w1'), w2 = q('#w2'), rule = q('#rule'), wipe = q('#wipe1'), sB = q('#sceneB');
  st(w1, { transform: 'translateY(0)', opacity: '1', minHeight: '360px' });
  st(w2, { transform: 'translateY(0)', letterSpacing: '8px', minHeight: '130px', transition: 'opacity .5s' });

  const t0 = performance.now();
  (function loop() {
    updateParticles(dots, (performance.now() - t0) / 1000);
    requestAnimationFrame(loop);
  })();

  new Typed('#w1', { strings: ['فَخْم'], typeSpeed: 170, startDelay: 250, showCursor: true, cursorChar: '▌' });
  setTimeout(() => { st(rule, { width: '620px', transition: 'width .5s' }); st(w2, { opacity: '1' }); new Typed('#w2', { strings: ['بالكود'], typeSpeed: 150, showCursor: false, startDelay: 100 }); }, 1150);
  setTimeout(() => { st(q('#cap'), { opacity: '1', transition: 'opacity .5s' }); }, 1650);
  setTimeout(() => { st(q('#sceneA'), { opacity: '0', transform: 'scale(1.06)', transition: 'all .4s' }); wipe.style.transition = 'transform .34s cubic-bezier(.65,0,.35,1)'; wipe.style.transform = 'translateX(0)'; }, 2450);
  setTimeout(() => { sB.style.opacity = '1'; }, 2700);
  setTimeout(() => { wipe.style.transform = 'translateX(1260px)'; }, 2780);
  setTimeout(() => {
    qa('.frame').forEach((f, i) => setTimeout(() => st(f, { opacity: '1', transform: 'scale(1)', transition: 'all .45s' }), i * 80));
    st(q('#halo'), { opacity: '.95', transform: 'scale(1.15)', transition: 'all 1.1s' });
    st(q('#w3'), { opacity: '1', transform: 'translateY(0)', transition: 'all .7s' });
  }, 3050);
  setTimeout(() => { st(q('#w4'), { opacity: '1', transform: 'translateX(0)', transition: 'all .7s' }); }, 3200);
  setTimeout(() => { st(q('#cap2'), { opacity: '1', transition: 'opacity .5s' }); }, 3700);

  window.__ready = true;
}
boot();
