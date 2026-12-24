// Dominoes Caliente: boot, the frame loop and input routing.

import { loadLanguages, firstLanguage, setLang, getLang, onLang, applyI18n, t, LANGS, flagSVG } from './i18n.js';
import { mountFlags } from './langflags.js';
import { loadSettings, settings, applyTheme, actionFor, onSetting } from './settings.js';
import { getConfig } from './api.js';
import { setArcadeMode } from './arcade.js';
import { app, resizeScene, toggleView, sheetOpen, preload3D } from './app.js';
import { ROSTER } from './art/characters.js';
import { audio } from './audio/engine.js';
import { sfx } from './audio/sfx.js';
import { titleScreen, pauseMenu, helpScreen, stopDemo, toggleFullscreen, pickLang } from './ui/screens.js';

const $ = (id) => document.getElementById(id);

async function boot() {
  const [config] = await Promise.all([getConfig(), loadLanguages()]);
  app.config = config;
  app.roster = ROSTER;
  setArcadeMode(config.arcadeMode);
  loadSettings(config);
  setLang(firstLanguage(settings().lang, config.defaultLanguage));
  applyI18n();
  mountFlags({ names: LANGS, draw: flagSVG, current: getLang, onChange: onLang, pick: (l) => { sfx('click'); pickLang(l); } });
  applyTheme();
  const a = audio();
  a.setMusicVolume(settings().music / 100);
  a.setSfxVolume(settings().sfx / 100);
  a.setMuted(!!settings().muted);
  if (settings().view === '3d') preload3D();
  titleScreen();
  requestAnimationFrame(loop);
  setTimeout(() => $('boot').classList.add('done'), 150);
  setTimeout(() => $('boot').remove(), 900);
}

// ------------------------------------------------------------ frame loop
let last = performance.now();
let hidden = false;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!hidden) {
    if (app.scene && !app.cine) { app.scene.update(dt); app.scene.render(); }
    if (app.board && app.boardVisible) app.board.frame(dt);
    pollGamepads();
  }
  requestAnimationFrame(loop);
}

document.addEventListener('visibilitychange', () => {
  hidden = document.hidden;
  const a = audio();
  if (hidden) { a.suspend(); if (app.match && !app.match.demo && !app.match.paused) pauseMenu(); } else a.resume();
});

// repainting a venue's static layers takes tens of milliseconds: debounce
let resizeTimer = 0;
addEventListener('resize', () => {
  if (app.board && app.boardVisible) app.board.resize();
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(resizeScene, 150);
});

onSetting((k) => { if (k === 'quality') resizeScene(); });

// unlock audio on the first gesture (browsers require one)
const unlock = () => { audio().unlock(); };
addEventListener('pointerdown', unlock, { once: true, capture: true });
addEventListener('keydown', unlock, { once: true, capture: true });

// ------------------------------------------------------------ input routing
function focusables(root) {
  return [...root.querySelectorAll('button:not([disabled]), input, [tabindex="0"]')].filter((e) => e.offsetParent !== null);
}

function moveFocus(dir) {
  const root = $('screen');
  const list = focusables(root);
  if (!list.length) return;
  const i = list.indexOf(document.activeElement);
  const n = i < 0 ? 0 : (i + dir + list.length) % list.length;
  list[n].focus();
}

/** Dispatch a logical action from the keyboard or a gamepad. Returns true if used. */
function dispatch(action, e) {
  if (app.cine) {
    if (['play', 'menu'].includes(action) || e?.type === 'keydown') { app.cine.skip(); return true; }
    return false;
  }
  if (app.demo && app.match) { stopDemo(); return true; }
  if (action === 'fullscreen') { toggleFullscreen(); return true; }
  // menus and sheets
  if (app.screen || sheetOpen()) {
    if (action === 'menu') {
      if (app.screen && app.screen.onBack) app.screen.onBack();
      return true;
    }
    if (action === 'up' || action === 'left') { if (!isTyping()) { moveFocus(-1); return true; } }
    if (action === 'down' || action === 'right') { if (!isTyping()) { moveFocus(1); return true; } }
    if (action === 'help' && app.screen && app.screen.name === 'title') { helpScreen(titleScreen); return true; }
    return false;
  }
  if (app.match) {
    if (action === 'menu') { pauseMenu(); return true; }
    if (action === 'view') { toggleView(); return true; }
    if (action === 'help') { pauseMenu(); return true; }
    return app.match.onAction(action);
  }
  return false;
}

const isTyping = () => document.activeElement && document.activeElement.tagName === 'INPUT' && document.activeElement.type === 'text';

addEventListener('keydown', (e) => {
  if (app.captureKey) { e.preventDefault(); app.captureKey(e.code); return; }
  if (isTyping() && e.code !== 'Escape' && e.code !== 'Enter') return;
  // Enter / Space on a focused button keep their native click in menus
  const onButton = document.activeElement && document.activeElement.tagName === 'BUTTON';
  const action = actionFor(e.code);
  if (!action) { if (app.cine) app.cine.skip(); else if (app.demo && app.match) stopDemo(); return; }
  if (action === 'play' && onButton && (app.screen || sheetOpen())) return;
  if (action === 'play' && onButton && app.match && !document.activeElement.closest('#hand')) return;
  if (dispatch(action, e)) e.preventDefault();
});

addEventListener('pointerdown', (e) => {
  if (app.demo && app.match && !e.target.closest('button')) stopDemo();
}, { capture: true });

$('btn-menu').addEventListener('click', () => pauseMenu());
$('btn-view').addEventListener('click', () => toggleView());
$('btn-help').addEventListener('click', () => pauseMenu());

// ------------------------------------------------------------ gamepads
// Standard mapping: A=0 B=1 X=2 Y=3, Start=9, D-pad 12-15, left stick axes 0/1.
const PAD = { 0: 'play', 1: 'draw', 2: 'pass', 3: 'view', 9: 'menu', 8: 'help', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
const padState = new Map();
function pollGamepads() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const gp of pads) {
    if (!gp) continue;
    const prev = padState.get(gp.index) || {};
    const now = {};
    for (const [b, act] of Object.entries(PAD)) now[act] = now[act] || !!gp.buttons[b]?.pressed;
    const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
    if (ax < -0.6) now.left = true;
    if (ax > 0.6) now.right = true;
    if (ay < -0.6) now.up = true;
    if (ay > 0.6) now.down = true;
    for (const act in now) {
      if (now[act] && !prev[act]) {
        // in menus, A clicks the focused button
        if (act === 'play' && (app.screen || sheetOpen()) && document.activeElement?.tagName === 'BUTTON' && !app.cine) document.activeElement.click();
        else if (act === 'draw' && (app.screen || sheetOpen()) && !app.cine) dispatch('menu');
        else dispatch(act);
      }
    }
    padState.set(gp.index, now);
  }
}

boot().catch((e) => {
  console.error(e);
  const b = $('boot');
  if (b) b.insertAdjacentHTML('beforeend', `<p style="text-align:center">${t('common.loading')} ✕ ${String(e.message || e)}</p>`);
});
