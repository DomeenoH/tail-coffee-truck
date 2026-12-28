// 进度存平台云档。读档成功之后才写，失败时照常玩，回到前台再试。
import { NPCS } from './npcs.js';
import { platform } from './platform.js';
import { CARDS, EVENTS, HARD, UPGRADES } from './rogue.js';
import { ROUNDS } from './rules.js';
import { freshRun, session } from './session.js';

const GAP = 3000;
let loaded = false;
let loading = false;
let timer = null;

const whole = (v) => Number.isSafeInteger(v) && v >= 0;
const isCards = (list) => Array.isArray(list) && list.every((key) => Object.hasOwn(CARDS, key));
const pack = () => JSON.stringify({ v: 3, ...session.save });

export function parseSave(raw) {
  const data = JSON.parse(raw);
  // 旧版是设备商店的进度，和现在的一轮六局对不上，不继承。
  if (data.v !== 3) return null;
  // 后来加的字段，早先的存档没有就从零算；打到一半的那一轮接着打。
  const { best, met = {}, bones = 0, up = {}, hard = 0, seen = [] } = data;
  const run = { ...freshRun(), on: data.run.round > 1 || data.run.offer !== null, ...data.run };
  const ok = whole(run.round) && run.round >= 1 && run.round <= ROUNDS && isCards(run.cards) && whole(run.score)
    && whole(run.stock.coffee) && whole(run.stock.milk) && (run.offer === null || isCards(run.offer))
    && whole(best.round) && whole(best.score) && whole(best.wins)
    && Object.entries(met).every(([id, times]) => Object.hasOwn(NPCS, id) && whole(times))
    && (run.event === null || Object.hasOwn(EVENTS, run.event)) && whole(run.hard) && run.hard <= HARD.max && whole(run.rolls) && typeof run.on === 'boolean'
    && whole(bones) && whole(hard) && hard <= HARD.max && isCards(seen)
    && Object.entries(up).every(([key, level]) => Object.hasOwn(UPGRADES, key) && whole(level) && level <= UPGRADES[key].max);
  if (!ok) throw new Error('云档字段不对');
  return { run, best, met, bones, up, hard, seen };
}

export async function loadSave() {
  if (loaded || loading) return;
  loading = true;
  const result = await platform.loadArchive();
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
    if (cloud) {
      const { save } = session;
      const { best, met } = save;
      // 读档晚到时，这边已经打过一局就留着这边的这一轮，只合并纪录。
      if (cloud.run.on && save.run.score === 0 && best.score === 0) { save.run = cloud.run; session.loads += 1; }
      for (const key of Object.keys(best)) best[key] = Math.max(best[key], cloud.best[key]);
      for (const id of Object.keys(cloud.met)) met[id] = Math.max(met[id] || 0, cloud.met[id]);
      for (const key of Object.keys(cloud.up)) save.up[key] = Math.max(save.up[key] || 0, cloud.up[key]);
      save.bones += cloud.bones;
      save.hard = Math.max(save.hard, cloud.hard);
      save.seen = [...new Set([...cloud.seen, ...save.seen])];
    }
  }
  loaded = true;
}

export function writeSave() {
  if (!loaded || timer !== null) return;
  timer = setTimeout(async () => {
    const raw = pack();
    const result = await platform.saveArchive(raw);
    timer = null;
    if (!result.ok) {
      console.warn('云档没存上，下一局再试', result.code, result.logid);
      return;
    }
    if (pack() !== raw) writeSave();
  }, GAP);
}
