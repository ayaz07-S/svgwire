import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { sample, check, fromScene, encode, decode, issue } from '@svgwire/quickstart/model';
import { player } from '@svgwire/quickstart/player';
import { sample as scene } from '@svgwire/core/scene';
import { createKit, walkthrough } from '@svgwire/launch-kit/assets';
import { example } from '@svgwire/launch-kit/source';

test('Studio commands keep their output and portable player preserves the source order', () => {
  const g = fromScene(scene);
  assert.equal(g.steps.length, 2);
  assert.equal(g.steps[0].actions[0].command, scene.lines[0].text);
  assert.equal(g.steps[1].actions[0].output, scene.lines[3].text);
  const doc = new JSDOM(walkthrough(createKit(example))).window.document;
  assert.match(doc.querySelector('code').textContent, /branchline log/);
  assert.match(doc.querySelector('output').textContent, /711ac8d/);
});

test('Quickstart link round trips unicode and rejects malformed or oversize links', () => {
  const g = { ...sample, title: '開発 🛠️' };
  assert.deepEqual(decode(encode(g)), g);
  assert.throws(() => decode('bad link'));
  assert.equal(
    encode({ ...g, steps: g.steps.map((s) => ({ ...s, explanation: 'a'.repeat(2000) })) }),
    '',
  );
  assert.throws(() => check({ ...g, theme: 'constructor' }));
  assert.throws(() => check({ ...g, steps: [g.steps[0], g.steps[0]] }));
});

test('Authoring reports incomplete, unreachable, missing and circular routes', () => {
  const g = structuredClone(sample);
  assert.equal(issue(g), '');
  const a = g.steps[0].actions[0];
  a.target = 'vue';
  assert.match(issue(g), /No path/);
  a.target = 'deleted';
  assert.match(issue(g), /later destination/);
  a.target = 'pick';
  assert.match(issue(g), /later destination/);
  a.label = '';
  assert.match(issue(g), /distinct label/);
});

test('Standalone player exposes static readable commands and escapes every authored field', () => {
  const g = structuredClone(sample);
  const input = '</script><img src=x onerror=alert(1)>';
  g.title = input;
  const s = g.steps[0];
  s.title = s.explanation = s.actions[0].label = s.actions[0].output = s.actions[0].command = input;
  const doc = new JSDOM(player(g)).window.document;
  assert.equal(doc.querySelectorAll('script').length, 1);
  assert.equal(doc.querySelector('img'), null);
  assert.equal(doc.querySelector('code').textContent, input);
  assert.equal(doc.querySelectorAll('article').length, 4);
  assert.equal(doc.querySelectorAll('section[hidden]').length, 0);
});

test('Simulation keeps choice history, copies only the command and resets', async () => {
  let copied;
  const dom = new JSDOM(player(sample), {
    runScripts: 'dangerously',
    beforeParse(win) {
      Object.defineProperty(win.navigator, 'clipboard', {
        value: {
          writeText: async (s) => {
            copied = s;
          },
        },
      });
    },
  });
  const doc = dom.window.document;
  const select = (s) => doc.querySelector(s);
  const click = (s) => select(s).click();
  click('.choice:nth-child(2)');
  click('article:not([hidden]) .copy');
  assert.equal(copied, 'npm create vite@latest my-app -- --template vue');
  click('#go');
  click('#go');
  assert.match(select('section:not([hidden]) h2').textContent, /Vue/);
  click('#back');
  assert.match(select('article:not([hidden]) code').textContent, /vue/);
  click('#reset');
  assert.match(select('article:not([hidden]) code').textContent, /react/);
  assert.equal(select('#back').disabled, true);
  assert.equal(select('#status').textContent, '');
  dom.window.close();
});
