// Feed：只认独立单击。点操作区推进一步，做完一单收金币；另有一个进详情的入口。
import { createDay } from '../src/day.js';
import { INK, at, box, line, paw, text, wave } from '../src/draw.js';
import { createOrder } from '../src/rules.js';
import { session } from '../src/session.js';
import { createShop } from '../src/shop.js';

const TAP_SLOP = 14;
const TAP_TIME = 600;

export function createScene(app) {
  const shop = createShop('feed');
  let press = null;
  let entering = false;
  let t = 0;

  const entry = () => {
    const g = shop.layout;
    return { x: -150, y: g.buttons + 116, w: 300, h: 112 };
  };
  const inEntry = (p) => {
    const r = entry();
    return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  };

  async function enter() {
    if (entering) return;
    entering = true;
    try {
      await dy.enterDetail();
    } catch (error) {
      console.warn('进入详情失败，可以再点一次', error);
    }
    entering = false;
  }

  function drawEntry(ctx) {
    const r = entry();
    const s = 1 + wave(t, 3) * 0.012;
    at(ctx, r.x + r.w / 2, r.y + r.h / 2, s, s, 0, () => {
      box(ctx, -r.w / 2, -34, r.w, 68, 34, '#fff6e2', INK, 5);
      paw(ctx, -106, 0, 17, '#f08d79');
      text(ctx, '帮尾巴出餐', 0, 1, 34, INK, { max: 170 });
      line(ctx, [[106 + wave(t, 5) * 3, -11], [117 + wave(t, 5) * 3, 0], [106 + wave(t, 5) * 3, 11]], '#d9705f', 6);
    });
  }

  return {
    shop,
    mount() {
      press = null;
      entering = false;
      if (session.feedDay) return;
      const emit = (type, data) => shop.emit(type, data);
      session.feedDay = createDay({ emit, casual: true, first: { kind: 'cat', order: createOrder('latte') } });
      // 首屏顾客已经站好，不等入场动画。
      session.feedDay.customers.forEach((c) => { c.state = 'wait'; });
      shop.open(session.feedDay);
      shop.say('帮我做一杯吧～', 3);
    },
    unmount() { press = null; },
    tick(dt) { t += dt; shop.tick(dt); },
    draw(ctx) {
      shop.drawWorld(ctx);
      shop.drawWork(ctx);
      drawEntry(ctx);
      shop.drawFx(ctx);
    },
    pointer(type, p, event) {
      if (type === 'pointerdown') {
        press = { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp };
        return;
      }
      if (!press || press.id !== event.pointerId) return;
      const moved = Math.hypot(event.clientX - press.x, event.clientY - press.y) > TAP_SLOP;
      if (type === 'pointermove') { if (moved) press = null; return; }
      const quick = event.timeStamp - press.at < TAP_TIME;
      press = null;
      if (type !== 'pointerup' || moved || !quick || !app.canTap(event)) return;
      if (inEntry(p)) enter();
      else shop.tap(p);
    },
  };
}
