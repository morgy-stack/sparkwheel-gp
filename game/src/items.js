// Item boxes and the five items: who gets what by race position (the back of the pack gets the
// comeback items), and the projectiles and hazards they leave on the track.
import { spinOut } from './kartPhysics.js';
import { angleDiff } from './rng.js';
import { WORLD_SIZE } from './trackBuilder.js';

export const ITEM_TYPES = {
  pepper: { name: 'Turbo Pepper', color: '#ff4a2a' },
  goo: { name: 'Goo Puddle', color: '#6ee04a' },
  puck: { name: 'Bolt Puck', color: '#ffd23a' },
  comet: { name: 'Seeker Comet', color: '#5ab8ff' },
  bubble: { name: 'Bubble Shield', color: '#7ff0ff' },
};
export const ITEM_ORDER = Object.keys(ITEM_TYPES);

// Weights per item, front of the pack to the back.
const ODDS = {
  front: { pepper: 1, goo: 5, puck: 4, comet: 0, bubble: 3 },
  middle: { pepper: 3, goo: 3, puck: 4, comet: 2, bubble: 2 },
  back: { pepper: 5, goo: 1, puck: 2, comet: 5, bubble: 1 },
};

export function rollItem(rng, rank, count) {
  const band = rank <= 2 ? ODDS.front : rank >= count - 2 ? ODDS.back : ODDS.middle;
  const total = ITEM_ORDER.reduce((s, k) => s + band[k], 0);
  let pick = rng() * total;
  for (const k of ITEM_ORDER) {
    pick -= band[k];
    if (pick <= 0) return k;
  }
  return 'pepper';
}

export class ItemSystem {
  constructor(track, rng) {
    this.track = track;
    this.rng = rng;
    this.boxes = track.itemBoxes.map((p) => ({ x: p.x, y: p.y, respawn: 0 }));
    this.projectiles = [];
    this.hazards = [];
  }

  update(dt, race, events) {
    const karts = race.karts;
    for (const box of this.boxes) {
      if (box.respawn > 0) {
        box.respawn -= dt;
        continue;
      }
      for (const k of karts) {
        if (Math.hypot(k.x - box.x, k.y - box.y) > 22) continue;
        box.respawn = 2.5;
        events.push({ type: 'boxbreak', kart: k, x: box.x, y: box.y });
        if (!k.item && k.rolling <= 0) {
          k.rolling = 0.9;
          k.rollResult = rollItem(this.rng, k.rank, karts.length);
        }
        break;
      }
    }
    for (const k of karts) {
      if (k.rolling > 0) {
        k.rolling -= dt;
        if (k.rolling <= 0) {
          k.item = k.rollResult;
          events.push({ type: 'itemready', kart: k });
        }
      }
    }
    this.updateProjectiles(dt, race, events);
    for (const h of this.hazards) {
      h.age += dt;
      for (const k of karts) {
        if (h.dead || (k === h.owner && h.age < 0.6)) continue;
        if (Math.hypot(k.x - h.x, k.y - h.y) < h.radius + 10) {
          spinOut(k, events);
          h.dead = true;
          events.push({ type: 'splat', kart: k, x: h.x, y: h.y });
        }
      }
    }
    this.hazards = this.hazards.filter((h) => !h.dead && h.age < 40);
  }

  updateProjectiles(dt, race, events) {
    for (const p of this.projectiles) {
      p.age += dt;
      if (p.kind === 'comet') {
        const t = p.target;
        if (t && !t.finished) {
          const want = Math.atan2(t.y - p.y, t.x - p.x);
          p.angle += Math.max(-4.5 * dt, Math.min(4.5 * dt, angleDiff(want, p.angle)));
        }
      }
      p.x += Math.cos(p.angle) * p.speed * dt;
      p.y += Math.sin(p.angle) * p.speed * dt;
      if (p.x < 80 || p.x > WORLD_SIZE - 80) p.angle = Math.PI - p.angle;
      if (p.y < 80 || p.y > WORLD_SIZE - 80) p.angle = -p.angle;
      if (p.kind === 'puck') {
        for (const d of this.track.obstaclesNear(p.x, p.y)) {
          if (Math.hypot(p.x - d.x, p.y - d.y) < d.radius + 6) p.dead = true;
        }
      }
      for (const k of race.karts) {
        if (p.dead || (k === p.owner && p.age < 0.5)) continue;
        if (Math.hypot(k.x - p.x, k.y - p.y) < 18) {
          spinOut(k, events);
          p.dead = true;
          events.push({ type: 'hit', kart: k, by: p.owner, x: p.x, y: p.y, kind: p.kind });
        }
      }
      if (p.age > (p.kind === 'comet' ? 7 : 3.2)) p.dead = true;
    }
    this.projectiles = this.projectiles.filter((p) => !p.dead);
  }

  use(k, race, events) {
    const item = k.item;
    if (!item || k.spinTime > 0) return;
    k.item = null;
    const c = Math.cos(k.heading);
    const s = Math.sin(k.heading);
    if (item === 'pepper') {
      k.boostTime = Math.max(k.boostTime, 1.5);
      k.boostColor = '#ff5a2a';
    } else if (item === 'bubble') {
      k.shieldTime = 9;
    } else if (item === 'goo') {
      this.hazards.push({ x: k.x - c * 30, y: k.y - s * 30, radius: 20, age: 0, owner: k });
    } else if (item === 'puck') {
      this.projectiles.push({ kind: 'puck', x: k.x + c * 24, y: k.y + s * 24, angle: k.heading, speed: Math.max(660, k.speed + 320), age: 0, owner: k });
    } else if (item === 'comet') {
      const ahead = race.karts.find((o) => o.rank === k.rank - 1) || race.karts.find((o) => o.rank === 1 && o !== k);
      this.projectiles.push({ kind: 'comet', x: k.x + c * 24, y: k.y + s * 24, angle: k.heading, speed: 620, age: 0, owner: k, target: ahead });
    }
    events.push({ type: 'useitem', kart: k, item });
  }
}
