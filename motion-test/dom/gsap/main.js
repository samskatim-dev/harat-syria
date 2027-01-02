import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { initStage, updateParticles, expose } from '../../shared/scene.js';

const { dots } = initStage();
const w1 = document.querySelector('#w1');
const w2 = document.querySelector('#w2');
const rule = document.querySelector('#rule');
const cap = document.querySelector('#cap');

async function boot() {
  await document.fonts.load("400 340px 'Lalezar'");
  await document.fonts.load("900 108px 'Cairo'");
  await document.fonts.load("700 34px 'Cairo'");
  await document.fonts.ready;

  const split = SplitText.create(cap, { type: 'chars' });
  gsap.set(cap, { opacity: 1 });
  gsap.set(split.chars, { opacity: 0, y: 26, rotationX: -70 });

  const tl = gsap.timeline({ paused: true, defaults: { ease: 'expo.out' } });
  tl.to('#streak', { x: 2000, opacity: 1, duration: 0.9, ease: 'power2.inOut' }, 0)
    .to('#streak', { opacity: 0, duration: 0.25 }, 0.85)
    .to(w1, { yPercent: 0, opacity: 1, duration: 0.9 }, 0.12)
    .to(w1, { scale: 1.04, duration: 1.7, ease: 'sine.inOut' }, 0.9)
    .to(rule, { width: 620, duration: 0.6, ease: 'power3.out' }, 0.72)
    .to(w2, { y: 0, opacity: 1, letterSpacing: '8px', duration: 0.9 }, 0.95)
    .to(split.chars, { opacity: 1, y: 0, rotationX: 0, stagger: 0.026, duration: 0.5, ease: 'power3.out' }, 1.45)
    .to('#sceneA', { opacity: 0, scale: 1.06, duration: 0.4, ease: 'power2.in' }, 2.32)
    .to('#wipe1', { x: 0, duration: 0.34, ease: 'power3.inOut' }, 2.36)
    .set('#sceneB', { opacity: 1 }, 2.66)
    .to('#wipe1', { x: 1260, duration: 0.34, ease: 'power3.inOut' }, 2.72)
    .fromTo('#c1', { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, duration: 0.45, ease: 'power3.out' }, 3.02)
    .fromTo('#c2', { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, duration: 0.45, ease: 'power3.out' }, 3.1)
    .fromTo('#c3', { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, duration: 0.45, ease: 'power3.out' }, 3.18)
    .fromTo('#c4', { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, duration: 0.45, ease: 'power3.out' }, 3.26)
    .fromTo('#w3', { opacity: 0, y: 130, rotationX: -50 }, { opacity: 1, y: 0, rotationX: 0, duration: 0.75 }, 2.95)
    .fromTo('#w4', { opacity: 0, x: 190 }, { opacity: 1, x: 0, duration: 0.75 }, 3.12)
    .fromTo('#halo', { opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1.15, duration: 1.1, ease: 'sine.inOut' }, 3.0)
    .fromTo('.gold', { backgroundPosition: '0% 50%' }, { backgroundPosition: '-200% 50%', duration: 1.3, ease: 'sine.inOut' }, 3.3)
    .to('#w3', { scale: 1.05, duration: 1.4, ease: 'sine.inOut' }, 3.9)
    .to('#cap2', { opacity: 1, duration: 0.6 }, 3.7);

  expose(t => { tl.seek(t); updateParticles(dots, t); });
}
boot();
