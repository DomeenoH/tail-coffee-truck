// 两个场景共享的进度：模块只执行一次，切页不会丢。
import { UPGRADES } from './rules.js';

const FEED_GIFT = 60;
export const session = {
  feedDay: null, detailDay: null, gifted: 0, loads: 0,
  save: { day: 1, coins: 0, up: {}, stars: [] },
};

// Feed 里赚的钱带进详情当本金，有上限，不能靠它刷钱。
export function takeFeedCoins() {
  if (!session.feedDay) return 0;
  const gift = Math.min(FEED_GIFT, session.feedDay.income) - session.gifted;
  session.gifted += gift;
  session.save.coins += gift;
  return gift;
}

// 收摊结账：至少一星才能开下一天，钱无论如何都归你。
export function settle(day) {
  const { save } = session;
  const stars = day.stars();
  save.coins += day.income;
  save.stars[day.n - 1] = Math.max(save.stars[day.n - 1] || 0, stars);
  if (stars > 0 && day.n === save.day) save.day += 1;
  return stars;
}

export const costOf = (key) => UPGRADES[key].costs[session.save.up[key] || 0];

export function buy(key) {
  const { save } = session;
  const cost = costOf(key);
  if (cost === undefined || cost > save.coins) return false;
  save.coins -= cost;
  save.up[key] = (save.up[key] || 0) + 1;
  return true;
}
