import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import fs from 'node:fs';
import path from 'node:path';
import { examples } from '@svgwire/core/examples';

function page(slug) {
  return new JSDOM(fs.readFileSync(path.join('apps/web/dist', slug, 'index.html'), 'utf8')).window.document;
}

test('Footer prioritizes product links and every internal destination exists', () => {
  const footer = page('').querySelector('footer');
  assert.deepEqual(Array.from(footer.querySelectorAll('h2'), h => h.textContent),
    ['Product', 'SVG tools', 'Resources', 'Company']);
  assert.ok(footer.querySelector('a[href="https://github.com/ayaz07-S/svgwire"]'));
  assert.equal(footer.querySelector('.wire-end'), null);
  for (const link of footer.querySelectorAll('a')) {
    const url = new URL(link.href, 'https://svgwire.com/');
    if (url.hostname !== 'svgwire.com') continue;
    const document = page(url.pathname.slice(1));
    if (url.hash) assert.ok(document.getElementById(url.hash.slice(1)), link.href);
  }
});

test('Every Studio sample has a direct link and an SVG preview in the guide', () => {
  const gallery = page('docs').getElementById('examples');
  for (const { id } of examples) {
    const preview = gallery.querySelector('a[href="/studio?example=' + id + '"] img');
    assert.match(preview.src, /^data:image\/svg\+xml/);
  }
});
