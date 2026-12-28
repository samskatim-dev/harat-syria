#!/usr/bin/env python3
# football-zero: build voice.mp3 (Arabic narration) + words.js + timing.js
# Adaptive timing: each line is placed sequentially from its real duration, the animation
# reads timing.js and stretches its timeline to match. Runs in GitHub Actions.
import os, sys, json, asyncio, tempfile, shutil, array, subprocess, time

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.dirname(HERE)
OUT_MP3 = os.path.join(SITE, 'voice.mp3')
OUT_WORDS = os.path.join(SITE, 'words.js')
OUT_TIMING = os.path.join(SITE, 'timing.js')

SR = 22050
RATE = '+40%'
TEMPO = 1.10
VOICES = ['ar-LB-RamiNeural', 'ar-SY-LaithNeural', 'ar-SA-HamedNeural', 'ar-AE-HamdanNeural', 'ar-EG-ShakirNeural']

try:
    import imageio_ffmpeg
    FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
except Exception:
    FFMPEG = shutil.which('ffmpeg') or 'ffmpeg'
print('ffmpeg:', FFMPEG, flush=True)


def run(cmd):
    return subprocess.run(cmd, check=True, capture_output=True)


def decode(path, af=None):
    w = path + '.raw.wav'
    cmd = [FFMPEG, '-y', '-loglevel', 'error', '-i', path]
    if af:
        cmd += ['-af', af]
    cmd += ['-ac', '1', '-ar', str(SR), '-f', 's16le', w]
    run(cmd)
    a = array.array('h')
    with open(w, 'rb') as f:
        a.frombytes(f.read())
    try:
        os.remove(w)
    except OSError:
        pass
    return a


def trim(a, thr=420, pad=0.02):
    n = len(a)
    i0 = 0
    while i0 < n and abs(a[i0]) < thr:
        i0 += 1
    i1 = n
    while i1 > i0 and abs(a[i1 - 1]) < thr:
        i1 -= 1
    p = int(SR * pad)
    i0 = max(0, i0 - p)
    i1 = min(n, i1 + p)
    if i1 <= i0:
        return a, 0.0
    return a[i0:i1], i0 / SR


def atempo(a, factor, tmpdir, tag):
    if abs(factor - 1.0) < 0.01 or factor <= 1.0:
        return a
    raw_in = os.path.join(tmpdir, 'in_%s.raw' % tag)
    raw_out = os.path.join(tmpdir, 'out_%s.raw' % tag)
    with open(raw_in, 'wb') as f:
        f.write(a.tobytes())
    run([FFMPEG, '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', raw_in,
         '-af', 'atempo=%.4f' % factor, '-f', 's16le', raw_out])
    b = array.array('h')
    with open(raw_out, 'rb') as f:
        b.frombytes(f.read())
    return b


async def _edge(text, voice, mp3_path):
    import edge_tts
    try:
        com = edge_tts.Communicate(text, voice, rate=RATE, boundary='WordBoundary')
    except TypeError:
        com = edge_tts.Communicate(text, voice, rate=RATE)
    words = []
    with open(mp3_path, 'wb') as f:
        async for chunk in com.stream():
            if chunk.get('type') == 'audio':
                f.write(chunk.get('data', b''))
            elif chunk.get('type') == 'WordBoundary':
                words.append({'t': chunk['offset'] / 1e7, 'd': chunk['duration'] / 1e7, 'w': chunk['text']})
    return words


def tts_edge(text, voice, mp3_path):
    return asyncio.run(asyncio.wait_for(_edge(text, voice, mp3_path), 45))


def tts_gtts(text, mp3_path):
    from gtts import gTTS
    gTTS(text=text, lang='ar', slow=False).save(mp3_path)
    return []


def main():
    ref = json.load(open(os.path.join(SITE, 'lines.json'), encoding='utf-8'))['lines']
    tmp = tempfile.mkdtemp()
    pieces = []          # (t0, samples)
    words_out = [None] * len(ref)
    timing = [None] * len(ref)
    voice_fixed = None
    mode = None
    ok = 0
    t_start = time.time()
    cursor = 0.22
    for i, ln in enumerate(ref):
        text = ln['text']
        gap = 0.22
        if i > 0:
            gap = min(0.30, max(0.11, ln['t0'] - ref[i - 1]['t1']))
        cursor += gap
        mp3 = os.path.join(tmp, 'l%02d.mp3' % i)
        words = None
        if mode in (None, 'edge'):
            vlist = [voice_fixed] if voice_fixed else VOICES
            for v in vlist:
                try:
                    words = tts_edge(text, v, mp3)
                    if os.path.exists(mp3) and os.path.getsize(mp3) > 1200:
                        voice_fixed = v
                        mode = 'edge'
                        break
                except Exception as e:
                    print('edge fail line %d %s: %s' % (i, v, str(e)[:140]), flush=True)
                    words = None
        if (words is None or not os.path.exists(mp3) or os.path.getsize(mp3) <= 1200) and mode != 'edge_ok':
            try:
                words = tts_gtts(text, mp3)
                if os.path.exists(mp3) and os.path.getsize(mp3) > 1200 and mode is None:
                    mode = 'gtts'
            except Exception as e:
                print('gtts fail line %d: %s' % (i, str(e)[:140]), flush=True)
        if not os.path.exists(mp3) or os.path.getsize(mp3) <= 1200:
            print('line %d: no audio' % i, flush=True)
            timing[i] = {'t0': round(cursor, 2), 't1': round(cursor + 0.75, 2)}
            cursor += 0.75
            continue
        try:
            a0 = decode(mp3)
            a, lead = trim(a0)
            raw_dur = len(a) / SR
            a = atempo(a, TEMPO, tmp, str(i))
            dur = len(a) / SR
        except Exception as e:
            print('decode fail line %d: %s' % (i, str(e)[:140]), flush=True)
            timing[i] = {'t0': round(cursor, 2), 't1': round(cursor + 0.75, 2)}
            cursor += 0.75
            continue
        t0 = cursor
        t1 = t0 + dur
        timing[i] = {'t0': round(t0, 2), 't1': round(t1, 2)}
        pieces.append((t0, a))
        if words:
            ws = []
            for w in words:
                wt = max(0.0, w['t'] - lead) / TEMPO + t0
                wd = max(0.08, w['d'] / TEMPO)
                if wt <= t1 + 0.3:
                    ws.append({'w': w['w'], 't': round(wt, 3), 'd': round(wd, 3)})
            words_out[i] = ws
        ok += 1
        print('line %2d %6.2f-%6.2f raw %5.2f lead %.2f dur %5.2f words %s' % (i, t0, t1, raw_dur, lead, dur, len(words or [])), flush=True)
        cursor = t1
    DUR = cursor + 0.45
    buf = array.array('h', [0]) * int(SR * DUR)
    for t0, a in pieces:
        s = int(t0 * SR)
        e = min(len(buf), s + len(a))
        if e > s:
            buf[s:e] = a[:e - s]
    raw = os.path.join(tmp, 'mix.raw')
    with open(raw, 'wb') as f:
        f.write(buf.tobytes())
    run([FFMPEG, '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', raw,
         '-af', 'loudnorm=I=-15:TP=-1.5:LRA=11', '-b:a', '64k', '-ac', '1', OUT_MP3])
    with open(OUT_WORDS, 'w', encoding='utf-8') as f:
        f.write('window.FZ_WORDS = ' + json.dumps(words_out, ensure_ascii=False) + ';\n')
    with open(OUT_TIMING, 'w', encoding='utf-8') as f:
        f.write('window.FZ_TIMING = ' + json.dumps({'duration': round(DUR, 2), 'lines': timing}, ensure_ascii=False) + ';\n')
    print('voice lines %d/%d mode %s voice %s dur %.2fs -> %s (%d bytes) in %.1fs' % (
        ok, len(ref), mode, voice_fixed, DUR, OUT_MP3, os.path.getsize(OUT_MP3), time.time() - t_start), flush=True)
    shutil.rmtree(tmp, ignore_errors=True)


if __name__ == '__main__':
    main()
