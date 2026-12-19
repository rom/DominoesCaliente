// Server API: client defaults and the top-10 lists. Everything degrades to
// local storage when the server cannot be reached (e.g. opened from disk).

const LOCAL = 'dc.localScores.v1';

export async function getConfig() {
  try {
    const r = await fetch('api/config', { cache: 'no-store' });
    if (r.ok) return await r.json();
  } catch { /* offline */ }
  return {};
}

function localList() {
  try { return JSON.parse(localStorage.getItem(LOCAL) || '[]'); } catch { return []; }
}

export async function getScores(difficulty = 'all') {
  try {
    const r = await fetch('api/scores?difficulty=' + encodeURIComponent(difficulty), { cache: 'no-store' });
    if (r.ok) return { entries: (await r.json()).entries || [], offline: false };
  } catch { /* offline */ }
  const all = localList().filter((e) => difficulty === 'all' || e.difficulty === difficulty);
  return { entries: all.sort((a, b) => b.score - a.score).slice(0, 10), offline: true };
}

/** Submit a finished run. Returns {accepted, rank, offline}. */
export async function submitScore(entry) {
  try {
    const r = await fetch('api/scores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry),
    });
    if (r.ok) { const j = await r.json(); return { accepted: !!j.accepted, rank: j.rank || 0, offline: false }; }
  } catch { /* offline */ }
  const list = localList();
  list.push({ ...entry, date: new Date().toISOString() });
  list.sort((a, b) => b.score - a.score);
  try { localStorage.setItem(LOCAL, JSON.stringify(list.slice(0, 50))); } catch { /* full */ }
  const rank = list.slice(0, 10).findIndex((e) => e.score === entry.score && e.name === entry.name) + 1;
  return { accepted: true, rank, offline: true };
}
