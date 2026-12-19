// Dominoes Caliente — film sequences.
//
// A cinematic is a short scripted "film": a painted scene in the back,
// animated actors at a domino table, a camera that pans, dollies and
// racks focus (CSS transforms + blur on the background layer), cuts and
// fades, particle effects (confetti, sparks, smoke, flames, fireworks),
// letterbox bars, title cards and subtitles in English or Swedish.
//
//   playCinematic(container, spec) -> {promise, skip()}
//   spec: {type, characterId, playerId, sceneId, level, lang, stats?}
//
// Esc / Enter / Space / click / tap (or the Skip button) skip the film.
// The promise resolves with {skipped: boolean} once everything is cleaned up.

import { createScene } from './scenes.js';
import { createCharacter, portraitSVG, ROSTER, opponentForLevel } from './characters.js';
import { TABLE_COLOURS, TABLE_EDGE_Y } from './chars/build.js';
import { ease, clamp, lerp } from './chars/util.js';

// ---- strings -------------------------------------------------------------------

const STR = {
  en: {
    skip: 'Skip ▶', level: 'Level', boss: 'Boss', megaboss: 'Megaboss',
    title: 'Dominoes Caliente', tagline: 'Forty tables · Forty rivals · One crown',
    intro1: 'Havana. Sunset.', intro2: 'The heat of the day fades… but the dominoes are only warming up.',
    intro3: 'Forty tables. Forty rivals. One crown.', letsPlay: '¡A jugar!',
    bossAwaits: 'A boss awaits…', cityHolds: 'The city holds its breath…', onlyOne: 'Only one stands between you and the crown.',
    victory: 'Victory!', defeat: 'Defeat', bossDefeated: 'Boss defeated!', gameOver: 'Game Over',
    tryAgain: 'Every champion loses a table or two. Shuffle up and try again!',
    xp: 'XP', stamina: 'Stamina', strength: 'Strength', score: 'Score', finalScore: 'Final score',
    champion: 'Champion!', newKing: 'The crown is yours — you are the new heat of the table.',
    celebrate: 'The whole city celebrates its new champion!',
    credits: [
      ['Dominoes Caliente', ''],
      ['Game design & programming', 'The Dominoes Caliente team'],
      ['Characters & animation', 'Hand-coded SVG actors, one hundred percent procedural'],
      ['Scenes', 'Painted live on canvas — Havana to the big city'],
      ['Music & sound', 'Synthesised in your browser, every beat'],
      ['Starring', ''],
    ],
    thanks: 'Thank you for playing!', licence: 'Free software · GPL-3.0',
  },
  sv: {
    skip: 'Hoppa över ▶', level: 'Nivå', boss: 'Boss', megaboss: 'Megaboss',
    title: 'Dominoes Caliente', tagline: 'Fyrtio bord · Fyrtio rivaler · En krona',
    intro1: 'Havanna. Solnedgång.', intro2: 'Dagens hetta lägger sig… men dominobrickorna har bara börjat bli varma.',
    intro3: 'Fyrtio bord. Fyrtio rivaler. En krona.', letsPlay: '¡A jugar!',
    bossAwaits: 'En boss väntar…', cityHolds: 'Staden håller andan…', onlyOne: 'Bara en står mellan dig och kronan.',
    victory: 'Seger!', defeat: 'Förlust', bossDefeated: 'Bossen besegrad!', gameOver: 'Spelet är slut',
    tryAgain: 'Varje mästare förlorar ett bord eller två. Blanda om och försök igen!',
    xp: 'XP', stamina: 'Uthållighet', strength: 'Styrka', score: 'Poäng', finalScore: 'Slutpoäng',
    champion: 'Mästare!', newKing: 'Kronan är din — du är bordets nya hetta.',
    celebrate: 'Hela staden firar sin nya mästare!',
    credits: [
      ['Dominoes Caliente', ''],
      ['Speldesign & programmering', 'Dominoes Caliente-teamet'],
      ['Figurer & animation', 'Handkodade SVG-skådespelare, helt procedurella'],
      ['Miljöer', 'Målade live på canvas — från Havanna till storstaden'],
      ['Musik & ljud', 'Syntetiserat i din webbläsare, varje taktslag'],
      ['I rollerna', ''],
    ],
    thanks: 'Tack för att du spelade!', licence: 'Fri programvara · GPL-3.0',
  },
};

/** Strings are exported so the help/settings screens can reuse them. */
export const CINEMATIC_STRINGS = STR;
export const CINEMATIC_TYPES = ['intro', 'levelIntro', 'bossIntro', 'bossDefeat', 'megabossIntro', 'finale', 'levelWin', 'levelLose', 'gameOver', 'credits'];

// ---- styles ----------------------------------------------------------------------

let styled = false;
function injectStyle() {
  if (styled) return;
  styled = true;
  const st = document.createElement('style');
  st.textContent = `
.dc-cine{position:absolute;inset:0;overflow:hidden;background:#000;container-type:size;z-index:50;
  font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#fff;cursor:pointer;
  --ch:min(62cqh,56cqw);--tbl:70cqh;transition:opacity .3s ease}
.dc-cine.gone{opacity:0}
.dc-cine .bg{position:absolute;inset:-7%;transform-origin:50% 50%;will-change:transform,filter}
.dc-cine .bg canvas{width:100%;height:100%;display:block}
.dc-cine .world{position:absolute;inset:0;transform-origin:0 0;will-change:transform}
.dc-cine .table{position:absolute;left:-30%;right:-30%;top:var(--tbl);bottom:-30%}
.dc-cine .table .grain{position:absolute;inset:0;opacity:.18;mix-blend-mode:multiply;
  background:repeating-linear-gradient(178deg,transparent 0 7px,rgba(40,15,0,.5) 7px 8px,transparent 8px 19px)}
.dc-cine .tiles{position:absolute;left:50%;top:calc(var(--tbl) + 3.5cqh);width:min(44cqw,80cqh);transform:translateX(-50%);height:auto;filter:drop-shadow(0 .4cqh .6cqh rgba(0,0,0,.35))}
.dc-cine .actor{position:absolute;height:calc(var(--ch) * var(--s,1));aspect-ratio:4/5;
  top:calc(var(--tbl) - var(--ch) * var(--s,1) * ${TABLE_EDGE_Y / 500});transform:translateX(-50%);will-change:transform}
.dc-cine .dc-bubble{display:none}
.dc-cine .fx{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.dc-cine .bar{position:absolute;left:0;right:0;height:0;background:#000;transition:height .9s cubic-bezier(.6,0,.2,1);z-index:5}
.dc-cine .bar.t{top:0}.dc-cine .bar.b{bottom:0}
.dc-cine.boxed .bar{height:9cqh}
.dc-cine .shade{position:absolute;inset:0;background:#000;opacity:1;transition:opacity .8s ease;pointer-events:none;z-index:7}
.dc-cine .flash{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none;z-index:4}
.dc-cine .vignette{position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 45%,transparent 55%,rgba(0,0,0,.55));z-index:3}
.dc-cine .caption{position:absolute;left:6%;right:6%;bottom:10.5cqh;text-align:center;z-index:6;
  font:600 clamp(13px,3.3cqh,54px)/1.3 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
  text-shadow:0 2px 3px #000,0 0 18px rgba(0,0,0,.8);opacity:0;transform:translateY(.6em);transition:opacity .35s,transform .35s}
.dc-cine .caption.on{opacity:1;transform:none}
.dc-cine .caption span{display:inline-block;background:rgba(10,4,0,.5);border-radius:.5em;padding:.15em .6em;box-decoration-break:clone;-webkit-box-decoration-break:clone}
.dc-cine .caption b{color:var(--who,#ffd27a);font-weight:800}
.dc-cine .card{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;
  text-align:center;z-index:6;pointer-events:none;padding:0 6%}
.dc-cine .card .kick{font:800 clamp(12px,3cqh,48px)/1 system-ui,sans-serif;letter-spacing:.45em;text-transform:uppercase;
  color:var(--accent,#ffcf6a);text-shadow:0 2px 6px #000;animation:dcKick .8s ease both}
.dc-cine .card .main{font:italic 900 clamp(30px,11cqh,190px)/1.02 Georgia,"Times New Roman",serif;margin:.12em 0;
  background:linear-gradient(180deg,#fffbe2 0%,#ffd66b 40%,#e2861c 56%,#ffe7a3 100%);-webkit-background-clip:text;background-clip:text;
  color:transparent;filter:drop-shadow(0 .04em 0 #5a2406) drop-shadow(0 .08em .12em rgba(0,0,0,.7));animation:dcTitle 1.1s cubic-bezier(.2,1.3,.35,1) both}
.dc-cine .card.fire .main{background:linear-gradient(180deg,#fff7c2,#ffb02e 35%,#ff4a12 60%,#8a0a06);-webkit-background-clip:text;background-clip:text}
.dc-cine .card.cool .main{background:linear-gradient(180deg,#ffffff,#9fe6ff 40%,#2a8bd6 60%,#dff7ff);-webkit-background-clip:text;background-clip:text}
.dc-cine .card.pink .main{background:linear-gradient(180deg,#fff0fb,#ff8fd8 40%,#c2187a 62%,#ffd1ef);-webkit-background-clip:text;background-clip:text}
.dc-cine .card.grey .main{background:linear-gradient(180deg,#f4f4f4,#a9a9a9 55%,#5a5a5a);-webkit-background-clip:text;background-clip:text}
.dc-cine .card .sub{font:600 clamp(12px,3.2cqh,50px)/1.3 system-ui,sans-serif;color:#ffeccc;letter-spacing:.12em;
  text-shadow:0 2px 6px #000;animation:dcKick .9s .25s ease both}
.dc-cine .card .stats{display:flex;gap:1.2em;flex-wrap:wrap;justify-content:center;margin-top:.8em;
  font:700 clamp(12px,3cqh,46px)/1.2 system-ui,sans-serif;animation:dcKick .9s .45s ease both}
.dc-cine .card .stats span{background:rgba(20,8,2,.55);border:1px solid rgba(255,210,120,.5);border-radius:.6em;padding:.3em .7em;
  box-shadow:0 .2em .8em rgba(0,0,0,.4)}
.dc-cine .card .stats i{font-style:normal;color:#ffcf6a;margin-right:.35em;font-weight:600}
.dc-cine .card.out{animation:dcOut .6s ease both}
.dc-cine .card.low{justify-content:flex-end;padding-bottom:20cqh}
.dc-cine .card.low .main{font-size:clamp(26px,8.5cqh,150px)}
.dc-cine .skip{position:absolute;right:2.5cqw;top:calc(9cqh + 2cqh);z-index:8;cursor:pointer;
  font:700 clamp(12px,2.4cqh,36px)/1 system-ui,sans-serif;color:#fff;background:rgba(0,0,0,.45);
  border:1px solid rgba(255,255,255,.45);border-radius:2em;padding:.55em 1.1em;backdrop-filter:blur(4px)}
.dc-cine .skip:hover,.dc-cine .skip:focus-visible{background:rgba(255,140,40,.7);outline:none}
.dc-cine .roll{position:absolute;left:0;right:0;top:100%;text-align:center;z-index:4;pointer-events:none;
  text-shadow:0 2px 6px #000;will-change:transform}
.dc-cine .roll h3{font:700 clamp(11px,2.4cqh,36px)/1.2 system-ui,sans-serif;letter-spacing:.3em;text-transform:uppercase;color:#ffcf6a;margin:2.2em 0 .4em}
.dc-cine .roll p{font:500 clamp(13px,3.2cqh,48px)/1.3 system-ui,sans-serif;margin:0}
.dc-cine .roll h1{font:italic 900 clamp(30px,10cqh,170px)/1 Georgia,serif;margin:0;color:#ffd66b}
.dc-cine .cast{display:grid;grid-template-columns:repeat(auto-fill,minmax(clamp(90px,17cqh,260px),1fr));gap:1.2cqh 2cqw;
  max-width:92cqw;margin:1cqh auto 0}
.dc-cine .cast figure{margin:0}
.dc-cine .cast svg{width:100%;height:auto;border-radius:50%;background:radial-gradient(circle at 50% 35%,#8a5a3a,#2a120a);
  box-shadow:0 0 0 2px rgba(255,210,120,.6),0 .4em 1em rgba(0,0,0,.6)}
.dc-cine .cast figcaption{font:600 clamp(10px,1.9cqh,28px)/1.2 system-ui,sans-serif;margin-top:.4em}
.dc-cine .cast figcaption small{display:block;opacity:.7;font-weight:400}
@keyframes dcTitle{0%{opacity:0;transform:scale(1.6);letter-spacing:.3em;filter:blur(12px)}100%{opacity:1;transform:none;letter-spacing:0}}
@keyframes dcKick{0%{opacity:0;transform:translateY(1em)}100%{opacity:1;transform:none}}
@keyframes dcOut{to{opacity:0;transform:scale(.92);filter:blur(6px)}}
@media (prefers-reduced-motion:reduce){.dc-cine .card .main{animation-duration:.4s}}
`;
  document.head.appendChild(st);
}

// ---- particles ---------------------------------------------------------------------

const CONFETTI = ['#ff4d6d', '#ffd166', '#06d6a0', '#118ab2', '#ff8c42', '#c77dff', '#ffffff'];

/** Canvas particle system: confetti, sparks, glows (flames/embers), smoke, fireworks, glitter, falling tiles. */
class Particles {
  constructor(canvas, reduced) {
    this.c = canvas;
    this.g = canvas.getContext('2d');
    this.list = [];
    this.emitters = [];
    this.max = reduced ? 350 : 900;
    this.k = reduced ? 0.5 : 1;
    this.sprites = new Map();
    this.W = 1;
    this.H = 1;
  }
  resize(w, h, dpr) {
    this.W = w;
    this.H = h;
    this.dpr = dpr;
    this.c.width = Math.round(w * dpr);
    this.c.height = Math.round(h * dpr);
  }
  /** Soft radial glow sprite per colour (cached). */
  sprite(col) {
    let s = this.sprites.get(col);
    if (!s) {
      s = document.createElement('canvas');
      s.width = s.height = 64;
      const g = s.getContext('2d');
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, col);
      gr.addColorStop(0.35, col.replace(/[\d.]+\)$/, '0.45)'));
      gr.addColorStop(1, col.replace(/[\d.]+\)$/, '0)'));
      g.fillStyle = gr;
      g.fillRect(0, 0, 64, 64);
      this.sprites.set(col, s);
    }
    return s;
  }
  add(p) {
    if (this.list.length < this.max) this.list.push(p);
  }
  confetti(n, x0 = 0, x1 = 1, y = -0.05) {
    for (let i = 0; i < n * this.k; i++) {
      this.add({
        t: 'c', x: lerp(x0, x1, Math.random()) * this.W, y: y * this.H - Math.random() * this.H * 0.3,
        vx: (Math.random() - 0.5) * 80, vy: 60 + Math.random() * 120, r: Math.random() * 6, vr: (Math.random() - 0.5) * 12,
        w: 6 + Math.random() * 7, h: 3 + Math.random() * 4, col: CONFETTI[i % CONFETTI.length], life: 5 + Math.random() * 3, age: 0, ph: Math.random() * 6,
      });
    }
  }
  burst(x, y, n, col, speed = 320, gravity = 260, life = 1.2) {
    for (let i = 0; i < n * this.k; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.35 + Math.random() * 0.65);
      this.add({ t: 's', x: x * this.W, y: y * this.H, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: gravity, col, life: life * (0.6 + Math.random() * 0.6), age: 0, w: 1.6 + Math.random() * 1.6 });
    }
  }
  glow(x, y, col, opts = {}) {
    this.add({
      t: 'g', x: x * this.W, y: y * this.H, vx: opts.vx ?? (Math.random() - 0.5) * 30, vy: opts.vy ?? -(60 + Math.random() * 90),
      size: (opts.size ?? 40) * (0.6 + Math.random() * 0.8) * (this.H / 720), grow: opts.grow ?? -0.5, col, life: opts.life ?? 1.2, age: 0, add: opts.add ?? true,
    });
  }
  smoke(x, y, n = 1, opts = {}) {
    for (let i = 0; i < n; i++) {
      this.glow(x + (Math.random() - 0.5) * (opts.spread ?? 0.05), y, opts.col || 'rgba(200,190,180,0.22)', {
        vx: (Math.random() - 0.5) * 24, vy: -(14 + Math.random() * 30), size: opts.size ?? 120, grow: 0.9, life: 3 + Math.random() * 2, add: false,
      });
    }
  }
  firework(x, yTop) {
    const hue = Math.floor(Math.random() * 360);
    this.add({ t: 'r', x: x * this.W, y: this.H * 1.02, vy: -(this.H * (1.02 - yTop)) / 1.1, life: 1.1, age: 0, hue });
  }
  glitter(n) {
    for (let i = 0; i < n * this.k; i++) this.add({ t: 'x', x: Math.random() * this.W, y: Math.random() * this.H * 0.8, life: 0.5 + Math.random() * 0.8, age: 0, size: 4 + Math.random() * 9 });
  }
  tiles(n) {
    for (let i = 0; i < n * this.k; i++) {
      this.add({
        t: 'd', x: Math.random() * this.W, y: -40 - Math.random() * this.H * 0.6, vx: (Math.random() - 0.5) * 40, vy: 80 + Math.random() * 80, g: 120,
        r: Math.random() * 6, vr: (Math.random() - 0.5) * 3, s: (14 + Math.random() * 14) * (this.H / 720), a: Math.floor(Math.random() * 7), b: Math.floor(Math.random() * 7), life: 7, age: 0,
      });
    }
  }
  /** Continuous emitter: fn(dt) called every frame until `until` (film time). */
  emit(fn, until = Infinity) {
    this.emitters.push({ fn, until });
  }
  update(dt, time) {
    this.emitters = this.emitters.filter((e) => time < e.until);
    for (const e of this.emitters) e.fn(dt);
    const out = [];
    for (const p of this.list) {
      p.age += dt;
      if (p.age > p.life) {
        if (p.t === 'r') this.explode(p);
        continue;
      }
      switch (p.t) {
        case 'c':
          p.vy = Math.min(p.vy + 90 * dt, 150);
          p.x += (p.vx + Math.sin(p.age * 3 + p.ph) * 40) * dt;
          p.y += p.vy * dt;
          p.r += p.vr * dt;
          break;
        case 's':
          p.px = p.x;
          p.py = p.y;
          p.vy += p.g * dt;
          p.vx *= 1 - dt * 1.2;
          p.vy *= 1 - dt * 1.2;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          break;
        case 'g':
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.size = Math.max(1, p.size * (1 + p.grow * dt));
          break;
        case 'r':
          p.y += p.vy * dt;
          p.vy *= 1 - dt * 0.6;
          if (Math.random() < 0.8) this.add({ t: 's', x: p.x + (Math.random() - 0.5) * 3, y: p.y, vx: (Math.random() - 0.5) * 20, vy: 30, g: 40, col: 'rgba(255,220,160,1)', life: 0.5, age: 0, w: 1.4 });
          break;
        case 'd':
          p.vy += p.g * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.r += p.vr * dt;
          if (p.y > this.H + 60) continue;
          break;
        default:
      }
      out.push(p);
    }
    this.list = out;
  }
  explode(p) {
    const col = `hsla(${p.hue},100%,65%,1)`;
    const col2 = `hsla(${(p.hue + 40) % 360},100%,75%,1)`;
    this.burst(p.x / this.W, p.y / this.H, 70, col, 260 * (this.H / 720), 70, 1.8);
    this.burst(p.x / this.W, p.y / this.H, 25, col2, 140 * (this.H / 720), 50, 1.4);
    this.glow(p.x / this.W, p.y / this.H, `hsla(${p.hue},100%,70%,1)`, { vx: 0, vy: 0, size: 260, grow: 0.6, life: 0.5 });
    if (this.onBoom) this.onBoom();
  }
  render() {
    const g = this.g;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, this.W, this.H);
    for (const p of this.list) {
      const k = p.age / p.life;
      switch (p.t) {
        case 'c': {
          g.globalCompositeOperation = 'source-over';
          g.globalAlpha = Math.min(1, (1 - k) * 3);
          g.save();
          g.translate(p.x, p.y);
          g.rotate(p.r);
          g.scale(1, Math.cos(p.age * 7 + p.ph));
          g.fillStyle = p.col;
          g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          g.restore();
          break;
        }
        case 's':
          if (p.px == null) break;
          g.globalCompositeOperation = 'lighter';
          g.globalAlpha = (1 - k) ** 1.5;
          g.strokeStyle = p.col;
          g.lineWidth = p.w;
          g.beginPath();
          g.moveTo(p.px, p.py);
          g.lineTo(p.x, p.y);
          g.stroke();
          break;
        case 'g':
          g.globalCompositeOperation = p.add ? 'lighter' : 'source-over';
          g.globalAlpha = Math.sin(Math.PI * Math.min(1, k * 1.15)) * (p.add ? 0.9 : 1);
          g.drawImage(this.sprite(p.col), p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
          break;
        case 'r':
          g.globalCompositeOperation = 'lighter';
          g.globalAlpha = 1;
          g.drawImage(this.sprite('rgba(255,230,180,1)'), p.x - 10, p.y - 10, 20, 20);
          break;
        case 'x': {
          g.globalCompositeOperation = 'lighter';
          const a = Math.sin(Math.PI * k);
          g.globalAlpha = a;
          g.fillStyle = '#fff';
          const s = p.size * a;
          g.beginPath();
          g.moveTo(p.x, p.y - s);
          g.lineTo(p.x + s * 0.18, p.y - s * 0.18);
          g.lineTo(p.x + s, p.y);
          g.lineTo(p.x + s * 0.18, p.y + s * 0.18);
          g.lineTo(p.x, p.y + s);
          g.lineTo(p.x - s * 0.18, p.y + s * 0.18);
          g.lineTo(p.x - s, p.y);
          g.lineTo(p.x - s * 0.18, p.y - s * 0.18);
          g.fill();
          break;
        }
        case 'd': {
          g.globalCompositeOperation = 'source-over';
          g.globalAlpha = 1;
          g.save();
          g.translate(p.x, p.y);
          g.rotate(p.r);
          const w = p.s, h = p.s * 2;
          g.fillStyle = '#b9a888';
          roundRect(g, -w / 2 + 2, -h / 2 + 2, w, h, w * 0.2);
          g.fillStyle = '#fbf6ea';
          roundRect(g, -w / 2, -h / 2, w, h, w * 0.2);
          g.fillStyle = '#6a5a48';
          g.fillRect(-w / 2 + 2, -0.5, w - 4, 1);
          g.fillStyle = '#1b1410';
          pips(g, p.a, 0, -h / 4, w);
          pips(g, p.b, 0, h / 4, w);
          g.restore();
          break;
        }
        default:
      }
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.fill();
}
const PIPS = { 0: [], 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
function pips(g, n, cx, cy, w) {
  for (const [x, y] of PIPS[n]) {
    g.beginPath();
    g.arc(cx + x * w * 0.26, cy + y * w * 0.26, w * 0.09, 0, Math.PI * 2);
    g.fill();
  }
}

// ---- table with a domino chain (SVG) --------------------------------------------------

function tilesSVG() {
  // a chain of tiles lying on the table, seen at a low angle
  const chain = [[6, 6, true], [6, 4], [4, 1], [1, 1, true], [1, 5], [5, 3], [3, 3, true], [3, 0]];
  const PP = PIPS;
  let x = 0, s = '';
  const H = 34, W = 68;
  for (const [a, b, dbl] of chain) {
    const w = dbl ? H : W, h = dbl ? W : H;
    const y = dbl ? -17 : 0;
    s += `<g transform="translate(${x} ${y})"><rect x="2" y="4" width="${w}" height="${h}" rx="6" fill="#000" opacity=".35"/>` +
      `<rect width="${w}" height="${h}" rx="6" fill="url(#tf)" stroke="#a8977c" stroke-width="1"/>` +
      (dbl ? `<path d="M5,${h / 2}H${w - 5}" stroke="#7a6a58" stroke-width="1.2"/>` : `<path d="M${w / 2},5V${h - 5}" stroke="#7a6a58" stroke-width="1.2"/>`);
    const half = (n, cx, cy) => PP[n].map(([px, py]) => `<circle cx="${cx + px * 8}" cy="${cy + py * 8}" r="3.4"/>`).join('');
    s += `<g fill="#1b1410">${dbl ? half(a, w / 2, h / 4) + half(b, w / 2, (3 * h) / 4) : half(a, w / 4, h / 2) + half(b, (3 * w) / 4, h / 2)}</g></g>`;
    x += w + 4;
  }
  return `<svg class="tiles" viewBox="-10 -30 ${x + 20} 100" aria-hidden="true"><defs><linearGradient id="tf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffdf6"/><stop offset="1" stop-color="#e4d6bb"/></linearGradient></defs>` +
    `<g transform="translate(0 30) scale(1 .55) translate(0 -30)">${s}</g></svg>`;
}

// ---- the film runner ------------------------------------------------------------------

const SKIP = Symbol('skip');

export function playCinematic(container, spec = {}) {
  injectStyle();
  const lang = spec.lang === 'sv' ? 'sv' : 'en';
  const S = STR[lang];
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const type = CINEMATIC_TYPES.includes(spec.type) ? spec.type : 'levelIntro';
  const level = clamp(Math.round(spec.level || 1), 1, 40);
  const opp = ROSTER.find((c) => c.id === spec.characterId) || opponentForLevel(type === 'megabossIntro' || type === 'finale' ? 40 : level);
  const player = ROSTER.find((c) => c.id === spec.playerId && c.kind === 'player') || ROSTER.find((c) => c.kind === 'player');

  // DOM
  const root = document.createElement('div');
  root.className = 'dc-cine';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', S.title);
  const bg = document.createElement('div');
  bg.className = 'bg';
  const canvas = document.createElement('canvas');
  bg.appendChild(canvas);
  const world = document.createElement('div');
  world.className = 'world';
  const fxCanvas = document.createElement('canvas');
  fxCanvas.className = 'fx';
  const vignette = document.createElement('div');
  vignette.className = 'vignette';
  const flashEl = document.createElement('div');
  flashEl.className = 'flash';
  const shadeEl = document.createElement('div');
  shadeEl.className = 'shade';
  const barT = document.createElement('div');
  barT.className = 'bar t';
  const barB = document.createElement('div');
  barB.className = 'bar b';
  const cap = document.createElement('div');
  cap.className = 'caption';
  cap.setAttribute('aria-live', 'polite');
  const skipBtn = document.createElement('button');
  skipBtn.className = 'skip';
  skipBtn.type = 'button';
  skipBtn.textContent = S.skip;
  root.append(bg, world, fxCanvas, vignette, flashEl, shadeEl, barT, barB, cap, skipBtn);
  container.appendChild(root);

  // state
  const fx = new Particles(fxCanvas, reduced);
  const cam = { x: 0.5, y: 0.5, z: 1, blur: 0, rot: 0 };
  const tweens = [];
  const waits = [];
  const actors = [];
  let scene = null, sceneId = null, night = false, tilesEl = null;
  let time = 0, raf = 0, last = performance.now();
  let shake = 0, skipped = false, finished = false, grade = '';
  let W = 1, H = 1, dpr = 1;

  function setScene(id, isNight = false) {
    if (scene && id === sceneId && isNight === night) return;
    if (scene) scene.destroy();
    sceneId = id;
    night = isNight;
    scene = createScene(id, canvas, { night: isNight, quality: reduced ? 'medium' : 'high', seed: level });
    resize();
  }

  function resize() {
    const r = root.getBoundingClientRect();
    W = Math.max(1, r.width);
    H = Math.max(1, r.height);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    if (scene) scene.resize(W * 1.14, H * 1.14, dpr);
    fx.resize(W, H, dpr);
  }
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
  if (ro) ro.observe(root);
  else window.addEventListener('resize', resize);

  // ---- primitives used by the scripts ----
  function wait(sec) {
    return new Promise((res, rej) => {
      if (skipped) rej(SKIP);
      else waits.push({ at: time + sec, res, rej });
    });
  }
  function tween(obj, to, dur, e = 'inout') {
    for (const k of Object.keys(to)) {
      for (let i = tweens.length - 1; i >= 0; i--) if (tweens[i].obj === obj && tweens[i].k === k) tweens.splice(i, 1);
      tweens.push({ obj, k, from: obj[k], to: to[k], t0: time, dur: Math.max(0.001, dur), e: ease[e] || ease.inout });
    }
  }
  const camTo = (to, dur, e) => tween(cam, to, dur, e);
  const cut = (to) => {
    for (let i = tweens.length - 1; i >= 0; i--) if (tweens[i].obj === cam) tweens.splice(i, 1);
    Object.assign(cam, to);
  };
  const fadeIn = (sec = 0.8) => { shadeEl.style.transition = `opacity ${sec}s ease`; shadeEl.style.opacity = '0'; };
  const fadeOut = (sec = 0.8) => { shadeEl.style.transition = `opacity ${sec}s ease`; shadeEl.style.opacity = '1'; return wait(sec); };
  const flash = (strength = 0.9) => {
    flashEl.animate([{ opacity: strength }, { opacity: 0 }], { duration: 650, easing: 'ease-out' });
  };
  const letterbox = (on) => root.classList.toggle('boxed', on);

  let capTimer = 0;
  function caption(text, sec = 3.2, who = null, colour = null) {
    cap.textContent = '';
    const span = document.createElement('span');
    if (who) {
      const b = document.createElement('b');
      b.textContent = `${who}: `;
      span.appendChild(b);
    }
    span.appendChild(document.createTextNode(text));
    cap.appendChild(span);
    cap.style.setProperty('--who', colour || '#ffd27a');
    cap.classList.add('on');
    clearTimeout(capTimer);
    capTimer = setTimeout(() => cap.classList.remove('on'), sec * 1000);
  }

  function card({ kick = '', main = '', sub = '', stats = null, style = '', accent = '' }, sec = 3) {
    const el = document.createElement('div');
    el.className = `card ${style}`;
    if (accent) el.style.setProperty('--accent', accent);
    const add = (cls, txt) => {
      if (!txt) return;
      const d = document.createElement('div');
      d.className = cls;
      d.textContent = txt;
      el.appendChild(d);
    };
    add('kick', kick);
    add('main', main);
    add('sub', sub);
    if (stats) {
      const row = document.createElement('div');
      row.className = 'stats';
      for (const [label, value] of stats) {
        const sp = document.createElement('span');
        const i = document.createElement('i');
        i.textContent = label;
        sp.append(i, document.createTextNode(value));
        row.appendChild(sp);
      }
      el.appendChild(row);
    }
    root.insertBefore(el, skipBtn);
    if (sec > 0) {
      wait(sec).then(() => {
        el.classList.add('out');
        return wait(0.6);
      }).then(() => el.remove(), () => el.remove());
    }
    return el;
  }

  /** Put an actor in the world. x: 0..1 across the screen. */
  function actor(id, { x = 0.5, mirror = false, scale = 1, mood = 'neutral', table = 'wood', hidden = false } = {}) {
    const h = createCharacter(id, { lang, mirror, table });
    const wrap = document.createElement('div');
    wrap.className = 'actor';
    wrap.style.left = `${x * 100}%`;
    wrap.style.setProperty('--s', scale);
    if (hidden) wrap.style.opacity = '0';
    wrap.appendChild(h.el);
    world.appendChild(wrap);
    if (tilesEl) world.appendChild(tilesEl); // the domino chain stays in front of the actors
    h.setMood(mood);
    h.wrap = wrap;
    actors.push(h);
    return h;
  }

  function table(kind = 'wood') {
    const [far, near] = TABLE_COLOURS[kind] || TABLE_COLOURS.wood;
    const t = document.createElement('div');
    t.className = 'table';
    t.style.background = `linear-gradient(180deg,${far} 0,${near} calc(var(--ch) * ${(500 - TABLE_EDGE_Y) / 500}),#2a1206 100%)`;
    const grain = document.createElement('div');
    grain.className = 'grain';
    t.appendChild(grain);
    world.appendChild(t);
    world.insertAdjacentHTML('beforeend', tilesSVG());
    tilesEl = world.lastElementChild;
    return t;
  }

  /** Say a line: subtitle + lip-sync. */
  async function line(h, kind, sec) {
    const text = typeof kind === 'string' && h.entry.quotes[kind] ? h.quote(kind, lang) : kind;
    const dur = sec || Math.min(4.2, 1.4 + text.length * 0.055);
    caption(text, dur, h.entry.name, h.entry.color);
    h.say(text, dur * 1000);
    await wait(dur);
  }

  const fmt = (n) => Math.round(n || 0).toLocaleString(lang === 'sv' ? 'sv-SE' : 'en-US');
  const statsRow = (st) => (st ? [[S.xp, fmt(st.xp)], [S.stamina, fmt(st.stamina)], [S.strength, fmt(st.strength)], [S.score, fmt(st.score)]] : null);
  const bossStyle = (c) => ({ tiburon: 'cool', reina: 'pink', humo: '', caliente: 'fire' }[c.id] || '');
  const bossFx = (c, x, y, n = 1) => {
    switch (c.id) {
      case 'tiburon': fx.burst(x, y, 60 * n, 'rgba(120,210,255,1)', 420); break;
      case 'reina': fx.glitter(40 * n); fx.burst(x, y, 50 * n, 'rgba(255,120,220,1)', 380); break;
      case 'humo': fx.smoke(x, y + 0.1, 14 * n, { spread: 0.4, size: 220 }); fx.burst(x, y, 30 * n, 'rgba(255,150,60,1)', 300); break;
      default: fx.burst(x, y, 90 * n, 'rgba(255,140,40,1)', 520);
    }
  };
  const flames = (until, strength = 1) => fx.emit((dt) => {
    const n = dt * 60 * strength;
    for (let i = 0; i < n; i++) {
      const hot = Math.random();
      fx.glow(Math.random(), 1.04, hot < 0.3 ? 'rgba(255,230,140,1)' : hot < 0.7 ? 'rgba(255,120,30,1)' : 'rgba(220,40,10,1)', { vy: -(120 + Math.random() * 220), size: 90, grow: -0.4, life: 0.9 + Math.random() * 0.8 });
    }
  }, until);
  const embers = (until) => fx.emit((dt) => {
    if (Math.random() < dt * 14) fx.glow(Math.random(), 1.02, 'rgba(255,170,60,1)', { vy: -(60 + Math.random() * 90), vx: (Math.random() - 0.5) * 60, size: 10, grow: -0.1, life: 3 + Math.random() * 2 });
  }, until);

  const onShake = (e) => { shake = Math.max(shake, (e.detail?.strength ?? 0.5) * 16); };
  window.addEventListener('dc-shake', onShake);
  fx.onBoom = () => { shake = Math.max(shake, 2.5); };

  // ---- the scripts ------------------------------------------------------------
  const sceneFor = (c, fallback) => spec.sceneId || c.scene || fallback;

  const SCRIPTS = {
    async intro() {
      setScene(spec.sceneId || 'havana_garden');
      table('wood');
      cut({ x: 0.5, y: 0.36, z: 1.05, blur: 0 });
      letterbox(true);
      fadeIn(1.6);
      camTo({ y: 0.42, z: 1.1 }, 5, 'sine');
      caption(S.intro1, 2.6);
      await wait(1.2);
      card({ main: S.title, sub: S.tagline }, 3.6);
      fx.glitter(18);
      await wait(3.4);
      caption(S.intro2, 3.4);
      const p = actor(player.id, { x: 0.3 });
      const o = actor(opp.id, { x: 0.7, mirror: true });
      o.wrap.style.opacity = '0';
      camTo({ x: 0.36, y: 0.5, z: 1.25, blur: 2.5 }, 2.2, 'inout');
      await p.play('enter');
      p.lookAt(0.6, 0);
      p.play('wave');
      await line(p, 'greet');
      o.wrap.style.opacity = '1';
      camTo({ x: 0.62, y: 0.5, z: 1.3, blur: 3 }, 1.6, 'inout');
      await o.play('enter');
      o.lookAt(-0.6, 0);
      o.setMood('happy');
      await line(o, 'greet');
      cut({ x: 0.5, y: 0.52, z: 1.08, blur: 1.5 });
      caption(S.intro3, 3);
      o.play('shuffle');
      await p.play('shuffle');
      camTo({ z: 1.16 }, 2, 'sine');
      card({ main: S.letsPlay }, 2.2);
      fx.confetti(70);
      p.setMood('happy');
      await wait(2.2);
    },

    async levelIntro() {
      setScene(sceneFor(opp, 'havana_garden'));
      table();
      const o = actor(opp.id, { x: 0.5, scale: 1.05 });
      o.wrap.style.opacity = '0';
      cut({ x: 0.5, y: 0.45, z: 1.0, blur: 0 });
      letterbox(true);
      fadeIn(0.8);
      camTo({ z: 1.12, blur: 2 }, 6, 'sine');
      await wait(0.4);
      o.wrap.style.opacity = '1';
      await o.play('enter');
      card({ kick: `${S.level} ${level}`, main: opp.name, sub: opp.title[lang], style: 'low' }, 3.4);
      o.lookAt(0, 0.1);
      await wait(0.8);
      o.play('wave');
      o.setMood('happy');
      await line(o, 'greet');
      await wait(0.6);
    },

    async bossIntro() {
      setScene(sceneFor(opp, 'club'), true);
      table();
      const o = actor(opp.id, { x: 0.5, scale: 1.12 });
      o.wrap.style.opacity = '0';
      cut({ x: 0.5, y: 0.5, z: 1.25, blur: 4 });
      letterbox(true);
      fadeIn(1.2);
      caption(S.bossAwaits, 2.2);
      embers(30);
      camTo({ z: 1.05, blur: 1.5 }, 2.4, 'inout');
      await wait(1.6);
      // lights flicker
      for (const k of [0.7, 0.25, 0.85, 0.4]) { shadeEl.style.transition = 'none'; shadeEl.style.opacity = String(k); await wait(0.08); shadeEl.style.opacity = '0'; await wait(0.07); }
      o.wrap.style.opacity = '1';
      const enter = o.play('enter');
      await wait(1.2);
      flash(0.7);
      bossFx(opp, 0.5, 0.45);
      card({ kick: `${S.level} ${level} · ${S.boss}`, main: opp.name, sub: opp.title[lang].replace(/^[^·]*·\s*/, ''), style: `${bossStyle(opp)} low`, accent: opp.color }, 3.6);
      await enter;
      camTo({ y: 0.33, z: 1.55, blur: 4 }, 1.4, 'inout');
      await line(o, 'greet');
      o.play('taunt');
      await line(o, 'taunt');
      camTo({ y: 0.5, z: 1.1, blur: 2 }, 1, 'inout');
      await wait(0.8);
    },

    async megabossIntro() {
      setScene(spec.sceneId || 'big_city_night');
      table('marble');
      const o = actor(opp.id, { x: 0.5, scale: 1.16, table: 'marble' });
      o.wrap.style.opacity = '0';
      cut({ x: 0.5, y: 0.3, z: 1.2, blur: 0 });
      letterbox(true);
      fadeIn(1.5);
      embers(60);
      caption(S.cityHolds, 2.6);
      camTo({ y: 0.5, z: 1.0, blur: 2 }, 3.2, 'inout');
      await wait(2.4);
      flash(0.6);
      shake = 8;
      await wait(0.5);
      caption(S.onlyOne, 2.8);
      flames(14, 0.6);
      await wait(1.2);
      o.wrap.style.opacity = '1';
      const enter = o.play('enter');
      await wait(1.2);
      flash(1);
      bossFx(opp, 0.5, 0.5, 2);
      flames(12, 1.6);
      card({ kick: `${S.level} 40 · ${S.megaboss}`, main: opp.name, sub: opp.title[lang].replace(/^[^·]*·\s*/, ''), style: 'fire low', accent: '#ff7a2a' }, 4);
      await enter;
      camTo({ y: 0.31, z: 1.6, blur: 3 }, 1.6, 'inout');
      o.setMood('smug');
      await line(o, 'greet');
      o.play('slam');
      await wait(0.8);
      bossFx(opp, 0.5, 0.75);
      await line(o, 'taunt');
      camTo({ y: 0.5, z: 1.05, blur: 2 }, 1.2, 'inout');
      await wait(1.2);
    },

    async bossDefeat() {
      setScene(sceneFor(opp, 'club'), true);
      table();
      const p = actor(player.id, { x: 0.3 });
      const o = actor(opp.id, { x: 0.7, mirror: true, scale: 1.05 });
      cut({ x: 0.66, y: 0.45, z: 1.5, blur: 4 });
      letterbox(true);
      fadeIn(0.6);
      o.setMood('surprised');
      await wait(0.5);
      o.play('lose');
      bossFx(opp, 0.7, 0.4);
      await line(o, 'lose');
      cut({ x: 0.5, y: 0.5, z: 1.05, blur: 1.5 });
      flash(0.5);
      p.play('celebrate');
      fx.confetti(140);
      card({ kick: opp.name, main: S.bossDefeated, stats: statsRow(spec.stats), style: bossStyle(opp), accent: opp.color }, 4.2);
      await wait(1.2);
      fx.firework(0.25, 0.25);
      fx.firework(0.75, 0.2);
      await line(p, 'win');
      o.setMood('sad');
      await wait(1.6);
    },

    async levelWin() {
      setScene(sceneFor(opp, 'havana_garden'));
      table();
      const p = actor(player.id, { x: 0.3 });
      const o = actor(opp.id, { x: 0.7, mirror: true });
      cut({ x: 0.5, y: 0.5, z: 1.08, blur: 1.5 });
      letterbox(true);
      fadeIn(0.5);
      p.play('win');
      o.play('lose');
      fx.confetti(110);
      card({ kick: `${S.level} ${level}`, main: S.victory, stats: statsRow(spec.stats) }, 4.4);
      await wait(1.6);
      camTo({ x: 0.36, y: 0.45, z: 1.3, blur: 3 }, 1.6, 'inout');
      await line(p, 'win');
      camTo({ x: 0.64, z: 1.3 }, 1.2, 'inout');
      await line(o, 'lose');
      await wait(0.4);
    },

    async levelLose() {
      setScene(sceneFor(opp, 'havana_garden'));
      table();
      const p = actor(player.id, { x: 0.3, mood: 'sad' });
      const o = actor(opp.id, { x: 0.7, mirror: true });
      cut({ x: 0.64, y: 0.45, z: 1.35, blur: 3 });
      letterbox(true);
      fadeIn(0.5);
      o.play('win');
      await line(o, 'win');
      cut({ x: 0.5, y: 0.5, z: 1.05, blur: 1 });
      p.play('lose');
      o.play('taunt');
      card({ kick: `${S.level} ${level}`, main: S.defeat, style: 'grey' }, 3.2);
      grade = 'saturate(.35) brightness(.8)';
      await wait(1.6);
      await line(p, 'lose');
      await wait(0.4);
    },

    async gameOver() {
      setScene(sceneFor(opp, 'small_city'), true);
      table();
      const p = actor(player.id, { x: 0.5, mood: 'sad', scale: 1.05 });
      cut({ x: 0.5, y: 0.45, z: 1.3, blur: 3 });
      letterbox(true);
      fadeIn(1);
      camTo({ z: 1.0, y: 0.5, blur: 1 }, 6, 'sine');
      grade = 'saturate(.45)';
      fx.emit((dt) => { if (Math.random() < dt * 7) fx.tiles(1); }, 7);
      p.play('lose');
      await wait(1.2);
      card({ main: S.gameOver, stats: spec.stats ? [[S.finalScore, fmt(spec.stats.score)]] : null, style: 'grey' }, 4.6);
      await wait(2.2);
      caption(S.tryAgain, 3.4);
      await wait(3.4);
    },

    async finale() {
      setScene('big_city_night');
      table('marble');
      const p = actor(player.id, { x: 0.36, scale: 1.05, table: 'marble' });
      const o = actor(opp.id, { x: 0.72, mirror: true, table: 'marble' });
      cut({ x: 0.5, y: 0.3, z: 1.15, blur: 0 });
      letterbox(true);
      fadeIn(1.2);
      fx.emit((dt) => { if (Math.random() < dt * 1.6) fx.firework(0.1 + Math.random() * 0.8, 0.12 + Math.random() * 0.25); }, 60);
      camTo({ y: 0.5, z: 1.05, blur: 1.5 }, 3, 'inout');
      o.play('lose');
      await line(o, 'lose');
      p.play('celebrate');
      fx.confetti(160);
      card({ kick: S.title, main: S.champion, sub: S.newKing, stats: statsRow(spec.stats) }, 5);
      await wait(2.4);
      caption(S.celebrate, 3);
      camTo({ x: 0.38, y: 0.42, z: 1.45, blur: 4 }, 2, 'inout');
      await line(p, 'win');
      p.play('wave');
      await wait(1.4);
      camTo({ x: 0.5, y: 0.25, z: 1.1, blur: 0 }, 2.2, 'inout');
      await wait(1.6);
      for (const a of actors) a.wrap.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 900, fill: 'forwards' });
      await rollCredits(9);
    },

    async credits() {
      setScene(spec.sceneId || 'havana_garden', true);
      cut({ x: 0.5, y: 0.5, z: 1.05, blur: 3 });
      letterbox(true);
      fadeIn(1);
      camTo({ z: 1.15 }, 16, 'linear');
      fx.emit((dt) => { if (Math.random() < dt * 0.7) fx.firework(0.1 + Math.random() * 0.8, 0.15 + Math.random() * 0.2); }, 60);
      await rollCredits(16);
    },
  };

  async function rollCredits(sec) {
    const roll = document.createElement('div');
    roll.className = 'roll';
    const h1 = document.createElement('h1');
    h1.textContent = S.title;
    roll.appendChild(h1);
    for (const [head, body] of S.credits.slice(1)) {
      const h3 = document.createElement('h3');
      h3.textContent = head;
      roll.appendChild(h3);
      if (body) {
        const p = document.createElement('p');
        p.textContent = body;
        roll.appendChild(p);
      }
    }
    const cast = document.createElement('div');
    cast.className = 'cast';
    for (const c of ROSTER.filter((r) => r.kind !== 'player')) {
      const fig = document.createElement('figure');
      fig.innerHTML = portraitSVG(c.id, 120); // generated markup, no user input
      const fc = document.createElement('figcaption');
      fc.textContent = c.name;
      const sm = document.createElement('small');
      sm.textContent = c.title[lang];
      fc.appendChild(sm);
      fig.appendChild(fc);
      cast.appendChild(fig);
    }
    roll.appendChild(cast);
    for (const t of [S.thanks, S.licence]) {
      const h3 = document.createElement('h3');
      h3.textContent = t;
      roll.appendChild(h3);
    }
    root.insertBefore(roll, skipBtn);
    // measure, then scroll from below the screen to above it
    const total = roll.offsetHeight + H;
    roll.animate([{ transform: 'translateY(0)' }, { transform: `translateY(${-total}px)` }], { duration: sec * 1000, easing: 'linear', fill: 'forwards' });
    await wait(sec);
  }

  // ---- loop -----------------------------------------------------------------------------
  function frame(now) {
    raf = 0;
    if (finished) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    time += dt;
    for (let i = tweens.length - 1; i >= 0; i--) {
      const tw = tweens[i];
      const k = clamp((time - tw.t0) / tw.dur, 0, 1);
      tw.obj[tw.k] = lerp(tw.from, tw.to, tw.e(k));
      if (k >= 1) tweens.splice(i, 1);
    }
    for (let i = waits.length - 1; i >= 0; i--) if (time >= waits[i].at) waits.splice(i, 1)[0].res();
    shake *= Math.exp(-dt * 6);
    const sx = (Math.random() - 0.5) * shake, sy = (Math.random() - 0.5) * shake;
    // camera: world follows fully, the background moves less (parallax) and is blurred (depth of field)
    const z = cam.z;
    world.style.transform = `translate(${(0.5 - cam.x * z) * 100}%,${(0.5 - cam.y * z) * 100}%) translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px) scale(${z.toFixed(4)})`;
    const kz = 1 + (z - 1) * 0.45;
    bg.style.transform = `translate(${((0.5 - cam.x) * 0.45 * 100 / 1.14).toFixed(2)}%,${((0.5 - cam.y) * 0.45 * 100 / 1.14).toFixed(2)}%) translate(${(sx * 0.5).toFixed(1)}px,${(sy * 0.5).toFixed(1)}px) scale(${kz.toFixed(4)})`;
    const blurPx = Math.round(cam.blur * (H / 720) * 10) / 10;
    const filter = `${blurPx > 0.05 ? `blur(${blurPx}px)` : ''} ${grade}`.trim();
    if (filter !== bg._filter) {
      bg._filter = filter;
      bg.style.filter = filter;
    }
    if (scene) {
      scene.update(dt);
      scene.render();
    }
    fx.update(dt, time);
    fx.render();
    if (!document.hidden) raf = requestAnimationFrame(frame);
  }
  const onVis = () => {
    if (!document.hidden && !raf && !finished) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  };
  document.addEventListener('visibilitychange', onVis);

  // ---- skipping & cleanup --------------------------------------------------------------
  const born = performance.now();
  function skip() {
    if (skipped || finished) return;
    skipped = true;
    for (const w of waits.splice(0)) w.rej(SKIP);
  }
  const onKey = (e) => {
    if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
      e.preventDefault();
      e.stopPropagation();
      skip();
    }
  };
  const onPointer = (e) => {
    // ignore the tap that launched the film
    if (performance.now() - born < 350) return;
    e.preventDefault();
    skip();
  };
  window.addEventListener('keydown', onKey, true);
  root.addEventListener('pointerdown', onPointer);
  skipBtn.addEventListener('click', (e) => { e.stopPropagation(); skip(); });

  function cleanup() {
    finished = true;
    cancelAnimationFrame(raf);
    clearTimeout(capTimer);
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('dc-shake', onShake);
    document.removeEventListener('visibilitychange', onVis);
    if (ro) ro.disconnect();
    else window.removeEventListener('resize', resize);
    for (const a of actors) a.destroy();
    if (scene) scene.destroy();
    root.remove();
  }

  resize();
  raf = requestAnimationFrame(frame);
  skipBtn.focus({ preventScroll: true });

  const promise = (async () => {
    try {
      await SCRIPTS[type]();
      await fadeOut(0.7);
    } catch (e) {
      if (e !== SKIP) console.error('cinematic failed', e);
    }
    if (skipped) {
      root.classList.add('gone');
      await new Promise((r) => setTimeout(r, 300));
    }
    cleanup();
    return { skipped };
  })();

  return { promise, skip };
}
