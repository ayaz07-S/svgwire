import { useState } from 'react';
import reports from '../../lib/journey/replays.json';
export function Autopilot() {
  const [mode, setMode] = useState<keyof typeof reports>('removed');
  const report = reports[mode];
  return (
    <div className="experience">
      <div className="actions">
        {(['baseline', 'changed', 'removed'] as const).map((k, i) => (
          <button key={k} aria-pressed={k === mode} className="secondary" onClick={() => setMode(k)}>
            {['Baseline', 'New output', 'Removed command'][i]}
          </button>
        ))}
      </div>
      <div className="logs" aria-live="polite">
        {report.steps.map((s) => (
          <div key={s.id}>
            <code>$ {s.command}</code>
            <span className={s.passed ? 'good' : 'bad'}>
              {s.passed ? '✓' : '×'} {s.output}
            </span>
          </div>
        ))}
        {mode === 'changed' && <del>Previous output: {reports.baseline.steps[1].output}</del>}
        <p>
          {report.status === 'failed'
            ? 'Check failed. Keep the approved demo and review the read command.'
            : report.status === 'changed'
              ? 'Output changed. Review the new SVG before publishing.'
              : 'No change. No update needed.'}
        </p>
      </div>
      <p className="hint">Local fixture replay · ExampleDB · no live GitHub connection</p>
    </div>
  );
}
export function Playground() {
  const [branch, setBranch] = useState(''),
    [done, setDone] = useState(false),
    [status, setStatus] = useState('');
  const steps = reports.baseline.steps;
  const cmd = branch === 'record' ? steps[1].command : 'exampledb list';
  return (
    <div className="experience">
      <div className="logs" aria-live="polite">
        <small>ExampleDB / Simulation</small>
        <div>
          <code>$ {steps[0].command}</code>
          <span className="good">✓ {steps[0].output}</span>
        </div>
        {branch && (
          <div>
            <code>$ {cmd}</code>
            {done && (
              <span className="good">
                {branch === 'record' ? steps[1].output : 'sample-001   sample-002   sample-003'}
              </span>
            )}
          </div>
        )}
        <p>
          {!branch
            ? 'What would you like to explore?'
            : done
              ? 'Walkthrough complete. Try another path or edit the example.'
              : 'Run this simulated query to see its output.'}
        </p>
      </div>
      <div className="actions">
        {!branch ? (
          <>
            <button className="primary" onClick={() => setBranch('record')}>
              Read a record
            </button>
            <button className="secondary" onClick={() => setBranch('list')}>
              List all IDs
            </button>
          </>
        ) : (
          <>
            {done ? (
              <a className="primary" href="/studio">
                Open Studio ↗
              </a>
            ) : (
              <button className="primary" onClick={() => setDone(true)}>
                Run simulation
              </button>
            )}
            <button
              className="secondary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(cmd);
                  setStatus('Copied');
                } catch {
                  setStatus(cmd);
                }
              }}
            >
              Copy command
            </button>
            <button
              className="plain"
              onClick={() => {
                setDone(false);
                setBranch('');
                setStatus('');
              }}
            >
              Reset
            </button>
          </>
        )}
        <span role="status">{status}</span>
      </div>
    </div>
  );
}
