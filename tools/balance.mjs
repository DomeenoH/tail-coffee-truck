// 数值平衡：让不同手速的机器人各开 200 天，看收入和评级分布。
// 用法：node tools/balance.mjs
import { pathToFileURL } from 'node:url';
import { createDay } from '../project/src/day.js';
import { ACTS, nextAct } from '../project/src/rules.js';

export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// react：每次出手前的反应时间（秒）；miss：点错的概率。
export function playDay({ react, miss }, seed) {
  const rand = seeded(seed * 7919);
  const day = createDay({ rand: seeded(seed) });
  let wait = react;
  while (!day.over) {
    day.tick(1 / 60);
    wait -= 1 / 60;
    const c = day.current();
    if (wait > 0 || !c || c.order.busy) continue;
    const act = rand() < miss ? ACTS[Math.floor(rand() * ACTS.length)] : nextAct(c.order);
    if (act) day.tap(act);
    wait = react * (0.6 + rand() * 0.8);
  }
  return { income: day.income, cups: day.cups, lost: day.lost, combo: day.bestCombo, grade: day.grade() };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const [name, skill] of [
    ['高手', { react: 0.12, miss: 0 }],
    ['熟练', { react: 0.35, miss: 0.03 }],
    ['普通', { react: 0.55, miss: 0.05 }],
    ['慢悠悠', { react: 1.1, miss: 0.08 }],
    ['发呆', { react: 3.2, miss: 0.2 }],
  ]) {
    const runs = Array.from({ length: 200 }, (_, i) => playDay(skill, i + 1));
    const mean = (key) => (runs.reduce((sum, r) => sum + r[key], 0) / runs.length).toFixed(1);
    const grades = { S: 0, A: 0, B: 0, C: 0 };
    runs.forEach((r) => { grades[r.grade] += 1; });
    console.log(name, '收入', mean('income'), '出杯', mean('cups'), '走人', mean('lost'), '连击', mean('combo'), JSON.stringify(grades));
  }
}
