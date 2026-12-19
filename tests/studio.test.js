import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { layout, render, sample, validate } from '@svgwire/renderer/scene';
import { themes, choices } from '@svgwire/core/design';

function xml(source) {
  return new JSDOM(source, { contentType: 'image/svg+xml' }).window.document;
}
test('original scenes and all theme and frame presets export portable SVG', () => {
  assert.ok(Object.keys(themes).length >= 15);
  for (const [i, theme] of Object.keys(themes).entries()) {
    const scene = {
      ...sample,
      theme,
      design: {
        frame: choices.frame[i % 4],
        backdrop: choices.backdrop[i % 3],
        cursor: choices.cursor[i % 4],
      },
    };
    const doc = xml(render(scene));
    assert.equal(doc.querySelectorAll('script,foreignObject').length, 0);
    assert.match(doc.documentElement.textContent, /exampledb init --sample/);
    assert.equal(render(scene), render(JSON.parse(JSON.stringify(scene))));
  }
});
test('timeline respects pauses and delay, static export shows the complete result', () => {
  const scene = {
    ...sample,
    lines: [
      { type: 'pause', text: '900' },
      { type: 'cmd', text: 'test' },
      { type: 'note', text: 'Here', emphasis: true },
    ],
    design: { delay: 140, loop: true, prompt: '>' },
  };
  const { timings, duration } = layout(scene);
  assert.equal(timings[1].start, 900);
  assert.doesNotMatch(render(scene, false, 899), /test/);
  assert.match(xml(render(scene, false, duration)).documentElement.textContent, /> test# Here/);
  assert.equal(xml(render(scene)).querySelector('animate').getAttribute('repeatCount'), 'indefinite');
  assert.doesNotMatch(render(scene, false), /animate|clipPath/);
  assert.ok(layout({ ...scene, speed: 5 }).duration > duration);
});
test('aspect ratios contain the full terminal, custom backgrounds can be transparent', () => {
  for (const ratio of ['16:9', '4:3', '1:1', '9:16']) {
    const scene = { ...sample, design: { ratio, padding: 10, backdrop: 'Transparent' } };
    const [x, y] = ratio.split(':').map(Number);
    const { w, h } = layout(scene);
    assert.ok(Math.abs(w / h - x / y) < 0.01);
    assert.doesNotMatch(render(scene), /width="100%"/);
  }
});
test('untrusted project files cannot inject markup or remote branding', () => {
  const special = {
    ...sample,
    design: { prompt: '"><script>', brand: '<image onload="x"/>', color: '#123456' },
  };
  const doc = xml(render(special));
  assert.equal(doc.querySelectorAll('image,script,[onload]').length, 0);
  assert.match(doc.documentElement.textContent, /<script>/);
  for (const design of [
    { color: 'url(remote)' },
    { font: '" onload="' },
    { logo: 'https://example.org/test.png' },
    { logo: 'data:image/svg+xml;base64,QWJj' },
    { padding: 1000 },
    { ratio: '3:0' },
    { frame: '<img>' },
    { loop: 'true' },
  ])
    assert.throws(() => validate({ ...sample, design }));
});
