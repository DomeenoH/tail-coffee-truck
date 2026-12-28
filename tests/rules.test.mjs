import assert from 'node:assert/strict';
import test from 'node:test';
import { parseSave } from '../project/src/archive.js';
import { guide, recovery } from '../project/src/guide.js';
import { createDay } from '../project/src/day.js';
import { NPC, NPCS, npcAt, rollNpc } from '../project/src/npcs.js';
import { CARDS, COMBOS, EVENTS, HARD, OFFER, UPGRADES, combosOf, drawOffer, priceOf, rollEvent, statsFor } from '../project/src/rogue.js';
import { HEAT, PLANS, PREP, PUMP, ROUNDS, makeOrders } from '../project/src/rules.js';
import { buyUpgrade, freshRun, meet, pickCard, reroll, session, settle, startRun, takeFeedGift } from '../project/src/session.js';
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
  const day = { n: 1, treats: 0, income: 100, stock: { coffee: 3, milk: 1 }, stats: { keep: false, interest: 0 }, passed: () => true };
  assert.equal(settle(day, random(1)).kind, 'next');
  const { offer } = session.save.run;
  assert.equal(offer.length, OFFER);
  assert.equal(pickCard('不存在'), false);
  assert.ok(pickCard(offer[0]));
  assert.deepEqual([session.save.run.round, session.save.run.cards, session.save.run.offer], [2, [offer[0]], null]);
  assert.equal(session.save.run.stock.coffee, 0);
  settle({ ...day, stats: { keep: true, interest: 0 } }, random(1));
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
  for (const plan of PLANS) {
    for (let seed = 0; seed < 50; seed++) {
      const orders = makeOrders(random(seed), plan, plan.guests, npcAt('xingsui', 1));
      assert.equal(orders.filter((order) => order.npc).length, 1);
      assert.ok(!orders[0].npc && !orders.at(-1).npc);
    }
    const last = makeOrders(() => 0.999, plan, plan.guests, npcAt('xingsui', 1));
    assert.equal(last.at(-2).npc.id, 'xingsui');
    assert.equal(last.at(-1).boss, Boolean(plan.boss));
    const short = makeOrders(() => 0, plan, plan.boss ? 1 : 2, npcAt('xingsui', 1));
    assert.ok(!short.some((order) => order.npc));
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

// 直接递出一单，返回这一局。
function sell(options, kind = 'latte', extra = {}) {
  const { day } = serving(options);
  day.seat({ items: [item(kind)], ...extra });
  run(day, 0.6);
  day.tray[0] = { id: 1, kind };
  day.serve(0);
  return day;
}

test('每个组合都有用，凑不齐不触发', () => {
  for (const [key, { need }] of Object.entries(COMBOS)) {
    assert.deepEqual(combosOf(need), [key]);
    assert.deepEqual(combosOf(need.slice(0, 1)), []);
    const { combos, ...both } = statsFor(need);
    // 去掉组合后，两张卡各自的效果拼不出这个结果。
    const [a, b] = need.map((card) => statsFor([card]));
    assert.ok(Object.keys(both).some((k) => JSON.stringify(both[k]) !== JSON.stringify(a[k]) && JSON.stringify(both[k]) !== JSON.stringify(b[k])), key);
  }
});

test('永久升级每一级都有用，买到满级为止，骨头不够买不了', () => {
  const plain = ['shuffle', 'clover', 'gift'];
  for (const [key, { max }] of Object.entries(UPGRADES)) {
    for (let k = 1; k <= max && !plain.includes(key); k++) assert.notDeepEqual(statsFor([], { up: { [key]: k } }), statsFor([], { up: { [key]: k - 1 } }), key);
    session.save.up = {};
    session.save.bones = 0;
    assert.equal(buyUpgrade(key), false);
    session.save.bones = 9999;
    for (let k = 0; k < max; k++) assert.ok(buyUpgrade(key));
    assert.equal(priceOf(session.save.up, key), null);
    assert.equal(buyUpgrade(key), false);
  }
  session.save.up = {};
});

test('洗牌、见面礼从主菜单开张时生效', () => {
  session.save.run = freshRun();
  session.save.up = { shuffle: 1, gift: 1 };
  startRun(0, random(2));
  const { run: now } = session.save;
  assert.deepEqual([now.on, now.cards.length, now.rolls], [true, 1, 1]);
  assert.equal(CARDS[now.cards[0]].rare, 0);
  assert.ok(session.save.seen.includes(now.cards[0]));
  assert.equal(reroll(), false);
  now.offer = ['quick', 'keep', 'extra'];
  assert.ok(reroll(random(5)));
  assert.equal(now.offer.length, OFFER);
  assert.equal(reroll(), false);
  session.save.up = {};
});

test('骨头：输了也给，难度越高给得越多；通关解锁下一级难度', () => {
  const day = { n: ROUNDS, treats: 1, income: 200, stock: {}, stats: { keep: false, interest: 0.1 }, passed: () => true };
  session.save.hard = 0;
  session.save.bones = 0;
  session.save.run = { ...freshRun(), round: ROUNDS, on: true };
  const won = settle(day);
  assert.deepEqual([won.kind, won.unlocked, session.save.hard, won.score], ['win', true, 1, 220]);
  assert.equal(session.save.bones, won.bones);
  session.save.run = { ...freshRun(), on: true };
  const lost = settle({ ...day, n: 1, treats: 0, income: 0, passed: () => false });
  assert.ok(lost.bones > 0 && lost.bones < won.bones);
  startRun(HARD.max);
  assert.equal(session.save.run.hard, 1);
  const easy = statsFor([], { hard: 0 });
  const tough = statsFor([], { hard: HARD.max });
  assert.ok(tough.patience < easy.patience && tough.income > easy.income && tough.guests > easy.guests);
});

test('天气第 2 局才有，不连着两局一样，效果都生效', () => {
  const rand = random(4);
  assert.equal(rollEvent(rand, 1), null);
  for (let i = 0; i < 300; i++) assert.notEqual(rollEvent(rand, 2, 'rain'), 'rain');
  assert.ok(Array.from({ length: 200 }, () => rollEvent(rand, 2)).every((key) => key !== 'night'));
  for (const key of Object.keys(EVENTS)) assert.notDeepEqual(statsFor([], { event: key }), statsFor([]), key);
  assert.ok(sell({ event: 'snow' }, 'cocoa').income > sell({}, 'cocoa').income);
});

test('新卡：孤注一掷、飞杯、双响、冰点、火种、贵客、超新星', () => {
  const allin = setup({ cards: ['allin', 'extra'] }).day;
  assert.equal(allin.allow, 0);
  const auto = serving({ cards: ['auto'] }).day;
  auto.seat({ items: [item('latte')] });
  auto.stock = { coffee: 1, milk: 1 };
  auto.make('latte');
  run(auto, 1);
  assert.equal(auto.served, 1);
  const twin = serving({ cards: ['twin'], rand: () => 0.1 }).day;
  twin.stock = { coffee: 1, milk: 0 };
  twin.make('americano');
  assert.deepEqual([twin.tray.filter(Boolean).length, twin.stock.coffee], [2, 0]);
  const frost = serving({ cards: ['frost'] }).day;
  frost.seat({ items: [item('latte')] });
  frost.fever = 3;
  run(frost, 2);
  assert.equal(frost.customers[0].patience, frost.customers[0].max);
  assert.ok(sell({ cards: ['spark'] }).heat > 0.09);
  const guest = { npc: npcAt('xingsui', 1) };
  assert.equal(sell({ cards: ['vip'] }, 'latte', guest).income, sell({}, 'latte', guest).income * 3);
  const nova = setup({ cards: ['blaze', 'overheat'] }).day;
  nova.heat = 0.999;
  nova.pump('coffee');
  assert.deepEqual([nova.stock.coffee, nova.stock.milk], [3, 3]);
});

test('安全带：第一次气跑连击不断，第二次才断', () => {
  const { day } = serving({ up: { belt: 1 } });
  for (const left of [6, 0]) {
    day.combo = 6;
    day.seat({ items: [item('latte')] });
    run(day, 0.6);
    day.customers.find((c) => c.state === 'wait').patience = 0.001;
    run(day, 0.1);
    assert.equal(day.combo, left);
    run(day, 1.2);
  }
});

test('老存档补齐新字段；存满也不超过 B 站 1024 字节', () => {
  const old = { v: 3, run: { round: 3, cards: ['quick'], stock: { coffee: 0, milk: 0 }, score: 5, offer: null }, best: { round: 2, score: 9, wins: 0 } };
  const got = parseSave(JSON.stringify(old));
  assert.deepEqual([got.run.on, got.run.hard, got.bones, got.hard, got.seen], [true, 0, 0, 0, []]);
  assert.equal(parseSave(JSON.stringify({ ...old, run: { ...old.run, round: 1 } })).run.on, false);
  for (const bad of [{ bones: -1 }, { hard: 9 }, { up: { grinder: 9 } }, { up: { none: 1 } }, { seen: ['none'] }]) assert.throws(() => parseSave(JSON.stringify({ ...old, ...bad })));
  const keys = Object.keys(CARDS);
  const full = {
    v: 3, run: { ...freshRun(), round: 6, cards: keys.slice(0, 7), offer: keys.slice(7, 10), stock: { coffee: 99, milk: 99 }, score: 999999, event: 'bloom', hard: 5, rolls: 3, on: true },
    best: { round: 6, score: 999999, wins: 999 }, met: Object.fromEntries(Object.keys(NPCS).map((id) => [id, 999])), bones: 99999, hard: 5, seen: keys,
    up: Object.fromEntries(Object.entries(UPGRADES).map(([key, { max }]) => [key, max])),
  };
  assert.deepEqual(parseSave(JSON.stringify(full)).seen, keys);
  assert.ok(Buffer.byteLength(JSON.stringify(full)) < 1024, String(Buffer.byteLength(JSON.stringify(full))));
});

test('首局按实际缺口教两台机器，学会后只报数量，备齐后收起', () => {
  for (const first of ['coffee', 'milk']) {
    const { day } = setup({ rand: () => 0.9, stock: { coffee: 1, milk: 1 } });
    assert.equal(guide(day).target.station, 'coffee');
    pump(day, first, 8);
    const second = first === 'coffee' ? 'milk' : 'coffee';
    assert.equal(guide(day).target.station, second);
    pump(day, second, 8);
    assert.deepEqual(guide(day), { str: '咖啡还差4份' });
    day.stock.coffee = 6;
    assert.deepEqual(guide(day), { str: '奶泡还差4份' });
    day.stock.milk = 6;
    assert.equal(guide(day), null);
  }
});

test('全美式不教奶缸，已带够的原料也不指', () => {
  const { day } = setup({ rand: () => 0.3 });
  assert.deepEqual(day.forecast.need, { coffee: 6, milk: 0 });
  pump(day, 'coffee', 8);
  assert.deepEqual(guide(day), { str: '咖啡还差5份' });
  assert.equal(day.hint().station, 'coffee');
  const ready = setup({ rand: () => 0.9, stock: { coffee: 6 } }).day;
  assert.equal(guide(ready).target.station, 'milk');
});

test('满盘先递能送的杯，没人要只能提示，超时不能倒', () => {
  const { day, last } = serving();
  day.seat({ items: [item('latte')] });
  day.tray = day.tray.map((_, id) => ({ kind: 'americano', id }));
  assert.equal(day.make('latte'), false);
  assert.equal(last()[1].why, 'tray');
  assert.ok(guide(day).target.clear);
  assert.ok(day.tray.every(Boolean));
  day.serve(2);
  assert.equal(recovery(day, last()[1]).target.at, 2);
  run(day, 1.6);
  assert.equal(day.serve(2), false);
  assert.ok(day.tray[2]);
  assert.equal(day.serve(2), true);
  assert.equal(guide(day).target.station, 'coffee');
  Object.assign(day.stock, { coffee: 1, milk: 1 });
  assert.equal(guide(day).target.kind, 'latte');
  day.make('latte');
  assert.deepEqual(guide(day).target, { act: 'serve', at: 2 });
  day.serve(2);
  assert.ok(day.income > 0);
  assert.equal(guide(day), null);
});
