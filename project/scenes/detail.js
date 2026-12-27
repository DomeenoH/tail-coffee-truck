// 详情：一天 95 秒狂点，收摊结算，买设备，再开下一天。
import { sprite } from '../src/art.js';
import { createDay } from '../src/day.js';
import { INK, at, backOut, clamp, lerp, text, wave } from '../src/draw.js';
import { cardRects, drawNext, drawResult, drawUpgrades, nextRect } from '../src/panels.js';
import { UPGRADES } from '../src/rules.js';
import { buy, session, settle, takeFeedCoins } from '../src/session.js';
import { createShop, inside } from '../src/shop.js';
import { buzz, play } from '../src/sound.js';

const OPENING = 1.5;
const RESULT_LOCK = 1.9;

export function createScene(app) {
  const shop = createShop('detail');
  const flash = {};
  let phase = 'play';
  let age = 0;
  let t = 0;
  let stars = 0;
  let pressed = 0;
  let stamped = 0;
  let loads = 0;

  function newDay() {
    const { save } = session;
    const day = createDay({ n: save.day, up: { ...save.up }, emit });
    session.detailDay = day;
    phase = 'play';
    age = 0;
    loads = session.loads;
    shop.open(day, save.day === 1);
  }

  function emit(type, data) {
    shop.emit(type, data);
    if (type !== 'over') return;
    stars = settle(session.detailDay);
    app.writeSave();
    phase = 'result';
    age = 0;
    shop.fx.clear();
    stamped = 0;
  }

  function drawOpening(ctx) {
    const k = age / OPENING;
    const s = backOut(clamp(k * 4)) * (1 - clamp((k - 0.82) * 6));
    if (s <= 0) return;
    const { day, layout: g } = shop;
    // 小车开过去，尾巴在后面追
    const x = lerp(g.right + 200, g.left - 420, clamp(k * 1.1));
    sprite(ctx, 'truck', x, 800 - Math.abs(wave(t, 24)) * 6, 210);
    sprite(ctx, 'walk', x + 290, 800 - Math.abs(wave(t, 16)) * 18, 170, { rot: wave(t, 16) * 0.08 });
    at(ctx, 0, 480, s, s, -0.04, () => {
      text(ctx, `第 ${day.n} 天`, 0, -48, 92, '#ffe37a', { outline: INK, width: 18 });
      text(ctx, day.plan.news, 0, 40, 48, '#fffdf6', { outline: '#c9301f', width: 14, max: 500 });
    });
  }

  return {
    shop,
    get phase() { return phase; },
    mount() {
      takeFeedCoins();
      if (!session.detailDay) newDay();
    },
    unmount() {},
    tick(dt) {
      t += dt;
      age += dt;
      pressed = Math.max(0, pressed - dt * 6);
      for (const key of Object.keys(flash)) flash[key] = Math.max(0, flash[key] - dt * 4);
      // 云档晚到、这一天还没动手，就按存档里的那天重新开。
      if (phase === 'play' && loads !== session.loads && shop.day.taps === 0) newDay();
      if (phase === 'result' && stamped < stars && age > 0.85 + stamped * 0.35) {
        stamped += 1;
        play('star');
        buzz();
        if (stamped === 3) shop.fx.confetti(shop.layout);
      }
      shop.tick(dt);
    },
    draw(ctx) {
      const g = shop.layout;
      shop.draw(ctx);
      if (phase === 'play') drawOpening(ctx);
      if (phase === 'result') {
        drawResult(ctx, g, shop.day, stars, age, t);
        if (age > RESULT_LOCK) drawNext(ctx, '去买设备', t, pressed);
      }
      if (phase === 'upgrade') {
        drawUpgrades(ctx, g, t, flash);
        drawNext(ctx, `开第 ${session.save.day} 天！`, t, pressed);
      }
      shop.drawFx(ctx);
    },
    pointer(type, p, event) {
      if (type !== 'pointerdown' || !app.canTap(event)) return;
      if (phase === 'play') { shop.tap(p); return; }
      if (inside(p, nextRect)) {
        if (phase === 'result' && age < RESULT_LOCK) return;
        play('tap');
        pressed = 1;
        if (phase === 'upgrade') { newDay(); return; }
        phase = 'upgrade';
        age = 0;
        shop.fx.clear();
        return;
      }
      if (phase !== 'upgrade') return;
      const card = cardRects().find((r) => inside(p, r));
      if (!card) return;
      const locked = (UPGRADES[card.key].from || 1) > session.save.day;
      if (locked || !buy(card.key)) { play('wrong'); return; }
      play('buy');
      buzz();
      flash[card.key] = 1;
      shop.fx.sparks(card.x + card.w / 2, card.y + card.h / 2, '#ffe37a', 14);
      app.writeSave();
    },
  };
}
