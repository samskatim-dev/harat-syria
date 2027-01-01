import sys, pathlib, time, traceback, subprocess, shutil, json
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import common

TID = 'yt-dlp'
NAME = 'yt-dlp'
CAT = 'تنزيل فيديو'
WHAT = 'تنزيل فيديو/صوت من مئات المواقع بأمر واحد — Unlicense.'

# Short public YouTube videos to test (first one that works wins)
YT_TARGETS = [
    ('Me at the zoo', 'https://www.youtube.com/watch?v=jNQXAC9IVRw', []),
    ('Big Buck Bunny', 'https://www.youtube.com/watch?v=aqz-KE-bpKQ', ['--download-sections', '*0-10']),
]


def ver_of(cmd):
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
        out = (r.stdout or r.stderr or '').strip()
        return out.splitlines()[0].strip() if out else ''
    except Exception:
        return ''


def short_err(tail):
    lines = [l.strip() for l in (tail or '').splitlines() if l.strip()]
    for l in lines:
        if 'ERROR:' in l or 'Sign in to confirm' in l:
            i = l.find('ERROR:')
            return (l[i:] if i >= 0 else l)[:200]
    return lines[-1][:200] if lines else ''


def yt_attempt(args, dl_args, url, outdir, idx):
    d = outdir / f'attempt{idx}'
    if d.exists():
        shutil.rmtree(d)
    d.mkdir(parents=True, exist_ok=True)
    cmd = ['yt-dlp', '--no-playlist', '--no-progress', '--socket-timeout', '20',
           '-f', 'bv*[height<=720][ext=mp4]+ba[ext=m4a]/b[height<=720][ext=mp4]/b[height<=720]/b',
           '--merge-output-format', 'mp4', '-o', str(d / 'v.%(ext)s')] + args + dl_args + [url]
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=150)
    except subprocess.TimeoutExpired:
        return None, 'timeout 150s', ''
    tail = ((r.stderr or '') + '\n' + (r.stdout or '')).strip()
    files = [p for p in d.glob('v.*') if p.suffix.lower() in ('.mp4', '.mkv', '.webm') and p.stat().st_size > 10000]
    if r.returncode == 0 and files:
        f = max(files, key=lambda p: p.stat().st_size)
        return f, 'ok', tail[-1500:]
    return None, f'rc={r.returncode}', tail[-1500:]


def main():
    t0 = time.time()
    out = common.outdir(TID)
    ver = ver_of(['yt-dlp', '--version'])
    node_v = ver_of(['node', '--version'])
    deno_v = ver_of(['deno', '--version'])
    print(f'[ENV] yt-dlp={ver} node={node_v!r} deno={deno_v!r}', flush=True)

    js_info = ' · '.join(x for x in [(f'node {node_v}' if node_v else ''), (f'deno {deno_v}' if deno_v else '')] if x) or 'بلا runtime'

    strategies = []
    if deno_v:
        strategies.append(('Deno + العميل الافتراضي', ['--js-runtimes', 'deno']))
        strategies.append(('Deno + tv', ['--js-runtimes', 'deno', '--extractor-args', 'youtube:player_client=tv']))
    if node_v:
        node_base = ['--no-js-runtimes', '--js-runtimes', 'node']
        strategies.append(('Node + العميل الافتراضي', node_base))
        strategies.append(('Node + tv', node_base + ['--extractor-args', 'youtube:player_client=tv']))
        strategies.append(('Node + web_safari,ios', node_base + ['--extractor-args', 'youtube:player_client=web_safari,ios']))
        strategies.append(('Node + android', node_base + ['--extractor-args', 'youtube:player_client=android']))
        strategies.append(('Node + web_embedded', node_base + ['--extractor-args', 'youtube:player_client=web_embedded']))
        strategies.append(('Node + mweb', node_base + ['--extractor-args', 'youtube:player_client=mweb']))
        strategies.append(('Node + tv_embedded', node_base + ['--extractor-args', 'youtube:player_client=tv_embedded']))
        strategies.append(('Node + android_vr', node_base + ['--extractor-args', 'youtube:player_client=android_vr']))
        strategies.append(('Node + default,-web + throttle', node_base + [
            '--extractor-args', 'youtube:player_client=default,-web',
            '--throttled-rate', '100K', '--sleep-requests', '1']))
    strategies.append(('بلا JS runtime (خط الأساس)', ['--no-js-runtimes']))

    attempts_log = []
    yt_file = None
    yt_label = None
    yt_args = None
    yt_url = None
    last_err = ''
    idx = 0
    for ti, (tname, url, dl_args) in enumerate(YT_TARGETS):
        # first target: all strategies; later targets: only the default tv/node ones
        tries = strategies if ti == 0 else [x for x in strategies if x[0] in (
            'Deno + العميل الافتراضي', 'Node + العميل الافتراضي', 'Node + web_embedded', 'Node + mweb', 'Node + tv')]
        for label, args in tries:
            idx += 1
            f, status, tail = yt_attempt(args, dl_args, url, out, idx)
            line = f'[{idx}] {tname} | {label}: {status}'
            attempts_log.append(line + ('\n' + tail if tail else ''))
            print('[YT-TRY] ' + line + (' :: ' + tail[-600:].replace('\n', ' | ') if tail else ''), flush=True)
            if f is not None:
                yt_file, yt_label, yt_args, yt_url = f, label, args, url
                break
            if tail:
                last_err = short_err(tail)
        if yt_file is not None:
            break

    yt_title = ''
    yt_dur = ''
    if yt_file is not None:
        try:
            mr = subprocess.run(['yt-dlp', '--skip-download', '--no-playlist', '--print',
                                 '%(title)s|%(duration_string)s'] + yt_args + [yt_url],
                                capture_output=True, text=True, timeout=120)
            if mr.returncode == 0 and mr.stdout.strip():
                parts = mr.stdout.strip().splitlines()[0].split('|')
                yt_title = parts[0].strip()
                yt_dur = parts[1].strip() if len(parts) > 1 else ''
        except Exception:
            pass

    source = None
    src_host = ''
    if yt_file is not None:
        source = yt_file
        src_host = 'youtube.com'
    else:
        urls = [
            'https://test-videos.co.uk/vids/bigbuckbunny/mp4/h264/360/Big_Buck_Bunny_360_10s_1MB.mp4',
            'https://samplelib.com/lib/preview/mp4/sample-5s.mp4',
            'https://www.w3schools.com/html/mov_bbb.mp4',
        ]
        errs = []
        for u in urls:
            target = out / 'direct.mp4'
            if target.exists():
                target.unlink()
            r = subprocess.run(['yt-dlp', '--no-playlist', '-f', 'mp4/best', '--max-filesize', '30M',
                                '-o', str(target), u], capture_output=True, text=True, timeout=180)
            if r.returncode == 0 and target.exists() and target.stat().st_size > 10000:
                source = target
                src_host = u.split('/')[2]
                break
            errs.append(f"{u.split('/')[2]}: {(r.stderr or r.stdout or '')[-160:].strip()}")
        if source is None:
            raise RuntimeError('ما نزّل ولا رابط (يوتيوب ولا مباشر): ' + ' | '.join(errs)[:400])

    common.run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-i', str(source), '-t', '5',
                '-vf', 'scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920',
                '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p', '-an', str(out / 'yt-dlp.mp4')])
    p = common.probe(out / 'yt-dlp.mp4')
    common.poster(out / 'yt-dlp.mp4', out / 'yt-dlp.jpg', 1.5)

    (out / 'attempts.txt').write_text('\n\n'.join(attempts_log), encoding='utf-8')

    if yt_file is not None:
        title_part = f" «{yt_title}»" if yt_title else ''
        dur_part = f" ({yt_dur})" if yt_dur else ''
        note = f"نزّل فيديو يوتيوب{title_part}{dur_part} وحوّلناه 1080×1920 (٥ ث) — الطريقة: {yt_label}."
        extra = {'الإصدار': ver, 'يوتيوب': 'نجح', 'الطريقة': yt_label, 'JS': js_info}
    else:
        all_log = '\n'.join(attempts_log)
        if 'Sign in to confirm' in all_log:
            why = 'انمنع — YouTube ردّ «Sign in to confirm you’re not a bot» على IP سيرفر GitHub (جربنا Deno+Node وكل العملاء)'
            yt_state = 'انمنع (bot check)'
        elif 'This video is unavailable' in all_log:
            why = 'الفيديوهات ما كانت متاحة من السيرفر'
            yt_state = 'فشل'
        else:
            why = last_err or 'فشل'
            yt_state = 'فشل'
        note = f"نزّل من {src_host} وحوّلناه 1080×1920 (٥ ث). يوتيوب: {why}"
        extra = {'الإصدار': ver, 'المصدر': src_host, 'يوتيوب': yt_state, 'JS': js_info, 'المحاولات': str(len(attempts_log))}

    common.emit(TID, True, NAME, CAT, WHAT, note,
                media=[{'type': 'video', 'file': 'yt-dlp.mp4', 'poster': 'yt-dlp.jpg'}],
                extra=extra,
                seconds=time.time() - t0)
    print('[PROBE]', json.dumps(p, ensure_ascii=False), flush=True)


try:
    main()
except Exception as e:
    traceback.print_exc()
    common.emit('yt-dlp', False, 'yt-dlp', 'تنزيل فيديو', 'تنزيل فيديو/صوت من مئات المواقع.', f"فشل: {type(e).__name__}: {e}"[:500])
