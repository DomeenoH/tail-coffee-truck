// CLI 1.3.1 的 region_change 可能只看到了待机动画。用同次模拟器的播放请求交叉检查动作。
// 这里只检查游戏触发音效的顺序，真机是否出声仍需试听。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (file) => JSON.parse(readFileSync(file, 'utf8'));
const actions = read(new URL('./selftest-actions.json', import.meta.url)).steps;
const order = ['coffee', 'coffee', 'coffee', 'unit', 'milk', 'milk', 'unit', 'pour', 'serve', 'coin', 'engine', 'coffee'];

function checkReport({ ok, report, selftest }, stages) {
  assert(ok && report.screen_painted && report.errors.length === 0, '官方预览未通过');
  const ms = report.first_playable_frame_ms;
  assert(report.scene_7001_count === 1 && Number.isFinite(ms) && ms >= 0 && ms < 500, '首屏上报或可玩时间异常');
  assert.deepEqual(selftest.dpr_visual_checks.map((v) => v.stage), stages, '缺少双 DPR 画面对比');
  assert(selftest.dpr_visual_checks.every((v) => v.dpr_layout_mismatch === false), '两档布局不一致');
  const runs = selftest.pixel_ratio_runs;
  assert.deepEqual(runs.map((r) => r.device_pixel_ratio), [1, 2], '需要双 DPR 自检');
  for (const r of runs) {
    assert.equal(r.startup, 'passed', '启动失败');
    assert.equal(r.stability, 'passed', '稳定性检查失败');
  }
  return runs;
}

// report.calls 会合并重复调用。按实际像素比分开查日志，防止一档漏点、另一档多点后总数恰好相同。
function playback(log) {
  const events = [];
  let dpr;
  for (const line of log.split('\n')) {
    if (!line.trim()) continue;
    const { text, at } = JSON.parse(line);
    if (text.includes('getSystemInfoSync →')) {
      dpr = JSON.parse(text.slice(text.indexOf('{'))).pixelRatio;
    } else if (text.includes('audio.play → HTMLAudioElement.play')) {
      const track = text.match(/sfx\/(\w+)\.mp3/)?.[1];
      if (order.includes(track)) events.push({ dpr, track, time: Date.parse(at) });
    }
  }
  return events;
}

export function verifyPreview(feed, log, detail) {
  const runs = checkReport(feed, ['feed-init', 'detail', 'feed-return', 'reenter-detail']);
  const events = playback(log);
  let previous = -Infinity;
  for (const run of runs) {
    const dpr = run.device_pixel_ratio;
    assert.equal(run.actions, 'passed', '点按自检失败');
    assert.equal(run.round_trip, 'passed', '详情往返失败');
    assert.deepEqual(run.steps.map(({ id, scene, status }) => [id, scene, status]),
      actions.map(({ id, scene }) => [id, scene, 'passed']), '自检步骤不符');
    const played = events.filter((event) => event.dpr === dpr);
    assert.deepEqual(played.map((event) => event.track), order, `DPR ${dpr} 需依次完成萃取、打奶、做杯、递杯、收款和开张后萃取`);
    // finished_at 只精确到秒。两档之间的分界能排除拿另一次自检日志来配对的情况。
    const end = Date.parse(run.finished_at);
    assert(played.every(({ time }) => time >= previous && time < end + 1000), '模拟器日志与报告时间不符');
    previous = end;
  }
  if (detail) {
    checkReport(detail, ['detail']);
    const hash = feed.report.build.source_hash;
    assert(hash && hash === detail.report.build.source_hash, 'Feed 和详情的构建来源不一致');
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [result, log, cold] = process.argv.slice(2);
  assert(result && log, '用法：node tools/verify_preview.mjs <feed.json> <feed.log> [detail.json]');
  const feed = read(result);
  const detail = cold && read(cold);
  verifyPreview(feed, readFileSync(log, 'utf8'), detail);
  console.log(`Feed 首屏 ${feed.report.first_playable_frame_ms}ms，两档各 ${actions.length} 步，均已触发收款和详情萃取`);
  if (detail) console.log(`同版详情冷启动 ${detail.report.first_playable_frame_ms}ms，两档均通过`);
}
