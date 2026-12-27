// 一天的模拟：不碰画布和声音，发生了什么通过 emit(事件名, 数据) 往外说。
import { CROW, DAY, HEAT, HYPE, MENU, OVEN, gapAt, hypeOf, inPeak, planFor, randomItems, sameItem, starsFor, statsFor, tipFor } from './rules.js';

export const KINDS = ['cat', 'rabbit', 'bear', 'fox', 'panda', 'capy', 'hamster', 'frog'];
const WALK = 0.45;
const LEAVE = { happy: 0.9, angry: 0.9 };
let nextId = 1;

// casual：Feed 用。没有热度、连击和走人，只认一下一下的单击。
export function createDay({ rand = Math.random, emit = () => {}, n = 1, up = {}, casual = false } = {}) {
  const plan = planFor(n);
  const stats = statsFor(up);
  if (casual) stats.taps = { coffee: 3, milk: 2 };
  const day = {
    n, plan, stats, t: 0, over: false, customers: [], queue: 0,
    stock: { coffee: 0, milk: 0 }, prog: { coffee: 0, milk: 0 },
    tray: Array(stats.tray).fill(null), oven: { state: 'idle', t: 0 }, piles: [],
    income: 0, orders: 0, combo: 0, bestCombo: 0, lost: 0, stolen: 0, taps: 0, burnt: 0,
    heat: 0, fever: 0, fevers: 0, crow: null, crowIn: CROW.first, spawnIn: 1.2, peak: false, sprint: false,
  };
  const waiting = () => day.customers.filter((c) => c.state === 'in' || c.state === 'wait');
  const urgent = () => waiting().sort((a, b) => a.patience / a.max - b.patience / b.max);

  function seat(items) {
    const used = day.customers.map((c) => c.slot);
    const slot = [0, 1, 2].find((s) => !used.includes(s));
    if (slot === undefined) return false;
    const present = day.customers.map((c) => c.kind);
    const pool = KINDS.filter((k) => !present.includes(k) && k !== day.lastKind);
    const kind = pool[Math.floor(rand() * pool.length)];
    day.lastKind = kind;
    const order = items || randomItems(rand, plan);
    const max = (plan.wait + (order.length - 1) * 5) * stats.patience * (1 - HYPE.wait * hypeOf(day.combo));
    const c = { id: nextId++, kind, slot, items: order, max, patience: max, state: 'in', st: 0 };
    day.customers.push(c);
    emit('arrive', c);
    return true;
  }

  const leave = (c, state) => { c.state = state; c.st = 0; };

  function warm() {
    day.taps += 1;
    if (casual || day.fever > 0) return;
    day.heat += HEAT.perTap;
    if (day.heat < 1) return;
    day.heat = 1;
    day.fever = HEAT.fever;
    day.fevers += 1;
    emit('fever');
  }

  function finish(station) {
    day.prog[station] = 0;
    day.stock[station] = Math.min(stats.stock, day.stock[station] + stats.yield[station]);
    emit('unit', station);
  }

  function pay(c) {
    const price = c.items.reduce((sum, item) => sum + MENU[item.kind].price + stats.bonus, 0);
    const tip = casual ? 5 : tipFor(price, c.patience / c.max, day.combo, day.fever > 0);
    day.orders += 1;
    if (!casual) { day.combo += 1; day.bestCombo = Math.max(day.bestCombo, day.combo); }
    leave(c, 'happy');
    const pile = { id: nextId++, slot: c.slot, amount: price + tip, t: 0 };
    day.piles.push(pile);
    emit('paid', { customer: c, price, tip, combo: day.combo, pile });
    if (stats.helper) collect(pile.id);
  }

  function collect(id) {
    const i = day.piles.findIndex((p) => p.id === id);
    if (i < 0) return false;
    const [pile] = day.piles.splice(i, 1);
    day.income += pile.amount;
    emit('collect', pile);
    return true;
  }

  function fillSeats() {
    while (day.customers.length < DAY.slots && seat(randomItems(rand, { ...plan, more: 0, ice: 0 })));
  }

  const deny = (why, extra) => { emit('deny', { why, ...extra }); return false; };

  function tickCrow(dt) {
    if (!day.crow) {
      day.crowIn -= dt;
      if (day.crowIn > 0 || !day.piles.length) return;
      const pile = day.piles.reduce((a, b) => (a.amount > b.amount ? a : b));
      day.crow = { t: 0, slot: pile.slot, target: pile.id, loot: 0, hit: false };
      emit('crow');
      return;
    }
    const { crow } = day;
    crow.t += dt;
    if (!crow.hit && !crow.loot && crow.t >= CROW.flight * CROW.grab) {
      const i = day.piles.findIndex((p) => p.id === crow.target);
      if (i >= 0) { crow.loot = day.piles[i].amount; day.piles.splice(i, 1); emit('grab', crow); }
    }
    if (crow.t < CROW.flight && !(crow.hit && crow.t > 0.8)) return;
    if (!crow.hit && crow.loot) { day.stolen += crow.loot; emit('stolen', crow.loot); }
    day.crow = null;
    day.crowIn = CROW.gap;
  }

  function tickOven(dt) {
    const { oven } = day;
    if (oven.state === 'idle' || oven.state === 'burnt') return;
    oven.t += dt;
    if (oven.state === 'bake' && oven.t >= OVEN.bake) { oven.state = 'ready'; oven.t = 0; emit('baked'); }
    else if (oven.state === 'ready' && oven.t >= OVEN.ready && !stats.neverBurn) { oven.state = 'burnt'; day.burnt += 1; emit('burnt'); }
  }

  function close() {
    day.t = DAY.seconds;
    day.over = true;
    day.crow = null;
    day.fever = 0;
    for (const pile of [...day.piles]) collect(pile.id);
    emit('over');
  }

  Object.assign(day, {
    waiting,
    stars: () => starsFor(plan.goals, day.income),
    wants: (cup) => urgent().find((c) => c.items.some((item) => !item.done && sameItem(item, cup))) || null,
    seat,
    collect,
    // 眼下最该点什么：Feed 的大按钮和第一天的教学都用它。
    hint() {
      if (day.piles.length) return { act: 'collect', id: day.piles[0].id };
      const at = day.tray.findIndex((cup) => cup && day.wants(cup));
      if (at >= 0) return { act: 'serve', at };
      const c = urgent()[0];
      if (!c) return null;
      const item = c.items.find((i) => !i.done);
      if (item.kind === 'cookie') return { act: 'bake' };
      if (item.ice && day.tray.some((cup) => cup && cup.kind === item.kind && !cup.ice)) return { act: 'ice' };
      const lack = ['coffee', 'milk'].find((s) => day.stock[s] < MENU[item.kind][s]);
      return lack ? { act: 'pump', station: lack } : { act: 'make', kind: item.kind };
    },
    // 狂点机器：每下推进一格，爆单模式一下顶两下。
    pump(station) {
      if (day.over) return false;
      if (day.stock[station] >= stats.stock) return deny('full', { station });
      warm();
      day.prog[station] += day.fever > 0 ? HEAT.power : 1;
      emit('pump', station);
      if (day.prog[station] >= stats.taps[station]) finish(station);
      return true;
    },
    // 出一杯：原料够就落到出餐台的空格里。
    make(kind) {
      if (day.over || !plan.menu.includes(kind)) return false;
      const need = MENU[kind];
      const lack = ['coffee', 'milk'].find((s) => day.stock[s] < need[s]);
      if (lack) return deny('lack', { station: lack, kind });
      const at = day.tray.indexOf(null);
      if (at < 0) return deny('tray');
      day.stock.coffee -= need.coffee;
      day.stock.milk -= need.milk;
      day.tray[at] = { id: nextId++, kind, ice: false };
      emit('cup', { at, kind });
      return true;
    },
    // 冰块优先丢给「加了冰就有人要」的杯子，否则丢给最新的一杯。
    ice() {
      if (day.over || !plan.ice) return false;
      const cups = day.tray.map((cup, at) => ({ cup, at })).filter(({ cup }) => cup && !cup.ice && (cup.kind === 'americano' || cup.kind === 'latte' || cup.kind === 'strong'));
      if (!cups.length) return deny('ice');
      const hit = cups.find(({ cup }) => day.wants({ ...cup, ice: true }) && !day.wants(cup))
        || cups.find(({ cup }) => day.wants({ ...cup, ice: true })) || cups.sort((a, b) => b.cup.id - a.cup.id)[0];
      hit.cup.ice = true;
      emit('ice', hit.at);
      return true;
    },
    bake() {
      if (day.over || !plan.menu.includes('cookie')) return false;
      const { oven } = day;
      if (oven.state === 'bake') return deny('baking');
      if (oven.state === 'ready') {
        const free = day.tray.map((cup, at) => (cup ? -1 : at)).filter((at) => at >= 0).slice(0, stats.batch);
        if (!free.length) return deny('tray');
        for (const at of free) { day.tray[at] = { id: nextId++, kind: 'cookie', ice: false }; emit('cup', { at, kind: 'cookie' }); }
        day.oven = { state: 'idle', t: 0 };
        return true;
      }
      const wasBurnt = oven.state === 'burnt';
      day.oven = { state: wasBurnt ? 'idle' : 'bake', t: 0 };
      emit(wasBurnt ? 'scrape' : 'bake');
      return true;
    },
    // 递给最急的那位；没人要的先提醒，再点一次倒掉。
    serve(at) {
      const cup = day.tray[at];
      if (day.over || !cup) return false;
      const c = day.wants(cup);
      if (!c) {
        if (!cup.doubt || day.t - cup.doubt > 1.5) { cup.doubt = day.t || 0.001; return deny('nobody', { at }); }
        day.tray[at] = null;
        emit('dump', at);
        return true;
      }
      day.tray[at] = null;
      c.items.find((item) => !item.done && sameItem(item, cup)).done = true;
      c.patience = Math.min(c.max, c.patience + c.max * 0.12);
      emit('serve', { customer: c, cup, at });
      if (c.items.every((item) => item.done)) pay(c);
      return true;
    },
    shoo() {
      const { crow } = day;
      if (!crow || crow.hit) return false;
      if (crow.loot) day.piles.push({ id: nextId++, slot: crow.slot, amount: crow.loot, t: 0 });
      const { loot } = crow;
      day.crow = { ...crow, hit: true, from: crow.t / CROW.flight, t: 0, loot: 0 };
      emit('shoo', loot);
      return true;
    },
    tick(dt) {
      if (day.over) return;
      day.t += dt;
      for (const p of day.piles) p.t += dt;
      for (const c of [...day.customers]) {
        c.st += dt;
        if (c.state === 'in' && c.st >= WALK) { c.state = 'wait'; c.st = 0; }
        if (c.state === 'happy' || c.state === 'angry') {
          if (c.st >= LEAVE[c.state]) day.customers.splice(day.customers.indexOf(c), 1);
          continue;
        }
        if (casual || c.state !== 'wait') continue;
        const before = c.patience / c.max;
        c.patience -= dt;
        if (before >= 0.3 && c.patience / c.max < 0.3) emit('hurry', c);
        if (c.patience > 0) continue;
        c.patience = 0;
        day.combo = 0;
        day.lost += 1;
        leave(c, 'angry');
        emit('angry', c);
      }
      if (casual) { fillSeats(); return; }
      if (day.fever > 0) {
        day.fever = Math.max(0, day.fever - dt);
        if (!day.fever) { day.heat = 0; emit('feverEnd'); }
      } else day.heat = Math.max(0, day.heat - HEAT.decay * dt);
      if (stats.autoMilk && day.stock.milk < stats.stock) {
        day.prog.milk += stats.autoMilk * dt;
        if (day.prog.milk >= stats.taps.milk) finish('milk');
      }
      tickOven(dt);
      const peak = inPeak(day.t);
      if (peak && !day.peak) emit('peak');
      day.peak = peak;
      if (!day.sprint && day.t >= DAY.seconds - DAY.sprint) { day.sprint = true; emit('sprint'); }
      if (day.t < DAY.lastSpawn) {
        day.spawnIn -= dt;
        if (day.spawnIn <= 0) {
          if (day.queue < DAY.queueMax) day.queue += 1;
          day.spawnIn += gapAt(plan, day.t) * (1 - HYPE.gap * hypeOf(day.combo));
        }
      }
      while (day.queue > 0 && seat()) day.queue -= 1;
      if (plan.crow && !stats.helper) tickCrow(dt);
      if (day.t >= DAY.seconds) close();
    },
  });
  if (casual) { seat([{ kind: 'latte', ice: false, done: false }]); fillSeats(); }
  return day;
}
