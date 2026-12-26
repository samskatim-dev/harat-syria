# -*- coding: utf-8 -*-
"""Harat Syria v3 patch: applies to the decoded live game.js
 - replaces the AST module with assets_module_v3.js
 - camera collision + higher offset + photoCam hook
 - open-street spawn for city()/teleport + safe landing
 - 3D sea surface west of the coast + coastline fix + Qasioun + bigger landmarks
 - map labels: small/tiny city names hidden on the big map until zoomed (minimap)
 - SY.api.qa()/shot() helpers for browser verification
Usage: python3 patch_v3.py <in_game.js> <out_game.js> <assets_module_v3.js>
"""
import io, re, sys

SRC, OUT, MOD = sys.argv[1:4]
s = io.open(SRC, encoding='utf-8').read()
mod = io.open(MOD, encoding='utf-8').read()

if 'V3_PATCH_OK' in s:
    io.open(OUT, 'w', encoding='utf-8').write(s)
    print('already v3')
    sys.exit(0)

def rep(old, new, cnt=1):
    global s
    if old not in s:
        raise SystemExit('V3 anchor not found: ' + old[:160])
    s = s.replace(old, new, cnt)

def cut_between(start, end, new):
    global s
    i = s.find(start)
    if i < 0: raise SystemExit('V3 start not found: ' + start[:120])
    j = s.find(end, i + len(start))
    if j < 0: raise SystemExit('V3 end not found: ' + end[:120])
    s = s[:i] + new + s[j:]

# ---------- 1) replace AST module ----------
i = s.find('/* =====================================================================\n   مجسمات 3D حقيقية')
if i < 0: raise SystemExit('AST module start not found')
j = s.find('/* ------------------------------ boot ------------------------------ */', i)
if j < 0: raise SystemExit('AST module end (boot) not found')
s = s[:i] + mod + '\n' + s[j:]

# ---------- 2) initPlayerMesh: keep aligned rotation ----------
rep("      rig.scene.position.set(0,0,0); rig.scene.rotation.set(0,0,0);",
    "      rig.scene.position.set(0,0,0); rig.scene.rotation.set(0,(AST.charCfg&&AST.charCfg[key]&&AST.charCfg[key].rotY)||0,0);")

# ---------- 3) posePlayerWeapon (AST branch) ----------
cut_between("function posePlayerWeapon(){", "/* ------------------------------ bots ------------------------------ */", """function posePlayerWeapon(){
  if(!playerWeapon || !player) return;
  if(!player.alive || player.view==='fps' || player.parachute || player.inCar){ playerWeapon.visible=false; return; }
  if(AST.playerRig && !AST.useOldPlayer){
    var slot = player.slots[player.slot];
    var wid = slot ? slot.id : 'akm';
    if(AST.playerWeaponId !== wid){ AST.playerWeaponId = wid; astSetPlayerWeapon(wid, playerWeapon); }
    if(playerMesh) playerMesh.updateMatrixWorld(true);
    var hp = astHandWorld('Hand.R');
    if(!hp){ playerWeapon.visible=false; return; }
    playerWeapon.visible = true;
    var rl2 = 0, ads2 = player.ads? 1 : 0;
    if(player.reloading>0){
      var p2 = 1 - clamp(player.reloading/Math.max(0.2,player.reloadTotal||2),0,1);
      rl2 = Math.sin(p2*PI)*0.75;
    }
    var kick = Math.min(1, (player.recoil||0)*1.8);
    playerWeapon.position.set(hp.x, hp.y - 0.02, hp.z);
    playerWeapon.rotation.x = -player.pitch - kick*0.12 - rl2*0.22;
    playerWeapon.rotation.y = player.yaw + 0.05 - ads2*0.02;
    playerWeapon.rotation.z = rl2*0.5 + (player.stance===2?0.25:0) + (player.stance===1?0.10:0) + kick*0.03;
    return;
  }
  playerWeapon.visible = true;
  var stanceY = player.stanceY || 0;
  var baseY = 1.22 - stanceY*0.78;
  var ads = player.ads? 1:0;
  var fx=Math.sin(player.yaw), fz=Math.cos(player.yaw);
  var rx=-Math.cos(player.yaw), rz=Math.sin(player.yaw);
  var fwd = 0.34 + ads*0.10 - player.recoil*0.10;
  var right = 0.17 - ads*0.11;
  var wy = player.y + baseY + 0.02 - (player.reloading>0 ? Math.sin((1-clamp(player.reloading/Math.max(0.2,player.reloadTotal||2),0,1))*PI)*0.16 : 0);
  playerWeapon.position.set(player.x + fx*fwd + rx*right, wy, player.z + fz*fwd + rz*right);
  var rl = 0;
  if(player.reloading>0){
    var p = 1 - clamp(player.reloading/Math.max(0.2,player.reloadTotal||2),0,1);
    rl = Math.sin(p*PI)*0.7;
  }
  playerWeapon.rotation.x = -player.pitch - player.recoil*0.12;
  playerWeapon.rotation.y = player.yaw;
  playerWeapon.rotation.z = rl + (player.stance===2?0.3:0);
}
""")

# ---------- 4) camera collision + higher offset ----------
cut_between("function updateCamera(dt){", "var _lobbyCam = 0;", """function camBlockedAt(x,z,y){
  var l = nearColliders(x,z,0.9);
  for(var i=0;i<l.length;i++){
    var c=l[i]; if(c.noSolid) continue;
    if(y > c.h + 0.25) continue;
    var nx=clamp(x,c.x0,c.x1), nz=clamp(z,c.z0,c.z1);
    var dx=x-nx, dz=z-nz;
    if(dx*dx+dz*dz < 0.36*0.36) return true;
  }
  return false;
}
function updateCamera(dt){
  var dir = aimDirFromYawPitch(player.yaw, player.pitch);
  var ey = player.y + playerEyeH();
  if(SY.photoCam){
    var pc=SY.photoCam;
    camera.position.set(pc.x, pc.y, pc.z);
    camera.lookAt(pc.tx, pc.ty, pc.tz);
    if(Math.abs(camera.fov-62)>0.1){ camera.fov=lerp(camera.fov,62,0.5); camera.updateProjectionMatrix(); }
    return;
  }
  var slot=player.slots[player.slot];
  var zoom = (player.ads && slot && !player.parachute)? wStat(slot,'zoom') : 1;
  var targetFov = 68/zoom;
  if(Math.abs(camera.fov-targetFov)>0.05){ camera.fov = lerp(camera.fov, targetFov, 0.4); camera.updateProjectionMatrix(); }
  if(player.view==='fps' || zoom>1.6){
    camera.position.set(player.x + dir.x*0.25, ey, player.z + dir.z*0.25);
    camera.lookAt(player.x + dir.x*10, ey + dir.y*10, player.z + dir.z*10);
    return;
  }
  var rightX=-Math.cos(player.yaw), rightZ=Math.sin(player.yaw);
  var backX=-dir.x, backZ=-dir.z; var bl=Math.sqrt(backX*backX+backZ*backZ)||1;
  var ads = player.ads? 1:0;
  var want = 3.65 - ads*1.15;
  var side = 0.64 + ads*0.10;
  var cy = Math.max(player.y+0.75, ey + 0.55 - ads*0.06 - dir.y*0.55);
  var sol = null;
  var tries = [[want, side],[want*0.78, side*0.65],[want*0.55, side*0.45],[want*0.32, side*0.25]];
  for(var ti=0; ti<tries.length && !sol; ti++){
    var d0 = tries[ti][0], s0 = tries[ti][1];
    var ox = backX/bl*d0 + rightX*s0, oz = backZ/bl*d0 + rightZ*s0;
    var dl = Math.sqrt(ox*ox+oz*oz)||1;
    var hit = wallDistance(player.x, player.z, ox/dl, oz/dl, dl+0.4, false);
    var lim = Math.min(dl, Math.max(0.75, hit-0.55));
    var k = lim/dl;
    var cx = player.x + ox*k, cz = player.z + oz*k;
    if(!camBlockedAt(cx, cz, cy)) sol = {x:cx, z:cz};
  }
  if(!sol){
    sol = { x: player.x - dir.x*0.9, z: player.z - dir.z*0.9 };
    if(camBlockedAt(sol.x, sol.z, cy)) sol = { x: player.x, z: player.z };
  }
  camera.position.set(sol.x, cy, sol.z);
  camera.lookAt(sol.x + dir.x*50, cy + dir.y*50, sol.z + dir.z*50);
}
""")

# ---------- 5) coastline (closer to real Syria) ----------
old_sea = re.search(r"var SEA_COAST_LL = \[\[.*?\]\];", s)
if not old_sea: raise SystemExit('SEA_COAST_LL line not found')
new_sea = "var SEA_COAST_LL = [[35.86,34.50],[35.86,34.68],[35.87,34.85],[35.88,34.95],[35.90,35.05],[35.85,35.14],[35.79,35.25],[35.78,35.35],[35.77,35.45],[35.76,35.55],[35.78,35.66],[35.82,35.75],[35.88,35.85],[35.92,35.93]];"
s = s[:old_sea.start()] + new_sea + s[old_sea.end():]

rep("""[35.98,33.50],[36.03,33.65],[36.06,33.85],[36.10,34.00],[36.18,34.15],[36.25,34.30],[36.32,34.45],[36.35,34.62],
  [36.20,34.66],[36.05,34.62],[35.95,34.57],[35.86,34.50],
  [35.88,34.68],[35.90,34.80],[35.87,34.93],[35.88,35.10],[35.84,35.25],[35.88,35.40],[35.88,35.55],[35.84,35.70],
  [35.86,35.85]""",
"""[35.98,33.50],[36.03,33.65],[36.06,33.85],[36.10,34.00],[36.18,34.15],[36.25,34.30],[36.32,34.45],[36.35,34.62],
  [36.20,34.66],[36.05,34.62],[35.95,34.57],[35.86,34.50],
  [35.86,34.68],[35.87,34.85],[35.88,34.95],[35.90,35.05],[35.85,35.14],[35.79,35.25],[35.78,35.35],[35.77,35.45],
  [35.76,35.55],[35.78,35.66],[35.82,35.75],[35.88,35.85],[35.92,35.93]""")

# ---------- 6) open spots + buildGround + 3D sea ----------
rep("/* ------------------------------ الطرق ------------------------------ */", """/* ------- نقاط أرض مفتوحة (شوارع/ساحات) ------- */
function openSpot(cx, cz, minR, prefA){
  var a0 = (prefA===undefined) ? 0 : prefA;
  for(var ring=0; ring<16; ring++){
    var rr = (minR||1.6) + ring*1.7;
    var steps = Math.max(10, Math.round(rr*2.2));
    for(var q=0; q<steps; q++){
      var a = a0 + (q/steps)*TAU + (ring%2)*0.31;
      var x = cx + Math.cos(a)*rr, z = cz + Math.sin(a)*rr;
      if(!inSyria(x,z)) continue;
      if(!spotClear(x,z,1.7)) continue;
      if(nearColliders(x,z,1.2).length>0 && !spotClear(x,z,1.7)) continue;
      return {x:x, z:z, face: Math.atan2(cx-x, cz-z)};
    }
  }
  return {x:cx, z:cz};
}
function cityOpenSpot(c){
  if(c._spawn) return c._spawn;
  var plazaR = Math.max(8, c.r*0.30);
  var a0 = (c.biome==='coast') ? 0.12 : 0.72;
  var best=null, bs=1e9;
  var lim = c.r*1.05;
  for(var dx=-lim; dx<=lim; dx+=2.4){
    for(var dz=-lim; dz<=lim; dz+=2.4){
      var d=Math.sqrt(dx*dx+dz*dz);
      if(d < plazaR+3.2 || d > lim) continue;
      var x=c.x+dx, z=c.z+dz;
      if(!inSyria(x,z)) continue;
      if(!spotClear(x,z,1.75)) continue;
      var ang=Math.atan2(dz,dx);
      var ad=Math.abs(Math.atan2(Math.sin(ang-a0), Math.cos(ang-a0)));
      var score = Math.abs(d-(plazaR+5.5))*0.6 + ad*8;
      if(score<bs){ bs=score; best={x:x, z:z, face:Math.atan2(-dx,-dz)}; }
    }
  }
  if(best){ c._spawn=best; return best; }
  var sp=openSpot(c.x, c.z, plazaR+3.5, a0);
  sp.face = Math.atan2(c.x-sp.x, c.z-sp.z);
  c._spawn=sp; return sp;
}

/* ------------------------------ الطرق ------------------------------ */""")

cut_between("function buildGround(){", "function buildSyria(){", """function buildGround(){
  var W = GEO.x1-GEO.x0, H = GEO.z1-GEO.z0;
  var cw = 2048, ch = Math.round(2048*H/W);
  var cv = document.createElement('canvas'); cv.width=cw; cv.height=ch;
  var g = cv.getContext('2d');
  drawSyriaMap(g, cw, ch, { grain:true, labels:false, cities:false });
  var tex = new T.CanvasTexture(cv);
  tex.encoding = T.sRGBEncoding; tex.anisotropy = 4;
  tex.generateMipmaps = false; tex.minFilter = T.LinearFilter;
  MATS.groundWorld = new T.MeshLambertMaterial({ map: tex });
  var geo = new T.PlaneGeometry(W, H, 1, 1);
  var m = new T.Mesh(geo, MATS.groundWorld);
  m.rotation.x = -PI/2;
  m.position.set((GEO.x0+GEO.x1)/2, 0, (GEO.z0+GEO.z1)/2);
  m.receiveShadow = true;
  scene.add(m);
  var far = new T.Mesh(new T.PlaneGeometry(6000,6000), new T.MeshLambertMaterial({ color:0x9d8f75 }));
  far.rotation.x=-PI/2; far.position.set(0,-0.25,0); scene.add(far);
}

/* سطح ماء ثلاثي الأبعاد للبحر المتوسط غرب الساحل */
function buildSea3D(){
  if(SY._seaMesh) return;
  var pts = SEA_COAST_LL;
  var pos = [], wx0 = GEO.x0 + 0.5, wy = 0.06;
  for(var i=0;i<pts.length-1;i++){
    var ax=llx(pts[i][0]), az=llz(pts[i][1]), bx=llx(pts[i+1][0]), bz=llz(pts[i+1][1]);
    // مربع بين نقطتين ساحليتين والحافة الغربية
    pos.push(ax,wy,az, wx0,wy,az, bx,wy,bz,  wx0,wy,az, wx0,wy,bz, bx,wy,bz);
  }
  var g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos,3));
  g.computeVertexNormals();
  var mat;
  if(T.MeshStandardMaterial) mat = new T.MeshStandardMaterial({ color:0x2c6c9c, roughness:0.22, metalness:0.05, side:T.DoubleSide });
  else mat = new T.MeshLambertMaterial({ color:0x2c6c9c, side:T.DoubleSide });
  var mesh = new T.Mesh(g, mat);
  mesh.renderOrder = 1;
  scene.add(mesh); SY._seaMesh = mesh;
  // شريط رغوة أبيض رفيع على خط الساحل
  var fp = [];
  for(var k=0;k<pts.length-1;k++){
    var sax=llx(pts[k][0]), saz=llz(pts[k][1]), sbx=llx(pts[k+1][0]), sbz=llz(pts[k+1][1]);
    fp.push(sax+1.2,0.085,saz, sax-2.8,0.085,saz, sbx+1.2,0.085,sbz,  sax-2.8,0.085,saz, sbx-2.8,0.085,sbz, sbx+1.2,0.085,sbz);
  }
  var fg = new T.BufferGeometry();
  fg.setAttribute('position', new T.Float32BufferAttribute(fp,3));
  fg.computeVertexNormals();
  var foam = new T.Mesh(fg, new T.MeshLambertMaterial({ color:0xdcecf2, side:T.DoubleSide }));
  foam.renderOrder = 2;
  scene.add(foam); SY._seaFoam = foam;
}
""")

rep("  buildGround();\n  // جزيرة أرواد", "  buildGround();\n  buildSea3D();\n  // جزيرة أرواد")

# ---------- 7) landmarks bigger + Qasioun ----------
rep("""      // منارة + مرفأ
      B.mesh('plaster', new T.CylinderGeometry(1.2,1.9,12,12), x, 6, z, [0.96,0.95,0.9]);
      B.mesh('flat', new T.CylinderGeometry(1.4,1.4,1.5,12), x, 12.7, z, [0.85,0.25,0.2]);
      B.mesh('flat', new T.ConeGeometry(1.6,1.8,12), x, 14.4, z, [0.85,0.25,0.2]);
      addCollider(x,z,3.4,3.4,12);""",
"""      // منارة + مرفأ (منارة عالية ٢٤ م تبان من بعيد)
      B.mesh('plaster', new T.CylinderGeometry(1.6,2.8,21,14), x, 10.5, z, [0.96,0.95,0.9]);
      B.mesh('flat', new T.CylinderGeometry(2.0,2.0,2.6,14), x, 22.0, z, [0.85,0.25,0.2]);
      B.mesh('flat', new T.ConeGeometry(2.2,2.6,14), x, 24.6, z, [0.85,0.25,0.2]);
      B.mesh('flat', new T.CylinderGeometry(0.06,0.06,2.2,6), x, 26.8, z, [0.8,0.8,0.8]);
      addCollider(x,z,4.6,4.6,21);""")

rep("""      // أعمدة تدمر + قوس النصر + المسرح
      for(var i=0;i<6;i++){
        var cx=x-6+i*2.6, cz=z-4+i*1.0;
        B.mesh('stone', new T.CylinderGeometry(0.42,0.5,6.4,10), cx, 3.2, cz, [1,0.95,0.86]);
        B.box('stone', 1.2,0.32,1.2, cx, 6.55, cz, [0.95,0.9,0.82]);
        addCollider(cx,cz,1.0,1.0,6.4);
      }
      // قوس النصر
      B.mesh('stone', new T.TorusGeometry(2.4,0.36,6,12,PI), x+6, 4.6, z+6, [0.96,0.9,0.8], 0, 0, 0);
      B.mesh('stone', new T.CylinderGeometry(0.5,0.55,4.6,8), x+3.6, 2.3, z+6, [0.96,0.9,0.8]);
      B.mesh('stone', new T.CylinderGeometry(0.5,0.55,4.6,8), x+8.4, 2.3, z+6, [0.96,0.9,0.8]);
      addCollider(x+3.6,z+6,1.2,1.2,4.8); addCollider(x+8.4,z+6,1.2,1.2,4.8);""",
"""      // أعمدة تدمر + قوس النصر + المسرح (أعلى وأوضح)
      for(var i=0;i<8;i++){
        var cx=x-6+i*2.4, cz=z-4+i*1.0;
        B.mesh('stone', new T.CylinderGeometry(0.50,0.60,9.6,12), cx, 4.8, cz, [1,0.95,0.86]);
        B.box('stone', 1.5,0.42,1.5, cx, 9.8, cz, [0.95,0.9,0.82]);
        addCollider(cx,cz,1.2,1.2,9.6);
      }
      // قوس النصر
      B.mesh('stone', new T.TorusGeometry(3.3,0.46,6,14,PI), x+6, 6.2, z+6, [0.96,0.9,0.8], 0, 0, 0);
      B.mesh('stone', new T.CylinderGeometry(0.6,0.66,6.2,10), x+2.7, 3.1, z+6, [0.96,0.9,0.8]);
      B.mesh('stone', new T.CylinderGeometry(0.6,0.66,6.2,10), x+9.3, 3.1, z+6, [0.96,0.9,0.8]);
      addCollider(x+2.7,z+6,1.4,1.4,6.4); addCollider(x+9.3,z+6,1.4,1.4,6.4);""")

rep("""      // نواعير حماة
      for(var k=0;k<2;k++){
        var wx=x-5+k*10, wz=z-1-k*2;
        B.mesh('wood', new T.TorusGeometry(2.4,0.2,7,20), wx, 3.0, wz, [0.52,0.36,0.2], 0, 0, PI/2);
        B.mesh('wood', new T.CylinderGeometry(0.18,0.18,4.2,6), wx, 2.6, wz, [0.42,0.3,0.16], 0, 0, PI/2);
        addCollider(wx,wz,1.2,4.4,4.2);
      }""",
"""      // نواعير حماة (كبيرة)
      for(var k=0;k<2;k++){
        var wx=x-5+k*11, wz=z-1-k*2;
        B.mesh('wood', new T.TorusGeometry(4.2,0.32,8,22), wx, 4.4, wz, [0.52,0.36,0.2], 0, 0, PI/2);
        B.mesh('wood', new T.CylinderGeometry(0.26,0.26,4.2,8), wx, 4.2, wz, [0.42,0.3,0.16], 0, 0, PI/2);
        addCollider(wx,wz,1.4,8.0,8.0);
      }""")

rep("""      // قلعة حلب على تلّة
      B.mesh('stone', new T.CylinderGeometry(17,23,7,18), x, 3.5, z, [0.86,0.78,0.64]);
      addCollider(x,z,30,30,7);""",
"""      // قلعة حلب على تلّة
      B.mesh('stone', new T.CylinderGeometry(18,25,9,20), x, 4.5, z, [0.86,0.78,0.64]);
      addCollider(x,z,32,32,9);
      // برج القلعة العالي
      box('stone', 8,22,8, 6, 20, -8, [0.93,0.86,0.73]); coll(6,-8,8.4,8.4,22);
      B.mesh('flat', new T.ConeGeometry(6.2,4.5,4), x+6, 33, z-8, [0.86,0.78,0.64], 0, PI/4, 0);""")

rep("      addCitySignQuad(B, 'damascus', x-10, 8, z+10.3, 0, 9, 1.9);",
"""      addCitySignQuad(B, 'damascus', x-10, 8, z+10.3, 0, 9, 1.9);
      // جبل قاسيون شمال غرب دمشق (بقمة ثلج)
      var qx = x - 54, qz = z - 58;
      B.mesh('rock', new T.ConeGeometry(38, 46, 16, 2), qx, 23, qz, [0.46,0.44,0.39], 0, 0.5, 0);
      B.mesh('rock', new T.ConeGeometry(15, 18, 12, 2), qx+1, 38, qz+1, [0.88,0.9,0.93], 0, 0.2, 0);
      addCollider(qx, qz, 30, 30, 22);""")

# ---------- 8) landPlayer safe ----------
cut_between("function landPlayer(){", "/* ------------------------------ bots AI", """function landPlayer(){
  player.parachute=false;
  if(SY._canopy) SY._canopy.visible=false;
  if(!spotClear(player.x, player.z, 1.0)){
    var sp = openSpot(player.x, player.z, 1.0);
    player.x = sp.x; player.z = sp.z; player.y = groundHeightAt(sp.x, sp.z, 0);
  }
  zoneMsg(cityNameAt(player.x,player.z), 2.2);
  checkCityBanner(true);
}

""")

# ---------- 9) SY.api: open city/teleport + qa/shot/photo ----------
rep("""  teleport:function(x,z){ if(player){ player.x=x; player.z=z; player.y=0; player.parachute=false; if(SY._canopy) SY._canopy.visible=false; } },
  city:function(id){ var c=CITY_BY_ID[id]; if(c && player){ player.x=c.x; player.z=c.z+c.r*0.1; player.y=0; player.parachute=false; if(SY._canopy) SY._canopy.visible=false; } },""",
"""  teleport:function(x,z){ if(player){ var sp=openSpot(x,z,1.2); player.x=sp.x; player.z=sp.z; player.y=groundHeightAt(sp.x,sp.z,0); player.vy=0; player.onGround=true; player.parachute=false; if(SY._canopy) SY._canopy.visible=false; } },
  city:function(id){ var c=CITY_BY_ID[id]; if(c && player){ var sp=cityOpenSpot(c); player.x=sp.x; player.z=sp.z; player.y=groundHeightAt(sp.x,sp.z,0); player.vy=0; player.onGround=true; player.parachute=false; if(sp.face!==undefined) player.yaw=sp.face; player.pitch=-0.05; if(SY._canopy) SY._canopy.visible=false; } },
  photo:function(x,y,z,tx,ty,tz){ if(x===undefined) SY.photoCam=null; else SY.photoCam={x:x,y:y,z:z,tx:tx,ty:ty,tz:tz}; },
  qa:function(){
    var rig=AST.playerRig;
    var out={ build:SY.build, state:SY.state, rig:!!rig, useOld:AST.useOldPlayer, bones: rig?Object.keys(rig.bones).length:0, handR:null, weaponVis:false, weaponCh:0, wpnDist:-1, camDist:-1 };
    if(rig){ var h=astHandWorld('Hand.R'); if(h) out.handR=[+h.x.toFixed(2),+h.y.toFixed(2),+h.z.toFixed(2)]; }
    if(playerWeapon){ out.weaponVis=!!playerWeapon.visible; out.weaponCh=playerWeapon.children.length; if(out.handR) out.wpnDist=+Math.sqrt(Math.pow(playerWeapon.position.x-out.handR[0],2)+Math.pow(playerWeapon.position.z-out.handR[2],2)).toFixed(2); }
    if(player){ out.playerP=[+player.x.toFixed(1),+player.y.toFixed(2),+player.z.toFixed(1)]; out.yaw=+player.yaw.toFixed(2); out.city=cityNameAt(player.x,player.z); out.camDist=+Math.sqrt(Math.pow(camera.position.x-player.x,2)+Math.pow(camera.position.z-player.z,2)).toFixed(2); out.blocked=camBlockedAt(camera.position.x,camera.position.z,camera.position.y); }
    out.camP=[+camera.position.x.toFixed(1),+camera.position.y.toFixed(1),+camera.position.z.toFixed(1)];
    out.assets=astSummary();
    out.sea=!!SY._seaMesh;
    return out;
  },
  shot:function(kind){
    if(!player) return 'noplayer';
    function clearBots(){ for(var i=0;i<bots.length;i++){ bots[i].alive=false; } aliveCount=1; ZONE.on=false; }
    function put(x,z,yaw){ player.x=x; player.z=z; player.y=0; player.vy=0; player.onGround=true; player.parachute=false; player.alive=true; player.hp=100; if(SY._canopy) SY._canopy.visible=false; if(yaw!==undefined) player.yaw=yaw; player.pitch=-0.05; }
    if(kind==='char'){
      clearBots();
      var sp=cityOpenSpot(CITY_BY_ID['damascus']);
      put(sp.x, sp.z, sp.face||0);
      var fx=Math.sin(player.yaw), fz=Math.cos(player.yaw), rx=-Math.cos(player.yaw), rz=Math.sin(player.yaw);
      SY.photoCam={ x: player.x + fx*1.75 - rx*0.6, y: 1.35, z: player.z + fz*1.75 - rz*0.6, tx: player.x + fx*0.1, ty: 1.10, tz: player.z + fz*0.1 };
      return 'char';
    }
    if(kind==='street'){
      clearBots();
      var best=null;
      var pref=['aleppo','damascus','homs'];
      for(var pi=0; pi<pref.length && !best; pi++){
        var cc=CITY_BY_ID[pref[pi]]; var bd=1e9;
        for(var ri=0; ri<ROADS.length; ri++){
          var rd=ROADS[ri]; if(!rd.hwy) continue;
          for(var d=0; d<rd.len; d+=6){ var p=roadPoint(rd,d); var dd=dist2(p.x,p.z,cc.x,cc.z); if(dd<bd){ bd=dd; best={road:rd,d:d,city:cc}; } }
        }
        if(best && bd > 110*110) best=null;
      }
      if(!best){ var rd0=ROADS[0]; best={road:rd0, d:rd0.len*0.5, city:null}; }
      var pp=roadPoint(best.road, best.d);
      var L=Math.sqrt(pp.dx*pp.dx+pp.dz*pp.dz)||1;
      var ux=pp.dx/L, uz=pp.dz/L;
      var sx=pp.x + (-uz)*4.0, sz=pp.z + ux*4.0;
      var sp2=openSpot(sx, sz, 1.4, 0.5);
      var ry=Math.atan2(ux, uz);
      put(sp2.x, sp2.z, ry);
      if(AST.trafficIMs && AST.trafficIMs.length && TRAFFIC.length){
        var tr=TRAFFIC[0]; tr.road=best.road; tr.d=best.d+8; tr.dir=1; tr.m=0;
        var tr2=TRAFFIC[1]; if(tr2){ tr2.road=best.road; tr2.d=best.d-16; tr2.dir=-1; tr2.m=(AST.cars.length>1?1:0); }
        astTrafficCounts(); updateTraffic(0);
        SY.photoCam={ x: sp2.x - ux*6 + (-uz)*2.2, y: 3.7, z: sp2.z - uz*6 + ux*2.2, tx: tr.x, ty: 1.0, tz: tr.z };
      } else {
        SY.photoCam={ x: sp2.x - ux*6, y: 3.4, z: sp2.z - uz*6, tx: pp.x + ux*10, ty: 1.0, tz: pp.z + uz*10 };
      }
      return 'street'+(best.city?(':'+best.city.id):'');
    }
    if(kind==='coast'){
      clearBots();
      var c2=CITY_BY_ID['tartus'];
      var sp3=openSpot(c2.x, c2.z, 5, 0.15);
      put(sp3.x, sp3.z, -Math.PI/2);
      SY.photoCam={ x: sp3.x + 9, y: 6.4, z: sp3.z + 11, tx: sp3.x - 28, ty: 1.2, tz: sp3.z - 5 };
      return 'coast';
    }
    if(kind==='aleppo'||kind==='damascus'||kind==='palmyra'||kind==='tartus'||kind==='latakia'||kind==='hama'){
      clearBots();
      var c3=CITY_BY_ID[kind];
      var sp4=cityOpenSpot(c3);
      put(sp4.x, sp4.z, sp4.face||0);
      player.pitch=0.03;
      SY.photoCam=null;
      return kind;
    }
    if(kind==='map'){ showBigMap(true); return 'map'; }
    if(kind==='play'){ SY.photoCam=null; showBigMap(false); return 'play'; }
    return 'unknown';
  },""")

# ---------- 10) big map labels ----------
cut_between("  // أسماء المدن عالخريطة الكبيرة", "function drawMinimap()", """  // أسماء المدن: بالخريطة الكبيرة الكبيرة/المتوسطة بس (بلا تراكب)، والصغيرة وقت التقريب (الميني-ماب)
  if(big){
    x.textAlign='center'; x.textBaseline='middle';
    var placed=[]; var order=CITIES.slice().sort(function(a,b){
      function rk(c){ return c.size==='big'?4:(c.size==='med'?3:(c.size==='small'?2:1)); }
      return rk(b)-rk(a);
    });
    for(var z=0; z<order.length; z++){
      var zo=order[z];
      if(zo.size==='small' || zo.size==='tiny') continue;
      var fs = zo.size==='big'? 15 : 12.5;
      var tx0=TX(zo.x), ty0=TZ(zo.z) - (zo.size==='big'? 16 : 12);
      var tw=zo.name.length*fs*0.58, th=fs*1.2, clash=false;
      for(var q=0;q<placed.length;q++){ var pl=placed[q]; if(Math.abs(pl.x-tx0) < (pl.w+tw)*0.5 && Math.abs(pl.y-ty0) < (pl.h+th)*0.55){ clash=true; break; } }
      if(clash) continue;
      placed.push({x:tx0,y:ty0,w:tw,h:th});
      x.font = (zo.size==='big'?'800 ':'700 ') + fs + 'px Tahoma, Arial, sans-serif';
      x.lineWidth = 3; x.strokeStyle='rgba(15,10,5,0.9)';
      x.fillStyle = zo.size==='big'? '#ffe9b0' : '#f2e2bc';
      x.strokeText(zo.name, tx0, ty0); x.fillText(zo.name, tx0, ty0);
    }
    for(var nb=0; nb<NEIGHBORS.length; nb++){
      var N=NEIGHBORS[nb];
      x.font='700 '+(N.size*0.85)+'px Tahoma, Arial, sans-serif';
      x.lineWidth=3; x.strokeStyle= N.sea? 'rgba(5,25,45,0.85)' : 'rgba(60,45,25,0.8)';
      x.fillStyle= N.sea? 'rgba(185,220,240,0.95)' : 'rgba(92,72,46,0.95)';
      x.strokeText(N.name, TX(llx(N.lon)), TZ(llz(N.lat))); x.fillText(N.name, TX(llx(N.lon)), TZ(llz(N.lat)));
    }
  } else if(crop){
    x.textAlign='center'; x.textBaseline='middle';
    var placed2=[];
    for(var z2=0; z2<CITIES.length; z2++){
      var ct2=CITIES[z2];
      if(Math.abs(ct2.x-(player?player.x:20))>viewR || Math.abs(ct2.z-(player?player.z:10))>viewR) continue;
      var fs2 = ct2.size==='big'? 12 : ct2.size==='med'? 10.5 : ct2.size==='small'? 9 : 8;
      var tx2=TX(ct2.x), ty2=TZ(ct2.z)-9, tw2=ct2.name.length*fs2*0.55, th2=fs2*1.2, cl2=false;
      for(var q2=0;q2<placed2.length;q2++){ var p2=placed2[q2]; if(Math.abs(p2.x-tx2)<(p2.w+tw2)*0.5 && Math.abs(p2.y-ty2)<(p2.h+th2)*0.55){ cl2=true; break; } }
      if(cl2) continue;
      placed2.push({x:tx2,y:ty2,w:tw2,h:th2});
      x.font='700 '+fs2+'px Tahoma, Arial, sans-serif'; x.lineWidth=2; x.strokeStyle='rgba(15,10,5,0.9)'; x.fillStyle='#ffe9b0';
      x.strokeText(ct2.name, tx2, ty2); x.fillText(ct2.name, tx2, ty2);
    }
  }
}
""")

# ---------- 11) build tag ----------
s2, n = re.subn(r"build:'2026-12-26-[a-z0-9-]+'", "build:'2026-12-26-v3'", s, count=1)
if n == 0: raise SystemExit('build tag line not found')
s = s2

s = s + "\n/* V3_PATCH_OK */\n"
io.open(OUT, 'w', encoding='utf-8').write(s)
print('patch_v3 OK ->', OUT, len(s), 'chars')
