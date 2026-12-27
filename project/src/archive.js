// 最好成绩存抖音云档。读档成功之后才写，失败时本局照常玩，回到前台再试。
import { session } from './session.js';

const GAP = 3000;
let loaded = false;
let loading = false;
let timer = null;
let saved = 0;

export async function loadBest() {
  if (loaded || loading) return;
  loading = true;
  const result = await dy.loadArchive();
  loading = false;
  if (!result.ok) {
    console.warn('云档暂时读不到', result.code, result.logid);
    return;
  }
  if (result.exist) {
    let best;
    try {
      ({ best } = JSON.parse(result.archive));
    } catch (error) {
      console.warn('云档内容损坏，不覆盖', error);
      return;
    }
    if (!Number.isSafeInteger(best) || best < 0) return;
    saved = best;
    session.best = Math.max(session.best, best);
  }
  loaded = true;
  saveBest();
}

export function saveBest() {
  if (!loaded || timer !== null || session.best <= saved) return;
  timer = setTimeout(async () => {
    const { best } = session;
    const result = await dy.saveArchive(JSON.stringify({ best }));
    timer = null;
    if (result.ok) saved = best;
    else console.warn('云档没存上，下次收摊再试', result.code, result.logid);
    if (result.ok) saveBest();
  }, GAP);
}
