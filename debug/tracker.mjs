import { readFile, writeFile, mkdir, rename, appendFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
export const root = fileURLToPath(new URL('../', import.meta.url));
export const labels = {
  red: '🔴 未修正／驗證失敗',
  yellow: '🟡 待處理／待驗證',
  green: '🟢 已修正且驗證通過',
};
export const testFiles = {
  'city-visitors': 'debug/verify-city-visitors.mjs',
  'creature-sound': 'debug/verify-creature-sound.mjs',
  encounter: 'debug/verify-encounter.mjs',
  'rotation-cohort': 'debug/verify-rotation-cohort.mjs',
  orientation: 'debug/verify-orientation.mjs',
  'render-detail': 'debug/verify-render-detail.mjs',
  'frame-pacing': 'debug/verify-frame-pacing.mjs',
  'altitude-start': 'debug/verify-altitude-start.mjs',
  'habitat-moods': 'debug/verify-habitat-moods.mjs',
  'emotion-showcase': 'debug/verify-emotion-showcase.mjs',
  passages: 'debug/probe-passages.mjs',
  routing: 'debug/verify-routing.mjs',
  'flight-safety': 'debug/verify-flight-safety.mjs',
  development: 'debug/verify-development.mjs',
  steering: 'debug/verify-steering.mjs',
  'emotion-render': 'debug/verify-emotion-render.mjs',
  continuity: 'debug/probe-continuity.mjs',
  presentation: 'debug/verify-presentation.mjs',
  juveniles: 'debug/verify-juveniles.mjs',
  motion: 'debug/probe-motion.mjs',
  'motion-view': 'debug/verify-motion-view.mjs',
  client: 'debug/verify-client.mjs',
  core: 'verify-rust-core.mjs',
  social: 'verify-rust-social.mjs',
  space: 'verify-rust-space.mjs',
  water: 'verify-rust-water.mjs',
  symbols: 'debug/verify-symbols.mjs',
  stepping: 'debug/verify-stepping.mjs',
  browser: 'debug/verify-browser.mjs',
  tracker: 'debug/verify-tracker.mjs',
};
export async function loadIssues() {
  return JSON.parse(await readFile(path.join(root, 'debug/issues.json'), 'utf8'));
}
export async function atomic(relative, value) {
  const file = path.join(root, relative);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file + '.tmp', value);
  await rename(file + '.tmp', file);
}
export async function fingerprint(issue) {
  const files = new Set([
    ...issue.files,
    ...issue.tests.map((id) => testFiles[id]),
    'package-lock.json',
  ]);
  // Include local static imports recursively, so changing a helper invalidates verification too.
  const queue = [...files];
  for (let i = 0; i < queue.length; i++) {
    const file = queue[i];
    if (!/\.[cm]?js$/.test(file)) continue;
    const source = await readFile(path.join(root, file), 'utf8');
    for (const m of source.matchAll(/(?:from\s*|import\s*)['"]([^'"]+)['"]/g)) {
      if (!m[1].startsWith('.')) continue;
      const imported = path.posix.normalize(path.posix.join(path.posix.dirname(file), m[1]));
      if (!files.has(imported)) {
        files.add(imported);
        queue.push(imported);
      }
    }
  }
  const hashes = {};
  for (const file of [...files].sort()) {
    try {
      hashes[file] = createHash('sha256')
        .update(await readFile(path.join(root, file)))
        .digest('hex');
    } catch (e) {
      if (e.code === 'ENOENT') hashes[file] = 'MISSING';
      else throw e;
    }
  }
  return hashes;
}
export function statusFor(issue, hashes, results, baseline) {
  if (results) {
    const required = issue.tests.map((id) => results[id]);
    if (required.some((r) => r?.status === 'failed')) return 'red';
    if (required.length && required.every((r) => r?.status === 'passed') && issue.resolution)
      return baseline && JSON.stringify(baseline) !== JSON.stringify(hashes) ? 'yellow' : 'green';
    return issue.tests.length ? 'yellow' : issue.status;
  }
  if (
    issue.status === 'green' &&
    (!issue.evidence || JSON.stringify(issue.evidence.hashes) !== JSON.stringify(hashes))
  )
    return 'yellow';
  return issue.status;
}
export async function updateReport({ results, runId, baseline } = {}) {
  const ledger = await loadIssues();
  const cards = [];
  for (const issue of ledger.issues) {
    const hashes = await fingerprint(issue),
      previous = issue.status;
    issue.status = statusFor(issue, hashes, results, baseline?.[issue.id]);
    if (issue.status === 'green' && results)
      issue.evidence = {
        runId,
        verifiedAt: new Date().toISOString(),
        tests: issue.tests.map((id) => ({ id, ...results[id] })),
        hashes,
      };
    if (previous !== issue.status || results) {
      await appendFile(
        path.join(root, 'debug/history.jsonl'),
        JSON.stringify({
          at: new Date().toISOString(),
          id: issue.id,
          from: previous,
          to: issue.status,
          runId: runId ?? null,
        }) + '\n',
      );
    }
    const locations = [];
    for (const l of issue.locations) {
      const lines = (await readFile(path.join(root, l.file), 'utf8')).split(/\r?\n/);
      const index = lines.findIndex((line) => line.includes(l.anchor));
      locations.push({ ...l, line: index < 0 ? null : index + 1 });
    }
    cards.push({
      ...issue,
      locations,
      stale: previous === 'green' && issue.status === 'yellow',
      statusLabel: labels[issue.status],
    });
  }
  await atomic('debug/issues.json', JSON.stringify(ledger, null, 2) + '\n');
  const report = {
    generatedAt: new Date().toISOString(),
    runId: runId ?? null,
    legend: labels,
    issues: cards,
  };
  await atomic('debug/report.json', JSON.stringify(report, null, 2) + '\n');
  const md = [
    '# 生態圈除錯清單',
    '',
    '自動產生；原始紀錄為 issues.json。每次開始／結束修正執行 npm run debug:status。',
    '',
    '🔴 BUG＝未修正或驗證失敗；🟡 REVIEW＝待處理或待驗證；🟢 FIXED＝目前檔案版本已驗證。',
    '',
  ];
  for (const i of cards) {
    const tag = { red: 'BUG', yellow: 'REVIEW', green: 'FIXED' }[i.status];
    md.push(
      `## ${tag}: ${i.id} ${i.title}`,
      '',
      `- 狀態：${i.statusLabel}`,
      `- 重現：${i.reproduce}`,
      `- 修正：${i.resolution || '尚未完成'}`,
      `- 後續：${i.status === 'green' ? '保留回歸測試；相關程式變動後重新驗證。' : i.next}`,
      `- 位置：${i.locations.map((l) => `${l.file}:${l.line ?? '找不到錨點'}`).join('、')}`,
      `- 驗證：${i.evidence ? `${i.evidence.verifiedAt}；${i.evidence.runId}` : '尚無通過紀錄'}`,
      '',
    );
  }
  await atomic('debug/STATUS.md', md.join('\n'));
  return report;
}
