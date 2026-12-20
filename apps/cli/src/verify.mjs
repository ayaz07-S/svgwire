import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

export const digest = (data) => createHash('sha256').update(data).digest('hex');
export const fixture = fileURLToPath(new URL('../../../fixtures/exampledb.mjs', import.meta.url));

// Compare commands only. Never interpolate user-authored text into a process.
const allowed = new Map([
  ['exampledb init --sample', ['init', '--sample']],
  ['exampledb get sample-001', ['get', 'sample-001']],
]);

export function verify(journey, approval, release = 'baseline') {
  if (approval !== 'exampledb' || journey.environment !== 'exampledb')
    throw Error(
      'Verification requires --approve exampledb and the exampledb environment. Use --profile for a project check.',
    );
  if (!['baseline', 'changed', 'removed'].includes(release))
    throw Error('Use baseline, changed or removed for the fixture release.');
  for (const s of journey.steps) {
    if (!allowed.has(s.command) || s.expect.exit_code !== 0)
      throw Error('Step ' + s.id + ' is outside the approved ExampleDB profile. No commands ran.');
  }
  const runner = digest(readFileSync(fixture));
  const results = [];
  let failed = false;
  for (const s of journey.steps) {
    if (failed) {
      results.push({ id: s.id, status: 'skipped' });
      continue;
    }
    const run = spawnSync(process.execPath, [fixture, ...allowed.get(s.command)], {
      env: { EXAMPLE_RELEASE: release },
      timeout: 5000,
      maxBuffer: 32768,
      encoding: 'utf8',
      windowsHide: true,
      shell: false,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const output = run.stdout?.trim() ?? '';
    const status =
      run.error || run.status === null
        ? 'blocked'
        : run.status !== s.expect.exit_code || !output.includes(s.expect.output_contains)
          ? 'failed'
          : output === s.output
            ? 'passed'
            : 'changed';
    failed = status === 'failed' || status === 'blocked';
    results.push({ id: s.id, status, exit: run.status, ...(!failed ? { output } : {}) });
  }
  const status = results.some((r) => r.status === 'blocked')
    ? 'blocked'
    : failed
      ? 'failed'
      : results.some((r) => r.status === 'changed')
        ? 'changed'
        : 'passed';
  return { release, runner, status, results };
}
