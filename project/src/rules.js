// 全部玩法数字都在这里，对应 GAME-SPEC.md「数字」一节。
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

// 强化卡只在本轮有效。tag：搓=备料，客=客人，赌=有代价或看手气。max 是一轮里最多拿几张。
export const CARDS = {
  quick: { tag: '搓', name: '轻磨', text: '每份料少搓 1 下', max: 2 },
  overtime: { tag: '搓', name: '早起', text: '备料多 4 秒', max: 2 },
  extra: { tag: '客', name: '厚脸皮', text: '每局多容忍气跑 1 位', max: 2 },
  third: { tag: '搓', name: '买二送一', text: '每出第 3 份料，变双份', max: 1 },
  bulk: { tag: '赌', name: '大桶装', text: '出料翻倍，但客人耐心少三成', max: 1 },
  fresh: { tag: '搓', name: '现磨现卖', text: '出餐时现搓，效率不减半', max: 1 },
  keep: { tag: '搓', name: '保鲜盒', text: '剩下的料带到下一局', max: 1 },
  calm: { tag: '客', name: '余香', text: '送走一单，全场 2 秒不掉耐心', max: 1 },
  sweet: { tag: '客', name: '先垫垫', text: '每递一杯，那位耐心回三成', max: 1 },
  lucky: { tag: '客', name: '手滑', text: '做杯有三成机会不耗料', max: 1 },
  blaze: { tag: '赌', name: '上头', text: '爆单时间翻倍', max: 1 },
  helper: { tag: '搓', name: '尾巴搭手', text: '出餐时尾巴每 2 秒搓好 1 份', max: 1 },
  greed: { tag: '赌', name: '贪心', text: '收入翻倍，但每局多来 2 位', max: 1 },
};
export const OFFER = 3;

export function statsFor(cards = []) {
  const count = (key) => cards.filter((card) => card === key).length;
  const has = (key) => count(key) > 0;
  return {
    taps: { coffee: PUMP.taps - count('quick'), milk: PUMP.taps - count('quick') },
    prep: PREP + 4 * count('overtime'),
    allow: count('extra'),
    third: has('third'),
    yield: has('bulk') ? 2 : 1,
    patience: has('bulk') ? 0.7 : 1,
    latePower: has('fresh') ? 1 : PUMP.late,
    keep: has('keep'),
    calm: has('calm') ? 2 : 0,
    refill: has('sweet') ? 0.3 : 0.12,
    lucky: has('lucky') ? 0.3 : 0,
    fever: HEAT.fever * (has('blaze') ? 2 : 1),
    helper: has('helper') ? 2 : 0,
    income: has('greed') ? 2 : 1,
    guests: has('greed') ? 2 : 0,
    tray: 4,
  };
}

export function drawOffer(rand, cards) {
  const pool = Object.keys(CARDS).filter((key) => cards.filter((card) => card === key).length < CARDS[key].max);
  const offer = [];
  while (offer.length < OFFER) offer.push(...pool.splice(Math.floor(rand() * pool.length), 1));
  return offer;
}

// 小费看剩余耐心（最多三成）和连击（每单 +1，最多 +12）。
export function tipFor(price, patienceRatio, combo, fever) {
  const tip = price * 0.3 * Math.max(0, patienceRatio) + Math.min(combo, 12);
  return Math.round(tip * (fever ? HEAT.tip : 1));
}

// 特殊客人混在中间来，不打头也不压轴。有偏爱的只点偏爱的，先点菜单上排前面的。
function inviteNpc(rand, plan, orders, npc) {
  const order = orders[1 + Math.floor(rand() * (orders.length - 1))];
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
