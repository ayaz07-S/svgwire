import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { plan, execute } from '../apps/cli/src/runner.mjs';
import { parseProject } from '@svgwire/core/authoring';
import { digest } from '../apps/cli/src/verify.mjs';
import { compareBlock, markdown } from '@svgwire/core/blocks';

const src = readFileSync('apps/cli/runtime.yaml', 'utf8');
const { journey, scene } = parseProject(src);
const readme = readFileSync('README.md', 'utf8');
const profile = JSON.parse(readFileSync('apps/cli/runtime.json', 'utf8'));
const image = 'sha256:' + 'a'.repeat(64);
const docker = { ...profile, runner: 'docker', image };
function review(p = docker, j = journey, r = readme) {
  return plan(JSON.stringify(p), j, digest(src), r);
}
const ok = (stdout) => ({ status: 0, stdout });
function fake(calls, output, exit = 0) {
  return (program, args) => {
    assert.equal(program, 'docker');
    calls.push(args);
    switch (args[0]) {
      case 'image':
        return ok('null');
      case 'create':
        return ok('b'.repeat(64));
      case 'start':
        return output;
      case 'inspect':
        return ok(JSON.stringify({ Status: 'exited', ExitCode: exit }));
      case 'rm':
        return ok('');
      default:
        throw Error('Unexpected operation');
    }
  };
}
test('Both README blocks compare independently and fenced marker examples cannot authorize checks', () => {
  assert.equal(compareBlock(readme, journey.id, markdown(scene)).matches, true);
  assert.throws(() => compareBlock('```md\n' + readme + '\n```', journey.id, markdown(scene)));
});
test('Approval binds both source and reviewed environment before execution', () => {
  const orig = review();
  for (const next of [
    review({ ...docker, image: 'sha256:' + '0'.repeat(64) }),
    review(docker, journey, readme + 'changed'),
    plan(JSON.stringify(docker), journey, 'different', readme),
  ]) {
    assert.throws(() => execute(next, orig.approval, () => assert.fail('unexpected run')), /approval/);
  }
  for (const invalid of [
    { ...docker, image: 'node:latest' },
    { ...docker, mount: '/tmp' },
    { ...profile, steps: [] },
    { ...docker, steps: [{ ...docker.steps[0], argv: ['other'] }] },
  ])
    assert.throws(() => review(invalid));
});
test('Real runtime check uses only installed Node, with exact approved public output', () => {
  const p = review(
    { ...profile, steps: [{ ...profile.steps[0], publicOutputs: [process.version] }] },
    {
      ...journey,
      steps: [
        {
          ...journey.steps[0],
          output: process.version,
          expect: { exit_code: 0, output_contains: process.version },
        },
      ],
    },
  );
  assert.equal(execute(p, p.approval).status, 'passed');
});
test('Docker lifecycle is bounded, offline and tied to the approved image', () => {
  const p = review(),
    calls = [];
  const run = execute(p, p.approval, fake(calls, ok('v24.11.0\n')));
  assert.equal(run.status, 'passed');
  assert.deepEqual(
    calls.map((a) => a[0]),
    ['image', 'create', 'start', 'inspect', 'rm'],
  );
  for (const flag of [
    '--read-only',
    '--network=none',
    '--cap-drop=ALL',
    '--pull=never',
    '--memory=256m',
    '--user=65534:65534',
  ])
    assert.ok(calls[1].includes(flag));
  assert.deepEqual(calls[1].slice(-3), ['node', image, '--version']);
  assert.equal(calls.at(-1).at(-1), 'b'.repeat(64));
});
test('Withhold raw output, skip dependent steps and clean up even after timeouts', () => {
  const p = review(
    { ...docker, steps: [...docker.steps, { ...docker.steps[0], id: 'later' }] },
    { ...journey, steps: [...journey.steps, { ...journey.steps[0], id: 'later' }] },
  );
  for (const [response, exit, status] of [
    [ok('v24.secret'), 0, 'blocked'],
    [ok('secret'), 0, 'failed'],
    [ok('secret'), 1, 'failed'],
    [{ error: { code: 'ETIMEDOUT' }, stdout: 'secret' }, 0, 'blocked'],
    [{ error: { code: 'ENOBUFS' } }, 0, 'blocked'],
  ]) {
    const calls = [];
    const result = execute(p, p.approval, fake(calls, response, exit));
    assert.deepEqual(
      result.results.map((s) => s.status),
      [status, 'skipped'],
    );
    assert.ok(!JSON.stringify(result).includes('secret'));
    assert.equal(calls.at(-1)[0], 'rm');
  }
});
test('No host fallback if the Docker engine is unavailable', () => {
  const p = review();
  const result = execute(p, p.approval, (program, args) => {
    assert.equal(program, 'docker');
    assert.equal(args[0], 'image');
    return { status: 1 };
  });
  assert.equal(result.status, 'blocked');
});
test('CLI review and verify reject an outdated approval before starting', () => {
  const invoke = (...args) =>
    spawnSync(
      process.execPath,
      [
        '--experimental-strip-types',
        'apps/cli/src/main.mjs',
        ...args,
        'apps/cli/runtime.yaml',
        '--readme',
        'README.md',
        '--profile',
        'apps/cli/runtime.json',
        '--json',
      ],
      { encoding: 'utf8' },
    );
  const preview = invoke('plan');
  assert.equal(JSON.parse(preview.stdout).execution, 'none');
  const stale = invoke('verify', '--approve', 'stale');
  assert.equal(stale.status, 2);
  assert.match(stale.stdout, /stale approval/);
});
