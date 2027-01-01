import {chromium} from 'playwright';
import fs from 'node:fs';

const port = process.argv[2] || '8124';
const browser = await chromium.launch({args: ['--no-sandbox']});
const context = await browser.newContext({
  viewport: {width: 1080, height: 1920},
  recordVideo: {dir: 'videos', size: {width: 1080, height: 1920}},
});
const page = await context.newPage();
await page.goto(`http://127.0.0.1:${port}/demo.html`, {waitUntil: 'load'});
await page.waitForTimeout(5200);
const video = page.video();
await context.close();
await browser.close();
const p = await video.path();
fs.writeFileSync('video-path.txt', p);
console.log('VIDEO', p);
