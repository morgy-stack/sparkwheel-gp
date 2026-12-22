// Title screen with track cards and controls, the results table after the finish, and the pause card.
// Each returns the clickable regions it drew so the mouse can use them.
import { VIEW } from './config.js';
import { ordinal, formatTime } from './lapTracker.js';

function card(ctx, x, y, w, h, r, fill, stroke) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 800, italic = false) {
  ctx.font = `${italic ? 'italic ' : ''}${weight} ${size}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function drawLogo(ctx, cx, y, scale = 1) {
  ctx.save();
  ctx.translate(cx, y);
  ctx.scale(scale, scale);
  ctx.rotate(-0.04);
  ctx.font = 'italic 900 96px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 18;
  ctx.strokeStyle = '#1a1033';
  ctx.strokeText('SPARKWHEEL', 0, 0);
  const g = ctx.createLinearGradient(0, -80, 0, 10);
  g.addColorStop(0, '#fff3a0');
  g.addColorStop(0.5, '#ffb13b');
  g.addColorStop(1, '#ff5a2a');
  ctx.fillStyle = g;
  ctx.fillText('SPARKWHEEL', 0, 0);
  ctx.font = 'italic 900 54px "Trebuchet MS", sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeText('GRAND PRIX', 0, 56);
  ctx.fillStyle = '#5ad1ff';
  ctx.fillText('GRAND PRIX', 0, 56);
  ctx.restore();
}

export function drawTitle(ctx, tracks, selected, time, mouse) {
  ctx.fillStyle = 'rgba(10,8,30,0.35)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawLogo(ctx, VIEW.width / 2, 150 + Math.sin(time * 2) * 4);
  text(ctx, 'Choose a circuit', VIEW.width / 2, 250, 26, '#ffffff', 'center', 800);
  const regions = [];
  const w = 330;
  const gap = 26;
  const x0 = VIEW.width / 2 - (w * 3 + gap * 2) / 2;
  tracks.forEach((t, i) => {
    const x = x0 + i * (w + gap);
    const y = 272;
    const hover = mouse && mouse.x > x && mouse.x < x + w && mouse.y > y && mouse.y < y + 190;
    const sel = i === selected;
    card(ctx, x, y, w, 190, 18, sel ? 'rgba(255,211,77,0.92)' : 'rgba(14,18,40,0.82)', hover || sel ? '#ffffff' : 'rgba(255,255,255,0.25)');
    const mm = t.minimap.canvas;
    ctx.drawImage(mm, x + 12, y + 14, 110, 110);
    text(ctx, t.name, x + 132, y + 48, 24, sel ? '#1a1033' : '#ffffff', 'left', 900, true);
    ctx.font = '600 15px "Trebuchet MS", sans-serif';
    ctx.fillStyle = sel ? '#2a1f44' : '#c7d2ff';
    wrap(ctx, t.blurb, x + 132, y + 74, w - 146, 19);
    text(ctx, `${i + 1}`, x + w - 18, y + 176, 28, sel ? '#1a1033' : 'rgba(255,255,255,0.4)', 'right', 900, true);
    text(ctx, '3 LAPS · 8 KARTS', x + 16, y + 170, 15, sel ? '#1a1033' : '#ffd34d', 'left', 800);
    regions.push({ x, y, w, h: 190, action: 'select', index: i });
  });
  const bx = VIEW.width / 2 - 150;
  const by = 490;
  const pulse = 0.85 + Math.sin(time * 5) * 0.15;
  card(ctx, bx, by, 300, 64, 32, `rgba(255,90,42,${pulse})`, '#ffffff');
  text(ctx, 'START RACE ▶', VIEW.width / 2, by + 42, 30, '#ffffff', 'center', 900, true);
  regions.push({ x: bx, y: by, w: 300, h: 64, action: 'start' });
  card(ctx, VIEW.width / 2 - 430, 580, 860, 110, 18, 'rgba(14,18,40,0.78)');
  const controls = [
    ['↑ / W', 'Accelerate'],
    ['↓ / S', 'Brake'],
    ['← → / A D', 'Steer (or mouse)'],
    ['SHIFT / Right-click', 'Hop & drift'],
    ['SPACE / Left-click', 'Use item'],
    ['P / ESC', 'Pause'],
  ];
  controls.forEach(([k, v], i) => {
    const cx = VIEW.width / 2 - 410 + (i % 3) * 285;
    const cy = 618 + Math.floor(i / 3) * 40;
    text(ctx, k, cx, cy, 17, '#ffd34d', 'left', 900);
    text(ctx, v, cx + 150, cy, 16, '#ffffff', 'left', 600);
  });
  text(ctx, 'Hold a drift through a bend: blue → orange → purple sparks, release for a mini-turbo.', VIEW.width / 2, 712, 14, 'rgba(255,255,255,0.8)', 'center', 600);
  return regions;
}

function wrap(ctx, str, x, y, maxW, lh) {
  let line = '';
  for (const word of str.split(' ')) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y);
      line = word;
      y += lh;
    } else line = test;
  }
  ctx.fillText(line, x, y);
}

export function drawResults(ctx, race, time, opts = {}) {
  const rows = race.standings();
  const w = opts.compact ? 470 : 620;
  const x = opts.compact ? VIEW.width - w - 40 : VIEW.width / 2 - w / 2;
  const y = opts.compact ? 150 : 110;
  const h = 96 + rows.length * 46 + (opts.compact ? 10 : 70);
  card(ctx, x, y, w, h, 22, 'rgba(12,14,34,0.86)', 'rgba(255,255,255,0.3)');
  text(ctx, `${race.track.name.toUpperCase()} · RESULTS`, x + 28, y + 50, 26, '#ffd34d', 'left', 900, true);
  rows.forEach((r, i) => {
    const ry = y + 76 + i * 46;
    const you = r.kart === race.player;
    if (you) card(ctx, x + 14, ry, w - 28, 42, 10, 'rgba(255,211,77,0.28)');
    const medal = ['#ffd34d', '#dfe6f0', '#ff9b54'][i];
    if (medal) {
      ctx.fillStyle = medal;
      ctx.beginPath();
      ctx.arc(x + 46, ry + 21, 15, 0, Math.PI * 2);
      ctx.fill();
    }
    text(ctx, ordinal(i + 1), x + 46, ry + 28, 17, medal ? '#1a1033' : '#c7d2ff', 'center', 900);
    ctx.fillStyle = r.kart.color;
    ctx.beginPath();
    ctx.roundRect(x + 76, ry + 12, 28, 18, 5);
    ctx.fill();
    text(ctx, you ? `${r.kart.name} (YOU)` : r.kart.name, x + 116, ry + 28, 20, '#ffffff', 'left', you ? 900 : 700);
    text(ctx, `${r.projected ? '~' : ''}${formatTime(r.time)}`, x + w - 30, ry + 28, 20, r.projected ? '#9aa3c7' : '#ffffff', 'right', 800);
    if (!opts.compact && r.best) text(ctx, `best ${formatTime(r.best)}`, x + w - 170, ry + 28, 15, '#7dff7a', 'right', 600);
  });
  const regions = [];
  if (!opts.compact) {
    const by = y + h - 60;
    card(ctx, x + 40, by, 250, 46, 23, '#ff5a2a', '#fff');
    text(ctx, 'RACE AGAIN (R)', x + 165, by + 31, 20, '#fff', 'center', 900);
    card(ctx, x + w - 290, by, 250, 46, 23, '#2f7fff', '#fff');
    text(ctx, 'NEXT CIRCUIT (N)', x + w - 165, by + 31, 20, '#fff', 'center', 900);
    regions.push({ x: x + 40, y: by, w: 250, h: 46, action: 'retry' }, { x: x + w - 290, y: by, w: 250, h: 46, action: 'next' });
  }
  return regions;
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(8,8,24,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  card(ctx, VIEW.width / 2 - 220, 230, 440, 230, 24, 'rgba(14,18,40,0.92)', '#fff');
  text(ctx, 'PAUSED', VIEW.width / 2, 300, 56, '#ffd34d', 'center', 900, true);
  text(ctx, 'P / ESC  resume', VIEW.width / 2, 350, 22, '#fff', 'center', 700);
  text(ctx, 'R  restart race', VIEW.width / 2, 385, 22, '#fff', 'center', 700);
  text(ctx, 'Q  quit to title', VIEW.width / 2, 420, 22, '#fff', 'center', 700);
}
