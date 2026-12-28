// 局内强化卡、卡牌组合、每局天气，和局外的永久升级、难度。数字都在这里，效果由 statsFor 汇总给 day.js。
import { HEAT, PREP, PUMP } from './rules.js';

// 强化卡只在本轮有效。rare：0 普通，1 稀有，2 传说。max 是一轮里最多拿几张。
export const CARDS = {
  quick: { rare: 0, name: '轻磨', text: '每份料少搓 1 下', max: 2 },
  overtime: { rare: 0, name: '早起', text: '备料多 4 秒', max: 2 },
  extra: { rare: 0, name: '厚脸皮', text: '每局多容忍气跑 1 位', max: 2 },
  keep: { rare: 0, name: '保鲜盒', text: '剩下的料带到下一局', max: 1 },
  fresh: { rare: 0, name: '现磨现卖', text: '出餐时现搓，效率不减半', max: 1 },
  sweet: { rare: 0, name: '先垫垫', text: '每递一杯，那位耐心回三成', max: 1 },
  chain: { rare: 0, name: '连击狂', text: '连击给的小费翻三倍', max: 1 },
  opener: { rare: 0, name: '开门红', text: '开门头 8 秒，客人不着急', max: 1 },
  latteart: { rare: 0, name: '拉花', text: '拿铁卖双倍', max: 1 },
  black: { rare: 0, name: '黑咖信徒', text: '美式和加浓卖双倍', max: 1 },
  spark: { rare: 0, name: '火种', text: '每送走一单，爆单攒一成', max: 1 },
  dice: { rare: 0, name: '骰子杯', text: '每单收入随机，半价到三倍', max: 1 },
  third: { rare: 1, name: '买二送一', text: '每出第 3 份料，变双份', max: 1 },
  bulk: { rare: 1, name: '大桶装', text: '出料翻倍，但客人耐心少三成', max: 1 },
  calm: { rare: 1, name: '余香', text: '送走一单，全场 2 秒不掉耐心', max: 1 },
  lucky: { rare: 1, name: '手滑', text: '做杯有三成机会不耗料', max: 1 },
  blaze: { rare: 1, name: '上头', text: '爆单时间翻倍', max: 1 },
  tray: { rare: 1, name: '加长托盘', text: '出餐格多 1 格', max: 1 },
  candy: { rare: 1, name: '棉花糖', text: '递出热可可，全场耐心回一成半', max: 1 },
  overheat: { rare: 1, name: '过热', text: '爆单时，一下顶四下', max: 1 },
  vip: { rare: 1, name: '贵客临门', text: '特殊客人每局必来，付三倍', max: 1 },
  twin: { rare: 1, name: '双响', text: '做杯有四分之一机会出两杯', max: 1 },
  frost: { rare: 1, name: '冰点', text: '爆单时，客人不掉耐心', max: 1 },
  helper: { rare: 2, name: '尾巴搭手', text: '出餐时尾巴每 2 秒搓好 1 份', max: 1 },
  greed: { rare: 2, name: '贪心', text: '收入翻倍，但每局多来 2 位', max: 1 },
  auto: { rare: 2, name: '飞杯', text: '做好的杯子自己飞给客人', max: 1 },
  interest: { rare: 2, name: '利滚利', text: '每次过关，总收入涨一成', max: 1 },
  allin: { rare: 2, name: '孤注一掷', text: '收入三倍，但一位都不能气跑', max: 1 },
};
export const OFFER = 3;
const WEIGHT = [10, 5, 1.6];

// 两张凑齐就触发，不占选卡次数。
export const COMBOS = {
  nova: { need: ['blaze', 'overheat'], name: '超新星', text: '进爆单，两种料各送 3 份' },
  engine: { need: ['quick', 'fresh'], name: '永动机', text: '现搓比备料还快一半' },
  conjure: { need: ['lucky', 'twin'], name: '无中生有', text: '不耗料的机会涨到一半' },
  breeze: { need: ['calm', 'sweet'], name: '春风', text: '余香延长到 4 秒' },
  tycoon: { need: ['greed', 'interest'], name: '大老板', text: '过关利息变两成' },
  menu: { need: ['latteart', 'black'], name: '全场涨价', text: '热可可也卖双倍' },
  icefire: { need: ['spark', 'frost'], name: '冰火', text: '爆单时每送走一单，多烧 1 秒' },
};
export const combosOf = (cards) => Object.keys(COMBOS).filter((key) => COMBOS[key].need.every((card) => cards.includes(card)));

// 每局的天气，第 2 局起才有。from 是最早第几局。
export const EVENTS = {
  rain: { name: '下雨', text: '小费三倍，客人更急', from: 2, tip: 3, patience: 0.88 },
  snow: { name: '下雪', text: '热可可卖双倍', from: 2, price: { cocoa: 2 } },
  bloom: { name: '起风', text: '客人不着急', from: 2, patience: 1.25 },
  night: { name: '夜市', text: '多来 2 位，收入多一半', from: 3, guests: 2, income: 1.5 },
  feast: { name: '过节', text: '爆单攒得快一倍', from: 2, heat: 2 },
};
export const EVENT_CHANCE = 0.7;
export function rollEvent(rand, round, last = null) {
  const pool = Object.keys(EVENTS).filter((key) => key !== last && EVENTS[key].from <= round);
  if (!pool.length || rand() >= EVENT_CHANCE) return null;
  return pool[Math.floor(rand() * pool.length)];
}

// 永久升级，用骨头买。第 k 级的价钱是 cost × k。
export const UPGRADES = {
  grinder: { name: '磨豆机', text: '每份咖啡少搓 1 下', max: 2, cost: 30 },
  jug: { name: '大奶缸', text: '每份奶泡少搓 1 下', max: 2, cost: 30 },
  shelf: { name: '储物架', text: '每局自带咖啡、奶泡各 1 份', max: 3, cost: 20 },
  stool: { name: '小板凳', text: '客人耐心多 5%', max: 5, cost: 15 },
  purse: { name: '招财爪', text: '收入多 8%', max: 5, cost: 15 },
  fan: { name: '鼓风机', text: '爆单攒得快 10%', max: 5, cost: 15 },
  tray: { name: '折叠台', text: '出餐格多 1 格', max: 1, cost: 70 },
  charm: { name: '护身符', text: '每局多容忍气跑 1 位', max: 1, cost: 80 },
  belt: { name: '安全带', text: '每局第一次气跑，连击不断', max: 1, cost: 40 },
  shuffle: { name: '洗牌', text: '每轮能换 1 次卡', max: 3, cost: 25 },
  clover: { name: '四叶草', text: '稀有卡更常见', max: 3, cost: 30 },
  gift: { name: '见面礼', text: '开局自带 1 张普通卡', max: 1, cost: 120 },
};
export const levelOf = (up, key) => up[key] || 0;
export const priceOf = (up, key) => (levelOf(up, key) >= UPGRADES[key].max ? null : UPGRADES[key].cost * (levelOf(up, key) + 1));

// 通关一次解锁下一级难度。每一级：客人更急、更多，收入和骨头也更多。
export const HARD = { max: 5, patience: 0.08, income: 0.15, bones: 0.25 };
export const bonesFor = (day, passed, hard) => Math.round(((passed ? 3 + day.n * 2 : 2) + day.income / 50) * (1 + HARD.bones * hard));
// 送走一位特殊客人额外给的骨头。
export const TREAT = 3;

export function statsFor(cards = [], { up = {}, event = null, hard = 0 } = {}) {
  const count = (key) => cards.filter((card) => card === key).length;
  const has = (key) => count(key) > 0;
  const combos = combosOf(cards);
  const sky = event ? EVENTS[event] : {};
  const price = {};
  const pricier = (kind, k) => { price[kind] = (price[kind] || 1) * k; };
  if (has('latteart')) pricier('latte', 2);
  if (has('black')) { pricier('americano', 2); pricier('strong', 2); }
  if (combos.includes('menu')) pricier('cocoa', 2);
  for (const [kind, k] of Object.entries(sky.price || {})) pricier(kind, k);
  return {
    combos, price,
    taps: { coffee: PUMP.taps - count('quick') - levelOf(up, 'grinder'), milk: PUMP.taps - count('quick') - levelOf(up, 'jug') },
    prep: PREP + 4 * count('overtime'),
    allow: count('extra') + levelOf(up, 'charm'),
    allin: has('allin'),
    third: has('third'),
    yield: has('bulk') ? 2 : 1,
    gift: levelOf(up, 'shelf'),
    patience: (has('bulk') ? 0.7 : 1) * (1 + 0.05 * levelOf(up, 'stool')) * (1 - HARD.patience * hard) * (sky.patience || 1),
    latePower: combos.includes('engine') ? 1.5 : has('fresh') ? 1 : PUMP.late,
    keep: has('keep'),
    calm: combos.includes('breeze') ? 4 : has('calm') ? 2 : 0,
    opener: has('opener') ? 8 : 0,
    refill: has('sweet') ? 0.3 : 0.12,
    candy: has('candy') ? 0.15 : 0,
    lucky: combos.includes('conjure') ? 0.5 : has('lucky') ? 0.3 : 0,
    twin: has('twin') ? 0.25 : 0,
    fever: HEAT.fever * (has('blaze') ? 2 : 1),
    power: has('overheat') ? 4 : HEAT.power,
    heat: (1 + 0.1 * levelOf(up, 'fan')) * (sky.heat || 1),
    spark: has('spark') ? 0.1 : 0,
    frost: has('frost'),
    burst: combos.includes('nova') ? 3 : 0,
    prolong: combos.includes('icefire') ? 1 : 0,
    helper: has('helper') ? 2 : 0,
    auto: has('auto'),
    chain: has('chain') ? 3 : 1,
    tip: sky.tip || 1,
    dice: has('dice'),
    vip: has('vip'),
    belt: levelOf(up, 'belt') > 0,
    income: (has('greed') ? 2 : 1) * (has('allin') ? 3 : 1) * (1 + 0.08 * levelOf(up, 'purse')) * (1 + HARD.income * hard) * (sky.income || 1),
    interest: combos.includes('tycoon') ? 0.2 : has('interest') ? 0.1 : 0,
    guests: (has('greed') ? 2 : 0) + (sky.guests || 0) + Math.floor(hard / 2),
    tray: 4 + count('tray') + levelOf(up, 'tray'),
  };
}

// 按稀有度抽三张不重样的。luck 是四叶草等级。
export function drawOffer(rand, cards, luck = 0) {
  const pool = Object.keys(CARDS).filter((key) => cards.filter((card) => card === key).length < CARDS[key].max);
  const weigh = (key) => WEIGHT[CARDS[key].rare] * (1 + luck * 0.4 * CARDS[key].rare);
  const offer = [];
  while (offer.length < OFFER) {
    let left = rand() * pool.reduce((sum, key) => sum + weigh(key), 0);
    let i = 0;
    while (i < pool.length - 1 && (left -= weigh(pool[i])) > 0) i += 1;
    offer.push(...pool.splice(i, 1));
  }
  return offer;
}
