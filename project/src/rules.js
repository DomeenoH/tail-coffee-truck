// 全部玩法数字都在这里，对应 GAME-SPEC.md「数字」一节。
export const MENU = {
  americano: { name: '美式', price: 15, coffee: 1, milk: 0 },
  latte: { name: '拿铁', price: 20, coffee: 1, milk: 1 },
  cocoa: { name: '热可可', price: 18, coffee: 0, milk: 1 },
  strong: { name: '加浓', price: 26, coffee: 2, milk: 1 },
  cookie: { name: '骨头饼干', price: 12, coffee: 0, milk: 0 },
};
export const DRINKS = ['americano', 'latte', 'cocoa', 'strong'];

export const DAY = {
  seconds: 95, openHour: 11, closeHour: 18, slots: 3, queueMax: 6,
  // 高峰段（占一天的比例）来客间隔打折；最后 20 秒是收摊冲刺。
  peaks: [[0.3, 0.45], [0.58, 0.7], [0.79, 0.93]], peakRate: 0.55,
  lastSpawn: 88, sprint: 20,
};
export const OVEN = { bake: 3.2, ready: 5 };
// 热度：每点一下机器涨一点，停手就掉；满了进爆单模式。
export const HEAT = { perTap: 0.03, decay: 0.05, fever: 6, power: 2, tip: 2 };
// 越火越挤：连击越高，客人来得越密、耐心越短。断了连击就松一口气。
export const HYPE = { full: 18, gap: 0.4, wait: 0.5 };
export const hypeOf = (combo) => Math.min(1, combo / HYPE.full);
export const CROW = { first: 20, gap: 16, flight: 2.6, grab: 0.5 };

// 每天新加一样东西，客人越来越急。gap 来客间隔，wait 每单基础耐心，more 多点一样的概率。
const PLAN = [
  { news: '点爆咖啡机！', menu: ['americano', 'latte'], gap: 3.6, wait: 15, more: 0.3, ice: 0, goals: [260, 540, 1000] },
  { news: '新品：热可可', menu: ['americano', 'latte', 'cocoa'], gap: 3.5, wait: 15, more: 0.4, ice: 0, goals: [320, 700, 1360] },
  { news: '客人开始要加冰了', menu: ['americano', 'latte', 'cocoa'], gap: 3.4, wait: 14.5, more: 0.5, ice: 0.35, goals: [330, 710, 1370] },
  { news: '烤箱到货：小心烤糊', menu: ['americano', 'latte', 'cocoa', 'cookie'], gap: 3.3, wait: 14.5, more: 0.55, ice: 0.35, goals: [340, 720, 1380] },
  { news: '乌鸦盯上了台面的钱', menu: ['americano', 'latte', 'cocoa', 'cookie'], gap: 3.2, wait: 14, more: 0.6, ice: 0.4, crow: true, goals: [350, 730, 1390] },
  { news: '新品：加浓，两份咖啡', menu: ['americano', 'latte', 'cocoa', 'strong', 'cookie'], gap: 3.1, wait: 14, more: 0.65, ice: 0.4, crow: true, goals: [360, 760, 1400] },
  { news: '周末大排长龙', menu: ['americano', 'latte', 'cocoa', 'strong', 'cookie'], gap: 2.9, wait: 13.5, more: 0.7, ice: 0.45, crow: true, goals: [370, 770, 1450] },
  { news: '客人没什么耐心', menu: ['americano', 'latte', 'cocoa', 'strong', 'cookie'], gap: 2.8, wait: 12.5, more: 0.75, ice: 0.45, crow: true, goals: [380, 780, 1460] },
  { news: '全公园都来了', menu: ['americano', 'latte', 'cocoa', 'strong', 'cookie'], gap: 2.6, wait: 12.5, more: 0.8, ice: 0.5, crow: true, goals: [390, 790, 1470] },
  { news: '传奇之日', menu: ['americano', 'latte', 'cocoa', 'strong', 'cookie'], gap: 2.45, wait: 12, more: 0.85, ice: 0.5, crow: true, goals: [400, 800, 1480] },
];
export const LAST_DAY = PLAN.length;

// 第 10 天以后是无尽加码。
export function planFor(n) {
  if (n <= LAST_DAY) return PLAN[n - 1];
  const extra = n - LAST_DAY;
  const last = PLAN[LAST_DAY - 1];
  return {
    ...last, news: `无尽第 ${extra} 天`,
    gap: Math.max(1.9, last.gap - extra * 0.05), wait: Math.max(9, last.wait - extra * 0.25),
    goals: last.goals.map((goal) => goal + extra * 40),
  };
}

// 三类升级：机器（少点几下）、食材（多赚钱）、店面（客人更能等、台面更大）。
export const UPGRADES = {
  brewer: { name: '咖啡机', kind: '机器', costs: [150, 700, 2200], effect: ['9 下出一份', '8 下出一份', '7 下出一份', '6 下出一份'] },
  frother: { name: '奶泡机', kind: '机器', costs: [130, 650, 2000], effect: ['7 下出一份', '6 下出一份', '5 下出一份', '4 下，还会自己打'] },
  twin: { name: '双头萃取', kind: '机器', costs: [3200], effect: ['一次一份咖啡', '一次两份咖啡'] },
  oven: { name: '烤箱', kind: '机器', costs: [400, 1500], effect: ['一次烤 1 块', '一次烤 2 块', '烤 2 块，永不烤糊'], from: 4 },
  beans: { name: '好豆子', kind: '食材', costs: [220, 900, 2600], effect: ['原价', '每样多卖 2', '每样多卖 4', '每样多卖 7'] },
  tray: { name: '出餐台', kind: '店面', costs: [300, 1300], effect: ['4 个格子', '5 个格子', '5 格，原料多存 2 份'] },
  shade: { name: '遮阳棚', kind: '店面', costs: [200, 850, 2400], effect: ['普通耐心', '耐心 +15%', '耐心 +30%', '耐心 +50%'] },
  helper: { name: '收银尾巴', kind: '店面', costs: [1800], effect: ['自己收钱', '自动收钱，不怕乌鸦'], from: 5 },
};

export function statsFor(up = {}) {
  const lv = (key) => up[key] || 0;
  return {
    taps: { coffee: [9, 8, 7, 6][lv('brewer')], milk: [7, 6, 5, 4][lv('frother')] },
    yield: { coffee: lv('twin') ? 2 : 1, milk: 1 },
    autoMilk: lv('frother') === 3 ? 1.2 : 0,
    stock: lv('tray') === 2 ? 6 : 4,
    batch: lv('oven') ? 2 : 1,
    neverBurn: lv('oven') === 2,
    bonus: [0, 2, 4, 7][lv('beans')],
    tray: lv('tray') ? 5 : 4,
    patience: [1, 1.15, 1.3, 1.5][lv('shade')],
    helper: lv('helper') === 1,
  };
}

const lerp = (a, b, t) => a + (b - a) * t;
export const progress = (t) => Math.min(1, Math.max(0, t / DAY.seconds));
export const inPeak = (t) => DAY.peaks.some(([a, b]) => progress(t) >= a && progress(t) < b);
export const gapAt = (plan, t) => plan.gap * lerp(1.1, 0.85, progress(t)) * (inPeak(t) ? DAY.peakRate : 1);

export function clockText(t) {
  const minutes = Math.floor(lerp(DAY.openHour, DAY.closeHour, progress(t)) * 6 + 1e-6) * 10;
  return String(Math.floor(minutes / 60)) + ':' + String(minutes % 60).padStart(2, '0');
}

export const starsFor = (goals, income) => goals.filter((goal) => income >= goal).length;

// 小费看剩余耐心（最多三成）和连击（每单 +1，最多 +12）。
export function tipFor(price, patienceRatio, combo, fever) {
  const tip = price * 0.3 * Math.max(0, patienceRatio) + Math.min(combo, 12);
  return Math.round(tip * (fever ? HEAT.tip : 1));
}

export function randomItems(rand, plan) {
  let count = 1;
  if (rand() < plan.more) count += 1;
  if (count === 2 && rand() < plan.more * 0.5) count += 1;
  const items = [];
  while (items.length < count) {
    const kind = plan.menu[Math.floor(rand() * plan.menu.length)];
    if (kind === 'cookie' && items.some((item) => item.kind === 'cookie')) continue;
    items.push({ kind, ice: kind !== 'cookie' && kind !== 'cocoa' && rand() < plan.ice, done: false });
  }
  return items;
}

export const sameItem = (a, b) => a.kind === b.kind && Boolean(a.ice) === Boolean(b.ice);
