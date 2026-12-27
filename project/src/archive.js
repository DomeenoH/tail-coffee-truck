// 进度存抖音云档。读档成功之后才写，失败时照常玩，回到前台再试。
import { UPGRADES } from './rules.js';
import { session } from './session.js';

const GAP = 3000;
let loaded = false;
let loading = false;
let timer = null;
let saved = '';

const whole = (v) => Number.isSafeInteger(v) && v >= 0;

export function parseSave(raw) {
  const data = JSON.parse(raw);
  // 旧版只存过最好成绩，没有进度可以继承。
  if (data.v !== 2) return null;
  const { day, coins, up, stars } = data;
  const ok = whole(day) && day > 0 && whole(coins) && Array.isArray(stars) && stars.every((s) => whole(s) && s <= 3)
    && Object.entries(up).every(([key, lv]) => UPGRADES[key] && whole(lv) && lv <= UPGRADES[key].costs.length);
  if (!ok) throw new Error('云档字段不对');
  return { day, coins, up, stars };
}

export async function loadSave() {
  if (loaded || loading) return;
  loading = true;
  const result = await dy.loadArchive();
  loading = false;
  if (!result.ok) {
    console.warn('云档暂时读不到', result.code, result.logid);
    return;
  }
  if (result.exist) {
    let cloud;
    try {
      cloud = parseSave(result.archive);
    } catch (error) {
      console.warn('云档内容损坏，不覆盖', error);
      return;
    }
    // 读档晚到时，以走得更远的那份为准。
    if (cloud && cloud.day >= session.save.day) {
      const early = session.save.day === 1 && !Object.keys(session.save.up).length ? session.save.coins : 0;
      Object.assign(session.save, cloud, { coins: cloud.coins + early });
      session.loads += 1;
    }
  }
  loaded = true;
}

export function writeSave() {
  if (!loaded || timer !== null) return;
  timer = setTimeout(async () => {
    const raw = JSON.stringify({ v: 2, ...session.save });
    const result = await dy.saveArchive(raw);
    timer = null;
    if (!result.ok) {
      console.warn('云档没存上，下次收摊再试', result.code, result.logid);
      return;
    }
    saved = raw;
    if (JSON.stringify({ v: 2, ...session.save }) !== saved) writeSave();
  }, GAP);
}
