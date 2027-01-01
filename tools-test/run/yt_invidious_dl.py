#!/usr/bin/env python3
"""Download a YouTube video through a public Invidious instance (works from GitHub Actions).

Usage: python3 yt_invidious_dl.py <video_id_or_url> <out.mp4>

Why: yt-dlp directly against youtube.com gets "Sign in to confirm you're not a bot"
from datacenter IPs (GitHub Actions) even with a po_token provider (bgutil). Public
Invidious instances proxy the stream via /latest_version?...&local=true, so the
download comes from the instance's IP. Worked on 2027-01-01 with
yt.chocolatemoo53.com. Progressive itag 18 (video+audio) is used when offered;
otherwise the smallest video-only mp4 plus its audio are fetched and muxed with ffmpeg.
"""
import json, pathlib, re, shutil, subprocess, sys, time, urllib.request

UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
FALLBACK = [
    'https://yt.chocolatemoo53.com', 'https://yewtu.be', 'https://inv.nadeko.net',
    'https://invidious.nerdvpn.de', 'https://iv.melmac.space', 'https://invidious.f5.si',
    'https://invidious.jing.rocks', 'https://inv.tux.pizza', 'https://invidious.adminforge.de',
    'https://invidious.reallyaweso.me', 'https://invidious.privacydev.net',
]
MAX_BYTES = 400 * 1024 * 1024


def vid_of(s):
    m = re.search(r'(?:v=|youtu\.be/|shorts/|embed/)([A-Za-z0-9_-]{11})', s)
    return m.group(1) if m else s.strip()


def jget(url, timeout=15):
    req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': '*/*'})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode('utf-8', 'replace'))


def get_bytes(url, timeout=120, limit=MAX_BYTES):
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        data = r.read(limit + 1)
    if len(data) > limit:
        raise RuntimeError('file too big')
    return data


def hosts():
    out = []
    try:
        for name, info in jget('https://api.invidious.io/instances.json?sort_by=type,users', timeout=20):
            if info.get('type') == 'https' and info.get('api') and info.get('uri'):
                out.append(info['uri'].rstrip('/'))
    except Exception:
        pass
    for h in FALLBACK:
        if h not in out:
            out.append(h)
    return out


def kind(f):
    t = f.get('type') or f.get('mimeType') or ''
    return 'video' if t.startswith('video') else ('audio' if t.startswith('audio') else '')


def download(vid, out_path, tries=30, budget=480):
    t0 = time.time()
    out_path = pathlib.Path(out_path)
    for host in hosts()[:tries]:
        if time.time() - t0 > budget:
            break
        try:
            j = jget(host + f'/api/v1/videos/{vid}?fields=title,lengthSeconds,formatStreams,adaptiveFormats', timeout=12)
        except Exception as e:
            print(f'[skip] {host}: {type(e).__name__}', flush=True)
            continue
        title = j.get('title') or ''
        prog = [f for f in (j.get('formatStreams') or []) if f.get('url') and kind(f) == 'video']
        vids = [f for f in (j.get('adaptiveFormats') or []) if f.get('url') and kind(f) == 'video' and 'mp4' in (f.get('type') or f.get('mimeType') or '')]
        auds = [f for f in (j.get('adaptiveFormats') or []) if f.get('url') and kind(f) == 'audio' and 'mp4' in (f.get('type') or f.get('mimeType') or '')]
        prog.sort(key=lambda f: (0 if str(f.get('itag')) == '18' else 1, int(f.get('height') or 9999)))
        vids.sort(key=lambda f: int(f.get('height') or 9999))
        auds.sort(key=lambda f: int(f.get('bitrate') or 9999999))
        plan = []
        if prog:
            plan.append(('prog', prog[0].get('itag')))
        elif vids:
            plan.append(('video', vids[0].get('itag')))
            if auds:
                plan.append(('audio', auds[0].get('itag')))
        else:
            plan.append(('prog', 18))
        parts = {}
        ok = True
        for tag, itag in plan:
            try:
                data = get_bytes(host + f'/latest_version?id={vid}&itag={itag}&local=true')
            except Exception as e:
                print(f'[fail] {host} itag {itag}: {type(e).__name__}', flush=True)
                ok = False
                break
            if len(data) < 20000:
                print(f'[fail] {host} itag {itag}: too small', flush=True)
                ok = False
                break
            p = out_path.with_suffix(f'.{tag}.{itag}.part')
            p.write_bytes(data)
            parts[tag] = p
            print(f'[got] {host} {tag} itag {itag} {len(data)//1024}KB', flush=True)
        if not ok:
            for p in parts.values():
                p.unlink(missing_ok=True)
            continue
        if 'prog' in parts or 'video' not in parts:
            src = parts.get('prog') or list(parts.values())[0]
            shutil.move(str(src), out_path)
        elif 'audio' in parts and shutil.which('ffmpeg'):
            r = subprocess.run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-i', str(parts['video']), '-i', str(parts['audio']),
                                '-c', 'copy', '-shortest', str(out_path)], capture_output=True, text=True)
            for p in parts.values():
                p.unlink(missing_ok=True)
            if r.returncode != 0 or not out_path.exists():
                print(f'[fail] ffmpeg mux: {r.stderr[-120:]}', flush=True)
                continue
        else:
            shutil.move(str(parts['video']), out_path)
        print(f'[ok] {host} itags {[t for _, t in plan]} «{title}» {out_path.stat().st_size//1024}KB -> {out_path}', flush=True)
        return host, [t for _, t in plan], title
    raise SystemExit('no Invidious instance worked')


if __name__ == '__main__':
    if len(sys.argv) < 3:
        raise SystemExit(__doc__)
    download(vid_of(sys.argv[1]), sys.argv[2])
