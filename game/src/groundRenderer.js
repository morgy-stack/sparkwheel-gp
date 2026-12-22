// Mode-7 ground and sky: each screen row below the horizon is a ray cast onto the flat track, sampled
// from the painted ground texture and faded into distance fog; above it, a sky gradient with a
// ring of clouds and hills that turns with the camera.
import { VIEW, FOCAL, CAMERA } from './config.js';
import { horizonY } from './camera.js';

const pack = (r, g, b) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;

function hexRgb(hex) {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

function angleDiffSky(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export class GroundRenderer {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = VIEW.groundWidth;
    this.canvas.height = VIEW.groundHeight;
    this.ctx = this.canvas.getContext('2d');
    this.image = this.ctx.createImageData(VIEW.groundWidth, VIEW.groundHeight);
    this.pixels = new Uint32Array(this.image.data.buffer);
    this.track = null;
  }

  setTrack(track) {
    if (this.track === track) return;
    this.track = track;
    const th = track.theme;
    this.fog = th.fog;
    this.outsideA = pack(...th.outside);
    this.outsideB = pack(...th.outside2);
  }

  render(ctx, cam) {
    this.drawSky(ctx, cam);
    this.drawGround(cam);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.canvas, 0, 0, VIEW.width, VIEW.height);
  }

  drawSky(ctx, cam) {
    const th = this.track.theme;
    const hy = horizonY(cam);
    const grad = ctx.createLinearGradient(0, 0, 0, hy + 4);
    grad.addColorStop(0, th.skyTop);
    grad.addColorStop(1, th.skyHorizon);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW.width, hy + 6);
    // Sun.
    const sunX = VIEW.width / 2 - ((((cam.yaw - 0.8) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2) - Math.PI) * FOCAL;
    const sun = ctx.createRadialGradient(sunX, hy - 150, 0, sunX, hy - 150, 120);
    sun.addColorStop(0, th.sun);
    sun.addColorStop(0.25, th.sun);
    sun.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(sunX - 120, hy - 270, 240, 240);
    // Clouds and two hill ridges, each a function of the view angle so they wrap seamlessly.
    const angleAt = (x) => cam.yaw + Math.atan((x - VIEW.width / 2) / FOCAL);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.4;
      const d = angleDiffSky(a, cam.yaw);
      if (Math.abs(d) > 0.8) continue;
      const x = VIEW.width / 2 + Math.tan(d) * FOCAL;
      const y = hy - 120 - (i % 3) * 34;
      for (let k = 0; k < 4; k++) {
        ctx.beginPath();
        ctx.ellipse(x + (k - 1.5) * 36, y + Math.sin(k * 2.1 + i) * 8, 42, 18, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    this.ridge(ctx, angleAt, hy, th.hillsFar, 70, 3, 1.3);
    this.ridge(ctx, angleAt, hy, th.hills, 38, 5, 4.1);
  }

  ridge(ctx, angleAt, hy, color, amp, freq, phase) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, hy + 8);
    for (let x = 0; x <= VIEW.width; x += 8) {
      const t = angleAt(x);
      const h = 0.55 * Math.sin(t * freq + phase) + 0.3 * Math.sin(t * freq * 2 + phase * 2) + 0.15 * Math.sin(t * freq * 5 + phase);
      ctx.lineTo(x, hy + 4 - amp * (0.75 + 0.5 * h));
    }
    ctx.lineTo(VIEW.width, hy + 8);
    ctx.closePath();
    ctx.fill();
  }

  drawGround(cam) {
    const W = VIEW.groundWidth;
    const H = VIEW.groundHeight;
    const Fg = (FOCAL * W) / VIEW.width;
    const px = this.pixels;
    const tex = this.track.texture.pixels;
    const S = this.track.texture.size;
    const [fr, fg, fb] = this.fog;
    const fogStart = CAMERA.fogStart;
    const fogSpan = CAMERA.fogEnd - CAMERA.fogStart;
    const { fwd, right, up } = cam;
    const outA = this.outsideA;
    const outB = this.outsideB;
    const fogPacked = pack(fr, fg, fb);
    const aL = (0.5 - W / 2) / Fg;
    px.fill(0);
    for (let j = 0; j < H; j++) {
      const b = -(j + 0.5 - H / 2) / Fg;
      const dz = fwd[2] + b * up[2];
      if (dz >= -0.004) continue;
      const t = -cam.z / dz;
      let fog = (t - fogStart) / fogSpan;
      let o = j * W;
      if (fog >= 1) {
        px.fill(fogPacked, o, o + W);
        continue;
      }
      fog = fog < 0 ? 0 : fog * fog * (3 - 2 * fog);
      const keep = 1 - fog;
      const ar = fr * fog;
      const ag = fg * fog;
      const ab = fb * fog;
      let wx = cam.x + t * (fwd[0] + aL * right[0] + b * up[0]);
      let wy = cam.y + t * (fwd[1] + aL * right[1] + b * up[1]);
      const sx = (t * right[0]) / Fg;
      const sy = (t * right[1]) / Fg;
      for (let i = 0; i < W; i++) {
        let c;
        if (wx >= 0 && wy >= 0 && wx < S && wy < S) c = tex[(wy | 0) * S + (wx | 0)];
        else c = ((Math.floor(wx / 90) + Math.floor(wy / 90)) & 1) === 0 ? outA : outB;
        if (fog > 0) {
          const r = (c & 255) * keep + ar;
          const g = ((c >>> 8) & 255) * keep + ag;
          const bl = ((c >>> 16) & 255) * keep + ab;
          c = (0xff000000 | (bl << 16) | (g << 8) | r) >>> 0;
        }
        px[o++] = c;
        wx += sx;
        wy += sy;
      }
    }
    this.ctx.putImageData(this.image, 0, 0);
  }
}

export { hexRgb };
