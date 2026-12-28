#!/usr/bin/env python3
# football-zero: build voice.mp3 (Arabic narration fitted to the 52.23s timeline) + words.js
# Runs in GitHub Actions (needs internet): edge-tts (primary) or gTTS (fallback) + ffmpeg.
import os, sys, json, asyncio, tempfile, shutil, array, subprocess, time

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.dirname(HERE)
SRC = os.path.join(SITE, 'src')
OUT_MP3 = os.path.join(SITE, 'voice.mp3')
OUT_WORDS = os.path.join(SITE, 'words.js')

DUR = 52.23
SR = 22050
VOICES = ['ar-LB-RamiNeural', 'ar-SY-LaithNeural', 'ar-SA-HamedNeural', 'ar-AE-HamdanNeural', 'ar-EG-ShakirNeural']

try:
    import imageio_ffmpeg
    FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
except Exception:
    FFMPEG = shutil.which('ffmpeg') or 'ffmpeg'
print('ffmpeg:', FFMPEG, flush=True)


def run(cmd):
    return subprocess.run(cmd, check=True, capture_output=True)


def wav_pcm(path, af=None):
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


async def _edge(text, voice, mp3_path):
    import edge_tts
    com = edge_tts.Communicate(text, voice, rate='+12%')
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
    lines = json.load(open(os.path.join(SITE, 'lines.json'), encoding='utf-8'))['lines']
    tmp = tempfile.mkdtemp()
    buf = array.array('h', [0]) * int(SR * DUR)
    voice_fixed = None
    mode = None
    words_out = [None] * len(lines)
    ok = 0
    t_start = time.time()
    for i, ln in enumerate(lines):
        t0, t1, text = ln['t0'], ln['t1'], ln['text']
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
                if os.path.exists(mp3) and os.path.getsize(mp3) > 1200:
                    mode = 'gtts' if mode is None else mode
            except Exception as e:
                print('gtts fail line %d: %s' % (i, str(e)[:140]), flush=True)
        if not os.path.exists(mp3) or os.path.getsize(mp3) <= 1200:
            print('line %d: no audio' % i, flush=True)
            continue
        try:
            a = wav_pcm(mp3)
        except Exception as e:
            print('decode fail line %d: %s' % (i, str(e)[:140]), flush=True)
            continue
        have = len(a) / SR
        need = t1 - t0
        tempo = 1.0
        if have > need * 0.96:
            tempo = min(1.65, have / (need * 0.96))
            try:
                a = wav_pcm(mp3, 'atempo=%.3f' % tempo)
            except Exception as e:
                print('atempo fail line %d: %s' % (i, str(e)[:140]), flush=True)
                tempo = 1.0
        start = int(t0 * SR)
        maxn = int((need + 0.38) * SR)
        if len(a) > maxn:
            a = a[:maxn]
        end = min(len(buf), start + len(a))
        if end > start:
            buf[start:end] = a[:end - start]
        if words:
            ws = []
            for w in words:
                wt = t0 + w['t'] / tempo
                wd = max(0.08, w['d'] / tempo)
                if wt < t1 + 0.5:
                    ws.append({'w': w['w'], 't': round(wt, 3), 'd': round(wd, 3)})
            words_out[i] = ws
        ok += 1
        print('line %2d %5.2f-%5.2f have %5.2fs tempo %.2f words %s' % (i, t0, t1, have, tempo, len(words or [])), flush=True)
    raw = os.path.join(tmp, 'mix.raw')
    with open(raw, 'wb') as f:
        f.write(buf.tobytes())
    run([FFMPEG, '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', raw,
         '-af', 'loudnorm=I=-15:TP=-1.5:LRA=11', '-b:a', '64k', '-ac', '1', OUT_MP3])
    with open(OUT_WORDS, 'w', encoding='utf-8') as f:
        f.write('window.FZ_WORDS = ' + json.dumps(words_out, ensure_ascii=False) + ';\n')
    print('voice lines %d/%d mode %s voice %s -> %s (%d bytes) in %.1fs' % (
        ok, len(lines), mode, voice_fixed, OUT_MP3, os.path.getsize(OUT_MP3), time.time() - t_start), flush=True)
    shutil.rmtree(tmp, ignore_errors=True)


if __name__ == '__main__':
    main()
