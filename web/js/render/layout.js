// Board layout shared by the 2D and 3D renderers.
//
// World units: a tile is 2 long and 1 wide. Every placed tile becomes
//   {id, a, b, inner, outer, x, y, dx, dy, double}
// where (dx, dy) is the travel direction of its arm (inner half at -d, outer
// half at +d). A non-double lies along d, a double across it.
//
// Line games snake: an arm runs horizontally until it reaches its region's
// edge, turns with a corner tile, steps one tile and runs back. Arms are
// arranged with rotational symmetry (left turns up, right turns down) and the
// spinner's up/down arms use the two remaining quadrants, so arms never cross.

const GAP = 0.06;

/**
 * @param {object} board  rules.js board
 * @param {number} aspect width / height of the viewport available to the board
 * @returns {{tiles:Array, ends:Array, bounds:{minX,maxX,minY,maxY}}}
 */
export function layoutBoard(board, aspect = 1.6) {
  return board.kind === 'trains' ? layoutTrains(board, aspect) : layoutLine(board, aspect);
}

function place(out, pl, x, y, dx, dy, extra) {
  out.push({ id: pl.tile.id, a: pl.tile.a, b: pl.tile.b, inner: pl.inner, outer: pl.outer, x, y, dx, dy, double: pl.double, ...extra });
}

function layoutArm(out, list, start, cfg, arm) {
  let ax = start.x, ay = start.y;
  let dx = cfg.d[0], dy = cfg.d[1];
  let mode = dx !== 0 ? 'h' : 'iv';
  let lastH = [dx, dy];
  const straight = (pl) => {
    const len = pl.double ? 1 : 2;
    place(out, pl, ax + dx * (len / 2 + GAP), ay + dy * (len / 2 + GAP), dx, dy, { arm });
    ax += dx * (len + GAP); ay += dy * (len + GAP);
  };
  const corner = (pl, nx, ny) => {
    const cx = ax + dx * (0.5 + GAP) + nx * 0.5;
    const cy = ay + dy * (0.5 + GAP) + ny * 0.5;
    place(out, pl, cx, cy, nx, ny, { arm });
    ax = cx + nx * (1 + GAP); ay = cy + ny * (1 + GAP);
    dx = nx; dy = ny;
  };
  for (const pl of list) {
    const len = pl.double ? 1 : 2;
    if (mode === 'h') {
      const fx = ax + dx * (len + GAP);
      if (!pl.double && (fx < cfg.xmin || fx > cfg.xmax)) {
        lastH = [dx, dy];
        corner(pl, cfg.v[0], cfg.v[1]);
        mode = 'v';
      } else straight(pl);
    } else if (mode === 'v') {
      if (pl.double) { straight(pl); continue; }
      corner(pl, -lastH[0], -lastH[1]);
      mode = 'h';
    } else { // initial vertical run of a spinner arm
      const fy = ay + dy * (len + GAP);
      if (!pl.double && (fy < cfg.ymin || fy > cfg.ymax)) {
        corner(pl, cfg.h[0], cfg.h[1]);
        mode = 'h';
      } else straight(pl);
    }
  }
  return { x: ax, y: ay, dx, dy };
}

function layoutLine(board, aspect) {
  const tiles = [];
  const ends = [];
  const r = board.root;
  if (!r) return { tiles, ends, bounds: { minX: -3, maxX: 3, minY: -2, maxY: 2 } };
  // half-width of the play area grows with the screen's aspect ratio
  const B = Math.max(4.6, Math.min(13, 3 + 4.2 * aspect));
  const BY = Math.max(4, Math.min(9, B / aspect));
  place(tiles, { tile: r.tile, inner: r.left, outer: r.right, double: r.double }, 0, 0, 1, 0, { arm: 'root' });
  const half = r.double ? 0.5 : 1;
  const sp = board.spinner;
  const inner = sp ? 1.6 : -B;
  const arms = {
    left: { start: { x: -half, y: 0 }, cfg: { d: [-1, 0], v: [0, -1], xmin: -B, xmax: sp ? -inner : B } },
    right: { start: { x: half, y: 0 }, cfg: { d: [1, 0], v: [0, 1], xmin: sp ? inner : -B, xmax: B } },
    up: { start: { x: 0, y: -1 }, cfg: { d: [0, -1], h: [1, 0], v: [0, -1], ymin: -BY * 0.45, ymax: 99, xmin: inner, xmax: B } },
    down: { start: { x: 0, y: 1 }, cfg: { d: [0, 1], h: [-1, 0], v: [0, 1], ymin: -99, ymax: BY * 0.45, xmin: -B, xmax: -inner } },
  };
  for (const name of ['left', 'right', 'up', 'down']) {
    if ((name === 'up' || name === 'down') && !sp) continue;
    const a = arms[name];
    const tail = layoutArm(tiles, board.arms[name], a.start, a.cfg, name);
    ends.push({ end: name, ...tail });
  }
  return { tiles, ends, bounds: boundsOf(tiles) };
}

function layoutTrains(board, aspect) {
  const tiles = [];
  const ends = [];
  const n = board.trains.length;
  const rowH = 2.6;
  const y0 = -((n - 1) * rowH) / 2;
  // the engine double sits in the hub on the left
  tiles.push({ id: board.engine + '-' + board.engine, a: board.engine, b: board.engine, inner: board.engine, outer: board.engine, x: -1.2, y: 0, dx: 0, dy: 1, double: true, arm: 'hub', hub: true });
  board.trains.forEach((t, i) => {
    let x = 0.6;
    const y = y0 + i * rowH;
    for (const pl of t.tiles) {
      const len = pl.double ? 1 : 2;
      place(tiles, pl, x + len / 2 + GAP, y, 1, 0, { arm: i });
      x += len + GAP;
    }
    ends.push({ end: i, x, y, dx: 1, dy: 0, owner: t.owner, open: t.open });
  });
  const bounds = boundsOf(tiles);
  bounds.minX = Math.min(bounds.minX, -2.6);
  bounds.maxX = Math.max(bounds.maxX, 10 * Math.min(1.6, aspect));
  bounds.minY = Math.min(bounds.minY, y0 - 1.2);
  bounds.maxY = Math.max(bounds.maxY, y0 + (n - 1) * rowH + 1.2);
  return { tiles, ends, bounds };
}

function boundsOf(tiles) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const t of tiles) {
    const along = t.double ? 0.5 : 1;
    const across = t.double ? 1 : 0.5;
    const ex = Math.abs(t.dx) * along + Math.abs(t.dy) * across;
    const ey = Math.abs(t.dy) * along + Math.abs(t.dx) * across;
    minX = Math.min(minX, t.x - ex); maxX = Math.max(maxX, t.x + ex);
    minY = Math.min(minY, t.y - ey); maxY = Math.max(maxY, t.y + ey);
  }
  return { minX: minX - 1, maxX: maxX + 1, minY: minY - 1, maxY: maxY + 1 };
}

/** Where a tile would go if played on `end` (for ghost previews and fly targets). */
export function previewPlacement(board, end, tileObj, aspect) {
  // lay the board out with the tile hypothetically appended
  const b = board.kind === 'trains'
    ? { ...board, trains: board.trains.map((t, i) => (i === end ? { ...t, tiles: [...t.tiles, mk(tileObj, trainEnd(board, i))] } : t)) }
    : board.root
      ? { ...board, arms: { ...board.arms, [end]: [...board.arms[end], mk(tileObj, endValue(board, end))] } }
      : { ...board, root: { tile: tileObj, left: tileObj.a, right: tileObj.b, double: tileObj.a === tileObj.b } };
  const lay = layoutBoard(b, aspect);
  return lay.tiles.find((t) => t.id === tileObj.id);
}

function mk(t, v) {
  return { tile: t, inner: v, outer: t.a === v ? t.b : t.a, double: t.a === t.b };
}
function trainEnd(board, i) {
  const tr = board.trains[i];
  return tr.tiles.length ? tr.tiles[tr.tiles.length - 1].outer : board.engine;
}
function endValue(board, end) {
  const a = board.arms[end];
  if (a.length) return a[a.length - 1].outer;
  return end === 'right' ? board.root.right : board.root.left;
}
