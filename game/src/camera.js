// The chase camera: a yaw/pitch frame above the track, projection of world points to the screen,
// and the smoothing that keeps it behind the player's kart through drifts and spins.
import { VIEW, FOCAL, CAMERA } from './config.js';
import { angleDiff } from './rng.js';

export function createCamera() {
  return { x: 0, y: 0, z: CAMERA.height, yaw: 0, pitch: CAMERA.pitch, fwd: [1, 0, 0], right: [0, 1, 0], up: [0, 0, 1] };
}

export function aimCamera(cam, x, y, z, yaw, pitch) {
  cam.x = x;
  cam.y = y;
  cam.z = z;
  cam.yaw = yaw;
  cam.pitch = pitch;
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  cam.fwd = [cy * cp, sy * cp, -sp];
  cam.right = [-sy, cy, 0];
  cam.up = [cy * sp, sy * sp, cp];
}

export function followKart(cam, kart, dt, settings = {}) {
  const behind = settings.behind ?? CAMERA.behind;
  const height = settings.height ?? CAMERA.height;
  const pitch = settings.pitch ?? CAMERA.pitch;
  const aim = kart.spinTime > 0 ? kart.moveAngle : kart.heading * 0.45 + (kart.heading + angleDiff(kart.moveAngle, kart.heading)) * 0.55;
  const yaw = dt <= 0 ? aim : cam.yaw + angleDiff(aim, cam.yaw) * Math.min(1, dt * 6);
  aimCamera(cam, kart.x - Math.cos(yaw) * behind, kart.y - Math.sin(yaw) * behind, height, yaw, pitch);
}

// After the finish: a low camera ahead of the kart looking back at it, swinging slowly round.
export function victoryCamera(cam, kart, seconds) {
  const swing = -0.28 + Math.min(seconds, 6) * 0.05;
  const yaw = kart.moveAngle + Math.PI + swing;
  const dist = 110 + Math.min(seconds, 4) * 6;
  aimCamera(cam, kart.x - Math.cos(yaw) * dist, kart.y - Math.sin(yaw) * dist, 34, yaw, 0.12);
}

export function horizonY(cam) {
  return VIEW.height / 2 - FOCAL * Math.tan(cam.pitch);
}

export function project(cam, wx, wy, wz) {
  const dx = wx - cam.x;
  const dy = wy - cam.y;
  const dz = wz - cam.z;
  const zc = dx * cam.fwd[0] + dy * cam.fwd[1] + dz * cam.fwd[2];
  if (zc < 4) return null;
  const xc = dx * cam.right[0] + dy * cam.right[1];
  const yc = dx * cam.up[0] + dy * cam.up[1] + dz * cam.up[2];
  const s = FOCAL / zc;
  return { x: VIEW.width / 2 + xc * s, y: VIEW.height / 2 - yc * s, depth: zc, scale: s };
}
