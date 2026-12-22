// One race: the track, eight karts on the grid, the countdown, each fixed step of the simulation,
// and the final standings once the player crosses the line.
import { RACE, ROSTER, RIVAL_SKILL } from './config.js';
import { createRng } from './rng.js';
import { getTrack } from './trackBuilder.js';
import { createKart, updateKart, resolveKartCollisions } from './kartPhysics.js';
import { createRivalBrain, driveRival } from './rivalAI.js';
import { ItemSystem } from './items.js';
import { updateProgress, rankKarts } from './lapTracker.js';
import { Particles } from './particles.js';

export class Race {
  constructor(trackDef, { seed = 1, laps = RACE.laps } = {}) {
    this.def = trackDef;
    this.track = getTrack(trackDef);
    this.laps = laps;
    this.rng = createRng(seed);
    this.phase = 'countdown';
    this.countdown = RACE.countdown;
    this.time = 0;
    this.finishedAt = 0;
    this.events = [];
    this.playerAutopilot = false;

    const slots = [...Array(8).keys()].filter((s) => s !== RACE.playerSlot);
    this.karts = ROSTER.map((driver, i) => {
      const slot = this.track.grid[i === 0 ? RACE.playerSlot : slots[i - 1]];
      const k = createKart(i, driver, slot);
      k.progress = slot.index - this.track.length;
      return k;
    });
    this.player = this.karts[0];
    this.brains = this.karts.map((k, i) => createRivalBrain(this.rng, i === 0 ? 1.0 : RIVAL_SKILL[i]));
    this.items = new ItemSystem(this.track, this.rng);
    this.particles = new Particles(this.rng);
    this.order = rankKarts(this.karts);
  }

  step(dt, playerInput) {
    const events = [];
    this.events = events;
    if (this.phase === 'countdown') {
      const before = Math.ceil(this.countdown);
      this.countdown -= dt;
      if (Math.ceil(this.countdown) !== before && before <= 3) events.push({ type: 'beep', value: Math.ceil(this.countdown) });
      if (this.countdown <= 0) {
        this.phase = 'racing';
        events.push({ type: 'go' });
        // A throttle held as the lights go out gets a launch boost.
        if (playerInput && playerInput.throttle > 0 && this.countdown > -0.2) this.player.boostTime = 0.7;
      }
      this.particles.update(dt);
      return events;
    }

    this.time += dt;
    for (const k of this.karts) {
      const auto = k !== this.player || this.playerAutopilot || k.finished;
      const input = auto ? driveRival(k, this.brains[k.index], this, dt) : playerInput;
      updateKart(k, input, this.track, dt, events);
      if (input.useItem && k.item) this.items.use(k, this, events);
      updateProgress(k, this.track, this.laps, this.time, events, dt);
      k.slowFor = Math.abs(k.speed) < 45 && k.spinTime <= 0 ? (k.slowFor || 0) + dt : 0;
      if (auto && k.slowFor > 2.5) this.rescue(k, events);
      this.particles.emitKartEffects(k, dt);
    }
    resolveKartCollisions(this.karts, events);
    this.items.update(dt, this, events);
    for (const p of this.items.projectiles) {
      if (p.kind === 'comet') this.particles.emit(p.x, p.y, 10, 0, 0, 8, 0.35, 6, '#9fd8ff', 'flame');
    }
    for (const e of events) {
      if (e.type === 'boxbreak') this.particles.burst(e.x, e.y, 14, 14, ['#ff5f5f', '#ffd23a', '#5ad1ff', '#7dff7a', '#d66bff']);
      if (e.type === 'hit' || e.type === 'splat') this.particles.burst(e.x, e.y, 10, 18, e.type === 'splat' ? ['#6ee04a', '#a8ff7a'] : ['#ffffff', '#ffd23a', '#5ab8ff'], 220);
    }
    this.particles.update(dt);
    this.order = rankKarts(this.karts);

    if (this.phase === 'racing' && this.player.finished) {
      this.phase = 'finished';
      this.finishedAt = this.time;
    }
    return events;
  }

  // A stalled computer kart is set back on the centre line, facing the right way.
  rescue(k, events) {
    const p = this.track.center[k.sampleIndex];
    k.x = p.x;
    k.y = p.y;
    k.heading = k.moveAngle = p.heading;
    k.speed = 60;
    k.slowFor = 0;
    events.push({ type: 'rescue', kart: k });
  }

  // Standings for the results table: karts still racing get a projected time from their pace.
  standings() {
    return this.order.map((k) => {
      let time = k.finishTime;
      if (!k.finished) {
        const done = Math.max(0.05, k.progress / (this.track.length * this.laps));
        time = this.time / done;
      }
      const best = k.lapTimes.length ? Math.min(...k.lapTimes) : 0;
      return { kart: k, time, projected: !k.finished, best };
    });
  }
}
