#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Patches game.js (harat-syria) to use real GLB assets.
Run: python3 patch_assets.py <input_game.js> <output_game.js> <module.js> <gltfloader.js>
"""
import io, sys, re

SRC, OUT, MOD, LOADER = sys.argv[1:5]
s = io.open(SRC, encoding='utf-8').read()
mod = io.open(MOD, encoding='utf-8').read()
loader = io.open(LOADER, encoding='utf-8').read()

def rep(old, new, count=1):
    global s
    if old not in s:
        raise SystemExit('PATCH FAIL, not found:\n' + old[:200])
    s = s.replace(old, new, count)

def rep_between(start, end, new):
    global s
    i = s.find(start)
    if i < 0: raise SystemExit('START NOT FOUND: ' + start[:120])
    j = s.find(end, i)
    if j < 0: raise SystemExit('END NOT FOUND: ' + end[:120])
    s = s[:i] + new + s[j:]

# ---------- 0) inline GLTFLoader (defines THREE.GLTFLoader) ----------
first_bang = s.find('(function(){')
s = s[:first_bang] + '/* three.js r128 GLTFLoader (MIT) — inlined */\nif(window.THREE && THREE.Loader){\n' + loader + '\n}\n' + s[first_bang:]

# ---------- 1) insert assets module before boot section ----------
anchor = '/* ------------------------------ boot ------------------------------ */'
if anchor not in s: raise SystemExit('boot anchor missing')
s = s.replace(anchor, mod + '\n' + anchor, 1)

# ---------- 2) buildNature: rocks + ships ----------
old_rocks = """  // صخور وصبّار بالبادية
  for(var k=0;k<120;k++){
    var x2=llx(srange(37.6,41.2)), z2=llz(srange(33.2,35.4));
    if(!inSyria(x2,z2) || !spotClear(x2,z2,1.5)) continue;
    var sz=srange(0.6,1.9);
    GB.mesh('rock', new T.IcosahedronGeometry(sz,0), x2, sz*0.5, z2, spick([[0.66,0.55,0.42],[0.6,0.5,0.38],[0.7,0.6,0.46]]), srand()*3, srand()*3, 0);
  }"""
new_rocks = """  // صخور بالبادية (مجسمات صخر حقيقية)
  for(var k=0;k<120;k++){
    var x2=llx(srange(37.6,41.2)), z2=llz(srange(33.2,35.4));
    if(!inSyria(x2,z2) || !spotClear(x2,z2,1.5)) continue;
    var sz=srange(0.6,1.9);
    if(AST.ok && AST.rocks.length){ AST_ROCKS.push({x:x2, z:z2, s:sz, ry:srand()*TAU}); }
    else GB.mesh('rock', new T.IcosahedronGeometry(sz,0), x2, sz*0.5, z2, spick([[0.66,0.55,0.42],[0.6,0.5,0.38],[0.7,0.6,0.46]]), srand()*3, srand()*3, 0);
  }"""
rep(old_rocks, new_rocks)

old_boats = """  // قوارب بالساحل
  for(var b=0;b<10;b++){
    var lat = srange(34.62,35.7), lon = 35.70 + srange(0,0.10) - (lat>35.5? 0.06:0.02);
    var bx=llx(lon), bz=llz(lat);
    if(inSyria(bx,bz)) continue;
    var ry=srand()*3;
    GB.box('wood', 1.8, 0.7, 4.6, bx, 0.35, bz, [0.5,0.36,0.22], ry);
    GB.box('flat', 1.4, 0.3, 1.6, bx- Math.sin(ry)*0.8, 0.85, bz-Math.cos(ry)*0.8, [0.86,0.84,0.78], ry);
    GB.mesh('wood', new T.CylinderGeometry(0.06,0.08,3.4,5), bx+Math.sin(ry)*0.6, 1.9, bz+Math.cos(ry)*0.6, [0.4,0.3,0.2]);
  }"""
new_boats = """  // سفن بالساحل (مجسمات سفن حقيقية: باخرة كبيرة + سفن شراع + مراكب)
  for(var b=0;b<10;b++){
    var lat = srange(34.62,35.7), lon = 35.70 + srange(0,0.10) - (lat>35.5? 0.06:0.02);
    var bx=llx(lon), bz=llz(lat);
    if(inSyria(bx,bz)) continue;
    var ry=srand()*3;
    if(AST.ok && AST.ships.ship_sail){
      var skind='ship_boat', sscl=4.0, sx=bx, sz2=bz;
      if(b===0){ skind='ship_cruise'; sscl=1.5; sx=llx(35.54); sz2=llz(34.92); }
      else if(b===1){ skind='ship_cruise'; sscl=1.25; sx=llx(35.58); sz2=llz(35.52); }
      else if(b<5){ skind='ship_sail'; sscl=2.2; sx=llx(lon-0.08); sz2=bz; }
      AST_SHIPS.push({ x:sx, z:sz2, ry:ry, s:sscl, kind:skind });
      continue;
    }
    GB.box('wood', 1.8, 0.7, 4.6, bx, 0.35, bz, [0.5,0.36,0.22], ry);
    GB.box('flat', 1.4, 0.3, 1.6, bx- Math.sin(ry)*0.8, 0.85, bz-Math.cos(ry)*0.8, [0.86,0.84,0.78], ry);
    GB.mesh('wood', new T.CylinderGeometry(0.06,0.08,3.4,5), bx+Math.sin(ry)*0.6, 1.9, bz+Math.cos(ry)*0.6, [0.4,0.3,0.2]);
  }"""
rep(old_boats, new_boats)

# ---------- 3) palmTree: real GLB trees ----------
old_palm = """function palmTree(B, x, z, s, kind){
  if(kind==='palm'){"""
new_palm = """function palmTree(B, x, z, s, kind){
  if(AST.ok && AST.trees.olive){
    var tk = (kind==='palm') ? 'palm' : (kind==='pine' ? 'pine' : 'olive');
    if(kind==='palm') addCollider(x,z,0.5,0.5,4.5*s,{sight:false});
    else if(kind==='pine') addCollider(x,z,0.5*s,0.5*s,3*s,{sight:false});
    else if(kind==='poplar') addCollider(x,z,0.5*s,0.5*s,4*s,{sight:false});
    else addCollider(x,z,0.5*s,0.5*s,2.2*s,{sight:false});
    AST_TREES[tk].push({ x:x, z:z, s:s, ry:srand()*TAU });
    return;
  }
  if(kind==='palm'){"""
rep(old_palm, new_palm)

# ---------- 4) initGame: build nature meshes after buildSyria ----------
rep("""  buildSyria();
  buildNav();""", """  buildSyria();
  astBuildNatureMeshes();
  buildNav();""")

# ---------- 5) initBotMeshes ----------
rep_between("function initBotMeshes(){", "var bots = [];", """function initBotMeshes(){
  BOT_IM.length = 0;
  var mat = new T.MeshLambertMaterial({ vertexColors:true });
  if(AST.charGeos && AST.charGeos.length){
    for(var i=0;i<AST.charGeos.length;i++){
      var imr = new T.InstancedMesh(AST.charGeos[i], mat, BOT_MAX);
      imr.count=0; imr.frustumCulled=false; imr.castShadow=true;
      scene.add(imr); BOT_IM.push(imr);
    }
    return;
  }
  BOT_GEO = buildHumanoid({ cloth:[0.36,0.4,0.28], pants:[0.22,0.23,0.2], vest:[0.16,0.16,0.14], scarf:[0.5,0.45,0.38], skin:[0.7,0.53,0.4] });
  var g2 = buildHumanoid({ cloth:[0.3,0.3,0.33], pants:[0.17,0.17,0.2], vest:[0.11,0.11,0.12], scarf:[0.3,0.28,0.26], skin:[0.67,0.51,0.39] });
  for(var i2=0;i2<2;i2++){ var im=new T.InstancedMesh(i2? g2:BOT_GEO, mat, BOT_MAX); im.count=0; im.frustumCulled=false; im.castShadow=true; scene.add(im); BOT_IM.push(im); }
}
""")

# ---------- 6) makeBot group ----------
rep("group: Math.random()<0.5?0:1, gi:0,", "group: Math.floor(Math.random()*(BOT_IM.length||2)), gi:0,")

# ---------- 7) botsMats + updateBotMatrices ----------
rep_between("function botsMats(){", "var _m4=null,_q=null,_v3=null,_e=null,_s3=null;", """function botsMats(){
  if(!_m4){ _m4=new T.Matrix4(); _q=new T.Quaternion(); _v3=new T.Vector3(); _e=new T.Euler(); _s3=new T.Vector3(); }
  var counts=[]; var n=BOT_IM.length||2;
  for(var k=0;k<n;k++) counts.push(0);
  for(var i=0;i<bots.length;i++){ bots[i].gi = counts[bots[i].group % n]++; }
  for(var k2=0;k2<n;k2++){ if(BOT_IM[k2]) BOT_IM[k2].count=counts[k2]; }
}
""")
rep_between("function updateBotMatrices(){", "/* ------------------------------ effects pools", """function updateBotMatrices(){
  if(!_m4){ _m4=new T.Matrix4(); _q=new T.Quaternion(); _v3=new T.Vector3(); _e=new T.Euler(); _s3=new T.Vector3(); }
  var n=BOT_IM.length||1;
  for(var i=0;i<bots.length;i++){
    var b=bots[i]; var im=BOT_IM[b.group % n]; if(!im) continue;
    if(!b.alive){ _m4.makeScale(0,0,0); _m4.setPosition(0,-100,0); im.setMatrixAt(b.gi,_m4); continue; }
    var bob = b.moving ? Math.sin(b.walkT*9)*0.05 : 0;
    _e.set(0, b.yaw, b.hitLean||0); _q.setFromEuler(_e);
    _v3.set(b.x, bob, b.z); _s3.set(1,1,1);
    _m4.compose(_v3,_q,_s3); im.setMatrixAt(b.gi,_m4);
  }
  for(var k=0;k<BOT_IM.length;k++){ if(BOT_IM[k]) BOT_IM[k].instanceMatrix.needsUpdate=true; }
}

""")

# ---------- 8) loot ----------
rep("""  LOOT.mesh.count = 0; LOOT.mesh.frustumCulled=false; scene.add(LOOT.mesh);
}""", """  LOOT.mesh.count = 0; LOOT.mesh.frustumCulled=false; scene.add(LOOT.mesh);
  astInitWeaponLoot();
}""")
rep_between("function lootMatrixFor(it){", "function spawnLoot(type, x, z){", """function lootMatrixFor(it){
  if(!_lm){ _lm=new T.Matrix4(); _lc=new T.Color(); }
  var wq = LOOT.wm && LOOT.wm[it.type];
  if(wq && it.wi!=null && it.wi>=0){
    _lm.makeRotationY(it.rot); _lm.setPosition(it.x, 0.04, it.z);
    wq.im.setMatrixAt(it.wi, _lm); wq.im.instanceMatrix.needsUpdate = true;
    return;
  }
  var def=LOOT_DEFS[it.type];
  var weapon = WEAPONS[it.type];
  var sx = weapon? 0.85 : (it.type.indexOf('ammo')===0? 0.34 : (it.type==='armor'?0.46:0.3));
  var sy = weapon? 0.12 : (it.type.indexOf('ammo')===0? 0.24 : 0.3);
  var sz = weapon? 0.26 : (it.type.indexOf('ammo')===0? 0.22 : 0.3);
  if(it.type==='scope2'||it.type==='scope4'||it.type==='scope8'){ sx=0.34; sy=0.16; sz=0.16; }
  if(it.type==='silencer'){ sx=0.38; sy=0.12; sz=0.12; }
  _lm.makeRotationY(it.rot); _lm.scale(new T.Vector3(sx,sy,sz)); _lm.setPosition(it.x, 0, it.z);
  LOOT.mesh.setMatrixAt(it.i, _lm);
  _lc.setRGB(def.c[0],def.c[1],def.c[2]); LOOT.mesh.setColorAt(it.i, _lc);
}
""")
rep_between("function spawnLoot(type, x, z){", "function removeLoot(it){", """function spawnLoot(type, x, z){
  var wq = LOOT.wm && LOOT.wm[type];
  if(wq){
    var wslot = wq.free.length ? wq.free.pop() : (wq.next<24 ? wq.next++ : -1);
    if(wslot<0) return null;
    var wit = { type:type, x:x, z:z, rot:rand(0,TAU), alive:true, i:-1, wi:wslot };
    LOOT.items.push(wit);
    lootMatrixFor(wit);
    return wit;
  }
  if(!LOOT_DEFS[type] || LOOT.used>=LOOT.cap) return null;
  var it = { type:type, x:x, z:z, i:LOOT.used++, alive:true, rot:rand(0,TAU) };
  LOOT.items.push(it);
  LOOT.mesh.count = LOOT.used;
  lootMatrixFor(it);
  LOOT.mesh.instanceMatrix.needsUpdate = true;
  if(LOOT.mesh.instanceColor) LOOT.mesh.instanceColor.needsUpdate = true;
  return it;
}
""")
rep_between("function removeLoot(it){", "function scatterLoot(mode){", """function removeLoot(it){
  it.alive=false;
  var wq = LOOT.wm && LOOT.wm[it.type];
  if(wq && it.wi!=null && it.wi>=0){
    var mw=new T.Matrix4().makeScale(0,0,0); mw.setPosition(0,-200,0);
    wq.im.setMatrixAt(it.wi, mw); wq.im.instanceMatrix.needsUpdate=true;
    wq.free.push(it.wi);
    return;
  }
  var m=new T.Matrix4().makeScale(0,0,0); m.setPosition(0,-100,0);
  LOOT.mesh.setMatrixAt(it.i, m); LOOT.mesh.instanceMatrix.needsUpdate=true;
}
function clearLoot(){
  for(var i=0;i<LOOT.items.length;i++) removeLoot(LOOT.items[i]);
  LOOT.items.length=0; LOOT.used=0; LOOT.mesh.count=0;
  LOOT.mesh.instanceColor = null;
  if(LOOT.wm){
    for(var w in LOOT.wm){
      var wq=LOOT.wm[w]; wq.next=0; wq.free.length=0;
      var mz=new T.Matrix4().makeScale(0,0,0); mz.setPosition(0,-200,0);
      for(var k=0;k<24;k++) wq.im.setMatrixAt(k, mz);
      wq.im.instanceMatrix.needsUpdate=true;
    }
  }
}
""")

# ---------- 9) cars ----------
rep_between("function buildTraffic(){", "var _cm = null, _cc = null;", """var AST_TRAFFIC_IM = null;
function buildTraffic(){
  TRAFFIC.length = 0;
  var useReal = astTrafficInit();
  if(!useReal){
    if(!CAR_GEO) CAR_GEO = buildCarGeometry();
    var mat = new T.MeshLambertMaterial({ vertexColors:true });
    TRAFFIC_IM = new T.InstancedMesh(CAR_GEO, mat, 40);
    TRAFFIC_IM.count = 0; TRAFFIC_IM.frustumCulled = false; TRAFFIC_IM.castShadow = true;
    scene.add(TRAFFIC_IM);
  } else { AST_TRAFFIC_IM = AST.trafficIMs; }
  var hwys = [];
  for(var r=0;r<ROADS.length;r++) if(ROADS[r].hwy && ROADS[r].len>90) hwys.push(ROADS[r]);
  var n = Math.min(34, hwys.length*2);
  for(var i=0;i<n;i++){
    var rd = hwys[i % hwys.length];
    TRAFFIC.push({ road:rd, d: rand(0, rd.len), dir: (i%2? 1:-1), speed: rand(9,15), x:0, z:0, ry:0, col: pick(CAR_COLORS), m: (AST.cars.length? i%AST.cars.length : 0), mi:0 });
  }
  if(useReal) astTrafficCounts();
  else TRAFFIC_IM.count = TRAFFIC.length;
  updateTraffic(0);
}
""")
rep_between("function updateTraffic(dt){", "function buildParkedCars(){", """function updateTraffic(dt){
  if(!AST.trafficIMs && (!TRAFFIC_IM || !TRAFFIC.length)) return;
  if(!TRAFFIC.length) return;
  if(!_cm){ _cm = new T.Matrix4(); _cc = new T.Color(); }
  for(var i=0;i<TRAFFIC.length;i++){
    var t=TRAFFIC[i];
    t.d += t.speed*t.dir*dt;
    if(t.d<0) t.d += t.road.len;
    if(t.d>t.road.len) t.d -= t.road.len;
    var p = roadPoint(t.road, t.d);
    var lane = (t.dir>0? 1.8 : -1.8);
    var L=Math.sqrt(p.dx*p.dx+p.dz*p.dz)||1;
    t.x = p.x + (-p.dz/L)*lane;
    t.z = p.z + (p.dx/L)*lane;
    t.ry = Math.atan2(p.dx*t.dir, p.dz*t.dir);
    _cm.makeRotationY(t.ry); _cm.setPosition(t.x, 0, t.z);
    if(AST.trafficIMs && AST.trafficIMs.length){
      var im = AST.trafficIMs[t.m % AST.trafficIMs.length];
      im.setMatrixAt(t.mi, _cm);
    } else {
      TRAFFIC_IM.setMatrixAt(i, _cm);
      _cc.setRGB(t.col[0]*1.5, t.col[1]*1.5, t.col[2]*1.5);
      TRAFFIC_IM.setColorAt(i, _cc);
    }
  }
  if(AST.trafficIMs && AST.trafficIMs.length){
    for(var k=0;k<AST.trafficIMs.length;k++) AST.trafficIMs[k].instanceMatrix.needsUpdate = true;
  } else {
    TRAFFIC_IM.instanceMatrix.needsUpdate = true;
    if(TRAFFIC_IM.instanceColor) TRAFFIC_IM.instanceColor.needsUpdate = true;
  }
}
""")
rep_between("function buildParkedCars(){", "function nearestParkedCar(maxD){", """function buildParkedCars(){
  PARKED.length = 0;
  var carMat = new T.MeshLambertMaterial({ vertexColors:true });
  if(!CAR_GEO && !AST.cars.length) CAR_GEO = buildCarGeometry();
  var carSpots = [
    ['damascus',0.55,0.3],['aleppo',0.6,2.4],['homs',0.5,1.1],['hama',0.55,3.0],['latakia',0.5,0.2],['tartus',0.55,1.6],
    ['idlib',0.4,0.9],['deir',0.5,2.0],['raqqa',0.45,1.2],['hasakah',0.5,0.4],['qamishli',0.45,2.6],['palmyra',0.4,1.5],
    ['daraa',0.45,0.8],['suwayda',0.45,2.2],['saraqib',0.4,0.5],['jisr',0.4,1.9],['manbij',0.45,0.7],['bab',0.45,2.8]
  ];
  for(var i=0;i<carSpots.length;i++){
    var c = CITY_BY_ID[carSpots[i][0]]; if(!c) continue;
    var a = carSpots[i][2];
    var x = c.x + Math.cos(a)*c.r*0.5, z = c.z + Math.sin(a)*c.r*0.5;
    if(!inSyria(x,z) || nearColliders(x,z,2.6).length>0) { x = c.x; z = c.z; }
    var ry = a + PI/2;
    var col = CAR_COLORS[i % CAR_COLORS.length];
    var geo, mat;
    if(AST.cars.length){
      geo = AST.cars[(i+1) % AST.cars.length];
      mat = carMat;
    } else {
      geo = CAR_GEO;
      mat = new T.MeshLambertMaterial({ vertexColors:true, color: new T.Color(col[0],col[1],col[2]) });
    }
    var m = new T.Mesh(geo, mat);
    m.position.set(x, 0, z); m.rotation.y = ry; m.castShadow = true;
    scene.add(m);
    addCollider(x, z, Math.abs(Math.cos(ry))*1.9+Math.abs(Math.sin(ry))*4.4, Math.abs(Math.sin(ry))*1.9+Math.abs(Math.cos(ry))*4.4, 1.45);
    PARKED.push({ x:x, z:z, ry:ry, speed:0, mesh:m, lastX:x, lastZ:z, lastYaw:ry });
  }
}
""")

# ---------- 10) player mesh ----------
rep_between("function initPlayerMesh(){", "function posePlayerWeapon(){", """function initPlayerMesh(){
  var c = CHARACTERS[CHOSEN_CHAR];
  if(playerMesh){ scene.remove(playerMesh); if(playerMesh.geometry) playerMesh.geometry.dispose(); playerMesh = null; }
  if(AST.ok && AST.charOrder.length){
    var key = AST.charOrder[CHOSEN_CHAR % AST.charOrder.length];
    var rig = AST.chars[key];
    if(rig){
      var holder = new T.Group();
      rig.scene.position.set(0,0,0); rig.scene.rotation.set(0,0,0);
      holder.add(rig.scene);
      AST.playerRig = rig;
      AST.useOldPlayer = false;
      astApplyPose(rig, null);
      playerMesh = holder;
      playerMesh.castShadow = true;
      scene.add(playerMesh);
    }
  }
  if(!playerMesh){
    AST.useOldPlayer = true; AST.playerRig = null;
    playerMesh = new T.Mesh(buildHumanoid(c, true), new T.MeshLambertMaterial({ vertexColors:true }));
    playerMesh.castShadow = true; scene.add(playerMesh);
  }
  if(!playerWeapon){
    playerWeapon = new T.Group();
    playerWeapon.rotation.order = 'YXZ';
    scene.add(playerWeapon);
    astSetPlayerWeapon('akm', playerWeapon);
    if(!playerWeapon.children.length){
      var wm = new T.Mesh(buildRifleMesh(), new T.MeshLambertMaterial({ vertexColors:true }));
      wm.castShadow = true; playerWeapon.add(wm);
    }
  }
}
""")

rep_between("function posePlayerWeapon(){", "/* ------------------------------ bots ------------------------------ */", """function posePlayerWeapon(){
  if(!playerWeapon || !player) return;
  if(!player.alive || player.view==='fps' || player.parachute || player.inCar){ playerWeapon.visible=false; return; }
  if(AST.playerRig && !AST.useOldPlayer){
    var slot = player.slots[player.slot];
    var wid = slot ? slot.id : 'akm';
    if(AST.playerWeaponId !== wid){ AST.playerWeaponId = wid; astSetPlayerWeapon(wid, playerWeapon); }
    var hp = astHandWorld('Hand.R');
    if(!hp){ playerWeapon.visible=false; return; }
    playerWeapon.visible = true;
    var rl2 = 0;
    if(player.reloading>0){
      var p2 = 1 - clamp(player.reloading/Math.max(0.2,player.reloadTotal||2),0,1);
      rl2 = Math.sin(p2*PI)*0.7;
    }
    playerWeapon.position.set(hp.x, hp.y + 0.015, hp.z);
    playerWeapon.rotation.x = -player.pitch - player.recoil*0.12;
    playerWeapon.rotation.y = player.yaw;
    playerWeapon.rotation.z = rl2 + (player.stance===2?0.3:0);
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

# ---------- 11) updatePlayer hooks ----------
rep("""    if(playerMesh){
      playerMesh.visible = true;
      playerMesh.position.set(player.x, player.y, player.z);
      playerMesh.rotation.set(0, player.yaw, 0);
    }
    if(playerWeapon) playerWeapon.visible=false;""", """    if(playerMesh){
      playerMesh.visible = true;
      playerMesh.position.set(player.x, player.y, player.z);
      playerMesh.rotation.set(0, player.yaw, 0);
      if(AST.playerRig && !AST.useOldPlayer){ playerMesh.scale.set(1,1,1); astPlayerPose(dt); }
    }
    if(playerWeapon) playerWeapon.visible=false;""")

rep("""  playerMesh.visible = (player.view!=='fps');
  playerMesh.position.set(player.x, player.y, player.z);
  playerMesh.rotation.set(player.stance===2? -1.15 : 0, player.yaw, 0);
  playerMesh.scale.set(1, player.stance===1?0.72:(player.stance===2?0.4:1), 1);
  posePlayerWeapon();""", """  playerMesh.visible = (player.view!=='fps');
  playerMesh.position.set(player.x, player.y, player.z);
  playerMesh.rotation.set(player.stance===2? -1.15 : 0, player.yaw, 0);
  if(AST.playerRig && !AST.useOldPlayer){
    playerMesh.scale.set(1,1,1);
    astPlayerPose(dt);
  } else {
    playerMesh.scale.set(1, player.stance===1?0.72:(player.stance===2?0.4:1), 1);
  }
  posePlayerWeapon();""")

# ---------- 12) SY.api ----------
rep("""  build:'2026-12-26-botfix',""", """  build:'2026-12-26-glb-assets',
  assets:function(){ return astSummary(); },""")

io.open(OUT, 'w', encoding='utf-8').write(s)
print('patched OK ->', OUT, len(s), 'chars')
