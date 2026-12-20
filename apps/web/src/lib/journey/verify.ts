import { compareBlock } from '@svgwire/core/blocks';
import { sample, render, type Scene } from '@svgwire/renderer/scene';

export const journey = {
  id: 'first-record',
  steps: [
    { id: 'init', command: sample.lines[0].text, expected: 'Sample database ready' },
    { id: 'read', command: sample.lines[2].text, expected: 'sample-001' },
  ],
};
type Result = { status: number | null; output: string; error: string };
export function rehearse(run: (command: string) => Result) {
  const steps = [];
  const scene: Scene = { ...sample, lines: [] };
  for (const step of journey.steps) {
    const result = run(step.command);
    const passed = result.status === 0 && result.output.includes(step.expected);
    steps.push({
      ...step,
      passed,
      output: passed ? result.output : result.error || 'Expected output missing',
    });
    if (!passed) return { status: 'failed', steps } as const;
    scene.lines.push(
      { type: 'cmd', text: step.command },
      { type: step.id === 'init' ? 'ok' : 'out', text: result.output },
    );
  }
  const svg = render(scene);
  const markdown = ['```bash', ...steps.map((s) => s.command), '```'].join('\n');
  return { status: svg === render(sample) ? 'unchanged' : 'changed', steps, svg, markdown } as const;
}

export function propose(readme: string, approvedSvg: string, run: ReturnType<typeof rehearse>) {
  if (run.status === 'failed') return null;
  const { candidate: next } = compareBlock(readme, journey.id, run.markdown);
  return next === readme && run.svg === approvedSvg ? null : { readme: next, svg: run.svg };
}
