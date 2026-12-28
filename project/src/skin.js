// 统一的纸板、缎带和金属小件材质。只用 Canvas 2D 基础路径和渐变，
// 小站容器不支持的 clip / filter / 混合模式都不依赖。
import { INK, clamp, text } from './draw.js';

export const COLORS = {
  ink: INK,
  paperTop: '#fffaf0',
  paperBottom: '#f1d4aa',
  paperEdge: '#d49a69',
  coralTop: '#ff9b78',
  coralBottom: '#d95746',
  apricotTop: '#ffd889',
  apricotBottom: '#ed9b55',
  tealTop: '#8bc9bc',
  tealBottom: '#477f78',
  blueTop: '#a9d8e8',
  blueBottom: '#5c9bb3',
  darkTop: '#55766c',
  darkBottom: '#2f4d47',
  track: '#4d342c',
  white: '#fffdf6',
  gold: '#ffe37a',
};

function roundPath(ctx, x, y, w, h, r) {
  const k = Math.min(Math.max(0, r), w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + k, y);
  ctx.arcTo(x + w, y, x + w, y + h, k);
  ctx.arcTo(x + w, y + h, x, y + h, k);
  ctx.arcTo(x, y + h, x, y, k);
  ctx.arcTo(x, y, x + w, y, k);
  ctx.closePath();
}

function fillRound(ctx, x, y, w, h, r, fill) {
  roundPath(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
}

function strokeRound(ctx, x, y, w, h, r, stroke = INK, width = 3) {
  roundPath(ctx, x, y, w, h, r);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

/** A soft, layered shadow that still reads on low-end Canvas 2D. */
export function shadow(ctx, x, y, w, h, r, { dx = 0, dy = 7, alpha = 0.16 } = {}) {
  ctx.save();
  for (let i = 3; i >= 1; i--) {
    const spread = i * 2;
    fillRound(ctx, x + dx, y + dy + i * 2, w + spread * 2, h + spread, r + spread, `rgba(64,36,25,${(alpha / (i + 0.7)).toFixed(3)})`);
  }
  ctx.restore();
}

/** A warm vertical material gradient. */
export function gradient(ctx, x, y, w, h, top, bottom) {
  const fill = ctx.createLinearGradient(0, y, 0, y + h);
  fill.addColorStop(0, top);
  fill.addColorStop(0.52, top);
  fill.addColorStop(1, bottom);
  return fill;
}

/** Paper, wood and button surfaces share this small set of layers. */
export function surface(ctx, x, y, w, h, r, {
  top = COLORS.paperTop,
  bottom = COLORS.paperBottom,
  stroke = COLORS.ink,
  lineWidth = 3,
  shadow: cast = true,
  shine = true,
  shadowAlpha = 0.16,
  shadowDy = 7,
} = {}) {
  ctx.save();
  if (cast) shadow(ctx, x, y, w, h, r, { alpha: shadowAlpha, dy: shadowDy });
  fillRound(ctx, x, y, w, h, r, gradient(ctx, x, y, w, h, top, bottom));
  if (stroke) strokeRound(ctx, x, y, w, h, r, stroke, lineWidth);
  if (shine && h > 18) {
    ctx.globalAlpha = 0.28;
    roundPath(ctx, x + lineWidth, y + lineWidth, w - lineWidth * 2, Math.max(5, h * 0.24), Math.max(1, r - lineWidth));
    ctx.fillStyle = '#fffdf6';
    ctx.fill();
  }
  ctx.restore();
}

export function paper(ctx, x, y, w, h, r = 24, options = {}) {
  surface(ctx, x, y, w, h, r, { top: COLORS.paperTop, bottom: COLORS.paperBottom, ...options });
}

export function button(ctx, x, y, w, h, r = 26, pressed = 0, options = {}) {
  const lift = clamp(pressed) * 5;
  surface(ctx, x, y + lift, w, h, r, {
    top: COLORS.coralTop,
    bottom: COLORS.coralBottom,
    shadowDy: 9 - lift,
    ...options,
  });
}

export function key(ctx, x, y, w, h, r = 24, pressed = 0, options = {}) {
  const lift = clamp(pressed) * 5;
  surface(ctx, x, y + lift, w, h, r, {
    top: COLORS.apricotTop,
    bottom: COLORS.apricotBottom,
    shadowDy: 8 - lift,
    ...options,
  });
}

export function ribbon(ctx, x, y, w, h, { top = COLORS.coralTop, bottom = COLORS.coralBottom, tail = 22, stroke = INK } = {}) {
  ctx.save();
  shadow(ctx, x, y, w, h, 12, { dy: 6, alpha: 0.2 });
  const fill = gradient(ctx, x, y, w, h, top, bottom);
  ctx.beginPath();
  ctx.moveTo(x - tail, y + h * 0.18);
  ctx.lineTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w + tail, y + h * 0.18);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
  ctx.globalAlpha = 0.32;
  ctx.fillStyle = '#fffdf6';
  ctx.fillRect(x + 12, y + 7, Math.max(0, w - 24), 5);
  ctx.restore();
}

export function progress(ctx, x, y, w, h, ratio, {
  top = COLORS.apricotTop,
  bottom = COLORS.apricotBottom,
  track = COLORS.track,
  stroke = COLORS.ink,
  lineWidth = 3,
} = {}) {
  const p = clamp(ratio);
  surface(ctx, x, y, w, h, h / 2, { top: track, bottom: '#2f201c', stroke, lineWidth, shadow: false, shine: false });
  if (p <= 0) return;
  const inset = Math.max(3, lineWidth + 1);
  const fillW = Math.max(h - inset * 2, (w - inset * 2) * p);
  fillRound(ctx, x + inset, y + inset, fillW, h - inset * 2, (h - inset * 2) / 2, gradient(ctx, x, y + inset, w, h, top, bottom));
  ctx.save();
  ctx.globalAlpha = 0.34;
  fillRound(ctx, x + inset + 2, y + inset + 2, Math.max(2, fillW - 4), Math.max(2, (h - inset * 2) * 0.3), (h - inset * 2) / 2, '#fffdf6');
  ctx.restore();
}

/** Layered title lettering gives a printed headline without a heavy redraw. */
export function title(ctx, str, x, y, size, {
  fill = COLORS.gold,
  outline = COLORS.ink,
  width = 10,
  max = 0,
  align = 'center',
} = {}) {
  text(ctx, str, x + 2, y + 5, size, 'rgba(61,34,24,.38)', { align, outline: null, max });
  text(ctx, str, x, y, size, fill, { align, outline, width, max });
  ctx.save();
  ctx.globalAlpha = 0.28;
  text(ctx, str, x, y - Math.max(2, size * 0.28), Math.max(8, size * 0.12), '#fffdf6', { align, max });
  ctx.restore();
}

export function seal(ctx, x, y, r, fill = COLORS.coralTop) {
  ctx.save();
  shadow(ctx, x - r, y - r, r * 2, r * 2, r, { dy: 4, alpha: 0.18 });
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.globalAlpha = 0.32;
  ctx.beginPath();
  ctx.arc(x - r * 0.2, y - r * 0.2, r * 0.66, Math.PI * 1.05, Math.PI * 1.82);
  ctx.strokeStyle = '#fffdf6';
  ctx.lineWidth = Math.max(2, r * 0.12);
  ctx.stroke();
  ctx.restore();
}
