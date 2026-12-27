import assert from 'node:assert/strict';
import test from 'node:test';
import { createDay } from '../project/src/day.js';
import { ACT, DAY, MENU, clockText, createOrder, gradeFor, nextAct, patienceAt, randomOrder, spawnGapAt, tapStep, tickOrder, tipFor } from '../project/src/rules.js';
import { playDay, seeded } from '../tools/balance.mjs';

test('菜单价格与步骤和 GAME-SPEC 一致', () => {
  const spec = {
    americano: [15, 'brew lid paw serve'],
    latte: [20, 'brew froth pour lid paw serve'],
    strong: [24, 'brew brew froth pour lid paw serve'],
    cocoa: [18, 'froth pour lid paw serve'],
  };
  for (const [id, [price, steps]] of Object.entries(spec)) {
    assert.equal(MENU[id].price, price);
    assert.equal(MENU[id].steps.join(' '), steps);
  }
});

test('每步 0.4–1.0 秒，萃取最慢，贴纸最快', () => {
  const durs = Object.values(ACT).map((a) => a.dur);
  assert.ok(durs.every((d) => d >= 0.4 && d <= 1));
  assert.equal(Math.max(...durs), ACT.brew.dur);
  assert.equal(Math.min(...durs), ACT.paw.dur);
});

test('按顺序点能做完，点错不改变进度', () => {
  for (const drink of Object.keys(MENU)) {
    const order = createOrder(drink);
    for (const act of MENU[drink].steps) {
      const wrong = Object.keys(ACT).find((a) => a !== act);
      const before = order.i;
      assert.equal(tapStep(order, wrong), 'wrong');
      assert.equal(order.i, before);
      assert.equal(tapStep(order, act), 'start');
      tickOrder(order, 1, () => {});
    }
    assert.equal(nextAct(order), null);
  }
});

test('制作中可以预存下一步，且只存一步', () => {
  const order = createOrder('latte');
  tapStep(order, 'brew');
  assert.equal(tapStep(order, 'froth'), 'queued');
  assert.equal(tapStep(order, 'pour'), 'busy');
  tickOrder(order, 1, () => {});
  assert.equal(order.busy.act, 'froth');
});

test('耐心 48→34 秒，间隔 7.5→3.2 秒，时钟 11:00→18:00', () => {
  assert.deepEqual([patienceAt(0), patienceAt(95)], [48, 34]);
  assert.equal(spawnGapAt(0), 7.5);
  assert.ok(Math.abs(spawnGapAt(95) - 3.2) < 1e-9);
  assert.deepEqual([clockText(0), clockText(95)], ['11:00', '18:00']);
});

test('评级线', () => {
  assert.deepEqual([420, 419, 300, 299, 190, 189].map(gradeFor), ['S', 'A', 'A', 'B', 'B', 'C']);
});

test('小费随耐心和连击增长', () => {
  assert.ok(tipFor(20, 1, 0) > tipFor(20, 0.2, 0));
  assert.ok(tipFor(20, 0.5, 8) > tipFor(20, 0.5, 0));
});

test('约一半订单带备注，且备注和饮品说得通', () => {
  const rand = seeded(7);
  const orders = Array.from({ length: 4000 }, () => randomOrder(rand, 40, true));
  const share = orders.filter((o) => o.note).length / orders.length;
  assert.ok(share > 0.46 && share < 0.54, String(share));
  assert.ok(orders.every((o) => !o.note || MENU[o.drink].notes.includes(o.note)));
});

test('同屏最多三位；没人理会时顾客会走，连击清零', () => {
  const events = [];
  const day = createDay({ rand: seeded(3), emit: (type) => events.push(type) });
  day.combo = 5;
  while (!day.over) {
    day.tick(1 / 60);
    assert.ok(day.customers.length <= DAY.slots);
  }
  assert.ok(day.lost > 0);
  assert.equal(day.combo, 0);
  assert.equal(day.t, 95);
  assert.equal(events.at(-1), 'over');
});

test('可以切换顾客，已离开的切不过去', () => {
  const day = createDay({ rand: seeded(5) });
  while (day.waiting().length < 2) day.tick(1 / 60);
  const [a, b] = day.waiting();
  assert.equal(day.selected, a.id);
  assert.ok(day.select(b.id));
  assert.equal(day.current().id, b.id);
  assert.ok(!day.select(99999));
});

test('乌鸦：放跑少一份骨头，赶走不少', () => {
  for (const shoo of [false, true]) {
    const day = createDay({ rand: seeded(11) });
    day.crowIn = 0.1;
    while (!day.crow) day.tick(1 / 60);
    for (let i = 0; i < 150; i++) day.tick(1 / 60);
    if (shoo) assert.ok(day.shoo());
    for (let i = 0; i < 150; i++) day.tick(1 / 60);
    assert.equal(day.crow, null);
    assert.equal(day.bones, shoo ? 60 : 59);
  }
});

test('评级分布：手快能拿 S，普通人 A/B，发呆是 C', () => {
  const avg = (skill) => {
    const runs = Array.from({ length: 60 }, (_, i) => playDay(skill, i + 1).income);
    return runs.reduce((a, b) => a + b, 0) / runs.length;
  };
  assert.ok(avg({ react: 0.12, miss: 0 }) >= 420);
  const normal = avg({ react: 0.55, miss: 0.05 });
  assert.ok(normal >= 300 && normal < 480, String(normal));
  assert.ok(avg({ react: 3.2, miss: 0.2 }) < 190);
});

test('Feed 轻松模式：始终三位顾客，不走人不收摊；做到一半的单能带进详情', () => {
  const feed = createDay({ rand: seeded(9), casual: true });
  assert.equal(feed.customers.length, 3);
  for (let i = 0; i < 60 * 130; i++) feed.tick(1 / 60);
  assert.deepEqual([feed.over, feed.lost, feed.customers.length], [false, 0, 3]);
  feed.tap(nextAct(feed.current().order));
  for (let i = 0; i < 60; i++) feed.tick(1 / 60);
  const handed = feed.handOver();
  const day = createDay({ rand: seeded(1), first: handed });
  assert.equal(day.current().kind, handed.kind);
  assert.equal(day.current().order.i, 1);
});

test('每一步开始都会发 start 事件（声音靠它），不管是直接点还是预存', () => {
  const started = [];
  const day = createDay({ rand: seeded(2), emit: (type, data) => { if (type === 'start') started.push(data.act); } });
  day.tap('brew');
  day.tap('froth');
  for (let i = 0; i < 120; i++) day.tick(1 / 60);
  day.tap('pour');
  assert.deepEqual(started, ['brew', 'froth', 'pour']);
});
