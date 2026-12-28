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
  const k = clamp(r, 0, Math.min(w, h) / 2);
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
  if (!(w > 0 && h > 0)) return;
  ctx.save();
  for (let i = 3; i >= 1; i--) {
    const spread = i * 2;
    fillRound(ctx, x + dx - spread, y + dy - spread, w + spread * 2, h + spread * 2, r + spread, `rgba(64,36,25,${(alpha / (i + 0.7)).toFixed(3)})`);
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
  if (!(w > 0 && h > 0)) return;
  ctx.save();
  if (cast) shadow(ctx, x, y, w, h, r, { alpha: shadowAlpha, dy: shadowDy });
  // 原生 Canvas 上一笔的半透明阴影可能串到渐变。先铺实底，再沿同一路径上色。
  // 选卡淡出时只画一层，避免叠加透明度。
  fillRound(ctx, x, y, w, h, r, top);
  if (ctx.globalAlpha === 1) {
    ctx.fillStyle = gradient(ctx, x, y, w, h, top, bottom);
    ctx.fill();
  }
  if (stroke) strokeRound(ctx, x, y, w, h, r, stroke, lineWidth);
  if (shine && h > 18 && Math.min(w, h) > 2 * lineWidth) {
    ctx.globalAlpha *= 0.28;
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
  if (!(w > 0 && h > 0)) return;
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
  ctx.globalAlpha *= 0.32;
  ctx.fillStyle = '#fffdf6';
  ctx.fillRect(x + 12, y + Math.min(7, h * 0.15), Math.max(0, w - 24), Math.min(5, h * 0.1));
  ctx.restore();
}

export function progress(ctx, x, y, w, h, ratio, {
  top = COLORS.apricotTop,
  bottom = COLORS.apricotBottom,
  track = COLORS.track,
  stroke = COLORS.ink,
  lineWidth = 3,
} = {}) {
  if (!(w > 0 && h > 0)) return;
  const edge = Math.min(w, h);
  const inset = Math.min(edge / 5, lineWidth + 1);
  const inner = h - 2 * inset;
  const fillW = (w - 2 * inset) * clamp(ratio);
  ctx.save();
  surface(ctx, x, y, w, h, h / 2, { top: track, bottom: '#2f201c', stroke, lineWidth: Math.min(lineWidth, inset), shadow: false, shine: false });
  if (fillW > 0) {
    fillRound(ctx, x + inset, y + inset, fillW, inner, inner / 2, gradient(ctx, x, y + inset, fillW, inner, top, bottom));
    if (fillW > 6 && inner > 7) {
      ctx.globalAlpha *= 0.34;
      fillRound(ctx, x + inset + 2, y + inset + 2, fillW - 4, inner * 0.3, inner / 2, COLORS.white);
    }
  }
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
  ctx.save();
  text(ctx, str, x, y + Math.min(5, size * 0.09), size, 'rgba(61,34,24,.38)', { align, max });
  text(ctx, str, x, y, size, fill, { align, outline, width, max });
  ctx.restore();
}

export function seal(ctx, x, y, r, fill = COLORS.coralTop) {
  if (!(r > 0)) return;
  ctx.save();
  shadow(ctx, x - r, y - r, r * 2, r * 2, r, { dy: 4, alpha: 0.18 });
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.globalAlpha *= 0.32;
  ctx.beginPath();
  ctx.arc(x - r * 0.2, y - r * 0.2, r * 0.66, Math.PI * 1.05, Math.PI * 1.82);
  ctx.strokeStyle = '#fffdf6';
  ctx.lineWidth = Math.max(2, r * 0.12);
  ctx.stroke();
  ctx.restore();
}
