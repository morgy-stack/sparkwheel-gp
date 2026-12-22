// Arcade kart handling: throttle and top speed by surface, grip that lets the tail slide, drifts that
// charge a three-tier mini-turbo, boost, spin-outs that turn the kart exactly once, and bumps.
import { KART, DRIFT_TIERS } from './config.js';
import { angleDiff, clamp } from './rng.js';
import { WORLD_SIZE } from './trackBuilder.js';

export function createKart(index, driver, slot) {
  return {
    index,
    name: driver.name,
    color: driver.color,
    trim: driver.trim,
    x: slot.x,
    y: slot.y,
    heading: slot.heading,
    moveAngle: slot.heading,
    speed: 0,
    sampleIndex: slot.index,
    progress: slot.index - 10000,
    lap: 1,
    lapTimes: [],
    lapStart: 0,
    finished: false,
    finishTime: 0,
    rank: index + 1,
    topSpeedFactor: 1,
    drifting: false,
    driftDir: 0,
    driftCharge: 0,
    driftTier: -1,
    hop: 0,
    boostTime: 0,
    boostColor: '#ffa630',
    spinTime: 0,
    shieldTime: 0,
    item: null,
    rolling: 0,
    rollResult: null,
    surface: 'road',
    wrongWay: 0,
    steerVisual: 0,
  };
}

export function driftTierOf(charge) {
  let tier = -1;
  DRIFT_TIERS.forEach((t, i) => {
    if (charge >= t.charge) tier = i;
  });
  return tier;
}

function releaseDrift(k, events) {
  const tier = driftTierOf(k.driftCharge);
  if (tier >= 0) {
    k.boostTime = Math.max(k.boostTime, DRIFT_TIERS[tier].boost);
    k.boostColor = DRIFT_TIERS[tier].color;
    events.push({ type: 'miniturbo', kart: k, tier });
  }
  k.drifting = false;
  k.driftCharge = 0;
  k.driftTier = -1;
}

export function spinOut(k, events) {
  if (k.shieldTime > 0) {
    k.shieldTime = 0;
    events.push({ type: 'shieldpop', kart: k });
    return false;
  }
  if (k.spinTime > 0) return false;
  k.spinTime = KART.spinTime;
  k.drifting = false;
  k.driftCharge = 0;
  k.boostTime = 0;
  events.push({ type: 'spin', kart: k });
  return true;
}

export function updateKart(k, input, track, dt, events) {
  let { throttle, brake, steer, drift } = input;
  if (k.spinTime > 0) {
    k.spinTime = Math.max(0, k.spinTime - dt);
    throttle = brake = steer = 0;
    drift = false;
    k.speed *= 1 - 2.6 * dt;
  }
  k.shieldTime = Math.max(0, k.shieldTime - dt);
  k.hop = Math.max(0, k.hop - dt);
  k.surface = track.surfaceAt(k.x, k.y);

  if (k.surface === 'boost' && k.spinTime <= 0) {
    if (k.boostTime < 0.5) events.push({ type: 'boostpad', kart: k });
    k.boostTime = Math.max(k.boostTime, 1.0);
    k.boostColor = '#ffb13b';
  }

  let top = KART.maxSpeed * k.topSpeedFactor;
  if (k.surface === 'grass') top = KART.offroadMax;
  else if (k.surface === 'dirt') top = KART.dirtMax;
  if (k.boostTime > 0) {
    k.boostTime = Math.max(0, k.boostTime - dt);
    top = KART.boostSpeed;
    if (k.surface !== 'grass') k.speed += 700 * dt;
    else k.speed += 260 * dt;
  }

  if (throttle > 0) k.speed += KART.accel * throttle * dt * (k.speed < 0 ? 2 : 1);
  if (brake > 0) k.speed -= KART.brake * brake * dt;
  if (throttle <= 0 && brake <= 0) k.speed -= k.speed * KART.coastDrag * dt;
  if (k.speed > top) k.speed -= (k.speed - top) * (k.surface === 'grass' ? 3.2 : 2.2) * dt;
  k.speed = clamp(k.speed, -110, KART.boostSpeed + 40);

  // Drift: hop in with a direction, hold it through the bend, let go for the mini-turbo.
  if (drift && !k.drifting && Math.abs(steer) > 0.25 && k.speed > 170 && k.surface !== 'grass') {
    k.drifting = true;
    k.driftDir = Math.sign(steer);
    k.driftCharge = 0;
    k.hop = 0.16;
    events.push({ type: 'hop', kart: k });
  }
  if (k.drifting && (!drift || k.speed < 120 || k.surface === 'grass')) releaseDrift(k, events);

  const speedFactor = clamp(Math.abs(k.speed) / 130, 0, 1) * Math.sign(k.speed || 1);
  let turn;
  if (k.drifting) {
    const lean = steer * k.driftDir;
    turn = k.driftDir * KART.driftTurn * (1 + 0.65 * lean) * speedFactor;
    k.driftCharge += dt * (0.75 + 0.7 * Math.max(0, lean));
    const tier = driftTierOf(k.driftCharge);
    if (tier !== k.driftTier) {
      k.driftTier = tier;
      if (tier >= 0) events.push({ type: 'drifttier', kart: k, tier });
    }
  } else {
    turn = steer * KART.turnRate * speedFactor * (1 - 0.28 * clamp(k.speed / KART.maxSpeed, 0, 1));
  }
  k.steerVisual += (steer - k.steerVisual) * Math.min(1, dt * 10);
  k.heading += turn * dt;

  let grip = k.drifting ? KART.driftGrip : KART.grip;
  if (k.surface === 'grass') grip *= 0.7;
  k.moveAngle += angleDiff(k.heading, k.moveAngle) * Math.min(1, grip * dt);

  k.x += Math.cos(k.moveAngle) * k.speed * dt;
  k.y += Math.sin(k.moveAngle) * k.speed * dt;

  collideWithDecor(k, track, events);
  const lo = 70;
  const hi = WORLD_SIZE - 70;
  if (k.x < lo || k.x > hi || k.y < lo || k.y > hi) {
    k.x = clamp(k.x, lo, hi);
    k.y = clamp(k.y, lo, hi);
    k.speed *= 0.4;
  }
}

function collideWithDecor(k, track, events) {
  for (const d of track.obstaclesNear(k.x, k.y)) {
    const dx = k.x - d.x;
    const dy = k.y - d.y;
    const dist = Math.hypot(dx, dy);
    const min = d.radius + KART.radius;
    if (dist < min && dist > 0.001) {
      k.x = d.x + (dx / dist) * min;
      k.y = d.y + (dy / dist) * min;
      if (Math.abs(k.speed) > 90) events.push({ type: 'bump', kart: k });
      k.speed *= 0.35;
      k.drifting = false;
      k.driftCharge = 0;
    }
  }
}

export function resolveKartCollisions(karts, events) {
  const r2 = KART.radius * 2;
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i];
      const b = karts[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist >= r2 || dist < 0.001) continue;
      const push = (r2 - dist) / 2;
      const ux = dx / dist;
      const uy = dy / dist;
      a.x -= ux * push;
      a.y -= uy * push;
      b.x += ux * push;
      b.y += uy * push;
      // The kart behind gives up a little speed to the one it nudges; nobody is stopped dead.
      const aBehind = ux * Math.cos(a.moveAngle) + uy * Math.sin(a.moveAngle) > 0;
      const back = aBehind ? a : b;
      const front = aBehind ? b : a;
      if (back.speed > front.speed) {
        const share = (back.speed - front.speed) * 0.3;
        back.speed -= share;
        front.speed += share * 0.5;
      }
      if (push > 3) events.push({ type: 'bump', kart: a, other: b });
    }
  }
}
