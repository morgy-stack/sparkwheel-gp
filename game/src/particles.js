// World-space particles: drift sparks coloured by mini-turbo tier, boost flames, dust off the road,
// confetti from broken item boxes and the comet's trail.
const MAX_PARTICLES = 700;

export class Particles {
  constructor(rng) {
    this.rng = rng;
    this.list = [];
  }

  emit(x, y, z, vx, vy, vz, life, size, color, kind = 'spark') {
    if (this.list.length >= MAX_PARTICLES) this.list.shift();
    this.list.push({ x, y, z, vx, vy, vz, life, maxLife: life, size, color, kind });
  }

  emitKartEffects(k, dt) {
    const r = this.rng;
    const c = Math.cos(k.heading);
    const s = Math.sin(k.heading);
    const rx = -s;
    const ry = c;
    if (k.drifting && k.driftTier >= 0) {
      const color = ['#5ad1ff', '#ffa630', '#d66bff'][k.driftTier];
      for (const side of [-1, 1]) {
        if (r() > 0.75) continue;
        const wx = k.x - c * 11 + rx * side * 9;
        const wy = k.y - s * 11 + ry * side * 9;
        this.emit(wx, wy, 2, (-c + (r() - 0.5) * 1.6) * 90 + rx * side * 40, (-s + (r() - 0.5) * 1.6) * 90 + ry * side * 40, 40 + r() * 60, 0.25 + r() * 0.2, 2.2, color, 'spark');
      }
    } else if (k.drifting && r() < 0.5) {
      this.emit(k.x - c * 12, k.y - s * 12, 2, -c * 30, -s * 30, 20, 0.4, 5, 'rgba(230,230,230,0.6)', 'smoke');
    }
    if (k.boostTime > 0) {
      for (let i = 0; i < 2; i++) {
        this.emit(k.x - c * 15 + (r() - 0.5) * 6 * rx, k.y - s * 15 + (r() - 0.5) * 6 * ry, 6 + r() * 2, -c * 120 + (r() - 0.5) * 40, -s * 120 + (r() - 0.5) * 40, 10 + r() * 20, 0.22, 5 + r() * 3, i ? k.boostColor : '#fff2b0', 'flame');
      }
    }
    if ((k.surface === 'grass' || k.surface === 'dirt') && Math.abs(k.speed) > 80 && r() < 0.6) {
      this.emit(k.x - c * 12, k.y - s * 12, 2, -c * 40 + (r() - 0.5) * 50, -s * 40 + (r() - 0.5) * 50, 30, 0.6, 6, 'rgba(160,130,90,0.55)', 'smoke');
    }
  }

  burst(x, y, z, count, colors, speed = 160) {
    const r = this.rng;
    for (let i = 0; i < count; i++) {
      const a = r() * Math.PI * 2;
      const v = speed * (0.4 + r() * 0.8);
      this.emit(x, y, z, Math.cos(a) * v, Math.sin(a) * v, 80 + r() * 140, 0.6 + r() * 0.5, 2.5 + r() * 2, colors[i % colors.length], 'confetti');
    }
  }

  update(dt) {
    for (const p of this.list) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.kind === 'smoke') {
        p.size += dt * 14;
        p.vz *= 0.95;
      } else if (p.kind === 'flame') {
        p.size *= 1 - dt * 2;
      } else {
        p.vz -= 420 * dt;
        if (p.z < 0) {
          p.z = 0;
          p.vz *= -0.3;
          p.vx *= 0.6;
          p.vy *= 0.6;
        }
      }
    }
    this.list = this.list.filter((p) => p.life > 0);
  }
}
