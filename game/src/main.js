// Sparkwheel GP: boots the canvas, runs the fixed-step game loop and the screen flow
// title → countdown → race → results, with pause, restart and the next circuit.
import { VIEW, RACE } from './config.js';
import { TRACKS } from './trackData.js';
import { getTrack } from './trackBuilder.js';
import { Race } from './race.js';
import { createCamera, followKart, aimCamera, victoryCamera } from './camera.js';
import { GroundRenderer } from './groundRenderer.js';
import { drawScene } from './sceneRenderer.js';
import { drawHud } from './hud.js';
import { drawSpeedLines } from './screenEffects.js';
import { drawTitle, drawResults, drawPause } from './menus.js';
import { Input } from './input.js';
import { SoundBoard } from './audio.js';
import { stageShot } from './shotDirector.js';

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    canvas.width = VIEW.width;
    canvas.height = VIEW.height;
    this.ctx = canvas.getContext('2d');
    this.ground = new GroundRenderer();
    this.camera = createCamera();
    this.input = new Input(canvas);
    this.sound = new SoundBoard();
    this.selected = 0;
    this.regions = [];
    this.ui = {};
    this.clock = 0;
    this.toTitle();
    window.addEventListener('keydown', () => this.sound.unlock());
    window.addEventListener('mousedown', () => this.sound.unlock());
  }

  toTitle() {
    this.screen = 'title';
    this.attract = new Race(TRACKS[this.selected], { seed: 99 });
    this.attract.playerAutopilot = true;
    this.attract.phase = 'racing';
    this.attract.countdown = 0;
  }

  startRace(index) {
    this.selected = index;
    this.race = new Race(TRACKS[index], { seed: 1 + Math.floor(Math.random() * 1e6) });
    this.screen = 'race';
    this.ui = {};
    followKart(this.camera, this.race.player, 0);
  }

  update(dt) {
    const input = this.input;
    this.clock += dt;
    if (input.wasPressed('KeyM')) this.sound.toggleMute();

    if (this.screen === 'title') {
      for (let i = 0; i < TRACKS.length; i++) {
        if (input.wasPressed(`Digit${i + 1}`)) this.selectTrack(i);
      }
      if (input.wasPressed('ArrowLeft', 'KeyA')) this.selectTrack((this.selected + TRACKS.length - 1) % TRACKS.length);
      if (input.wasPressed('ArrowRight', 'KeyD')) this.selectTrack((this.selected + 1) % TRACKS.length);
      if (input.wasPressed('Enter', 'Space')) this.startRace(this.selected);
      this.handleClicks();
      this.attract.step(dt, null);
      return;
    }

    if (this.screen === 'paused') {
      if (input.wasPressed('KeyP', 'Escape')) this.screen = 'race';
      if (input.wasPressed('KeyR')) this.startRace(this.selected);
      if (input.wasPressed('KeyQ')) this.toTitle();
      return;
    }

    if (this.screen === 'race' || this.screen === 'results') {
      if (this.screen === 'race' && input.wasPressed('KeyP', 'Escape')) {
        this.screen = 'paused';
        return;
      }
      const controls = input.kartControls();
      if (this.screen === 'results') controls.useItem = false;
      const events = this.race.step(dt, controls);
      for (const e of events) {
        this.sound.play(e, this.race.player);
        if (e.type === 'lap' && e.kart === this.race.player && e.lap === this.race.laps) this.ui.finalLapAt = this.race.time;
      }
      if (this.race.phase === 'finished' && this.screen === 'race' && this.race.time - this.race.finishedAt > 2.5) this.screen = 'results';
      if (this.screen === 'results') {
        if (input.wasPressed('KeyR', 'Enter')) this.startRace(this.selected);
        else if (input.wasPressed('KeyN')) this.startRace((this.selected + 1) % TRACKS.length);
        else if (input.wasPressed('Escape', 'KeyQ')) this.toTitle();
        else this.handleClicks();
      }
      if (this.race.phase === 'finished') victoryCamera(this.camera, this.race.player, this.race.time - this.race.finishedAt);
      else followKart(this.camera, this.race.player, dt);
    }
  }

  selectTrack(i) {
    if (i === this.selected) return;
    this.selected = i;
    this.toTitle();
  }

  handleClicks() {
    const m = this.input.mouse;
    if (!m.clicked) return;
    for (const r of this.regions) {
      if (m.x < r.x || m.x > r.x + r.w || m.y < r.y || m.y > r.y + r.h) continue;
      if (r.action === 'select') this.selectTrack(r.index);
      if (r.action === 'start') this.startRace(this.selected);
      if (r.action === 'retry') this.startRace(this.selected);
      if (r.action === 'next') this.startRace((this.selected + 1) % TRACKS.length);
    }
  }

  render() {
    const ctx = this.ctx;
    if (this.screen === 'title') {
      const race = this.attract;
      const leader = race.order[0];
      const orbit = this.clock * 0.15;
      aimCamera(this.camera, leader.x - Math.cos(orbit) * 260, leader.y - Math.sin(orbit) * 260, 120, orbit, 0.3);
      this.renderWorld(race, { nameTags: false });
      this.regions = drawTitle(ctx, TRACKS.map(getTrack), this.selected, this.clock, this.input.mouse);
      this.sound.music(false);
      return;
    }
    const race = this.race;
    this.renderWorld(race);
    drawHud(ctx, race, race.time, this.ui);
    this.regions = [];
    if (this.screen === 'results') this.regions = drawResults(ctx, race, race.time);
    this.ui.resultsShown = this.screen === 'results';
    if (this.screen === 'paused') drawPause(ctx);
    this.sound.engineFor(race.player, race.phase !== 'countdown');
    this.sound.music(this.screen === 'race');
  }

  renderWorld(race, options) {
    this.ground.setTrack(race.track);
    this.ground.render(this.ctx, this.camera);
    drawScene(this.ctx, this.camera, race, race.time + race.countdown, options);
    if (options?.nameTags !== false) drawSpeedLines(this.ctx, race.player, race.time);
  }

  run() {
    let last = performance.now();
    let acc = 0;
    const frame = (now) => {
      acc += Math.min(0.1, (now - last) / 1000);
      last = now;
      while (acc >= RACE.step) {
        this.update(RACE.step);
        this.input.endFrame();
        acc -= RACE.step;
      }
      this.render();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  renderShot(name) {
    if (name === 'title') {
      this.attract.step(RACE.step, null);
      for (let i = 0; i < 600; i++) this.attract.step(RACE.step, null);
      this.clock = 3.3;
      this.render();
      return;
    }
    const shot = stageShot(name);
    this.race = shot.race;
    this.screen = 'race';
    if (shot.race.phase === 'finished') victoryCamera(this.camera, shot.race.player, shot.race.time - shot.race.finishedAt);
    else followKart(this.camera, shot.race.player, 0, shot.camera);
    this.renderWorld(shot.race);
    drawHud(this.ctx, shot.race, shot.race.time, shot.ui);
    if (shot.results) drawResults(this.ctx, shot.race, shot.race.time, { compact: true });
  }
}

const canvas = document.getElementById('game');
const game = new Game(canvas);
const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  game.renderShot(shot);
  document.body.dataset.ready = '1';
} else {
  const demo = new URLSearchParams(location.search).get('demo');
  if (demo !== null) {
    game.startRace(Number(demo) || 0);
    game.race.playerAutopilot = true;
  }
  game.run();
}
