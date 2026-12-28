// 两个场景共享的进度：模块只执行一次，切页不会丢。
import { CARDS, HARD, TREAT, bonesFor, drawOffer, levelOf, priceOf, rollEvent } from './rogue.js';
import { ROUNDS } from './rules.js';

// offer 不为空：上一局过了，还没选卡。on：这一轮已经从主菜单开张。
export const freshRun = () => ({ round: 1, cards: [], stock: { coffee: 0, milk: 0 }, score: 0, offer: null, event: null, hard: 0, rolls: 0, on: false });

export const session = {
  feedDay: null, detailDay: null, shop: null, gifted: false, loads: 0,
  save: { run: freshRun(), best: { round: 0, score: 0, wins: 0 }, met: {}, bones: 0, up: {}, hard: 0, seen: [] },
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

// 图鉴记下拿到过的卡。
function take(key) {
  const { run, seen } = session.save;
  run.cards.push(key);
  if (!seen.includes(key)) seen.push(key);
}

// 从主菜单开张。hard 不能超过已解锁的难度。
export function startRun(hard, rand = Math.random) {
  const { save } = session;
  const { stock } = save.run;
  save.run = { ...freshRun(), stock, hard: Math.min(hard, save.hard), rolls: levelOf(save.up, 'shuffle'), on: true };
  if (!levelOf(save.up, 'gift')) return;
  const common = Object.keys(CARDS).filter((key) => !CARDS[key].rare);
  take(common[Math.floor(rand() * common.length)]);
}

// 一局结束。返回 next（选卡）、win（通关）或 lose（这一轮结束），以及要展示的数字。
export function settle(day, rand = Math.random) {
  const { save } = session;
  const { run, best } = save;
  const passed = day.passed();
  run.score += day.income;
  const interest = passed ? Math.round(run.score * day.stats.interest) : 0;
  run.score += interest;
  const bones = bonesFor(day, passed, run.hard) + TREAT * day.treats;
  save.bones += bones;
  const report = { round: run.round, score: run.score, cards: [...run.cards], hard: run.hard, record: run.score > best.score, bones, interest, unlocked: false };
  best.score = Math.max(best.score, run.score);
  if (passed) best.round = Math.max(best.round, run.round);
  if (passed && run.round < ROUNDS) {
    run.stock = day.stats.keep ? { ...day.stock } : { coffee: 0, milk: 0 };
    run.offer = drawOffer(rand, run.cards, levelOf(save.up, 'clover'));
    return { ...report, kind: 'next' };
  }
  if (passed) {
    best.wins += 1;
    if (run.hard === save.hard && save.hard < HARD.max) { save.hard += 1; report.unlocked = true; }
  }
  save.run = freshRun();
  return { ...report, kind: passed ? 'win' : 'lose' };
}

export function meet(id) {
  const { met } = session.save;
  met[id] = (met[id] || 0) + 1;
}

export function pickCard(key, rand = Math.random) {
  const { run } = session.save;
  if (!run.offer || !run.offer.includes(key)) return false;
  take(key);
  run.offer = null;
  run.round += 1;
  run.event = rollEvent(rand, run.round, run.event);
  return true;
}

// 洗牌：换掉这三张。
export function reroll(rand = Math.random) {
  const { run, up } = session.save;
  if (!run.offer || run.rolls < 1) return false;
  run.rolls -= 1;
  run.offer = drawOffer(rand, run.cards, levelOf(up, 'clover'));
  return true;
}

export function buyUpgrade(key) {
  const { save } = session;
  const price = priceOf(save.up, key);
  if (price === null || save.bones < price) return false;
  save.bones -= price;
  save.up[key] = levelOf(save.up, key) + 1;
  return true;
}
