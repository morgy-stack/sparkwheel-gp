// Icons for the five items, drawn with canvas paths so they read at any size in the HUD slot.
export function drawItemIcon(ctx, item, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  if (item === 'pepper') {
    ctx.fillStyle = '#ff3b1f';
    ctx.beginPath();
    ctx.moveTo(-r * 0.6, -r * 0.35);
    ctx.quadraticCurveTo(r * 0.9, -r * 0.6, r * 0.65, r * 0.75);
    ctx.quadraticCurveTo(r * 0.1, r * 0.1, -r * 0.6, -r * 0.35);
    ctx.fill();
    ctx.fillStyle = '#3fae2a';
    ctx.fillRect(-r * 0.75, -r * 0.6, r * 0.35, r * 0.3);
    ctx.fillStyle = '#ffd23a';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(r * (0.25 + i * 0.25), r * 0.85);
      ctx.lineTo(r * (0.35 + i * 0.25), r * 1.0);
      ctx.lineTo(r * (0.15 + i * 0.25), r * 1.0);
      ctx.fill();
    }
  } else if (item === 'goo') {
    ctx.fillStyle = '#4fc22f';
    ctx.beginPath();
    for (let i = 0; i <= 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const rr = r * (0.7 + 0.18 * Math.sin(a * 4));
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr * 0.75 + r * 0.15);
    }
    ctx.fill();
    ctx.fillStyle = '#c8ffb0';
    ctx.beginPath();
    ctx.ellipse(-r * 0.25, -r * 0.05, r * 0.2, r * 0.1, -0.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (item === 'puck') {
    ctx.fillStyle = '#ffd23a';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b07a00';
    ctx.lineWidth = r * 0.12;
    ctx.stroke();
    ctx.fillStyle = '#5a3a00';
    ctx.beginPath();
    ctx.moveTo(r * 0.1, -r * 0.6);
    ctx.lineTo(-r * 0.3, r * 0.08);
    ctx.lineTo(0, r * 0.08);
    ctx.lineTo(-r * 0.1, r * 0.6);
    ctx.lineTo(r * 0.3, -r * 0.08);
    ctx.lineTo(0, -r * 0.08);
    ctx.fill();
  } else if (item === 'comet') {
    const g = ctx.createLinearGradient(-r, r, r * 0.3, -r * 0.3);
    g.addColorStop(0, 'rgba(90,184,255,0)');
    g.addColorStop(1, '#5ab8ff');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-r, r);
    ctx.lineTo(r * 0.05, -r * 0.45);
    ctx.lineTo(r * 0.45, -r * 0.05);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const rr = i % 2 ? r * 0.22 : r * 0.5;
      ctx.lineTo(r * 0.3 + Math.cos(a) * rr, -r * 0.3 + Math.sin(a) * rr);
    }
    ctx.fill();
  } else if (item === 'bubble') {
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r * 0.85);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.4, 'rgba(127,240,255,0.5)');
    g.addColorStop(1, 'rgba(60,200,255,0.9)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
