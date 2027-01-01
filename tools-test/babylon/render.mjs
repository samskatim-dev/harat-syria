import puppeteer from 'puppeteer';
import fs from 'node:fs';

const port = process.argv[2] || '8125';
const N = 150;

const browser = await puppeteer.launch({
  headless: true,
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'],
});
try {
  const page = await browser.newPage();
  await page.setViewport({width: 1080, height: 1920, deviceScaleFactor: 1});
  page.on('pageerror', e => console.error('[pageerror]', String(e).slice(0, 400)));
  page.on('console', m => {
    if (m.type() === 'error') console.error('[console]', m.text().slice(0, 400));
  });
  await page.goto(`http://127.0.0.1:${port}/index.html`, {waitUntil: 'networkidle0', timeout: 90000});
  await page.waitForFunction('window.__ready === true', {timeout: 60000});
  fs.rmSync('frames', {recursive: true, force: true});
  fs.mkdirSync('frames', {recursive: true});
  for (let i = 0; i < N; i++) {
    const url = await page.evaluate(idx => window.__setFrame(idx), i);
    const b64 = url.split(',')[1];
    fs.writeFileSync(`frames/${String(i).padStart(5, '0')}.png`, Buffer.from(b64, 'base64'));
    if (i % 30 === 0) console.log('frame', i);
  }
  console.log('CAPTURE_OK', N);
} finally {
  await browser.close();
}
