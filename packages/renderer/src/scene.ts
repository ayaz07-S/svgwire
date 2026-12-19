import {themes, fonts, design} from '@svgwire/core/design';
import {strip,validate,type Step,type Scene} from '@svgwire/core/scene';
export * from '@svgwire/core/scene';
const escape = (s: string) =>
  strip(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
type Row = { text: string; type: Step['type']; start: number; end: number; emphasis: boolean };
export function layout(scene: Scene) {
  const s = validate(scene),
    d = design(s.design);
  const rows: Row[] = [];
  let t = 0;
  const charWidth = d.fontSize * 0.61;
  const lineHeight = Math.ceil(d.fontSize * 1.65);
  const columns = Math.floor(720 / charWidth);
  const timings = s.lines.map((l) => {
    const start = t;
    if (l.type === 'pause') t += Number(l.text);
    else {
      const text =
        l.type === 'progress'
          ? '▰'.repeat(Math.round(+l.text / 5)) + ' ' + l.text + '%'
          : { cmd: d.prompt ? d.prompt + ' ' : '', out: '', ok: '✓ ', note: '# ' }[l.type] +
            strip(l.text);
      const chars = Array.from(text);
      for (let i = 0; i < Math.max(chars.length, 1); i += columns) {
        const slice = chars.slice(i, i + columns);
        const duration =
          l.type === 'cmd' ? Math.max(1, Math.round((slice.length * 1000) / s.speed)) : 140;
        rows.push({
          text: slice.join(''),
          type: l.type,
          start: t,
          end: t + duration,
          emphasis: !!l.emphasis,
        });
        t += duration;
      }
      t += d.delay;
    }
    return { start, end: t };
  });
  const header = d.frame === 'Minimal' && !d.brand && !d.logo ? 0 : 52;
  const width = 800 + 2 * d.padding;
  const height = header + 48 + lineHeight * rows.length + 2 * d.padding;
  let w = width,
    h = height;
  if (d.ratio !== 'Auto') {
    const [x, y] = d.ratio.split(':').map(Number);
    w = Math.max(w, Math.ceil((h * x) / y));
    h = Math.max(h, Math.ceil((w * y) / x));
  }
  return {
    d,
    rows,
    header,
    lineHeight,
    charWidth,
    timings,
    duration: t + 1000,
    w,
    h,
    offsetX: (w - 800) / 2,
    offsetY: (h - height) / 2 + d.padding,
  };
}

export function render(scene: Scene, animate = true, time?: number) {
  const { d, rows, header, lineHeight, charWidth, duration, w, h, offsetX, offsetY } = layout(scene);
  const [bg, fg, accent, back] = themes[scene.theme];
  const canvas = d.color || back;
  const repeat = d.loop ? 'indefinite' : '1';
  const content: string[] = [];
  if (d.backdrop === 'Gradient')
    content.push(
      `<linearGradient id="wash" x2="1" y2="1"><stop stop-color="${canvas}"/><stop offset="1" stop-color="${accent}"/></linearGradient>`,
    );
  if (d.backdrop !== 'Transparent')
    content.push(
      `<rect width="100%" height="100%" fill="${d.backdrop === 'Gradient' ? 'url(#wash)' : canvas}"/>`,
    );
  content.push(
    `<g transform="translate(${offsetX} ${offsetY})"><rect width="800" height="${header + 48 + lineHeight * rows.length}" rx="${d.radius}" fill="${bg}"/>`,
  );
  if (header) {
    if (d.frame === 'macOS')
      ['#ff6961', '#ffca51', '#58cf87'].forEach((fill, i) =>
        content.push(`<circle cx="${26 + i * 21}" cy="26" r="6" fill="${fill}"/>`),
      );
    if (d.frame === 'Windows')
      content.push(`<path stroke="${fg}" d="M716 26h12m12-5h10v10h-10zM766 21l10 10m0-10-10 10"/>`);
    if (d.frame === 'Linux')
      content.push(`<path stroke="${accent}" stroke-width="2" fill="none" d="M24 19l8 7-8 7m11 0h10"/>`);
    const brandX = d.frame === 'Windows' ? 690 : 776;
    if (d.logo)
      content.push(`<image href="${d.logo}" x="${brandX - 26}" y="13" width="26" height="26"/>`);
    if (d.brand)
      content.push(
        `<text x="${brandX - (d.logo ? 36 : 0)}" text-anchor="end" y="31" font-size="13" fill="${fg}">${escape(d.brand)}</text>`,
      );
    const title = Array.from(scene.title),
      max = d.brand ? 22 : 54;
    content.push(
      `<text x="${d.brand ? 310 : 400}" y="32" font-size="16" fill="${fg}" text-anchor="middle">${escape(title.length > max ? title.slice(0, max - 1).join('') + '…' : scene.title)}</text><path stroke="${fg}" opacity=".16" d="M0 52H800"/>`,
    );
  }
  rows.forEach(({ text, type, start, end, emphasis }, index) => {
    if (time !== undefined && time < start) return;
    const y = header + 24 + index * lineHeight;
    const id = 'row' + index;
    const length = Array.from(text).length;
    const width = +(length * charWidth).toFixed(2);
    const progress = time === undefined ? 1 : Math.min(1, (time - start) / (end - start));
    const timing = `${(start + 1) / duration};${(end + 1) / duration}`;
    if (animate || progress < 1) {
      const animation = animate
        ? `<animate attributeName="width" values="0;0;${width + 2};${width + 2}" keyTimes="0;${timing};1" dur="${duration}ms" repeatCount="${repeat}" fill="freeze"/>`
        : '';
      content.push(
        `<clipPath id="${id}"><rect x="30" y="${y}" width="${progress * (width + 2)}" height="${lineHeight}">${animation}</rect></clipPath>`,
      );
    }
    const color = type === 'ok' || type === 'note' ? accent : fg;
    const body =
      type === 'cmd' && d.syntax
        ? text
            .split(/(\s--?[\w-]+)/)
            .map((token, n) =>
              n % 2 ? `<tspan fill="${accent}">${escape(token)}</tspan>` : escape(token),
            )
            .join('')
        : escape(text);
    if (emphasis)
      content.push(
        `<rect x="15" y="${y}" width="770" height="${lineHeight}" rx="3" fill="${accent}" opacity=".17" ${animate ? `clip-path="url(#${id})"` : ''}/>`,
      );
    content.push(
      `<text ${type === 'cmd' ? 'aria-label="' + escape(text).replaceAll('"', '&quot;') + '"' : ''} x="30" y="${y + Math.round(lineHeight * 0.71)}" fill="${color}" ${animate || progress < 1 ? 'clip-path="url(#' + id + ')"' : ''} ${width ? 'textLength="' + width + '" lengthAdjust="spacingAndGlyphs"' : ''}>${body}</text>`,
    );
    if (type === 'cmd' && d.cursor !== 'None' && (animate || progress < 1)) {
      const underline = d.cursor === 'Underline';
      const motion = animate
        ? `<animateTransform attributeName="transform" type="translate" values="0;0;${width};${width}" keyTimes="0;${timing};1" dur="${duration}ms" repeatCount="${repeat}"/><animateTransform attributeName="transform" additive="sum" type="scale" calcMode="discrete" values="0;1;0;0" keyTimes="0;${timing};1" dur="${duration}ms" repeatCount="${repeat}"/>`
        : '';
      content.push(
        `<rect transform="scale(${animate ? 0 : 1})" x="${30 + (animate ? 0 : progress * width)}" y="${y + (underline ? d.fontSize + 5 : 5)}" width="${d.cursor === 'Bar' ? 2 : charWidth}" height="${underline ? 2 : d.fontSize}" fill="${accent}">${motion}</rect>`,
      );
    }
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="${fonts[d.font as keyof typeof fonts]}" font-size="${d.fontSize}" xml:space="preserve"><title>${escape(scene.title)}</title>${content.join('')}</g></svg>`;
}
export function markdown(s: Scene) {
  const title = strip(s.title)
    .replace(/[\[\]<>!\\\r\n]/g, ' ')
    .trim();
  return '![' + (title || 'Terminal demo') + '](./demo.svg)';
}
export function download(name: string, data: string | Blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(
    data instanceof Blob
      ? data
      : new Blob([data], { type: name.endsWith('.svg') ? 'image/svg+xml' : 'application/json' }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
