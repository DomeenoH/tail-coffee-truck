import test from 'node:test';
import assert from 'node:assert/strict';
import { benchRects, drawBench } from '../project/src/bench.js';
import { createDay } from '../project/src/day.js';
import { rebound } from '../project/src/draw.js';
import { createFx } from '../project/src/fx.js';
import { drawPick } from '../project/src/panels.js';
import { CARDS } from '../project/src/rogue.js';
import { createShop } from '../project/src/shop.js';
import { makeLayout } from '../project/src/stage.js';

const layout = makeLayout(390, 844, 1, null, 'detail');

// 无图 Canvas 记录实际绘制的文字、路径和缩放，不依赖贴图。
function canvas(allowMirror = false) {
  const labels = [];
  const fills = [];
  const strokes = [];
  const alpha = [];
  let depth = 0;
  const finite = (...args) => assert.ok(args.every(Number.isFinite));
  return {
    globalAlpha: 1, labels, fills, strokes, get depth() { return depth; },
    save() { depth++; alpha.push(this.globalAlpha); }, restore() { depth--; this.globalAlpha = alpha.pop(); },
    beginPath() {}, closePath() {}, stroke() { strokes.push(this.strokeStyle); }, fill() { fills.push(this.fillStyle); },
    moveTo: finite, lineTo: finite, arc: finite, arcTo: finite, ellipse: finite, fillRect: finite,
    quadraticCurveTo: finite, bezierCurveTo: finite, translate: finite, rotate: finite,
    scale(x, y) { finite(x, y); if (!allowMirror) assert.ok(x >= 0 && y >= 0); },
    createLinearGradient: () => ({ addColorStop() {} }),
    strokeText() {}, fillText(str) { labels.push(str); }, measureText: () => ({ width: 100 }),
  };
}

test('按键先压下，再小幅回弹，松开后复位', () => {
  assert.equal(rebound(1), 1);
  assert.ok(rebound(0.3) < 0 && rebound(0.3) > -0.25);
  assert.equal(rebound(0), 0);
  assert.equal(rebound(undefined), 0);
});

test('翻卡不镜像文字，三张卡在解锁前依次亮明', () => {
  const run = { round: 2, cards: [], offer: ['quick', 'tray', 'auto'] };
  const names = run.offer.map((k) => CARDS[k].name);
  for (const [age, n] of [[0.4, 0], [0.59, 1], [0.73, 2], [1, 3], [1.2, 3]]) {
    const ctx = canvas();
    drawPick(ctx, layout, { run, age, t: age, picked: null });
    assert.deepEqual(ctx.labels.filter((s) => names.includes(s)), names.slice(0, n));
    assert.equal(ctx.depth, 0);
  }
});

test('360×640 六格托盘在静音键上方，每格至少 40 像素，点击不重叠', () => {
  const snapshot = { safeArea: { left: 16, right: 344, top: 92, bottom: 606 }, avoidAreas: [{ left: 300, right: 360, top: 550, bottom: 606 }] };
  const day = createDay({ cards: ['tray'], up: { tray: 1 } });
  day.phase = 'serve';
  for (const dpr of [1, 2, 3]) {
    const g = makeLayout(360, 640, dpr, snapshot, 'detail');
    const { tray, machines } = benchRects(g, day);
    assert.equal(tray.length, 6);
    assert.ok(tray.every((r, i) => Math.min(r.w, r.h) * g.k / dpr >= 40 && (!i || r.x > tray[i - 1].x + tray[i - 1].w)));
    assert.ok((g.ox + (tray[5].x + tray[5].w) * g.k) / dpr <= 316);
    assert.ok((g.ox + (machines[1].x + machines[1].w) * g.k) / dpr <= 300);
  }
});

test('四种饮品分别出现涟漪、拉花、三颗棉花糖和双股热气，渐显不影响相邻格', () => {
  const day = createDay({ n: 4 });
  day.phase = 'serve';
  const render = (kind, progress) => {
    day.tray[0] = { kind };
    const ctx = canvas();
    drawBench(ctx, layout, day, 0, { press: {}, shake: {}, pour: { 0: 1 - progress } });
    assert.equal(ctx.depth, 0);
    assert.equal(ctx.globalAlpha, 1);
    return ctx;
  };
  for (const kind of day.plan.menu) {
    for (const progress of [0, 0.25, 0.48, 0.56, 0.75, 0.85, 1]) render(kind, progress);
  }
  const count = (colors, color) => colors.filter((c) => c === color).length;
  assert.equal(count(render('americano', 0.67).strokes, '#ffc16e'), 1);
  assert.equal(count(render('latte', 0.67).fills, '#fff7ea'), count(render('latte', 0.25).fills, '#fff7ea') + 1);
  assert.equal(count(render('cocoa', 0.67).strokes, '#dba281'), 3);
  assert.equal(count(render('strong', 0.67).strokes, '#fff7ea'), 2);
});

test('六格托盘双响两杯可立即递出，飞杯不等动画，空格不残留注液', () => {
  const day = createDay({ cards: ['tray', 'twin', 'auto'], up: { tray: 1 }, rand: () => 0, stock: { coffee: 2, milk: 2 } });
  day.phase = 'serve';
  day.seat({ items: [{ kind: 'latte' }, { kind: 'latte' }] });
  assert.ok(day.make('latte'));
  assert.equal(day.tray.length, 6);
  assert.ok(day.tray[1]);
  const render = (left) => {
    const ctx = canvas();
    drawBench(ctx, layout, day, 0, { press: {}, shake: {}, pour: { 0: left, 1: left } });
    assert.equal(ctx.depth, 0);
    return ctx.fills.length;
  };
  const mid = render(0.75);
  assert.ok(day.serve(0));
  assert.ok(render(0.75) < mid);
  day.tick(0.016);
  assert.equal(day.served, 1);
  for (const left of [0.75, 0.4, 0.22, 0.1]) assert.equal(render(left), render(0));
});

test('满屏彩带仍能递杯、收款，清场不触发上一局回调', () => {
  const fx = createFx();
  let hits = 0;
  const onLand = () => hits++;
  for (let i = 0; i < 3; i++) fx.confetti({ left: -300, right: 300, top: 0 });
  fx.toss('latte', 0, 0, 20, 30, 76, { drink: true, onLand });
  fx.coins(0, 0, 20, 30, 14, onLand);
  for (let i = 0; i < 120; i++) fx.tick(1 / 60);
  assert.equal(hits, 2);
  fx.toss('latte', 0, 0, 20, 30, 76, { drink: true, onLand });
  fx.clear();
  fx.tick(1);
  assert.equal(hits, 2);
});

test('待机由客人招呼、店长回应，回菜单重置，不会自动开局', () => {
  const shop = createShop('detail');
  shop.setLayout(layout);
  const idle = (steps) => {
    for (let i = 0; i < steps; i++) shop.tick(0.05);
    const ctx = canvas(true); // 树影和小动物的耳朵左右对称。
    shop.drawIdle(ctx);
    assert.equal(ctx.depth, 0);
    assert.equal(shop.day, null);
    return ctx.fills;
  };
  assert.ok(!idle(20).includes('#ff826d'));
  assert.ok(idle(16).includes('#ff826d'));
  assert.ok(idle(10).includes('#ffe37a'));
  assert.ok(!idle(16).includes('#ff826d'));
  shop.open(createDay());
  shop.close();
  assert.ok(!idle(1).includes('#ff826d'));
});
