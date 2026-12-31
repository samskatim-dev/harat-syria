// ARENA LIVE v2 — music + SFX synth (live preview and OfflineAudioContext render).
import { DUR, SHOTS, POPS, POP_GAP, popTimes, scoreEvents } from './timeline.js?v=2';

export function scheduleAudio(ctx, dest, t0, fromT, maxDur) {
  const END = (maxDur && maxDur > 0) ? Math.min(maxDur, DUR) : DUR;
  let count = 0;
  const master = ctx.createGain(); master.gain.value = 0.86; master.connect(dest);
  const mus = ctx.createGain(); mus.gain.value = 0.55; mus.connect(master);
  const sfx = ctx.createGain(); sfx.gain.value = 0.80; sfx.connect(master);

  const nlen = Math.floor(ctx.sampleRate * 2.0);
  const nbuf = ctx.createBuffer(1, nlen, ctx.sampleRate);
  { const d = nbuf.getChannelData(0); let s = 987654321; for (let i = 0; i < nlen; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; d[i] = (s / 4294967296) * 2 - 1; } }

  const ok = (t) => (t >= fromT - 0.001) && (t <= END + 0.6 && t >= 0);
  function tone(t, f0, f1, dur, type, gain, dst) {
    if (!ok(t)) return;
    try {
      const at = t0 + t;
      const o = ctx.createOscillator(); o.type = type || 'sine';
      o.frequency.setValueAtTime(Math.max(20, f0), at);
      if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), at + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0004, gain), at + Math.min(0.03, dur * 0.3));
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      o.connect(g); g.connect(dst); o.start(at); o.stop(at + dur + 0.06);
      count++;
    } catch (e) { }
  }
  function noise(t, dur, f0, f1, gain, q, dst, type) {
    if (!ok(t)) return;
    try {
      const at = t0 + t;
      const src = ctx.createBufferSource(); src.buffer = nbuf; src.loop = true;
      const flt = ctx.createBiquadFilter(); flt.type = type || 'bandpass'; flt.Q.value = q || 1;
      flt.frequency.setValueAtTime(Math.max(40, f0), at);
      flt.frequency.exponentialRampToValueAtTime(Math.max(40, f1), at + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0004, gain), at + Math.min(0.09, dur * 0.3));
      g.gain.exponentialRampToValueAtTime(0.001, at + dur);
      src.connect(flt); flt.connect(g); g.connect(dst);
      src.start(at, (t * 0.37) % 1.5); src.stop(at + dur + 0.05);
      count++;
    } catch (e) { }
  }

  // ---- crowd bed (continuous, filtered noise loop) ----
  try {
    const at = t0 + Math.max(fromT, 0);
    const src = ctx.createBufferSource(); src.buffer = nbuf; src.loop = true;
    const flt = ctx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 520; flt.Q.value = 0.5;
    const g = ctx.createGain(); g.gain.value = 0.11;
    src.connect(flt); flt.connect(g); g.connect(sfx);
    src.start(at, 0.2);
    src.stop(t0 + END + 0.4);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.17;
    const lg = ctx.createGain(); lg.gain.value = 0.035;
    lfo.connect(lg); lg.connect(g.gain); lfo.start(at); lfo.stop(t0 + END + 0.4);
  } catch (e) { }

  // ---- music: 126 bpm hype march ----
  const STEP = 60 / 126 / 2; // 8th note
  const CH = [[110, 164.81, 220, 261.63], [87.31, 130.81, 174.61, 220], [130.81, 164.81, 196, 261.63], [98, 146.83, 196, 246.94]];
  const ARP = [0, 2, 3, 2, 1, 3, 2, 0];
  const k0 = Math.max(0, Math.floor(fromT / STEP));
  const k1 = Math.floor(END / STEP);
  for (let k = k0; k <= k1; k++) {
    const t = k * STEP;
    const ch = CH[Math.floor(k / 32) % CH.length];
    if (k % 32 === 0) {
      for (const f of ch) tone(t, f, f, 7.4, 'sawtooth', 0.030, mus);
      tone(t, ch[0] / 2, ch[0] / 2, 7.4, 'sine', 0.10, mus);
    }
    if (k % 2 === 0) tone(t, 66, 40, 0.20, 'sine', 0.30, mus);
    if (k % 8 === 4) noise(t, 0.12, 1900, 900, 0.16, 1.2, mus);
    if (k % 2 === 1) noise(t, 0.045, 8200, 6200, 0.05, 2.5, mus, 'highpass');
    if (k % 4 === 0) tone(t, ch[0] / 2, ch[0] / 2 * 0.985, 0.34, 'sawtooth', 0.11, mus);
    const f = ch[ARP[k % ARP.length]] * 2;
    tone(t, f, f, 0.16, 'triangle', 0.042, mus);
  }

  // ---- SFX ----
  // opening hit
  tone(0.0, 84, 38, 0.9, 'sine', 0.45, sfx);
  noise(0.0, 0.9, 400, 3600, 0.26, 0.7, sfx);
  // shot cuts: whoosh + low thump
  for (let i = 1; i < SHOTS.length; i++) {
    const t = SHOTS[i].s - 0.14;
    noise(t, 0.30, 520, 3400, 0.14, 0.8, sfx);
    noise(t + 0.02, 0.22, 180, 90, 0.15, 1.0, sfx, 'lowpass');
    tone(SHOTS[i].s, 74, 46, 0.18, 'sine', 0.20, sfx);
  }
  // crowd roars
  const ROARS = [0.05, 3.8, 6.4, 12.8, 16.8, 28.8, 30.4, 35.2, 40.0, 48.4, 51.2, 57.2];
  for (const t of ROARS) {
    noise(t, 1.3, 320, 1500, 0.24, 0.6, sfx);
    noise(t, 0.9, 1200, 3200, 0.08, 1.0, sfx);
  }
  noise(54.4, 2.8, 280, 1700, 0.34, 0.5, sfx);
  noise(54.4, 2.4, 900, 3000, 0.10, 0.9, sfx);
  // score count ticks + tada + landing thumps
  const EVS = scoreEvents();
  for (const ev of EVS) {
    const dm = ev.to.m - ev.from.m, dr = ev.to.r - ev.from.r;
    for (let i = 0; i < 6; i++) {
      tone(ev.t + 0.10 + i * 0.13, 620 + i * 55, 900 + i * 55, 0.075, 'triangle', 0.042, sfx);
    }
    tone(ev.t + 0.90, 1046, 1046, 0.22, 'triangle', 0.05, sfx);
    for (const [side, d] of [[0, dm], [1, dr]]) {
      if (d <= 0) continue;
      if (d >= 3) {
        // tada arpeggio
        const notes = [659.25, 830.61, 987.77, 1318.5];
        for (let i = 0; i < notes.length; i++) {
          tone(ev.t + 0.92 + i * 0.075, notes[i], notes[i], 0.5, 'triangle', 0.055, sfx);
          tone(ev.t + 0.92 + i * 0.075, notes[i] / 2, notes[i] / 2, 0.5, 'sawtooth', 0.018, sfx);
        }
      }
      const n = Math.min(12, d);
      for (let i = 0; i < n; i++) {
        const tt = ev.t + 0.46 + i * 0.05 + side * 0.03;
        tone(tt, 110 - i * 2, 70, 0.10, 'sine', 0.09, sfx);
        noise(tt, 0.05, 2100 + i * 90, 1200, 0.05, 2.0, sfx);
      }
    }
  }
  // golden ball / boot pops
  const pops = popTimes();
  for (let i = 0; i < pops.length; i++) {
    const p = pops[i];
    if (p.kind === 'ball') {
      tone(p.t, 760, 1320, 0.16, 'triangle', 0.075, sfx);
      tone(p.t + 0.02, 1520, 2400, 0.12, 'sine', 0.04, sfx);
    } else {
      tone(p.t, 420, 780, 0.16, 'triangle', 0.075, sfx);
      noise(p.t, 0.08, 2600, 1400, 0.06, 1.5, sfx);
    }
    tone(p.t + 0.34, 120, 70, 0.10, 'sine', 0.09, sfx);
  }
  // boat arrives
  tone(35.5, 196, 196, 0.55, 'sawtooth', 0.055, sfx);
  tone(35.5, 293.7, 293.7, 0.55, 'triangle', 0.05, sfx);
  noise(35.5, 0.5, 300, 1200, 0.10, 0.7, sfx);
  // water floods the pitch
  noise(40.25, 1.0, 1200, 220, 0.26, 0.5, sfx);
  tone(40.25, 120, 55, 0.8, 'sine', 0.22, sfx);
  noise(40.9, 0.9, 700, 1500, 0.12, 0.6, sfx);
  // sparkle swell at the crowd call
  noise(51.2, 1.8, 3200, 5200, 0.07, 2.0, sfx, 'highpass');
  // end fanfare
  const FAN = [523.25, 659.25, 783.99, 1046.5];
  for (let i = 0; i < FAN.length; i++) {
    tone(57.30 + i * 0.13, FAN[i], FAN[i], 0.42, 'triangle', 0.085, sfx);
    tone(57.30 + i * 0.13, FAN[i] / 2, FAN[i] / 2, 0.42, 'sawtooth', 0.028, sfx);
  }
  tone(62.2, 1318.5, 1318.5, 0.9, 'sine', 0.05, sfx);
  tone(62.2, 1046.5, 1046.5, 1.1, 'triangle', 0.05, sfx);
  return count;
}
