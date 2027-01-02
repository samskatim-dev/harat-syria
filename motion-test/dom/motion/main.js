import { animate, stagger } from 'motion';
import { initStage, updateParticles, expose } from '../../shared/scene.js';

const { dots } = initStage();
const q = s => document.querySelector(s);
const qa = s => [...document.querySelectorAll(s)];

async function boot() {
  await document.fonts.load("400 340px 'Lalezar'");
  await document.fonts.load("900 108px 'Cairo'");
  await document.fonts.load("700 34px 'Cairo'");
  await document.fonts.ready;

  const cap = q('#cap');
  const text = cap.textContent;
  cap.textContent = '';
  for (const ch of text) {
    const s = document.createElement('span');
    s.className = 'ch'; s.style.display = 'inline-block';
    s.textContent = ch === ' ' ? '\u00A0' : ch;
    cap.appendChild(s);
  }

  const E = [0.16, 1, 0.3, 1];
  const list = [];
  const A = (sel, kf, opts) => { list.push(animate(sel, kf, Object.assign({ autoplay: false, ease: E }, opts || {}))); };

  A('#streak', { x: [0, 2000], opacity: [0, 0.95, 0] }, { duration: 1.1, times: [0, 0.72, 1] });
  A('#w1', { y: ['120%', '0%'], opacity: [0, 1] }, { duration: 0.9, delay: 0.12 });
  A('#rule', { width: [0, 620] }, { duration: 0.6, delay: 0.72 });
  A('#w2', { y: [70, 0], opacity: [0, 1], letterSpacing: ['36px', '8px'] }, { duration: 0.9, delay: 0.95 });
  A(qa('.ch'), { opacity: [0, 1], y: [26, 0], rotateX: [-70, 0] }, { duration: 0.5, delay: stagger(0.026, { startDelay: 1.45 }) });
  A('#sceneA', { opacity: 0, scale: 1.06 }, { duration: 0.4, delay: 2.32, ease: [0.5, 0, 0.9, 0.4] });
  A('#wipe1', { x: [-1250, 0, 0, 1260] }, { duration: 0.7, delay: 2.36, times: [0, 0.48, 0.51, 1], ease: [0.65, 0, 0.35, 1] });
  A('#sceneB', { opacity: [0, 1] }, { duration: 0.01, delay: 2.66 });
  qa('.frame').forEach((el, i) => A(el, { opacity: [0, 1], scale: [0.4, 1] }, { duration: 0.45, delay: 3.02 + i * 0.08 }));
  A('#halo', { opacity: [0, 1], scale: [0.7, 1.15] }, { duration: 1.1, delay: 3.0, ease: 'easeInOut' });
  A('#w3', { opacity: [0, 1], y: [130, 0] }, { duration: 0.75, delay: 2.95 });
  A('#w4', { opacity: [0, 1], x: [190, 0] }, { duration: 0.75, delay: 3.12 });
  A('#cap2', { opacity: [0, 1] }, { duration: 0.6, delay: 3.7 });
  A('.gold', { backgroundPosition: ['0% 50%', '-200% 50%'] }, { duration: 1.3, delay: 3.3, ease: 'easeInOut' });

  expose(t => { for (const a of list) { try { a.time = t; } catch (e) {} } updateParticles(dots, t); });
}
boot();
