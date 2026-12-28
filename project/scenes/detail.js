// 详情：一局三段，备料 → 出餐 → 结算选卡，连打六局。
import { hasArt, loadNpc, sprite } from '../src/art.js';
import { createDay } from '../src/day.js';
import { INK, at, backOut, clamp, lerp, text, wave } from '../src/draw.js';
import { rollNpc } from '../src/npcs.js';
import { cardRects, drawEnd, drawPick, nextRect } from '../src/panels.js';
import { meet, pickCard, session, settle, takeFeedGift } from '../src/session.js';
import { createShop, inside } from '../src/shop.js';
import { buzz, play } from '../src/sound.js';

const OPENING = 1.5;
// 结算刚弹出时手还在狂点，先锁一会儿，免得误选。
const LOCK = 1.2;
const PICK = 0.35;
// 来回搓：手指每划过这么远算一下，且有最快频率，不比连点占便宜。
const RUB = { far: 55, gap: 0.11 };

export function createScene(app) {
  const shop = createShop('detail');
  const rubs = new Map();
  let phase = 'play';
  let report = null;
  let picked = null;
  let age = 0;
  let t = 0;
  let pressed = 0;
  let loads = 0;

  function newDay() {
    const { run, met } = session.save;
    const npc = rollNpc(Math.random, met);
    if (npc) loadNpc(npc.id);
    const day = createDay({ n: run.round, cards: run.cards, stock: run.stock, npc, npcReady: (id) => hasArt(`npc-${id}`), emit });
    session.detailDay = day;
    loads = session.loads;
    phase = run.offer ? 'pick' : 'play';
    picked = null;
    age = 0;
    rubs.clear();
    shop.open(day);
  }

  function emit(type, data) {
    shop.emit(type, data);
    if (type === 'arrive' && data.npc) { meet(data.npc.id); app.writeSave(); }
    if (type !== 'over') return;
    report = settle(session.detailDay);
    app.writeSave();
    phase = report.kind === 'next' ? 'pick' : 'end';
    age = 0;
    rubs.clear();
    shop.fx.clear();
    play(report.kind === 'lose' ? 'sad' : 'done');
    if (report.kind === 'win') shop.fx.confetti(shop.layout);
  }

  function drawOpening(ctx) {
    const { day, layout: g } = shop;
    const k = day.started ? 1 : age / OPENING;
    const s = backOut(clamp(k * 4)) * (1 - clamp((k - 0.82) * 6));
    if (s <= 0) return;
    // 小车开过去，尾巴在后面追
    const x = lerp(g.right + 200, g.left - 420, clamp(k * 1.1));
    sprite(ctx, 'van', x, g.front - 6 - Math.abs(wave(t, 24)) * 6, 170);
    sprite(ctx, 'walk', x + 240, g.front - 6 - Math.abs(wave(t, 16)) * 18, 140, { rot: wave(t, 16) * 0.08 });
    at(ctx, 0, 500, s, s, -0.04, () => {
      text(ctx, `第 ${day.n} 局`, 0, -48, 92, '#ffe37a', { outline: INK, width: 18 });
      text(ctx, day.plan.news, 0, 40, 48, '#fffdf6', { outline: '#c9301f', width: 14, max: 500 });
    });
  }

  function choose(p) {
    if (picked || age < LOCK) return;
    const card = cardRects(session.save.run.offer).find((r) => inside(p, r));
    if (!card) return;
    picked = card.key;
    age = LOCK;
    play('buy');
    buzz();
    shop.fx.sparks(0, card.y + card.h / 2, '#ffe37a', 14);
  }

  return {
    shop,
    get phase() { return phase; },
    mount() {
      const day = session.detailDay;
      if (day && day.started) return;
      const gift = takeFeedGift();
      if (!day || gift) newDay();
      if (gift) shop.say('你带来 2 份料！', 3);
    },
    unmount() { rubs.clear(); },
    tick(dt) {
      t += dt;
      age += dt;
      pressed = Math.max(0, pressed - dt * 6);
      // 云档晚到、这一局还没动手，就按存档重新开。
      if (phase === 'play' && loads !== session.loads && !shop.day.started) newDay();
      if (picked && age > LOCK + PICK) {
        pickCard(picked);
        app.writeSave();
        newDay();
      }
      shop.tick(dt);
    },
    draw(ctx) {
      const { layout: g, day } = shop;
      const { run, best } = session.save;
      shop.draw(ctx);
      if (phase === 'play') drawOpening(ctx);
      if (phase === 'pick') drawPick(ctx, g, { day, run, age, t, picked });
      if (phase === 'end') drawEnd(ctx, g, { day, report, best, age, t, pressed, ready: age > LOCK });
      shop.drawFx(ctx);
    },
    pointer(type, p, event) {
      const id = event.pointerId;
      if (type === 'pointermove') {
        const rub = rubs.get(id);
        if (!rub) return;
        rub.far += Math.hypot(p.x - rub.x, p.y - rub.y);
        rub.x = p.x;
        rub.y = p.y;
        if (rub.far < RUB.far || t - rub.at < RUB.gap) return;
        rub.far = 0;
        rub.at = t;
        shop.rub(p);
        return;
      }
      if (type !== 'pointerdown') { rubs.delete(id); return; }
      if (!app.canTap(event)) return;
      if (phase === 'play') {
        if (shop.onMachine(p)) rubs.set(id, { x: p.x, y: p.y, far: 0, at: t });
        shop.tap(p);
      } else if (phase === 'pick') choose(p);
      else if (age > LOCK && inside(p, nextRect)) {
        play('tap');
        pressed = 1;
        newDay();
      }
    },
  };
}
