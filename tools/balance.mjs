// 数值试跑：不同手速的机器人各打很多轮，看每局过关率、时长和通关率。
// 用法：node tools/balance.mjs [轮数] [升级比例 0-1] [难度 0-5]
import { createDay } from '../project/src/day.js';
import { rollNpc } from '../project/src/npcs.js';
import { UPGRADES, bonesFor, drawOffer, rollEvent, statsFor } from '../project/src/rogue.js';
import { MENU, ROUNDS, STATIONS } from '../project/src/rules.js';

const RUNS = Number(process.argv[2]) || 300;
const GROWN = Number(process.argv[3]) || 0;
const HARD = Number(process.argv[4]) || 0;
const up = Object.fromEntries(Object.keys(UPGRADES).map((key) => [key, Math.round(UPGRADES[key].max * GROWN)]));

export function random(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

// 每次只点一下。备料时按预告大致估比例，出餐时先递、再做、最后补料。
export function act(day) {
  if (day.phase === 'prep') {
    const { need } = day.forecast;
    const fill = (s) => day.stock[s] / Math.max(1, need[s]);
    const last = STATIONS.find((s) => day.prog[s] > 0);
    return day.pump(last || (fill('coffee') <= fill('milk') ? 'coffee' : 'milk'));
  }
  const at = day.tray.findIndex((cup) => cup && day.wants(cup));
  if (at >= 0) return day.serve(at);
  const cups = day.tray.filter(Boolean).map((cup) => cup.kind);
  const missing = day.waiting().sort((a, b) => a.patience - b.patience)
    .flatMap((c) => c.items.filter((item) => !item.done).map((item) => item.kind))
    .filter((kind) => { const i = cups.indexOf(kind); if (i >= 0) cups.splice(i, 1); return i < 0; });
  if (!missing.length) return day.pump(day.stock.coffee <= day.stock.milk ? 'coffee' : 'milk');
  const lack = STATIONS.find((s) => day.stock[s] < MENU[missing[0]][s]);
  return lack ? day.pump(lack) : day.make(missing[0]);
}

// 真人连点同一个东西很快，换目标要先看、先找：hand = [每秒连点次数, 换目标的秒数]。
export function playDay(options, [tps, think], rand) {
  let urgent = 0;
  const day = createDay({ ...options, rand, emit: (type) => { if (type === 'hurry') urgent += 1; } });
  let wait = 0.5;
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
  for (const [label, hand] of [['慢手', [4, 0.6]], ['普通', [5.5, 0.42]], ['狂搓', [7.5, 0.3]]]) {
    const rows = Array.from({ length: ROUNDS }, () => ({ 打到: 0, 过关: 0, 秒: 0, 备料: 0, 需要: 0, 告急: 0, 气跑: 0, 收入: 0, 骨头: 0 }));
    for (let run = 0; run < RUNS; run++) {
      const rand = random(run * 97 + 5);
      const cards = [];
      let stock = {};
      let event = null;
      for (let n = 1; n <= ROUNDS; n++) {
        const row = rows[n - 1];
        let ready = 0;
        event = rollEvent(rand, n, event);
        const day = playDay({ n, cards, stock, up, event, hard: HARD, npc: rollNpc(rand, {}, statsFor(cards).vip) }, hand, rand);
        ready = day.forecast.need.coffee + day.forecast.need.milk;
        row.打到 += 1;
        row.过关 += day.passed() ? 1 : 0;
        row.秒 += day.t;
        row.备料 += day.made;
        row.需要 += ready;
        row.告急 += day.urgent;
        row.气跑 += day.lost;
        row.收入 += day.income;
        row.骨头 += bonesFor(day, day.passed(), HARD);
        if (!day.passed()) break;
        stock = day.stats.keep ? { ...day.stock } : {};
        cards.push(drawOffer(rand, cards, up.clover)[0]);
      }
    }
    console.log(label, `通关 ${((rows[ROUNDS - 1].过关 / RUNS) * 100).toFixed(0)}%`);
    console.table(rows.map((row) => Object.fromEntries(Object.entries(row).map(([key, v]) => {
      if (key === '打到') return ['打到%', Math.round((v / RUNS) * 100)];
      const mean = v / Math.max(1, row.打到);
      return key === '过关' ? ['过关%', Math.round(mean * 100)] : [key, Number(mean.toFixed(1))];
    }))));
  }
}
