import { sample, type Scene } from './scene.ts';

export const examples: { id: string; scene: Scene }[] = [
  { id: 'first-record', scene: sample },
  {
    id: 'build',
    scene: {
      version: 2,
      title: 'Build a project',
      speed: 22,
      theme: 'paper',
      lines: [
        { type: 'cmd', text: 'npm run build' },
        { type: 'out', text: 'Compiling assets…' },
        { type: 'progress', text: '100' },
        { type: 'ok', text: 'Build complete' },
      ],
    },
  },
  {
    id: 'tests',
    scene: {
      version: 2,
      title: 'Run a test suite',
      speed: 20,
      theme: 'dracula',
      lines: [
        { type: 'cmd', text: 'npm test' },
        { type: 'out', text: 'Checking README examples…' },
        { type: 'pause', text: '600' },
        { type: 'ok', text: '3 passed, 0 failed' },
      ],
    },
  },
];
