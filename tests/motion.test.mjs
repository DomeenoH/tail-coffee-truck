import test from 'node:test';
import assert from 'node:assert/strict';
import { drawBench } from '../project/src/bench.js';
import { createDay } from '../project/src/day.js';
import { rebound } from '../project/src/draw.js';
import { createFx } from '../project/src/fx.js';
import { drawPick } from '../project/src/panels.js';
import { CARDS } from '../project/src/rogue.js';
import { makeLayout } from '../project/src/stage.js';

const layout = makeLayout(390, 844, 1, null, 'detail');

// 无图 Canvas 记录实际绘制的文字、路径和缩放，不依赖贴图。
function canvas() {
  const labels = [];
  const fills = [];
  let depth = 0;
  const finite = (...args) => assert.ok(args.every(Number.isFinite));
  return {
    globalAlpha: 1, labels, fills, get depth() { return depth; },
    save() { depth++; }, restore() { depth--; },
    beginPath() {}, closePath() {}, stroke() {}, fill() { fills.push(this.fillStyle); },
    moveTo: finite, lineTo: finite, arc: finite, arcTo: finite, ellipse: finite, fillRect: finite,
    quadraticCurveTo: finite, bezierCurveTo: finite, translate: finite, rotate: finite,
    scale(x, y) { finite(x, y); assert.ok(x >= 0 && y >= 0); },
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
  assert.equal(render(0.75), render(0));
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
