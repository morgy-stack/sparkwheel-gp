// Screenshot scenes (?shot=cover|grid|chaos|finish): each sets up a real race in the game's own
// simulation, places karts on a chosen stretch, runs the simulation for a moment so drifts, sparks,
// items and banners are live, and hands the frame to the normal renderer.
import { RACE } from './config.js';
import { TRACKS } from './trackData.js';
import { Race } from './race.js';
import { driveRival } from './rivalAI.js';
import { rankKarts } from './lapTracker.js';

function place(race, k, index, lateral, lapsDone, speed = 330) {
  const t = race.track;
  const n = t.length;
  const i = ((index % n) + n) % n;
  const p = t.center[i];
  k.x = p.x + p.nx * lateral;
  k.y = p.y + p.ny * lateral;
  k.heading = k.moveAngle = p.heading;
  k.sampleIndex = i;
  k.progress = lapsDone * n + i;
  k.lap = lapsDone + 1;
  k.lapTimes = Array.from({ length: lapsDone }, (_, j) => 26.4 + j * 0.7 + k.index * 0.35);
  k.lapStart = k.lapTimes.reduce((a, b) => a + b, 0);
  k.speed = speed;
}

function startRacing(race, clock) {
  race.phase = 'racing';
  race.countdown = 0;
  race.time = clock;
}

function run(race, seconds, playerControl) {
  const steps = Math.round(seconds / RACE.step);
  for (let s = 0; s < steps; s++) {
    const input = playerControl ? playerControl(race) : null;
    race.step(RACE.step, input);
  }
}

// Player follows the racing line but holds the drift button through the bend.
function driftingPlayer(dir) {
  return (race) => {
    const base = driveRival(race.player, race.brains[0], race, RACE.step);
    return { ...base, steer: race.player.drifting ? Math.max(-1, Math.min(1, base.steer)) : dir, drift: true, useItem: false };
  };
}

// A whole race with every kart on autopilot, run to the finish: an end-to-end check of the simulation.
function fullRace(trackIndex) {
  const race = new Race(TRACKS[trackIndex], { seed: 21 + trackIndex });
  race.playerAutopilot = true;
  run(race, RACE.countdown + 0.1);
  let guard = 0;
  while (race.phase !== 'finished' && guard++ < 60 * 400) race.step(RACE.step, null);
  run(race, 0.4);
  const hits = race.karts.map((k) => `${k.name}:${k.lapTimes.map((t) => t.toFixed(1)).join('/')}`).join(' ');
  document.title = `fullrace ${TRACKS[trackIndex].name} t=${race.time.toFixed(1)} phase=${race.phase} ${hits}`;
  return { race, camera: {}, ui: { resultsShown: true }, results: true };
}

export function stageShot(name) {
  if (name.startsWith('fullrace')) return fullRace(Number(name.slice(8)) || 0);
  if (name === 'grid') {
    const race = new Race(TRACKS[0], { seed: 3 });
    run(race, RACE.countdown - 1.55, () => ({ throttle: 0, brake: 0, steer: 0, drift: false, useItem: false }));
    return { race, camera: { behind: 126, height: 56, pitch: 0.22 }, ui: {} };
  }

  if (name === 'chaos') {
    const race = new Race(TRACKS[1], { seed: 11 });
    const t = race.track;
    startRacing(race, 61.2);
    const row = t.itemBoxes[4].index;
    const base = row - 34;
    const [p, tansy, quill, odette, bram, suki, fennel, marlo] = race.karts;
    place(race, p, base, -8, 2, 340);
    place(race, tansy, base + 30, 22, 2);
    place(race, quill, base + 16, -40, 2);
    place(race, odette, base + 52, -20, 2);
    place(race, bram, base - 9, 42, 2);
    place(race, suki, base - 30, 0, 2);
    place(race, fennel, base + 80, 30, 2);
    place(race, marlo, base - 60, -30, 2);
    rankKarts(race.karts);
    p.shieldTime = 6;
    p.item = null;
    p.rolling = 0.5;
    p.rollResult = 'comet';
    race.playerAutopilot = true;
    race.brains.forEach((b) => (b.itemWait = 99));
    // A seeker comet from Bram hunts the kart ahead; Quill has just been hit by a puck.
    bram.item = 'comet';
    race.items.use(bram, race, []);
    const c = t.center[(base + 24) % t.length];
    race.items.hazards.push({ x: c.x + c.nx * 30, y: c.y + c.ny * 30, radius: 20, age: 5, owner: odette });
    run(race, 0.25);
    tansy.item = 'puck';
    race.items.use(tansy, race, []);
    quill.spinTime = 0.55;
    // The player has just eaten a Turbo Pepper: boost flames and speed lines.
    p.boostTime = 1.4;
    p.boostColor = '#ff5a2a';
    run(race, 0.3);
    return { race, camera: { behind: 124, height: 56, pitch: 0.22 }, ui: { finalLapAt: race.time - 0.5 } };
  }

  if (name === 'finish') {
    const race = new Race(TRACKS[2], { seed: 5 });
    startRacing(race, 79.4);
    const n = race.track.length;
    const [p, ...rest] = race.karts;
    place(race, p, n - 9, 4, 2, 360);
    const offsets = [[-6, 42], [-11, -36], [-19, 12], [-27, -30], [-36, 34], [-46, 0], [-58, -24]];
    rest.forEach((k, i) => place(race, k, n - 9 + offsets[i][0], offsets[i][1], 2, 340));
    rankKarts(race.karts);
    p.boostTime = 1.2;
    p.boostColor = '#d66bff';
    race.playerAutopilot = true;
    run(race, 0.62);
    return { race, camera: {}, ui: { resultsShown: true }, results: true };
  }

  // cover: mid-race on Sunpetal Bay, lap 2, drifting through a bend into an item row with rivals around.
  const race = new Race(TRACKS[0], { seed: 7 });
  const t = race.track;
  startRacing(race, 38.6);
  let base = t.itemBoxes[4].index - 36;
  let dir = 1;
  let best = 0;
  for (let b = t.itemBoxes[4].index - 110; b < t.itemBoxes[4].index - 30; b++) {
    let sum = 0;
    for (let k = 0; k < 24; k++) sum += t.center[(b + k + t.length) % t.length].curve;
    if (Math.abs(sum) > best) {
      best = Math.abs(sum);
      base = b;
      dir = Math.sign(sum);
    }
  }
  const [p, tansy, quill, odette, bram, suki, fennel, marlo] = race.karts;
  place(race, p, base, -18, 1, 345);
  place(race, tansy, base + 9, 30, 1);
  place(race, quill, base + 12, -48, 1);
  place(race, odette, base + 22, -12, 1);
  place(race, bram, base + 40, 36, 1);
  place(race, suki, base - 26, 10, 1);
  place(race, fennel, base + 70, 0, 1);
  place(race, marlo, base - 40, -20, 1);
  rankKarts(race.karts);
  p.item = 'comet';
  race.brains.forEach((b) => (b.itemWait = 99));
  p.drifting = true;
  p.driftDir = dir;
  p.driftCharge = 2.0;
  run(race, 0.55, driftingPlayer(dir));
  odette.item = 'goo';
  race.items.use(odette, race, []);
  // Tansy fires a bolt puck up the road and Quill, just ahead, is already spinning from one.
  tansy.item = 'puck';
  race.items.use(tansy, race, []);
  quill.spinTime = 0.5;
  run(race, 0.2, driftingPlayer(dir));
  return { race, camera: { behind: 116, height: 50, pitch: 0.2 }, ui: {} };
}
