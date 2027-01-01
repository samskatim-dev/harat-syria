import sys, pathlib, time, traceback, subprocess, shutil, json, os, glob, urllib.request
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import common

TID = 'yt-dlp'
NAME = 'yt-dlp'
CAT = 'تنزيل فيديو'
WHAT = 'تنزيل فيديو/صوت من مئات المواقع بأمر واحد — Unlicense.'

UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
YT_VID = 'jNQXAC9IVRw'  # Me at the zoo (19s)
YT_URL = 'https://www.youtube.com/watch?v=' + YT_VID

INV_FALLBACK = [
    'https://yewtu.be', 'https://inv.nadeko.net', 'https://invidious.nerdvpn.de',
    'https://invidious.privacyredirect.com', 'https://iv.melmac.space', 'https://invidious.f5.si',
    'https://invidious.jing.rocks', 'https://inv.tux.pizza', 'https://invidious.adminforge.de',
    'https://invidious.reallyaweso.me', 'https://invidious.einfachzocken.eu',
    'https://invidious.privacydev.net', 'https://invidious.lunar.icu',
    'https://invidious.drgns.space', 'https://inv.us.projectsegfau.lt',
]
PIPED_FALLBACK = [
    'https://pipedapi.kavin.rocks', 'https://pipedapi.adminforge.de', 'https://api.piped.yt',
    'https://pipedapi.reallyaweso.me', 'https://pipedapi.drgns.space',
]

NONYT = [
    ('tiktok', 'https://www.tiktok.com/@zachking/video/7573719179098869006'),
    ('tiktok', 'https://www.tiktok.com/@fcbarcelona/video/7459185058595835168'),
    ('facebook', 'https://www.facebook.com/share/r/1EZsNjn4xY/'),
    ('instagram', 'https://www.instagram.com/reel/DhQ6C8wgaQU/'),
    ('instagram', 'https://www.instagram.com/reel/DgwgJYIp9SU/'),
    ('vimeo', 'https://vimeo.com/76979871'),
]


def sh(cmd, timeout=180):
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
        return r.returncode, (r.stdout or ''), (r.stderr or '')
    except subprocess.TimeoutExpired:
        return -9, '', f'timeout {timeout}s'
    except Exception as e:
        return -1, '', f'{type(e).__name__}: {e}'


def short_err(txt):
    lines = [l.strip() for l in (txt or '').splitlines() if l.strip()]
    for l in lines:
        if 'ERROR:' in l or 'Sign in to confirm' in l:
            i = l.find('ERROR:')
            return (l[i:] if i >= 0 else l)[:160]
    for l in lines:
        if 'not a bot' in l.lower() or 'forbidden' in l.lower():
            return l[:160]
    return lines[-1][:160] if lines else ''


def get(url, timeout=15, headers=None):
    req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': '*/*', **(headers or {})})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.status, r.read()


def jget(url, timeout=15):
    s, b = get(url, timeout)
    return json.loads(b.decode('utf-8', 'replace'))


def is_video(path):
    p = pathlib.Path(path)
    if not p.exists() or p.stat().st_size < 20000:
        return False
    pr = common.probe(p)
    return bool(pr.get('width') and pr.get('duration', 0) > 0)


def ver_of(cmd):
    rc, o, e = sh(cmd, timeout=20)
    out = (o or e or '').strip()
    return out.splitlines()[0].strip() if out else ''


def yt_dlp_attempt(args, url, outdir, idx, timeout=120):
    d = outdir / f'attempt{idx}'
    if d.exists():
        shutil.rmtree(d)
    d.mkdir(parents=True, exist_ok=True)
    cmd = ['yt-dlp', '--no-playlist', '--no-progress', '--socket-timeout', '20',
           '-f', 'bv*[height<=480][ext=mp4]+ba[ext=m4a]/b[height<=480][ext=mp4]/b[height<=480]/b',
           '--merge-output-format', 'mp4', '-o', str(d / 'v.%(ext)s')] + args + [url]
    rc, o, e = sh(cmd, timeout=timeout)
    files = [p for p in d.glob('v.*') if p.suffix.lower() in ('.mp4', '.mkv', '.webm') and p.stat().st_size > 10000]
    if rc == 0 and files:
        f = max(files, key=lambda p: p.stat().st_size)
        if is_video(f):
            return f, 'ok', ((e or '') + '\n' + (o or ''))[-1200:]
    return None, f'rc={rc}', ((e or '') + '\n' + (o or ''))[-1200:]


def curl_dl(url, target, timeout=90, maxsize='40000000'):
    try:
        if target.exists():
            target.unlink()
    except Exception:
        pass
    rc, o, e = sh(['curl', '-fsSL', '-A', UA, '--max-time', str(timeout), '--max-filesize', maxsize,
                   '-o', str(target), url], timeout=timeout + 15)
    if rc == 0 and target.exists() and is_video(target):
        return True, ''
    return False, short_err(e or o) or f'curl rc={rc}'


def yt_meta():
    rc, o, e = sh(['yt-dlp', '--skip-download', '--no-playlist', '--print', '%(title)s|%(duration_string)s', YT_URL], timeout=60)
    if rc == 0 and o.strip():
        parts = o.strip().splitlines()[0].split('|')
        return parts[0].strip(), (parts[1].strip() if len(parts) > 1 else '')
    return '', ''


def try_po_token(outdir, idx_counter, log):
    pot_args = None
    mode = ''
    scripts = [p for p in glob.glob('/tmp/bgutil/**/generate_once.js', recursive=True) if '/build/' in p]
    if scripts:
        pot_args = f'youtubepot-bgutilscript:script_path={scripts[0]}'
        mode = 'script'
    else:
        rc, o, e = sh(['curl', '-s', '-m', '5', 'http://127.0.0.1:4416/ping'], timeout=10)
        if rc == 0:
            pot_args = 'youtubepot-bgutilhttp:base_url=http://127.0.0.1:4416'
            mode = 'http'
    rc, o, e = sh(['python3', '-m', 'pip', 'show', 'bgutil-ytdlp-pot-provider'], timeout=30)
    plugin_ok = (rc == 0 and 'Name:' in o)
    if not pot_args or not plugin_ok:
        log.append(f'[POT] ما في مزوّد po_token (plugin={"ok" if plugin_ok else "لا"} mode="{mode}")')
        return None, None, len(scripts), plugin_ok
    log.append(f'[POT] مزوّد po_token: {mode} — {pot_args}')
    clients = ['web', 'tv', 'web_safari', 'mweb', 'tv_simply']
    last = ''
    for c in clients:
        idx_counter[0] += 1
        args = ['--extractor-args', pot_args, '--extractor-args', f'youtube:player_client={c}']
        f, st, tail = yt_dlp_attempt(args, YT_URL, outdir, idx_counter[0])
        log.append(f'[{idx_counter[0]}] YouTube+po_token client={c}: {st}' + (f' :: {short_err(tail)}' if tail else ''))
        if f is not None:
            return f, f'po_token ({mode}, {c})', len(scripts), plugin_ok
        last = short_err(tail) or last
    return None, None, len(scripts), plugin_ok


def try_cookies(outdir):
    cands = []
    env = os.environ.get('YT_COOKIES')
    if env and pathlib.Path(env).exists():
        cands.append(pathlib.Path(env))
    for p in [pathlib.Path('/tmp/cookies.txt'), pathlib.Path.home() / '.config/yt-dlp/cookies.txt']:
        if p.exists():
            cands.append(p)
    log = []
    if not cands:
        log.append('[COOKIES] ما في ملف كوكيز ولا جلسة يوتيوب محفوظة على السيرفر')
        return None, None, False
    for c in cands:
        idx = 900 + len(log)
        f, st, tail = yt_dlp_attempt(['--cookies', str(c)], YT_URL, outdir, idx)
        log.append(f'[COOKIES] {c}: {st}')
        if f is not None:
            return f, 'cookies', True
    return None, None, True


def try_invidious(outdir, log):
    t_start = time.time()
    hosts = []
    try:
        data = jget('https://api.invidious.io/instances.json?sort_by=type,users', timeout=20)
        for name, info in data:
            try:
                if info.get('type') == 'https' and info.get('api') and info.get('uri'):
                    hosts.append(info['uri'].rstrip('/'))
            except Exception:
                continue
    except Exception as e:
        log.append(f'[INVIDIOUS] قائمة النسخ فشلت: {type(e).__name__}')
    for h in INV_FALLBACK:
        if h not in hosts:
            hosts.append(h)
    seen = set()
    tried = 0
    for host in hosts:
        if host in seen:
            continue
        seen.add(host)
        if tried >= 30:
            break
        tried += 1
        if time.time() - t_start > 480:
            log.append('[INV] وقّفنا — خلص الوقت المخصص')
            break
        try:
            j = jget(host + '/api/v1/videos/' + YT_VID + '?fields=title,lengthSeconds,formatStreams,adaptiveFormats', timeout=12)
        except Exception as e:
            log.append(f'[INV] {host}: api fail {type(e).__name__}')
            continue
        title = j.get('title') or ''
        fmts = [f for f in (j.get('formatStreams') or []) if f.get('url')]
        if not fmts:
            fmts = [f for f in (j.get('adaptiveFormats') or []) if f.get('url') and 'mp4' in (f.get('type') or f.get('mimeType') or '')][:6]
        if not fmts:
            tgt = outdir / 'invidious.mp4'
            ok, err = curl_dl(host + f'/latest_version?id={YT_VID}&itag=18&local=true', tgt, timeout=60)
            if ok:
                log.append(f'[INV] {host}: نجح (latest_version itag 18) «{title}»')
                return tgt, {'host': host, 'itag': 18, 'title': title, 'length': j.get('lengthSeconds')}
            log.append(f'[INV] {host}: بلا streams — {err[:100]}')
            continue
        def score(f):
            it = str(f.get('itag', ''))
            h = f.get('height') or f.get('resolution') or 9999
            try:
                h = int(str(h).replace('p', ''))
            except Exception:
                h = 9999
            return (0 if it == '18' else 1, h)
        fmts.sort(key=score)
        for f in fmts[:2]:
            it = f.get('itag')
            tgt = outdir / 'invidious.mp4'
            ok, err = curl_dl(host + f'/latest_version?id={YT_VID}&itag={it}&local=true', tgt, timeout=90)
            if not ok and f.get('url'):
                ok, err = curl_dl(f['url'], tgt, timeout=90)
            if ok:
                log.append(f'[INV] {host}: نجح (itag {it}) «{title}»')
                return tgt, {'host': host, 'itag': it, 'title': title, 'length': j.get('lengthSeconds')}
            log.append(f'[INV] {host} itag {it}: {err[:120]}')
    return None, None


def try_piped(outdir, log):
    t_start = time.time()
    apis = []
    try:
        data = jget('https://piped-instances.kavin.rocks/', timeout=20)
        for it in data:
            u = (it.get('api_url') or '').rstrip('/')
            if u and u not in apis:
                apis.append(u)
    except Exception as e:
        log.append(f'[PIPED] قائمة النسخ فشلت: {type(e).__name__}')
    for u in PIPED_FALLBACK:
        if u not in apis:
            apis.append(u)
    for api in apis[:10]:
        if time.time() - t_start > 300:
            log.append('[PIPED] وقّفنا — خلص الوقت المخصص')
            break
        try:
            j = jget(api + '/streams/' + YT_VID, timeout=12)
        except Exception as e:
            log.append(f'[PIPED] {api}: api fail {type(e).__name__}')
            continue
        title = j.get('title') or ''
        vs = [v for v in (j.get('videoStreams') or []) if v.get('url') and 'mp4' in (v.get('mimeType') or '')]
        if not vs:
            log.append(f'[PIPED] {api}: بلا mp4')
            continue
        def score(v):
            return (0 if not v.get('videoOnly') else 1, int(v.get('height') or 9999))
        vs.sort(key=score)
        for v in vs[:2]:
            tgt = outdir / 'piped.mp4'
            ok, err = curl_dl(v['url'], tgt, timeout=90)
            if ok:
                log.append(f'[PIPED] {api}: نجح ({v.get("height")}p) «{title}»')
                return tgt, {'host': api, 'height': v.get('height'), 'title': title}
            log.append(f'[PIPED] {api}: {err[:120]}')
    return None, None


def try_cobalt(outdir, log):
    apis = []
    try:
        data = jget('https://instances.cobalt.best/api/instances.json', timeout=20)
        for it in data:
            u = (it.get('api') or '').rstrip('/')
            if u and u not in apis:
                apis.append(u)
    except Exception as e:
        log.append(f'[COBALT] قائمة النسخ فشلت: {type(e).__name__}')
    t_start = time.time()
    for api in apis[:10]:
        if time.time() - t_start > 240:
            break
        body = json.dumps({'url': YT_URL, 'videoQuality': '360', 'downloadMode': 'auto'}).encode()
        req = urllib.request.Request(api + '/', data=body, headers={'User-Agent': UA, 'Accept': 'application/json', 'Content-Type': 'application/json'})
        try:
            with urllib.request.urlopen(req, timeout=20) as r:
                res = json.loads(r.read().decode('utf-8', 'replace'))
        except Exception as e:
            log.append(f'[COBALT] {api}: {type(e).__name__}')
            continue
        st = res.get('status')
        if st in ('tunnel', 'redirect') and res.get('url'):
            tgt = outdir / 'cobalt.mp4'
            ok, err = curl_dl(res['url'], tgt, timeout=90)
            if ok:
                log.append(f'[COBALT] {api}: نجح ({st})')
                return tgt, {'host': api, 'mode': st}
            log.append(f'[COBALT] {api}: {err[:100]}')
        else:
            log.append(f'[COBALT] {api}: {st} {str(res.get("error") or res.get("text") or "")[:80]}')
    return None, None


def try_nonyt(outdir, log):
    t_start = time.time()
    res = {}
    files = {}
    for platform, url in NONYT:
        if platform in res and res[platform].startswith('نجح'):
            continue
        if time.time() - t_start > 420:
            log.append('[NONYT] وقّفنا — خلص الوقت المخصص')
            break
        idx = 700 + len(res)
        d = outdir / f'nonyt_{platform}_{idx}'
        if d.exists():
            shutil.rmtree(d)
        d.mkdir(parents=True, exist_ok=True)
        cmd = ['yt-dlp', '--no-playlist', '--no-progress', '--socket-timeout', '20', '--max-filesize', '40M',
               '-f', 'bv*[height<=480][ext=mp4]+ba[ext=m4a]/b[height<=480][ext=mp4]/b[height<=480]/b',
               '--merge-output-format', 'mp4', '-o', str(d / 'v.%(ext)s'), url]
        rc, o, e = sh(cmd, timeout=75)
        cand = [p for p in d.glob('v.*') if p.suffix.lower() in ('.mp4', '.mkv', '.webm') and p.stat().st_size > 10000]
        tail = (e or '') + '\n' + (o or '')
        if rc == 0 and cand:
            f = max(cand, key=lambda p: p.stat().st_size)
            if is_video(f):
                rc2, o2, e2 = sh(['yt-dlp', '--skip-download', '--no-playlist', '--print', '%(title)s|%(duration_string)s', url], timeout=60)
                title = ''
                dur = ''
                if rc2 == 0 and o2.strip():
                    parts = o2.strip().splitlines()[0].split('|')
                    title = parts[0].strip()[:60]
                    dur = parts[1].strip() if len(parts) > 1 else ''
                res[platform] = f'نجح «{title}»' if title else 'نجح'
                files[platform] = (f, title, dur, url)
                log.append(f'[NONYT] {platform}: نجح «{title}» {dur}')
                continue
        err = short_err(tail) or f'rc={rc}'
        if platform not in files:
            res[platform] = f'فشل: {err[:90]}'
        log.append(f'[NONYT] {platform} {url}: {err[:160]}')
    return res, files


def main():
    t0 = time.time()
    out = common.outdir(TID)
    ver = ver_of(['yt-dlp', '--version'])
    node_v = ver_of(['node', '--version'])
    deno_v = ver_of(['deno', '--version'])
    js_info = ' · '.join(x for x in [(f'node {node_v}' if node_v else ''), (f'deno {deno_v}' if deno_v else '')] if x) or 'بلا runtime'
    print(f'[ENV] yt-dlp={ver} node={node_v!r} deno={deno_v!r}', flush=True)

    log = []
    idx = [0]

    def note_log(line):
        print(line, flush=True)
        log.append(line)

    ck_file, ck_label, ck_had = try_cookies(out)

    pot_file, pot_label, pot_scripts, pot_plugin = try_po_token(out, idx, log)
    for l in log:
        print(l, flush=True)

    yt_file = None
    yt_method = None
    yt_title, yt_dur = '', ''
    if ck_file is not None:
        yt_file, yt_method = ck_file, 'كوكيز'
    elif pot_file is not None:
        yt_file, yt_method = pot_file, pot_label
    else:
        idx[0] += 1
        f, st, tail = yt_dlp_attempt([], YT_URL, out, idx[0])
        note_log(f'[{idx[0]}] YouTube بلا po_token (خط الأساس): {st} :: {short_err(tail)}')
        if f is not None:
            yt_file, yt_method = f, 'yt-dlp مباشر'

    if yt_file is not None:
        yt_title, yt_dur = yt_meta()

    inv_file = inv_info = None
    pip_file = pip_info = None
    cob_file = cob_info = None
    if yt_file is None:
        inv_file, inv_info = try_invidious(out, log)
        if inv_file is None:
            pip_file, pip_info = try_piped(out, log)
        if inv_file is None and pip_file is None:
            cob_file, cob_info = try_cobalt(out, log)
        for l in log:
            if l.startswith('[INV]') or l.startswith('[PIPED]') or l.startswith('[COBALT]'):
                print(l, flush=True)

    nonyt_res, nonyt_files = try_nonyt(out, log)
    for l in log:
        if l.startswith('[NONYT]'):
            print(l, flush=True)

    source = None
    src_host = ''
    if yt_file is not None:
        source, src_host = yt_file, 'youtube.com'
    elif inv_file is not None:
        source, src_host = inv_file, inv_info['host']
    elif pip_file is not None:
        source, src_host = pip_file, pip_info['host']
    elif cob_file is not None:
        source, src_host = cob_file, cob_info['host']
    else:
        for plat in ('tiktok', 'facebook', 'instagram', 'vimeo'):
            if plat in nonyt_files:
                source = nonyt_files[plat][0]
                src_host = plat
                break
    if source is None:
        raise RuntimeError('ولا طريقة نجحت: ' + ' | '.join(log[-6:])[:400])

    common.run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-i', str(source), '-t', '5',
                '-vf', 'scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920',
                '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p', '-an', str(out / 'yt-dlp.mp4')])
    p = common.probe(out / 'yt-dlp.mp4')
    common.poster(out / 'yt-dlp.mp4', out / 'yt-dlp.jpg', 1.5)
    (out / 'attempts.txt').write_text('\n'.join(log), encoding='utf-8')

    def plat_state(k):
        v = nonyt_res.get(k)
        if v is None:
            return 'ما انجرّب'
        return 'نجح' if v.startswith('نجح') else 'فشل'

    inv_state = ('نجح' if inv_file is not None else ('ما نجح' if log else 'ما انجرّب'))
    pip_state = ('نجح' if pip_file is not None else 'ما نجح')
    cob_state = ('نجح' if cob_file is not None else 'ما نجح')

    extra = {
        'الإصدار': ver,
        'يوتيوب': (f'نجح — {yt_method}' if yt_file is not None else 'انمنع (bot check)'),
        'po_token': ('نجح' if pot_file is not None else ('تنصّب وما نجح' if pot_plugin else 'ما تنصّب')),
        'كوكيز': ('نجح' if ck_file is not None else ('ما في جلسة محفوظة' if not ck_had else 'ما نجح')),
        'إنفيديوس': (inv_info['host'].replace('https://', '') if inv_info else inv_state),
        'Piped': (pip_info['host'].replace('https://', '') if pip_info else pip_state),
        'cobalt': (cob_info['host'].replace('https://', '') if cob_info else cob_state),
        'تيك توك': plat_state('tiktok'),
        'فيسبوك': plat_state('facebook'),
        'إنستغرام': plat_state('instagram'),
        'vimeo': plat_state('vimeo'),
        'المصدر': src_host,
        'JS': js_info,
    }

    if yt_file is not None:
        note = f"نزّل فيديو يوتيوب «{yt_title}»{(' (' + yt_dur + ')') if yt_dur else ''} وحوّلناه 1080×1920 (٥ ث) — الطريقة: {yt_method}."
    elif inv_file is not None or pip_file is not None or cob_file is not None:
        if inv_info:
            via = f"إنفيديوس العامة ({inv_info['host'].replace('https://', '')})"
        elif pip_info:
            via = f"Piped ({pip_info['host'].replace('https://', '')})"
        else:
            via = f"cobalt ({cob_info['host'].replace('https://', '')})"
        ttl = (inv_info or pip_info or {}).get('title') or ''
        note = f"يوتيوب مباشر انمنع (bot check)، بس تنزيل فيديو يوتيوب نجح عبر {via}{(' «' + ttl + '»') if ttl else ''} وحوّلناه 1080×1920 (٥ ث)."
    elif source is not None and src_host in ('tiktok', 'facebook', 'instagram', 'vimeo'):
        ttl = nonyt_files[src_host][1]
        plat_ar = {'tiktok': 'تيك توك', 'facebook': 'فيسبوك', 'instagram': 'إنستغرام', 'vimeo': 'Vimeo'}[src_host]
        note = f"يوتيوب انمنع من سيرفر GitHub (bot check) حتى مع po_token وبلا كوكيز. yt-dlp شغّال على مواقع تانية: {plat_ar} نجح{(' «' + ttl + '»') if ttl else ''} → حوّلناه 1080×1920 (٥ ث)."
    else:
        note = f"نزّل من {src_host} وحوّلناه 1080×1920 (٥ ث)."

    common.emit(TID, True, NAME, CAT, WHAT, note,
                media=[{'type': 'video', 'file': 'yt-dlp.mp4', 'poster': 'yt-dlp.jpg'}],
                extra=extra, seconds=time.time() - t0)
    print('[PROBE]', json.dumps(p, ensure_ascii=False), flush=True)


try:
    main()
except Exception as e:
    traceback.print_exc()
    common.emit('yt-dlp', False, 'yt-dlp', 'تنزيل فيديو', 'تنزيل فيديو/صوت من مئات المواقع.',
                f"فشل: {type(e).__name__}: {e}"[:500])
