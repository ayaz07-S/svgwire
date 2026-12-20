import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  ArrowDown,
  Trash2,
  Plus,
  Download,
  Share2,
  RotateCcw,
  Copy,
  Terminal,
  Files,
} from 'lucide-react';
import {
  action,
  check,
  encode,
  fromScene,
  issue,
  lesson,
  sample,
  type Guide,
  type Lesson,
  type Action,
} from '@svgwire/quickstart/model';
import { player } from '@svgwire/quickstart/player';
import { themes } from '@svgwire/core/design';
import { terminal, download, render } from '@svgwire/renderer/scene';
import '../../styles/quickstart.css';

const key = 'svgwire:quickstart:1';
function previewSvg(g: Guide) {
  const first = g.steps[0];
  return render(
    {
      version: 2,
      title: g.title.slice(0, 80),
      theme: g.theme,
      speed: 28,
      lines: [
        { type: 'note', text: 'Simulation · ' + first.title.replace(/[\r\n]/g, ' ') },
        ...first.actions.map((a) => ({
          type: 'cmd' as const,
          text: (a.command || a.label || first.explanation || first.title)
            .replace(/[\r\n]/g, ' ')
            .slice(0, 200),
        })),
        { type: 'out', text: 'Open the interactive Quickstart →' },
      ],
    },
    false,
  );
}
function err(e: unknown) {
  return e instanceof Error ? e.message : 'Could not open this file.';
}
export function Builder() {
  const [previewOnly, switchView] = useState(false);
  const [g, set] = useState(sample),
    [index, focus] = useState(0),
    [choice, pick] = useState(0);
  const [status, notice] = useState(''),
    [ready, activate] = useState(false),
    [revision, refresh] = useState(0);
  const [mode, show] = useState(''),
    [feedback, say] = useState(''),
    [transcript, paste] = useState('');
  const dialog = useRef<HTMLDialogElement>(null),
    box = useRef<HTMLTextAreaElement>(null);
  const step = g.steps[index],
    a = step.actions[choice];
  useEffect(() => {
    const item = document.querySelector<HTMLElement>('.qsteps [aria-current]');
    if (item) {
      const list = item.parentElement!;
      list.scrollLeft = item.offsetLeft;
      if (
        item.offsetTop + item.offsetHeight > list.scrollTop + list.clientHeight ||
        item.offsetTop < list.scrollTop
      )
        list.scrollTop = item.offsetTop;
    }
  }, [index]);
  const problem = issue(g);
  let html = '',
    token = '';
  try {
    html = player(g, index, '', 'System', choice);
    if (!problem && mode) token = encode(g);
  } catch {}
  const url = token ? location.origin + '/play#' + token : '';
  const share =
    mode === 'Embed'
      ? '<iframe title="Interactive Quickstart" src="' +
        url +
        '" width="100%" height="560" allow="clipboard-write" loading="lazy"></iframe>'
      : mode === 'GitHub'
        ? '[![Try the interactive Quickstart](./quickstart.svg)](' + url + ')'
        : url;

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(key);
      if (saved && saved !== JSON.stringify(sample)) set(check(JSON.parse(saved)));
      if (new URLSearchParams(location.search).has('scene')) {
        const incoming = sessionStorage.getItem('wire-quickstart-scene');
        if (incoming) {
          const next = fromScene(JSON.parse(incoming));
          if (!saved || saved === JSON.stringify(sample) || confirm('Replace this tab’s Quickstart draft with the imported demo?'))
            set(check(next));
          sessionStorage.removeItem('wire-quickstart-scene');
        }
        history.replaceState(null, '', '/quickstart');
      }
    } catch (e) {
      notice(err(e));
    }
    activate(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      sessionStorage.setItem(key, JSON.stringify(g));
      notice('Saved in this tab');
    } catch {
      notice('Storage unavailable · Save JSON to keep your edits');
    }
  }, [ready, g]);
  function open(name: string) {
    show(name);
    say('');
    dialog.current?.showModal();
  }
  function go(i: number) {
    focus(i);
    pick(0);
    refresh((x) => x + 1);
  }
  function replace(next: Guide) {
    check(next);
    if (g !== sample && !confirm('Replace this draft? Save JSON first if you want to keep it.')) return;
    set(next);
    switchView(false);
    go(0);
    dialog.current?.close();
  }
  function update(changes: Partial<Lesson>) {
    set({ ...g, steps: g.steps.map((s, i) => (i === index ? { ...s, ...changes } : s)) });
  }
  function change(changes: Partial<Action>) {
    update({ actions: step.actions.map((x, i) => (i === choice ? { ...x, ...changes } : x)) });
  }
  function move(by: number) {
    const steps = [...g.steps];
    steps.splice(index, 1);
    steps.splice(index + by, 0, step);
    set({ ...g, steps });
    go(index + by);
  }
  function add(copy = false) {
    const id = crypto.randomUUID?.() ?? 's' + Date.now();
    const added = copy ? { ...step, id, title: ('Copy of ' + step.title).slice(0, 120) } : lesson(id);
    const steps = [...g.steps];
    const pos = copy ? index + 1 : steps.length;
    steps.splice(pos, 0, added);
    set({ ...g, steps });
    go(pos);
  }
  function remove() {
    if (!confirm('Remove this step? Choices that pointed here will use the next step.')) return;
    const steps = g.steps
      .filter((s) => s !== step)
      .map((s) => ({
        ...s,
        actions: s.actions.map((x) => (x.target === step.id ? { ...x, target: 'next' } : x)),
      }));
    set({ ...g, steps });
    go(Math.min(index, steps.length - 1));
  }
  async function load(file?: File) {
    if (!file) return;
    try {
      if (file.size > 1000000) throw Error('Choose a JSON project under 1 MB.');
      const data = JSON.parse(await file.text());
      replace(data?.version === 2 ? fromScene(data) : check(data));
    } catch (e) {
      say(err(e));
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(share);
      say('Copied ' + mode.toLowerCase());
    } catch {
      box.current?.select();
      say('Copy the selected text manually.');
    }
  }
  function save(name: string, data: string, type: string) {
    download(name, new Blob([data], { type }));
  }
  return (
    <div className="qb">
      <div className="qrow qbar">
        <div>
          <h1>Quickstart Builder</h1>
          <p>Turn commands into a tutorial people can try in their browser.</p>
        </div>
        <div className="qrow">
          <button onClick={() => open('Import')}>New or import</button>
          <button
            onClick={() => save('quickstart.json', JSON.stringify(g, null, 2), 'application/json')}
          >
            <Download /> Save JSON
          </button>
          <button className="qprimary" onClick={() => open('Link')}>
            <Share2 /> Share &amp; export
          </button>
        </div>
      </div>
      <div className="qproject qrow">
        <label>
          Tutorial name
          <input
            maxLength={120}
            placeholder="Name your tutorial"
            value={g.title}
            onChange={(e) => set({ ...g, title: e.target.value })}
          />
        </label>
        <label>
          Player theme
          <select
            value={g.theme}
            onChange={(e) => set({ ...g, theme: e.target.value as Guide['theme'] })}
          >
            {Object.keys(themes).map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <small>{status}</small>
      </div>
      <div className="qrow qtabs qmobile">
        <button aria-pressed={!previewOnly} onClick={() => switchView(false)}>
          Edit steps
        </button>
        <button aria-pressed={previewOnly} onClick={() => switchView(true)}>
          Preview tutorial
        </button>
      </div>
      <div className="qgrid" data-preview={previewOnly}>
        <aside>
          <div className="qrow qhead">
            <h2>Steps</h2>
            <small>{g.steps.length}</small>
          </div>
          <div className="qsteps">
            {g.steps.map((s, i) => (
              <button key={s.id} aria-current={i === index ? 'step' : undefined} onClick={() => go(i)}>
                <span>{String(i + 1).padStart(2, '0')}</span>
                <div>
                  {s.title || 'Untitled step'}
                  {s.actions.length > 1 && <small>{s.actions.length} choices</small>}
                </div>
              </button>
            ))}
          </div>
          <button className="qadd" disabled={g.steps.length >= 200} onClick={() => add()}>
            <Plus />
            Add step
          </button>
        </aside>
        <section className="qedit">
          <div className="qrow qhead">
            <h2>Step {index + 1}</h2>
            <div className="qrow qtools">
              <button title="Move up" aria-label="Move up" disabled={!index} onClick={() => move(-1)}>
                <ArrowUp />
              </button>
              <button
                title="Move down"
                aria-label="Move down"
                disabled={index === g.steps.length - 1}
                onClick={() => move(1)}
              >
                <ArrowDown />
              </button>
              <button
                title="Duplicate step"
                aria-label="Duplicate step"
                disabled={g.steps.length >= 200}
                onClick={() => add(true)}
              >
                <Files />
              </button>
              <button
                title="Delete step"
                aria-label="Delete step"
                disabled={g.steps.length === 1}
                onClick={remove}
              >
                <Trash2 />
              </button>
            </div>
          </div>
          <label>
            Step title
            <input
              value={step.title}
              maxLength={120}
              placeholder="What will the reader do?"
              onChange={(e) => update({ title: e.target.value })}
            />
          </label>
          <label>
            Explanation
            <textarea
              rows={2}
              maxLength={2000}
              placeholder="Explain why this step matters"
              value={step.explanation}
              onChange={(e) => update({ explanation: e.target.value })}
            />
          </label>
          <div className="qrow qtabs">
            {step.actions.map((x, i) => (
              <button key={i} aria-pressed={i === choice} onClick={() => pick(i)}>
                {step.actions.length === 1 ? 'Step content' : x.label || 'Choice ' + (i + 1)}
              </button>
            ))}
            {step.actions.length < 4 && (
              <button
                onClick={() => {
                  update({ actions: [...step.actions, action()] });
                  pick(step.actions.length);
                }}
              >
                <Plus />
                Add choice
              </button>
            )}
          </div>
          {step.actions.length > 1 && (
            <div className="qrow">
              <label>
                Choice label
                <input
                  maxLength={60}
                  placeholder="e.g. Vue"
                  value={a.label}
                  onChange={(e) => change({ label: e.target.value })}
                />
              </label>
              <button
                title="Remove choice"
                aria-label="Remove choice"
                onClick={() => {
                  update({ actions: step.actions.filter((x) => x !== a) });
                  pick(0);
                }}
              >
                <Trash2 />
              </button>
            </div>
          )}
          <label>
            Command
            <textarea
              className="qcode"
              rows={2}
              maxLength={32768}
              value={a.command}
              placeholder="Enter the command without the $ prompt"
              onChange={(e) => change({ command: e.target.value })}
            />
          </label>
          <label>
            Sample output
            <textarea
              className="qcode"
              rows={2}
              maxLength={65536}
              placeholder="What the reader sees after running the simulation"
              value={a.output}
              onChange={(e) => change({ output: e.target.value })}
            />
          </label>
          <label>
            {step.actions.length === 1 ? 'After this step' : 'After this choice'}
            <select value={a.target} onChange={(e) => change({ target: e.target.value })}>
              <option value="next">Next step{index === g.steps.length - 1 ? ' (finish)' : ''}</option>
              {g.steps.map((s, i) =>
                i > index || s.id === a.target ? (
                  <option disabled={i <= index} key={s.id} value={s.id}>
                    {i + 1}. {s.title || 'Untitled step'}
                  </option>
                ) : null,
              )}
              <option value="end">Finish tutorial</option>
            </select>
          </label>
        </section>
        <section className="qpreview">
          <div className="qrow qhead">
            <h2>
              <Terminal /> Live preview
            </h2>
            <button onClick={() => go(0)}>
              <RotateCcw /> Try from start
            </button>
          </div>
          {html ? (
            <iframe
              key={revision}
              sandbox="allow-scripts"
              allow="clipboard-write"
              title="Quickstart preview"
              srcDoc={html}
            />
          ) : null}
          <p role="status">
            {problem || 'Try each path before sharing. Editing a step restarts its preview.'}
          </p>
        </section>
      </div>
      <dialog
        ref={dialog}
        onClose={() => show('')}
        aria-label={mode === 'Import' ? 'Start a tutorial' : 'Share and export'}
      >
        <div className="qrow qhead">
          <h2>{mode === 'Import' ? 'Start a tutorial' : 'Share & export'}</h2>
          <button onClick={() => dialog.current?.close()}>Close</button>
        </div>
        {mode === 'Import' ? (
          <>
            <div className="qrow">
              <button
                onClick={() =>
                  replace({ version: 1, title: '', theme: g.theme, steps: [lesson('first')] })
                }
              >
                Blank tutorial
              </button>
              <button onClick={() => replace(sample)}>Framework example</button>
            </div>
            <label>
              Open Quickstart or Studio JSON
              <input
                type="file"
                accept=".json"
                onChange={(e) => {
                  load(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
            <label>
              Paste a terminal transcript
              <textarea
                className="qcode"
                rows={6}
                placeholder={'$ mytool --version\n1.0.0'}
                value={transcript}
                onChange={(e) => paste(e.target.value)}
              />
            </label>
            <p>Start each command with $ followed by a space. Other lines become sample output.</p>
            <button
              className="qprimary"
              disabled={!transcript.trim()}
              onClick={() => {
                try {
                  replace(
                    fromScene({
                      version: 2,
                      title: 'Quickstart',
                      theme: g.theme,
                      speed: 28,
                      lines: terminal(transcript),
                    }),
                  );
                } catch (e) {
                  say(err(e));
                }
              }}
            >
              Create from transcript
            </button>
          </>
        ) : problem ? (
          <p>{problem}</p>
        ) : (
          <>
            <p>
              Review every path for secrets. Anyone with the link can read the entire tutorial, including
              alternate choices. The link contains the data.
            </p>
            <div className="qrow qtabs">
              {['Link', 'Embed', 'GitHub'].map((m) => (
                <button
                  key={m}
                  aria-pressed={mode === m}
                  onClick={() => {
                    show(m);
                    say('');
                  }}
                >
                  {m}
                </button>
              ))}
            </div>
            {url ? (
              <>
                <label>
                  {mode === 'Embed'
                    ? 'HTML for your docs'
                    : mode === 'GitHub'
                      ? 'README Markdown'
                      : 'Player link'}
                  <textarea ref={box} rows={3} readOnly value={share} />
                </label>
                {mode === 'GitHub' && (
                  <p>
                    Save quickstart.svg beside your README, then paste the Markdown. The image opens your
                    interactive tutorial.
                  </p>
                )}
                <div className="qrow">
                  <button className="qprimary" onClick={copy}>
                    <Copy /> Copy {mode}
                  </button>
                  {mode === 'GitHub' ? (
                    <button onClick={() => download('quickstart.svg', previewSvg(g))}>
                      Download SVG
                    </button>
                  ) : (
                    <a target="_blank" rel="noreferrer" href={url}>
                      Open player ↗
                    </a>
                  )}
                </div>
              </>
            ) : (
              <p>
                This tutorial is too large for a link. Download the standalone HTML and host it on your
                site.
              </p>
            )}
            <hr />
            <button onClick={() => save('quickstart.html', player(g), 'text/html')}>
              <Download /> Download standalone HTML
            </button>
            <p>Works offline. Includes a readable transcript without JavaScript.</p>
          </>
        )}
        <p role="status">{feedback}</p>
      </dialog>
    </div>
  );
}
