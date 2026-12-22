// The low-poly kart: boxes for chassis, nose, side pods, seat, spoiler and wheels, projected through
// the chase camera, back faces culled, painter-sorted and flat-shaded, with the driver's helmet,
// a drop shadow, the bubble shield and the boost glow.
import { project } from './camera.js';

const LIGHT = (() => {
  const v = [0.35, -0.45, 0.82];
  const l = Math.hypot(...v);
  return v.map((c) => c / l);
})();

// [x0, x1, y0, y1, z0, z1, part] in kart space: x forward, y right, z up.
const BOXES = [
  [-13, 12, -8, 8, 2, 6, 'body'],
  [12, 19, -5.5, 5.5, 2, 5, 'body'],
  [-6, 8, -11, -8, 2.5, 6.5, 'trim'],
  [-6, 8, 8, 11, 2.5, 6.5, 'trim'],
  [-10, -6, -5.5, 5.5, 6, 13, 'seat'],
  [-6, 0, -4, 4, 6, 12, 'suit'],
  [-16, -12.5, -10, 10, 11, 13.5, 'trim'],
  [-15, -13.5, -6, -4.5, 6, 11, 'dark'],
  [-15, -13.5, 4.5, 6, 6, 11, 'dark'],
  [-14, -6, -13, -8, 0, 7.5, 'wheel'],
  [-14, -6, 8, 13, 0, 7.5, 'wheel'],
  [7, 13, -12, -7.5, 0, 6, 'wheel'],
  [7, 13, 7.5, 12, 0, 6, 'wheel'],
];

const FACES = [
  [[0, 4, 6, 2], [0, 0, -1]],
  [[1, 3, 7, 5], [0, 0, 1]],
  [[0, 2, 3, 1], [-1, 0, 0]],
  [[4, 5, 7, 6], [1, 0, 0]],
  [[0, 1, 5, 4], [0, -1, 0]],
  [[2, 6, 7, 3], [0, 1, 0]],
];

function hexToRgb(hex) {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

const rgbCache = new Map();
function rgbOf(hex) {
  if (!rgbCache.has(hex)) rgbCache.set(hex, hexToRgb(hex));
  return rgbCache.get(hex);
}

function shade(hex, light) {
  const [r, g, b] = rgbOf(hex);
  return `rgb(${Math.min(255, r * light) | 0},${Math.min(255, g * light) | 0},${Math.min(255, b * light) | 0})`;
}

export function drawKart(ctx, cam, kart, time) {
  const spin = kart.spinTime > 0 ? (1 - kart.spinTime / 1.0) * Math.PI * 2 : 0;
  const yaw = kart.heading + spin;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const hop = kart.hop > 0 ? Math.sin((kart.hop / 0.16) * Math.PI) * 5 : 0;
  const bounce = Math.sin(time * 30 + kart.index) * 0.35 * Math.min(1, Math.abs(kart.speed) / 200);
  const roll = kart.drifting ? kart.driftDir * 0.06 : kart.steerVisual * 0.03;
  const toWorld = (lx, ly, lz) => [kart.x + lx * c - ly * s, kart.y + lx * s + ly * c, lz + hop + bounce + ly * roll * 0.5];

  // Ground shadow.
  const shadow = [[-16, -12], [20, -10], [20, 10], [-16, 12]].map(([lx, ly]) => project(cam, kart.x + lx * c - ly * s, kart.y + lx * s + ly * c, 0.3));
  if (shadow.every(Boolean)) {
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    shadow.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.fill();
  }

  const palette = { body: kart.color, trim: kart.trim, seat: '#2a2a33', suit: kart.color, dark: '#30303a', wheel: '#1c1c22' };
  const faces = [];
  for (const box of BOXES) {
    const [x0, x1, y0, y1, z0, z1, part] = box;
    const corners = [];
    for (const lx of [x0, x1]) for (const ly of [y0, y1]) for (const lz of [z0, z1]) corners.push(toWorld(lx, ly, lz));
    // corners index: (ix*4 + iy*2 + iz)
    const proj = corners.map((w) => project(cam, w[0], w[1], w[2]));
    if (proj.some((p) => !p)) continue;
    for (const [idx, n] of FACES) {
      const wn = [n[0] * c - n[1] * s, n[0] * s + n[1] * c, n[2]];
      const w0 = corners[idx[0]];
      const view = (w0[0] - cam.x) * wn[0] + (w0[1] - cam.y) * wn[1] + (w0[2] - cam.z) * wn[2];
      if (view >= 0) continue;
      const light = 0.62 + 0.5 * Math.max(0, wn[0] * LIGHT[0] + wn[1] * LIGHT[1] + wn[2] * LIGHT[2]);
      const pts = idx.map((i) => proj[i]);
      const depth = pts.reduce((sum, p) => sum + p.depth, 0) / 4;
      faces.push({ pts, depth, fill: shade(palette[part], light) });
    }
  }
  faces.sort((a, b) => b.depth - a.depth);
  ctx.lineJoin = 'round';
  ctx.lineWidth = 1;
  for (const f of faces) {
    ctx.fillStyle = f.fill;
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    f.pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Helmet with visor and number.
  const hw = toWorld(-3, 0, 15.5);
  const head = project(cam, hw[0], hw[1], hw[2]);
  if (head) {
    const r = 4.2 * head.scale;
    ctx.fillStyle = kart.trim;
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.arc(head.x, head.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = kart.color;
    ctx.beginPath();
    ctx.arc(head.x, head.y, r, Math.PI * 0.95, Math.PI * 2.05);
    ctx.fill();
    const facing = Math.cos(yaw - cam.yaw);
    if (facing < 0.3) {
      ctx.fillStyle = '#1b2633';
      ctx.beginPath();
      ctx.ellipse(head.x, head.y + r * 0.15, r * 0.8, r * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (kart.boostTime > 0 && Math.cos(yaw - cam.yaw) > -0.2) {
    const ew = toWorld(-17, 0, 7);
    const e = project(cam, ew[0], ew[1], ew[2]);
    if (e) {
      const r = (6 + Math.sin(time * 50) * 1.5) * e.scale;
      const g = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, r * 2);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.3, kart.boostColor);
      g.addColorStop(1, 'rgba(255,120,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(e.x, e.y, r * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (kart.shieldTime > 0) {
    const cw = toWorld(0, 0, 9);
    const p = project(cam, cw[0], cw[1], cw[2]);
    if (p) {
      const r = 22 * p.scale;
      const g = ctx.createRadialGradient(p.x, p.y, r * 0.6, p.x, p.y, r);
      g.addColorStop(0, 'rgba(127,240,255,0.05)');
      g.addColorStop(0.85, 'rgba(127,240,255,0.35)');
      g.addColorStop(1, 'rgba(220,255,255,0.8)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return head;
}
