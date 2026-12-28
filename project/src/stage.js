// 布局和静态背景。内容坐标：x=0 是屏幕中轴，y=0 是可用区顶边；背景会铺到整个视口。
import { blit, hasArt, sizeOf } from './art.js';
import { INK, box, ell, fluff, line, shape } from './draw.js';
import { platform } from './platform.js';

export const PLANS = {
  feed: { w: 440, h: 1112, awning: 72, van: 629, tail: 206, sill: 316, bubble: 318, bubbleH: 112, bubbleW: 138, head: 522, animal: 0.88, counter: 604, front: 656, trayY: 668, trayH: 84, machY: 764, machH: 108, buttons: 884 },
  detail: { w: 548, h: 1202, awning: 136, van: 676, tail: 216, sill: 384, bubble: 376, bubbleH: 112, bubbleW: 174, head: 604, animal: 1, counter: 690, front: 736, trayY: 744, trayH: 98, keyY: 850, keyH: 98, heatY: 960, machY: 992, machH: 210 },
};

// 从宿主快照里找一块左右对称、避开所有原生控件、能把内容放得最大的矩形（逻辑像素）。
export function safeBox(width, height, snapshot, scene, band = null) {
  const plan = PLANS[scene];
  const detail = scene === 'detail';
  const cx = width / 2;
  const fit = (r) => Math.min((r.half * 2) / plan.w, (r.bottom - r.top) / plan.h);
  if (!snapshot) {
    const side = detail ? 0.12 : 0.2;
    return { half: cx - width * side, top: height * 0.15, bottom: height * (detail ? 0.9 : 0.75) };
  }
  const { safeArea } = snapshot;
  const avoidAreas = [...snapshot.avoidAreas];
  if (detail && platform.corner) avoidAreas.push({ left: width - platform.corner, right: width, top: safeArea.bottom - platform.corner, bottom: safeArea.bottom });
  const edge = Math.max(8, platform.edge[scene]);
  let r = {
    half: Math.min(cx - Math.max(safeArea.left, edge), Math.min(safeArea.right, width - edge) - cx),
    top: safeArea.top,
    bottom: safeArea.bottom,
  };
  for (const a of avoidAreas) {
    // 托盘高度已定，只避让同一行的原生控件，不能为了加宽再移动整屏。
    if (band) {
      if (a.bottom > band.top && a.top < band.bottom) r.half = Math.min(r.half, Math.max(cx - a.right, a.left - cx) - 6);
      continue;
    }
    const hit = a.bottom > r.top && a.top < r.bottom && a.right > cx - r.half && a.left < cx + r.half;
    if (!hit) continue;
    r = [
      { ...r, half: Math.max(cx - a.right, a.left - cx) - 6 },
      { ...r, top: a.bottom + 6 },
      { ...r, bottom: a.top - 6 },
    ].filter((o) => o.half > 0 && o.bottom > o.top).sort((p, q) => fit(q) - fit(p))[0] || r;
  }
  return r;
}

export function makeLayout(width, height, dpr, snapshot, scene) {
  const plan = PLANS[scene];
  const safe = safeBox(width, height, snapshot, scene);
  const k = Math.min((safe.half * 2) / plan.w, (safe.bottom - safe.top) / plan.h);
  // 竖屏多出来的高度都给狂点的机器，越大越好点。
  const spare = scene === 'detail' ? Math.min(170, (safe.bottom - safe.top) / k - plan.h) : 0;
  const oy = safe.top + ((safe.bottom - safe.top) - (plan.h + spare) * k) * (scene === 'feed' ? 0.7 : 0.5);
  const traySafe = scene === 'detail' ? safeBox(width, height, snapshot, scene, {
    top: oy + (plan.trayY - 4) * k, bottom: oy + (plan.trayY + plan.trayH + 4) * k,
  }) : safe;
  return {
    minTap: 41 / k, trayMaxW: Math.max(plan.w, traySafe.half * 2 / k - 4),
    ...plan, machH: plan.machH + spare, scene, k: k * dpr, ox: (width / 2) * dpr, oy: oy * dpr,
    left: -width / 2 / k, right: width / 2 / k, top: -oy / k, bottom: (height - oy) / k,
    slotX: (slot) => [0, -1, 1][slot] * (plan.w / 3),
  };
}

function cloud(ctx, x, y, s) {
  for (const [dx, dy, r] of [[-46, 6, 26], [-14, -10, 36], [26, -2, 30], [54, 10, 20]]) ell(ctx, x + dx * s, y + dy * s, r * s, r * s, 'rgba(255,255,255,.85)');
  box(ctx, x - 66 * s, y + 4 * s, 136 * s, 28 * s, 14 * s, 'rgba(255,255,255,.85)');
}

function tree(ctx, x, y, s, color, dark) {
  box(ctx, x - 9 * s, y - 60 * s, 18 * s, 90 * s, 6, '#a4714b');
  fluff(ctx, x, y - 120 * s, 70 * s, 78 * s, 11, 8 * s, color);
  fluff(ctx, x - 14 * s, y - 136 * s, 40 * s, 42 * s, 9, 5 * s, dark);
}

function park(ctx, g) {
  const horizon = g.counter - 70;
  const sky = ctx.createLinearGradient(0, g.top, 0, horizon);
  sky.addColorStop(0, '#a9dcea');
  sky.addColorStop(0.55, '#fbe9c9');
  sky.addColorStop(1, '#ffdcae');
  ctx.fillStyle = sky;
  ctx.fillRect(g.left, g.top, g.right - g.left, horizon - g.top + 40);
  const sunX = g.right - 90;
  const sunY = g.top + (g.awning - g.top) * 0.5;
  ell(ctx, sunX, sunY, 120, 120, 'rgba(255,244,200,.35)');
  ell(ctx, sunX, sunY, 84, 84, 'rgba(255,240,185,.55)');
  ell(ctx, sunX, sunY, 52, 52, '#fff3c4');
  cloud(ctx, g.left + 120, g.top + 90, 1);
  cloud(ctx, 40, g.top + 40, 0.7);
  ell(ctx, g.left + 60, horizon + 60, 260, 150, '#c9dc9c');
  ell(ctx, g.right - 40, horizon + 70, 300, 170, '#b9d48f');
  tree(ctx, g.left + 26, horizon + 20, 1.15, '#8fbf7a', '#a6d08c');
  tree(ctx, g.right - 22, horizon + 24, 1.3, '#86b873', '#9ecb86');
  ctx.fillStyle = '#f0cf9d';
  ctx.fillRect(g.left, horizon + 10, g.right - g.left, 200);
}

// 奶油色的波浪边。按绝对坐标取样，分两次画也接得上。
function cream(ctx, x0, x1, y) {
  const points = [[x0, y + 8]];
  for (let x = x0; x < x1; x += 10) points.push([x, y - 5 + Math.sin(x / 21) * 7]);
  points.push([x1, y - 5 + Math.sin(x1 / 21) * 7], [x1, y + 8]);
  shape(ctx, points, '#fdeeda');
}

function truck(ctx, g) {
  const half = g.w / 2 + 42;
  const top = g.awning - 34;
  const floor = g.counter + 10;
  for (const side of [-1, 1]) {
    ell(ctx, side * (half - 78), floor - 14, 44, 44, '#5f4b45', INK, 6);
    ell(ctx, side * (half - 78), floor - 14, 20, 20, '#f2dcb8', INK, 5);
  }
  box(ctx, -half, top, half * 2, floor - top - 26, 44, '#a35a3c', INK, 6);
  shape(ctx, [[-half + 3, g.sill + 60], [half - 3, g.sill + 60], [half - 3, floor - 66], [half - 4, floor - 30, half - 42, floor - 29], [-half + 42, floor - 29], [-half + 4, floor - 30, -half + 3, floor - 66]], '#fdeeda');
  cream(ctx, -half + 3, half - 3, g.sill + 60);
  // 窗洞和屋里
  const ww = g.w - 36;
  box(ctx, -ww / 2, g.awning + 16, ww, g.sill - g.awning - 8, 22, '#8a5a45', INK, 6);
  box(ctx, -ww / 2 + 12, g.awning + 30, ww - 24, g.sill - g.awning - 32, 14, '#a36c50');
  const shelf = g.awning + 112;
  box(ctx, 28, shelf, ww / 2 - 48, 9, 4, '#6d4535');
  const colors = ['#f6d28d', '#f3a48f', '#9ccdbd', '#fff0d5'];
  for (let i = 0; i < 4; i++) {
    const x = 42 + i * ((ww / 2 - 70) / 4);
    box(ctx, x, shelf - 28, 24, 28, 6, colors[i], INK, 3.5);
  }
}

// 窗台下面的车身。尾巴画完后再盖一遍，挡住窗台以下的身体。
function skirt(ctx, g) {
  const ww = g.w - 24;
  ctx.fillStyle = '#a35a3c';
  ctx.fillRect(-ww / 2, g.sill, ww, 60);
  ctx.fillStyle = '#fdeeda';
  ctx.fillRect(-ww / 2, g.sill + 60, ww, g.counter - g.sill - 60);
  cream(ctx, -ww / 2, ww / 2, g.sill + 60);
}

function awning(ctx, g) {
  const half = g.w / 2 - 2;
  const n = 9;
  const w = (half * 2) / n;
  const y = g.awning;
  for (let i = 0; i < n; i++) {
    const x = -half + i * w;
    ctx.beginPath();
    ctx.moveTo(x, y - 4);
    ctx.lineTo(x + w, y - 4);
    ctx.lineTo(x + w, y + 32);
    ctx.arc(x + w / 2, y + 32, w / 2, 0, Math.PI);
    ctx.closePath();
    ctx.fillStyle = i % 2 ? '#fff6e6' : '#ec8a4e';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.5;
    ctx.stroke();
  }
  box(ctx, -half - 8, y - 14, half * 2 + 16, 18, 9, '#c9602f', INK, 5);
}

function sill(ctx, g) {
  const ww = g.w - 8;
  box(ctx, -ww / 2, g.sill - 12, ww, 26, 11, '#e9b77d', INK, 5.5);
  line(ctx, [[-ww / 2 + 16, g.sill - 3], [ww / 2 - 16, g.sill - 3]], '#f7d3a1', 5);
}

// cover：柜身往下补多少，要盖住顾客垂到台面以下的部分。
export function counter(ctx, g, cover = 60) {
  const width = g.right - g.left + 40;
  const x = g.left - 20;
  const { front } = g;
  if (hasArt('counter')) {
    // 柜身已经画进背景，这里只补最上面一条，盖住顾客垂下来的部分。抖音容器不支持 clip。
    const body = g.bottom - front + 20;
    blit(ctx, 'counter', x, front, width, cover, [0, BOARD, 1, BOARD + ((1 - BOARD) * cover) / body]);
    blit(ctx, 'counter', x, g.counter, width, front - g.counter, [0, 0, 1, BOARD]);
    line(ctx, [[g.left - 10, g.counter], [g.right + 10, g.counter]], INK, 5);
    return;
  }
  ctx.fillStyle = '#efc48d';
  ctx.fillRect(x, g.counter, width, front - g.counter);
  for (let y = g.counter + 46; y < front; y += 48) line(ctx, [[g.left, y], [g.right, y]], 'rgba(178,116,66,.28)', 4);
  for (const [px, py, len] of [[-0.42, 24, 90], [0.3, 70, 120], [-0.2, 118, 70], [0.4, 166, 80]]) line(ctx, [[px * g.w, g.counter + py], [px * g.w + len, g.counter + py]], 'rgba(178,116,66,.22)', 4);
  ctx.fillStyle = '#ffe2b4';
  ctx.fillRect(x, g.counter, width, 12);
  line(ctx, [[g.left - 10, g.counter], [g.right + 10, g.counter]], INK, 6);
  ctx.fillStyle = '#c4845a';
  ctx.fillRect(x, front, width, g.bottom - front + 20);
  ctx.fillStyle = '#d99b6c';
  ctx.fillRect(x, front, width, 16);
  line(ctx, [[g.left - 10, front], [g.right + 10, front]], INK, 5);
  for (let px = Math.ceil(g.left / 90) * 90; px < g.right; px += 90) line(ctx, [[px, front + 22], [px, g.bottom]], 'rgba(120,68,42,.2)', 5);
}

// 台面图里上面这么多是台面，下面是木板。
const BOARD = 0.19;
// 车图里几条线的位置（占图高、图宽的比例）：货厢地板前沿，和地板横向的两端。
const VAN = { lip: 0.6, left: 0.14, right: 0.86, foot: 0.7 };

// 地板前沿对准窗台那条线，店长站的位置就不用变。
function vanRect(g) {
  const f = sizeOf('truck');
  const w = g.van;
  const h = (w * f.h) / f.w;
  return { x: -w / 2, y: g.sill - VAN.lip * h, w, h };
}

// 店长身后的车。
export function truckBack(ctx, g, t) {
  if (!hasArt('truck')) { lights(ctx, g, t); awning(ctx, g); }
}

// 盖住店长腿的那截车身。
export function truckFront(ctx, g) {
  if (!hasArt('truck')) { skirt(ctx, g); sill(ctx, g); return; }
  const r = vanRect(g);
  const part = [VAN.left, VAN.lip, VAN.right, VAN.foot];
  blit(ctx, 'truck', r.x + part[0] * r.w, r.y + part[1] * r.h, (part[2] - part[0]) * r.w, (part[3] - part[1]) * r.h, part);
}

export function backdrop(ctx, g) {
  scenery(ctx, g);
  blit(ctx, 'counter', g.left - 20, g.front, g.right - g.left + 40, g.bottom - g.front + 20, [0, BOARD, 1, 1]);
}

function scenery(ctx, g) {
  if (hasArt('bg-park')) {
    // 等比铺满整屏，地面对到车轮附近。
    const f = sizeOf('bg-park');
    const k = Math.max((g.right - g.left) / f.w, (g.bottom - g.top) / f.h);
    blit(ctx, 'bg-park', (-f.w * k) / 2, g.top, f.w * k, f.h * k);
  } else park(ctx, g);
  if (!hasArt('truck')) { truck(ctx, g); return; }
  const r = vanRect(g);
  ell(ctx, 0, r.y + r.h - 8, r.w * 0.42, 20, 'rgba(90,58,46,.22)');
  blit(ctx, 'truck', r.x, r.y, r.w, r.h);
}

function lights(ctx, g, t) {
  const half = g.w / 2 + 40;
  const y = g.awning - 34;
  for (const side of [-1, 1]) {
    line(ctx, [[side * 128, y - 8], [side * (half * 0.75), y + 26, side * (half + 6), y - 2]], '#8a5a45', 3);
    for (let i = 1; i < 5; i++) {
      const u = i / 5;
      const x = side * (128 + (half - 122) * u);
      const by = y - 8 + Math.sin(u * Math.PI) * 15 + 8;
      const on = 0.55 + 0.45 * Math.sin(t * 2.4 + i * 1.7 + side);
      ell(ctx, x, by, 15, 15, `rgba(255,226,130,${(0.35 * on).toFixed(3)})`);
      ell(ctx, x, by, 7, 8, on > 0.5 ? '#ffe28a' : '#f8c76a', INK, 3);
    }
  }
}

// 天色随一天推进：正午 → 金色傍晚 → 暮色。
export function daylight(ctx, g, p) {
  const gold = Math.max(0, Math.min(1, (p - 0.45) / 0.35)) * 0.13;
  const dusk = Math.max(0, Math.min(1, (p - 0.78) / 0.22)) * 0.17;
  if (gold > 0) { ctx.fillStyle = `rgba(255,150,70,${gold.toFixed(3)})`; ctx.fillRect(g.left, g.top, g.right - g.left, g.bottom - g.top); }
  if (dusk > 0) { ctx.fillStyle = `rgba(86,62,120,${dusk.toFixed(3)})`; ctx.fillRect(g.left, g.top, g.right - g.left, g.bottom - g.top); }
}

// 四边压进来的红光：有人快等不及了，或者进了爆单。
export function alarm(ctx, g, strength, rgb) {
  if (strength <= 0.01) return;
  const w = g.right - g.left;
  const h = g.bottom - g.top;
  const edge = (x0, y0, x1, y1, x, y, ww, hh) => {
    const grad = ctx.createLinearGradient(x0, y0, x1, y1);
    grad.addColorStop(0, `rgba(${rgb},${(0.5 * strength).toFixed(3)})`);
    grad.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, ww, hh);
  };
  edge(g.left, 0, g.left + 90, 0, g.left, g.top, 90, h);
  edge(g.right, 0, g.right - 90, 0, g.right - 90, g.top, 90, h);
  edge(0, g.top, 0, g.top + 130, g.left, g.top, w, 130);
  edge(0, g.bottom, 0, g.bottom - 130, g.left, g.bottom - 130, w, 130);
}
