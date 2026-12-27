import assert from 'node:assert/strict';
import test from 'node:test';
import { parseSave } from '../project/src/archive.js';
import { createDay } from '../project/src/day.js';
import { DAY, HEAT, LAST_DAY, OVEN, UPGRADES, planFor, statsFor } from '../project/src/rules.js';
import { buy, session, settle } from '../project/src/session.js';
import { playDay, random } from '../tools/balance.mjs';

const item = (kind, ice = false) => ({ kind, ice, done: false });
function setup(options = {}) {
  const log = [];
  const day = createDay({ rand: random(3), emit: (type, data) => log.push([type, data]), ...options });
  day.spawnIn = Infinity;
  return { day, log, has: (type) => log.some(([name]) => name === type), last: () => log[log.length - 1] };
}
const run = (day, sec) => { for (let i = 0; i < Math.round(sec * 60); i++) day.tick(1 / 60); };
const pump = (day, station, times) => { for (let i = 0; i < times; i++) day.pump(station); };

test('连点够次数才出一份，点数越多出得越多', () => {
  const { day } = setup();
  pump(day, 'coffee', 8);
  assert.equal(day.stock.coffee, 0);
  pump(day, 'coffee', 1);
  assert.equal(day.stock.coffee, 1);
});

test('原料满了不再推进', () => {
  const { day, last } = setup();
  day.stock.coffee = day.stats.stock;
  assert.equal(day.pump('coffee'), false);
  assert.equal(last()[1].why, 'full');
});

test('热度点满进爆单，爆单一下顶两下，结束后清零', () => {
  const { day, has } = setup();
  day.heat = 1 - HEAT.perTap / 2;
  day.pump('milk');
  assert.ok(has('fever'));
  const before = day.prog.milk;
  day.pump('milk');
  assert.equal(day.prog.milk - before, HEAT.power);
  run(day, HEAT.fever + 0.1);
  assert.equal(day.fever, 0);
  assert.equal(day.heat, 0);
});

test('停手热度会掉', () => {
  const { day } = setup();
  pump(day, 'coffee', 5);
  const { heat } = day;
  run(day, 1);
  assert.ok(day.heat < heat);
});

test('原料不够、台面满了都做不出来', () => {
  const { day, last } = setup();
  assert.equal(day.make('latte'), false);
  assert.equal(last()[1].why, 'lack');
  day.stock.coffee = 1;
  day.tray.fill({ id: 1, kind: 'latte', ice: false });
  assert.equal(day.make('americano'), false);
  assert.equal(last()[1].why, 'tray');
  assert.equal(day.stock.coffee, 1);
});

test('递给最急的那位，拼单齐了才付钱，钱要自己收', () => {
  const { day, has } = setup();
  day.seat([item('latte')]);
  day.seat([item('latte'), item('americano')]);
  run(day, 1);
  const [calm, rushed] = day.customers;
  rushed.patience = 3;
  day.tray[0] = { id: 90, kind: 'latte', ice: false };
  day.serve(0);
  assert.equal(rushed.items[0].done, true);
  assert.equal(calm.items[0].done, false);
  assert.equal(has('paid'), false);
  day.tray[0] = { id: 91, kind: 'americano', ice: false };
  day.serve(0);
  assert.ok(has('paid'));
  assert.equal(day.income, 0);
  const { amount, id } = day.piles[0];
  day.collect(id);
  assert.equal(day.income, amount);
});

test('加冰的单必须加冰', () => {
  const { day, last } = setup({ n: 3 });
  day.seat([item('americano', true)]);
  day.tray[0] = { id: 5, kind: 'americano', ice: false };
  day.serve(0);
  assert.equal(last()[1].why, 'nobody');
  day.ice();
  assert.equal(day.serve(0), true);
  assert.equal(day.orders, 1);
});

test('没人要的先提醒，再点一次才倒掉', () => {
  const { day, has } = setup();
  day.tray[0] = { id: 5, kind: 'latte', ice: false };
  assert.equal(day.serve(0), false);
  assert.ok(day.tray[0]);
  day.serve(0);
  assert.equal(day.tray[0], null);
  assert.ok(has('dump'));
});

test('饼干会烤糊，糊了要先铲掉；满级烤箱不糊', () => {
  const { day } = setup({ n: 4 });
  day.bake();
  run(day, OVEN.bake + 0.1);
  assert.equal(day.oven.state, 'ready');
  run(day, OVEN.ready + 0.1);
  assert.equal(day.oven.state, 'burnt');
  day.bake();
  assert.equal(day.oven.state, 'idle');
  const pro = setup({ n: 4, up: { oven: 2 } }).day;
  pro.bake();
  run(pro, OVEN.bake + OVEN.ready + 2);
  assert.equal(pro.oven.state, 'ready');
  pro.bake();
  assert.equal(pro.tray.filter(Boolean).length, 2);
});

test('乌鸦叼走台面的钱；赶走就掉回来', () => {
  const crowDay = () => {
    const s = setup({ n: 5 });
    s.day.piles.push({ id: 7, slot: 0, amount: 40, t: 0 });
    s.day.crowIn = 0.01;
    run(s.day, 1.5);
    assert.equal(s.day.piles.length, 0);
    return s;
  };
  const lost = crowDay().day;
  run(lost, 2);
  assert.equal(lost.stolen, 40);
  const kept = crowDay().day;
  kept.shoo();
  assert.equal(kept.piles[0].amount, 40);
});

test('客人等到没耐心会走，连击清零', () => {
  const { day, has } = setup();
  day.seat([item('latte')]);
  day.combo = 6;
  run(day, 20);
  assert.ok(has('hurry') && has('angry'));
  assert.equal(day.combo, 0);
  assert.equal(day.lost, 1);
});

test('收摊时台面上的钱自动入账', () => {
  const { day } = setup();
  day.piles.push({ id: 7, slot: 0, amount: 33, t: 0 });
  run(day, DAY.seconds + 0.1);
  assert.ok(day.over);
  assert.equal(day.income, 33);
});

test('Feed 跟着提示一下一下点就能做完一单，没有连击和热度', () => {
  const { day } = setup({ casual: true });
  let taps = 0;
  while (!day.income && taps < 20) {
    const h = day.hint();
    if (h.act === 'pump') day.pump(h.station);
    if (h.act === 'make') day.make(h.kind);
    if (h.act === 'serve') day.serve(h.at);
    if (h.act === 'collect') day.collect(h.id);
    taps += 1;
    run(day, 1);
  }
  assert.equal(taps, 8);
  assert.equal(day.heat + day.combo, 0);
  run(day, 120);
  assert.equal(day.lost, 0);
});

test('10 天越来越难，星级线逐天抬高，之后无尽加码', () => {
  for (let n = 1; n <= LAST_DAY + 3; n++) {
    const a = planFor(n);
    const b = planFor(n + 1);
    assert.ok(a.goals[0] < a.goals[1] && a.goals[1] < a.goals[2]);
    assert.ok(b.goals.every((goal, i) => goal > a.goals[i]));
    assert.ok(b.gap <= a.gap && b.wait <= a.wait);
  }
});

test('每一级升级都真的有用', () => {
  for (const [key, u] of Object.entries(UPGRADES)) {
    assert.equal(u.effect.length, u.costs.length + 1);
    for (let lv = 1; lv <= u.costs.length; lv++) {
      assert.notDeepEqual(statsFor({ [key]: lv }), statsFor({ [key]: lv - 1 }), `${key} ${lv}`);
    }
  }
});

test('零星不解锁下一天但钱照拿；买升级扣钱', () => {
  const day = { n: 1, income: 200, stars: () => 0 };
  settle(day);
  assert.deepEqual([session.save.day, session.save.coins], [1, 200]);
  settle({ ...day, stars: () => 2 });
  assert.deepEqual([session.save.day, session.save.coins, session.save.stars[0]], [2, 400, 2]);
  assert.ok(buy('brewer'));
  assert.equal(session.save.coins, 400 - UPGRADES.brewer.costs[0]);
  assert.equal(buy('twin'), false);
});

test('云档只认合法内容', () => {
  assert.equal(parseSave('{"best":300}'), null);
  assert.equal(parseSave('{"v":2,"day":3,"coins":10,"up":{"brewer":1},"stars":[2,1]}').day, 3);
  assert.throws(() => parseSave('{"v":2,"day":3,"coins":-1,"up":{},"stars":[]}'));
  assert.throws(() => parseSave('{"v":2,"day":3,"coins":1,"up":{"brewer":9},"stars":[]}'));
});

test('点得快明显赚得多', () => {
  const total = (hand) => [1, 2, 3].reduce((sum, seed) => sum + playDay(1, {}, hand, random(seed)).income, 0);
  assert.ok(total([7.5, 0.3]) > total([4, 0.6]) * 2);
});
