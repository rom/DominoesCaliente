// Development lab for characters and cinematics (not shipped in menus).
// URL params:
//   ?grid=1                       all portraits
//   ?ids=a,b&mood=happy&anim=wave  live half-body actors
//   ?cine=intro&char=caliente      a cinematic in a 1280x720 box
import { ROSTER, createCharacter, portraitSVG, ANIMATIONS, MOOD_NAMES } from '../js/art/characters.js';

const q = new URLSearchParams(location.search);
const bar = document.getElementById('bar');
const stage = document.getElementById('stage');
window.__handles = [];

if (q.get('grid')) {
  stage.className = 'grid';
  for (const c of ROSTER) {
    const fig = document.createElement('figure');
    fig.innerHTML = portraitSVG(c.id, 150) + `<figcaption>${c.level ?? 'P'} · ${c.name}</figcaption>`;
    stage.appendChild(fig);
  }
} else if (q.get('cine')) {
  const box = document.createElement('div');
  box.id = 'cine';
  stage.appendChild(box);
  import('../js/art/cinematics.js').then(({ playCinematic }) => {
    const run = () => {
      box.innerHTML = '';
      window.__cine = playCinematic(box, {
        type: q.get('cine'), characterId: q.get('char') || 'tiburon', playerId: q.get('player') || 'sol',
        sceneId: q.get('scene') || undefined, level: +(q.get('level') || 10), lang: q.get('lang') || 'en',
        stats: { xp: 1200, stamina: 14, strength: 9, score: 23450 },
      });
      window.__cine.promise.then(() => { document.title = 'done'; });
    };
    run();
    const b = document.createElement('button');
    b.textContent = 'replay';
    b.onclick = run;
    bar.appendChild(b);
  });
} else {
  const ids = (q.get('ids') || 'sol,rico,carmen').split(',');
  for (const id of ids) {
    const cell = document.createElement('div');
    cell.className = 'cell';
    const h = createCharacter(id, { lang: q.get('lang') || 'en', mirror: q.get('mirror') === '1', framing: q.get('framing') || 'half', table: q.get('table') || false });
    cell.appendChild(h.el);
    const lbl = document.createElement('div');
    lbl.className = 'lbl';
    lbl.textContent = h.entry.name;
    cell.appendChild(lbl);
    stage.appendChild(cell);
    if (q.get('mood')) h.setMood(q.get('mood'));
    const moods = q.get('moods');
    if (moods) h.setMood(moods.split(',')[window.__handles.length % moods.split(',').length]);
    if (q.get('small')) cell.style.cssText = 'width:300px;height:375px';
    window.__handles.push(h);
  }
  const all = (fn) => window.__handles.forEach(fn);
  for (const a of ANIMATIONS) {
    const b = document.createElement('button');
    b.textContent = a;
    b.onclick = () => all((h) => h.play(a));
    bar.appendChild(b);
  }
  const sel = document.createElement('select');
  for (const m of MOOD_NAMES) sel.add(new Option(m, m));
  sel.onchange = () => all((h) => h.setMood(sel.value));
  bar.appendChild(sel);
  const say = document.createElement('button');
  say.textContent = 'say';
  say.onclick = () => all((h) => h.say(h.quote('greet')));
  bar.appendChild(say);
  if (q.get('anim')) setTimeout(() => all((h) => h.play(q.get('anim'))), 300);
  if (q.get('say')) all((h) => h.say(h.quote(q.get('say'))));
}
window.addEventListener('dc-shake', (e) => { document.body.dataset.shake = e.detail.strength; });
