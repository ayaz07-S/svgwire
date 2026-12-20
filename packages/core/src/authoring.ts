import { LineCounter, parseDocument } from 'yaml';
import { validate, strip, type Scene, type Step } from './scene.ts';

export const formats = ['svg', 'static', 'png', 'html', 'markdown', 'json'] as const;
export type Format = (typeof formats)[number];
export type JourneyStep = {
  id: string;
  command: string;
  expect: { exit_code: number; output_contains: string };
  output?: string;
  style?: 'ok' | 'out';
};
export type Journey = {
  version: 1;
  id: string;
  owner: string;
  environment: string;
  success_step: string;
  steps: JourneyStep[];
  destinations: Format[];
  title?: string;
  theme?: Scene['theme'];
  speed?: number;
};
export type Project = { scene: Scene; journey?: Journey };

function object(
  value: unknown,
  keys: string[],
  where: string,
): asserts value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw Error(where + ' must be a mapping.');
  const extra = Object.keys(value).find((k) => !keys.includes(k));
  if (extra !== undefined) throw Error(where + ' has an unknown field: ' + extra);
}
function id(value: unknown, field: string): asserts value is string {
  if (typeof value !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,79}$/.test(value))
    throw Error('Invalid ' + field + '. Use letters, numbers, dots, underscores or hyphens.');
}
function line(value: unknown, field: string): asserts value is string {
  if (typeof value !== 'string' || !value.trim() || /[\r\n]/.test(value) || strip(value) !== value)
    throw Error(field + ' must be one nonempty line of text.');
}
const types = {
  type: 'cmd',
  output: 'out',
  success: 'ok',
  pause: 'pause',
  progress: 'progress',
  note: 'note',
} as const;
function compileLine(input: unknown, where: string): Step {
  object(input, [...Object.keys(types), 'emphasis'], where);
  const keys = Object.keys(types).filter((k) => Object.hasOwn(input, k));
  if (keys.length !== 1) throw Error(where + ' needs exactly one action.');
  const key = keys[0] as keyof typeof types;
  const value = input[key];
  if (key === 'pause' || key === 'progress') {
    if (!Number.isInteger(value)) throw Error(where + ' requires a whole number.');
  } else if (typeof value !== 'string') throw Error(where + ' requires text.');
  if (input.emphasis !== undefined && typeof input.emphasis !== 'boolean')
    throw Error(where + ' needs a boolean emphasis.');
  return {
    type: types[key],
    text: String(value),
    ...(input.emphasis !== undefined ? { emphasis: input.emphasis } : {}),
  };
}

export function journeyScene(j: Journey): Scene {
  const lines: Step[] = [];
  for (const step of j.steps) {
    lines.push({ type: 'cmd', text: step.command });
    if (step.output !== undefined) lines.push({ type: step.style ?? 'out', text: step.output });
  }
  return validate({
    version: 2,
    title: j.title ?? j.id,
    theme: j.theme ?? 'midnight',
    speed: j.speed ?? 28,
    lines,
  });
}

// Parse data only. Neither the authoring file nor its environment name can authorize execution.
export function parseProject(source: string): Project {
  if (new TextEncoder().encode(source).length > 524288) throw Error('Keep the project under 512 KiB.');
  const counter = new LineCounter();
  const doc = parseDocument(source, { lineCounter: counter, prettyErrors: false, strict: true });
  const problem = doc.errors[0] || doc.warnings[0];
  if (problem)
    throw Error(
      'Invalid YAML or JSON at line ' +
        counter.linePos(problem.pos[0]).line +
        '. Check syntax and duplicate keys.',
    );
  const data: Record<string, unknown> = doc.toJS({ maxAliasCount: 0 });
  function at(key: string, i: number) {
    const node = doc.getIn([key, i], true) as { range?: number[] } | undefined;
    return (
      'Step ' + (i + 1) + (node?.range ? ' (line ' + counter.linePos(node.range[0]).line + ')' : '')
    );
  }
  const common = ['version', 'title', 'theme', 'speed'];
  if (
    !data ||
    typeof data !== 'object' ||
    !('version' in data) ||
    (data.version !== 1 && data.version !== 2)
  )
    throw Error('Use project version 1 or 2.');
  if ('lines' in data) {
    object(data, [...common, 'lines', 'design'], 'Scene');
    if (!Array.isArray(data.lines)) throw Error('Scene lines must be a list.');
    data.lines.forEach((l, i) => object(l, ['type', 'text', 'emphasis'], at('lines', i)));
    return { scene: validate({ ...data, version: 2, speed: data.speed ?? 28 } as Scene) };
  }
  if (!('steps' in data) || !Array.isArray(data.steps) || !data.steps.length || data.steps.length > 200)
    throw Error('Provide 1–200 steps.');
  if (data.version === 2) {
    object(data, [...common, 'steps', 'design'], 'Demo');
    const lines = data.steps.map((v, i) => compileLine(v, at('steps', i)));
    const { steps, ...settings } = data;
    return {
      scene: validate({
        title: 'Quickstart',
        theme: 'midnight',
        speed: 28,
        ...settings,
        version: 2,
        lines,
      } as Scene),
    };
  }
  object(
    data,
    [...common, 'steps', 'owner', 'id', 'environment', 'success_step', 'destinations'],
    'Journey',
  );
  for (const key of ['id', 'owner', 'environment', 'success_step']) id(data[key], key);
  const seen = new Set<string>();
  for (const [i, s] of data.steps.entries()) {
    const where = at('steps', i);
    object(s, ['id', 'command', 'expect', 'output', 'style'], where);
    id(s.id, where + ' id');
    if (seen.has(s.id)) throw Error(where + ' has a duplicate step ID: ' + s.id);
    seen.add(s.id);
    line(s.command, where + ' command');
    if (s.command.trim() !== s.command || s.command.includes('```'))
      throw Error(where + ' needs a plain command without surrounding spaces or Markdown fences.');
    if (s.output !== undefined) line(s.output, where + ' output');
    if (s.style !== undefined && s.style !== 'ok' && s.style !== 'out')
      throw Error(where + ' style must be ok or out.');
    object(s.expect, ['exit_code', 'output_contains'], where + ' expect');
    const status = s.expect.exit_code;
    if (typeof status !== 'number' || !Number.isInteger(status) || status < 0 || status > 255)
      throw Error(where + ' needs exit_code from 0 to 255.');
    line(s.expect.output_contains, where + ' output_contains');
  }
  if (data.steps.at(-1).id !== data.success_step) throw Error('success_step must name the last step.');
  const ds = data.destinations;
  if (
    !Array.isArray(ds) ||
    !ds.length ||
    ds.some((f) => !formats.includes(f)) ||
    new Set(ds).size !== ds.length
  )
    throw Error('Choose unique destinations from ' + formats.join(', ') + '.');
  const journey = data as unknown as Journey;
  return { journey, scene: journeyScene(journey) };
}
