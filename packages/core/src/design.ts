export const themes = {
  midnight: ['#101b16', '#e7f6ec', '#62e0a8', '#accdbc'],
  paper: ['#f1f7f3', '#102a20', '#006542', '#b2c7b9'],
  dracula: ['#282a36', '#f8f8f2', '#bd93f9', '#b1abdc'],
  graphite: ['#202021', '#fafafa', '#ffe38f', '#b9b9be'],
  ocean: ['#06253b', '#d6f0fa', '#59ccff', '#99c3da'],
  clay: ['#382822', '#f5e7dc', '#ffa674', '#d9b29a'],
  latte: ['#fcf4e7', '#4d362d', '#914318', '#eac9ac'],
  rose: ['#321827', '#ffe1ed', '#ff93c2', '#e5abbf'],
  nord: ['#2e3440', '#eceff4', '#8fdef4', '#93a8bb'],
  moss: ['#19250f', '#edf5d8', '#bce675', '#b5c99c'],
  ink: ['#131416', '#f5f5f6', '#eeeeee', '#939a9c'],
  lilac: ['#faf5ff', '#30264c', '#6538a8', '#c5badd'],
  solar: ['#002b36', '#eee8d5', '#eabf4c', '#8fb9b8'],
  ember: ['#211918', '#fff4ec', '#ff936e', '#d69778'],
  cobalt: ['#102368', '#f7faff', '#95e3ff', '#9daee9'],
  ice: ['#f0faff', '#122a44', '#005a88', '#aecfe7'],
} as const;
export const fonts = {
  System: 'monospace',
  Consolas: 'Consolas, monospace',
  Courier: 'Courier New, monospace',
  Menlo: 'Menlo, monospace',
};
export const defaults = {
  frame: 'macOS',
  backdrop: 'Solid',
  color: '',
  font: 'System',
  fontSize: 20,
  padding: 36,
  radius: 12,
  ratio: 'Auto',
  prompt: '$',
  cursor: 'Block',
  syntax: true,
  delay: 350,
  loop: false,
  autoplay: true,
  logo: '',
  brand: '',
};
export type Design = typeof defaults;
export const choices = {
  frame: ['macOS', 'Windows', 'Linux', 'Minimal'],
  backdrop: ['Solid', 'Gradient', 'Transparent'],
  font: Object.keys(fonts),
  ratio: ['Auto', '16:9', '4:3', '1:1', '9:16'],
  cursor: ['Block', 'Bar', 'Underline', 'None'],
};
export function design(raw?: Partial<Design>) {
  if (raw !== undefined && (!raw || typeof raw !== 'object' || Array.isArray(raw)))
    throw Error('Invalid appearance settings.');
  const d = { ...defaults, ...raw };
  for (const key of Object.keys(d) as (keyof Design)[]) {
    if (!Object.hasOwn(defaults, key) || typeof d[key] !== typeof defaults[key])
      throw Error('Invalid setting: ' + key);
  }
  for (const [key, values] of Object.entries(choices))
    if (!values.includes(String(d[key as keyof Design]))) throw Error('Invalid ' + key);
  for (const [v, min, max] of [
    [d.fontSize, 14, 32],
    [d.padding, 0, 96],
    [d.radius, 0, 32],
    [d.delay, 0, 5000],
  ])
    if (!Number.isInteger(v) || v < min || v > max) throw Error('Invalid spacing, font size or timing.');
  if (d.prompt.length > 12 || d.brand.length > 24 || (d.color && !/^#[0-9a-f]{6}$/i.test(d.color)))
    throw Error('Invalid branding or background.');
  if (d.logo && (!/^data:image\/png;base64,[a-zA-Z0-9+/]+=*$/.test(d.logo) || d.logo.length > 32000))
    throw Error('Invalid logo. Use a small PNG.');
  return d;
}
