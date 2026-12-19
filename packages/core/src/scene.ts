import { themes, design, type Design } from './design.ts';
export type Step = {
  type: 'cmd' | 'out' | 'ok' | 'pause' | 'progress' | 'note';
  text: string;
  emphasis?: boolean;
};
export type Scene = {
  version: 2;
  title: string;
  theme: keyof typeof themes;
  design?: Partial<Design>;
  speed: number;
  lines: Step[];
};
export const sample: Scene = {
  version: 2,
  title: 'First record',
  theme: 'midnight',
  speed: 28,
  lines: [
    { type: 'cmd', text: 'exampledb init --sample' },
    { type: 'ok', text: 'Sample database ready' },
    { type: 'cmd', text: 'exampledb get sample-001' },
    { type: 'out', text: 'sample-001   Ada   active' },
  ],
};
export const strip = (text: string) =>
  text
    .replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '')
    .replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f\ufffe\uffff]/g, '')
    .toWellFormed();
export function validate(s: Scene) {
  if (
    !s ||
    s.version !== 2 ||
    typeof s.title !== 'string' ||
    typeof s.theme !== 'string' ||
    !Object.hasOwn(themes, s.theme) ||
    !Number.isFinite(s.speed) ||
    s.speed < 5 ||
    s.speed > 80 ||
    s.title.length > 80 ||
    !Array.isArray(s.lines)
  )
    throw Error('Invalid scene settings.');
  if (
    !s.lines.length ||
    s.lines.length > 200 ||
    s.lines.some(
      (l) =>
        !l ||
        typeof l.text !== 'string' ||
        !['cmd', 'ok', 'out', 'pause', 'progress', 'note'].includes(l.type) ||
        (l.emphasis !== undefined && typeof l.emphasis !== 'boolean'),
    )
  )
    throw Error('Use 1–200 valid steps.');
  if (s.lines.some((l) => /[\r\n]/.test(l.text))) throw Error('Use one line per step.');
  if (!s.lines.some((l) => l.type !== 'pause' && strip(l.text).trim()))
    throw Error('Add some text before exporting.');
  if (new TextEncoder().encode(s.title + s.lines.map((l) => l.text).join('')).length > 32768)
    throw Error('Keep the scene under 32 KiB.');
  for (const l of s.lines)
    if (
      (l.type === 'pause' || l.type === 'progress') &&
      (!/^\d+$/.test(l.text) || +l.text > (l.type === 'pause' ? 10000 : 100))
    )
      throw Error('Use 0–100 for progress or 0–10000 ms for pauses.');
  design(s.design);
  return s;
}
export function terminal(text: string): Step[] {
  return text
    .trim()
    .split(/\r?\n/)
    .map((raw, i) => {
      const cmd = /^\s*\$\s+/.test(raw) || (!i && !text.includes('$ '));
      return { type: cmd ? 'cmd' : 'out', text: strip(raw.replace(/^\s*\$\s+/, '')) };
    });
}
