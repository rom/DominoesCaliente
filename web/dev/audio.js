// Developer page for auditioning music tracks and sound effects.
import { audio } from '../js/audio/engine.js';
import { playMusic, stopMusic, setIntensity, getBeat, currentTrackInfo } from '../js/audio/music.js';
import { sfx, SFX_NAMES } from '../js/audio/sfx.js';

const $ = (id) => document.getElementById(id);

function button(parent, label, onClick) {
  const b = document.createElement('button');
  b.textContent = label;
  b.addEventListener('click', onClick);
  parent.appendChild(b);
  return b;
}

const showInfo = () => {
  const i = currentTrackInfo();
  $('info').textContent = i ? JSON.stringify(i, null, 2) : '–';
};

['menu', 'demo', 'victory', 'defeat', 'credits'].forEach((theme) => button($('themes'), theme, async () => {
  await audio().unlock();
  playMusic({ theme });
  showInfo();
}));
for (let level = 1; level <= 40; level++) {
  button($('levels'), String(level), async () => {
    await audio().unlock();
    playMusic({ level });
    showInfo();
  });
}
const materials = ['ivory', 'wood', 'stone', 'glass', 'neon'];
SFX_NAMES.forEach((name) => button($('sfx'), name, async () => {
  await audio().unlock();
  sfx(name, { points: 15, material: materials[Math.floor(Math.random() * materials.length)] });
}));

$('unlock').addEventListener('click', () => audio().unlock());
$('stop').addEventListener('click', () => stopMusic(1));
$('mvol').addEventListener('input', (e) => audio().setMusicVolume(Number(e.target.value)));
$('svol').addEventListener('input', (e) => audio().setSfxVolume(Number(e.target.value)));
$('int').addEventListener('input', (e) => setIntensity(Number(e.target.value)));
$('mute').addEventListener('change', (e) => audio().setMuted(e.target.checked));

(function pulse() {
  const b = getBeat();
  $('beat').style.transform = `scale(${0.6 + b * 0.6})`;
  $('beat').style.opacity = String(0.4 + b * 0.6);
  requestAnimationFrame(pulse);
}());
