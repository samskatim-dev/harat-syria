import React from 'react';
import {AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';

const fontCss = `
@font-face { font-family: 'Lalezar'; src: url('${staticFile('fonts/lalezar-arabic.woff2')}') format('woff2'); font-weight: 400; font-display: block; }
@font-face { font-family: 'Cairo'; src: url('${staticFile('fonts/cairo-arabic-700.woff2')}') format('woff2'); font-weight: 700; font-display: block; }
@font-face { font-family: 'Cairo'; src: url('${staticFile('fonts/cairo-arabic-900.woff2')}') format('woff2'); font-weight: 900; font-display: block; }
`;
const handle = delayRender('fonts');
Promise.all([
  document.fonts.load("400 340px 'Lalezar'"),
  document.fonts.load("900 108px 'Cairo'"),
  document.fonts.load("700 34px 'Cairo'"),
]).then(() => document.fonts.ready).then(() => continueRender(handle)).catch(() => continueRender(handle));

const cl = (x: number) => Math.max(0, Math.min(1, x));
const remap = (t: number, a: number, b: number) => cl((t - a) / (b - a));
const outExpo = (x: number) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));
const outCubic = (x: number) => 1 - Math.pow(1 - x, 3);
const inOutCubic = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const outBack = (x: number) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };

export const Intro: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  const sp = remap(t, 0, 0.95);
  const streakOp = sp <= 0 || sp >= 1 ? 0 : 0.95 * Math.sin(Math.PI * sp);
  const streakX = -700 + inOutCubic(sp) * 2100;

  const p1 = outExpo(remap(t, 0.12, 1.02));
  const w1Op = cl(remap(t, 0.12, 0.55));
  const w1Y = (1 - p1) * 120;
  const pr = outCubic(remap(t, 0.72, 1.32));
  const p2 = outExpo(remap(t, 0.95, 1.85));
  const w2Op = cl(remap(t, 0.95, 1.4));
  const w2Y = (1 - p2) * 70;
  const capOp = cl(remap(t, 1.45, 2.1));
  const po = remap(t, 2.32, 2.72);

  let wx: number;
  if (t < 2.36) wx = -1250;
  else if (t < 2.70) wx = -1250 + 1250 * inOutCubic(remap(t, 2.36, 2.70));
  else if (t < 3.06) wx = 1260 * inOutCubic(remap(t, 2.70, 3.06));
  else wx = 1260;

  const p3 = outExpo(remap(t, 2.95, 3.70));
  const p4 = outExpo(remap(t, 3.12, 3.87));
  const pc = outBack(remap(t, 3.02, 3.55));

  const corners: any[] = [
    {left: 120, top: 270, borderLeft: 'none', borderBottom: 'none'},
    {left: 840, top: 270, borderRight: 'none', borderBottom: 'none'},
    {left: 120, top: 1530, borderLeft: 'none', borderTop: 'none'},
    {left: 840, top: 1530, borderRight: 'none', borderTop: 'none'},
  ];

  return (
    <AbsoluteFill style={{background: 'radial-gradient(900px 1100px at 50% 38%, #2a130b 0%, #150906 45%, #080403 78%, #050202 100%)', fontFamily: "'Cairo', sans-serif", overflow: 'hidden'}}>
      <style>{fontCss}</style>
      <div style={{position: 'absolute', left: '50%', top: '40%', width: 1500, height: 1500, marginLeft: -750, marginTop: -750, borderRadius: '50%', background: 'radial-gradient(circle, rgba(217,138,74,.24), rgba(138,36,36,.10) 45%, rgba(0,0,0,0) 70%)'}} />

      <div style={{position: 'absolute', top: -240, left: -740, width: 460, height: 2500, transform: `translateX(${streakX}px) rotate(24deg)`, background: 'linear-gradient(90deg, rgba(243,192,122,0), rgba(243,192,122,.34) 50%, rgba(243,192,122,0))', filter: 'blur(8px)', opacity: streakOp}} />

      <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', opacity: 1 - po, transform: `scale(${1 + 0.06 * po})`}}>
        <div style={{overflow: 'hidden', padding: '0 30px'}}>
          <h1 style={{margin: 0, fontFamily: "'Lalezar'", fontWeight: 400, fontSize: 340, lineHeight: 1.05, color: '#f6e7d3', letterSpacing: 2, paddingTop: 50, opacity: w1Op, transform: `translateY(${w1Y}%)`}}>فَخْم</h1>
        </div>
        <div style={{height: 8, width: 620 * pr, borderRadius: 4, marginBottom: 34, background: 'linear-gradient(90deg,#8a2424,#d98a4a,#f3c07a,#d98a4a,#8a2424)'}} />
        <div style={{fontFamily: "'Cairo'", fontWeight: 900, fontSize: 108, color: '#e8b47c', letterSpacing: 8, opacity: w2Op, transform: `translateY(${w2Y}px)`}}>بالكود</div>
        <div style={{fontFamily: "'Cairo'", fontWeight: 700, fontSize: 34, letterSpacing: 10, color: '#a67c5b', marginTop: 46, opacity: capOp, direction: 'ltr'}}>MOTION GRAPHICS TEST · 2027</div>
      </div>

      <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', opacity: t >= 2.66 ? 1 : 0}}>
        {corners.map((c, i) => (
          <div key={i} style={{position: 'absolute', width: 120, height: 120, border: '6px solid rgba(243,192,122,.85)', ...c, opacity: cl(remap(t, 3.02 + i * 0.06, 3.3 + i * 0.06)), transform: `scale(${0.4 + 0.6 * pc})`}} />
        ))}
        <div style={{position: 'absolute', left: '50%', top: '50%', width: 1000, height: 1000, marginLeft: -500, marginTop: -500, borderRadius: '50%', background: 'radial-gradient(circle, rgba(243,192,122,.30), rgba(217,138,74,.08) 45%, rgba(0,0,0,0) 70%)', opacity: Math.min(1, remap(t, 3.0, 3.8)) * 0.9, transform: `scale(${0.7 + 0.45 * inOutCubic(remap(t, 3.0, 4.1))})`}} />
        <div style={{fontFamily: "'Lalezar'", fontSize: 310, lineHeight: 1.02, letterSpacing: 2, paddingTop: 44, background: 'linear-gradient(100deg,#8a5a2b 0%,#f3c07a 30%,#fff3d8 45%,#d98a4a 60%,#8a5a2b 100%)', backgroundSize: '300% 100%', backgroundPosition: `${-200 * cl(remap(t, 3.3, 4.6))}% 50%`, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', opacity: cl(remap(t, 2.95, 3.4)), transform: `translateY(${(1 - p3) * 130}px)`}}>موشن</div>
        <div style={{fontFamily: "'Lalezar'", fontSize: 310, lineHeight: 1.02, letterSpacing: 2, paddingTop: 44, color: '#f6e7d3', textShadow: '0 20px 70px rgba(0,0,0,.65), 0 0 80px rgba(217,138,74,.32)', opacity: cl(remap(t, 3.12, 3.57)), transform: `translateX(${(1 - p4) * 190}px)`}}>فَخْم</div>
        <div style={{fontFamily: "'Cairo'", fontWeight: 700, fontSize: 34, letterSpacing: 10, color: '#a67c5b', marginTop: 46, opacity: cl(remap(t, 3.7, 4.3)), direction: 'ltr'}}>MOTION TEST</div>
      </div>

      <div style={{position: 'absolute', top: -300, left: 0, width: 1200, height: 2520, zIndex: 50, transform: `translateX(${wx}px)`, background: 'linear-gradient(90deg,#2a0f0a,#7a1f1f 40%,#d98a4a 55%,#7a1f1f 70%,#2a0f0a)'}} />
    </AbsoluteFill>
  );
};
