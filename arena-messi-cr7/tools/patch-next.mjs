// arena-messi-cr7 patch-next (v3): trays, boat cam, water, crowd rise.
import fs from 'node:fs';
const P = 'arena-messi-cr7/scene.js';
let s = fs.readFileSync(P, 'utf8');
function rep(a, b) {
  if (!s.includes(a)) { console.error('MISSING ANCHOR: ' + a.slice(0, 90)); process.exit(1); }
  s = s.replace(a, b);
}
rep("    m: { x: -0.95, ballY: 2.42, bootY: 2.72, z: 0.42 },\n    r: { x: 0.95, ballY: 2.42, bootY: 2.72, z: 0.42 },",
  "    m: { x: -1.28, ballY: 2.36, bootY: 2.64, z: 0.45 },\n    r: { x: 1.28, ballY: 2.36, bootY: 2.64, z: 0.45 },");
rep("const ballGeo = new THREE.SphereGeometry(0.062, 18, 14);", "const ballGeo = new THREE.SphereGeometry(0.072, 18, 14);");
rep("return [tp.x + (col - 1.5) * 0.15, baseY - row * 0.145, tp.z];", "return [tp.x + (col - 1.5) * 0.16, baseY - row * 0.155, tp.z];");
rep("setInst(boots, idxBt, x, y + Math.sin(t * 2 + i) * 0.01, z, k * 1.35, k * 0.95, k * 1.05, 0.2);",
  "setInst(boots, idxBt, x, y + Math.sin(t * 2 + i) * 0.01, z, k * 1.8, k * 1.2, k * 1.35, 0.2);");
rep("    ballsM: { p: [-0.42, 2.35, 5.4], l: [-0.9, 1.9, 0.1], f: 44, mx: 0.06 },\n    ballsR: { p: [0.42, 2.35, 5.4], l: [0.9, 1.9, 0.1], f: 44, mx: 0.06 },\n    bootsM: { p: [-0.42, 2.55, 5.6], l: [-0.9, 2.1, 0.1], f: 44, mx: 0.06 },\n    bootsR: { p: [0.42, 2.55, 5.6], l: [0.9, 2.1, 0.1], f: 44, mx: 0.06 },\n    boat: { p: [0.3, 2.0, 7.7], l: [0.5, 1.15, 0.8], f: 44, mx: 0.08 },",
  "    ballsM: { p: [-0.5, 2.32, 5.2], l: [-1.15, 1.98, 0.1], f: 44, mx: 0.06 },\n    ballsR: { p: [0.5, 2.32, 5.2], l: [1.15, 1.98, 0.1], f: 44, mx: 0.06 },\n    bootsM: { p: [-0.5, 2.5, 5.4], l: [-1.15, 2.18, 0.1], f: 44, mx: 0.06 },\n    bootsR: { p: [0.5, 2.5, 5.4], l: [1.15, 2.18, 0.1], f: 44, mx: 0.06 },\n    boat: { p: [0.35, 1.15, 3.9], l: [0.62, 0.62, 1.0], f: 42, mx: 0.08 },");
rep("new THREE.PlaneGeometry(16, 12)", "new THREE.PlaneGeometry(34, 24)");
rep("water.rotation.x = -Math.PI / 2; water.position.set(0, 0.035, 1.6); scene.add(water);",
  "water.rotation.x = -Math.PI / 2; water.position.set(0, 0.035, 0.5); scene.add(water);");
rep("const rise = clamp((t - showT - c.row * 0.13) / 0.7, 0, 1);", "const rise = clamp((t - showT - c.row * 0.19) / 0.8, 0, 1);");
fs.writeFileSync(P, s);
console.log('patch-next v3 ok');
