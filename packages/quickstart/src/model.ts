import { themes } from '@svgwire/core/design';
import { strip, validate, type Scene } from '@svgwire/core/scene';

export type Action = { label: string; command: string; output: string; target: string };
export type Lesson = { id: string; title: string; explanation: string; actions: Action[] };
export type Guide = { version: 1; title: string; theme: Scene['theme']; steps: Lesson[] };

export const action = (): Action => ({ label: '', command: '', output: '', target: 'next' });
export const lesson = (id: string): Lesson => ({ id, title: '', explanation: '', actions: [action()] });
export const sample: Guide = {
  version: 1,
  title: 'Build your first Vite app',
  theme: 'midnight',
  steps: [
    {
      id: 'pick',
      title: 'Choose a framework',
      explanation: 'Pick a starter template to see how the setup command changes.',
      actions: [
        {
          label: 'React',
          command: 'npm create vite@latest my-app -- --template react',
          output: 'Scaffolding project in my-app…',
          target: 'react',
        },
        {
          label: 'Vue',
          command: 'npm create vite@latest my-app -- --template vue',
          output: 'Scaffolding project in my-app…',
          target: 'vue',
        },
      ],
    },
    {
      id: 'react',
      title: 'Explore the React starter',
      explanation: 'Find the component that renders the home page.',
      actions: [
        {
          label: '',
          command: 'ls my-app/src',
          output: 'App.css   App.jsx   assets   index.css   main.jsx',
          target: 'end',
        },
      ],
    },
    {
      id: 'vue',
      title: 'Explore the Vue starter',
      explanation: 'Find the root component and its entry point.',
      actions: [
        {
          label: '',
          command: 'ls my-app/src',
          output: 'App.vue   assets   components   main.js   style.css',
          target: 'next',
        },
      ],
    },
  ],
};
export function fromScene(scene: Scene): Guide {
  validate(scene);
  const steps: Lesson[] = [];
  for (const line of scene.lines) {
    if (line.type === 'pause') continue;
    if (line.type === 'cmd' || !steps.length) {
      const step = lesson('s' + steps.length);
      step.title = line.type === 'cmd' ? strip(line.text).slice(0, 100) : 'Introduction';
      steps.push(step);
    }
    const current = steps[steps.length - 1].actions[0];
    if (line.type === 'cmd') current.command = strip(line.text);
    else
      current.output +=
        (current.output ? '\n' : '') + strip(line.text) + (line.type === 'progress' ? '%' : '');
  }
  return { version: 1, title: scene.title || 'Quickstart', theme: scene.theme, steps };
}

export function destination(g: Guide, i: number, a: Action) {
  return a.target === 'end'
    ? g.steps.length
    : a.target === 'next'
      ? i + 1
      : g.steps.findIndex((s) => s.id === a.target);
}

export function check(g: Guide) {
  const text = (v: unknown, max: number) => typeof v === 'string' && v.length <= max && strip(v) === v;
  if (
    !g ||
    g.version !== 1 ||
    !text(g.title, 120) ||
    typeof g.theme !== 'string' ||
    !Object.hasOwn(themes, g.theme) ||
    !Array.isArray(g.steps) ||
    !g.steps.length ||
    g.steps.length > 200
  )
    throw Error('Choose a Quickstart project with 1–200 steps.');
  const keys = new Set(['next', 'end']);
  for (const s of g.steps) {
    if (
      !s ||
      typeof s.id !== 'string' ||
      !/^[a-zA-Z0-9_-]{1,60}$/.test(s.id) ||
      keys.has(s.id) ||
      !text(s.title, 120) ||
      !text(s.explanation, 2000) ||
      !Array.isArray(s.actions) ||
      !s.actions.length ||
      s.actions.length > 4
    )
      throw Error('Invalid step or choice list.');
    keys.add(s.id);
    for (const a of s.actions)
      if (
        !a ||
        !text(a.label, 60) ||
        !text(a.command, 32768) ||
        !text(a.output, 65536) ||
        typeof a.target !== 'string' ||
        a.target.length > 60
      )
        throw Error('Check the command, choice label and output lengths.');
  }
  if (JSON.stringify(g).length > 200000)
    throw Error('Shorten this project to under 200,000 characters.');
  return g;
}

export function issue(g: Guide) {
  try {
    check(g);
  } catch (e) {
    return (e as Error).message;
  }
  if (!g.title.trim()) return 'Give your Quickstart a title.';
  const reached = new Set([0]);
  for (const [i, s] of g.steps.entries()) {
    const prefix = 'Step ' + (i + 1) + ' · ';
    if (!reached.has(i)) return prefix + 'No path leads here. Change an earlier destination.';
    if (!s.title.trim()) return prefix + 'Enter a step title.';
    const labels = new Set<string>();
    for (const a of s.actions) {
      const label = a.label.trim().toLowerCase();
      if (s.actions.length > 1 && (!label || labels.has(label)))
        return prefix + 'Give each choice a distinct label.';
      labels.add(label);
      if (!a.command.trim() && !a.output.trim() && !s.explanation.trim())
        return prefix + 'Add a command, explanation or sample output.';
      const target = destination(g, i, a);
      if (target <= i) return prefix + 'Choose a later destination or Finish.';
      reached.add(target);
    }
  }
  return '';
}

export function encode(g: Guide) {
  const bytes = new TextEncoder().encode(JSON.stringify(check(g)));
  if (bytes.length > 5700) return '';
  return btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
}
export function decode(fragment: string): Guide {
  if (!fragment || fragment.length > 7600) throw Error('Invalid link.');
  const bytes = Uint8Array.from(atob(fragment.replaceAll('-', '+').replaceAll('_', '/')), (c) =>
    c.charCodeAt(0),
  );
  const g = check(JSON.parse(new TextDecoder().decode(bytes)));
  if (issue(g)) throw Error('Incomplete Quickstart.');
  return g;
}
