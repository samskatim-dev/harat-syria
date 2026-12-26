# -*- coding: utf-8 -*-
import io, os
ROOT = os.environ.get('PATCH_ROOT', os.getcwd())
ST = os.path.join(ROOT, 'demo', 'street.html')

def rd(p):
    with io.open(p, encoding='utf-8') as f: return f.read()
def wr(p, s):
    with io.open(p, 'w', encoding='utf-8') as f: f.write(s)
def rep(s, old, new, count=1):
    assert old in s, 'NOT FOUND: ' + old[:80]
    return s.replace(old, new, count)

s = rd(ST)

# 1) إزالة استدعاء boot() الثاني (المكرر في آخر الـscript)
s = rep(s, "\nboot();\n</script>", "\n</script>")

# 2) إضافة tuneMaterials (كانت ناقصة → فشل تحميل الـAK والسيارة)
s = rep(s,
"function setupSoldier(root, gltf) {",
"""function tuneMaterials(root, withEnv) {
  root.traverse(o => {
    if (o.isMesh && o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (withEnv && 'envMap' in m) { m.envMap = envTex; m.envMapIntensity = 1.0; m.needsUpdate = true; }
      }
    }
  });
}
function setupSoldier(root, gltf) {""")
wr(ST, s)
print('PATCH v9 OK', len(s))
