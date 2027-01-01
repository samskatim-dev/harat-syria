#!/usr/bin/env python3
"""Download a YouTube video through a public Invidious instance (works from GitHub Actions).

Usage: python3 yt_invidious_dl.py <video_id_or_url> <out.mp4>

Why: yt-dlp directly against youtube.com gets "Sign in to confirm you're not a bot"
from datacenter IPs (GitHub Actions) even with a po_token provider (bgutil). Public
Invidious instances proxy the stream via /latest_version?...&local=true, so the
download comes from the instance's IP. Worked on 2027-01-01 with
yt.chocolatemoo53.com (itag 160, 144p video-only — fine for muted clips).
"""
import json, pathlib, re, sys, time, urllib.request

UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
FALLBACK = [
    'https://yt.chocolatemoo53.com', 'https://yewtu.be', 'https://inv.nadeko.net',
    'https://invidious.nerdvpn.de', 'https://iv.melmac.space', 'https://invidious.f5.si',
    'https://invidious.jing.rocks', 'https://inv.tux.pizza', 'https://invidious.adminforge.de',
    'https://invidious.reallyaweso.me', 'https://invidious.privacydev.net',
]


def vid_of(s):
    m = re.search(r'(?:v=|youtu\.be/|shorts/|embed/)([A-Za-z0-9_-]{11})', s)
    return m.group(1) if m else s.strip()


def jget(url, timeout=15):
    req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': '*/*'})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode('utf-8', 'replace'))


def get_bytes(url, timeout=90, limit=40 * 1024 * 1024):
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


def download(vid, out_path, tries=30, budget=420):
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
        fmts = [f for f in (j.get('formatStreams') or []) if f.get('url')]
        if not fmts:
            fmts = [f for f in (j.get('adaptiveFormats') or []) if f.get('url') and 'mp4' in (f.get('type') or f.get('mimeType') or '')]
        fmts.sort(key=lambda f: (0 if str(f.get('itag')) == '18' else 1, int(f.get('height') or 9999)))
        itags = [f.get('itag') for f in fmts[:3]] or [18]
        for itag in itags:
            try:
                data = get_bytes(host + f'/latest_version?id={vid}&itag={itag}&local=true')
            except Exception as e:
                print(f'[fail] {host} itag {itag}: {type(e).__name__}', flush=True)
                continue
            if len(data) < 20000:
                print(f'[fail] {host} itag {itag}: too small', flush=True)
                continue
            out_path.write_bytes(data)
            print(f'[ok] {host} itag {itag} «{title}» {len(data)//1024}KB -> {out_path}', flush=True)
            return host, itag, title
    raise SystemExit('no Invidious instance worked')


if __name__ == '__main__':
    if len(sys.argv) < 3:
        raise SystemExit(__doc__)
    download(vid_of(sys.argv[1]), sys.argv[2])
