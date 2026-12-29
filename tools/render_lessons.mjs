/**
 * Renders frames of a floor's animated lessons to a PNG contact sheet, for visual review.
 * Usage: node tools/render_lessons.mjs <floor 00-10> <out.png> [t1,t2,t3]
 * Needs `playwright` (set PLAYWRIGHT_PATH if it is installed globally).
 */
import {createRequire} from 'node:module';
import {buildSync} from 'esbuild';

const [floor, out, times = '0.3,0.65,1'] = process.argv.slice(2);
const {chromium} = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const bundle = buildSync({
  stdin: {contents: `export {LESSONS} from './src/game/lessons/rooms/floor${floor}'; export {W, H, C} from './src/game/lessons/kit';`, resolveDir: process.cwd(), loader: 'ts'},
  bundle: true, write: false, format: 'iife', globalName: 'M',
}).outputFiles[0].text;

const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 1464, height: 800}});
await page.setContent('<body style="margin:0;background:#777;display:flex;flex-wrap:wrap;width:1464px;gap:4px;font:12px sans-serif"></body>');
await page.addScriptTag({content: bundle});
await page.evaluate((ts) => {
  for (const [room, scenes] of Object.entries(M.LESSONS)) {
    scenes.forEach((scene, i) => {
      for (const t of ts) {
        const cell = document.createElement('div');
        cell.style.cssText = 'width:484px;background:#fff';
        cell.textContent = `${room}#${i} t=${t}`;
        const c = document.createElement('canvas');
        c.width = M.W; c.height = M.H; c.style.cssText = 'display:block;width:484px';
        const ctx = c.getContext('2d');
        ctx.fillStyle = M.C.bg; ctx.fillRect(0, 0, M.W, M.H);
        scene.draw(ctx, t);
        cell.appendChild(c);
        document.body.appendChild(cell);
      }
    });
  }
}, times.split(',').map(Number));
await page.screenshot({path: out, fullPage: true});
await browser.close();
