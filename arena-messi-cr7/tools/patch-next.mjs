// arena-messi-cr7 patch-next (v4): gold/silver materials, tray/cam tweaks, vote cards in aisle, overlay layout.
import fs from 'node:fs';
function patch(file, ops) {
  let s = fs.readFileSync(file, 'utf8');
  for (const [a, b] of ops) {
    if (!s.includes(a)) { console.error('MISSING ANCHOR in ' + file + ': ' + a.slice(0, 90)); process.exit(1); }
    s = s.replace(a, b);
  }
  fs.writeFileSync(file, s);
}
patch('arena-messi-cr7/scene.js', [
  ["const goldMat = new THREE.MeshStandardMaterial({ color: 0xffc93c, roughness: 0.18, metalness: 0.95, emissive: 0x3a2400, emissiveIntensity: 0.35 });",
   "const goldMat = new THREE.MeshStandardMaterial({ color: 0xffcf3a, roughness: 0.32, metalness: 0.35, emissive: 0xe08a00, emissiveIntensity: 0.35 });"],
  ["const silverMat = new THREE.MeshStandardMaterial({ color: 0xdfe5ee, roughness: 0.22, metalness: 0.92 });",
   "const silverMat = new THREE.MeshStandardMaterial({ color: 0xeef2f8, roughness: 0.28, metalness: 0.45, emissive: 0x4a5568, emissiveIntensity: 0.22 });"],
  ["    m: { x: -1.28, ballY: 2.36, bootY: 2.64, z: 0.45 },\n    r: { x: 1.28, ballY: 2.36, bootY: 2.64, z: 0.45 },",
   "    m: { x: -1.28, ballY: 2.28, bootY: 2.54, z: 0.45 },\n    r: { x: 1.28, ballY: 2.28, bootY: 2.54, z: 0.45 },"],
  ["    ballsM: { p: [-0.5, 2.32, 5.2], l: [-1.15, 1.98, 0.1], f: 44, mx: 0.06 },\n    ballsR: { p: [0.5, 2.32, 5.2], l: [1.15, 1.98, 0.1], f: 44, mx: 0.06 },\n    bootsM: { p: [-0.5, 2.5, 5.4], l: [-1.15, 2.18, 0.1], f: 44, mx: 0.06 },\n    bootsR: { p: [0.5, 2.5, 5.4], l: [1.15, 2.18, 0.1], f: 44, mx: 0.06 },\n    boat: { p: [0.35, 1.15, 3.9], l: [0.62, 0.62, 1.0], f: 42, mx: 0.08 },",
   "    ballsM: { p: [-0.5, 2.32, 5.2], l: [-1.15, 1.9, 0.1], f: 44, mx: 0.06 },\n    ballsR: { p: [0.5, 2.32, 5.2], l: [1.15, 1.9, 0.1], f: 44, mx: 0.06 },\n    bootsM: { p: [-0.5, 2.46, 5.4], l: [-1.15, 2.08, 0.1], f: 44, mx: 0.06 },\n    bootsR: { p: [0.5, 2.46, 5.4], l: [1.15, 2.08, 0.1], f: 44, mx: 0.06 },\n    boat: { p: [0.45, 1.35, 5.0], l: [0.62, 0.72, 1.0], f: 42, mx: 0.08 },"],
  ["const cardM = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.37), new THREE.MeshBasicMaterial({ map: cardTex('ميسي', '#1f5fd0', '#ffffff'), transparent: true, toneMapped: false }));\n  cardM.position.set(-0.95, 0.62, 1.55); cardM.visible = false; scene.add(cardM);\n  const cardR = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.37), new THREE.MeshBasicMaterial({ map: cardTex('رونالدو', '#f2b705', '#1a1a1a'), transparent: true, toneMapped: false }));\n  cardR.position.set(0.95, 0.62, 1.55); cardR.visible = false; scene.add(cardR);",
   "const cardM = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.33), new THREE.MeshBasicMaterial({ map: cardTex('ميسي', '#1f5fd0', '#ffffff'), transparent: true, toneMapped: false }));\n  cardM.position.set(-0.46, 1.0, 2.1); cardM.visible = false; scene.add(cardM);\n  const cardR = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.33), new THREE.MeshBasicMaterial({ map: cardTex('رونالدو', '#f2b705', '#1a1a1a'), transparent: true, toneMapped: false }));\n  cardR.position.set(0.46, 1.0, 2.1); cardR.visible = false; scene.add(cardR);"],
]);
patch('arena-messi-cr7/app.js', [
  ["    x.fillStyle = c.nameCol; x.font = `800 44px ${RTL_FONT}`;\n    x.fillText(c.name, c.x + 239, 138);\n    const hasStats = c.stats[0] > 0 || c.stats[1] > 0;\n    x.save(); x.translate(c.x + 239, hasStats ? 178 : 200); x.scale(pulse, pulse);\n    x.fillStyle = '#ffffff'; x.font = hasStats ? '900 76px Arial, sans-serif' : '900 88px Arial, sans-serif';",
   "    x.fillStyle = c.nameCol; x.font = `800 42px ${RTL_FONT}`;\n    x.fillText(c.name, c.x + 239, 122);\n    const hasStats = c.stats[0] > 0 || c.stats[1] > 0;\n    x.save(); x.translate(c.x + 239, hasStats ? 178 : 194); x.scale(pulse, pulse);\n    x.fillStyle = '#ffffff'; x.font = hasStats ? '900 78px Arial, sans-serif' : '900 92px Arial, sans-serif';"],
  ["      x.font = '900 32px Arial, sans-serif'; x.fillStyle = '#fff'; x.textAlign = 'left'; x.textBaseline = 'middle';\n      const by = 233, bx = c.x + 148;\n      drawBallIcon(x, bx, by, 13); x.fillText(String(c.stats[0]), bx + 20, by + 1);\n      drawBootIcon(x, bx + 96, by, 12); x.fillText(String(c.stats[1]), bx + 116, by + 1);",
   "      x.font = '900 30px Arial, sans-serif'; x.fillStyle = '#fff'; x.textAlign = 'left'; x.textBaseline = 'middle';\n      const by = 236, bx = c.x + 152;\n      drawBallIcon(x, bx, by, 13); x.fillText(String(c.stats[0]), bx + 20, by + 1);\n      drawBootIcon(x, bx + 96, by, 12); x.fillText(String(c.stats[1]), bx + 116, by + 1);"],
  ["  const baseY = n === 1 ? (shot.sub ? 318 : 350) : (shot.sub ? 268 : 318);\n  const lineH = n === 1 ? 0 : 112;",
   "  const baseY = n === 1 ? 344 : 320;\n  const lineH = n === 1 ? 0 : 114;"],
  ["    x.translate(540, (n === 1 ? 318 : 268) + n * 112 + 40); x.scale(sc, sc);",
   "    x.translate(540, baseY + n * 114 + 34); x.scale(sc, sc);"],
]);
console.log('patch-next v4 ok');
