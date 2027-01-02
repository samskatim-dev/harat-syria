import {renderVideo} from '@revideo/renderer';
import fs from 'node:fs';

const settings = {
  outFile: 'revideo.mp4',
  outDir: './out',
  workers: 1,
  logProgress: true,
  projectSettings: {size: {x: 1080, y: 1920}},
  ffmpeg: {ffmpegLogLevel: 'error'},
  puppeteer: {args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader']},
};
if (process.env.CHROME_PATH) settings.puppeteer.executablePath = process.env.CHROME_PATH;

const file = await renderVideo({projectFile: './src/project.ts', settings});
console.log('RENDERED', file);
