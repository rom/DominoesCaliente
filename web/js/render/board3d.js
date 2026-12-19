// The 3D board (three.js): real bevelled tiles with glossy faces on a table
// lit by a warm lamp, soft shadows, flying tiles, standing hands for the
// opponents, a boneyard pile, and a camera that frames the line and can be
// nudged by dragging. Same API as board2d.js.

import * as THREE from '../../vendor/three.module.min.js';
import { layoutBoard, previewPlacement } from './layout.js';
import { tileImage, SKINS } from './tileskins.js';
import { surfaceCanvas, SURFACES } from './surfaces.js';

const DEPTH = 0.34;

function tileGeometry() {
  const s = new THREE.Shape();
  const w = 0.5, h = 1, r = 0.12;
  s.moveTo(-w + r, -h);
  s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r);
  s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h);
  s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r);
  s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h);
  const g = new THREE.ExtrudeGeometry(s, { depth: DEPTH - 0.08, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.035, bevelSegments: 3, curveSegments: 6 });
  g.translate(0, 0, 0.04);
  g.rotateX(-Math.PI / 2);
  return g;
}

export function createBoard3D(canvas, opts = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 400);
  let skin = opts.skin || 'ivory';
  let surface = opts.surface || 'felt_green';
  let board = null;
  let lay = { tiles: [], ends: [], bounds: { minX: -4, maxX: 4, minY: -3, maxY: 3 } };
  let w = 1, h = 1;
  let time = 0;
  let shakeT = 0, shakeS = 0;
  const geo = tileGeometry();
  const meshes = new Map(); // id -> mesh
  const flights = new Map(); // id -> {t, dur, from:Vector3, to, rotFrom, rotTo}
  let ghosts = [];
  const handGroup = new THREE.Group();
  const boneGroup = new THREE.Group();
  scene.add(handGroup, boneGroup);

  // ---------------------------------------------------------------- lights
  scene.add(new THREE.HemisphereLight(0xffe8c8, 0x2a1408, 0.9));
  const key = new THREE.DirectionalLight(0xfff0d8, 2.0);
  key.position.set(-6, 18, 9);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -22; key.shadow.camera.right = 22;
  key.shadow.camera.top = 16; key.shadow.camera.bottom = -16;
  key.shadow.bias = -0.0004;
  key.shadow.radius = 4;
  scene.add(key);
  const lamp = new THREE.PointLight(0xffc27a, 60, 40, 1.6);
  lamp.position.set(0, 9, 0);
  scene.add(lamp);
  const rim = new THREE.DirectionalLight(new THREE.Color(opts.accent || '#ff6a3d'), 0.7);
  rim.position.set(10, 4, -12);
  scene.add(rim);

  // ---------------------------------------------------------------- table
  const table = new THREE.Group();
  scene.add(table);
  let topMat, rimMat;
  function buildTable() {
    table.clear();
    const tex = new THREE.CanvasTexture(surfaceCanvas(surface, 512));
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 3);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    topMat = new THREE.MeshStandardMaterial({ map: tex, roughness: surface.startsWith('felt') ? 0.95 : 0.45, metalness: 0 });
    const top = new THREE.Mesh(new THREE.BoxGeometry(60, 1, 42), topMat);
    top.position.y = -0.5;
    top.receiveShadow = true;
    table.add(top);
    // a padded rim around the playing area
    const sf = SURFACES[surface] || SURFACES.felt_green;
    rimMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(sf.rim), roughness: 0.5, metalness: 0.1 });
    const shape = new THREE.Shape();
    shape.moveTo(-31, -22); shape.lineTo(31, -22); shape.lineTo(31, 22); shape.lineTo(-31, 22); shape.lineTo(-31, -22);
    const inner = new THREE.Path();
    const iw = 29.5, ih = 20.5, r = 2;
    inner.moveTo(-iw + r, -ih); inner.lineTo(iw - r, -ih); inner.quadraticCurveTo(iw, -ih, iw, -ih + r);
    inner.lineTo(iw, ih - r); inner.quadraticCurveTo(iw, ih, iw - r, ih); inner.lineTo(-iw + r, ih);
    inner.quadraticCurveTo(-iw, ih, -iw, ih - r); inner.lineTo(-iw, -ih + r); inner.quadraticCurveTo(-iw, -ih, -iw + r, -ih);
    shape.holes.push(inner);
    const rg = new THREE.ExtrudeGeometry(shape, { depth: 0.6, bevelEnabled: true, bevelThickness: 0.25, bevelSize: 0.3, bevelSegments: 4 });
    rg.rotateX(-Math.PI / 2);
    const rimMesh = new THREE.Mesh(rg, rimMat);
    rimMesh.receiveShadow = true;
    rimMesh.castShadow = true;
    table.add(rimMesh);
  }
  buildTable();

  // ---------------------------------------------------------------- materials
  const faceTex = new Map();
  const sideMats = new Map();
  function faceTexture(a, b, faceDown) {
    const k = skin + ':' + a + ':' + b + ':' + (faceDown ? 1 : 0);
    let t = faceTex.get(k);
    if (!t) {
      const img = tileImage(a, b, skin, 192, { faceDown, dom: true });
      t = new THREE.CanvasTexture(img);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = renderer.capabilities.getMaxAnisotropy();
      t.repeat.set(1, 0.5);
      t.offset.set(0.5, 0.5);
      faceTex.set(k, t);
    }
    return t;
  }
  function sideMaterial(faceDown) {
    const k = skin + (faceDown ? ':b' : ':f');
    let m = sideMats.get(k);
    if (!m) {
      const s = SKINS[skin] || SKINS.ivory;
      m = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(faceDown ? s.back[1] : s.body[1]), roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.25 });
      sideMats.set(k, m);
    }
    return m;
  }
  function tileMaterials(a, b, faceDown, ghost) {
    const face = new THREE.MeshPhysicalMaterial({
      map: faceTexture(a, b, faceDown), roughness: skin === 'neon' ? 0.25 : 0.32, clearcoat: 0.8, clearcoatRoughness: 0.18,
    });
    if (skin === 'neon') { face.emissive = new THREE.Color(0xffffff); face.emissiveMap = face.map; face.emissiveIntensity = 0.35; }
    const side = sideMaterial(faceDown);
    if (ghost) {
      for (const m of [face]) { m.transparent = true; m.opacity = 0.55; m.emissive = new THREE.Color(opts.accent || '#ffb347'); m.emissiveIntensity = 0.6; m.depthWrite = false; }
      const gs = side.clone(); gs.transparent = true; gs.opacity = 0.4; gs.depthWrite = false;
      return [face, gs];
    }
    return [face, side];
  }

  function makeTile(a, b, faceDown, ghost) {
    const m = new THREE.Mesh(geo, tileMaterials(a, b, faceDown, ghost));
    m.castShadow = !ghost;
    m.receiveShadow = !ghost;
    return m;
  }

  // layout tile -> world rotation about Y (see the 2D renderer for the convention)
  function placeRot(t) {
    let rot = t.double ? Math.atan2(t.dy, t.dx) : Math.atan2(t.dy, t.dx) - Math.PI / 2;
    // the texture is always painted a-top/b-bottom: flip when the inner half is b
    if (!t.double && t.inner !== t.a) rot += Math.PI;
    return -rot;
  }

  // ---------------------------------------------------------------- board
  function aspect() {
    return (w / h) * 1.15;
  }

  function setBoard(b, o = {}) {
    board = b;
    const prev = new Set(meshes.keys());
    lay = layoutBoard(b, aspect());
    for (const t of lay.tiles) {
      let m = meshes.get(t.id);
      const target = new THREE.Vector3(t.x, 0, t.y);
      const rot = placeRot(t);
      if (!m) {
        m = makeTile(t.a, t.b, false, false);
        meshes.set(t.id, m);
        scene.add(m);
        if (o.animate !== false && !t.hub) {
          const from = o.from ? screenToTable(o.from.x, o.from.y, 6) : new THREE.Vector3(0, 8, 16);
          flights.set(t.id, { t: 0, dur: o.duration || 0.6, from, to: target, rotFrom: rot + Math.PI * 1.5, rotTo: rot });
          m.position.copy(from);
        } else {
          m.position.copy(target);
        }
      } else if (!flights.has(t.id)) {
        m.position.copy(target);
      }
      m.rotation.set(0, rot, 0);
      prev.delete(t.id);
    }
    for (const id of prev) { scene.remove(meshes.get(id)); meshes.delete(id); flights.delete(id); }
    fit(meshes.size <= 1);
  }

  // ---------------------------------------------------------------- camera
  const cam = { x: 0, z: 0, dist: 20, yaw: 0, pitch: 0.82 };
  const goal = { ...cam };
  const user = { yaw: 0, pitch: 0 };

  function fit(immediate) {
    const b = lay.bounds;
    const bw = b.maxX - b.minX + 6, bh = b.maxY - b.minY + 9;
    const fov = (camera.fov * Math.PI) / 180;
    const fitH = bh / 2 / Math.tan(fov / 2);
    const fitW = bw / 2 / Math.tan(fov / 2) / camera.aspect;
    goal.dist = Math.max(11, Math.max(fitH, fitW) * 1.05);
    goal.x = (b.minX + b.maxX) / 2;
    goal.z = (b.minY + b.maxY) / 2 - 1.5;
    // the table is just big enough for the line, the opponents' hands and the
    // boneyard, so the venue and the opponents stay visible behind it
    const xmin = Math.min(b.minX - 3, -12), xmax = Math.max(b.maxX + 8, 12);
    const zmin = Math.min(b.minY - 5.5, -7), zmax = Math.max(b.maxY + 3, 6);
    tableGoal.sx = (xmax - xmin) / 62; tableGoal.sz = (zmax - zmin) / 44;
    tableGoal.x = (xmin + xmax) / 2; tableGoal.z = (zmin + zmax) / 2;
    if (immediate) { Object.assign(cam, goal); Object.assign(tableNow, tableGoal); }
  }
  const tableGoal = { sx: 0.5, sz: 0.5, x: 0, z: 0 };
  const tableNow = { ...tableGoal };

  function updateCamera(dt) {
    const k = 1 - Math.pow(0.003, dt);
    for (const p of ['x', 'z', 'dist']) cam[p] += (goal[p] - cam[p]) * k;
    for (const p of ['sx', 'sz', 'x', 'z']) tableNow[p] += (tableGoal[p] - tableNow[p]) * k;
    table.scale.set(tableNow.sx, 1, tableNow.sz);
    table.position.set(tableNow.x, 0, tableNow.z);
    const sway = opts.reducedMotion ? 0 : Math.sin(time * 0.25) * 0.03;
    const yaw = user.yaw + sway;
    const pitch = Math.min(1.35, Math.max(0.55, cam.pitch + user.pitch));
    const d = cam.dist;
    camera.position.set(cam.x + Math.sin(yaw) * Math.cos(pitch) * d, Math.sin(pitch) * d, cam.z + Math.cos(yaw) * Math.cos(pitch) * d);
    if (shakeT > 0) {
      shakeT -= dt;
      const a = shakeS * Math.max(0, shakeT) * 1.2;
      camera.position.x += (Math.random() - 0.5) * a;
      camera.position.y += (Math.random() - 0.5) * a;
    }
    camera.lookAt(cam.x, 0, cam.z - 0.4);
    key.target.position.set(cam.x, 0, cam.z);
    key.target.updateMatrixWorld();
  }

  // drag to look around a little
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, yaw: user.yaw, pitch: user.pitch, moved: false }; });
  window.addEventListener('pointerup', () => { drag = null; });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerType === 'touch') return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 6) drag.moved = true;
    user.yaw = Math.max(-0.5, Math.min(0.5, drag.yaw - dx * 0.004));
    user.pitch = Math.max(-0.35, Math.min(0.35, drag.pitch + dy * 0.003));
  });
  canvas.addEventListener('dblclick', () => { user.yaw = 0; user.pitch = 0; });

  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  function screenToTable(cx, cy, lift = 0) {
    const rect = canvas.getBoundingClientRect();
    const v = new THREE.Vector2(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
    ray.setFromCamera(v, camera);
    const p = new THREE.Vector3();
    if (!ray.ray.intersectPlane(plane, p)) p.set(0, 0, 10);
    // keep the start point near the table: clamp, then lift
    p.x = Math.max(-26, Math.min(26, p.x)); p.z = Math.max(-18, Math.min(18, p.z));
    p.y = lift;
    return p;
  }

  // ---------------------------------------------------------------- hands & boneyard
  let handsSpec = [];
  let boneN = 0;
  function rebuildPiles() {
    handGroup.clear();
    const b = lay.bounds;
    handsSpec.forEach((hd, i) => {
      const n = hd.count;
      const z = b.minY - 3.2;
      const cx = (b.minX + b.maxX) / 2 + (i - (handsSpec.length - 1) / 2) * Math.max(9, n * 1.15 + 2);
      for (let k = 0; k < n; k++) {
        const m = makeTile(0, 0, true, false);
        // standing on edge, facing the player
        m.rotation.set(-Math.PI / 2 + 0.25, 0, 0);
        m.position.set(cx + (k - (n - 1) / 2) * 1.08, 1.0, z);
        handGroup.add(m);
      }
    });
    boneGroup.clear();
    // a neat stack: rows of four, layered
    for (let k = 0; k < Math.min(boneN, 16); k++) {
      const m = makeTile(0, 0, true, false);
      m.scale.setScalar(0.8);
      m.rotation.set(0, Math.PI / 2 + (((k * 53) % 7) - 3) * 0.04, 0);
      m.position.set(b.maxX + 1.6 + (k % 2) * 1.75, DEPTH * 0.8 * Math.floor(k / 4), b.maxY - 1.2 - (Math.floor(k / 2) % 2) * 0.9);
      boneGroup.add(m);
    }
  }

  // ---------------------------------------------------------------- frame
  function resize() {
    const rect = canvas.getBoundingClientRect();
    w = Math.max(1, rect.width); h = Math.max(1, rect.height);
    const dpr = Math.min(window.devicePixelRatio || 1, opts.maxDpr || 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // portrait screens: a wider lens so the line still fits
    camera.fov = w < h ? 50 : 38;
    camera.updateProjectionMatrix();
    if (board) setBoard(board, { animate: false });
    fit(true);
  }

  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  function frame(dt) {
    time += dt;
    for (const [id, f] of flights) {
      const m = meshes.get(id);
      f.t += dt / f.dur;
      const q = Math.min(1, f.t);
      const e = easeOut(q);
      m.position.lerpVectors(f.from, f.to, e);
      m.position.y += Math.sin(q * Math.PI) * 3.2 + (q > 0.85 ? Math.sin((q - 0.85) / 0.15 * Math.PI) * 0.15 : 0);
      m.rotation.y = f.rotFrom + (f.rotTo - f.rotFrom) * e;
      m.rotation.x = Math.sin(q * Math.PI) * 0.6;
      if (q >= 1) {
        m.position.copy(f.to); m.rotation.set(0, f.rotTo, 0);
        flights.delete(id);
        opts.onLand && opts.onLand(lay.tiles.find((t) => t.id === id), screenOf(f.to.x, f.to.z));
      }
    }
    const pulse = 0.35 + Math.sin(time * 5) * 0.2;
    for (const g of ghosts) {
      g.mesh.material[0].opacity = 0.35 + pulse;
      g.mesh.position.y = 0.15 + Math.sin(time * 4) * 0.08;
    }
    lamp.intensity = 55 + Math.sin(time * 1.7) * 2 + Math.sin(time * 5.3) * 1;
    updateCamera(dt);
    renderer.render(scene, camera);
  }

  function screenOf(x, z) {
    const v = new THREE.Vector3(x, 0.3, z).project(camera);
    const rect = canvas.getBoundingClientRect();
    return { x: rect.left + (v.x + 1) / 2 * rect.width, y: rect.top + (1 - v.y) / 2 * rect.height };
  }

  function clearGhosts() {
    for (const g of ghosts) { scene.remove(g.mesh); g.mesh.material.forEach((m, i) => { if (i === 0 || m.transparent) m.dispose(); }); }
    ghosts = [];
  }

  return {
    kind: '3d',
    resize,
    setBoard(b, o) { setBoard(b, o); rebuildPiles(); },
    frame,
    setSkin(id) {
      skin = id;
      for (const t of faceTex.values()) t.dispose();
      faceTex.clear(); sideMats.clear();
      for (const m of meshes.values()) scene.remove(m);
      meshes.clear();
      if (board) setBoard(board, { animate: false });
      rebuildPiles();
    },
    setSurface(id) { surface = id; buildTable(); },
    setAccent(c) { opts.accent = c; rim.color = new THREE.Color(c); },
    setTargets(list, tileObj) {
      clearGhosts();
      for (const end of list || []) {
        const p = previewPlacement(board, end, tileObj, aspect());
        if (!p) continue;
        const mesh = makeTile(p.a, p.b, false, true);
        mesh.position.set(p.x, 0.15, p.y);
        mesh.rotation.set(0, placeRot(p), 0);
        mesh.userData.end = end;
        scene.add(mesh);
        ghosts.push({ end, mesh, p });
      }
    },
    setHands(list) { handsSpec = list; rebuildPiles(); },
    setBoneyard(n) { if (n !== boneN) { boneN = n; rebuildPiles(); } },
    hitTest(cx, cy) {
      if (!ghosts.length) return null;
      const rect = canvas.getBoundingClientRect();
      const v = new THREE.Vector2(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
      ray.setFromCamera(v, camera);
      const hit = ray.intersectObjects(ghosts.map((g) => g.mesh), false)[0];
      if (hit) return hit.object.userData.end;
      // generous fallback: nearest ghost on screen
      let best = null, bd = Infinity;
      for (const g of ghosts) {
        const s = screenOf(g.p.x, g.p.y);
        const d = Math.hypot(s.x - cx, s.y - cy);
        if (d < bd) { bd = d; best = g.end; }
      }
      return bd < Math.min(w, h) * 0.08 ? best : null;
    },
    screenOf,
    tileScreen(id) { const m = meshes.get(id); return m ? screenOf(m.position.x, m.position.z) : null; },
    targetScreen(end) { const g = ghosts.find((q) => q.end === end); return g ? screenOf(g.p.x, g.p.y) : null; },
    shake(s = 1) { shakeT = 0.4; shakeS = s; },
    busy() { return flights.size > 0; },
    destroy() {
      clearGhosts();
      geo.dispose();
      for (const t of faceTex.values()) t.dispose();
      renderer.dispose();
    },
  };
}
