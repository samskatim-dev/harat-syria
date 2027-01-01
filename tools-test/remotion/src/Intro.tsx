import React from 'react';
import {AbsoluteFill, continueRender, delayRender, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';

const fontCss = `@font-face { font-family: 'Amiri'; src: url('${staticFile('Amiri-Bold.ttf')}') format('truetype'); font-weight: 700; font-style: normal; }`;
const fontHandle = delayRender('load Amiri');
document.fonts
  .load("700 104px 'Amiri'")
  .then(() => document.fonts.ready)
  .then(() => continueRender(fontHandle))
  .catch(() => continueRender(fontHandle));

export const Intro: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const pop = spring({frame, fps, config: {damping: 12}});
  const rot = interpolate(frame, [0, 150], [0, 360]);
  const line = interpolate(frame, [20, 130], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill
      style={{
        background: 'linear-gradient(160deg,#07101f 0%,#12234d 60%,#0b1220 100%)',
        fontFamily: "'Amiri', sans-serif",
      }}
    >
      <style>{fontCss}</style>
      <div
        style={{
          position: 'absolute',
          top: 240,
          width: '100%',
          textAlign: 'center',
          color: '#ffffff',
          fontSize: 104,
          fontWeight: 700,
          opacity: interpolate(frame, [0, 20], [0, 1], {extrapolateRight: 'clamp'}),
        }}
      >
        أهلاً من Remotion
      </div>
      <div style={{position: 'absolute', top: 420, width: '100%', textAlign: 'center', color: '#93c5fd', fontSize: 54}}>
        React + Spring + Interpolate
      </div>
      <div
        style={{
          position: 'absolute',
          top: 720,
          left: 350,
          width: 380,
          height: 380,
          borderRadius: 80,
          background: 'linear-gradient(135deg,#0ea5e9,#22d3ee)',
          transform: `rotate(${rot}deg) scale(${pop})`,
        }}
      />
      <div style={{position: 'absolute', top: 1220, left: 120, height: 22, width: 840 * line, background: '#f59e0b', borderRadius: 11}} />
      <div style={{position: 'absolute', top: 1280, width: '100%', textAlign: 'center', color: '#e2e8f0', fontSize: 46}}>
        150 frames · 30 fps · 5s
      </div>
    </AbsoluteFill>
  );
};
