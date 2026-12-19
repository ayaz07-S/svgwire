import { themes, fonts } from '@svgwire/core/design';
import { render, strip, type Scene } from '@svgwire/renderer/scene';
import { inspect, toScene, type Source } from './source.ts';
export const titles = {
  banner: 'README banner',
  social: 'Social preview',
  demo: 'Terminal demo',
  install: 'Installation',
  features: 'Feature card',
  snippet: 'Code graphic',
  walkthrough: 'Walkthrough',
  report: 'README report',
  diagram: 'Architecture',
};
export type Asset = keyof typeof titles;
export type Clip = 'demo' | 'install' | 'snippet';
export const ids = Object.keys(titles) as Asset[];
export type Kit = {
  source: Omit<Source, 'text' | 'files'>;
  name: string;
  description: string;
  technologies: string;
  features: string;
  diagram: string;
  theme: Scene['theme'];
  accent: string;
  font: keyof typeof fonts;
  compact: boolean;
  overrides: Partial<Record<Asset, Scene['theme']>>;
  scenes: Record<Clip, Scene>;
  examples: ReturnType<typeof inspect>;
};
export function createKit(source: Source): Kit {
  const examples = inspect(source);
  const { text, files, ...meta } = source;
  const name = examples.title;
  return {
    source: meta,
    name,
    description: examples.description,
    technologies: examples.technologies,
    features: examples.features,
    diagram: '',
    theme: 'midnight',
    accent: '',
    font: 'System',
    compact: false,
    overrides: {},
    examples,
    scenes: {
      demo: toScene('Quickstart', examples.usage?.code || '', 'demo'),
      install: toScene('Installation', examples.installs[0]?.code || '', 'install'),
      snippet: toScene('Code example', examples.code[0] || examples.usage?.code || '', 'snippet'),
    },
  };
}
export function palette(kit: Kit, id: Asset) {
  const theme = kit.overrides[id] || kit.theme;
  if (
    !Object.hasOwn(themes, theme) ||
    !Object.hasOwn(fonts, kit.font) ||
    (kit.accent && !/^#[a-f0-9]{6}$/i.test(kit.accent))
  )
    throw Error('Invalid project colors or typeface.');
  const [bg, fg, base] = themes[theme];
  return { bg, fg, theme, accent: kit.overrides[id] ? base : kit.accent || base };
}
export function getScene(kit: Kit, clip: Clip, id: Asset = clip): Scene {
  const scene = kit.scenes[clip];
  const { theme, accent } = palette(kit, id);
  return {
    ...scene,
    theme,
    design: {
      ...scene.design,
      brand: scene.design?.brand || kit.name.slice(0, 24),
      font: scene.design?.font || kit.font,
      color: scene.design?.color || accent,
    },
  };
}
export function available(kit: Kit, id: Asset) {
  if (id === 'features') return !!kit.features.trim();
  if (id === 'diagram') return kit.diagram.split('\n').filter((x) => x.trim()).length >= 2;
  const clip = id === 'walkthrough' ? 'demo' : id;
  if (clip === 'demo' || clip === 'install' || clip === 'snippet')
    return kit.scenes[clip].lines.some((l) => l.type !== 'pause' && l.text.trim());
  return true;
}
function esc(input: string) {
  return strip(input)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
function lines(value: string, width: number) {
  const words = value.trim().split(/\s+/),
    out: string[] = [];
  let row = '';
  for (let word of words) {
    if (row && Array.from(row + ' ' + word).length > width) {
      out.push(row);
      row = '';
    }
    const letters = Array.from(word);
    while (letters.length > width) out.push(letters.splice(0, width).join(''));
    word = letters.join('');
    row += row ? ' ' + word : word;
  }
  if (row) out.push(row);
  return out;
}
function motif(accent: string, bg: string, fg: string) {
  const levels = [2, 1, 0]
    .map(
      (i) => `<g transform="translate(0 ${i * 63})">
 <path d="M-180 0 0-90 180 0v17L0 107-180 17Z" fill="${bg}" stroke="${accent}" stroke-width="3"/>
 <path d="M-180 0 0-90 180 0 0 90Z" fill="${bg}" stroke="${accent}" stroke-width="3"/>
 <path d="M-145 0 0-72 145 0 0 72Z" fill="${accent}" fill-opacity="${i === 0 ? 0.18 : 0.07}" stroke="${accent}"/>
 ${Array.from({ length: 17 }, (_, j) => `<path d="M${j * 20 - 160} ${95 - Math.abs(8 - j) * 10}v8" stroke="${accent}" stroke-width="3"/>`).join('')}
 </g>`,
    )
    .join('');
  return levels + `<path d="m-65-19 38 19-38 19m58 0h58" stroke="${fg}" stroke-width="9" fill="none"/>`;
}
export function artwork(k: Kit, id: Asset) {
  const { bg, fg, accent } = palette(k, id);
  const height = id === 'banner' ? 440 : 640;
  const font = fonts[k.font];
  const label = (x: number, y: number, t: string, size: number, color: string = fg) =>
    `<text x="${x}" y="${y}" fill="${color}" font-size="${size}">${esc(t)}</text>`;
  const heading = (value: string, y: number) =>
    `<text font-size="${Math.min(k.compact ? 60 : 80, Math.floor(640 / Math.max(1, Array.from(value).length * 0.72)))}" x="70" y="${y}" fill="${fg}" font-family="sans-serif" font-weight="bold">${esc(value)}</text>`;
  let body = '';
  if (id === 'diagram') {
    const nodes = k.diagram
      .split('\n')
      .map((x) => x.trim())
      .filter(Boolean)
      .slice(0, 5);
    body =
      heading(k.name, 106) +
      nodes
        .map(
          (node, i) =>
            label(135, 205 + i * 90, node.slice(0, 54), 27) +
            `<circle cx="80" cy="${195 + i * 90}" r="12" fill="${accent}"/>${i ? '<path stroke="' + accent + '" stroke-width="3" d="M80 ' + (105 + i * 90) + 'v90"/>' : ''}`,
        )
        .join('');
  } else if (id === 'features') {
    body =
      heading(k.name, 114) +
      k.features
        .split('\n')
        .filter((t) => t.trim())
        .slice(0, 3)
        .map(
          (t, i) =>
            label(70, 222 + i * 140, '0' + (i + 1), 24, accent) +
            lines(t, 48)
              .slice(0, 2)
              .map((line, j) => label(174, 222 + i * 140 + j * 42, line, 31))
              .join('') +
            `<path d="M70 ${155 + i * 140}H1210" opacity=".3" stroke="${fg}"/>`,
        )
        .join('');
  } else {
    const offset = id === 'banner' ? 0 : 92;
    body =
      heading(k.name, 130 + offset) +
      lines(k.description, 43)
        .slice(0, 5)
        .map((line, i) => label(72, 190 + offset + i * 36, line, 25))
        .join('') +
      label(72, height - 52, k.technologies.slice(0, 56), 19, accent) +
      `<g transform="translate(1000 ${height / 2 - 65})">${motif(accent, bg, fg)}</g>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 ${height}" width="1280" height="${height}" font-family="${font}"><title>${esc(k.name)} — ${titles[id]}</title><rect width="1280" height="${height}" fill="${bg}"/><path d="M70 45H170" stroke="${accent}" stroke-width="5"/>${body}</svg>`;
}
export function report(k: Kit) {
  const { source: s, examples: e } = k;
  const url = s.repo
    ? 'https://github.com/' +
      s.repo +
      '/blob/' +
      s.revision +
      '/' +
      s.path.split('/').map(encodeURIComponent).join('/')
    : '';
  const line = (n: number) => (url ? url + '#L' + n : 'Line ' + n);
  return [
    k.name + ' — README report',
    s.revision,
    'Static analysis. Commands were not run.',
    '',
    e.unclosed ? 'Unclosed code fence. Check the final block.' : 'No unclosed fences detected.',
    e.installs.length + ' possible install commands',
    e.examples.length + ' shell examples',
    ...e.examples.map((x) => line(x.line) + ' · ' + x.name),
    '',
    e.links.length + ' relative references',
    ...e.links.map((x, i) => (s.status[i] || 'Unknown') + ' · ' + x.path + ' · ' + line(x.line)),
  ].join('\n');
}
export function walkthrough(k: Kit) {
  const { bg, fg, accent } = palette(k, 'walkthrough');
  const steps = k.scenes.demo.lines.filter((l) => l.type !== 'pause');
  const panels = steps
    .map(
      (l, i) =>
        `<section ${i ? 'hidden' : ''}><small>Step ${i + 1} of ${steps.length} · ${esc(l.type)}</small><pre>${esc(l.text)}${l.type === 'progress' ? '%' : ''}</pre></section>`,
    )
    .join('');
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(k.name)} walkthrough</title><style>body{background:${bg};color:${fg};font:16px ${fonts[k.font]};margin:5%}small,h1{color:${accent}}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;font-size:1.3rem}button{background:none;color:inherit;border:1px solid;padding:10px 16px;cursor:pointer}button:disabled{opacity:.45}</style><h1>${esc(k.name)}</h1><p>Scripted walkthrough · No commands run</p><main aria-live="polite">${panels}</main><button id="back">Back</button> <button id="next">Next</button><script>const list=document.querySelectorAll('section'),next=document.querySelector('#next'),back=document.querySelector('#back');let i=0;function show(n){list[i].hidden=true;i=n;list[i].hidden=false;back.disabled=!i;next.textContent=i===list.length-1?'Replay':'Next'}back.onclick=()=>show(i-1);next.onclick=()=>show((i+1)%list.length);show(0)</script></html>`;
}
export function asset(k: Kit, id: Asset) {
  if (!available(k, id)) throw Error('Add content for ' + titles[id]);
  if (id === 'report') return report(k);
  if (id === 'walkthrough') return walkthrough(k);
  if (id === 'demo' || id === 'install' || id === 'snippet')
    return render(getScene(k, id), id !== 'snippet');
  return artwork(k, id);
}
