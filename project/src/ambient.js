// 氛围：天气、飘叶、热气、夜灯、烟花，和点到店长、车灯、天空、木板时的小回应。纯画面，不影响规则。
import { INK, TAU, at, clamp, ell, line, paw, shape, star, wave } from './draw.js';

const rnd = Math.random;
const PETAL = { bloom: ['#ff9fb8', '#ffc2d1', '#fff0f3'], leaf: ['#e9a13b', '#c8cf6a', '#f2c66b'] };
const FLAGS = ['#ff6a4a', '#ffd34d', '#6fb3d6', '#76c06b', '#ff9fb8'];
const COUNT = { bloom: 26, snow: 38, rain: 46, leaf: 7 };

function lampGlow(ctx, g) {
  for (const side of [-1, 1]) {
    const x = side * g.van * 0.412;
    const y = g.sill - g.van * 0.067;
    const glow = ctx.createRadialGradient(x, y, 6, x, y, 74);
    glow.addColorStop(0, 'rgba(255,120,80,.75)');
    glow.addColorStop(0.35, 'rgba(255,80,50,.3)');
    glow.addColorStop(1, 'rgba(255,60,40,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 74, y - 74, 148, 148);
  }
}

// 天色只在换局时画进静态背景，不必每帧重算大片渐变。
const TINT = { night: 'rgba(28,30,84,.52)', rain: 'rgba(70,96,130,.26)', snow: 'rgba(196,220,244,.34)' };
export function paintSky(ctx, g, event) {
  if (!TINT[event]) return;
  ctx.fillStyle = TINT[event];
  ctx.fillRect(g.left, g.top, g.right - g.left, g.counter - g.top);
  if (event !== 'night') return;
  const y = g.sill - g.van * 0.14;
  const glow = ctx.createRadialGradient(0, y, 20, 0, y, g.van * 0.44);
  glow.addColorStop(0, 'rgba(255,214,120,.42)');
  glow.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-g.van / 2, y - g.van * 0.44, g.van, g.van * 0.7);
  lampGlow(ctx, g);
}

// 日光落在车后和柜台两侧，阴影不扫过按钮与点单气泡。
function sunbeams(ctx, g, t) {
  const x = g.right - 108 + wave(t, 0.46) * 26;
  const y = g.sill - 54;
  const sun = ctx.createLinearGradient(0, g.top, 0, y);
  sun.addColorStop(0, 'rgba(255,246,182,.24)');
  sun.addColorStop(1, 'rgba(255,250,213,0)');
  for (const [offset, width] of [[0, 60], [82, 15]]) {
    const a = x + offset;
    shape(ctx, [[a, g.top], [a + width, g.top], [a - 190 + width, y], [a - 240, y]], sun);
  }
}

function shade(ctx, g, t) {
  for (const side of [-1, 1]) {
    const edge = side < 0 ? g.left : g.right;
    const margin = Math.abs(edge) - g.w / 2;
    if (margin < 40) continue;
    const w = Math.min(116, margin - 6);
    at(ctx, edge, g.front + 66, -side * w / 110, 1, 0, () => {
      for (let j = 0; j < 2; j++) {
        const sway = wave(t, 1.2, side + j) * 6;
        const y = j * 226;
        line(ctx, [[-8, y + 76], [18, y + 12, 70 + sway, y - 24]], 'rgba(85,55,34,.12)', 6);
        for (let i = 0; i < 5; i++) {
          const angle = (i % 2 ? 0.36 : -1.16) + wave(t, 1.7, i) * 0.12;
          ell(ctx, 8 + i * 16 + sway, y + 43 - i * 19, 26, 11, 'rgba(88,61,38,.14)', null, 0, angle);
        }
      }
    });
  }
}

export function createAmbient() {
  let bits = [];
  let kind = '';
  let marks = [];
  let birds = [];
  let bursts = [];
  let nextBird = 4;
  let nextBurst = 0.6;
  let blink = 0;

  const seed = (g) => ({ x: g.left + rnd() * (g.right - g.left), y: g.top + rnd() * (g.counter - g.top), v: 0.6 + rnd() * 0.8, p: rnd() * TAU, c: Math.floor(rnd() * 3) });
  const flock = (g, y) => {
    if (birds.length + 4 > 12) return;
    const dir = rnd() < 0.5 ? 1 : -1;
    for (let i = 0; i < 4; i++) birds.push({ x: (dir > 0 ? g.left - 30 : g.right + 30) - dir * i * 34, y: y + (i % 2) * 20 + i * 6, dir, p: rnd() * TAU });
  };
  const burst = (x, y) => bursts.length < 6 && bursts.push({ x, y, t: 0, c: FLAGS[Math.floor(rnd() * FLAGS.length)] });

  function drawBits(ctx, g, t) {
    if (kind === 'rain') {
      ctx.beginPath();
      for (const b of bits) { ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - 7 * b.v, b.y + 32 * b.v); }
      ctx.strokeStyle = 'rgba(225,242,255,.7)';
      ctx.lineWidth = 3;
      ctx.stroke();
      for (let i = 0; i < 7; i++) {
        const k = (t * 1.9 + i * 0.37) % 1;
        const x = g.left + (((i * 97 + Math.floor(t * 1.9 + i * 0.37) * 53) % 100) / 100) * (g.right - g.left);
        ell(ctx, x, g.counter + 16, 4 + k * 15, 2 + k * 4, null, `rgba(255,255,255,${(0.7 * (1 - k)).toFixed(2)})`, 2.5);
      }
      return;
    }
    for (const b of bits) {
      if (kind === 'snow') { ell(ctx, b.x + wave(t, 1.4, b.p) * 14, b.y, 3 + b.v * 4, 3 + b.v * 4, 'rgba(255,255,255,.92)'); continue; }
      at(ctx, b.x + wave(t, 1.2, b.p) * 26, b.y, 1, 0.35 + Math.abs(wave(t, 2.1, b.p)) * 0.65, wave(t, 1.5, b.p) * 1.4, () => {
        const s = 6 + b.v * 5;
        shape(ctx, [[0, -s], [s, -s * 0.4, 0, s], [-s, -s * 0.4, 0, -s]], (PETAL[kind] || PETAL.leaf)[b.c]);
      });
    }
  }

  function drawNight(ctx, g, t) {
    for (let i = 0; i < 9; i++) star(ctx, g.left + 24 + (((i * 61) % 97) / 97) * (g.right - g.left - 48), g.top + 20 + ((i * 37) % 90), 5 + wave(t, 3, i) * 2.5, '#fff3c4');
    for (let i = 0; i < 8; i++) {
      const x = Math.sin(t * 0.5 + i * 2.1) * g.w * 0.56;
      const fy = g.counter - 60 - ((i * 71) % 190) + wave(t, 1.3, i) * 18;
      const a = clamp(wave(t, 2.3, i * 1.7) + 0.4);
      ell(ctx, x, fy, 11, 11, `rgba(255,240,130,${(a * 0.28).toFixed(2)})`);
      ell(ctx, x, fy, 4, 4, `rgba(255,250,190,${a.toFixed(2)})`);
    }
  }

  // 尾门下沿的彩灯或彩旗。
  function drawString(ctx, g, t, flags) {
    const half = g.van * 0.36;
    const y = g.sill - g.van * 0.335;
    const sag = (u) => y + (1 - (u * 2 - 1) ** 2) * 26;
    line(ctx, [[-half, y], [0, y + 52, half, y]], INK, 3.5);
    for (let i = 0; i < 11; i++) {
      const u = (i + 0.5) / 11;
      const x = -half + u * half * 2;
      const c = FLAGS[i % 5];
      if (flags) at(ctx, x, sag(u), 1, 1, wave(t, 3, i) * 0.16, () => shape(ctx, [[-14, 0], [14, 0], [0, 28]], c, INK, 3.5));
      else {
        const on = 0.55 + wave(t, 3.2, i * 1.3) * 0.45;
        ell(ctx, x, sag(u) + 10, 17, 17, `rgba(255,220,120,${(on * 0.36).toFixed(2)})`);
        ell(ctx, x, sag(u) + 9, 7, 9, on > 0.5 ? '#fff0a8' : '#e8b04a', INK, 3);
      }
    }
  }

  function drawSteam(ctx, g, t, busy) {
    const x = g.van * 0.18;
    const y = g.sill - g.van * 0.235;
    const n = busy ? 6 : 3;
    for (let i = 0; i < n; i++) {
      const k = (t * (busy ? 0.95 : 0.42) + i / n) % 1;
      ell(ctx, x + (i % 2 ? 24 : -12) + wave(t, 2, i * 2) * 9 * k, y - k * 74, 7 + k * 15, 7 + k * 15, `rgba(255,255,255,${(Math.sin(k * Math.PI) * 0.42).toFixed(2)})`);
    }
  }

  return {
    tick(dt, g, event) {
      const want = COUNT[event] ? event : 'leaf';
      if (want !== kind) { kind = want; bits = Array.from({ length: COUNT[want] }, () => seed(g)); }
      const [vx, vy] = kind === 'rain' ? [-190, 920] : kind === 'snow' ? [-14, 74] : kind === 'bloom' ? [-92, 84] : [-34, 46];
      for (const b of bits) {
        b.x += vx * b.v * dt;
        b.y += vy * b.v * dt;
        if (b.y > g.counter) { b.y = g.top - 40; b.x = g.left + rnd() * (g.right - g.left + 120); }
        if (b.x < g.left - 60) b.x = g.right + 50;
      }
      blink = Math.max(0, blink - dt);
      nextBird -= dt;
      if (nextBird < 0) { nextBird = 9 + rnd() * 9; if (kind !== 'rain') flock(g, g.top + 50 + rnd() * 60); }
      for (const b of birds) b.x += b.dir * 130 * dt;
      birds = birds.filter((b) => b.x > g.left - 200 && b.x < g.right + 200);
      nextBurst -= dt;
      if (event === 'feast' && nextBurst < 0) { nextBurst = 0.7 + rnd() * 0.9; burst(g.left + 40 + rnd() * (g.right - g.left - 80), g.top + 36 + rnd() * 90); }
      for (const list of [bursts, marks]) for (const p of list) p.t += dt;
      bursts = bursts.filter((p) => p.t < 0.9);
      marks = marks.filter((p) => p.t < 1.3);
    },
    // 店长身后这一层。
    back(ctx, g, t, event, busy) {
      if (!event || event === 'bloom') sunbeams(ctx, g, t);
      if (event === 'night') drawNight(ctx, g, t);
      for (const p of bursts) {
        const r = 14 + (1 - (1 - p.t / 0.9) ** 3) * 58;
        ctx.globalAlpha = clamp((0.9 - p.t) * 2);
        for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; ell(ctx, p.x + Math.cos(a) * r, p.y + Math.sin(a) * r + p.t * p.t * 34, 5, 5, i % 2 ? p.c : '#fff6d8'); }
        ctx.globalAlpha = 1;
      }
      for (const b of birds) {
        const f = wave(t, 11, b.p) * 8;
        line(ctx, [[b.x - 13, b.y - f], [b.x - 5, b.y - 5, b.x, b.y], [b.x + 5, b.y - 5, b.x + 13, b.y - f]], event === 'night' ? '#cfd6f2' : INK, 4);
      }
      if (event === 'night' || event === 'feast') drawString(ctx, g, t, event === 'feast');
      if (blink > 0 && wave(t, 26) > 0) lampGlow(ctx, g);
      drawSteam(ctx, g, t, busy);
    },
    // 顾客前面这一层：天气和爪印。
    front(ctx, g, t, event) {
      if (!event || event === 'bloom') shade(ctx, g, t);
      drawBits(ctx, g, t);
      for (const m of marks) at(ctx, m.x, m.y, 1, 1, m.r, () => paw(ctx, 0, 0, 24 + clamp(m.t * 9) * 8, `rgba(255,240,214,${(clamp(1.3 - m.t) * 0.62).toFixed(2)})`));
    },
    // 点在没有功能的地方。返回点到了什么，声音和店长的反应由店面处理。
    poke(p, g) {
      if (Math.abs(p.x + g.w * 0.22) < 86 && p.y > g.sill - g.tail && p.y < g.sill) return 'tail';
      if (Math.abs(Math.abs(p.x) - g.van * 0.412) < 40 && Math.abs(p.y - g.sill + g.van * 0.067) < 64) { blink = 1.1; return 'lamp'; }
      if (p.y < g.awning - 40) {
        if (kind === 'leaf') flock(g, p.y); else burst(p.x, p.y);
        return 'sky';
      }
      if (marks.length < 8) marks.push({ x: p.x, y: p.y, t: 0, r: (rnd() - 0.5) * 0.8 });
      return 'wood';
    },
  };
}
