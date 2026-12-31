// arena-messi-cr7 patch-final: scoreboard card name/number/stats, caption gap, vote cards position, boat 100%.
import fs from 'node:fs';
function patch(file, ops) {
  let s = fs.readFileSync(file, 'utf8');
  for (const [a, b] of ops) {
    if (!s.includes(a)) { console.error('MISSING ANCHOR in ' + file + ': ' + a.slice(0, 90)); process.exit(1); }
    s = s.replace(a, b);
  }
  fs.writeFileSync(file, s);
}
patch('arena-messi-cr7/app.js', [
  ["    x.fillStyle = c.nameCol; x.font = `800 42px ${RTL_FONT}`;\n    x.fillText(c.name, c.x + 239, 122);\n    const hasStats = c.stats[0] > 0 || c.stats[1] > 0;\n    x.save(); x.translate(c.x + 239, hasStats ? 178 : 194); x.scale(pulse, pulse);\n    x.fillStyle = '#ffffff'; x.font = hasStats ? '900 78px Arial, sans-serif' : '900 92px Arial, sans-serif';",
   "    x.fillStyle = c.nameCol; x.font = `800 42px ${RTL_FONT}`;\n    x.fillText(c.name, c.x + 239, 112);\n    const hasStats = c.stats[0] > 0 || c.stats[1] > 0;\n    x.save(); x.translate(c.x + 239, hasStats ? 184 : 192); x.scale(pulse, pulse);\n    x.fillStyle = '#ffffff'; x.font = hasStats ? '900 64px Arial, sans-serif' : '900 80px Arial, sans-serif';"],
  ["      const by = 236, bx = c.x + 152;",
   "      const by = 232, bx = c.x + 152;"],
  ["  const baseY = n === 1 ? 344 : 320;\n  const lineH = n === 1 ? 0 : 114;",
   "  const baseY = 344;\n  const lineH = n === 1 ? 0 : 114;"],
]);
patch('arena-messi-cr7/scene.js', [
  ["  cardM.position.set(-0.46, 1.0, 2.1); cardM.visible = false; scene.add(cardM);",
   "  cardM.position.set(-0.46, 1.3, 3.2); cardM.visible = false; scene.add(cardM);"],
  ["  cardR.position.set(0.46, 1.0, 2.1); cardR.visible = false; scene.add(cardR);",
   "  cardR.position.set(0.46, 1.3, 3.2); cardR.visible = false; scene.add(cardR);"],
  ["        boat.scale.setScalar(Math.max(0.001, 0.85 * easeOutBack(k) * fade));",
   "        boat.scale.setScalar(Math.max(0.001, easeOutBack(k) * fade));"],
]);
console.log('patch-final ok');
