import { useState, useMemo, useEffect } from 'react';
import { sample, validate, terminal, type Scene } from '@svgwire/renderer/scene';
import { analyze, readRepo, checkReferences } from '@svgwire/github/readme';
export function Importer({
  check = false,
  onLoad,
  initialRepo = '',
}: {
  check?: boolean;
  onLoad?: (s: Scene) => void;
  initialRepo?: string;
}) {
  const scene = sample;
  const [text, setText] = useState(''),
    [repo, setRepo] = useState(initialRepo),
    [source, setSource] = useState('');
  const [file, setFile] = useState<Awaited<ReturnType<typeof readRepo>>>();
  const [checks, setChecks] = useState<string[]>([]);

  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const info = useMemo(() => analyze(text), [text]);
  useEffect(() => {
    if (initialRepo) void load(initialRepo);
  }, [initialRepo]);
  function useScene(next: Scene) {
    try {
      validate(next);
      if (onLoad) onLoad(next);
      else {
        sessionStorage.setItem('wire-draft', JSON.stringify(next));
        location.assign('/studio?draft');
      }
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function load(input: string) {
    setBusy(true);
    setError('');
    try {
      const f = await readRepo(input);
      setChecks([]);
      setFile(f);
      setText(f.text);
      setSource(f.repo + ' · README blob ' + f.sha.slice(0, 10));
    } catch (e) {
      setError((e as Error).message + ' You can paste the README below.');
    } finally {
      setBusy(false);
    }
  }
  async function inspect() {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      setChecks(await checkReferences(file.repo, file.path, file.sha, info.links));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="importer">
      <form
        className="repo"
        onSubmit={(e) => {
          e.preventDefault();
          void load(repo);
        }}
      >
        <input
          required
          value={repo}
          onChange={(e) => setRepo(e.target.value)}
          placeholder="github.com/owner/repository"
          aria-label="Public GitHub URL"
        />
        <button disabled={busy}>{busy ? 'Reading…' : 'Import README'}</button>
      </form>
      <p className="hint">
        Public imports contact GitHub. Studio saves drafts locally in this browser. Commands never run
        here.
      </p>
      {!check && (
        <label className="file-load">
          Open a saved project
          <input
            type="file"
            accept=".json,application/json"
            onChange={async (e) => {
              const file = e.currentTarget.files?.[0];
              if (!file) return;
              if (file.size > 524288) {
                setError('Choose a scene JSON smaller than 512 KiB.');
                return;
              }
              try {
                useScene(JSON.parse(await file.text()));
              } catch {
                setError('Choose a valid SVGWire JSON project.');
              }
            }}
          />
        </label>
      )}
      <textarea
        aria-label="Paste README or terminal text"
        maxLength={524288}
        disabled={busy}
        placeholder={check ? 'Paste a README here…' : 'Paste terminal text, a README or scene JSON…'}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setChecks([]);
          setFile(undefined);
          setSource('');
          setError('');
        }}
      />
      {source && <p>{source}</p>}
      {error && <p role="alert">{error}</p>}
      {text && (
        <>
          {info.unclosed && <p role="alert">Unclosed code fence. Check the last example.</p>}
          {(check || info.examples.length > 0) && (
            <p>
              {info.examples.length} shell examples found.{' '}
              {info.examples.length > 40 ? 'Showing the first 40. ' : ''}Review commands before sharing.
            </p>
          )}
          {info.examples.slice(0, 40).map((ex) => (
            <div className="example" key={ex.line}>
              <strong>
                {ex.name} · line {ex.line}
              </strong>
              <pre>{ex.code}</pre>
              <button
                className="secondary"
                onClick={() =>
                  useScene({
                    ...scene,
                    title: ex.name.slice(0, 80),
                    lines: /^\s*\$ /m.test(ex.code)
                      ? terminal(ex.code)
                      : ex.code
                          .split('\n')
                          .map((raw) => ({ type: 'cmd', text: raw.replace(/^\$ /, '') })),
                  })
                }
              >
                {check ? 'Open in Studio' : 'Use example'}
              </button>
            </div>
          ))}
          {!check && (
            <div className="actions">
              <button
                className="secondary"
                onClick={() => useScene({ ...scene, lines: terminal(text) })}
              >
                Use as transcript
              </button>
              <button
                className="secondary"
                onClick={() => {
                  try {
                    useScene(JSON.parse(text));
                  } catch {
                    setError('Invalid scene JSON.');
                  }
                }}
              >
                Load scene JSON
              </button>
            </div>
          )}
          {check && (
            <>
              <p>
                {info.links.length} relative references ·{' '}
                {checks.length ? checks.filter((x) => x === 'Missing').length + ' missing' : 'unchecked'}
              </p>
              {file && info.links.length > 0 && (
                <button className="secondary" disabled={busy} onClick={inspect}>
                  Check against GitHub files
                </button>
              )}
              <br />
              {info.links.slice(0, 40).map((f, i) => (
                <code key={i}>
                  {checks[i] || 'Unknown'} · Line {f.line} · {f.path}
                  <br />
                </code>
              ))}
              <p>
                {text.includes('<!-- svgwire:quickstart')
                  ? 'Quickstart marker detected'
                  : 'No SVGWire Quickstart marker detected.'}{' '}
                Static analysis only.
              </p>
            </>
          )}
        </>
      )}
    </div>
  );
}
