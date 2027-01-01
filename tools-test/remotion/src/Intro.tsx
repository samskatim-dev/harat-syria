import React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont} from '@remotion/google-fonts/Cairo';

const {fontFamily} = loadFont('700');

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
        fontFamily,
      }}
    >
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
