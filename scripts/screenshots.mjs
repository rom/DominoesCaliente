#!/usr/bin/env node
// Takes the README screenshots: starts bin/dominoes on a free port with a
// throw-away data directory, drives the game in headless Chromium and writes
// JPEGs to docs/images/. Needs Node 18+ and Playwright (npm i -g playwright
// && npx playwright install chromium).
//
//   node scripts/screenshots.mjs [--out docs/images] [--bin bin/dominoes]

import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import net from 'node:net';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = resolve(arg('--out', 'docs/images'));
const BIN = resolve(arg('--bin', 'bin/dominoes'));
mkdirSync(OUT, { recursive: true });

const freePort = () => new Promise((res) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const port = await freePort();
const data = mkdtempSync(join(tmpdir(), 'dominoes-shots-'));
const server = spawn(BIN, ['-port', String(port), '-data-dir', data, '-demo-idle-seconds', '0', '-log-level', 'warn'], { stdio: 'inherit' });
const base = `http://127.0.0.1:${port}/`;
for (let i = 0; i < 50; i++) { try { if ((await fetch(base + 'healthz')).ok) break; } catch { /* not yet */ } await sleep(100); }

// a few plausible scores for the top-10 shot
const names = ['Marisol', 'Tito', 'Abuela Rosa', 'Kalle', 'Lupe', 'Ingrid', 'Rafa'];
for (const [i, n] of names.entries()) {
  await fetch(base + 'api/scores', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: n, score: 42000 - i * 4700, level: 30 - i * 3, difficulty: ['normal', 'hard', 'insane', 'easy'][i % 4], variant: 'campaign', xp: 9000, durationSec: 4000 }) });
}

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const errors = [];
async function page(viewport, o = {}) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: o.dpr || 1, ...(o.device || {}) });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript((s) => { localStorage.setItem('dc.settings.v1', JSON.stringify(s)); }, { lang: o.lang || 'en', view: o.view || '3d', cinematics: o.cine ?? false, speed: 'fast', name: 'Sol', ...(o.settings || {}) });
  await p.goto(base);
  await p.waitForSelector('#boot', { state: 'detached', timeout: 20000 });
  await sleep(1200);
  return p;
}
const shot = (p, name) => p.screenshot({ path: join(OUT, name + '.jpg'), type: 'jpeg', quality: 86 });
const play = async (p, n, gap = 1300) => { for (let i = 0; i < n; i++) { await p.keyboard.press('Enter'); await sleep(gap); } };

try {
  const W = { width: 1600, height: 900 };
  let p = await page(W);
  await shot(p, 'title');
  await p.click('[data-go="new"]'); await sleep(600);
  await shot(p, 'new-campaign');
  await p.click('[data-start]'); await sleep(6000);
  await play(p, 5); await sleep(1500);
  await shot(p, 'game-3d');
  await p.keyboard.press('KeyV'); await sleep(900);
  await play(p, 3); await sleep(1200);
  await shot(p, 'game-2d');
  await p.keyboard.press('Escape'); await sleep(500);
  await p.click('[data-p="quit"]'); await sleep(2000);
  await shot(p, 'campaign-map');
  await p.context().close();

  p = await page(W, { view: '3d', settings: { skin: 'mahogany', surface: 'wood_dark', theme: 'noir' } });
  await p.click('[data-go="free"]'); await sleep(400);
  await p.click('[data-seg="variant"] [data-v="mexican_train"]');
  await p.click('[data-seg="opponents"] [data-v="2"]');
  await p.click('[data-seg="scene"] [data-v="club"]');
  await p.click('[data-start]'); await sleep(4000);
  await play(p, 6, 1700);
  await shot(p, 'mexican-train-club');
  await p.context().close();

  p = await page(W, { view: '2d', settings: { skin: 'neon', surface: 'felt_blue', theme: 'neon' } });
  await p.click('[data-go="free"]'); await sleep(400);
  await p.click('[data-seg="variant"] [data-v="all_fives"]');
  await p.click('[data-seg="scene"] [data-v="big_city_night"]');
  await p.click('[data-start]'); await sleep(4000);
  await play(p, 8, 1500);
  await shot(p, 'all-fives-city-night');
  await p.context().close();

  // a boss intro film sequence (start a run at level 10 through local storage)
  p = await page(W, { cine: true });
  await p.evaluate(() => {
    localStorage.setItem('dc.run.v1', JSON.stringify({ difficulty: 'hard', avatar: 'rico', name: 'Sol', level: 10, maxLevel: 10, lives: 3, score: 14200, xp: 5200, stamina: 12, strength: 10, started: Date.now(), playSeconds: 3000, won: [1, 2, 3, 4, 5, 6, 7, 8, 9], over: false, finished: false, submitted: false }));
  });
  await p.reload(); await p.waitForSelector('#boot', { state: 'detached' }); await sleep(800);
  await p.click('[data-go="continue"]'); await sleep(1500);
  await shot(p, 'campaign-map-boss');
  await p.click('[data-play]'); await sleep(5500);
  await shot(p, 'boss-intro');
  await sleep(4000);
  await shot(p, 'boss-intro-2');
  await p.context().close();

  p = await page(W, { lang: 'sv' });
  await p.click('[data-go="top"]'); await sleep(1200);
  await shot(p, 'top10-sv');
  await p.click('[data-back]'); await sleep(300);
  await p.click('[data-go="help"]'); await sleep(400);
  await p.click('[data-tab="variants"]'); await sleep(400);
  await shot(p, 'help-sv');
  await p.click('[data-back]'); await sleep(300);
  await p.click('[data-go="settings"]'); await sleep(400);
  await p.click('[data-tab="look"]'); await sleep(500);
  await shot(p, 'settings-sv');
  await p.context().close();

  p = await page({ width: 390, height: 844 }, { dpr: 2, view: '3d' });
  await shot(p, 'phone-title');
  await p.click('[data-go="free"]'); await sleep(400);
  await p.click('[data-seg="scene"] [data-v="florida_garden"]');
  await p.click('[data-start]'); await sleep(4000);
  await play(p, 4, 1500);
  await shot(p, 'phone-game');
  await p.context().close();

  p = await page({ width: 3840, height: 2160 }, { view: '3d' });
  await p.click('[data-go="demo"]'); await sleep(22000);
  await shot(p, 'demo-4k');
  await p.context().close();
} finally {
  await browser.close();
  server.kill('SIGTERM');
  rmSync(data, { recursive: true, force: true });
}
if (errors.length) { console.error('page errors:\n' + errors.join('\n')); process.exitCode = 1; }
console.log('screenshots written to ' + OUT);
