// 一天的模拟：不碰画布和声音，发生了什么通过 emit(事件名, 数据) 往外说。
import { DAY, MENU, amount, createOrder, gradeFor, nextAct, patienceAt, randomOrder, spawnGapAt, tapStep, tickOrder, tipFor } from './rules.js';

export const KINDS = ['cat', 'rabbit', 'bear', 'fox', 'panda', 'capy', 'hamster', 'frog'];
const WALK = 0.6;
const LEAVE = { happy: 1.25, angry: 1.0 };
const CROW_FLIGHT = 3.6;
const CROW_GRAB = 0.5;

// casual：Feed 用的轻松模式，永远有三位顾客，不会等走人，也不收摊。
export function createDay({ rand = Math.random, emit = () => {}, first = null, casual = false } = {}) {
  const day = {
    t: 0, over: false, customers: [], selected: null,
    income: 0, cups: 0, combo: 0, bestCombo: 0, lost: 0, bones: DAY.bones, shooed: 0,
    crow: null, rain: 0, spawnIn: 3.2, crowIn: 15 + rand() * 6, rainIn: 36 + rand() * 16,
  };

  const waiting = () => day.customers.filter((c) => c.state === 'in' || c.state === 'wait');
  const byId = (id) => waiting().find((c) => c.id === id) || null;

  function arrive(kind, order) {
    const used = day.customers.map((c) => c.slot);
    const slot = [0, 1, 2].find((s) => !used.includes(s));
    if (slot === undefined) return false;
    if (!kind) {
      const present = day.customers.map((c) => c.kind);
      const pool = KINDS.filter((k) => !present.includes(k) && k !== day.lastKind);
      kind = pool[Math.floor(rand() * pool.length)];
    }
    day.lastKind = kind;
    const max = patienceAt(day.t);
    const c = { id: order.id, kind, slot, order, max, patience: max, state: 'in', st: 0 };
    day.customers.push(c);
    if (!day.selected) day.selected = c.id;
    emit('arrive', c);
    return true;
  }

  function leave(c, state) {
    c.state = state;
    c.st = 0;
    if (day.selected !== c.id) return;
    const next = waiting().sort((a, b) => a.patience - b.patience)[0];
    day.selected = next ? next.id : null;
  }

  function serve(c) {
    const { price } = MENU[c.order.drink];
    const tip = tipFor(price, c.patience / c.max, day.combo);
    day.combo += 1;
    day.bestCombo = Math.max(day.bestCombo, day.combo);
    day.cups += 1;
    day.income += price + tip;
    if (c.order.note === 'bone' && day.bones > 0) day.bones -= 1;
    leave(c, 'happy');
    emit('served', { customer: c, price, tip, combo: day.combo });
  }

  function tickCrow(dt) {
    if (!day.crow) {
      day.crowIn -= dt;
      if (day.crowIn > 0 || day.bones <= 0 || day.t > DAY.seconds - 6) return;
      day.crow = { t: 0, dur: CROW_FLIGHT, grabbed: false, hit: false };
      emit('crow');
      return;
    }
    const crow = day.crow;
    crow.t += dt;
    if (!crow.hit && !crow.grabbed && crow.t >= crow.dur * CROW_GRAB) { crow.grabbed = true; emit('grab'); }
    if (crow.t < crow.dur && !(crow.hit && crow.t > 0.9)) return;
    if (!crow.hit) { day.bones -= 1; emit('stolen'); }
    day.crow = null;
    day.crowIn = 14 + rand() * 9;
  }

  function tickRain(dt) {
    if (day.rain > 0) {
      day.rain = Math.max(0, day.rain - dt);
      if (!day.rain) emit('rainEnd');
      return;
    }
    day.rainIn -= dt;
    if (day.rainIn <= 0) { day.rain = 9; day.rainIn = Infinity; emit('rain'); }
  }

  Object.assign(day, {
    waiting,
    current: () => byId(day.selected),
    select(id) {
      if (day.over || !byId(id) || day.selected === id) return false;
      day.selected = id;
      return true;
    },
    tap(act) {
      const c = byId(day.selected);
      if (day.over || !c) return 'idle';
      const result = tapStep(c.order, act);
      if (result === 'start') emit('start', { customer: c, act });
      return result;
    },
    // 把正在做的这一单原样交出去，进详情时接着做。
    handOver() {
      const c = byId(day.selected);
      if (!c || c.order.i === 0 || nextAct(c.order) === null) return null;
      leave(c, 'gone');
      day.customers.splice(day.customers.indexOf(c), 1);
      return { kind: c.kind, order: c.order };
    },
    shoo() {
      if (!day.crow || day.crow.hit) return false;
      const dropped = day.crow.grabbed;
      day.crow = { ...day.crow, hit: true, from: day.crow.t / day.crow.dur, t: 0 };
      day.shooed += 1;
      emit('shoo', dropped);
      return true;
    },
    grade: () => gradeFor(day.income),
    tick(dt) {
      if (day.over) return;
      day.t += dt;
      for (const c of [...day.customers]) {
        c.st += dt;
        if (c.state === 'in' && c.st >= WALK) { c.state = 'wait'; c.st = 0; }
        if (c.state === 'happy' || c.state === 'angry') {
          if (c.st >= LEAVE[c.state]) day.customers.splice(day.customers.indexOf(c), 1);
          continue;
        }
        tickOrder(c.order, dt, (type, act) => {
          if (type === 'done' && act === 'serve') serve(c);
          else emit(type, { customer: c, act });
        });
        if (c.state !== 'wait') continue;
        // 已经在递出的杯子不会半路作废；下太阳雨时大家躲在棚下，耐心掉得慢一半。
        if (amount(c.order, 'serve') === 0) c.patience -= dt * (day.rain > 0 ? 0.5 : 1);
        if (casual) c.patience = Math.max(c.patience, c.max * 0.4);
        if (c.patience <= 0) {
          c.patience = 0;
          day.combo = 0;
          day.lost += 1;
          leave(c, 'angry');
          emit('angry', c);
        }
      }
      if (casual) {
        if (day.customers.length < DAY.slots) arrive(null, randomOrder(rand, 0, true));
        return;
      }
      if (day.t < DAY.lastSpawn) {
        day.spawnIn -= dt;
        if (day.spawnIn <= 0 && day.customers.length < DAY.slots) {
          arrive(null, randomOrder(rand, day.t, day.bones > 0));
          day.spawnIn = spawnGapAt(day.t);
        }
      }
      tickCrow(dt);
      tickRain(dt);
      if (day.t >= DAY.seconds) {
        day.t = DAY.seconds;
        day.over = true;
        day.crow = null;
        day.rain = 0;
        emit('over');
      }
    },
  });

  if (first) arrive(first.kind, first.order);
  else arrive('rabbit', createOrder('latte'));
  if (casual) while (day.customers.length < DAY.slots) arrive(null, randomOrder(rand, 0, true));
  return day;
}
