#!/usr/bin/env python3
"""[v15] harat-syria fixes: jumpFromPlane phase, city 32 buildings on low, firePrev reset on weapon switch,
FPS gun pose visible, placeAt hides centre msg, systest restores settings+tier + fps_gun_visible, shot tweaks."""
import io, os, json, hashlib

def rd(p):
    with io.open(p, 'r', encoding='utf-8') as f: return f.read()
def wr(p, s):
    with io.open(p, 'w', encoding='utf-8') as f: f.write(s)

OPS = json.loads('{"src_sha": "bd5626add1fea867b656844e74dd85b11230beee5c9cd56eefe281a9104e9bb8", "dst_sha": "c0f008219d03746573202fba019f8ea7cb7220083e978b12ae9b06ba1bac23ae", "reps": [["  showCentre(\\'اهبط بالباراشوت!\\');\\n  applyFog();\\n}", "  showCentre(\\'اهبط بالباراشوت!\\');\\n  setPlanePhase(\\'freefall\\');\\n}"], ["      if (Math.abs(x) > 188 || Math.abs(z) > 188) continue;\\n      if (gq().palms > 1 && (bi % 2 === 1)) { bi++; continue; }\\n      const t = btypes[(bi++) % btypes.length];", "      if (Math.abs(x) > 188 || Math.abs(z) > 188) continue;\\n      const t = btypes[(bi++) % btypes.length];"], ["function applyWeaponVisual() {\\n  const w = WEAPONS[PL.weapon] || WEAPONS.ak47;\\n  PL.mag = w.mag;", "function applyWeaponVisual() {\\n  const w = WEAPONS[PL.weapon] || WEAPONS.ak47;\\n  PL.mag = w.mag; PL.firePrev = false;"], ["      _fpsP.set(PL.x, eyeY, PL.z).addScaledVector(_fpsF, 0.17 + 0.32).addScaledVector(_fpsR, 0.15).addScaledVector(_fpsU, -0.14);\\n      _fpsGQ.copy(_fpsQ).multiply(_fpsOff.setFromEuler(_fpsE2.set(-0.012, Math.PI + 0.13, 0.05, \\'YXZ\\')));", "      _fpsP.set(PL.x, eyeY, PL.z).addScaledVector(_fpsF, 0.17 + 0.45).addScaledVector(_fpsR, 0.16).addScaledVector(_fpsU, -0.15);\\n      _fpsGQ.copy(_fpsQ).multiply(_fpsOff.setFromEuler(_fpsE2.set(-0.02, Math.PI + 0.16, 0.06, \\'YXZ\\')));"], ["  document.getElementById(\\'bJumpPlane\\').style.display = \\'none\\';\\n  closeChute();\\n  applyFog();\\n}", "  document.getElementById(\\'bJumpPlane\\').style.display = \\'none\\';\\n  closeChute(); hideCentre();\\n  applyFog();\\n}"], ["  const savedView = settings.view, savedG = settings.g;", "  const savedView = settings.view, savedG = settings.g, savedTier = settings.tier;"], ["  settings.view = savedView; G.view = savedView; settings.g = savedG; try { applySettings(); } catch (e) {}\\n  out.ok", "  settings.view = savedView; G.view = savedView; settings.g = savedG; settings.tier = savedTier; try { applySettings(); } catch (e) {}\\n  try { saveSettings(); } catch (e) {}\\n  out.ok"], ["  if (name === \\'fps\\' || name === \\'fps_shoot\\' || name === \\'scope\\' || name === \\'loot\\') settings.view = \\'fps\\';\\n  G.view = settings.view;", "  if (name === \\'fps\\' || name === \\'fps_shoot\\' || name === \\'scope\\' || name === \\'loot\\') settings.view = \\'fps\\';\\n  G.view = settings.view;\\n  { const bvx = $(\\'bView\\'); if (bvx) bvx.textContent = settings.view === \\'fps\\' ? \\'منظور ٣\\' : \\'منظور ١\\'; }"], ["    simulate(10); jumpFromPlane(); PL.pitch = 0.26; simulate(6.2); updateCamera(0.016, true); G.camLock = true; return;", "    simulate(10); jumpFromPlane(); PL.pitch = 0.14; simulate(6.2); updateCamera(0.016, true); G.camLock = true; return;"], ["    const dF = camera.position.distanceTo(gunPivot.getWorldPosition(W1));\\n    settings.view = \\'tps\\'; G.view = \\'tps\\'; step(0.2);", "    const dF = camera.position.distanceTo(gunPivot.getWorldPosition(W1));\\n    camera.updateMatrixWorld(true);\\n    const ndcFps = gunPivot.getWorldPosition(W1).project(camera);\\n    settings.view = \\'tps\\'; G.view = \\'tps\\'; step(0.2);"], ["    ok(\\'fps_gun_close\\', dF < 0.85, Math.round(dF * 100) / 100);\\n    ok(\\'tps_gun_far\\', dT > 1.2, Math.round(dT * 100) / 100);", "    ok(\\'fps_gun_close\\', dF < 0.85, Math.round(dF * 100) / 100);\\n    ok(\\'fps_gun_visible\\', Math.abs(ndcFps.x) < 0.95 && ndcFps.y > -0.95 && ndcFps.y < 0.9 && ndcFps.z < 1, { x: Math.round(ndcFps.x * 100) / 100, y: Math.round(ndcFps.y * 100) / 100 });\\n    ok(\\'tps_gun_far\\', dT > 1.2, Math.round(dT * 100) / 100);"]]}')

p = 'demo/game.html'
cur = rd(p)
h = hashlib.sha256(cur.encode('utf-8')).hexdigest()
if h == OPS['dst_sha']:
    print('game.html already v15')
elif h == OPS['src_sha']:
    s = cur
    for a, b in OPS['reps']:
        c = s.count(a)
        if c != 1:
            raise SystemExit('anchor count ' + str(c))
        s = s.replace(a, b)
    h2 = hashlib.sha256(s.encode('utf-8')).hexdigest()
    if h2 != OPS['dst_sha']:
        raise SystemExit('result sha mismatch ' + h2)
    wr(p, s)
    print('game.html patched v15', len(s), h2[:12])
else:
    raise SystemExit('game.html unexpected sha ' + h)
