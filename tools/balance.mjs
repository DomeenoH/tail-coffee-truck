// 数值试跑：不同手速的机器人连着开 12 天，看收入、星级、走人和升级节奏。
// 用法：node tools/balance.mjs [局数]
import { createDay } from '../project/src/day.js';
import { MENU, UPGRADES, sameItem } from '../project/src/rules.js';

const RUNS = Number(process.argv[2]) || 40;
const ORDER = ['brewer', 'frother', 'shade', 'beans', 'brewer', 'tray', 'oven', 'frother', 'beans', 'shade', 'helper', 'brewer', 'twin', 'beans', 'tray', 'oven', 'frother', 'shade'];

export function random(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

// 每次只点一下，按「救急」顺序挑。
export function act(day) {
  if (day.crow && !day.crow.hit && day.crow.t > 0.5) return day.shoo();
  const at = day.tray.findIndex((cup) => cup && day.wants(cup));
  if (at >= 0) return day.serve(at);
  if (day.piles.length) return day.collect(day.piles[0].id);
  if (day.oven.state === 'burnt' || (day.oven.state === 'ready' && day.tray.includes(null))) return day.bake();
  const need = day.waiting().sort((a, b) => a.patience - b.patience).flatMap((c) => c.items.filter((item) => !item.done));
  const cups = day.tray.filter(Boolean);
  const missing = need.filter((item) => {
    const i = cups.findIndex((cup) => sameItem(cup, item));
    if (i >= 0) cups.splice(i, 1);
    return i < 0;
  });
  if (missing.some((item) => item.kind === 'cookie') && day.oven.state === 'idle') return day.bake();
  const drink = missing.find((item) => item.kind !== 'cookie');
  if (drink) {
    if (drink.ice && day.tray.some((cup) => cup && cup.kind === drink.kind && !cup.ice)) return day.ice();
    const lack = ['coffee', 'milk'].find((s) => day.stock[s] < MENU[drink.kind][s]);
    if (lack) return day.pump(lack);
    if (day.tray.includes(null)) return day.make(drink.kind);
  }
  const station = day.stock.coffee <= day.stock.milk ? 'coffee' : 'milk';
  return day.stock[station] < day.stats.stock ? day.pump(station) : false;
}

// 真人连点同一个东西很快，换目标要先看、先找：hand = [每秒连点次数, 换目标的秒数]。
export function playDay(n, up, [tps, think], rand) {
  let urgent = 0;
  const day = createDay({ rand, n, up, emit: (type) => { if (type === 'hurry') urgent += 1; } });
  let wait = 1;
  let last = '';
  while (!day.over) {
    day.tick(1 / 60);
    wait -= 1 / 60;
    if (wait > 0) continue;
    const before = { ...day.prog, taps: day.taps };
    act(day);
    const now = day.taps === before.taps ? 'other' : day.prog.coffee !== before.coffee ? 'coffee' : 'milk';
    wait += (now === last && now !== 'other' ? 1 / tps : think) * (0.75 + rand() * 0.5);
    last = now;
  }
  day.urgent = urgent;
  return day;
}

if (process.argv[1].endsWith('balance.mjs')) {
  for (const [label, hand] of [['慢手', [4, 0.6]], ['普通', [5.5, 0.42]], ['狂点', [7.5, 0.3]]]) {
    const rows = Array.from({ length: 12 }, () => ({ 收入: 0, 星: 0, 单数: 0, 告急: 0, 走人: 0, 爆单: 0, 点击: 0, 升级数: 0 }));
    for (let run = 0; run < RUNS; run++) {
      const rand = random(run * 97 + 5);
      const up = {};
      const todo = [...ORDER];
      let coins = 0;
      rows.forEach((row, i) => {
        const day = playDay(i + 1, up, hand, rand);
        coins += day.income;
        const add = { 收入: day.income, 星: day.stars(), 单数: day.orders, 告急: day.urgent, 走人: day.lost, 爆单: day.fevers, 点击: day.taps };
        for (const key of Object.keys(add)) row[key] += add[key] / RUNS;
        for (;;) {
          const k = todo.findIndex((key) => (UPGRADES[key].from || 1) <= i + 2);
          if (k < 0) break;
          const cost = UPGRADES[todo[k]].costs[up[todo[k]] || 0];
          if (cost > coins) break;
          coins -= cost;
          up[todo[k]] = (up[todo[k]] || 0) + 1;
          todo.splice(k, 1);
        }
        row.升级数 += Object.values(up).reduce((a, b) => a + b, 0) / RUNS;
      });
    }
    console.log(label);
    console.table(rows.map((row) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, Number(v.toFixed(1))]))));
  }
}
