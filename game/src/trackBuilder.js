// Turns a track definition into a raceable circuit: the sampled centre line and racing line, the
// surface map karts drive on, the painted ground texture the Mode-7 renderer samples, roadside
// decor with collision circles, item-box rows, boost pads, the starting grid and the minimap.
import { createRng, clamp } from './rng.js';

export const WORLD_SIZE = 3200;
export const SAMPLE_SPACING = 10;
const SURFACE_SCALE = 4;
const DECOR_CELL = 200;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
  return { x: f(p0[0], p1[0], p2[0], p3[0]), y: f(p0[1], p1[1], p2[1], p3[1]) };
}

function resample(dense, spacing, closed) {
  const segs = closed ? dense.length : dense.length - 1;
  let total = 0;
  for (let i = 0; i < segs; i++) {
    const a = dense[i];
    const b = dense[(i + 1) % dense.length];
    total += Math.hypot(b.x - a.x, b.y - a.y);
  }
  const count = Math.max(2, Math.round(total / spacing));
  const step = total / count;
  const out = [];
  let target = 0;
  let acc = 0;
  for (let i = 0; i < segs && out.length < count; i++) {
    const a = dense[i];
    const b = dense[(i + 1) % dense.length];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    while (target <= acc + len && out.length < count) {
      const t = len > 0 ? (target - acc) / len : 0;
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      target += step;
    }
    acc += len;
  }
  if (!closed) out.push({ ...dense[dense.length - 1] });
  return out;
}

export function sampleSpline(points, spacing, closed) {
  const n = points.length;
  const dense = [];
  const at = (i) => (closed ? points[(i + n) % n] : points[clamp(i, 0, n - 1)]);
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    for (let s = 0; s < 40; s++) dense.push(catmullRom(at(i - 1), at(i), at(i + 1), at(i + 2), s / 40));
  }
  if (!closed) dense.push({ x: points[n - 1][0], y: points[n - 1][1] });
  return resample(dense, spacing, closed);
}

function computeFrames(center) {
  const n = center.length;
  for (let i = 0; i < n; i++) {
    const prev = center[(i - 1 + n) % n];
    const next = center[(i + 1) % n];
    const len = Math.hypot(next.x - prev.x, next.y - prev.y) || 1;
    const p = center[i];
    p.tx = (next.x - prev.x) / len;
    p.ty = (next.y - prev.y) / len;
    p.nx = -p.ty;
    p.ny = p.tx;
    p.heading = Math.atan2(p.ty, p.tx);
  }
  for (let i = 0; i < n; i++) {
    const a = center[(i - 4 + n) % n];
    const b = center[(i + 4) % n];
    center[i].curve = (a.tx * b.ty - a.ty * b.tx) / (8 * SAMPLE_SPACING);
  }
}

// The racing line hugs the inside of each bend: an offset toward the curve's centre, smoothed so it
// sets up wide, clips the apex and runs out wide again.
function computeRacingLine(center, halfWidth) {
  const n = center.length;
  let offs = center.map((p) => clamp(p.curve * 9000, -halfWidth * 0.62, halfWidth * 0.62));
  for (let pass = 0; pass < 6; pass++) {
    const next = new Array(n);
    for (let i = 0; i < n; i++) {
      let sum = 0;
      for (let k = -8; k <= 8; k++) sum += offs[(i + k + n) % n];
      next[i] = sum / 17;
    }
    offs = next;
  }
  center.forEach((p, i) => {
    p.racing = offs[i];
  });
}

function paintSurfaceMap(track) {
  const size = WORLD_SIZE / SURFACE_SCALE;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, size, size);
  ctx.scale(1 / SURFACE_SCALE, 1 / SURFACE_SCALE);
  ctx.lineCap = ctx.lineJoin = 'round';
  strokePath(ctx, track.shortcut, false, '#00ff00', 66);
  strokePath(ctx, track.center, true, '#ff0000', track.halfWidth * 2 + 20);
  for (const pad of track.boostPads) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.heading);
    ctx.fillStyle = '#0000ff';
    ctx.fillRect(-36, -24, 72, 48);
    ctx.restore();
  }
  const data = ctx.getImageData(0, 0, size, size).data;
  const map = new Uint8Array(size * size);
  for (let i = 0; i < map.length; i++) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    map[i] = b > 128 ? 3 : r > 128 ? 1 : g > 128 ? 2 : 0;
  }
  return { size, map };
}

function strokePath(ctx, pts, closed, style, width, dash) {
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  if (closed) ctx.closePath();
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.setLineDash(dash || []);
  ctx.stroke();
  ctx.setLineDash([]);
}

// grain: how many specks per texel, and how strongly they show (asphalt wants fine, soft grain).
const ASPHALT_GRAIN = { density: 0.45, alpha: 0.05, spread: 0.12, big: 1 };

function noisePattern(ctx, base, dark, light, rng, size, grain = { density: 0.18, alpha: 0.25, spread: 0.35, big: 2 }) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < size * size * grain.density; i++) {
    g.fillStyle = rng() < 0.5 ? dark : light;
    g.globalAlpha = grain.alpha + rng() * grain.spread;
    g.fillRect(Math.floor(rng() * size), Math.floor(rng() * size), 1 + Math.floor(rng() * grain.big), 1 + Math.floor(rng() * grain.big));
  }
  return ctx.createPattern(c, 'repeat');
}

function paintGroundTexture(track, rng) {
  const th = track.theme;
  const S = WORLD_SIZE;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = S;
  const ctx = canvas.getContext('2d');
  ctx.lineCap = ctx.lineJoin = 'round';

  // Map edge band, then the playfield with mottled patches.
  ctx.fillStyle = th.edge;
  ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = noisePattern(ctx, th.ground, th.groundDark, th.groundLight, rng, 128);
  ctx.beginPath();
  ctx.roundRect(150, 150, S - 300, S - 300, 260);
  ctx.fill();
  for (let i = 0; i < 260; i++) {
    const x = 200 + rng() * (S - 400);
    const y = 200 + rng() * (S - 400);
    const r = 40 + rng() * 150;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, rng() < 0.5 ? th.groundDark : th.groundLight);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.globalAlpha = 1;

  // Shortcut: a packed dirt trail with tyre ruts.
  strokePath(ctx, track.shortcut, false, th.dirtDark, 74);
  strokePath(ctx, track.shortcut, false, noisePattern(ctx, th.dirt, th.dirtDark, th.groundLight, rng, 64), 62);
  for (const side of [-14, 14]) {
    const rut = track.shortcut.map((p, i, arr) => {
      const q = arr[Math.min(i + 1, arr.length - 1)];
      const o = arr[Math.max(i - 1, 0)];
      const len = Math.hypot(q.x - o.x, q.y - o.y) || 1;
      return { x: p.x - ((q.y - o.y) / len) * side, y: p.y + ((q.x - o.x) / len) * side };
    });
    strokePath(ctx, rut, false, 'rgba(60,40,20,0.25)', 5, [18, 10]);
  }

  // Road: soft shoulder shadow, kerbs, asphalt, lane dashes.
  const hw = track.halfWidth;
  strokePath(ctx, track.center, true, 'rgba(0,0,0,0.18)', hw * 2 + 46);
  strokePath(ctx, track.center, true, th.curbA, hw * 2 + 20);
  strokePath(ctx, track.center, true, th.curbB, hw * 2 + 20, [26, 26]);
  strokePath(ctx, track.center, true, noisePattern(ctx, th.road, th.roadDark, '#8a8f9c', rng, 96, ASPHALT_GRAIN), hw * 2);
  strokePath(ctx, track.center, true, 'rgba(255,255,255,0.12)', hw * 2 - 18);
  strokePath(ctx, track.center, true, noisePattern(ctx, th.road, th.roadDark, '#8a8f9c', rng, 96, ASPHALT_GRAIN), hw * 2 - 22);
  strokePath(ctx, track.center, true, 'rgba(255,255,255,0.55)', 4, [46, 54]);

  // Skid marks on the racing line through the tightest bends.
  const n = track.center.length;
  for (let i = 0; i < n; i += 3) {
    const p = track.center[i];
    if (Math.abs(p.curve) < 0.0022 || rng() < 0.4) continue;
    const off = p.racing + (rng() - 0.5) * 20;
    ctx.fillStyle = 'rgba(20,20,25,0.16)';
    ctx.beginPath();
    ctx.ellipse(p.x + p.nx * off, p.y + p.ny * off, 16, 3, p.heading, 0, Math.PI * 2);
    ctx.fill();
  }

  // Start / finish: a checkered band across the road, grid boxes behind it.
  const s = track.center[0];
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.heading);
  const sq = 12;
  for (let row = 0; row < 3; row++) {
    for (let col = -Math.ceil(hw / sq); col < Math.ceil(hw / sq); col++) {
      ctx.fillStyle = (row + col) & 1 ? '#111' : '#f5f5f5';
      ctx.fillRect(-18 + row * sq, col * sq, sq, sq);
    }
  }
  ctx.restore();
  for (const slot of track.grid) {
    ctx.save();
    ctx.translate(slot.x, slot.y);
    ctx.rotate(slot.heading);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(18, -14);
    ctx.lineTo(18, 14);
    ctx.moveTo(18, -14);
    ctx.lineTo(4, -14);
    ctx.moveTo(18, 14);
    ctx.lineTo(4, 14);
    ctx.stroke();
    ctx.restore();
  }

  // Boost pads: glowing chevron plates.
  for (const pad of track.boostPads) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.heading);
    ctx.fillStyle = '#ff7a1a';
    ctx.fillRect(-36, -24, 72, 48);
    ctx.fillStyle = '#ffe14d';
    for (let k = 0; k < 3; k++) {
      const x = -24 + k * 20;
      ctx.beginPath();
      ctx.moveTo(x, -16);
      ctx.lineTo(x + 14, 0);
      ctx.lineTo(x, 16);
      ctx.lineTo(x + 6, 16);
      ctx.lineTo(x + 20, 0);
      ctx.lineTo(x + 6, -16);
      ctx.fill();
    }
    ctx.restore();
  }

  // Decor ground shadows.
  for (const d of track.decor) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(d.x + 6, d.y + 4, d.radius * 1.2, d.radius * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const data = ctx.getImageData(0, 0, S, S);
  return { size: S, pixels: new Uint32Array(data.data.buffer) };
}

function distanceToPolyline(x, y, pts, stride) {
  let best = Infinity;
  for (let i = 0; i < pts.length; i += stride) {
    const d = Math.hypot(pts[i].x - x, pts[i].y - y);
    if (d < best) best = d;
  }
  return best;
}

function placeDecor(track, rng) {
  const decor = [];
  const hw = track.halfWidth;
  const kinds = track.decorKinds;
  const tryPlace = (x, y, kind, radius, height) => {
    if (x < 180 || y < 180 || x > WORLD_SIZE - 180 || y > WORLD_SIZE - 180) return;
    if (distanceToPolyline(x, y, track.center, 2) < hw + 34 + radius) return;
    if (distanceToPolyline(x, y, track.shortcut, 1) < 46 + radius) return;
    for (const d of decor) if (Math.hypot(d.x - x, d.y - y) < d.radius + radius + 14) return;
    decor.push({ x, y, kind, radius, height, solid: kind !== kinds.small && kind !== 'flag' });
  };
  // Pennant flags line the outside of the track.
  const n = track.center.length;
  for (let i = 0; i < n; i += 14) {
    const p = track.center[i];
    const side = p.curve > 0 ? -1 : 1;
    tryPlace(p.x + p.nx * (hw + 40) * side, p.y + p.ny * (hw + 40) * side, 'flag', 4, 46);
  }
  // Tyre stacks guard the outside of the sharpest bends.
  for (let i = 0; i < n; i += 6) {
    const p = track.center[i];
    if (Math.abs(p.curve) < 0.0042) continue;
    const side = p.curve > 0 ? -1 : 1;
    tryPlace(p.x + p.nx * (hw + 52) * side, p.y + p.ny * (hw + 52) * side, 'tires', 12, 20);
  }
  for (let i = 0; i < 900 && decor.length < 260; i++) {
    const x = rng() * WORLD_SIZE;
    const y = rng() * WORLD_SIZE;
    const r = rng();
    if (r < 0.5) tryPlace(x, y, kinds.tall, 12, 90 + rng() * 50);
    else if (r < 0.82) tryPlace(x, y, kinds.small, 10, 26 + rng() * 14);
    else tryPlace(x, y, kinds.rock, 18, 34 + rng() * 30);
  }
  return decor;
}

function bucketDecor(decor) {
  const cells = new Map();
  for (const d of decor) {
    if (!d.solid) continue;
    const key = Math.floor(d.x / DECOR_CELL) * 1000 + Math.floor(d.y / DECOR_CELL);
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(d);
  }
  return cells;
}

function pointAt(center, fraction, lateral) {
  const n = center.length;
  const i = ((Math.floor(fraction * n) % n) + n) % n;
  const p = center[i];
  return { x: p.x + p.nx * lateral, y: p.y + p.ny * lateral, heading: p.heading, index: i };
}

function buildMinimap(track) {
  const size = 200;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const s = (size - 24) / WORLD_SIZE;
  ctx.translate(12, 12);
  ctx.scale(s, s);
  ctx.lineCap = ctx.lineJoin = 'round';
  strokePath(ctx, track.shortcut, false, 'rgba(255,220,150,0.8)', 40, [60, 50]);
  strokePath(ctx, track.center, true, 'rgba(0,0,0,0.55)', 150);
  strokePath(ctx, track.center, true, '#ffffff', 90);
  const st = track.center[0];
  ctx.fillStyle = '#111';
  ctx.fillRect(st.x - 50, st.y - 50, 100, 100);
  return { canvas, scale: s, offset: 12 };
}

export function buildTrack(def) {
  const rng = createRng(def.name.length * 7919 + 17);
  const track = {
    name: def.name,
    blurb: def.blurb,
    theme: def.theme,
    halfWidth: def.halfWidth,
    decorKinds: def.decor,
  };
  track.center = sampleSpline(def.points, SAMPLE_SPACING, true);
  computeFrames(track.center);
  computeRacingLine(track.center, def.halfWidth);
  track.length = track.center.length;
  track.shortcut = sampleSpline(def.shortcut, SAMPLE_SPACING, false);

  const n = track.length;
  track.grid = [];
  for (let slot = 0; slot < 8; slot++) {
    const back = 40 + slot * 32;
    const idx = (n - Math.round(back / SAMPLE_SPACING)) % n;
    const p = track.center[idx];
    const lat = slot % 2 === 0 ? -28 : 28;
    track.grid.push({ x: p.x + p.nx * lat, y: p.y + p.ny * lat, heading: p.heading, index: idx });
  }
  track.itemBoxes = [];
  for (const f of def.itemRows) for (const lat of [-51, -17, 17, 51]) track.itemBoxes.push(pointAt(track.center, f, lat));
  track.boostPads = def.boostPads.map(([f, lat]) => pointAt(track.center, f, lat));

  track.decor = placeDecor(track, rng);
  track.decorCells = bucketDecor(track.decor);
  track.surface = paintSurfaceMap(track);
  track.texture = paintGroundTexture(track, rng);
  track.minimap = buildMinimap(track);

  track.surfaceAt = (x, y) => {
    if (x < 60 || y < 60 || x >= WORLD_SIZE - 60 || y >= WORLD_SIZE - 60) return 'wall';
    const { size, map } = track.surface;
    const code = map[Math.floor(y / SURFACE_SCALE) * size + Math.floor(x / SURFACE_SCALE)];
    return code === 1 ? 'road' : code === 2 ? 'dirt' : code === 3 ? 'boost' : 'grass';
  };
  track.obstaclesNear = (x, y) => {
    const cx = Math.floor(x / DECOR_CELL);
    const cy = Math.floor(y / DECOR_CELL);
    const out = [];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const list = track.decorCells.get((cx + dx) * 1000 + cy + dy);
        if (list) out.push(...list);
      }
    }
    return out;
  };
  track.racingPoint = (index, bias) => {
    const p = track.center[((index % n) + n) % n];
    const off = clamp(p.racing + bias, -track.halfWidth + 18, track.halfWidth - 18);
    return { x: p.x + p.nx * off, y: p.y + p.ny * off };
  };
  return track;
}

const cache = new Map();
export function getTrack(def) {
  if (!cache.has(def.name)) cache.set(def.name, buildTrack(def));
  return cache.get(def.name);
}
