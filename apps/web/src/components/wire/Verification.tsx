import { useState } from 'react';
const advice = {
  passed:
    'All reviewed steps passed. Check the artifact and input fingerprints before relying on this result.',
  changed: 'The assertions passed but output changed. Review the difference before updating the sample.',
  failed: 'Check the first failing step against this release. Keep the last working demo.',
  blocked: 'Resolve the runner or approval issue before retrying. Keep the last working demo.',
};
type Status = keyof typeof advice;
type Report = {
  project: string;
  status: Status;
  source: string;
  evidence: {
    version: number;
    owner: string;
    runner: string;
    environment: string;
    artifact: string;
    approval: string;
  };
  steps: {
    id: string;
    status: Status | 'skipped';
    exit?: number;
    elapsedMs: number;
    reason?: string;
    previous?: string;
    observed?: string;
  }[];
};
function parse(text: string): Report {
  const data: Report = JSON.parse(text);
  const valid = (s: unknown) => typeof s === 'string' && s.length > 0 && s.length < 128;
  const evidence = data?.evidence;
  if (
    !valid(data?.project) ||
    !valid(data.status) ||
    !Object.hasOwn(advice, data.status) ||
    evidence?.version !== 1 ||
    !['docker', 'node-version'].includes(evidence.runner) ||
    ![evidence.owner, evidence.artifact, evidence.environment, evidence.approval, data.source].every(
      valid,
    ) ||
    !Array.isArray(data.steps) ||
    !data.steps.length ||
    data.steps.length > 10 ||
    data.steps.some(
      (s) =>
        !valid(s?.id) ||
        !valid(s.status) ||
        (s.status !== 'skipped' && !Object.hasOwn(advice, s.status)) ||
        (s.status !== 'skipped' && !Number.isFinite(s.elapsedMs)) ||
        (s.exit != null && !Number.isInteger(s.exit)) ||
        [s.reason, s.previous, s.observed].some((v) => v != null && typeof v !== 'string'),
    )
  )
    throw Error();
  return data;
}
export function Verification() {
  const [report, set] = useState<Report>(),
    [error, warn] = useState('');
  async function load(file: File) {
    warn('');
    set(undefined);
    try {
      if (file.size > 524288) throw Error();
      set(parse(await file.text()));
    } catch {
      warn('Choose a project verification report under 512 KiB from svgwire verify --json.');
    }
  }
  return (
    <section className="experience">
      <div className="actions">
        <label className="secondary" style={{ cursor: 'pointer', position: 'relative' }}>
          Open CLI report
          <input
            aria-label="Open CLI report"
            style={{ position: 'absolute', inset: 0, width: '100%', opacity: 0, cursor: 'pointer' }}
            type="file"
            accept=".json"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) void load(f);
            }}
          />
        </label>
        <a href="https://github.com/ayaz07-S/svgwire/tree/main/apps/cli#project-verification">
          How to run a check ↗
        </a>
      </div>
      <p className="hint">
        Reports stay in this tab. SVGWire displays the file without authenticating its origin.
      </p>
      {error && <p role="alert">{error}</p>}
      {report && (
        <div className="logs" aria-live="polite">
          <span>
            Imported report · {report.project} · {report.status}
          </span>
          <p>
            Owner {report.evidence.owner} · {report.evidence.runner} / {report.evidence.environment}
          </p>
          <hr style={{ margin: '18px 0' }} />
          {report.steps.map((s, i) => (
            <div key={i}>
              <span
                className={
                  s.status === 'passed'
                    ? 'good'
                    : s.status === 'failed' || s.status === 'blocked'
                      ? 'bad'
                      : ''
                }
              >
                {s.id} · {s.status}
                {s.exit != null ? ' · exit ' + s.exit : ''}
                {s.elapsedMs != null ? ' · ' + s.elapsedMs + ' ms' : ''}
              </span>
              {s.reason && <span>{s.reason}</span>}
              {s.status === 'changed' && (
                <>
                  <span>− {s.previous}</span>
                  <span>+ {s.observed}</span>
                </>
              )}
            </div>
          ))}
          <details>
            <summary>Run fingerprints</summary>
            <span>Artifact · {report.evidence.artifact}</span>
            <span>Journey · {report.source}</span>
            <span>Approval · {report.evidence.approval}</span>
          </details>
          <p>{advice[report.status]}</p>
          <button className="secondary" style={{ marginTop: 16 }} onClick={() => set(undefined)}>
            Close report
          </button>
        </div>
      )}
    </section>
  );
}
