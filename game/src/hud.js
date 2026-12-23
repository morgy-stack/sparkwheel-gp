// The race HUD: lap counter, race position, item slot with its roulette, standings ladder, minimap,
// speedometer with the drift-charge meter, and the countdown, final-lap, wrong-way and finish banners.
import { VIEW, DRIFT_TIERS, KART } from './config.js';
import { ITEM_TYPES, ITEM_ORDER } from './items.js';
import { drawItemIcon } from './itemIcons.js';
import { ordinal, formatTime } from './lapTracker.js';
import { driftTierOf } from './kartPhysics.js';

function panel(ctx, x, y, w, h, r = 14) {
  ctx.fillStyle = 'rgba(12,16,30,0.62)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function outlinedText(ctx, text, x, y, size, fill, align = 'left', weight = 900) {
  ctx.font = `italic ${weight} ${size}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = Math.max(3, size / 8);
  ctx.strokeStyle = 'rgba(10,10,25,0.85)';
  ctx.lineJoin = 'round';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

export function drawHud(ctx, race, time, ui = {}) {
  const p = race.player;
  drawLapCounter(ctx, race, p);
  drawPosition(ctx, p, race.karts.length);
  // No item can be held before the start, so the slot stays hidden through the countdown.
  if (!ui.resultsShown && race.phase !== 'countdown') drawItemSlot(ctx, p, time);
  if (!ui.resultsShown) drawStandings(ctx, race);
  if (!ui.resultsShown) drawMinimap(ctx, race);
  drawSpeedometer(ctx, p);
  drawBanners(ctx, race, time, ui);
}

function drawLapCounter(ctx, race, p) {
  panel(ctx, 22, 20, 250, 104);
  outlinedText(ctx, 'LAP', 40, 66, 30, '#ffd34d');
  const lap = Math.min(p.lap, race.laps);
  outlinedText(ctx, `${lap}`, 108, 78, 58, '#ffffff');
  outlinedText(ctx, `/${race.laps}`, 146, 78, 34, '#c7d2ff');
  ctx.font = '700 18px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#e6ecff';
  ctx.textAlign = 'left';
  const t = race.phase === 'countdown' ? 0 : p.finished ? p.finishTime : race.time;
  ctx.fillText(`TIME ${formatTime(t)}`, 40, 108);
  for (let i = 0; i < race.laps; i++) {
    ctx.fillStyle = i < p.lapTimes.length ? '#7dff7a' : i === p.lapTimes.length ? '#ffd34d' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.roundRect(206, 40 + i * 22, 46, 14, 7);
    ctx.fill();
  }
}

function drawPosition(ctx, p, count) {
  const x = VIEW.width - 22;
  const colors = ['#ffd34d', '#dfe6f0', '#ff9b54'];
  const fill = colors[p.rank - 1] || '#ffffff';
  const text = ordinal(p.rank);
  const num = String(p.rank);
  panel(ctx, x - 200, 20, 200, 120);
  outlinedText(ctx, num, x - 112, 120, 104, fill, 'right');
  outlinedText(ctx, text.slice(num.length), x - 108, 76, 44, fill, 'left');
  outlinedText(ctx, `/${count}`, x - 108, 120, 30, '#c7d2ff', 'left');
}

function drawItemSlot(ctx, p, time) {
  const cx = VIEW.width / 2;
  const size = 96;
  panel(ctx, cx - size / 2, 16, size, size, 20);
  ctx.strokeStyle = p.item || p.rolling > 0 ? '#ffd34d' : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(cx - size / 2 + 6, 22, size - 12, size - 12, 16);
  ctx.stroke();
  let shown = p.item;
  if (p.rolling > 0) shown = ITEM_ORDER[Math.floor(time * 14) % ITEM_ORDER.length];
  if (shown) drawItemIcon(ctx, shown, cx, 16 + size / 2, 34);
  ctx.font = '800 15px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  const label = p.item ? ITEM_TYPES[p.item].name.toUpperCase() : p.rolling > 0 ? '· · ·' : 'NO ITEM';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.strokeText(label, cx, 16 + size + 20);
  ctx.fillText(label, cx, 16 + size + 20);
  if (p.item) {
    ctx.font = '700 12px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#ffd34d';
    ctx.fillText('SPACE / CLICK', cx, 16 + size + 36);
  }
}

function drawStandings(ctx, race) {
  const x = 22;
  const y = 140;
  panel(ctx, x, y, 180, 24 * race.order.length + 16, 12);
  race.order.forEach((k, i) => {
    const ry = y + 12 + i * 24;
    if (k === race.player) {
      ctx.fillStyle = 'rgba(255,211,77,0.3)';
      ctx.fillRect(x + 4, ry - 2, 172, 23);
    }
    ctx.font = 'italic 800 16px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#c7d2ff';
    ctx.fillText(`${i + 1}`, x + 12, ry + 15);
    ctx.fillStyle = k.color;
    ctx.beginPath();
    ctx.roundRect(x + 34, ry + 3, 22, 14, 4);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `${k === race.player ? 900 : 600} 16px "Trebuchet MS", sans-serif`;
    ctx.fillText(k === race.player ? 'YOU' : k.name, x + 64, ry + 15);
    if (k.finished) {
      ctx.fillStyle = '#7dff7a';
      ctx.fillText('✓', x + 156, ry + 15);
    } else if (k.spinTime > 0) {
      ctx.fillStyle = '#ff7a7a';
      ctx.fillText('✶', x + 156, ry + 15);
    }
  });
}

function drawMinimap(ctx, race) {
  const mm = race.track.minimap;
  const size = mm.canvas.width;
  const x = VIEW.width - size - 22;
  const y = VIEW.height - size - 22;
  panel(ctx, x - 6, y - 6, size + 12, size + 12, 16);
  ctx.drawImage(mm.canvas, x, y);
  const place = (wx, wy) => [x + mm.offset + wx * mm.scale, y + mm.offset + wy * mm.scale];
  for (const box of race.items.boxes) {
    if (box.respawn > 0) continue;
    const [bx, by] = place(box.x, box.y);
    ctx.fillStyle = '#ffd34d';
    ctx.fillRect(bx - 1.5, by - 1.5, 3, 3);
  }
  for (const pr of race.items.projectiles) {
    const [px, py] = place(pr.x, pr.y);
    ctx.fillStyle = pr.kind === 'comet' ? '#7fd0ff' : '#ffd23a';
    ctx.beginPath();
    ctx.arc(px, py, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const k of [...race.karts].reverse()) {
    const [kx, ky] = place(k.x, k.y);
    const r = k === race.player ? 7 : 5;
    ctx.fillStyle = k.color;
    ctx.strokeStyle = k === race.player ? '#ffffff' : 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(kx, ky, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawSpeedometer(ctx, p) {
  const x = 22;
  const y = VIEW.height - 112;
  panel(ctx, x, y, 270, 90);
  const kmh = Math.round(Math.max(0, p.speed) * 0.32);
  outlinedText(ctx, `${kmh}`, x + 108, y + 60, 50, p.boostTime > 0 ? '#ffb13b' : '#ffffff', 'right');
  ctx.font = '800 16px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#c7d2ff';
  ctx.textAlign = 'left';
  ctx.fillText('KM/H', x + 114, y + 58);
  // Speed bar.
  const frac = Math.min(1, Math.max(0, p.speed) / KART.boostSpeed);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(x + 18, y + 70, 234, 8);
  ctx.fillStyle = p.boostTime > 0 ? '#ff7a1a' : '#5ad1ff';
  ctx.fillRect(x + 18, y + 70, 234 * frac, 8);
  // Drift charge pips.
  const tier = p.drifting ? driftTierOf(p.driftCharge) : -1;
  ctx.font = '800 13px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('DRIFT', x + 176, y + 26);
  DRIFT_TIERS.forEach((t, i) => {
    ctx.fillStyle = i <= tier ? t.color : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.roundRect(x + 176 + i * 26, y + 34, 22, 14, 4);
    ctx.fill();
  });
  if (tier >= 0) {
    ctx.fillStyle = DRIFT_TIERS[tier].color;
    ctx.fillText(DRIFT_TIERS[tier].label, x + 176, y + 64);
  }
}

function banner(ctx, text, color, size, y = VIEW.height * 0.4, sub = '', x = VIEW.width / 2) {
  ctx.save();
  outlinedText(ctx, text, x, y, size, color, 'center');
  if (sub) outlinedText(ctx, sub, x, y + size * 0.6, size * 0.32, '#ffffff', 'center', 800);
  ctx.restore();
}

function drawBanners(ctx, race, time, ui) {
  const p = race.player;
  if (race.phase === 'countdown') {
    const n = Math.ceil(race.countdown);
    if (n <= 3) banner(ctx, String(n), ['#7dff7a', '#ffd34d', '#ff5f5f'][n - 1], 150, VIEW.height * 0.47);
    outlinedText(ctx, 'Hold ↑ as the lights go green for a launch boost', VIEW.width / 2, VIEW.height - 40, 26, '#ffffff', 'center', 800);
    drawLights(ctx, n);
    return;
  }
  if (race.time < 1.0) banner(ctx, 'GO!', '#7dff7a', 170, VIEW.height * 0.45);
  if (p.finished) {
    const won = p.rank === 1;
    const x = ui.resultsShown ? 420 : VIEW.width / 2;
    banner(ctx, won ? 'YOU WIN!' : 'FINISH!', won ? '#ffd34d' : '#ffffff', ui.resultsShown ? 104 : 120, VIEW.height * 0.36, `${ordinal(p.rank)} place · ${formatTime(p.finishTime)}`, x);
    return;
  }
  if (p.lap === race.laps && time - (ui.finalLapAt ?? -10) < 2.2) banner(ctx, 'FINAL LAP!', '#ff7a5a', 86, VIEW.height * 0.32);
  if (p.wrongWay > 0.8) banner(ctx, 'WRONG WAY', '#ff5f5f', 70, VIEW.height * 0.32);
}

function drawLights(ctx, n) {
  const cx = VIEW.width / 2;
  panel(ctx, cx - 110, 150, 220, 70, 35);
  for (let i = 0; i < 3; i++) {
    const on = 3 - i >= n;
    ctx.fillStyle = on ? ['#ff5f5f', '#ffd34d', '#7dff7a'][i] : '#2a2f40';
    ctx.beginPath();
    ctx.arc(cx - 66 + i * 66, 185, 24, 0, Math.PI * 2);
    ctx.fill();
  }
}
