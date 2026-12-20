import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, rmSync, existsSync, statSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { tmpdir } from 'node:os';
import { parseProject } from '@svgwire/core/authoring';
import { markdown, compareBlock } from '@svgwire/core/blocks';
import { render, sample } from '@svgwire/renderer/scene';
import { verify } from '../apps/cli/src/verify.mjs';
const cli = resolve('apps/cli/src/main.mjs');
const source = readFileSync('apps/cli/src/example.yaml', 'utf8');
const project = parseProject(source);
function sandbox(t) {
  const root = mkdtempSync(join(tmpdir(), 'svgwire-test-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  function run(status, ...args) {
    const proc = spawnSync(process.execPath, ['--experimental-strip-types', cli, ...args, '--json'], {
      cwd: root,
      encoding: 'utf8',
      timeout: 20000,
    });
    assert.equal(proc.status, status, proc.stdout + proc.stderr);
    return JSON.parse(proc.stdout);
  }
  return { root, run };
}

test('Studio JSON and YAML compile to the same linear scene, preserving pauses and emphasis', () => {
  assert.deepEqual(project.scene, sample);
  const text =
    'version: 2\ntitle: Demo\nsteps:\n  - type: hello\n    emphasis: true\n  - pause: 350\n  - progress: 42\n  - output: welcome\n  - success: Done';
  const { scene } = parseProject(text);
  assert.equal(scene.lines[0].emphasis, true);
  assert.deepEqual(
    scene.lines.map((l) => l.text),
    ['hello', '350', '42', 'welcome', 'Done'],
  );
  assert.equal(render(scene), render(parseProject(JSON.stringify(scene)).scene));
  assert.equal(parseProject(JSON.stringify({ ...sample, version: 1 })).scene.version, 2);
  assert.throws(() => parseProject(text.replace('success:', 'invalid:')), /line 9/);
  assert.throws(() => parseProject(text.replace('350', '10001')), /pause/);
});

test('Invalid Journeys and unsafe authoring fail before any run', () => {
  for (const bad of [
    source.replace('id: read', 'id: init'),
    source.replace('success_step: read', 'success_step: init'),
    source.replace('output_contains: sample-001', 'output_contains: ""'),
    source.replace('environment:', 'run:'),
    source.replace('svg, static', '../../a, static'),
    source + '\nversion: 2',
    source.replace('version: 1', 'version: 10'),
    source
      .replace('id: first-record', 'id: &ref first-record')
      .replace('owner: developer-experience', 'owner: *ref'),
  ])
    assert.throws(() => parseProject(bad));
  assert.throws(() => verify(project.journey, undefined), /approve/);
  assert.throws(
    () => verify(parseProject(source.replace('exampledb get', 'something else')).journey, 'exampledb'),
    /outside/,
  );
});

test('README comparison preserves surrounding CRLF prose and rejects ambiguous ranges', () => {
  const begin = '<!-- svgwire:quickstart id="first-record" -->',
    end = '<!-- /svgwire:quickstart -->';
  const old = ['My text', begin, 'old', end, 'Still here'].join('\r\n');
  const cmd = markdown(project.scene);
  const compare = (s) => compareBlock(s, 'first-record', cmd);
  const result = compare(old);
  assert.equal(result.line, 3);
  assert.equal(result.candidate, old.replace('old', cmd.replaceAll('\n', '\r\n')));
  assert.equal(compare(result.candidate).matches, true);
  for (const s of [
    old + '\n' + old,
    old.replace('old', begin),
    old.replace(end, ''),
    old.replace(begin, ''),
    '',
  ])
    assert.throws(() => compare(s));
});

test('CLI init, deterministic exports, offline preview, immutable bundles and stale references', (t) => {
  const { root, run } = sandbox(t);
  run(0, 'init');
  run(2, 'init');
  const yaml = join(root, 'svgwire.yaml');
  const preview = run(0, 'preview');
  assert.equal(preview.execution, 'none');
  assert.match(preview.open, /quickstart.html$/);
  const result = run(0, 'export');
  assert.equal(result.files.length, 6);
  const file = (name) => join(result.target, name);
  assert.equal(readFileSync(file('demo.svg'), 'utf8'), render(sample));
  assert.equal(readFileSync(file('still.png')).subarray(1, 4).toString(), 'PNG');
  assert.deepEqual(JSON.parse(readFileSync(file('scene.json'), 'utf8')), sample);
  const time = statSync(file('scene.json')).mtimeMs;
  assert.equal(run(0, 'export').unchanged, true);
  assert.equal(statSync(file('scene.json')).mtimeMs, time);
  writeFileSync(file('demo.svg'), 'user edits');
  run(2, 'export');
  assert.equal(readFileSync(file('demo.svg'), 'utf8'), 'user edits');
  writeFileSync(yaml, source.replace('exampledb get', 'exampledb read'));
  assert.deepEqual(run(1, 'check', '--against', file('manifest.json')).staleSteps, ['read']);
  assert.equal(run(0, 'export', '--formats', 'json').files.length, 1);
  run(2, 'export', '--formats', 'mp4');
});

test('CI distinguishes output changes, command failures, stale README and lack of approval', (t) => {
  const { root, run } = sandbox(t);
  run(0, 'init');
  run(2, 'verify');
  const args = ['verify', '--approve', 'exampledb'];
  assert.equal(run(0, ...args).status, 'passed');
  const path = join(root, 'README.md');
  writeFileSync(
    path,
    readFileSync('README.md', 'utf8').replace('exampledb get sample-001', 'old command'),
  );
  assert.equal(run(2, ...args, '--readme', 'README.md').execution, 'none');
  const failed = run(1, ...args, '--release', 'removed', '--candidate');
  assert.equal(failed.steps.at(-1).status, 'failed');
  assert.equal(existsSync(join(root, 'svgwire-out')), false);
  const result = run(1, ...args, '--release', 'changed', '--candidate', '--formats', 'svg');
  assert.match(readFileSync(join(result.target, 'demo.svg'), 'utf8'), /enabled/);
  assert.equal(result.steps.at(-1).status, 'changed');
  const stopped = verify(
    parseProject(source.replace('output_contains: Sample database ready', 'output_contains: missing'))
      .journey,
    'exampledb',
  );
  assert.deepEqual(
    stopped.results.map((s) => s.status),
    ['failed', 'skipped'],
  );
  assert.equal('output' in stopped.results[0], false);
});
