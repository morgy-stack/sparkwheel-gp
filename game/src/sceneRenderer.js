// Everything standing on the track, depth-sorted far to near: decor billboards, the start arch,
// spinning item boxes, goo puddles, pucks, comets, particles and the karts with their name tags.
import { VIEW, CAMERA } from './config.js';
import { project } from './camera.js';
import { drawKart } from './kartModel.js';
import { decorSprite, arch } from './spriteFactory.js';

const MAX_DEPTH = CAMERA.fogEnd;

function fade(depth) {
  return depth < CAMERA.fogStart ? 1 : Math.max(0, 1 - (depth - CAMERA.fogStart) / (MAX_DEPTH - CAMERA.fogStart));
}

function onScreen(p, margin) {
  return p && p.depth < MAX_DEPTH && p.x > -margin && p.x < VIEW.width + margin && p.y > -margin * 2 && p.y < VIEW.height + margin;
}

export function drawScene(ctx, cam, race, time, options = {}) {
  const items = [];
  const track = race.track;

  for (const d of track.decor) {
    const p = project(cam, d.x, d.y, 0);
    // Scenery closer than the kart itself would fill the frame as a smear: leave it out.
    if (!onScreen(p, 300) || p.depth < 150 || d.height * p.scale > 520) continue;
    items.push({ depth: p.depth, draw: () => drawBillboard(ctx, decorSprite(d.kind), p, d.height) });
  }

  addArch(items, ctx, cam, track);

  for (const box of race.items.boxes) {
    if (box.respawn > 0) continue;
    const p = project(cam, box.x, box.y, 14);
    if (!onScreen(p, 100)) continue;
    items.push({ depth: p.depth, draw: () => drawItemBox(ctx, cam, box, time) });
  }

  for (const h of race.items.hazards) {
    const p = project(cam, h.x, h.y, 0);
    if (!onScreen(p, 100)) continue;
    items.push({ depth: p.depth + 30, draw: () => drawGoo(ctx, cam, h, time) });
  }

  for (const pr of race.items.projectiles) {
    const p = project(cam, pr.x, pr.y, 8);
    if (!onScreen(p, 100) || p.depth < 40) continue;
    items.push({ depth: p.depth, draw: () => drawProjectile(ctx, p, pr, time) });
  }

  for (const pt of race.particles.list) {
    const p = project(cam, pt.x, pt.y, pt.z);
    if (!onScreen(p, 20) || p.depth < 45) continue;
    items.push({ depth: p.depth, draw: () => drawParticle(ctx, cam, p, pt) });
  }

  for (const k of race.karts) {
    const p = project(cam, k.x, k.y, 0);
    if (!onScreen(p, 200)) continue;
    items.push({
      depth: p.depth,
      draw: () => {
        const head = drawKart(ctx, cam, k, time);
        if (head && k !== race.player && p.depth < 900 && options.nameTags !== false) drawNameTag(ctx, head, k);
      },
    });
  }

  items.sort((a, b) => b.depth - a.depth);
  for (const it of items) it.draw();
  ctx.globalAlpha = 1;
}

function drawBillboard(ctx, img, p, worldHeight) {
  const h = worldHeight * p.scale;
  const w = (h * img.width) / img.height;
  ctx.globalAlpha = fade(p.depth);
  ctx.drawImage(img, p.x - w / 2, p.y - h, w, h);
  ctx.globalAlpha = 1;
}

function addArch(items, ctx, cam, track) {
  const s = track.center[0];
  const span = track.halfWidth + 20;
  // Seen from past the line, swap the ends so the banner still reads left to right.
  const flip = (cam.x - s.x) * s.tx + (cam.y - s.y) * s.ty > 0 ? -1 : 1;
  const L = [s.x - s.nx * span * flip, s.y - s.ny * span * flip];
  const R = [s.x + s.nx * span * flip, s.y + s.ny * span * flip];
  for (const base of [L, R]) {
    const p = project(cam, base[0], base[1], 0);
    if (!onScreen(p, 400)) continue;
    items.push({
      depth: p.depth,
      draw: () => {
        const top = project(cam, base[0], base[1], 78);
        if (!top) return;
        const w = 7 * p.scale;
        ctx.fillStyle = '#dfe3ea';
        ctx.fillRect(p.x - w / 2, top.y, w, p.y - top.y);
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(p.x, top.y, w / 2, p.y - top.y);
      },
    });
  }
  const tl = project(cam, L[0], L[1], 78);
  const tr = project(cam, R[0], R[1], 78);
  const bl = project(cam, L[0], L[1], 58);
  const br = project(cam, R[0], R[1], 58);
  if (!tl || !tr || !bl || !br) return;
  const depth = (tl.depth + tr.depth) / 2 - 1;
  if (depth > MAX_DEPTH) return;
  items.push({
    depth,
    draw: () => {
      const img = arch();
      // Two affine triangles approximate the banner's perspective.
      ctx.save();
      ctx.globalAlpha = fade(depth);
      drawTriangle(ctx, img, [0, 0, img.width, 0, 0, img.height], [tl.x, tl.y, tr.x, tr.y, bl.x, bl.y]);
      drawTriangle(ctx, img, [img.width, 0, img.width, img.height, 0, img.height], [tr.x, tr.y, br.x, br.y, bl.x, bl.y]);
      ctx.restore();
    },
  });
}

function drawTriangle(ctx, img, src, dst) {
  const [u0, v0, u1, v1, u2, v2] = src;
  const [x0, y0, x1, y1, x2, y2] = dst;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.closePath();
  ctx.clip();
  const det = u0 * (v1 - v2) + u1 * (v2 - v0) + u2 * (v0 - v1);
  const a = (x0 * (v1 - v2) + x1 * (v2 - v0) + x2 * (v0 - v1)) / det;
  const b = (y0 * (v1 - v2) + y1 * (v2 - v0) + y2 * (v0 - v1)) / det;
  const c = (x0 * (u2 - u1) + x1 * (u0 - u2) + x2 * (u1 - u0)) / det;
  const d = (y0 * (u2 - u1) + y1 * (u0 - u2) + y2 * (u1 - u0)) / det;
  const e = (x0 * (u1 * v2 - u2 * v1) + x1 * (u2 * v0 - u0 * v2) + x2 * (u0 * v1 - u1 * v0)) / det;
  const f = (y0 * (u1 * v2 - u2 * v1) + y1 * (u2 * v0 - u0 * v2) + y2 * (u0 * v1 - u1 * v0)) / det;
  ctx.transform(a, b, c, d, e, f);
  ctx.drawImage(img, 0, 0);
  ctx.restore();
}

function drawItemBox(ctx, cam, box, time) {
  const size = 10;
  const bob = Math.sin(time * 3 + box.x) * 2.5;
  const yaw = time * 1.6 + box.y;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const corners = [];
  for (const lx of [-size, size]) for (const ly of [-size, size]) for (const lz of [-size, size]) {
    corners.push([box.x + lx * c - ly * s, box.y + lx * s + ly * c, 16 + bob + lz]);
  }
  const proj = corners.map((w) => project(cam, ...w));
  if (proj.some((p) => !p)) return;
  const shadow = project(cam, box.x, box.y, 0.3);
  if (shadow) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(shadow.x, shadow.y, 13 * shadow.scale, 5 * shadow.scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const faces = [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [1, 3, 7, 5]];
  const sorted = faces.map((f) => ({ f, d: f.reduce((sum, i) => sum + proj[i].depth, 0) })).sort((a, b) => b.d - a.d);
  const hue = (time * 90 + box.x) % 360;
  sorted.forEach(({ f }, n) => {
    ctx.fillStyle = `hsla(${(hue + n * 40) % 360},90%,${55 + n * 5}%,0.82)`;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    f.forEach((i, k) => (k ? ctx.lineTo(proj[i].x, proj[i].y) : ctx.moveTo(proj[i].x, proj[i].y)));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });
  const mid = project(cam, box.x, box.y, 16 + bob);
  if (mid) {
    ctx.font = `900 ${Math.max(8, 15 * mid.scale)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(1, 2.5 * mid.scale * 0.3);
    ctx.strokeStyle = '#5a2a00';
    ctx.strokeText('?', mid.x, mid.y);
    ctx.fillStyle = '#fff';
    ctx.fillText('?', mid.x, mid.y);
  }
}

function drawGoo(ctx, cam, h, time) {
  const pts = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r = h.radius * (1 + 0.18 * Math.sin(a * 3 + h.x) + 0.05 * Math.sin(time * 4 + i));
    const p = project(cam, h.x + Math.cos(a) * r, h.y + Math.sin(a) * r, 0.6);
    if (!p) return;
    pts.push(p);
  }
  ctx.fillStyle = '#3fae2a';
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  ctx.fill();
  const c = project(cam, h.x - 4, h.y - 4, 1.2);
  if (c) {
    ctx.fillStyle = 'rgba(200,255,170,0.75)';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, 7 * c.scale, 2.5 * c.scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawProjectile(ctx, p, pr, time) {
  const r = (pr.kind === 'comet' ? 9 : 7) * p.scale;
  const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 2.6);
  if (pr.kind === 'comet') {
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.3, '#7fd0ff');
    g.addColorStop(1, 'rgba(60,120,255,0)');
  } else {
    g.addColorStop(0, '#fffbe0');
    g.addColorStop(0.35, '#ffd23a');
    g.addColorStop(1, 'rgba(255,160,0,0)');
  }
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 2.6, 0, Math.PI * 2);
  ctx.fill();
  if (pr.kind === 'puck') {
    ctx.strokeStyle = '#7a4a00';
    ctx.lineWidth = Math.max(1, r * 0.25);
    ctx.beginPath();
    ctx.moveTo(p.x - r * 0.3, p.y - r * 0.7);
    ctx.lineTo(p.x + r * 0.2, p.y - r * 0.05);
    ctx.lineTo(p.x - r * 0.2, p.y + r * 0.05);
    ctx.lineTo(p.x + r * 0.3, p.y + r * 0.7);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(time * 6);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const rr = i % 2 ? r * 0.45 : r;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.fill();
    ctx.restore();
  }
}

function drawParticle(ctx, cam, p, pt) {
  const a = Math.max(0, pt.life / pt.maxLife);
  const r = Math.min(14, Math.max(0.8, pt.size * p.scale * 0.5));
  ctx.globalAlpha = pt.kind === 'smoke' ? a * 0.7 : Math.min(1, a * 1.6);
  ctx.fillStyle = pt.color;
  if (pt.kind === 'spark') {
    drawSparkStreak(ctx, cam, p, pt, r);
  } else {
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// A drift spark is a short glowing streak along its flight, white-hot at the head, so the
// mini-turbo colour reads as light rather than as confetti.
function drawSparkStreak(ctx, cam, p, pt, r) {
  const tail = project(cam, pt.x - pt.vx * 0.09, pt.y - pt.vy * 0.09, Math.max(0, pt.z - pt.vz * 0.09));
  const tx = tail ? tail.x : p.x;
  const ty = tail ? tail.y : p.y + r * 3;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.strokeStyle = pt.color;
  ctx.lineWidth = Math.min(9, r * 1.3);
  ctx.globalAlpha *= 0.45;
  ctx.beginPath();
  ctx.moveTo(tx, ty);
  ctx.lineTo(p.x, p.y);
  ctx.stroke();
  ctx.globalAlpha = Math.min(1, ctx.globalAlpha / 0.45);
  ctx.lineWidth = Math.max(1, Math.min(3, r * 0.4));
  ctx.strokeStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo((tx + p.x) / 2, (ty + p.y) / 2);
  ctx.lineTo(p.x, p.y);
  ctx.stroke();
  ctx.restore();
}

function drawNameTag(ctx, head, k) {
  const size = Math.max(10, Math.min(16, head.scale * 9));
  ctx.font = `700 ${size}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  const y = head.y - head.scale * 9;
  const w = ctx.measureText(k.name).width + 12;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.roundRect(head.x - w / 2, y - size - 4, w, size + 6, 6);
  ctx.fill();
  ctx.fillStyle = k.color;
  ctx.fillRect(head.x - w / 2 + 3, y - size - 1, 3, size);
  ctx.fillStyle = '#fff';
  ctx.fillText(k.name, head.x + 2, y);
}
