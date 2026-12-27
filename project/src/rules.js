// 全部玩法数字都在这里，对应 GAME-SPEC.md「数字」一节。
export const ACT = {
  brew: { name: '萃取', dur: 0.95, hint: '先萃取呀' },
  froth: { name: '打奶泡', dur: 0.8, hint: '先打奶泡呀' },
  pour: { name: '倒奶', dur: 0.75, hint: '该倒奶啦' },
  lid: { name: '盖盖', dur: 0.42, hint: '先盖上盖子呀' },
  paw: { name: '贴爪印', dur: 0.4, hint: '还差一枚爪印' },
  serve: { name: '递出', dur: 0.45, hint: '做好啦，递给客人吧' },
};
export const ACTS = ['brew', 'froth', 'pour', 'lid', 'paw', 'serve'];

export const MENU = {
  americano: { name: '美式', price: 15, steps: ['brew', 'lid', 'paw', 'serve'], notes: ['less', 'noice', 'bone'] },
  latte: { name: '拿铁', price: 20, steps: ['brew', 'froth', 'pour', 'lid', 'paw', 'serve'], notes: ['less', 'noice', 'foam', 'bone'] },
  strong: { name: '加浓拿铁', price: 24, steps: ['brew', 'brew', 'froth', 'pour', 'lid', 'paw', 'serve'], notes: ['less', 'noice', 'foam', 'bone'] },
  cocoa: { name: '热可可', price: 18, steps: ['froth', 'pour', 'lid', 'paw', 'serve'], notes: ['less', 'foam', 'bone'] },
};
export const NOTES = { less: '少糖', noice: '去冰', foam: '多奶泡', bone: '加一份骨头' };

export const DAY = {
  seconds: 95, openHour: 11, closeHour: 18, slots: 3,
  patienceStart: 48, patienceEnd: 34,
  spawnStart: 7.5, spawnEnd: 3.2, lastSpawn: 88,
  bones: 60, noteChance: 0.5,
};

const lerp = (a, b, t) => a + (b - a) * t;
export const progress = (t) => Math.min(1, Math.max(0, t / DAY.seconds));
export const patienceAt = (t) => lerp(DAY.patienceStart, DAY.patienceEnd, progress(t));
export const spawnGapAt = (t) => lerp(DAY.spawnStart, DAY.spawnEnd, progress(t));

export function clockText(t) {
  const minutes = Math.floor(lerp(DAY.openHour, DAY.closeHour, progress(t)) * 6 + 1e-6) * 10;
  return String(Math.floor(minutes / 60)) + ':' + String(minutes % 60).padStart(2, '0');
}

// 剩余耐心最多给到售价的 30%，连击每杯再加 0.5 金币，10 连封顶。
export function tipFor(price, patienceRatio, combo) {
  return Math.round(price * 0.3 * Math.max(0, patienceRatio) + Math.min(combo, 10) * 0.5);
}

export const gradeFor = (income) => (income >= 420 ? 'S' : income >= 300 ? 'A' : income >= 190 ? 'B' : 'C');

let nextId = 1;
export function createOrder(drink, note) {
  return { id: nextId++, drink, note: note || null, steps: MENU[drink].steps, i: 0, busy: null, queued: false };
}

export function randomOrder(rand, t, allowBone) {
  const p = progress(t);
  const weights = [['americano', 3 - p], ['latte', 3], ['strong', 0.8 + p * 1.6], ['cocoa', 2]];
  let roll = rand() * weights.reduce((sum, w) => sum + w[1], 0);
  const drink = (weights.find((w) => (roll -= w[1]) < 0) || weights[1])[0];
  const pool = MENU[drink].notes.filter((n) => n !== 'bone' || allowBone);
  return createOrder(drink, rand() < DAY.noteChance ? pool[Math.floor(rand() * pool.length)] : null);
}

export const nextAct = (order) => order.steps[order.i + (order.busy ? 1 : 0)] || null;

function begin(order, speed) {
  const act = order.steps[order.i];
  order.busy = { act, t: 0, dur: ACT[act].dur * speed };
  return act;
}

// 返回 start / queued / busy / wrong。制作中可以预存下一步，连着点也不会丢手感。
export function tapStep(order, act, speed = 1) {
  const want = nextAct(order);
  if (order.busy) {
    if (act === want) { order.queued = true; return 'queued'; }
    return act === order.busy.act || order.queued ? 'busy' : 'wrong';
  }
  if (act !== want) return 'wrong';
  begin(order, speed);
  return 'start';
}

// 推进制作，回调 on('start' | 'done', act)。
export function tickOrder(order, dt, on, speed = 1) {
  if (!order.busy) return;
  order.busy.t += dt;
  if (order.busy.t < order.busy.dur) return;
  const { act } = order.busy;
  order.busy = null;
  order.i += 1;
  on('done', act);
  if (order.queued && order.i < order.steps.length) {
    order.queued = false;
    on('start', begin(order, speed));
  }
}

// 某个动作做到了第几份：整数是做完的次数，小数是正在做的进度。
export function amount(order, act) {
  let n = 0;
  for (let k = 0; k < order.i; k++) if (order.steps[k] === act) n += 1;
  if (order.busy && order.busy.act === act) n += Math.min(1, order.busy.t / order.busy.dur);
  return n;
}
