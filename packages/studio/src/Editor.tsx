import { useState, useRef, useEffect, type ReactNode } from 'react';
import {
  Undo2,
  Redo2,
  FolderOpen,
  Download,
  Plus,
  ClipboardPaste,
  GripVertical,
  Ellipsis,
  X,
  ArrowUp,
  ArrowDown,
  Copy,
  Trash2,
  Highlighter,
  FileText,
  SlidersHorizontal,
  Clock3,
  BookOpen,
  ChevronsLeftRight,
} from 'lucide-react';
import { sample, type Scene, type Step, validate } from '@svgwire/renderer/scene';
import { design } from '@svgwire/core/design';
import { examples } from '@svgwire/core/examples';
import { Importer } from './Importer';
import { Looks } from './Looks';
import { Player } from './Player';
import { Export } from './Export';
import './editor.css';

const types = {
  cmd: 'Command',
  out: 'Output',
  ok: 'Success',
  pause: 'Pause (ms)',
  progress: 'Progress %',
  note: 'Note',
};
const key = 'svgwire:studio:';
function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      className="studio-dialog"
      ref={dialog}
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
      aria-label={title}
    >
      <div className="inside">
        <div className="row modal-head">
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function Editor() {
  const [fromKit, setFromKit] = useState(false);
  const [scene, setScene] = useState(sample);
  const [panel, setPanel] = useState('Script'),
    [modal, open] = useState(''),
    [initialRepo, setRepo] = useState('');
  const [project, setProject] = useState(''),
    [saved, setSaved] = useState(''),
    [projects, setProjects] = useState<{ id: string; title: string }[]>([]);
  const [menu, setMenu] = useState<number | null>(null),
    [split, resize] = useState(41);
  const before = useRef<Scene[]>([]),
    after = useRef<Scene[]>([]),
    drag = useRef(-1),
    block = useRef<HTMLDivElement>(null);
  const last = useRef({ key: '', time: 0 });
  const d = design(scene.design);
  function blank() {
    activate({ ...sample, title: 'Untitled', lines: [{ type: 'cmd', text: '' }] });
    requestAnimationFrame(() => document.getElementById('line-0')?.focus());
  }
  function edit(change: Partial<Scene>, merge = '') {
    const now = Date.now();
    if (!merge || merge !== last.current.key || now - last.current.time > 650)
      before.current = [...before.current.slice(-49), scene];
    last.current = { key: merge, time: now };
    after.current = [];
    setScene({ ...scene, ...change });
    setSaved('Saving…');
  }
  function travel(forward: boolean) {
    const from = forward ? after : before,
      to = forward ? before : after;
    const next = from.current.pop();
    if (next) {
      to.current.push(scene);
      last.current.key = '';
      setScene(next);
      setMenu(null);
    }
  }
  function activate(s: Scene, id = crypto.randomUUID() as string) {
    setScene(s);
    setProject(id);
    before.current = [];
    after.current = [];
    last.current.key = '';
    open('');
    setPanel('Script');
    setMenu(null);
  }
  function read(id: string) {
    const raw = localStorage.getItem(key + id);
    if (!raw) throw Error('Missing draft');
    const data = JSON.parse(raw);
    // Incomplete edits can be reopened while export still requires a valid scene.
    validate({ ...data, lines: [{ type: 'cmd', text: 'draft' }] });
    if (
      !Array.isArray(data.lines) ||
      data.lines.some((l: Step) => !l || !Object.hasOwn(types, l.type) || typeof l.text !== 'string')
    )
      throw Error('Invalid draft');
    return data as Scene;
  }
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const example = examples.find((x) => x.id === params.get('example'));
    try {
      const active = localStorage.getItem('svgwire:current');
      if (example) activate(example.scene);
      else if (params.has('draft')) {
        const data = sessionStorage.getItem('wire-draft');
        if (data) {
          activate(validate(JSON.parse(data)));
          setFromKit(params.has('kit'));
          sessionStorage.removeItem('wire-draft');
        } else activate(active ? read(active) : sample, active || undefined);
      } else activate(active ? read(active) : sample, active || undefined);
    } catch {
      activate(example?.scene || sample);
      setSaved('Check browser storage');
    }
    if (params.has('import') || params.has('repo')) {
      try {
        setRepo(params.has('import') ? sessionStorage.getItem('import-repo') || '' : '');
        sessionStorage.removeItem('import-repo');
      } catch {}
      open('Import');
    }
    if (params.has('draft') || params.has('import') || example)
      window.history.replaceState(null, '', '/studio');
  }, []);
  useEffect(() => {
    if (!project) return;
    try {
      localStorage.setItem(key + project, JSON.stringify(scene));
      localStorage.setItem('svgwire:current', project);
      setSaved('Saved on this device');
    } catch {
      setSaved('Not saved · Download JSON');
    }
  }, [scene, project]);
  function browse() {
    const list: { id: string; title: string }[] = [];
    try {
      for (const k of Object.keys(localStorage).filter((k) => k.startsWith(key))) {
        const id = k.slice(key.length);
        try {
          list.push({ id, title: read(id).title || 'Untitled' });
        } catch {}
      }
    } catch {}
    setProjects(list);
    open('Projects');
  }
  function line(i: number, step: Step, merge = false) {
    const lines = scene.lines.slice();
    lines[i] = step;
    edit({ lines }, merge ? 'line' + i : '');
  }
  function move(i: number, j: number) {
    if (i === j || i < 0 || j < 0 || j >= scene.lines.length) return;
    const lines = scene.lines.slice();
    lines.splice(j, 0, ...lines.splice(i, 1));
    edit({ lines });
    setMenu(null);
  }
  function add(i: number, step: Step) {
    if (scene.lines.length >= 200) return;
    const lines = scene.lines.slice();
    lines.splice(i, 0, step);
    edit({ lines });
    setMenu(null);
    requestAnimationFrame(() => document.getElementById('line-' + i)?.focus());
  }
  useEffect(() => {
    function shortcuts(e: KeyboardEvent) {
      if (modal) return;
      if (e.key === 'Escape') setMenu(null);
      if (!e.metaKey && !e.ctrlKey) return;
      const k = e.key.toLowerCase();
      if (k === 'z' || k === 'y') {
        e.preventDefault();
        travel(k === 'y' || e.shiftKey);
      }
      if (k === 'enter') {
        e.preventDefault();
        add(scene.lines.length, { type: 'out', text: '' });
      }
      if (k === 's') {
        e.preventDefault();
        open('Export');
      }
    }
    document.addEventListener('keydown', shortcuts);
    return () => document.removeEventListener('keydown', shortcuts);
  });
  const close = () => {
    open('');
    setRepo('');
  };
  const buttons = [
    ['Script', FileText],
    ['Appearance', SlidersHorizontal],
    ['Timing', Clock3],
  ] as const;
  return (
    <div className="editor" onClick={() => setMenu(null)}>
      {fromKit && <button className="outline" onClick={() => {
        try {
          sessionStorage.setItem('wire-kit-edit',JSON.stringify(validate(scene)));
          location.assign('/launch-kit?resume');
        } catch(e) {setSaved(e instanceof Error ? e.message : 'Could not return to kit')}
      }}>← Apply changes to Launch Kit</button>}
      <div className="row projectbar">
        <div className="row project-name">
          <h1>Studio</h1>
          <span>/</span>
          <input
            aria-label="Project title"
            maxLength={80}
            value={scene.title}
            placeholder="Untitled"
            onChange={(e) => edit({ title: e.target.value }, 'title')}
          />
        </div>
        <span className="save" role="status">{saved}</span>
        <div className="row toolsbar">
          <button
            disabled={!before.current.length}
            title="Undo (Ctrl Z)"
            aria-label="Undo"
            onClick={() => travel(false)}
          >
            <Undo2 />
          </button>
          <button
            disabled={!after.current.length}
            title="Redo (Ctrl Shift Z)"
            aria-label="Redo"
            onClick={() => travel(true)}
          >
            <Redo2 />
          </button>
          <button onClick={browse}>
            <FolderOpen />
            Projects
          </button>
          <button className="outline" onClick={() => open('Import')}>
            <ClipboardPaste />
            Import
          </button>
          <button className="main" onClick={() => open('Export')}>
            <Download />
            Export
          </button>
        </div>
      </div>
      <div className="bench" ref={block} style={{ gridTemplateColumns: split + '% 14px minmax(0,1fr)' }}>
        <section className="controls">
          <div className="row tabs">
            {buttons.map(([name, Icon]) => (
              <button key={name} aria-pressed={panel === name} onClick={() => setPanel(name)}>
                <Icon />
                {name}
              </button>
            ))}
          </div>
          {panel === 'Script' ? (
            <div className="script">
              <div className="row script-title">
                <h2>Steps</h2>
                <button onClick={blank}>Start blank</button>
                <button onClick={() => open('Examples')}>Examples</button>
              </div>
              <p>
                Edit the steps below or{' '}
                <button className="link" onClick={() => open('Import')}>
                  paste a transcript
                </button>
                . Commands are never executed.
              </p>
              {scene.lines.map((l, i) => (
                <div
                  className="line"
                  key={i}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.currentTarget.classList.add('target');
                  }}
                  onDragLeave={(e) => e.currentTarget.classList.remove('target')}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.currentTarget.classList.remove('target');
                    move(drag.current, i);
                  }}
                >
                  <div className="row">
                    <span
                      draggable
                      title="Drag to reorder"
                      className="grip"
                      onDragStart={(e) => {
                        drag.current = i;
                        e.dataTransfer.setData('text/plain', String(i + 1));
                      }}
                      onDragEnd={() => (drag.current = -1)}
                    >
                      <GripVertical />
                    </span>
                    <select
                      aria-label={'Type ' + (i + 1)}
                      value={l.type}
                      onChange={(e) => {
                        const type = e.target.value as Step['type'];
                        line(i, {
                          type,
                          text: type === 'pause' ? '500' : type === 'progress' ? '100' : l.text,
                        });
                      }}
                    >
                      {Object.entries(types).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                    <button
                      title="Highlight line"
                      aria-label={'Highlight step ' + (i + 1)}
                      aria-pressed={!!l.emphasis}
                      disabled={l.type === 'pause'}
                      onClick={() => line(i, { ...l, emphasis: !l.emphasis })}
                    >
                      <Highlighter />
                    </button>
                    <button
                      aria-expanded={menu === i}
                      aria-label={'Step options ' + (i + 1)}
                      onClick={(e) => {
                        e.stopPropagation();
                        setMenu(menu === i ? null : i);
                      }}
                    >
                      <Ellipsis />
                    </button>
                    {menu === i && (
                      <div className="more">
                        <button disabled={!i} onClick={() => move(i, i - 1)}>
                          <ArrowUp />
                          Move up
                        </button>
                        <button disabled={i === scene.lines.length - 1} onClick={() => move(i, i + 1)}>
                          <ArrowDown />
                          Move down
                        </button>
                        <button
                          disabled={scene.lines.length >= 200}
                          onClick={() => add(i + 1, { ...l })}
                        >
                          <Copy />
                          Duplicate
                        </button>
                        <button onClick={() => edit({ lines: scene.lines.filter((_, j) => i !== j) })}>
                          <Trash2 />
                          Remove step
                        </button>
                      </div>
                    )}
                  </div>
                  <input
                    id={'line-' + i}
                    aria-label={'Step ' + (i + 1)}
                    value={l.text}
                    spellCheck="false"
                    placeholder={types[l.type]}
                    onChange={(e) => line(i, { ...l, text: e.target.value }, true)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !e.nativeEvent.isComposing) {
                        e.preventDefault();
                        add(i + 1, { type: l.type === 'cmd' ? 'out' : 'cmd', text: '' });
                      }
                    }}
                  />
                </div>
              ))}
              <button
                className="outline add"
                disabled={scene.lines.length >= 200}
                onClick={() => add(scene.lines.length, { type: 'out', text: '' })}
              >
                <Plus /> Add step
              </button>
            </div>
          ) : panel === 'Appearance' ? (
            <Looks scene={scene} edit={edit} />
          ) : (
            <div className="timing">
              <h2>Playback</h2>
              <label>
                Typing speed · {scene.speed} characters/sec
                <input
                  type="range"
                  min={5}
                  max={80}
                  value={scene.speed}
                  onChange={(e) => edit({ speed: +e.target.value }, 'speed')}
                />
              </label>
              <label>
                Delay between lines · {d.delay} ms
                <input
                  type="range"
                  min={0}
                  max={5000}
                  step={50}
                  value={d.delay}
                  onChange={(e) => edit({ design: { ...d, delay: +e.target.value } }, 'delay')}
                />
              </label>
              <label className="row">
                <input
                  type="checkbox"
                  checked={d.loop}
                  onChange={(e) => edit({ design: { ...d, loop: e.target.checked } })}
                />
                Loop preview, SVG and GIF
              </label>
              <label className="row">
                <input
                  type="checkbox"
                  checked={d.autoplay}
                  onChange={(e) => edit({ design: { ...d, autoplay: e.target.checked } })}
                />
                Autoplay when opened in Studio
              </label>
              <p>Choose Pause as a step type for a longer break at a specific point.</p>
            </div>
          )}
          <a className="to-preview" href="#live-preview">Back to preview ↑</a>
        </section>
        <button
          className="divider"
          aria-label="Resize editor"
          title="Drag or use arrow keys to resize"
          onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
          onPointerMove={(e) => {
            if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
            const r = block.current!.getBoundingClientRect();
            resize(Math.max(35, Math.min(57, ((e.clientX - r.left) / r.width) * 100)));
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
              e.preventDefault();
              resize(Math.min(57, Math.max(35, split + (e.key === 'ArrowLeft' ? -2 : 2))));
            }
          }}
        >
          <ChevronsLeftRight />
        </button>
        <section className="monitor" id="live-preview">
          <Player key={project} scene={scene} loop={() => edit({ design: { ...d, loop: !d.loop } })} />
          <div className="row tips">
            <a href="/docs">
              <BookOpen />
              Studio guide
            </a>
            <button onClick={() => open('Shortcuts')}>Keyboard shortcuts</button>
          </div>
        </section>
      </div>
      {modal && (
        <Modal title={modal} close={close}>
          {modal === 'Import' && (
            <div className="wire">
              <Importer
                initialRepo={initialRepo}
                onLoad={(s) => {
                  activate(s);
                  close();
                }}
              />
            </div>
          )}
          {modal === 'Export' && <Export scene={scene} />}
          {modal === 'Examples' &&
            examples.map((e) => (
              <button className="item" key={e.id} onClick={() => activate(e.scene)}>
                {e.scene.title}
                <code>{e.scene.lines[0].text}</code>
              </button>
            ))}
          {modal === 'Projects' && (
            <>
              <p>Drafts are stored in this browser. Save JSON to keep a backup.</p>
              <button className="outline" onClick={blank}>
                <Plus />
                New project
              </button>
              <button
                onClick={() => activate({ ...scene, title: (scene.title + ' copy').slice(0, 80) })}
              >
                Save a copy
              </button>
              {projects.map((p) => (
                <div className="row item" key={p.id}>
                  <button onClick={() => activate(read(p.id), p.id)}>
                    {p.title}
                    {p.id === project ? ' (current)' : ''}
                  </button>
                  <button
                    aria-label={'Delete ' + p.title}
                    onClick={() => {
                      if (confirm('Delete this local project?')) {
                        localStorage.removeItem(key + p.id);
                        if (p.id === project) activate(sample);
                        else browse();
                      }
                    }}
                  >
                    <Trash2 />
                  </button>
                </div>
              ))}
            </>
          )}
          {modal === 'Shortcuts' && (
            <dl>
              {[
                ['Insert next step', 'Enter'],
                ['Undo', 'Ctrl / ⌘ Z'],
                ['Redo', 'Ctrl / ⌘ Shift Z'],
                ['Add step', 'Ctrl / ⌘ Enter'],
                ['Export', 'Ctrl / ⌘ S'],
                ['Play or pause', 'Space'],
                ['Exit full screen', 'Esc'],
              ].map(([label, key]) => (
                <div className="row item" key={label}>
                  <dt>{label}</dt>
                  <dd>{key}</dd>
                </div>
              ))}
            </dl>
          )}
        </Modal>
      )}
    </div>
  );
}
