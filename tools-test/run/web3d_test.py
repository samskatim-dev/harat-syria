import sys, pathlib, time, traceback, subprocess, shutil
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import common

SPECS = {
    'three': dict(tid='three', name='three.js', cat='3D ويب',
                  what='3D داخل المتصفح (WebGL) — مستعمل عنا بألعاب ومجسمات.',
                  port=8123),
    'babylon': dict(tid='babylon', name='Babylon.js', cat='3D ويب',
                    what='محرّك 3D وألعاب كامل بالمتصفح (Apache-2.0).',
                    port=8125),
}

def main(tid):
    s = SPECS[tid]
    t0 = time.time()
    out = common.outdir(tid)
    proj = pathlib.Path(f'tools-test/{tid}').resolve()
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(s['port']), '--bind', '127.0.0.1'],
                           cwd=str(proj), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(2)
    try:
        r = subprocess.run(['node', 'render.mjs', str(s['port'])], cwd=str(proj), capture_output=True, text=True, timeout=900)
        (out / 'render.log').write_text((r.stdout or '') + '\n' + (r.stderr or ''), encoding='utf-8')
        print((r.stdout or '')[-600:])
        if r.returncode != 0:
            raise RuntimeError('render.mjs فشل: ' + ((r.stderr or r.stdout or '')[-600:]))
    finally:
        srv.terminate()
    fdir = proj / 'frames'
    n = len(list(fdir.glob('*.png')))
    if n < 30:
        raise RuntimeError(f'فريمات قليلة: {n}')
    common.run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-framerate', '30', '-i', str(fdir / '%05d.png'),
                '-frames:v', '150', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-pix_fmt', 'yuv420p', str(out / f'{tid}.mp4')])
    shutil.rmtree(fdir, ignore_errors=True)
    p = common.probe(out / f'{tid}.mp4')
    common.poster(out / f'{tid}.mp4', out / f'{tid}.jpg', 2.0)
    ok = p.get('width') == 1080 and p.get('height') == 1920 and (p.get('duration') or 0) >= 4.5
    note = (f"طلع {p.get('width')}×{p.get('height')} · {p.get('duration')} ث — مشهد 3D حقيقي (WebGL برمجي بكروم بلا واجهة) "
            f"والتقطنا 150 فريم عبر Puppeteer. الوقت {time.time()-t0:.0f} ث.")
    common.emit(tid, ok, s['name'], s['cat'], s['what'], note,
                media=[{'type': 'video', 'file': f'{tid}.mp4', 'poster': f'{tid}.jpg'}],
                extra={'الدقة': f"{p.get('width')}×{p.get('height')}", 'المدة': f"{p.get('duration')} ث", 'الوقت': f"{time.time()-t0:.0f} ث"},
                seconds=time.time() - t0)

if __name__ == '__main__':
    tid = sys.argv[1]
    try:
        main(tid)
    except Exception as e:
        s = SPECS.get(tid, {'name': tid, 'cat': '3D ويب', 'what': ''})
        common.emit(tid, False, s['name'], s['cat'], s['what'], f"فشل: {type(e).__name__}: {e}"[:500])
        traceback.print_exc()
