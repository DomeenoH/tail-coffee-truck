// 画图小工具。容器不支持 clip / filter / 高级混合，这里只用普通路径和平涂。
export const INK = '#5a3a2e';
export const TAU = Math.PI * 2;

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const easeOut = (t) => 1 - (1 - clamp(t)) ** 3;
export const easeInOut = (t) => { const k = clamp(t); return k * k * (3 - 2 * k); };
export const backOut = (t) => { const k = clamp(t) - 1; return 1 + 2.7 * k * k * k + 1.7 * k * k; };
// 按下时为 1，释放时轻轻越过原位一次，最后精确归零。
export const rebound = (press) => press ? press * Math.cos((1 - press) * Math.PI) : 0;
export const wave = (t, speed, phase = 0) => Math.sin(t * speed + phase);

let family = 'sans-serif';
export const setFont = (name) => { family = `"${name}", sans-serif`; };

export function paint(ctx, fill, stroke, width = 5) {
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }
}

export function ell(ctx, x, y, rx, ry, fill, stroke, width, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
  paint(ctx, fill, stroke, width);
}

export function box(ctx, x, y, w, h, r, fill, stroke, width) {
  const k = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + k, y);
  ctx.arcTo(x + w, y, x + w, y + h, k);
  ctx.arcTo(x + w, y + h, x, y + h, k);
  ctx.arcTo(x, y + h, x, y, k);
  ctx.arcTo(x, y, x + w, y, k);
  ctx.closePath();
  paint(ctx, fill, stroke, width);
}

// 直线和曲线混排：2 个数是直线到，4 个数是二次曲线，6 个数是三次曲线。
export function shape(ctx, points, fill, stroke, width, close = true) {
  ctx.beginPath();
  points.forEach((p, i) => {
    if (i === 0) ctx.moveTo(p[0], p[1]);
    else if (p.length === 2) ctx.lineTo(p[0], p[1]);
    else if (p.length === 4) ctx.quadraticCurveTo(p[0], p[1], p[2], p[3]);
    else ctx.bezierCurveTo(p[0], p[1], p[2], p[3], p[4], p[5]);
  });
  if (close) ctx.closePath();
  paint(ctx, fill, stroke, width);
}

export const line = (ctx, points, stroke, width) => shape(ctx, points, null, stroke, width, false);

// 一圈蓬蓬的毛：沿椭圆排 n 个小鼓包。
export function fluff(ctx, x, y, rx, ry, n, amp, fill, stroke, width, turn = 0) {
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = turn + (i / n) * TAU;
    const px = x + Math.cos(a) * rx;
    const py = y + Math.sin(a) * ry;
    if (i === 0) { ctx.moveTo(px, py); continue; }
    const m = a - TAU / n / 2;
    ctx.quadraticCurveTo(x + Math.cos(m) * (rx + amp * 2), y + Math.sin(m) * (ry + amp * 2), px, py);
  }
  ctx.closePath();
  paint(ctx, fill, stroke, width);
}

export function text(ctx, str, x, y, size, fill = INK, { align = 'center', outline = null, width = 8, max = 0 } = {}) {
  let px = size;
  ctx.font = `${px}px ${family}`;
  if (max) {
    const w = ctx.measureText(str).width;
    if (w > max) { px = Math.floor(size * max / w); ctx.font = `${px}px ${family}`; }
  }
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.strokeText(str, x, y);
  }
  ctx.fillStyle = fill;
  ctx.fillText(str, x, y);
}

export function textWidth(ctx, str, size) {
  ctx.font = `${size}px ${family}`;
  return ctx.measureText(str).width;
}

export function at(ctx, x, y, sx, sy, rot, fn) {
  ctx.save();
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  ctx.scale(sx, sy);
  fn();
  ctx.restore();
}

export function heart(ctx, x, y, s, fill, stroke, width) {
  shape(ctx, [[x, y + s * 0.9], [x - s * 1.5, y - s * 0.1, x - s * 0.8, y - s * 1.15, x, y - s * 0.4], [x + s * 0.8, y - s * 1.15, x + s * 1.5, y - s * 0.1, x, y + s * 0.9]], fill, stroke, width);
}

export function paw(ctx, x, y, s, fill) {
  ell(ctx, x, y + s * 0.28, s * 0.52, s * 0.42, fill);
  for (const [dx, dy, r] of [[-0.62, -0.16, 0.2], [-0.24, -0.52, 0.22], [0.24, -0.52, 0.22], [0.62, -0.16, 0.2]]) {
    ell(ctx, x + dx * s, y + dy * s, r * s, r * s * 1.2, fill);
  }
}

export function medal(ctx, x, y, r, fill, stroke, width) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i / 10) * TAU;
    const k = i % 2 ? r * 0.52 : r;
    ctx.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
  }
  ctx.closePath();
  paint(ctx, fill, stroke, width);
}

export function star(ctx, x, y, r, fill, turn = 0) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = turn + (i / 8) * TAU;
    const k = i % 2 ? r * 0.36 : r;
    ctx.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
  }
  ctx.closePath();
  paint(ctx, fill);
}

export function coin(ctx, x, y, r, spin = 0) {
  const w = Math.max(0.18, Math.abs(Math.cos(spin)));
  ell(ctx, x, y, r * w, r, '#f7bf4f', '#b9752a', r * 0.16);
  ell(ctx, x, y, r * 0.68 * w, r * 0.68, '#ffdc85');
  if (w > 0.5) paw(ctx, x, y, r * 0.46, '#d9932f');
}

export function bone(ctx, x, y, s, rot = 0, fill = '#fff6e3', stroke = INK, width = 4) {
  at(ctx, x, y, s, s, rot, () => {
    shape(ctx, [
      [-16, -6], [16, -6], [16, -18, 30, -18, 29, -5], [36, 0, 29, 5], [30, 18, 16, 18, 16, 6],
      [-16, 6], [-16, 18, -30, 18, -29, 5], [-36, 0, -29, -5], [-30, -18, -16, -18, -16, -6],
    ], fill, stroke, width);
  });
}
