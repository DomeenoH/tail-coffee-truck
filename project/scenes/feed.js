// Feed：平台只允许独立单击，所以每一下都单独算数，不看点得快不快；狂点在详情页。
import { createDay } from '../src/day.js';
import { panel } from '../src/art.js';
import { INK, at, box, line, paw, text, wave } from '../src/draw.js';
import { platform } from '../src/platform.js';
import { MENU } from '../src/rules.js';
import { session } from '../src/session.js';
import { createShop, inside } from '../src/shop.js';

const TAP_SLOP = 14;
const TAP_TIME = 600;
const STATION = { coffee: '点一下萃取', milk: '点一下打奶' };

export function createScene(app) {
  const shop = createShop('feed');
  let press = null;
  let entering = false;
  let pushed = 0;
  let t = 0;

  const main = () => ({ x: -212, y: shop.layout.buttons, w: 424, h: 106 });
  const entry = () => ({ x: -160, y: shop.layout.buttons + 118, w: 320, h: 108 });

  async function enter() {
    if (entering) return;
    entering = true;
    try {
      await platform.enterDetail();
    } catch (error) {
      console.warn('进入详情失败，可以再点一次', error);
    }
    entering = false;
  }

  function drawMain(ctx) {
    const r = main();
    const h = shop.day.hint();
    const label = !h ? '下一位！' : h.act === 'pump' ? STATION[h.station] : h.act === 'make' ? `做${MENU[h.kind].name}！` : '递出去！';
    const s = 1 + wave(t, 8) * 0.02;
    at(ctx, 0, r.y + r.h / 2, s, s, 0, () => {
      if (!panel(ctx, 'button', -r.w / 2, -r.h / 2 + pushed * 5, r.w, r.h, 40, 0.8)) {
        box(ctx, -r.w / 2, -r.h / 2 + 9, r.w, r.h - 9, 36, '#a93c31', INK, 6);
        box(ctx, -r.w / 2, -r.h / 2 + pushed * 8, r.w, r.h - 11, 36, '#ff6a4a', INK, 6);
      }
      text(ctx, label, 0, pushed * 8 - 1, 50, '#fffdf6', { outline: INK, width: 11, max: r.w - 40 });
    });
  }

  function drawEntry(ctx) {
    const r = entry();
    at(ctx, 0, r.y + r.h / 2, 1, 1, 0, () => {
      box(ctx, -r.w / 2, -36, r.w, 72, 36, '#fff6e2', INK, 5);
      paw(ctx, -114, 0, 18, '#ff6a4a');
      text(ctx, '帮尾巴出餐', 0, 1, 36, INK, { max: 184 });
      const x = 112 + wave(t, 7) * 4;
      line(ctx, [[x, -12], [x + 12, 0], [x, 12]], '#d9502f', 7);
    });
  }

  return {
    shop,
    mount() {
      press = null;
      entering = false;
      if (session.feedDay) return;
      session.feedDay = createDay({ emit: (type, data) => shop.emit(type, data), casual: true });
      // 首屏顾客已经站好，不等入场动画。
      session.feedDay.customers.forEach((c) => { c.state = 'wait'; });
      shop.open(session.feedDay);
      shop.say('忙疯了，快帮我！', 3);
    },
    unmount() { press = null; },
    tick(dt) { t += dt; pushed = Math.max(0, pushed - dt * 7); shop.tick(dt); },
    draw(ctx) {
      shop.draw(ctx);
      drawMain(ctx);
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
      if (inside(p, entry())) enter();
      else if (inside(p, main())) { pushed = 1; shop.step(); } else shop.tap(p);
    },
  };
}
