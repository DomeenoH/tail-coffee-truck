// 一局的模拟：备料 → 出餐 → 结束。不碰画布和声音，发生了什么通过 emit(事件名, 数据) 往外说。
import { statsFor } from './rogue.js';
import { BOSS_WAIT, HEAT, HYPE, MENU, PLANS, SLOTS, STATIONS, forecastOf, hypeOf, makeOrders, tipFor } from './rules.js';

export const KINDS = ['guest-cat', 'guest-cat-cow', 'guest-cat-blue', 'guest-dog-shiba', 'guest-dog-collie', 'guest-dog-corgi', 'guest-dragon-teal', 'guest-dragon-red', 'guest-dragon-cream'];
const WALK = 0.45;
const LEAVE = 0.9;
let nextId = 1;

// npc：这一局的特殊客人；npcReady 返回 false（图没到）就换成随机顾客，订单照旧。
// up / event / hard：永久升级、这局的天气、难度。
// casual：Feed 用。没有备料、热度、连击和走人，只认一下一下的单击。
export function createDay({ rand = Math.random, emit = () => {}, n = 1, cards = [], stock = {}, npc = null, npcReady = () => true, up = {}, event = null, hard = 0, casual = false } = {}) {
  const plan = PLANS[n - 1];
  const stats = statsFor(cards, { up, event, hard });
  if (casual) stats.taps = { coffee: 3, milk: 2 };
  const orders = casual ? [] : makeOrders(rand, plan, plan.guests + stats.guests, npc);
  const day = {
    n, plan, stats, event, hard, cards: [...cards], orders, forecast: casual ? null : forecastOf(orders), allow: stats.allin ? 0 : plan.allow + stats.allow,
    phase: casual ? 'serve' : 'prep', started: casual, left: stats.prep, t: 0, over: false,
    prepared: { coffee: false, milk: false },
    customers: [], next: 0, spawnIn: 0.4, results: [],
    stock: { coffee: (stock.coffee || 0) + stats.gift, milk: (stock.milk || 0) + stats.gift }, prog: { coffee: 0, milk: 0 }, made: 0, tray: Array(stats.tray).fill(null),
    income: 0, served: 0, lost: 0, combo: 0, bestCombo: 0, taps: 0, heat: 0, fever: 0, fevers: 0,
    calm: 0, helpIn: stats.helper, ending: 0, bossLost: false, treats: 0, belted: stats.belt, opener: stats.opener,
  };
  day.goal = orders.length - day.allow;
  const waiting = () => day.customers.filter((c) => c.state === 'in' || c.state === 'wait');
  const urgent = () => waiting().sort((a, b) => a.patience / a.max - b.patience / b.max);
  const deny = (why, extra) => { emit('deny', { why, ...extra }); return false; };

  function seat({ items, boss = false, npc: special = null }) {
    const used = day.customers.map((c) => c.slot);
    const slot = Array.from({ length: SLOTS }, (_, i) => i).find((s) => !used.includes(s));
    if (slot === undefined) return false;
    const pool = KINDS.filter((k) => k !== day.lastKind && !day.customers.some((c) => c.kind === k));
    const who = special && npcReady(special.id) ? special : null;
    const kind = who ? `npc-${who.id}` : pool[Math.floor(rand() * pool.length)];
    day.lastKind = kind;
    const max = (boss ? BOSS_WAIT : plan.wait + (items.length - 1) * 4) * stats.patience * (boss ? 1 : 1 - HYPE.wait * hypeOf(day.combo));
    const c = { id: nextId++, kind, slot, items, boss, npc: who, max, patience: max, state: 'in', st: 0 };
    day.customers.push(c);
    emit('arrive', c);
    return true;
  }

  const leave = (c, state) => { c.state = state; c.st = 0; };

  function gain(station) {
    day.made += 1;
    const amount = stats.yield * (stats.third && day.made % 3 === 0 ? 2 : 1);
    day.stock[station] += amount;
    emit('unit', { station, amount });
  }

  function warm() {
    day.taps += 1;
    if (casual || day.fever > 0) return;
    stoke(HEAT.perTap * stats.heat);
  }

  function stoke(amount) {
    if (day.fever > 0) return;
    day.heat += amount;
    if (day.heat < 1) return;
    day.heat = 1;
    day.fever = stats.fever;
    day.fevers += 1;
    emit('fever');
    if (!stats.burst) return;
    for (const s of STATIONS) { day.stock[s] += stats.burst; emit('unit', { station: s, amount: stats.burst }); }
  }

  function pay(c) {
    const price = c.items.reduce((sum, item) => sum + MENU[item.kind].price * (stats.price[item.kind] || 1), 0);
    const tip = casual ? 5 : tipFor(price, c.patience / c.max, day.combo, day.fever > 0, stats.chain) * stats.tip;
    const luck = stats.dice ? 0.5 + rand() * 2.5 : 1;
    const amount = Math.round((price + tip) * stats.income * luck * (c.npc && stats.vip ? 3 : 1));
    day.served += 1;
    day.results.push(true);
    day.income += amount;
    if (!casual) { day.combo += 1; day.bestCombo = Math.max(day.bestCombo, day.combo); }
    day.calm = stats.calm;
    if (c.npc) day.treats += 1;
    leave(c, 'happy');
    emit('paid', { customer: c, amount, combo: day.combo, luck });
    if (day.fever > 0) day.fever = Math.min(stats.fever, day.fever + stats.prolong);
    else if (stats.spark) stoke(stats.spark);
  }

  function lose(c) {
    c.patience = 0;
    if (day.belted) day.belted = false;
    else day.combo = 0;
    day.lost += 1;
    day.results.push(false);
    if (c.boss) day.bossLost = true;
    leave(c, 'angry');
    emit('angry', c);
  }

  function tickPrep(dt) {
    if (!day.started) return;
    const before = Math.ceil(day.left);
    day.left = Math.max(0, day.left - dt);
    const now = Math.ceil(day.left);
    if (now < before && now > 0 && now <= 3) emit('count', now);
    if (day.left > 0) return;
    day.phase = 'serve';
    emit('open');
  }

  function tickGuests(dt) {
    for (const c of [...day.customers]) {
      c.st += dt;
      if (c.state === 'in' && c.st >= WALK) { c.state = 'wait'; c.st = 0; }
      if (c.state === 'happy' || c.state === 'angry') {
        if (c.st >= LEAVE) day.customers.splice(day.customers.indexOf(c), 1);
        continue;
      }
      if (casual || c.state !== 'wait' || day.calm > 0 || day.opener > 0 || (stats.frost && day.fever > 0)) continue;
      const before = c.patience / c.max;
      c.patience -= dt;
      if (before >= 0.3 && c.patience / c.max < 0.3) emit('hurry', c);
      if (c.patience <= 0) lose(c);
    }
  }

  function fillSeats() {
    while (day.customers.length < SLOTS) seat(makeOrders(rand, { menu: plan.menu, more: 0 }, 1)[0]);
  }

  function spawn(dt) {
    const order = orders[day.next];
    if (!order) return;
    // 没人等的时候不干等；压轴的要等前面的人都走完。
    if (!waiting().length) day.spawnIn = Math.min(day.spawnIn, 0.5);
    day.spawnIn -= dt;
    if (day.spawnIn > 0 || (order.boss && day.customers.length) || !seat(order)) return;
    day.next += 1;
    day.spawnIn = plan.gap;
    if (order.boss) emit('boss');
  }

  function tickHelper(dt) {
    if (!stats.helper) return;
    day.helpIn -= dt;
    if (day.helpIn > 0) return;
    day.helpIn += stats.helper;
    gain(day.stock.coffee <= day.stock.milk ? 'coffee' : 'milk');
  }

  // 飞杯：做好的杯子停一下让人看见，再自己飞出去。
  function tickAuto(dt) {
    if (!stats.auto) return;
    day.flyIn = (day.flyIn || 0) - dt;
    if (day.flyIn > 0) return;
    const at = day.tray.findIndex((cup) => cup && day.wants(cup));
    if (at < 0) return;
    day.flyIn = 0.22;
    day.serve(at);
  }

  Object.assign(day, {
    waiting,
    passed: () => day.served >= day.goal && !day.bossLost,
    wants: (cup) => urgent().find((c) => c.items.some((item) => !item.done && item.kind === cup.kind)) || null,
    seat,
    // 眼下最该点什么：Feed 的大按钮和第一局的教学都用它。
    hint() {
      if (day.phase === 'prep') {
        const short = (s) => day.stock[s] < day.forecast.need[s];
        const station = STATIONS.find((s) => short(s) && !day.prepared[s]) || STATIONS.find(short);
        return station ? { act: 'pump', station } : null;
      }
      const at = day.tray.findIndex((cup) => cup && day.wants(cup));
      if (at >= 0) return { act: 'serve', at };
      const c = urgent()[0];
      if (!c) return null;
      if (!day.tray.includes(null)) return { act: 'serve', at: 0, clear: true };
      const { kind } = c.items.find((item) => !item.done);
      const lack = STATIONS.find((s) => day.stock[s] < MENU[kind][s]);
      return lack ? { act: 'pump', station: lack } : { act: 'make', kind };
    },
    // 搓机器。备料时全速，出餐时现搓减半，爆单翻倍。
    pump(station) {
      if (day.over) return false;
      day.started = true;
      warm();
      const late = day.phase === 'serve' && !casual ? stats.latePower : 1;
      day.prog[station] += late * (day.fever > 0 ? stats.power : 1);
      emit('pump', station);
      if (day.prog[station] >= stats.taps[station]) {
        day.prog[station] = 0;
        if (day.phase === 'prep') day.prepared[station] = true;
        gain(station);
      }
      return true;
    },
    make(kind) {
      if (day.over || day.phase !== 'serve' || !plan.menu.includes(kind)) return false;
      const at = day.tray.indexOf(null);
      if (at < 0) return deny('tray');
      const need = MENU[kind];
      const lack = STATIONS.find((s) => day.stock[s] < need[s]);
      if (lack) return deny('lack', { station: lack, kind });
      const free = stats.lucky > 0 && rand() < stats.lucky;
      if (!free) for (const s of STATIONS) day.stock[s] -= need[s];
      day.tray[at] = { id: nextId++, kind };
      emit('cup', { at, kind, free });
      const spare = day.tray.indexOf(null);
      if (stats.twin && spare >= 0 && rand() < stats.twin) {
        day.tray[spare] = { id: nextId++, kind };
        emit('cup', { at: spare, kind, free: true, twin: true });
      }
      return true;
    },
    // 递给最急的那位；没人要的先提醒，再点一次倒掉。
    serve(at) {
      const cup = day.tray[at];
      if (day.over || !cup) return false;
      const c = day.wants(cup);
      if (!c) {
        if (cup.doubt === undefined || day.t - cup.doubt > 1.5) { cup.doubt = day.t; return deny('nobody', { at }); }
        day.tray[at] = null;
        emit('dump', at);
        return true;
      }
      day.tray[at] = null;
      c.items.find((item) => !item.done && item.kind === cup.kind).done = true;
      c.patience = Math.min(c.max, c.patience + c.max * stats.refill);
      if (stats.candy && cup.kind === 'cocoa') for (const w of waiting()) w.patience = Math.min(w.max, w.patience + w.max * stats.candy);
      emit('serve', { customer: c, cup, at });
      if (c.items.every((item) => item.done)) pay(c);
      return true;
    },
    tick(dt) {
      if (day.over) return;
      day.t += dt;
      if (!casual) {
        if (day.fever > 0) {
          day.fever = Math.max(0, day.fever - dt);
          if (!day.fever) { day.heat = 0; emit('feverEnd'); }
        } else day.heat = Math.max(0, day.heat - HEAT.decay * dt);
      }
      if (day.phase === 'prep') { tickPrep(dt); return; }
      tickGuests(dt);
      if (casual) { fillSeats(); return; }
      day.calm = Math.max(0, day.calm - dt);
      day.opener = Math.max(0, day.opener - dt);
      if (day.ending > 0) {
        day.ending -= dt;
        if (day.ending > 0) return;
        day.over = true;
        emit('over');
        return;
      }
      tickHelper(dt);
      tickAuto(dt);
      spawn(dt);
      if (day.bossLost || day.lost > day.allow || day.results.length === orders.length) day.ending = LEAVE;
    },
  });
  if (casual) { seat({ items: [{ kind: 'latte', done: false }] }); fillSeats(); }
  return day;
}
