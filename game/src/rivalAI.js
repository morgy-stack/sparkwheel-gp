// Rival drivers: follow the racing line with a personal lane bias, drift through long bends, dodge
// goo, fire items when a target lines up, and rubber-band gently toward the player.
import { angleDiff, clamp } from './rng.js';

export function createRivalBrain(rng, skill) {
  return {
    skill,
    laneBias: (rng() - 0.5) * 34,
    itemWait: 0.6 + rng() * 2.2,
    holdTimer: 0,
    wobble: rng() * 10,
  };
}

function curvatureAhead(track, from, span) {
  let sum = 0;
  for (let k = 4; k < span; k++) sum += track.center[(from + k) % track.length].curve;
  return sum / (span - 4);
}

export function driveRival(k, brain, race, dt) {
  const track = race.track;
  brain.wobble += dt;
  const look = 9 + Math.floor(Math.max(0, k.speed) / 55);
  const target = track.racingPoint(k.sampleIndex + look, brain.laneBias + Math.sin(brain.wobble * 0.7) * 8);

  // Dodge goo lying near the line ahead.
  let dodge = 0;
  for (const h of race.items.hazards) {
    const dx = h.x - k.x;
    const dy = h.y - k.y;
    const ahead = dx * Math.cos(k.heading) + dy * Math.sin(k.heading);
    const side = -dx * Math.sin(k.heading) + dy * Math.cos(k.heading);
    if (ahead > 0 && ahead < 140 && Math.abs(side) < 30) dodge = side > 0 ? -0.8 : 0.8;
  }

  const want = Math.atan2(target.y - k.y, target.x - k.x);
  const diff = angleDiff(want, k.moveAngle);
  const steer = clamp(diff * 2.6 + dodge, -1, 1);
  const bend = curvatureAhead(track, k.sampleIndex, 22);
  const drift = Math.abs(bend) > 0.0028 && k.speed > 230 && Math.sign(bend) === Math.sign(steer || bend);

  // Rubber band: a little slower when far ahead of the player, a little faster when far behind.
  const player = race.player;
  const gap = (k.progress - player.progress) / track.length;
  const band = player.finished ? 1 : clamp(1 - gap * 0.12, 0.93, 1.06);
  k.topSpeedFactor = brain.skill * band;

  let useItem = false;
  if (k.item) {
    brain.holdTimer += dt;
    if (brain.holdTimer > brain.itemWait) {
      useItem = wantsToUse(k, race);
      if (brain.holdTimer > brain.itemWait + 6) useItem = true;
    }
  } else brain.holdTimer = 0;

  return { throttle: 1, brake: Math.abs(diff) > 1.1 ? 0.5 : 0, steer, drift: k.drifting ? drift || Math.abs(bend) > 0.0018 : drift, useItem };
}

function wantsToUse(k, race) {
  if (k.item === 'pepper' || k.item === 'bubble' || k.item === 'comet') return true;
  if (k.item === 'goo') return race.karts.some((o) => o !== k && o.rank === k.rank + 1 && Math.hypot(o.x - k.x, o.y - k.y) < 220);
  if (k.item === 'puck') {
    return race.karts.some((o) => {
      if (o === k) return false;
      const dx = o.x - k.x;
      const dy = o.y - k.y;
      const ahead = dx * Math.cos(k.heading) + dy * Math.sin(k.heading);
      const side = Math.abs(-dx * Math.sin(k.heading) + dy * Math.cos(k.heading));
      return ahead > 30 && ahead < 420 && side < 26;
    });
  }
  return false;
}
