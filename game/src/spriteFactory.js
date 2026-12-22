// Roadside decor drawn once into small canvases at load (no image files): palms, cacti, pines,
// bushes, rocks, mesas, ice crystals, tyre stacks and pennant flags, plus the start-arch banner.

function make(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}

const PAINTERS = {
  palm: () =>
    make(128, 200, (g) => {
      g.strokeStyle = '#8a5a2b';
      g.lineWidth = 12;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(64, 198);
      g.quadraticCurveTo(52, 120, 70, 52);
      g.stroke();
      g.strokeStyle = '#a8743c';
      g.lineWidth = 3;
      for (let y = 190; y > 60; y -= 14) {
        g.beginPath();
        g.moveTo(58, y);
        g.lineTo(72, y - 3);
        g.stroke();
      }
      g.fillStyle = '#2f9a3e';
      for (let i = 0; i < 7; i++) {
        const a = -Math.PI + (i / 6) * Math.PI;
        g.save();
        g.translate(70, 52);
        g.rotate(a);
        g.beginPath();
        g.ellipse(32, 6, 36, 10, 0.25, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
      g.fillStyle = '#5a3a1c';
      g.beginPath();
      g.arc(66, 58, 7, 0, Math.PI * 2);
      g.arc(76, 60, 6, 0, Math.PI * 2);
      g.fill();
    }),
  cactus: () =>
    make(100, 180, (g) => {
      g.fillStyle = '#3f8f4a';
      g.strokeStyle = '#2b6b34';
      g.lineWidth = 3;
      const arm = (x, y, w, h) => {
        g.beginPath();
        g.roundRect(x, y, w, h, w / 2);
        g.fill();
        g.stroke();
      };
      arm(38, 20, 24, 160);
      arm(10, 60, 18, 60);
      arm(14, 104, 30, 14);
      arm(72, 40, 18, 56);
      arm(58, 84, 30, 14);
      g.fillStyle = '#ff6fa8';
      g.beginPath();
      g.arc(50, 20, 7, 0, Math.PI * 2);
      g.fill();
    }),
  pine: () =>
    make(120, 200, (g) => {
      g.fillStyle = '#6b4424';
      g.fillRect(52, 160, 16, 40);
      for (let i = 0; i < 4; i++) {
        const y = 30 + i * 36;
        const w = 30 + i * 14;
        g.fillStyle = '#2f6b4f';
        g.beginPath();
        g.moveTo(60, y - 30);
        g.lineTo(60 + w, y + 40);
        g.lineTo(60 - w, y + 40);
        g.fill();
        g.fillStyle = '#f4f9ff';
        g.beginPath();
        g.moveTo(60, y - 30);
        g.lineTo(60 + w * 0.45, y + 2);
        g.lineTo(60 - w * 0.45, y + 2);
        g.fill();
      }
    }),
  bush: () => blob('#3f9a3a', '#66c255'),
  scrub: () => blob('#9a8a3a', '#c2b055'),
  snowbush: () => blob('#cfe2f2', '#ffffff'),
  rock: () => boulder('#8a8f98', '#b4bac4'),
  mesa: () =>
    make(160, 120, (g) => {
      g.fillStyle = '#a0482c';
      g.beginPath();
      g.moveTo(10, 120);
      g.lineTo(30, 20);
      g.lineTo(130, 14);
      g.lineTo(152, 120);
      g.fill();
      g.fillStyle = '#c8663c';
      g.fillRect(30, 14, 100, 14);
      g.fillStyle = 'rgba(80,20,10,0.35)';
      for (let y = 44; y < 120; y += 22) g.fillRect(18, y, 128, 6);
    }),
  ice: () =>
    make(100, 130, (g) => {
      const shard = (x, w, h, c) => {
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(x, 130);
        g.lineTo(x + w / 2, 130 - h);
        g.lineTo(x + w, 130);
        g.fill();
      };
      shard(10, 36, 90, '#9fd8ff');
      shard(40, 40, 128, '#c8ecff');
      shard(64, 30, 76, '#7fc4f4');
    }),
  tires: () =>
    make(90, 60, (g) => {
      const colors = ['#222', '#e8433a', '#222', '#f5f5f5'];
      for (let row = 0; row < 3; row++) {
        for (let i = 0; i < 3 - row; i++) {
          const x = 18 + i * 27 + row * 13;
          const y = 48 - row * 17;
          g.fillStyle = colors[(i + row) % 4];
          g.beginPath();
          g.ellipse(x, y, 13, 9, 0, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = '#111';
          g.beginPath();
          g.ellipse(x, y - 2, 6, 3, 0, 0, Math.PI * 2);
          g.fill();
        }
      }
    }),
  flag: () =>
    make(60, 140, (g) => {
      g.fillStyle = '#ddd';
      g.fillRect(8, 0, 5, 140);
      g.fillStyle = '#ffcf3a';
      g.beginPath();
      g.moveTo(13, 4);
      g.lineTo(58, 22);
      g.lineTo(13, 40);
      g.fill();
      g.fillStyle = '#e8433a';
      g.beginPath();
      g.moveTo(13, 14);
      g.lineTo(38, 22);
      g.lineTo(13, 30);
      g.fill();
    }),
};

function blob(dark, light) {
  return make(120, 70, (g) => {
    for (const [x, y, r, c] of [[34, 44, 26, dark], [70, 40, 32, dark], [96, 48, 20, dark], [60, 30, 20, light], [36, 36, 14, light]]) {
      g.fillStyle = c;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = dark;
    g.fillRect(10, 50, 100, 20);
  });
}

function boulder(dark, light) {
  return make(110, 80, (g) => {
    g.fillStyle = dark;
    g.beginPath();
    g.moveTo(6, 80);
    g.lineTo(18, 30);
    g.lineTo(50, 6);
    g.lineTo(88, 20);
    g.lineTo(106, 80);
    g.fill();
    g.fillStyle = light;
    g.beginPath();
    g.moveTo(22, 34);
    g.lineTo(50, 10);
    g.lineTo(70, 22);
    g.lineTo(44, 44);
    g.fill();
  });
}

const cache = new Map();
export function decorSprite(kind) {
  if (!cache.has(kind)) cache.set(kind, PAINTERS[kind]());
  return cache.get(kind);
}

export function arch() {
  if (!cache.has('arch')) {
    cache.set(
      'arch',
      make(512, 64, (g) => {
        for (let x = 0; x < 512; x += 16) {
          for (let y = 0; y < 64; y += 16) {
            g.fillStyle = ((x + y) / 16) & 1 ? '#111' : '#fafafa';
            g.fillRect(x, y, 16, 16);
          }
        }
        g.fillStyle = '#e8433a';
        g.fillRect(96, 8, 320, 48);
        g.fillStyle = '#fff';
        g.font = 'bold 34px sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('SPARKWHEEL GP', 256, 33);
      }),
    );
  }
  return cache.get('arch');
}
