// Developer preview for the procedural scenes.
// URL params: scene, quality, night=1, seed, clean=1 (hide UI), paused=1, t (pre-roll seconds)
import { SCENES, createScene } from '../js/art/scenes.js';

const qs = new URLSearchParams(location.search);
const canvas = document.getElementById('stage');
const selScene = document.getElementById('scene');
const selQ = document.getElementById('quality');
const chkNight = document.getElementById('night');
const chkBeat = document.getElementById('beat');
const fpsEl = document.getElementById('fps');
if (qs.get('clean')) document.body.classList.add('clean');

for (const s of SCENES) selScene.add(new Option(`${s.name.en} / ${s.name.sv}`, s.id));
selScene.value = qs.get('scene') || SCENES[0].id;
selQ.value = qs.get('quality') || 'high';
chkNight.checked = qs.get('night') === '1';
chkBeat.checked = qs.get('beat') !== '0';

const start = performance.now();
// fake 120 bpm music pulse for the club scene
const beat = () => (chkBeat.checked ? Math.pow(1 - (((performance.now() - start) / 500) % 1), 3) : 0);

let scene = null;
function make() {
  scene = createScene(selScene.value, canvas, {
    quality: selQ.value, night: chkNight.checked, seed: +(qs.get('seed') || 1), beat,
  });
  scene.resize(innerWidth, innerHeight, Math.min(2, devicePixelRatio || 1));
  const pre = +(qs.get('t') || 3);
  for (let i = 0; i < pre * 30; i++) scene.update(1 / 30);
  scene.render();
}
for (const el of [selScene, chkNight]) el.addEventListener('change', make);
selQ.addEventListener('change', () => scene.setQuality(selQ.value));
addEventListener('resize', () => scene.resize(innerWidth, innerHeight, Math.min(2, devicePixelRatio || 1)));
make();

let last = performance.now(), acc = 0, frames = 0, work = 0;
function frame(now) {
  const dt = (now - last) / 1000;
  last = now;
  const t0 = performance.now();
  scene.update(dt);
  scene.render();
  work += performance.now() - t0;
  acc += dt; frames++;
  if (acc > 1) {
    fpsEl.textContent = `${Math.round(frames / acc)} fps · ${(work / frames).toFixed(2)} ms`;
    acc = 0; frames = 0; work = 0;
  }
  requestAnimationFrame(frame);
}
if (!qs.get('paused')) requestAnimationFrame(frame);

// hooks for automated checks
window.__scenes = {
  ready: true,
  /** average ms per update+render over n frames; sync=true forces a pixel readback each frame */
  perf(n = 120, sync = false) {
    const g = canvas.getContext('2d');
    const times = [];
    for (let i = 0; i < n; i++) {
      const t0 = performance.now();
      scene.update(1 / 60);
      scene.render();
      if (sync) g.getImageData(0, 0, 1, 1);
      times.push(performance.now() - t0);
    }
    times.sort((a, b) => a - b);
    return { avg: times.reduce((a, b) => a + b, 0) / n, p50: times[n >> 1], p95: times[Math.floor(n * 0.95)] };
  },
  rebuildMs() {
    const t0 = performance.now();
    scene.resize(innerWidth, innerHeight, Math.min(2, devicePixelRatio || 1));
    const ms = performance.now() - t0;
    scene.render();
    return ms;
  },
};
