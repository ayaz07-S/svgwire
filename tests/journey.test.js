import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { analyze, readRepo, checkReferences } from '@svgwire/github/readme';
import { markdown, render, sample, terminal, validate } from '@svgwire/renderer/scene';
import { rehearse, propose, journey } from '../apps/web/src/lib/journey/verify.ts';

test('scene exports are deterministic, valid and portable', () => {
  for (const animate of [true, false]) {
    const svg = render(sample, animate);
    assert.equal(render(JSON.parse(JSON.stringify(sample)), animate), svg);
    const doc = new JSDOM(svg, { contentType: 'image/svg+xml' }).window.document;
    assert.equal(doc.querySelectorAll('animate').length, animate ? 4 : 0);
    assert.equal(doc.querySelectorAll('script, image, foreignObject, [href]').length, 0);
    assert.ok(doc.documentElement.textContent.includes('sample-001'));
  }
});
test('pasted text cannot create markup, attributes or external requests', () => {
  const scene = {
    ...sample,
    title: '<image href="x"/>',
    lines: [{ type: 'out', text: '\x1b[31m健康 & </text><script>oops</script>\u0000' }],
  };
  const svg = render(scene);
  assert.doesNotMatch(svg, /<script|<image|\x1b/);
  assert.match(svg, /健康 &amp;/);
  assert.equal(markdown(sample), '![First record](./demo.svg)');
});
test('scene validation limits payload, steps and playback settings', () => {
  for (const patch of [
    { speed: 0 },
    { theme: 'other' },
    { lines: [] },
    { lines: Array(201).fill(sample.lines[0]) },
    { lines: [{ type: 'cmd', text: 'x'.repeat(32769) }] },
    { lines: [{ type: 'progress', text: '123' }] },
  ])
    assert.throws(() => validate({ ...sample, ...patch }));
  assert.equal(
    (
      render({ ...sample, lines: [{ type: 'out', text: 'x'.repeat(140) }] }, false).match(/<text /g) ||
      []
    ).length,
    4,
  );
});
test('README analysis preserves source locations, language boundaries and incomplete fences', () => {
  const r = analyze('# Setup\n~~~bash\nhello\n~~~\n![demo](./a.svg)\n```js\nalert(1)\n```\n```sh');
  assert.deepEqual(r.examples, [{ name: 'Setup', line: 3, code: 'hello' }]);
  assert.equal(r.links[0].path, './a.svg');
  assert.ok(r.unclosed);
  assert.deepEqual(
    terminal('$ greet\nhello').map((x) => x.type),
    ['cmd', 'out'],
  );
});
test('import refuses unrelated hosts and path traversal before fetching', async () => {
  for (const input of ['https://github.com.example.org/a/b', '../..', 'a/..', 'https://example.com/a/b'])
    await assert.rejects(() => readRepo(input));
});
test('verification failures stop subsequent steps and produce no publishable output', () => {
  for (const status of [0, 1, null]) {
    let calls = 0;
    const result = rehearse(() => {
      calls++;
      return { status, output: 'wrong', error: '' };
    });
    assert.equal(calls, 1);
    assert.equal(result.status, 'failed');
    assert.ok(!('svg' in result) && !('markdown' in result));
  }
});
test('successful changed rehearsal derives both assets from approved commands', () => {
  const result = rehearse((cmd) => ({
    status: 0,
    error: '',
    output: cmd.includes('init') ? 'Sample database ready' : 'sample-001 updated',
  }));
  assert.equal(result.status, 'changed');
  for (const s of journey.steps)
    assert.ok(result.markdown.includes(s.command) && result.svg.includes(s.command));
  assert.match(result.svg, /sample-001 updated/);
});

test('README command tables are selectable without capturing unrelated cells', () => {
  const result = analyze(
    '| Command | Action |\n|---|---|\n| `npm run dev` | Start server |\n\n| Language |\n| `Ignore` |',
  );
  assert.deepEqual(result.examples, [{ name: 'Start server', code: 'npm run dev', line: 3 }]);
});

test('paired proposal preserves prose and rejects invalid markers', () => {
  const result = rehearse((cmd) => ({
    status: 0,
    error: '',
    output: cmd.includes('init') ? 'Sample database ready' : 'sample-001 updated',
  }));
  const doc =
    'Start\r\n<!-- svgwire:quickstart id="first-record" -->\r\nOLD\r\n<!-- /svgwire:quickstart -->\r\nEnd';
  const update = propose(doc, '', result);
  assert.equal(update.readme, doc.replace('OLD', result.markdown.replaceAll('\n', '\r\n')));
  assert.equal(propose(update.readme, update.svg, result), null);
  assert.throws(() => propose(doc + doc, '', result));
  assert.throws(() => propose('missing', '', result));
  assert.equal(
    propose(
      doc,
      '',
      rehearse(() => ({ status: 1, error: 'fail', output: '' })),
    ),
    null,
  );
});
test('relative references must match README revision and account for truncated trees', async (t) => {
  const tree = {
    tree: [{ path: 'README.md', sha: 'abcd' }, { path: 'assets/a.svg' }],
    truncated: false,
  };
  t.mock.method(globalThis, 'fetch', async () => ({ ok: true, json: async () => tree }));
  const check = (sha) =>
    checkReferences('owner/repo', 'README.md', sha, [{ path: './assets/a.svg' }, { path: 'b.png' }]);
  assert.deepEqual(await check('abcd'), ['Found', 'Missing']);
  tree.truncated = true;
  assert.deepEqual(await check('abcd'), ['Found', 'Unknown']);
  await assert.rejects(() => check('different'));
});
