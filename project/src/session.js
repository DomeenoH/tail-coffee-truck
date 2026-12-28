// 两个场景共享的进度：模块只执行一次，切页不会丢。
import { ROUNDS, drawOffer } from './rules.js';

// offer 不为空：上一局过了，还没选卡。
export const freshRun = () => ({ round: 1, cards: [], stock: { coffee: 0, milk: 0 }, score: 0, offer: null });

export const session = {
  feedDay: null, detailDay: null, shop: null, gifted: false, loads: 0,
  save: { run: freshRun(), best: { round: 0, score: 0, wins: 0 }, met: {} },
};

// 在 Feed 做成过一单，第一局开局就多两份料，只送一次。
export function takeFeedGift() {
  const { run } = session.save;
  if (session.gifted || !session.feedDay || !session.feedDay.served || run.round > 1 || run.offer) return false;
  session.gifted = true;
  run.stock.coffee += 1;
  run.stock.milk += 1;
  return true;
}

// 一局结束。返回 next（选卡）、win（通关）或 lose（这一轮结束），以及要展示的数字。
export function settle(day, rand = Math.random) {
  const { save } = session;
  const { run, best } = save;
  const passed = day.passed();
  run.score += day.income;
  const report = { round: run.round, score: run.score, cards: [...run.cards], record: run.score > best.score };
  best.score = Math.max(best.score, run.score);
  if (passed) best.round = Math.max(best.round, run.round);
  if (passed && run.round < ROUNDS) {
    run.stock = day.stats.keep ? { ...day.stock } : { coffee: 0, milk: 0 };
    run.offer = drawOffer(rand, run.cards);
    return { ...report, kind: 'next' };
  }
  if (passed) best.wins += 1;
  save.run = freshRun();
  return { ...report, kind: passed ? 'win' : 'lose' };
}

export function meet(id) {
  const { met } = session.save;
  met[id] = (met[id] || 0) + 1;
}

export function pickCard(key) {
  const { run } = session.save;
  if (!run.offer || !run.offer.includes(key)) return false;
  run.cards.push(key);
  run.offer = null;
  run.round += 1;
  return true;
}
