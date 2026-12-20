import type { Scene } from './scene.ts';
export function markdown(scene: Scene) {
  const commands = scene.lines.filter((l) => l.type === 'cmd').map((l) => l.text);
  if (!commands.length) throw Error('Markdown requires a command. Select other formats with --formats.');
  const fence = '`'.repeat(
    Math.max(3, ...commands.flatMap((c) => (c.match(/`+/g) || []).map((s) => s.length + 1))),
  );
  return [fence + 'bash', ...commands, fence].join('\n');
}

// Only replace a single, balanced, standalone marker pair. Include unrelated
// blocks in the scan so a nested or orphaned marker cannot change the range.
export function compareBlock(readme: string, id: string, content: string) {
  let open: { name: string; end: number } | undefined, range: { start: number; end: number } | undefined;
  const marker = /^[ \t]*<!--\s*(\/?svgwire:quickstart)\b(.*?)-->[ \t]*\r?$/gm;
  // A quoted example of a marker is not a published Quickstart.
  const matches = [...readme.matchAll(marker)];
  let fence = '';
  for (const row of readme.split(/\r?\n/)) {
    const mark = row.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (!fence && mark) fence = mark[1];
    else if (mark && mark[1].startsWith(fence) && !mark[2].trim()) fence = '';
    else if (fence && /<!--\s*\/?svgwire:quickstart\b/.test(row))
      throw Error('Move Quickstart markers outside code fences.');
  }
  if (matches.length !== (readme.match(/<!--\s*\/?svgwire:quickstart\b/g) || []).length)
    throw Error('Malformed Quickstart marker. Put each marker on its own line.');
  for (const match of matches) {
    if (match[1][0] === '/') {
      if (!open || match[2].trim()) throw Error('Unmatched Quickstart closing marker.');
      if (open.name === id) {
        if (range) throw Error('Duplicate Quickstart block ' + id + '.');
        range = { start: open.end, end: match.index };
      }
      open = undefined;
    } else {
      const name = match[2].trim().match(/^id="([A-Za-z0-9_.-]+)"$/)?.[1];
      if (open || !name) throw Error('Nested or malformed Quickstart marker.');
      open = { name, end: match.index + match[0].length + 1 };
    }
  }
  if (open || !range) throw Error('Missing or unclosed Quickstart block ' + id + '.');
  const { start, end } = range;
  const nl = readme.slice(0, start).endsWith('\r\n') ? '\r\n' : '\n';
  const expected = content.split('\n').join(nl) + nl;
  const actual = readme.slice(start, end);
  return {
    actual,
    expected,
    matches: expected === actual,
    line: readme.slice(0, start).split('\n').length,
    candidate: readme.slice(0, start) + expected + readme.slice(end),
  };
}
