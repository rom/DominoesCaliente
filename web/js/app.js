// Shared application state and services: the background scene, the board
// renderers (2D / 3D), overlays and the little effects every screen uses.

import { showFlags } from './langflags.js';
import { createScene } from './art/scenes.js';
import { getBeat } from './audio/music.js';
import { createBoard2D } from './render/board2d.js';
import { settings, setSetting } from './settings.js';
import { t } from './i18n.js';

export const app = {
  config: {},
  roster: [],
  match: null,
  screen: null, // {name, onAction?(action), onBack?()}
  sceneId: null,
  scene: null,
  boards: { '2d': null, '3d': null },
  board: null,
  boardVisible: false,
  cine: null,
};

const $ = (id) => document.getElementById(id);
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ------------------------------------------------------------ background scene
export function setScene(id, opts = {}) {
  const key = id + (opts.night ? ':n' : '');
  if (app.sceneId === key && app.scene) return;
  if (app.scene) app.scene.destroy();
  const canvas = $('scene');
  app.scene = createScene(id, canvas, { night: !!opts.night, seed: opts.seed ?? 7, quality: settings().quality, beat: opts.beat || getBeat });
  app.sceneId = key;
  resizeScene();
}

export function resizeScene() {
  if (!app.scene) return;
  const dpr = Math.min(window.devicePixelRatio || 1, settings().quality === 'low' ? 1 : 2);
  app.scene.resize(innerWidth, innerHeight, dpr);
}

// ------------------------------------------------------------ boards
let board3dModule = null;
export async function preload3D() {
  if (board3dModule) return board3dModule;
  try { board3dModule = await import('./render/board3d.js'); } catch (e) { console.warn('3D unavailable', e); board3dModule = false; }
  return board3dModule;
}

function makeBoard(view) {
  const s = settings();
  const opts = { skin: s.skin, surface: s.surface, accent: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(), reducedMotion: s.reducedMotion, maxDpr: s.quality === 'low' ? 1 : 2 };
  if (view === '3d' && board3dModule) {
    try { return board3dModule.createBoard3D($('board3d'), opts); } catch (e) { console.warn(e); toast(t('error.webgl')); setSetting('view', '2d'); }
  }
  return createBoard2D($('board2d'), opts);
}

/** The renderer for the current view (created on first use). */
export function getBoard() {
  const view = settings().view === '3d' && board3dModule ? '3d' : '2d';
  if (!app.boards[view]) app.boards[view] = makeBoard(view);
  const b = app.boards[view];
  if (app.board !== b) {
    app.board = b;
    $('board2d').hidden = !(app.boardVisible && b.kind === '2d');
    $('board3d').hidden = !(app.boardVisible && b.kind === '3d');
    b.resize();
  }
  return b;
}

export function showBoard(on) {
  app.boardVisible = on;
  const b = app.board;
  $('board2d').hidden = !(on && b && b.kind === '2d');
  $('board3d').hidden = !(on && b && b.kind === '3d');
  if (on && b) b.resize();
}

/** Switch 2D / 3D in the middle of a match. */
export function toggleView() {
  const next = settings().view === '3d' ? '2d' : '3d';
  setSetting('view', next);
  const m = app.match;
  const b = getBoard();
  showBoard(app.boardVisible);
  if (m) {
    m.board = b;
    b.setBoard(m.st.board, { animate: false });
    m.updatePiles();
    m.showTargets();
    $('btn-view').textContent = next === '3d' ? '2D' : '3D';
  }
}

// ------------------------------------------------------------ overlays
let sheetEl = null;
let sheetAgain = null;
/** A modal card over the game (hand summaries, pause). Returns its element.
 *  again() shows it anew (after a change of language). */
export function showSheet(html, again) {
  closeSheet();
  sheetEl = document.createElement('div');
  sheetEl.className = 'scr dim';
  sheetEl.innerHTML = html;
  $('screen').appendChild(sheetEl);
  sheetAgain = again || null;
  showFlags(!!again);
  return sheetEl;
}
export function closeSheet() { if (sheetEl) { sheetEl.remove(); sheetEl = sheetAgain = null; showFlags(!!app.screen); } }
/** Shows the screen, the match and the sheet in the current language. */
export function redrawAll() {
  const again = sheetAgain;
  app.screen?.again?.();
  app.match?.relabel();
  again?.();
}
export const sheetOpen = () => !!sheetEl;

export function toast(msg) {
  const d = document.createElement('div');
  d.textContent = msg;
  $('toast').appendChild(d);
  while ($('toast').children.length > 3) $('toast').firstChild.remove();
  setTimeout(() => d.remove(), 2700);
}

export function popAt(x, y, text) {
  const d = document.createElement('div');
  d.className = 'pop';
  d.textContent = text;
  d.style.left = x + 'px';
  d.style.top = y + 'px';
  $('fx').appendChild(d);
  setTimeout(() => d.remove(), 1500);
}

export function banner(text, small) {
  const d = document.createElement('div');
  d.className = 'banner' + (small ? ' small' : '');
  d.textContent = text;
  $('fx').appendChild(d);
  setTimeout(() => d.remove(), 2300);
}

const CONFETTI = ['#ff6a3d', '#ffc24a', '#2fd6a2', '#3fa7ff', '#ff3fb4', '#ffffff', '#d42b2b'];
export function confetti(n = 80) {
  if (settings().reducedMotion) n = Math.min(n, 20);
  const fx = $('fx');
  for (let i = 0; i < n; i++) {
    const p = document.createElement('div');
    p.className = 'particle';
    p.style.background = CONFETTI[i % CONFETTI.length];
    p.style.left = (Math.random() * 100) + 'vw';
    p.style.top = '-2vh';
    fx.appendChild(p);
    const dx = (Math.random() - 0.5) * 30, rot = Math.random() * 1080 - 540, dur = 2200 + Math.random() * 1800;
    p.animate([
      { transform: 'translate(0,0) rotate(0deg)', opacity: 1 },
      { transform: `translate(${dx}vw, ${95 + Math.random() * 10}vh) rotate(${rot}deg)`, opacity: 0.9 },
    ], { duration: dur, delay: Math.random() * 500, easing: 'cubic-bezier(.25,.6,.4,1)', fill: 'forwards' }).onfinish = () => p.remove();
  }
}

let flameEl = null;
export function flames(on) {
  if (on && !flameEl) { flameEl = document.createElement('div'); flameEl.className = 'flame-edge'; $('fx').appendChild(flameEl); }
  if (!on && flameEl) { flameEl.remove(); flameEl = null; }
}

window.addEventListener('dc-shake', (e) => {
  const s = (e.detail && e.detail.strength) || 1;
  if (app.board && app.boardVisible) app.board.shake(s);
  const el = $('app');
  el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
});
