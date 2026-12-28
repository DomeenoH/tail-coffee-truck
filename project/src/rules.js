// 基础玩法数字。强化卡、天气、永久升级和难度在 rogue.js。
export const MENU = {
  americano: { name: '美式', price: 15, coffee: 1, milk: 0 },
  latte: { name: '拿铁', price: 20, coffee: 1, milk: 1 },
  cocoa: { name: '热可可', price: 18, coffee: 0, milk: 1 },
  strong: { name: '加浓', price: 26, coffee: 2, milk: 1 },
};
export const STATIONS = ['coffee', 'milk'];

export const SLOTS = 3;
export const PREP = 12;
// 搓 taps 下出一份料；出餐时现搓，一下只顶 late 下。
export const PUMP = { taps: 8, late: 0.5 };
// 越火越急：连击越高，新来的客人耐心越短。气跑一位就松一口气。
export const HYPE = { full: 8, wait: 0.65 };
export const hypeOf = (combo) => Math.min(1, combo / HYPE.full);
// 热度：每搓一下涨一点，停手就掉；满了进爆单。
export const HEAT = { perTap: 0.025, decay: 0.08, fever: 4, power: 2, tip: 2 };

// 一轮 6 局。guests 客人数，allow 最多气跑几位，gap 来客间隔，wait 每单基础耐心，more 多点一杯的概率。
const TWO = ['americano', 'latte'];
const THREE = [...TWO, 'cocoa'];
const FOUR = [...THREE, 'strong'];
export const PLANS = [
  { news: '先搓料，再开门', menu: TWO, guests: 6, allow: 2, gap: 2.4, wait: 15, more: 0.2 },
  { news: '新品：热可可', menu: THREE, guests: 8, allow: 2, gap: 2.2, wait: 14.2, more: 0.3 },
  { news: '客人开始拼单', menu: THREE, guests: 10, allow: 2, gap: 2, wait: 13.4, more: 0.5 },
  { news: '新品：加浓，费咖啡', menu: FOUR, guests: 11, allow: 2, gap: 1.9, wait: 12.6, more: 0.5 },
  { news: '全公园都来了', menu: FOUR, guests: 12, allow: 2, gap: 1.7, wait: 11.8, more: 0.6 },
  { news: '大胃王压轴', menu: FOUR, guests: 11, allow: 2, gap: 1.5, wait: 11, more: 0.55, boss: 6 },
];
export const ROUNDS = PLANS.length;
export const BOSS_WAIT = 26;

// 小费看剩余耐心（最多三成）和连击（每单 +1，最多 +12）。
export function tipFor(price, patienceRatio, combo, fever, chain = 1) {
  const tip = price * 0.3 * Math.max(0, patienceRatio) + Math.min(combo, 12) * chain;
  return Math.round(tip * (fever ? HEAT.tip : 1));
}

// 特殊客人混在中间来，不打头也不压轴。有偏爱的只点偏爱的，先点菜单上排前面的。
function inviteNpc(rand, plan, orders, npc) {
  // 第六局稍后还会追加大胃王，其他局要留出最后一位普通客人。
  const slots = orders.length - (plan.boss ? 1 : 2);
  if (slots < 1) return;
  const order = orders[1 + Math.floor(rand() * slots)];
  order.npc = npc;
  if (!npc.love) return;
  const love = npc.love.filter((kind) => plan.menu.includes(kind));
  while (order.items.length < npc.cups) order.items.push({ done: false });
  for (const item of order.items) item.kind = love[rand() < 0.75 ? 0 : love.length - 1];
}

// 整局的订单开局就定好，预告才不会骗人。招牌饮品占一半左右。
export function makeOrders(rand, plan, guests, npc = null) {
  const fav = plan.menu[Math.floor(rand() * plan.menu.length)];
  const item = () => ({ kind: rand() < 0.35 ? fav : plan.menu[Math.floor(rand() * plan.menu.length)], done: false });
  const orders = Array.from({ length: guests }, () => {
    const items = [item()];
    if (rand() < plan.more) items.push(item());
    if (items.length === 2 && rand() < plan.more * 0.4) items.push(item());
    return { items, boss: false };
  });
  if (npc) inviteNpc(rand, plan, orders, npc);
  if (plan.boss) orders.push({ items: Array.from({ length: plan.boss }, item), boss: true });
  return orders;
}

export function forecastOf(orders) {
  const kinds = orders.flatMap((order) => order.items.map((item) => item.kind));
  const count = (kind) => kinds.filter((k) => k === kind).length;
  const fav = kinds.reduce((a, b) => (count(b) > count(a) ? b : a));
  const need = (station) => kinds.reduce((sum, kind) => sum + MENU[kind][station], 0);
  return { guests: orders.length, cups: kinds.length, fav, need: { coffee: need('coffee'), milk: need('milk') } };
}
