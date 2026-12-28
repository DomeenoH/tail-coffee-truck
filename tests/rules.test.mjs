import assert from 'node:assert/strict';
import test from 'node:test';
import { parseSave } from '../project/src/archive.js';
import { createDay } from '../project/src/day.js';
import { NPC, NPCS, npcAt, rollNpc } from '../project/src/npcs.js';
import { CARDS, HEAT, OFFER, PLANS, PREP, PUMP, ROUNDS, drawOffer, makeOrders, statsFor } from '../project/src/rules.js';
import { freshRun, meet, pickCard, session, settle, takeFeedGift } from '../project/src/session.js';
import { playDay, random } from '../tools/balance.mjs';

const item = (kind) => ({ kind, done: false });
function setup(options = {}) {
  const log = [];
  const day = createDay({ rand: random(3), emit: (type, data) => log.push([type, data]), ...options });
  return { day, log, has: (type) => log.some(([name]) => name === type), last: () => log[log.length - 1] };
}
// 直接进出餐阶段，并且不再自动来客。
function serving(options) {
  const s = setup(options);
  s.day.phase = 'serve';
  s.day.next = s.day.orders.length;
  return s;
}
const run = (day, sec) => { for (let i = 0; i < Math.round(sec * 60); i++) day.tick(1 / 60); };
const pump = (day, station, times) => { for (let i = 0; i < times; i++) day.pump(station); };

test('备料：搓第一下才开始计时，时间到自动开门', () => {
  const { day, has } = setup();
  run(day, 3);
  assert.equal(day.left, PREP);
  day.pump('coffee');
  run(day, PREP + 0.1);
  assert.equal(day.phase, 'serve');
  assert.ok(has('count') && has('open'));
});

test('备料阶段没有客人，也不能做杯', () => {
  const { day } = setup();
  pump(day, 'coffee', PUMP.taps);
  assert.equal(day.stock.coffee, 1);
  assert.equal(day.make('americano'), false);
  run(day, 5);
  assert.equal(day.customers.length, 0);
});

test('出餐时现搓只有一半效率', () => {
  const { day } = serving();
  pump(day, 'milk', PUMP.taps);
  assert.equal(day.stock.milk, 0);
  pump(day, 'milk', PUMP.taps);
  assert.equal(day.stock.milk, 1);
});

test('预告和真正来的订单一致', () => {
  const { day } = setup({ n: 4 });
  const cups = day.orders.flatMap((order) => order.items);
  assert.equal(day.forecast.guests, PLANS[3].guests);
  assert.equal(day.forecast.cups, cups.length);
  const count = (kind) => cups.filter((i) => i.kind === kind).length;
  assert.ok(PLANS[3].menu.every((kind) => count(kind) <= count(day.forecast.fav)));
});

test('热度搓满进爆单，一下顶两下，结束后清零', () => {
  const { day, has } = setup();
  day.heat = 1 - HEAT.perTap / 2;
  day.pump('milk');
  assert.ok(has('fever'));
  const before = day.prog.milk;
  day.pump('milk');
  assert.equal(day.prog.milk - before, HEAT.power);
  run(day, HEAT.fever + 0.1);
  assert.deepEqual([day.fever, day.heat], [0, 0]);
});

test('递给最急的那位，齐了自动收钱', () => {
  const { day, has } = serving();
  day.seat({ items: [item('latte')] });
  day.seat({ items: [item('latte'), item('americano')] });
  const [calm, rushed] = day.customers;
  rushed.patience = 3;
  day.tray[0] = { id: 90, kind: 'latte' };
  day.serve(0);
  assert.deepEqual([rushed.items[0].done, calm.items[0].done, has('paid')], [true, false, false]);
  day.tray[0] = { id: 91, kind: 'americano' };
  day.serve(0);
  assert.ok(has('paid') && day.income > 0);
  assert.equal(day.served, 1);
});

test('料不够、台面满了都做不出来，也不扣料', () => {
  const { day, last } = serving();
  assert.equal(day.make('latte'), false);
  assert.equal(last()[1].why, 'lack');
  day.stock.coffee = 1;
  day.tray.fill({ id: 1, kind: 'latte' });
  assert.equal(day.make('americano'), false);
  assert.equal(last()[1].why, 'tray');
  assert.equal(day.stock.coffee, 1);
});

test('没人要的先提醒，再点一次才倒掉', () => {
  const { day, has } = serving();
  day.tray[0] = { id: 5, kind: 'latte' };
  assert.equal(day.serve(0), false);
  assert.ok(day.tray[0]);
  day.serve(0);
  assert.equal(day.tray[0], null);
  assert.ok(has('dump'));
});

test('越火越急：连击高了，新客人耐心更短', () => {
  const { day } = serving();
  day.seat({ items: [item('latte')] });
  day.combo = 8;
  day.seat({ items: [item('latte')] });
  assert.ok(day.customers[1].max < day.customers[0].max * 0.5);
});

test('气跑超过上限就提前结束，算没过', () => {
  const { day } = setup();
  day.pump('coffee');
  run(day, 90);
  assert.ok(day.over);
  assert.equal(day.lost, day.allow + 1);
  assert.equal(day.passed(), false);
});

test('压轴的单独来；气跑压轴直接算没过', () => {
  const { day, has } = setup({ n: ROUNDS });
  const boss = day.orders[day.orders.length - 1];
  assert.ok(boss.boss && boss.items.length === PLANS[ROUNDS - 1].boss);
  day.phase = 'serve';
  day.next = day.orders.length - 1;
  day.results = Array(day.next).fill(true);
  day.served = day.next;
  run(day, 1);
  assert.ok(has('boss'));
  assert.equal(day.customers.length, 1);
  run(day, 40);
  assert.ok(day.over && !day.passed());
});

test('Feed 跟着提示单击 7 下做完一单，不会有人走', () => {
  const { day } = setup({ casual: true });
  let taps = 0;
  while (!day.served && taps < 20) {
    const h = day.hint();
    if (h.act === 'pump') day.pump(h.station);
    if (h.act === 'make') day.make(h.kind);
    if (h.act === 'serve') day.serve(h.at);
    taps += 1;
    run(day, 1);
  }
  assert.equal(taps, 7);
  assert.equal(day.heat + day.combo, 0);
  run(day, 120);
  assert.equal(day.lost, 0);
  assert.equal(day.customers.length, 3);
});

test('每张强化卡都真的有用，抽到的三张不重复、不超上限', () => {
  for (const [key, card] of Object.entries(CARDS)) {
    for (let k = 1; k <= card.max; k++) assert.notDeepEqual(statsFor(Array(k).fill(key)), statsFor(Array(k - 1).fill(key)), key);
  }
  const held = ['third', 'quick', 'quick', 'keep'];
  for (let seed = 0; seed < 60; seed++) {
    const offer = drawOffer(random(seed), held);
    assert.equal(new Set(offer).size, OFFER);
    assert.ok(!offer.some((key) => held.includes(key)));
  }
});

test('强化卡效果：第 3 份变双份、余香停耐心、贪心翻倍收入', () => {
  const third = setup({ cards: ['third'] }).day;
  pump(third, 'coffee', PUMP.taps * 3);
  assert.equal(third.stock.coffee, 4);
  const pay = (cards) => {
    const { day } = serving({ cards });
    day.seat({ items: [item('latte')] });
    day.seat({ items: [item('americano')] });
    run(day, 0.6);
    day.tray[0] = { id: 1, kind: 'latte' };
    day.serve(0);
    return day;
  };
  assert.equal(pay(['greed']).income, pay([]).income * 2);
  const calm = pay(['calm']);
  const other = calm.customers[1];
  const left = other.patience;
  run(calm, 1.5);
  assert.equal(other.patience, left);
  run(calm, 1);
  assert.ok(other.patience < left);
});

test('一轮流程：过关选卡进下一局，没过回第 1 局，通关记一次', () => {
  session.save.run = freshRun();
  const day = { income: 100, stock: { coffee: 3, milk: 1 }, stats: { keep: false }, passed: () => true };
  assert.equal(settle(day, random(1)).kind, 'next');
  const { offer } = session.save.run;
  assert.equal(offer.length, OFFER);
  assert.equal(pickCard('不存在'), false);
  assert.ok(pickCard(offer[0]));
  assert.deepEqual([session.save.run.round, session.save.run.cards, session.save.run.offer], [2, [offer[0]], null]);
  assert.equal(session.save.run.stock.coffee, 0);
  settle({ ...day, stats: { keep: true } }, random(1));
  assert.equal(session.save.run.stock.coffee, 3);
  assert.equal(settle({ ...day, passed: () => false }).kind, 'lose');
  assert.deepEqual(session.save.run, freshRun());
  assert.deepEqual([session.save.best.round, session.save.best.score], [2, 300]);
  session.save.run.round = ROUNDS;
  assert.equal(settle(day).kind, 'win');
  assert.equal(session.save.best.wins, 1);
});

test('Feed 做成过一单，第一局多两份料，只送一次', () => {
  session.save.run = freshRun();
  session.feedDay = { served: 0 };
  assert.equal(takeFeedGift(), false);
  session.feedDay.served = 1;
  assert.equal(takeFeedGift(), true);
  assert.equal(takeFeedGift(), false);
  assert.deepEqual(session.save.run.stock, { coffee: 1, milk: 1 });
});

test('云档只认合法内容，旧版进度不继承', () => {
  const save = { v: 3, run: { ...freshRun(), round: 3, cards: ['quick', 'keep'] }, best: { round: 2, score: 500, wins: 0 } };
  assert.equal(parseSave(JSON.stringify(save)).run.round, 3);
  assert.equal(parseSave('{"v":2,"day":3,"coins":10,"up":{},"stars":[]}'), null);
  assert.throws(() => parseSave(JSON.stringify({ ...save, run: { ...save.run, round: 9 } })));
  assert.throws(() => parseSave(JSON.stringify({ ...save, run: { ...save.run, cards: ['toString'] } })));
});

test('搓得快明显打得更远', () => {
  const total = (hand) => Array.from({ length: 30 }, (_, i) => playDay({ n: 3 }, hand, random(i)).passed()).filter(Boolean).length;
  assert.ok(total([7.5, 0.3]) > total([4, 0.6]) + 10);
});

test('特殊客人低频出现，一局最多一位，不打头也不压轴', () => {
  const rand = random(9);
  const rolls = Array.from({ length: 4000 }, () => rollNpc(rand, {}));
  const share = rolls.filter(Boolean).length / rolls.length;
  assert.ok(Math.abs(share - NPC.chance) < 0.04);
  assert.deepEqual([...new Set(rolls.filter(Boolean).map((npc) => npc.name))].sort(), Object.values(NPCS).map((npc) => npc.name).sort());
  for (let seed = 0; seed < 50; seed++) {
    const orders = makeOrders(random(seed), PLANS[5], PLANS[5].guests, npcAt('xingsui', 1));
    assert.equal(orders.filter((order) => order.npc).length, 1);
    assert.ok(!orders[0].npc && !orders[orders.length - 1].npc);
  }
});

test('时闲只点咖啡，有加浓时大多点加浓，一次至少两杯', () => {
  const kinds = [];
  for (let seed = 0; seed < 200; seed++) {
    const { items } = makeOrders(random(seed), PLANS[3], 11, npcAt('shixian', 1)).find((order) => order.npc);
    assert.ok(items.length >= 2);
    kinds.push(...items.map((i) => i.kind));
  }
  assert.ok(kinds.every((kind) => ['strong', 'americano'].includes(kind)));
  assert.ok(kinds.filter((kind) => kind === 'strong').length / kinds.length > 0.65);
  const early = makeOrders(random(1), PLANS[0], 6, npcAt('shixian', 1)).find((order) => order.npc);
  assert.ok(early.items.every((i) => i.kind === 'americano'));
});

test('瑞凛先怕生，见到第三次起变熟客；其他人不变', () => {
  assert.ok(npcAt('ruilin', NPC.familiar - 1).shy);
  assert.deepEqual([npcAt('ruilin', NPC.familiar).shy, npcAt('ruilin', NPC.familiar).tag], [false, '熟客']);
  assert.notDeepEqual(npcAt('ruilin', 1).hello, npcAt('ruilin', NPC.familiar).hello);
  assert.deepEqual(npcAt('xingsui', 1), npcAt('xingsui', 9));
  session.save.met = {};
  meet('ruilin');
  meet('ruilin');
  const always = () => 0.49;
  NPC.chance = 1;
  const next = Array.from({ length: 40 }, (_, i) => rollNpc(random(i), session.save.met)).find((npc) => npc.id === 'ruilin');
  NPC.chance = 0.5;
  assert.equal(next.tag, '熟客');
  assert.ok(rollNpc(always, {}));
});

test('星遂和雪碧澄的台词不重样，也没有编的人设标签', () => {
  const lines = (id) => ['hello', 'praise', 'urge', 'grumble'].flatMap((key) => NPCS[id][key]);
  assert.ok(!lines('xingsui').some((line) => lines('xuebicheng').includes(line)));
  assert.ok(!NPCS.xingsui.tag && !NPCS.xuebicheng.tag);
});

test('特殊客人的图没到，就换成随机顾客，订单照旧', () => {
  for (const ready of [true, false]) {
    const { day } = serving({ npc: npcAt('shixian', 1), npcReady: () => ready });
    const order = day.orders.find((o) => o.npc);
    day.seat(order);
    const [c] = day.customers;
    assert.equal(c.kind === 'npc-shixian', ready);
    assert.equal(Boolean(c.npc), ready);
    assert.equal(c.items, order.items);
  }
});

test('老存档没有见面次数也能读，乱写的不收', () => {
  const old = { v: 3, run: { ...freshRun(), round: 2 }, best: { round: 1, score: 90, wins: 0 } };
  assert.deepEqual(parseSave(JSON.stringify(old)).met, {});
  assert.deepEqual(parseSave(JSON.stringify({ ...old, met: { ruilin: 2 } })).met, { ruilin: 2 });
  assert.throws(() => parseSave(JSON.stringify({ ...old, met: { someone: 1 } })));
  assert.throws(() => parseSave(JSON.stringify({ ...old, met: { ruilin: -1 } })));
});
