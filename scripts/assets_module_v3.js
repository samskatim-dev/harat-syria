/* =====================================================================
   مجسمات 3D حقيقية (GLB) — رخصة CC0 (Quaternius + Ultimate Guns Pack)
   المصادر والتراخيص بـ CREDITS.md
   ===================================================================== */
var DEG = Math.PI/180;
var AST = {
  ok:false, loaded:0, total:0, failed:0, base:'assets/',
  chars:{}, charOrder:['char_desert','char_infantry','char_jungle'],
  charGeos:[], guns:{}, cars:[], trees:{}, rocks:[], ships:{},
  weaponsMap:{ pistol:'gun_pistol', uzi:'gun_akm', mp5:'gun_akm', shotgun:'gun_akm', akm:'gun_ak47',
               m4a1:'gun_akm', scar:'gun_akm', aug:'gun_akm', kar98:'gun_awm', m24:'gun_awm',
               svd:'gun_awm', awm:'gun_awm', m249:'gun_akm' },
  playerRig:null, playerWeaponId:null, walkPhase:0, playerDrop:0, useOldPlayer:false,
  botsReady:0,
  charCfg:{ char_desert:{ rotY:0, scale:1.028 }, char_infantry:{ rotY:0, scale:1.005 }, char_jungle:{ rotY:0, scale:1.10 } }
};
var AST_TREES = { palm:[], pine:[], poplar:[], olive:[] };
var AST_ROCKS = [];
var AST_SHIPS = [];

function astVec3(x,y,z){ return new T.Vector3(x,y,z); }
function astQuatFromEuler(x,y,z){
  var q = new T.Quaternion();
  var e = new T.Euler(x*DEG, y*DEG, z*DEG, 'XYZ');
  q.setFromEuler(e);
  return q;
}
function astMakeGeo(pos, nor, col, idx){
  var g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos,3));
  if(nor) g.setAttribute('normal', new T.Float32BufferAttribute(nor,3));
  g.setAttribute('color', new T.Float32BufferAttribute(col,3));
  g.setIndex(idx);
  if(!nor) g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}
var _astImgCache = (typeof WeakMap!=='undefined') ? new WeakMap() : null;
function astS2L(x){ return x<=0.04045 ? x/12.92 : Math.pow((x+0.055)/1.055, 2.4); }
function astTexSampler(map){
  if(!map || !map.image || !_astImgCache) return null;
  if(_astImgCache.has(map)) return _astImgCache.get(map);
  var c = null;
  try{
    var img = map.image;
    var w = img.width || img.videoWidth || 0, h = img.height || img.videoHeight || 0;
    if(w && h && document && document.createElement){
      var cv = document.createElement('canvas'); cv.width=w; cv.height=h;
      var ctx = cv.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      c = { data: ctx.getImageData(0,0,w,h).data, w:w, h:h };
    }
  }catch(e){ c = null; }
  _astImgCache.set(map, c);
  return c;
}
/* يحول أي object (مجسمات غير مسرّجة) إلى BufferGeometry واحدة بألوان الفيرتكس */
function astBakeObject(root, pre){
  root.updateMatrixWorld(true);
  var pos=[], nor=[], col=[], idx=[], off=0;
  var v=new T.Vector3(), n=new T.Vector3(), nm=new T.Matrix3();
  root.traverse(function(m){
    if(!m.isMesh || !m.geometry) return;
    if(m.isSkinnedMesh) return;
    var g=m.geometry, P=g.attributes.position; if(!P) return;
    var N=g.attributes.normal;
    var c=(m.material && m.material.color) ? m.material.color : new T.Color(0.6,0.6,0.6);
    var samp = (m.material && m.material.map) ? astTexSampler(m.material.map) : null;
    var UV = g.attributes.uv;
    var M=m.matrixWorld.clone(); if(pre) M.premultiply(pre);
    nm.getNormalMatrix(M);
    for(var i=0;i<P.count;i++){
      v.fromBufferAttribute(P,i).applyMatrix4(M); pos.push(v.x,v.y,v.z);
      if(N){ n.fromBufferAttribute(N,i).applyMatrix3(nm).normalize(); nor.push(n.x,n.y,n.z); }
      if(samp && UV){
        var u=UV.getX(i), vv=UV.getY(i);
        var ix=((Math.round(u*samp.w)%samp.w)+samp.w)%samp.w, iy=((Math.round(vv*samp.h)%samp.h)+samp.h)%samp.h;
        var oo=(iy*samp.w+ix)*4;
        col.push(astS2L(samp.data[oo]/255), astS2L(samp.data[oo+1]/255), astS2L(samp.data[oo+2]/255));
      } else {
        col.push(c.r,c.g,c.b);
      }
    }
    var ind=g.index;
    if(ind){ for(var k=0;k<ind.count;k++) idx.push(off+ind.getX(k)); }
    else { for(var k2=0;k2<P.count;k2++) idx.push(off+k2); }
    off += P.count;
  });
  return astMakeGeo(pos, nor.length===pos.length?nor:null, col, idx);
}
/* يحوّل مجسم مسرّج (SkinnedMesh) بعد تطبيق pose إلى BufferGeometry ثابتة */
function astBakeSkinnedRaw(rig){
  rig.scene.updateMatrixWorld(true);
  var pos=[], col=[], idx=[], off=0, tmp=new T.Vector3(), p2=new T.Vector3();
  for(var mi=0; mi<rig.meshes.length; mi++){
    var m=rig.meshes[mi], g=m.geometry, P=g.attributes.position; if(!P) continue;
    var c=(m.material && m.material.color) ? m.material.color : new T.Color(0.6,0.6,0.6);
    var sampm = (m.material && m.material.map) ? astTexSampler(m.material.map) : null;
    var UVm = g.attributes.uv;
    for(var i=0;i<P.count;i++){
      tmp.fromBufferAttribute(P,i);
      if(m.boneTransform) m.boneTransform(i, tmp); else tmp.fromBufferAttribute(P,i);
      p2.copy(tmp).applyMatrix4(m.matrixWorld);
      pos.push(p2.x,p2.y,p2.z);
      if(sampm && UVm){
        var um=UVm.getX(i), vm=UVm.getY(i);
        var ixm=((Math.round(um*sampm.w)%sampm.w)+sampm.w)%sampm.w, iym=((Math.round(vm*sampm.h)%sampm.h)+sampm.h)%sampm.h;
        var om=(iym*sampm.w+ixm)*4;
        col.push(astS2L(sampm.data[om]/255), astS2L(sampm.data[om+1]/255), astS2L(sampm.data[om+2]/255));
      } else col.push(c.r,c.g,c.b);
    }
    var ind=g.index;
    if(ind){ for(var k=0;k<ind.count;k++) idx.push(off+ind.getX(k)); }
    else { for(var k2=0;k2<P.count;k2++) idx.push(off+k2); }
    off += P.count;
  }
  return astMakeGeo(pos, null, col, idx);
}
function astBakeSkinned(rig, pose){
  astApplyPose(rig, pose);
  var g = astBakeSkinnedRaw(rig);
  astApplyPose(rig, null);
  return g;
}
/* تقليل مثلثات البوتات (دمج رؤوس بالخلايا) حتى ما تثقل عالموبايل */
function astDecimateGeo(geo, cell){
  try{
    var P=geo.attributes.position, C=geo.attributes.color, I=geo.index;
    if(!P || !I || !(cell>0)) return geo;
    var map={}, remap=new Int32Array(P.count), pos=[], col=[];
    for(var i=0;i<P.count;i++){
      var x=P.getX(i), y=P.getY(i), z=P.getZ(i);
      var key=Math.floor(x/cell)+','+Math.floor(y/cell)+','+Math.floor(z/cell);
      var id=map[key];
      if(id===undefined){ id=pos.length/3; map[key]=id; pos.push(x,y,z); col.push(C?C.getX(i):0.6, C?C.getY(i):0.6, C?C.getZ(i):0.6); }
      remap[i]=id;
    }
    var idx=[];
    for(var k=0;k+2<I.count;k+=3){
      var a=remap[I.getX(k)], b=remap[I.getX(k+1)], c=remap[I.getX(k+2)];
      if(a!==b && b!==c && a!==c) idx.push(a,b,c);
    }
    return astMakeGeo(pos, null, col, idx);
  }catch(e){ return geo; }
}
function astConcat(gA, gB){
  var pos=[], nor=[], col=[], idx=[];
  [gA,gB].forEach(function(g, gi){
    var off = pos.length/3;
    var P=g.attributes.position, N=g.attributes.normal, C=g.attributes.color, I=g.index;
    for(var i=0;i<P.count;i++){
      pos.push(P.getX(i),P.getY(i),P.getZ(i));
      nor.push(N?N.getX(i):0, N?N.getY(i):1, N?N.getZ(i):0);
      col.push(C?C.getX(i):0.6, C?C.getY(i):0.6, C?C.getZ(i):0.6);
    }
    if(I){ for(var k=0;k<I.count;k++) idx.push(off+I.getX(k)); }
    else for(var k2=0;k2<P.count;k2++) idx.push(off+k2);
  });
  return astMakeGeo(pos, nor, col, idx);
}
function astCenterGeo(g){
  g.computeBoundingBox();
  var bb=g.boundingBox, cx=(bb.min.x+bb.max.x)/2, cz=(bb.min.z+bb.max.z)/2, my=bb.min.y;
  g.translate(-cx, -my, -cz);
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}

/* ------- تحضير الشخصيات ------- */
var AST_BONES = ['Root','Hips','Abdomen','Torso','Chest','Neck','Head',
  'Shoulder.L','UpperArm.L','LowerArm.L','Hand.L','Shoulder.R','UpperArm.R','LowerArm.R','Hand.R',
  'UpperLeg.L','LowerLeg.L','Foot.L','UpperLeg.R','LowerLeg.R','Foot.R'];
var AST_BONE_ALIAS = {
  root:'Root', hips:'Hips', hip:'Hips', pelvis:'Hips',
  abdomen:'Abdomen', waist:'Abdomen', torso:'Torso', spine:'Torso', spine01:'Torso', spine1:'Torso',
  chest:'Chest', spine02:'Chest', spine2:'Chest', neck:'Neck', necktwist01:'Neck', necktwist02:'Neck', necktwist1:'Neck', necktwist2:'Neck', head:'Head',
  shoulderl:'Shoulder.L', claviclel:'Shoulder.L', lclavicle:'Shoulder.L', leftshoulder:'Shoulder.L',
  upperarml:'UpperArm.L', lupperarm:'UpperArm.L', leftarm:'UpperArm.L',
  lowerarml:'LowerArm.L', lforearm:'LowerArm.L', leftforearm:'LowerArm.L',
  handl:'Hand.L', lhand:'Hand.L', lefthand:'Hand.L',
  shoulderr:'Shoulder.R', clavicler:'Shoulder.R', rclavicle:'Shoulder.R', rightshoulder:'Shoulder.R',
  upperarmr:'UpperArm.R', rupperarm:'UpperArm.R', rightarm:'UpperArm.R',
  lowerarmr:'LowerArm.R', rforearm:'LowerArm.R', rightforearm:'LowerArm.R',
  handr:'Hand.R', rhand:'Hand.R', righthand:'Hand.R',
  upperlegl:'UpperLeg.L', lthigh:'UpperLeg.L', leftupleg:'UpperLeg.L',
  lowerlegl:'LowerLeg.L', lcalf:'LowerLeg.L', leftleg:'LowerLeg.L',
  footl:'Foot.L', lfoot:'Foot.L', leftfoot:'Foot.L',
  upperlegr:'UpperLeg.R', rthigh:'UpperLeg.R', rightupleg:'UpperLeg.R',
  lowerlegr:'LowerLeg.R', rcalf:'LowerLeg.R', rightleg:'LowerLeg.R',
  footr:'Foot.R', rfoot:'Foot.R', rightfoot:'Foot.R'
};
/* يطبّع أسماء العظام: Hand.R / HandR / mixamorig:RightHand_31 / R_Hand_30 -> اسم موحّد */
function astBoneCanon(raw){
  var parts = String(raw||'').split('_');
  if(parts.length>1 && /^[0-9]+$/.test(parts[parts.length-1])) parts.pop();
  var s = parts.join('').replace(/[^A-Za-z0-9]/g,'').toLowerCase().replace(/^mixamorig/,'');
  var v = AST_BONE_ALIAS[s];
  if(v) return v;
  var s2 = s.replace(/[0-9]+$/,'');
  if(s2!==s) return AST_BONE_ALIAS[s2] || null;
  return null;
}
function astPrepChar(key, gltf){
  var scene = gltf.scene || gltf.scenes[0];
  var cfg = AST.charCfg[key] || {};
  var rig = { key:key, scene:scene, bones:{}, rest:{}, basis:{}, basisInv:{}, meshes:[], rotY:(cfg.rotY||0), scale:1 };
  scene.updateMatrixWorld(true);
  var s = cfg.scale;
  if(!s){
    var bb = new T.Box3().setFromObject(scene);
    var h = Math.max(0.3, bb.max.y - bb.min.y);
    s = 1.84 / h;
  }
  rig.scale = s;
  scene.rotation.set(0, rig.rotY, 0);
  scene.scale.setScalar(s);
  scene.position.set(0, 0, 0);
  scene.updateMatrixWorld(true);
  scene.traverse(function(o){
    if(o.isSkinnedMesh){
      o.frustumCulled = false; o.castShadow = true;
      var om = o.material;
      if(om && om.map){
        var lm = new T.MeshLambertMaterial({ map: om.map });
        if(om.color && lm.color && lm.color.copy) lm.color.copy(om.color);
        lm.side = T.DoubleSide;
        o.material = lm;
      } else if(om && om.color){
        o.material = new T.MeshLambertMaterial({ color: om.color });
      }
      rig.meshes.push(o);
    }
    if(o.isBone){
      var cn = astBoneCanon(o.name);
      if(cn && !rig.bones[cn]) rig.bones[cn] = o;
    }
  });
  for(var i=0;i<AST_BONES.length;i++){
    var nm=AST_BONES[i], b=rig.bones[nm]; if(!b) continue;
    rig.rest[nm]=b.quaternion.clone();
    var pq=new T.Quaternion();
    if(b.parent) b.parent.getWorldQuaternion(pq);
    rig.basis[nm]=pq.clone();
    rig.basisInv[nm]=pq.clone().invert();
  }
  AST.chars[key]=rig;
  return rig;
}
var _astq1=new T.Quaternion(), _astq2=new T.Quaternion();
function astApplyPose(rig, pose){
  if(!rig) return;
  for(var i=0;i<AST_BONES.length;i++){
    var nm=AST_BONES[i], b=rig.bones[nm]; if(!b) continue;
    b.quaternion.copy(rig.rest[nm]);
  }
  if(!pose) return;
  for(var name in pose){
    var bn=rig.bones[name]; if(!bn) continue;
    var a=pose[name];
    _astq1.copy(astQuatFromEuler(a[0],a[1],a[2]));
    _astq2.copy(rig.basisInv[name]).multiply(_astq1).multiply(rig.basis[name]).multiply(rig.rest[name]);
    bn.quaternion.copy(_astq2);
  }
}
var _ikV1=new T.Vector3(), _ikV2=new T.Vector3(), _ikV3=new T.Vector3(), _ikQ1=new T.Quaternion(), _ikQ2=new T.Quaternion(), _ikQ3=new T.Quaternion();
function astHandWorldRig(rig, name){
  if(!rig) return null;
  var b=rig.bones[name]; if(!b){ var cn=astBoneCanon(name); if(cn) b=rig.bones[cn]; }
  if(!b) return null;
  var v=new T.Vector3(); b.getWorldPosition(v); return v;
}
function astHandWorld(name){ return astHandWorldRig(AST.playerRig, name); }
/* يوجه عظمة نحو نقطة (تدوير بعالم الإحداثيات) */
function astAim(rig, boneName, childName, tx, ty, tz){
  var bone=rig.bones[boneName], child=rig.bones[childName];
  if(!bone || !child) return;
  rig.scene.updateMatrixWorld(true);
  bone.getWorldPosition(_ikV1);
  child.getWorldPosition(_ikV2);
  _ikV2.sub(_ikV1);
  _ikV3.set(tx,ty,tz).sub(_ikV1);
  if(_ikV2.lengthSq()<1e-8 || _ikV3.lengthSq()<1e-8) return;
  _ikV2.normalize(); _ikV3.normalize();
  _ikQ1.setFromUnitVectors(_ikV2, _ikV3);
  bone.parent.getWorldQuaternion(_ikQ2);
  _ikQ3.copy(_ikQ2).invert().multiply(_ikQ1).multiply(_ikQ2).multiply(bone.quaternion);
  bone.quaternion.copy(_ikQ3);
  rig.scene.updateMatrixWorld(true);
}
/* وضعية حمل السلاح: إيد يمين على المقبض وإيد يسار على الخشبة الأمامية */
function astPoseHold(rig, px, py, pz, yaw, opt){
  opt = opt || {};
  var fx=Math.sin(yaw), fz=Math.cos(yaw);
  var rx=-Math.cos(yaw), rz=Math.sin(yaw);
  var ads = opt.ads ? 1 : 0;
  var rl = opt.reload || 0;
  var kick = Math.min(1, opt.kick || 0);
  var rhR = 0.21 - ads*0.08, rhU = 1.16 + ads*0.10, rhF = 0.31 - ads*0.03 - kick*0.07;
  var reR = 0.34 - ads*0.06, reU = 1.21 + ads*0.05, reF = 0.10 + ads*0.02;
  var lhR = -0.04 + ads*0.02, lhU = 1.21 + ads*0.07, lhF = 0.62 + ads*0.02;
  var leR = -0.22, leU = 1.27, leF = 0.30;
  if(rl>0.001){
    lhR = -0.05 - rl*0.06; lhU = 1.21 - rl*0.26; lhF = 0.62 - rl*0.28;
    leR = -0.18; leU = 1.24 - rl*0.12; leF = 0.28 - rl*0.08;
  }
  astAim(rig,'UpperArm.R','LowerArm.R', px + rx*reR + fx*reF, py + reU, pz + rz*reR + fz*reF);
  astAim(rig,'LowerArm.R','Hand.R',     px + rx*rhR + fx*rhF, py + rhU, pz + rz*rhR + fz*rhF);
  astAim(rig,'UpperArm.L','LowerArm.L', px + rx*leR + fx*leF, py + leU, pz + rz*leR + fz*leF);
  astAim(rig,'LowerArm.L','Hand.L',     px + rx*lhR + fx*lhF, py + lhU, pz + rz*lhR + fz*lhF);
}
function astPlayerPose(dt){
  var p=player, rig=AST.playerRig; if(!p || !rig) return;
  var pose = { 'Chest':[4,0,0] };
  AST.playerDrop = 0;
  if(p.parachute){
    pose['UpperArm.L']=[0,-10,-25]; pose['LowerArm.L']=[0,-20,0];
    pose['UpperArm.R']=[0,10,25];  pose['LowerArm.R']=[0,20,0];
    pose['UpperLeg.L']=[-28,0,7]; pose['LowerLeg.L']=[38,0,0];
    pose['UpperLeg.R']=[-12,0,-7]; pose['LowerLeg.R']=[22,0,0];
    astApplyPose(rig, pose);
    rig.scene.position.y = 0;
    return;
  }
  if(p.stance===1){
    pose['UpperLeg.L']=[-62,0,4]; pose['LowerLeg.L']=[96,0,0];
    pose['UpperLeg.R']=[-40,0,-4]; pose['LowerLeg.R']=[72,0,0];
    AST.playerDrop = -0.30;
  } else if(p.stance===2){
    pose['UpperLeg.L']=[-6,0,2]; pose['LowerLeg.L']=[8,0,0];
    pose['UpperLeg.R']=[-6,0,-2]; pose['LowerLeg.R']=[8,0,0];
    pose['UpperArm.R']=[0,30,80]; pose['LowerArm.R']=[0,70,10];
    pose['UpperArm.L']=[0,-60,-88]; pose['LowerArm.L']=[0,-20,-20];
    astApplyPose(rig, pose);
    rig.scene.position.y = 0;
    return;
  } else {
    var sp = 0;
    if(p.moving && p.onGround && !p.inCar){ sp = p.sprinting? 1.0 : 0.62; AST.walkPhase += dt*(p.sprinting?13.5:8.6); }
    else { AST.walkPhase *= Math.max(0, 1-dt*7); if(AST.walkPhase<0.01) AST.walkPhase=0; }
    if(!p.onGround){
      pose['UpperLeg.L']=[-30,0,4]; pose['LowerLeg.L']=[48,0,0];
      pose['UpperLeg.R']=[10,0,-4]; pose['LowerLeg.R']=[28,0,0];
    } else if(sp>0){
      var ph=AST.walkPhase, s1=Math.sin(ph), s2=-s1;
      var A=30*sp, K=48*sp;
      pose['UpperLeg.L']=[-A*s1,0,2]; pose['LowerLeg.L']=[Math.max(0,s1)*K+5,0,0];
      pose['UpperLeg.R']=[-A*s2,0,-2]; pose['LowerLeg.R']=[Math.max(0,s2)*K+5,0,0];
      if(p.sprinting) pose['Chest']=[13,0,0];
    }
  }
  astApplyPose(rig, pose);
  rig.scene.position.y = AST.playerDrop;
  if(playerMesh) playerMesh.updateMatrixWorld(true);
  var rl = 0;
  if(p.reloading>0){
    var pr = clamp(p.reloading/Math.max(0.2,p.reloadTotal||2),0,1);
    rl = Math.sin(pr*PI);
  }
  astPoseHold(rig, p.x, p.y + AST.playerDrop, p.z, p.yaw, { ads:(p.ads?1:0), reload:rl, kick:(p.recoil||0)*1.8 });
}

/* ------- الأسلحة ------- */
var AST_GUN_LEN = { gun_pistol:0.32, gun_ak47:0.92, gun_shotgun:0.95, gun_kar98:1.1, gun_m24:1.1, gun_svd:1.1, gun_awm:1.15, gun_uzi:0.62, gun_mp5:0.68 };
function astPrepGun(key, gltf){
  var sc = gltf.scene || gltf.scenes[0];
  var geo = astBakeObject(sc, null);
  geo.computeBoundingBox();
  var bb=geo.boundingBox, len=bb.max.x-bb.min.x || 1;
  var want = AST_GUN_LEN[key] || 0.92;
  var s = want/len;
  var m = new T.Matrix4().makeScale(s,s,s);
  m.premultiply(new T.Matrix4().makeRotationY(-Math.PI/2));
  geo.applyMatrix4(m);
  geo.computeBoundingBox();
  var b2=geo.boundingBox, L2=b2.max.x-b2.min.x;
  var gripF = (key==='gun_pistol') ? 0.18 : 0.30;   // أصل المقبض على طول السلاح
  geo.translate(-(b2.min.x + L2*gripF), -(b2.min.y+b2.max.y)/2, -(b2.min.z+b2.max.z)/2);
  geo.computeBoundingBox(); geo.computeBoundingSphere();
  AST.guns[key] = { geo:geo, len:want, bbox:geo.boundingBox.clone() };
}
function astLootGunGeo(g){
  var geo = g.geo.clone();
  geo.computeBoundingBox();
  var bb=geo.boundingBox;
  var cx=(bb.min.x+bb.max.x)/2, cz=(bb.min.z+bb.max.z)/2;
  geo.translate(-cx, -bb.min.y, -cz);
  geo.computeBoundingBox(); geo.computeBoundingSphere();
  return geo;
}
function astGunGeoFor(id){
  var key = AST.weaponsMap[id] || 'gun_akm';
  var g = AST.guns[key] || AST.guns['gun_ak47'] || AST.guns['gun_akm'] || AST.guns['gun_awm'] || AST.guns['gun_pistol'];
  return g;
}
function astSetPlayerWeapon(id, holder){
  if(!holder) return;
  var g = astGunGeoFor(id); if(!g) return;
  if(holder.userData.gunId === id && holder.children.length) return;
  for(var i=holder.children.length-1;i>=0;i--){ holder.remove(holder.children[i]); }
  var mat = new T.MeshLambertMaterial({ vertexColors:true });
  var mesh = new T.Mesh(g.geo, mat);
  mesh.castShadow = true;
  mesh.rotation.y = 18*DEG;       // ميلان البندقية شوي لليسار متل مسكة حقيقية
  mesh.position.set(0, 0, 0);
  holder.add(mesh);
  holder.userData.gunId = id;
}

/* ------- تحميل كل الملفات ------- */
function astLoadGLTF(loader, url){
  return new Promise(function(res, rej){
    loader.load(url, function(g){ res(g); }, undefined, function(e){ rej(new Error('GLB fail: '+url)); });
  });
}
function astLoadAll(onProgress){
  return new Promise(function(resolve){
    if(!T || !T.GLTFLoader){ AST.ok=false; resolve(false); return; }
    var loader = new T.GLTFLoader();
    var jobs = [];
    AST.charOrder.forEach(function(k){
      jobs.push({ n:k, run:function(){ return astLoadGLTF(loader, AST.base+k+'.glb').then(function(g){ astPrepChar(k,g); }); } });
    });
    Object.keys(AST.weaponsMap).forEach(function(id){
      var key = AST.weaponsMap[id];
      if(AST.guns[key]) return;
      if(jobs.some(function(j){ return j.n===key; })) return;
      jobs.push({ n:key, run:function(){ return astLoadGLTF(loader, AST.base+key+'.glb').then(function(g){ astPrepGun(key,g); }); } });
    });
    ['car_taxi','car_sedan','car_suv'].forEach(function(k){
      jobs.push({ n:k, run:function(){ return astLoadGLTF(loader, AST.base+k+'.glb').then(function(g){
        var s=g.scene||g.scenes[0]; var geo=astBakeObject(s, null); astCenterGeo(geo);
        var bb=geo.boundingBox; geo.translate(0, -bb.min.y, 0); geo.computeBoundingBox(); geo.computeBoundingSphere();
        AST.cars.push(geo);
      }); } });
    });
    [['palm','tree_palm'],['pine','tree_pine'],['olive','tree_olive']].forEach(function(pair){
      jobs.push({ n:pair[1], run:function(){ return astLoadGLTF(loader, AST.base+pair[1]+'.glb').then(function(g){
        var s=g.scene||g.scenes[0]; AST.trees[pair[0]] = astBakeObject(s, null);
      }); } });
    });
    ['rock_a','rock_b','rock_c'].forEach(function(k){
      jobs.push({ n:k, run:function(){ return astLoadGLTF(loader, AST.base+k+'.glb').then(function(g){
        var s=g.scene||g.scenes[0]; AST.rocks.push(astBakeObject(s, null));
      }); } });
    });
    ['ship_cruise','ship_sail','ship_boat'].forEach(function(k){
      jobs.push({ n:k, run:function(){ return astLoadGLTF(loader, AST.base+k+'.glb').then(function(g){
        var s=g.scene||g.scenes[0]; AST.ships[k] = astBakeObject(s, null);
      }); } });
    });

    AST.total = jobs.length; AST.loaded=0; AST.failed=0;
    var idx=0, active=0, MAXP=4;
    function pump(){
      if(idx>=jobs.length && active===0){ finish(); return; }
      while(active<MAXP && idx<jobs.length){
        var j = jobs[idx++]; active++;
        (function(job){
          var p;
          try{ p = job.run(); }catch(e){ p = Promise.reject(e); }
          p.then(function(){ AST.loaded++; }, function(){ AST.loaded++; AST.failed++; })
           .then(function(){
             active--;
             if(onProgress) onProgress(AST.loaded/AST.total, job.n);
             pump();
           });
        })(j);
      }
    }
    function finish(){
      AST.ok = !!(AST.chars.char_desert && (AST.guns.gun_ak47 || AST.guns.gun_akm) && AST.cars.length);
      try{ astPrepareBots(); }catch(e){ AST.failed++; }
      if(onProgress) onProgress(1, 'done');
      resolve(AST.ok);
    }
    pump();
  });
}

/* ------- تجهيز بوتات من المجسمات الحقيقية (pose ثابت + بندقية) ------- */
var AST_BOT_POSE = {
  'UpperArm.R':[0,20,88], 'LowerArm.R':[0,80,15],
  'UpperArm.L':[0,-70,-95], 'LowerArm.L':[0,-24,-30],
  'Chest':[4,0,0],
  'UpperLeg.L':[0,0,4], 'UpperLeg.R':[0,0,-4]
};
function astPrepareBots(){
  if(!AST.ok) return;
  var gunG = AST.guns['gun_ak47'] || AST.guns['gun_akm'];
  if(!gunG) return;
  for(var ci=0; ci<AST.charOrder.length; ci++){
    var rig = AST.chars[AST.charOrder[ci]]; if(!rig) continue;
    astApplyPose(rig, {'Chest':[4,0,0]});
    rig.scene.position.y = 0;
    rig.scene.updateMatrixWorld(true);
    astPoseHold(rig, 0, 0, 0, 0, {});
    rig.scene.updateMatrixWorld(true);
    var hr = astHandWorldRig(rig, 'Hand.R') || new T.Vector3(-0.2,1.16,0.3);
    var geo = astBakeSkinnedRaw(rig);
    var g = gunG.geo.clone();
    var m = new T.Matrix4().makeRotationY(18*DEG);
    m.setPosition(hr.x, hr.y-0.02, hr.z+0.02);
    g.applyMatrix4(m);
    var merged = astConcat(geo, g);
    var low = astDecimateGeo(merged, 0.075);
    AST.charGeos.push(low);
    astApplyPose(rig, null); rig.scene.position.y = 0;
  }
  AST.botsReady = AST.charGeos.length;
}

/* ------- أشجار/صخور/سفن ------- */
function astBuildNatureMeshes(){
  if(!AST.ok) return;
  var mat = new T.MeshLambertMaterial({ vertexColors:true });
  var kinds = ['palm','pine','poplar','olive'];
  var scaleMap = { palm:2.15, pine:2.05, poplar:2.25, olive:1.95 };
  for(var ki=0; ki<kinds.length; ki++){
    var kind = kinds[ki], arr = AST_TREES[kind]; if(!arr || !arr.length) continue;
    var src = AST.trees[kind] || AST.trees.olive; if(!src) continue;
    var im = new T.InstancedMesh(src, mat, arr.length);
    var M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), S = new T.Vector3();
    for(var i=0;i<arr.length;i++){
      var t = arr[i], sc = (scaleMap[kind]||2.0) * t.s;
      Q.setFromEuler(new T.Euler(0, t.ry, 0));
      P.set(t.x, 0, t.z); S.set(sc, sc, sc);
      M.compose(P, Q, S);
      im.setMatrixAt(i, M);
    }
    im.instanceMatrix.needsUpdate = true;
    im.frustumCulled = false; im.castShadow = true;
    scene.add(im);
  }
  if(AST_ROCKS.length && AST.rocks.length){
    var imR = new T.InstancedMesh(AST.rocks[0], mat, AST_ROCKS.length);
    var M2=new T.Matrix4(), Q2=new T.Quaternion(), P2=new T.Vector3(), S2=new T.Vector3();
    for(var r=0;r<AST_ROCKS.length;r++){
      var k=AST_ROCKS[r], s2=(k.s||1)*2.1;
      Q2.setFromEuler(new T.Euler(0, k.ry, 0));
      P2.set(k.x, 0.05, k.z); S2.set(s2, s2, s2);
      M2.compose(P2, Q2, S2); imR.setMatrixAt(r, M2);
    }
    imR.instanceMatrix.needsUpdate=true; imR.frustumCulled=false; imR.castShadow=true;
    scene.add(imR);
  }
  if(AST_SHIPS.length && AST.ships.ship_sail){
    for(var s=0;s<AST_SHIPS.length;s++){
      var sh=AST_SHIPS[s], srcG=AST.ships[sh.kind]; if(!srcG) continue;
      var mm=new T.Mesh(srcG, mat);
      mm.position.set(sh.x, 0.15, sh.z); mm.rotation.y = sh.ry; mm.scale.setScalar(sh.s||1);
      scene.add(mm);
    }
  }
}

/* ------- سيارات (مرور + موقوفة) ------- */
function astTrafficInit(){
  if(!AST.ok || !AST.cars.length) return false;
  var mat = new T.MeshLambertMaterial({ vertexColors:true });
  AST.trafficIMs = [];
  for(var k=0;k<AST.cars.length;k++){
    var im = new T.InstancedMesh(AST.cars[k], mat, 16);
    im.count = 0; im.frustumCulled=false; im.castShadow=true;
    scene.add(im); AST.trafficIMs.push(im);
  }
  return true;
}
function astTrafficCounts(){
  var c=[]; for(var k=0;k<AST.trafficIMs.length;k++) c.push(0);
  for(var i=0;i<TRAFFIC.length;i++){
    var m = TRAFFIC[i].m || 0;
    TRAFFIC[i].mi = c[m]++; 
  }
  for(var k2=0;k2<AST.trafficIMs.length;k2++) AST.trafficIMs[k2].count = c[k2];
}

/* ------- لوت الأسلحة على الأرض ------- */
function astInitWeaponLoot(){
  LOOT.wm = {};
  if(!AST.ok) return;
  var gmat = new T.MeshLambertMaterial({ vertexColors:true });
  for(var id in WEAPONS){
    var g = astGunGeoFor(id); if(!g) continue;
    var lg = astLootGunGeo(g);
    var im = new T.InstancedMesh(lg, gmat, 24);
    var z = new T.Matrix4(); z.makeScale(0,0,0); z.setPosition(0,-200,0);
    for(var i=0;i<24;i++) im.setMatrixAt(i, z);
    im.count = 24; im.frustumCulled = false;
    scene.add(im);
    LOOT.wm[id] = { im: im, next: 0, free: [] };
  }
}
function astSummary(){
  var pr = AST.playerRig;
  return { ok:AST.ok, loaded:AST.loaded, total:AST.total, failed:AST.failed,
    chars:Object.keys(AST.chars).length, guns:Object.keys(AST.guns).length, cars:AST.cars.length,
    trees:Object.keys(AST.trees).length, rocks:AST.rocks.length, ships:Object.keys(AST.ships).length,
    botGeos:AST.charGeos.length, playerRig:!!pr, playerBones: pr?Object.keys(pr.bones).length:0,
    hasHandR: !!(pr && pr.bones['Hand.R']), botTris: AST.charGeos&&AST.charGeos[0]&&AST.charGeos[0].index ? AST.charGeos[0].index.count/3 : 0 };
}
window.__astLoad = astLoadAll;
window.__astSummary = astSummary;

