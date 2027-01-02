import { createTimeline, stagger } from 'animejs';
import { initStage, updateParticles, expose } from '../../shared/scene.js';

const { dots } = initStage();
const cap = document.querySelector('#cap');

async function boot() {
  await document.fonts.load("400 340px 'Lalezar'");
  await document.fonts.load("900 108px 'Cairo'");
  await document.fonts.load("700 34px 'Cairo'");
  await document.fonts.ready;

  const text = cap.textContent;
  cap.textContent = '';
  for (const ch of text) {
    const s = document.createElement('span');
    s.className = 'ch';
    s.style.display = 'inline-block';
    s.textContent = ch === ' ' ? '\u00A0' : ch;
    cap.appendChild(s);
  }

  const tl = createTimeline({ autoplay: false, defaults: { ease: 'outExpo', duration: 800 } });
  tl.add('#streak', { translateX: [0, 2000], opacity: [0, 1], duration: 900, ease: 'inOutQuad' }, 0)
    .add('#streak', { opacity: 0, duration: 250 }, 850)
    .add('#w1', { translateY: ['120%', '0%'], opacity: [0, 1], duration: 900 }, 120)
    .add('#w1', { scale: [1, 1.04], duration: 1700, ease: 'inOutSine' }, 900)
    .add('#rule', { width: [0, 620], duration: 600, ease: 'outCubic' }, 720)
    .add('#w2', { translateY: [70, 0], opacity: [0, 1], letterSpacing: ['36px', '8px'], duration: 900 }, 950)
    .add('.ch', { opacity: [0, 1], translateY: [26, 0], rotateX: [-70, 0], delay: stagger(26), duration: 500, ease: 'outCubic' }, 1450)
    .add('#sceneA', { opacity: 0, scale: 1.06, duration: 400, ease: 'inQuad' }, 2320)
    .add('#wipe1', { translateX: [-1250, 0], duration: 340, ease: 'inOut(3)' }, 2360)
    .add('#sceneB', { opacity: [0, 1], duration: 1, ease: 'linear' }, 2660)
    .add('#wipe1', { translateX: [0, 1260], duration: 340, ease: 'inOut(3)' }, 2720)
    .add('.frame', { opacity: [0, 1], scale: [0.4, 1], delay: stagger(80), duration: 450, ease: 'outBack' }, 3020)
    .add('#halo', { opacity: [0, 1], scale: [0.7, 1.15], duration: 1100, ease: 'inOutSine' }, 3000)
    .add('#w3', { opacity: [0, 1], translateY: [130, 0], duration: 750 }, 2950)
    .add('#w4', { opacity: [0, 1], translateX: [190, 0], duration: 750 }, 3120)
    .add('#cap2', { opacity: [0, 1], duration: 600 }, 3700)
    .add('.gold', { backgroundPosition: ['0% 50%', '-200% 50%'], duration: 1300, ease: 'inOutSine' }, 3300)
    .add('#w3', { scale: [1, 1.05], duration: 1400, ease: 'inOutSine' }, 3900);

  expose(t => { tl.seek(t * 1000); updateParticles(dots, t); });
}
boot();
