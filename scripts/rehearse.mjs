import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { propose, rehearse } from '../apps/web/src/lib/journey/verify.ts';
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const file = fileURLToPath(new URL('../fixtures/exampledb.mjs', import.meta.url));
const scenarios = { baseline: 'unchanged', changed: 'changed', removed: 'failed' };
const reports = {};
const approvedReadme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
const demo = new URL('../fixtures/demo.svg', import.meta.url);
for (const [release, expected] of Object.entries(scenarios)) {
  const result = rehearse((command) => {
    const args = command.split(' ').slice(1);
    const { status, stdout, stderr } = spawnSync(process.execPath, [file, ...args], {
      encoding: 'utf8',
      timeout: 5000,
      maxBuffer: 32768,
      env: { EXAMPLE_RELEASE: release },
    });
    return { status, output: stdout?.trim() ?? '', error: stderr?.trim() ?? 'Check blocked' };
  });
  assert.equal(result.status, expected);
  if (expected === 'failed') assert.ok(!('svg' in result));
  if (release === 'baseline' && process.argv.includes('--refresh')) writeFileSync(demo, result.svg);
  const original = readFileSync(demo, 'utf8');
  const candidate = propose(approvedReadme, original, result);
  assert.equal(Boolean(candidate), release === 'changed');
  if (candidate) assert.equal(propose(candidate.readme, candidate.svg, result), null);
  reports[release] = { status: result.status, steps: result.steps };
  console.log(release, result.status);
}
if (process.argv.includes('--refresh'))
  writeFileSync(
    new URL('../apps/web/src/lib/journey/replays.json', import.meta.url),
    JSON.stringify(reports, null, 2) + '\n',
  );
else
  assert.deepEqual(
    reports,
    (await import('../apps/web/src/lib/journey/replays.json', { with: { type: 'json' } })).default,
  );
