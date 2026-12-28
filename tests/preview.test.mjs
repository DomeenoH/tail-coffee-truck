import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { verifyPreview } from '../tools/verify_preview.mjs';

const { steps } = JSON.parse(readFileSync(new URL('../tools/selftest-actions.json', import.meta.url), 'utf8'));
const tracks = ['coffee', 'coffee', 'coffee', 'unit', 'milk', 'milk', 'unit', 'pour', 'serve', 'coin', 'engine', 'coffee'];
const time = (seconds) => new Date(seconds * 1000).toISOString();

function report(cold = false) {
  const stages = cold ? ['detail'] : ['feed-init', 'detail', 'feed-return', 'reenter-detail'];
  return {
    ok: true,
    report: { screen_painted: true, errors: [], scene_7001_count: 1, first_playable_frame_ms: 170, build: { source_hash: 'same' } },
    selftest: {
      dpr_visual_checks: stages.map((stage) => ({ stage, dpr_layout_mismatch: false })),
      pixel_ratio_runs: [1, 2].map((dpr) => ({
        device_pixel_ratio: dpr, finished_at: time(20 * dpr), startup: 'passed', stability: 'passed',
        actions: cold ? 'not_covered' : 'passed', round_trip: cold ? 'not_covered' : 'passed',
        steps: cold ? [] : steps.map(({ id, scene }) => ({ id, scene, status: 'passed' })),
      })),
    },
  };
}

function log(first = tracks, second = tracks) {
  return [first, second].flatMap((list, i) => [
    JSON.stringify({ text: `getSystemInfoSync → 读取尺寸 {"pixelRatio":${i + 1}}` }),
    ...list.map((key, j) => JSON.stringify({
      at: time(20 * i + j + 1), text: `audio.play → HTMLAudioElement.play {"src":"assets/sfx/${key}.mp3"}`,
    })),
  ]).join('\n');
}

test('双 DPR 完成一单并开张，同包详情冷启动不要求重复点按', () => {
  verifyPreview(report(), log(), report(true));
});

test('待机画面变化、少一次收款、将一档的萃取计入另一档均不算通过', () => {
  assert.throws(() => verifyPreview(report(), log([], [])), /DPR 1/);
  assert.throws(() => verifyPreview(report(), log(tracks, tracks.filter((s) => s !== 'coin'))), /DPR 2/);
  assert.throws(() => verifyPreview(report(), log(tracks.slice(0, -1), ['coffee', ...tracks])), /DPR 1/);
});

test('拒绝混用其他批次的播放日志或不同包的详情报告', () => {
  const feed = report();
  feed.selftest.pixel_ratio_runs[0].finished_at = time(60);
  feed.selftest.pixel_ratio_runs[1].finished_at = time(80);
  assert.throws(() => verifyPreview(feed, log()), /时间不符/);
  const detail = report(true);
  detail.report.build.source_hash = 'other';
  assert.throws(() => verifyPreview(report(), log(), detail), /构建来源/);
});

test('缺少首屏时间、画面对比、动作失败和详情布局错位均须报错', () => {
  const feed = report();
  feed.report.first_playable_frame_ms = null;
  assert.throws(() => verifyPreview(feed, log()), /首屏/);
  feed.report.first_playable_frame_ms = 500;
  assert.throws(() => verifyPreview(feed, log()), /首屏/);
  const partial = report();
  partial.selftest.dpr_visual_checks = [];
  assert.throws(() => verifyPreview(partial, log()), /画面对比/);
  const missed = report();
  missed.selftest.pixel_ratio_runs[1].steps[6].status = 'failed';
  assert.throws(() => verifyPreview(missed, log()), /步骤/);
  const detail = report(true);
  detail.selftest.dpr_visual_checks[0].dpr_layout_mismatch = true;
  assert.throws(() => verifyPreview(report(), log(), detail), /布局/);
});
