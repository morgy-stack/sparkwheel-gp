// Full-screen effects drawn over the world and under the HUD: speed lines that rush in from the
// screen edges while the player's kart is boosting, tinted by the boost's colour.
import { VIEW } from './config.js';

const LINE_COUNT = 46;

function hash(n) {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

export function drawSpeedLines(ctx, kart, time) {
  if (!kart || kart.boostTime <= 0 || kart.finished) return;
  const strength = Math.min(1, kart.boostTime / 0.6);
  const cx = VIEW.width / 2;
  const cy = VIEW.height * 0.42;
  const reach = Math.hypot(VIEW.width, VIEW.height) * 0.62;
  const frame = Math.floor(time * 30);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (let i = 0; i < LINE_COUNT; i++) {
    const seed = i * 13 + frame * 7;
    const angle = (i / LINE_COUNT) * Math.PI * 2 + hash(seed) * 0.12;
    const inner = reach * (0.52 + hash(seed + 1) * 0.25);
    const outer = reach * (0.95 + hash(seed + 2) * 0.2);
    const ca = Math.cos(angle);
    const sa = Math.sin(angle) * 0.7;
    ctx.globalAlpha = strength * (0.18 + hash(seed + 3) * 0.3);
    ctx.strokeStyle = i % 3 ? '#ffffff' : kart.boostColor || '#fff2b0';
    ctx.lineWidth = 1.5 + hash(seed + 4) * 3.5;
    ctx.beginPath();
    ctx.moveTo(cx + ca * inner, cy + sa * inner);
    ctx.lineTo(cx + ca * outer, cy + sa * outer);
    ctx.stroke();
  }
  ctx.restore();
}
