// Dominoes Caliente: one match on the table.
//
// runMatch(spec) drives the rules engine turn by turn: it renders the human's
// hand, lets them pick a tile and a spot, runs the computer players (with a
// short "thinking" beat and their character animating), applies boss powers,
// shows scoring effects and the hand summaries, and resolves with the result.
// The same controller runs the demo mode with computer players only.

import * as R from './engine/rules.js';
import { chooseAction, hint as aiHint } from './engine/ai.js';
import { POWERS } from './engine/campaign.js';
import { tileElement } from './render/tileskins.js';
import { createCharacter, portraitSVG } from './art/characters.js';
import { sfx } from './audio/sfx.js';
import { setIntensity } from './audio/music.js';
import { t, line, getLang } from './i18n.js';
import { settings } from './settings.js';
import { app, getBoard, popAt, banner, confetti, flames, toast, sleep, esc, showSheet, closeSheet } from './app.js';

const $ = (id) => document.getElementById(id);
class Quit extends Error {}

const SPEED = { slow: 1.5, normal: 1, fast: 0.55 };
const POWER_ICONS = { hint: '💡', peek: '👁', swap: '🔄', fuego: '🔥' };

/**
 * @param {object} spec
 *  variant, target, hands, seed, demo, level, label
 *  human: {name, avatar, mult, energy} (in demo: the bottom seat's computer player, see below)
 *  opponents: [{id, name, skill, perfect, encore, swap, mult}]
 *  bottom (demo only): {id, name, skill}
 */
export function runMatch(spec) {
  return new Promise((resolve) => {
    const m = new Match(spec, resolve);
    app.match = m;
    m.start().catch((e) => {
      if (!(e instanceof Quit)) console.error(e);
      m.cleanup();
      resolve({ quit: true });
    });
  });
}

class Match {
  constructor(spec, resolve) {
    this.spec = spec;
    this.resolve = resolve;
    this.demo = !!spec.demo;
    this.sel = -1;
    this.focusEnd = 0;
    this.waiter = null;
    this.paused = false;
    this.pauseWaiters = [];
    this.energy = spec.human?.energy ?? 0;
    this.usedPowers = new Set();
    this.lastPlayedTile = null;
    this.characters = [];
    this.handScores = [];
  }

  // ------------------------------------------------------------ setup
  async start() {
    const sp = this.spec;
    const bottom = this.demo ? sp.bottom : sp.human;
    const players = [
      { name: bottom.name, human: !this.demo, skill: bottom.skill || 'normal', mult: bottom.mult || 1, charId: bottom.avatar || bottom.id },
      ...sp.opponents.map((o) => ({ name: o.name, human: false, skill: o.skill, perfect: !!o.perfect, encore: o.encore || 0, swap: o.swap || 0, mult: o.mult || 1, charId: o.id })),
    ];
    this.st = R.newMatch({ variant: sp.variant, players, seed: sp.seed, target: sp.target || undefined, hands: sp.hands || undefined });
    this.board = getBoard();
    this.buildSeats();
    this.buildHud();
    $('game-ui').hidden = false;
    $('demo-banner').hidden = !this.demo;
    $('hand').classList.toggle('demo', this.demo);
    this.bindInput();
    this.board.setBoard(this.st.board, { animate: false });
    this.updatePiles();
    // the opponents walk in and greet
    await Promise.all(this.characters.map((c, i) => c && sleep(i * 250).then(() => c.handle.play('enter'))));
    const greeter = this.characters[0];
    if (greeter && !this.demo) greeter.handle.say(line(greeter.quotes.greet), 2400);
    await this.loop();
  }

  buildSeats() {
    const seats = $('seats');
    seats.innerHTML = '';
    const n = this.st.players.length - 1;
    const pos = n === 1 ? [50] : n === 2 ? [27, 73] : [18, 50, 82];
    // the opponents sit behind the table's far edge (--table-top); their
    // height is what is left above it under the HUD
    const portrait = innerWidth < innerHeight;
    const top = portrait ? 33 : 40;
    document.documentElement.style.setProperty('--table-top', top + 'vh');
    const wv = portrait ? (n === 1 ? 62 : 44) : (n === 1 ? 34 : 24);
    seats.style.setProperty('--seat-w', `min(${wv}vw, ${((top - 4) * 0.8).toFixed(1)}vh)`);
    this.characters = [null];
    for (let i = 1; i <= n; i++) {
      const p = this.st.players[i];
      const div = document.createElement('div');
      div.className = 'seat';
      div.style.left = pos[i - 1] + '%';
      let handle = null;
      try { handle = createCharacter(p.charId, { lang: getLang(), framing: 'half', mirror: n > 1 && i === 1 }); } catch (e) { console.warn(e); }
      if (handle) div.appendChild(handle.el);
      seats.appendChild(div);
      const entry = this.rosterOf(p.charId);
      this.characters.push(handle ? { handle, el: div, quotes: entry?.quotes || {}, x: pos[i - 1] / 100 } : null);
    }
    // keep the opponents' layer above the scene but behind the table
    seats.hidden = false;
  }

  rosterOf(id) { return app.roster.find((r) => r.id === id); }

  buildHud() {
    const sp = this.spec;
    $('hud-level').textContent = sp.label || t('variant.' + sp.variant);
    $('hud-variant').textContent = sp.label ? t('variant.' + sp.variant) + this.targetText() : this.targetText().replace(/^ · /, '');
    $('btn-view').textContent = settings().view === '3d' ? '2D' : '3D';
    const me = this.st.players[0];
    $('player-card').innerHTML = `<div class="av">${portraitSVG(me.charId, 64)}</div><div><b>${esc(me.name)}</b><small>${this.demo ? t('game.demo') : ''}</small></div>`;
    this.renderScores();
    this.renderPowers();
  }

  /** The HUD in the current language. */
  relabel() {
    this.buildHud();
    if ($('status').textContent) this.updateTurnUi();
  }

  targetText() {
    if (this.st.variant === 'mexican_train') return ` · ${this.st.hands} × ${t('common.hand').toLowerCase()}`;
    return ` · ${t('common.target')} ${this.st.target}`;
  }

  renderScores() {
    const box = $('hud-scores');
    box.innerHTML = this.st.players.map((p, i) => `<div class="chip${this.st.turn === i && this.st.status === 'playing' ? ' turn' : ''}" data-i="${i}">
      <span class="av">${portraitSVG(p.charId, 48)}</span><span>${esc(p.name)}</span><b>${p.score}</b><span class="tc">▮${p.hand.length}</span></div>`).join('');
    this.characters.forEach((c, i) => c && c.el.classList.toggle('turn', this.st.turn === i && this.st.status === 'playing'));
  }

  bumpScore(i) {
    const chip = $('hud-scores').querySelector(`[data-i="${i}"]`);
    if (chip) { chip.classList.remove('bump'); void chip.offsetWidth; chip.classList.add('bump'); }
  }

  renderPowers() {
    const box = $('powers');
    if (this.demo || !this.spec.human) { box.innerHTML = ''; return; }
    const max = this.spec.human.energy || 0;
    let html = `<div class="en" title="${t('stats.energy')}">⚡${Array.from({ length: Math.min(max, 12) }, (_, i) => `<i class="${i < this.energy ? 'f' : ''}"></i>`).join('')}</div>`;
    for (const [id, p] of Object.entries(POWERS)) {
      if (id === 'fuego' && this.st.variant === 'mexican_train') continue;
      const ok = this.energy >= p.cost && this.isHumanTurn() && !(id === 'swap' && (!this.st.boneyard.length || this.sel < 0));
      html += `<button class="pw${this.st.players[0].nextBonus > 1 && id === 'fuego' ? ' active' : ''}" data-power="${id}" ${ok ? '' : 'disabled'} title="${t('power.' + id)}: ${t('power.' + id + '.desc')}">${POWER_ICONS[id]}<small>${p.cost}</small></button>`;
    }
    box.innerHTML = html;
  }

  updatePiles() {
    const hands = this.st.players.slice(1).map((p, i) => ({ count: p.hand.length, x: this.characters[i + 1]?.x ?? (i + 1) / this.st.players.length }));
    this.board.setHands(hands);
    this.board.setBoneyard(this.st.boneyard.length);
  }

  // ------------------------------------------------------------ hand
  isHumanTurn() { return !this.demo && this.st.status === 'playing' && this.st.turn === 0; }

  renderHand(dealt) {
    const hand = $('hand');
    const me = this.st.players[0];
    const n = Math.max(me.hand.length, 1);
    const vw = innerWidth;
    const maxW = Math.min(vw * 0.075, innerHeight * 0.06, 70);
    const w = Math.max(22, Math.min(maxW, (vw - 40) / (n * 1.15)));
    document.documentElement.style.setProperty('--hand-h', (w * 2 + 12) + 'px');
    const legal = this.isHumanTurn() ? R.legalMoves(this.st, 0) : [];
    const playable = new Set(legal.map((m) => m.tile));
    const skin = settings().skin;
    hand.innerHTML = '';
    me.hand.forEach((tl, i) => {
      const b = document.createElement('button');
      b.className = 'ht' + (dealt ? ' enter' : '');
      if (dealt) b.style.animationDelay = i * 0.06 + 's';
      b.dataset.i = i;
      b.setAttribute('role', 'option');
      b.setAttribute('aria-label', tl.a + ' | ' + tl.b);
      if (i === this.sel) b.classList.add('sel');
      if (this.isHumanTurn() && settings().showMoves && !playable.has(tl.id)) b.classList.add('dim');
      if (this.hintTile === tl.id) b.classList.add('hint');
      b.appendChild(tileElement(tl.a, tl.b, skin, w, { dom: true }));
      hand.appendChild(b);
    });
  }

  selectTile(i) {
    const me = this.st.players[0];
    if (i < 0 || i >= me.hand.length) return;
    this.sel = i;
    this.focusEnd = 0;
    this.hintTile = null;
    sfx('select');
    this.showTargets();
    this.renderHand();
    this.renderPowers();
    const el = $('hand').children[i];
    if (el && document.activeElement !== el && el.focus) el.focus({ preventScroll: true });
  }

  endsForSel() {
    if (this.sel < 0 || !this.isHumanTurn()) return [];
    const id = this.st.players[0].hand[this.sel]?.id;
    return R.legalMoves(this.st, 0).filter((m) => m.tile === id).map((m) => m.end);
  }

  showTargets() {
    const ends = this.endsForSel();
    if (!ends.length) { this.board.setTargets([]); return; }
    const k = this.focusEnd % ends.length;
    const ordered = ends.slice(k).concat(ends.slice(0, k));
    this.board.setTargets(ordered, this.st.players[0].hand[this.sel]);
  }

  // ------------------------------------------------------------ input
  bindInput() {
    const hand = $('hand');
    this.onHandClick = (e) => {
      const b = e.target.closest('.ht');
      if (!b || !this.isHumanTurn()) return;
      const i = +b.dataset.i;
      const tileId = this.st.players[0].hand[i].id;
      const ends = R.legalMoves(this.st, 0).filter((m) => m.tile === tileId);
      if (i === this.sel && ends.length) { this.humanPlay(ends[this.focusEnd % ends.length]); return; }
      this.selectTile(i);
      if (ends.length === 1 && settings().autoPlay) this.humanPlay(ends[0]);
      else if (!ends.length) sfx('invalid');
    };
    hand.addEventListener('click', this.onHandClick);
    this.onBoardClick = (e) => {
      if (this.demo) return;
      if (!this.isHumanTurn() || this.sel < 0) return;
      const end = this.board.hitTest(e.clientX, e.clientY);
      if (end == null) return;
      const id = this.st.players[0].hand[this.sel].id;
      this.humanPlay({ tile: id, end });
    };
    for (const c of document.querySelectorAll('.board')) c.addEventListener('click', this.onBoardClick);
    this.onAct = (e) => {
      if (e.currentTarget.id === 'btn-draw') this.humanAction({ type: 'draw' });
      else this.humanAction({ type: 'pass' });
    };
    $('btn-draw').onclick = this.onAct;
    $('btn-pass').onclick = this.onAct;
    $('powers').onclick = (e) => { const b = e.target.closest('[data-power]'); if (b) this.usePower(b.dataset.power); };
    this.onResize = () => { if (this.st) { this.renderHand(); this.showTargets(); } };
    addEventListener('resize', this.onResize);
  }

  /** Called by the app's key / gamepad dispatcher. */
  onAction(action) {
    if (this.demo) { this.quit(); return true; }
    const me = this.st.players[0];
    switch (action) {
      case 'left': this.selectTile(this.sel <= 0 ? me.hand.length - 1 : this.sel - 1); return true;
      case 'right': this.selectTile(this.sel < 0 || this.sel >= me.hand.length - 1 ? 0 : this.sel + 1); return true;
      case 'up': case 'down': {
        const ends = this.endsForSel();
        if (ends.length > 1) { this.focusEnd = (this.focusEnd + (action === 'down' ? 1 : ends.length - 1)) % ends.length; this.showTargets(); sfx('hover'); }
        return true;
      }
      case 'play': {
        if (!this.isHumanTurn()) return true;
        if (this.sel < 0) { this.selectTile(this.firstPlayable()); return true; }
        const ends = this.endsForSel();
        if (ends.length) this.humanPlay({ tile: me.hand[this.sel].id, end: ends[this.focusEnd % ends.length] });
        else if (R.canDraw(this.st, 0)) this.humanAction({ type: 'draw' });
        else if (R.mustPass(this.st, 0)) this.humanAction({ type: 'pass' });
        else sfx('invalid');
        return true;
      }
      case 'draw': if (R.canDraw(this.st, 0) && this.isHumanTurn()) this.humanAction({ type: 'draw' }); return true;
      case 'pass': if (R.mustPass(this.st, 0) && this.isHumanTurn()) this.humanAction({ type: 'pass' }); return true;
      case 'hint': case 'peek': case 'swap': case 'fuego': this.usePower(action); return true;
      default: return false;
    }
  }

  firstPlayable() {
    const legal = R.legalMoves(this.st, 0);
    const me = this.st.players[0];
    const i = me.hand.findIndex((x) => legal.some((m) => m.tile === x.id));
    return i < 0 ? 0 : i;
  }

  humanPlay(move) { this.humanAction({ type: 'play', move }); }

  humanAction(a) {
    if (!this.waiter || !this.isHumanTurn()) return;
    const w = this.waiter;
    this.waiter = null;
    w(a);
  }

  // ------------------------------------------------------------ powers
  usePower(id) {
    if (this.demo || !this.isHumanTurn()) return;
    const p = POWERS[id];
    if (!p || (id === 'fuego' && this.st.variant === 'mexican_train')) return;
    if (this.energy < p.cost) { toast(t('power.noEnergy')); sfx('invalid'); return; }
    if (id === 'swap' && (this.sel < 0 || !this.st.boneyard.length)) { sfx('invalid'); return; }
    this.energy -= p.cost;
    sfx('stamina');
    toast(t('power.used', { power: t('power.' + id) }));
    if (id === 'hint') {
      const mv = aiHint(this.st);
      if (mv && mv.tile) {
        const i = this.st.players[0].hand.findIndex((x) => x.id === mv.tile);
        this.selectTile(i);
        const ends = this.endsForSel();
        this.focusEnd = Math.max(0, ends.indexOf(mv.end));
        this.hintTile = mv.tile;
        this.showTargets();
      } else toast(t(R.canDraw(this.st, 0) ? 'game.mustDraw' : 'game.mustPass'));
    } else if (id === 'peek') {
      this.peek(4000);
    } else if (id === 'swap') {
      const old = this.st.players[0].hand[this.sel];
      R.swapTile(this.st, 0, old.id);
      sfx('draw');
      this.sel = -1;
      this.board.setTargets([]);
      this.updateTurnUi();
    } else if (id === 'fuego') {
      this.st.players[0].nextBonus = 2;
      flames(true);
      sfx('whoosh');
    }
    this.renderHand();
    this.renderPowers();
  }

  peek(ms) {
    const skin = settings().skin;
    const els = [];
    this.characters.forEach((c, i) => {
      if (!c) return;
      const box = document.createElement('div');
      box.className = 'peek';
      const r = c.el.getBoundingClientRect();
      box.style.left = Math.max(4, r.left + r.width * 0.1) + 'px';
      box.style.top = (r.top + r.height * 0.55) + 'px';
      for (const tl of this.st.players[i].hand) box.appendChild(tileElement(tl.a, tl.b, skin, 18, { dom: true }));
      $('fx').appendChild(box);
      els.push(box);
      c.handle.setMood('surprised');
    });
    setTimeout(() => els.forEach((e) => e.remove()), ms);
  }

  // ------------------------------------------------------------ main loop
  async loop() {
    const st = this.st;
    this.onDeal();
    while (st.status !== 'matchOver') {
      await this.gate();
      if (st.status === 'handOver') {
        await this.handSummary();
        await this.gate();
        R.nextHand(st);
        this.onDeal();
        continue;
      }
      this.updateTurnUi();
      let action;
      const p = st.turn;
      if (p === 0 && !this.demo) action = await this.humanTurn();
      else action = await this.aiTurn(p);
      await this.gate();
      await this.apply(p, action);
    }
    await this.matchOver();
  }

  onDeal() {
    const st = this.st;
    this.sel = -1;
    this.hintTile = null;
    sfx('shuffle');
    // boss powers that act at the start of each hand
    st.players.forEach((p, i) => {
      if (i === 0) return;
      if (p.encore) R.grantExtraTurn(st, i, p.encore);
      for (let k = 0; k < (p.swap || 0) && st.boneyard.length; k++) {
        const worst = p.hand.slice().sort((a, b) => R.pips(b) - R.pips(a))[0];
        if (worst) R.swapTile(st, i, worst.id);
      }
    });
    this.board.setBoard(st.board, { animate: false });
    this.board.setTargets([]);
    this.updatePiles();
    this.renderHand(true);
    this.renderScores();
    if (st.forced) {
      const holder = st.players[st.turn];
      toast(`${holder.name}: ${st.forced.replace('-', '|')}`);
    }
  }

  updateTurnUi() {
    const st = this.st;
    const mine = this.isHumanTurn();
    const status = $('status');
    status.classList.toggle('mine', mine);
    if (mine) {
      const legal = R.legalMoves(st, 0);
      const pending = st.board.kind === 'trains' && st.board.pending >= 0;
      status.textContent = legal.length ? (pending ? t('game.double') : t('game.yourTurn')) : t(R.canDraw(st, 0) ? 'game.mustDraw' : 'game.mustPass');
      $('btn-draw').hidden = !R.canDraw(st, 0);
      $('btn-pass').hidden = !R.mustPass(st, 0);
    } else {
      status.textContent = st.status === 'playing' ? t('game.theirTurn', { name: st.players[st.turn].name }) : '';
      $('btn-draw').hidden = true;
      $('btn-pass').hidden = true;
    }
    this.renderScores();
    this.renderPowers();
    this.renderHand();
  }

  humanTurn() {
    return new Promise((res) => {
      this.waiter = res;
      if (this.sel < 0 || this.sel >= this.st.players[0].hand.length) this.sel = -1;
      // pre-select the first playable tile so keyboard and gamepad players can just press play
      const legal = R.legalMoves(this.st, 0);
      if (legal.length && this.sel < 0) { this.sel = this.firstPlayable(); }
      this.showTargets();
      this.renderHand();
      if (legal.length === 0) sfx('invalid');
    });
  }

  async aiTurn(p) {
    const pl = this.st.players[p];
    const ch = this.characters[p];
    const speed = SPEED[settings().speed] || 1;
    if (ch) { ch.handle.setMood('thinking'); ch.handle.play('think'); }
    const t0 = performance.now();
    // let the UI paint before a heavy search
    await sleep(30);
    const action = chooseAction(this.st, { skill: pl.skill, perfect: pl.perfect, budgetMs: this.demo ? 60 : 160, seed: this.st.handNo * 7919 + p });
    const elapsed = performance.now() - t0;
    const think = (this.demo ? 420 : 650 + Math.random() * 650) * speed;
    await sleep(Math.max(0, think - elapsed));
    if (ch) ch.handle.setMood('neutral');
    return action;
  }

  async apply(p, action) {
    // a quit during the human's turn resolves the waiter with {type:'quit'}
    if (action.type === 'quit') throw new Quit();
    const st = this.st;
    const pl = st.players[p];
    const ch = this.characters[p];
    let ev;
    if (action.type === 'play') {
      const tileObj = R.parseTile(action.move.tile);
      const from = this.seatPoint(p);
      this.sel = -1;
      this.hintTile = null;
      this.board.setTargets([]);
      if (ch) ch.handle.play(R.isDouble(tileObj) || pl.perfect ? 'slam' : 'place');
      ev = R.play(st, action.move);
      this.lastPlayedTile = tileObj.id;
      this.renderHand();
      this.board.setBoard(st.board, { from, duration: 0.55 * (SPEED[settings().speed] || 1) });
      this.updatePiles();
      await this.waitLanding();
      const material = { mahogany: 'wood', marble: 'stone', neon: 'neon', onyx: 'stone' }[settings().skin] || 'ivory';
      sfx(R.isDouble(tileObj) ? 'slam' : 'place', { material, pan: p === 0 ? 0 : ((this.characters[p]?.x ?? 0.5) - 0.5) * 1.4 });
      if (R.isDouble(tileObj)) this.board.shake(0.5);
    } else if (action.type === 'draw') {
      ev = R.draw(st);
      sfx('draw');
      if (p === 0 && !this.demo) {
        this.renderHand();
        const legal = R.legalMoves(st, 0);
        if (legal.length) this.selectTile(this.firstPlayable());
      } else if (ch) ch.handle.play('draw');
      this.updatePiles();
      await sleep(260 * (SPEED[settings().speed] || 1));
    } else {
      ev = R.pass(st);
      sfx('pass');
      toast(t('game.passed', { name: pl.name }));
      if (ch) { ch.handle.play('pass'); ch.handle.setMood('nervous'); }
      await sleep(500 * (SPEED[settings().speed] || 1));
    }
    await this.events(ev);
    this.renderScores();
  }

  seatPoint(p) {
    if (p === 0) return { x: innerWidth / 2, y: innerHeight - 40 };
    const c = this.characters[p];
    if (!c) return { x: innerWidth / 2, y: 0 };
    const r = c.el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height * 0.75 };
  }

  async waitLanding() {
    const t0 = performance.now();
    while (this.board.busy() && performance.now() - t0 < 1500) await sleep(16);
  }

  async events(list) {
    const st = this.st;
    for (const e of list) {
      if (e.type === 'score') {
        const p = this.lastPlayedTile ? this.board.tileScreen(this.lastPlayedTile) : null;
        const at = p || { x: innerWidth / 2, y: innerHeight / 2 };
        if (e.reason === 'ends') {
          popAt(at.x, at.y, t('game.scored', { n: e.points }));
          sfx('score', { points: e.points });
          if (e.player === 0) flames(false);
          const c = this.characters[e.player];
          if (c) { c.handle.setMood('smug'); if (Math.random() < 0.5) c.handle.say(line(c.quotes.play), 1800); }
          else this.characters.forEach((x) => x && x.handle.setMood('angry'));
        }
        this.bumpScore(e.player);
        this.renderScores();
        this.updateIntensity();
      } else if (e.type === 'again' && e.player === 0 && !this.demo) {
        toast(e.reason === 'double' ? t('game.double') : t('game.again'));
      } else if (e.type === 'again' && e.reason === 'power') {
        const c = this.characters[e.player];
        if (c) { c.handle.play('taunt'); c.handle.say(line(c.quotes.taunt), 1600); }
        toast('¡Otra vez!');
      } else if (e.type === 'trainOpen') {
        toast(t('game.trainOpen', { name: st.players[e.player].name }));
      } else if (e.type === 'handOver') {
        this.lastHand = e;
      }
    }
  }

  updateIntensity() {
    const st = this.st;
    if (!st.target) { setIntensity(Math.min(1, st.handNo / Math.max(1, st.hands))); return; }
    const best = Math.max(...st.players.map((p) => p.score));
    setIntensity(Math.min(1, best / st.target));
  }

  // ------------------------------------------------------------ hand / match end
  async handSummary() {
    const st = this.st;
    const e = this.lastHand || { winner: st.lastWinner, blocked: false, points: 0 };
    const winner = st.players[e.winner];
    const iWon = e.winner === 0 && !this.demo;
    flames(false);
    this.board.setTargets([]);
    if (e.blocked) banner(t('game.blocked'), true);
    else banner(t('game.domino'));
    if (e.capicua) setTimeout(() => banner(t('game.capicua', { n: st.rules.capicua }), true), 1200);
    sfx(e.capicua ? 'capicua' : 'domino');
    if (iWon) confetti(60);
    this.characters.forEach((c, i) => {
      if (!c) return;
      if (i === e.winner) { c.handle.setMood('happy'); c.handle.play('celebrate'); c.handle.say(line(c.quotes.win), 2200); }
      else { c.handle.setMood(iWon ? 'sad' : 'neutral'); if (iWon) c.handle.play('lose'); }
    });
    this.renderScores();
    await sleep(1600);
    if (st.status === 'matchOver') return;
    // the summary sheet: every hand revealed
    const skin = settings().skin;
    const rows = st.players.map((p) => `<div class="hr"><span class="nm">${esc(p.name)}</span><span class="tiles" data-p="${p.index}"></span><b>${R.handPips(p.hand)}</b></div>`).join('');
    const title = () => (st.rules.scoring === 'train' ? t('game.handOver') : t('game.handWon', { name: winner.name, n: e.points }));
    const show = () => {
      const sheet = showSheet(`<div class="panel result"><h2>${esc(title())}</h2><div class="handsum">${rows}</div>
        <div class="row" style="justify-content:center">${st.players.map((p) => `<span class="chip"><span class="av">${portraitSVG(p.charId, 40)}</span>${esc(p.name)} <b>${p.score}</b></span>`).join('')}</div>
        <button class="btn primary" data-act="next">${t('game.nextHand')}</button></div>`, this.demo ? null : show);
      for (const p of st.players) {
        const box = sheet.querySelector(`[data-p="${p.index}"]`);
        for (const tl of p.hand) box.appendChild(tileElement(tl.a, tl.b, skin, 16, { dom: true }));
      }
      sheet.querySelector('[data-act="next"]').onclick = () => this.sheetDone();
      sheet.querySelector('[data-act="next"]').focus();
    };
    await new Promise((res) => {
      const done = () => { clearTimeout(timer); this.sheetDone = null; closeSheet(); res(); };
      const timer = this.demo ? setTimeout(done, 3500) : null;
      this.sheetDone = done;
      show();
    });
  }

  async matchOver() {
    const st = this.st;
    const ranking = R.matchRanking(st);
    const won = ranking[0] === 0;
    if (!this.demo) {
      banner(won ? t('game.matchWon') : t('game.matchLost', { name: st.players[ranking[0]].name }), true);
      sfx(won ? 'win' : 'lose');
      if (won) confetti(140);
    }
    this.characters.forEach((c, i) => {
      if (!c) return;
      if (won) { c.handle.setMood('sad'); c.handle.play('lose'); c.handle.say(line(c.quotes.lose), 2600); }
      else if (ranking[0] === i) { c.handle.setMood('happy'); c.handle.play('win'); }
    });
    await sleep(this.demo ? 2500 : 2800);
    const me = st.players[0];
    let matchPoints = me.score;
    if (st.rules.scoring === 'train') {
      const bestOpp = Math.min(...st.players.slice(1).map((p) => p.score));
      matchPoints = Math.max(0, bestOpp - me.score) * 2;
    }
    const flawless = st.rules.scoring !== 'train' && st.players.slice(1).every((p) => p.score === 0);
    this.cleanup();
    this.resolve({ won, ranking, matchPoints, flawless, scores: st.players.map((p) => p.score) });
  }

  // ------------------------------------------------------------ pause / quit
  pause(on) {
    this.paused = on;
    this.characters.forEach((c) => c && c.handle.setPaused(on));
    if (!on) { const w = this.pauseWaiters; this.pauseWaiters = []; w.forEach((f) => f()); }
  }

  gate() {
    if (this.quitting) return Promise.reject(new Quit());
    if (!this.paused) return Promise.resolve();
    return new Promise((res, rej) => this.pauseWaiters.push(() => (this.quitting ? rej(new Quit()) : res())));
  }

  quit() {
    this.quitting = true;
    if (this.waiter) { const w = this.waiter; this.waiter = null; w({ type: 'quit' }); }
    if (this.sheetDone) this.sheetDone();
    this.pause(false);
  }

  cleanup() {
    if (this.cleaned) return;
    this.cleaned = true;
    $('hand').removeEventListener('click', this.onHandClick);
    for (const c of document.querySelectorAll('.board')) c.removeEventListener('click', this.onBoardClick);
    removeEventListener('resize', this.onResize);
    $('powers').onclick = null;
    flames(false);
    this.board.setTargets([]);
    this.characters.forEach((c) => c && c.handle.destroy());
    $('seats').innerHTML = '';
    $('game-ui').hidden = true;
    $('hand').innerHTML = '';
    $('status').textContent = '';
    if (app.match === this) app.match = null;
  }
}
