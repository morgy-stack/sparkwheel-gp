// Lap counting and race positions: each kart's progress is a running count of centre-line samples
// passed (negative on the grid), so laps, wrong-way driving and the finish all fall out of it.
const SEARCH_BACK = 30;
const SEARCH_AHEAD = 90;

function nearestSample(track, x, y, from) {
  const n = track.length;
  let best = from;
  let bestD = Infinity;
  for (let k = -SEARCH_BACK; k <= SEARCH_AHEAD; k++) {
    const i = (((from + k) % n) + n) % n;
    const p = track.center[i];
    const d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  if (bestD > 260 * 260) {
    for (let i = 0; i < n; i++) {
      const p = track.center[i];
      const d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
  }
  return best;
}

export function updateProgress(k, track, laps, raceTime, events, dt) {
  const n = track.length;
  const idx = nearestSample(track, k.x, k.y, k.sampleIndex);
  let delta = idx - k.sampleIndex;
  if (delta > n / 2) delta -= n;
  if (delta < -n / 2) delta += n;
  k.sampleIndex = idx;
  k.progress += delta;

  const p = track.center[idx];
  const forward = Math.cos(k.heading) * p.tx + Math.sin(k.heading) * p.ty;
  k.wrongWay = forward < -0.3 && Math.abs(k.speed) > 40 ? k.wrongWay + dt : 0;

  const completed = Math.floor(k.progress / n);
  const lap = Math.max(1, completed + 1);
  if (lap > k.lap && !k.finished) {
    k.lapTimes.push(raceTime - k.lapStart);
    k.lapStart = raceTime;
    k.lap = lap;
    if (completed >= laps) {
      k.finished = true;
      k.finishTime = raceTime;
      k.lap = laps;
      events.push({ type: 'finish', kart: k });
    } else {
      events.push({ type: 'lap', kart: k, lap });
    }
  }
}

export function rankKarts(karts) {
  const order = [...karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  order.forEach((k, i) => {
    k.rank = i + 1;
  });
  return order;
}

export function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export function formatTime(t) {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}
