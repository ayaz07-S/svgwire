import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createKit, asset, available, palette, getScene } from '@svgwire/launch-kit/assets';
import { example, pasted, github } from '@svgwire/launch-kit/source';
test('CLI installation and usage come from separate README examples', () => {
  const k = createKit(example);
  assert.equal(k.scenes.install.lines[0].text, 'pnpm add -g branchline');
  assert.deepEqual(
    k.scenes.demo.lines.map((l) => l.type),
    ['cmd', 'out', 'out'],
  );
  assert.match(k.technologies, /pnpm/);
  assert.match(asset(k, 'features'), /Filter commits/);
  assert.equal(available(k, 'diagram'), false);
});
test('A library with only code has no scripted shell assets', () => {
  const k = createKit(pasted('# my_lib\n```js\nrun()\n```'));
  assert.equal(k.name, 'my_lib');
  assert.equal(available(k, 'snippet'), true);
  for (const id of ['install', 'demo', 'walkthrough']) assert.throws(() => asset(k, id), /Add content/);
});
test('Shared changes preserve explicit overrides', () => {
  const k = createKit(example);
  k.overrides.demo = 'rose';
  k.theme = 'paper';
  assert.equal(getScene(k, 'demo').theme, 'rose');
  assert.equal(palette(k, 'banner').theme, 'paper');
  assert.equal(getScene(k, 'install').theme, 'paper');
});
test('Markup remains text in standalone downloads', () => {
  const k = createKit(example);
  k.name = '<script>alert(1)</script>';
  k.scenes.demo.lines[0].text = k.name;
  for (const id of ['walkthrough', 'social', 'banner']) assert.match(asset(k, id), /&lt;script&gt;/);
});
test('README, tree and evidence use the same commit', async (t) => {
  const sha = 'a'.repeat(40),
    urls = [];
  t.mock.method(globalThis, 'fetch', async (url) => {
    urls.push(url);
    const value = url.includes('/commits?')
      ? [{ sha }]
      : url.includes('/readme?')
        ? { content: btoa('# Test\n[guide](guide.md)'), sha: 'doc', path: 'README.md' }
        : url.includes('/git/trees/')
          ? { truncated: true, tree: [{ path: 'README.md', sha: 'doc' }] }
          : { name: 'test' };
    return Response.json(value);
  });
  const k = createKit(await github('owner/test', 'feature/x'));
  assert.match(urls[1], /sha=feature%2Fx/);
  assert.ok(urls.slice(2).every((url) => url.includes(sha)));
  assert.ok(asset(k, 'report').includes(sha + '/README.md#L2'));
  assert.match(asset(k, 'report'), /Unknown/);
});
