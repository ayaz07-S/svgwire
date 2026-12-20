import { useState, useEffect, useRef } from 'react';
import { themes, fonts } from '@svgwire/core/design';
import { download, validate } from '@svgwire/renderer/scene';
import { github, pasted, example, toScene } from '@svgwire/launch-kit/source';
import {
  asset,
  available,
  createKit,
  getScene,
  ids,
  titles,
  type Kit,
  type Asset,
  type Clip,
} from '@svgwire/launch-kit/assets';
import '../../styles/kit.css';

const sample = createKit(example);
const ready = (k: Kit) => ids.filter((id) => available(k, id));
const options = Object.keys(themes).map((t) => <option key={t}>{t}</option>);
function message(e: unknown) {
  return e instanceof Error ? e.message : 'Could not complete that action.';
}

export function LaunchKit() {
  const [k, set] = useState(sample),
    [active, focus] = useState<Asset>('banner'),
    [selected, select] = useState(ready(sample));
  const [manual, toggle] = useState(false),
    [input, type] = useState(''),
    [ref, revision] = useState(''),
    [text, paste] = useState('');
  const [busy, wait] = useState(''),
    [error, warn] = useState('');
  const [raw, write] = useState<string>();
  const review = useRef<HTMLDialogElement>(null);
  const clip: Clip | undefined =
    active === 'walkthrough'
      ? 'demo'
      : active === 'demo' || active === 'install' || active === 'snippet'
        ? active
        : undefined;
  const scene = clip && k.scenes[clip];
  const choices =
    clip === 'snippet'
      ? k.examples.code
      : clip === 'install'
        ? k.examples.installs.map((x) => x.code)
        : k.examples.examples.map((x) => x.code);
  const included = selected.filter((id) => available(k, id));
  const source = k.source;
  function update(changes: Partial<Kit>) {
    set({ ...k, ...changes });
    warn('');
  }
  function reset(next: Kit) {
    write(undefined);
    set(next);
    focus('banner');
    select(ready(next));
    warn('');
  }
  async function load() {
    wait('Reading README…');
    try {
      reset(createKit(manual ? pasted(text) : await github(input, ref)));
    } catch (e) {
      warn(message(e) + ' Your current kit is unchanged.');
    } finally {
      wait('');
    }
  }
  function edit() {
    if (!clip) return;
    try {
      sessionStorage.setItem('wire-kit', JSON.stringify({ k, active, selected, clip }));
      sessionStorage.setItem('wire-draft', JSON.stringify(validate(getScene(k, clip))));
      location.assign('/studio?draft&kit');
    } catch (e) {
      warn(message(e));
    }
  }
  useEffect(() => {
    if (!new URLSearchParams(location.search).has('resume')) return;
    try {
      const saved = JSON.parse(sessionStorage.getItem('wire-kit') || 'null') as {
        k: Kit;
        active: Asset;
        selected: Asset[];
        clip: Clip;
      };
      const next = validate(JSON.parse(sessionStorage.getItem('wire-kit-edit') || 'null'));
      const original = getScene(saved.k, saved.clip);
      const design = { ...next.design };
      for (const key of ['brand', 'font', 'color'] as const) {
        if (design[key] === original.design?.[key] && !saved.k.scenes[saved.clip].design?.[key])
          delete design[key];
      }
      if (next.theme !== original.theme) saved.k.overrides[saved.clip] = next.theme;
      saved.k.scenes[saved.clip] = { ...next, design };
      set(saved.k);
      focus(saved.active);
      select(saved.selected);
      type(saved.k.source.repo);
      sessionStorage.removeItem('wire-kit-edit');
      sessionStorage.removeItem('wire-kit');
    } catch {
      warn('Could not restore this kit. Your Studio project is still in Projects.');
    }
    history.replaceState(null, '', '/launch-kit');
  }, []);
  async function save(single: boolean) {
    review.current?.close();
    wait('Preparing download…');
    warn('');
    try {
      const { file, bundle } = await import('@svgwire/launch-kit/download');
      if (single) {
        const f = await file(k, active);
        download(f.name, f.blob);
      } else await bundle(k, included);
    } catch (e) {
      warn(message(e));
    } finally {
      wait('');
    }
  }
  let preview = '',
    problem = '';
  const valid = available(k, active);
  if (valid)
    try {
      preview = asset(k, active);
    } catch (e) {
      problem = message(e);
    }
  const format =
    active === 'social' || active === 'snippet'
      ? 'PNG'
      : active === 'report'
        ? 'TXT'
        : active === 'walkthrough'
          ? 'HTML'
          : 'SVG';
  function script(value: string) {
    if (!clip || !scene) return;
    write(value);
    const newScene = toScene(scene.title, value, clip);
    update({ scenes: { ...k.scenes, [clip]: { ...scene, lines: newScene.lines } } });
  }
  return (
    <div className="wrap kit">
      <h1>GitHub Launch Kit</h1>
      <p>Turn your README into matching graphics, terminal demos and a walkthrough.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          load();
        }}
      >
        {manual ? (
          <label>
            README text
            <textarea required rows={5} value={text} onChange={(e) => paste(e.target.value)} />
          </label>
        ) : (
          <>
            <label>
              Public GitHub repository
              <input
                required
                placeholder="https://github.com/owner/project"
                value={input}
                onChange={(e) => type(e.target.value)}
              />
            </label>
            <label>
              Revision (optional)
              <input
                placeholder="Branch, tag or commit"
                value={ref}
                onChange={(e) => revision(e.target.value)}
              />
            </label>
          </>
        )}
        <button disabled={!!busy} className="solid">
          Generate kit →
        </button>
      </form>
      <button className="plain" onClick={() => toggle(!manual)}>
        {manual ? 'Use GitHub instead' : 'Paste README instead'}
      </button>
      <div role="status">{busy || error}</div>
      {!k.name.trim() && (
        <p>
          <a href="#kit-name">Enter a project name</a> to enable ZIP export.
        </p>
      )}
      <section className="kithead">
        <div>
          {source.repo ? (
            <a
              href={'https://github.com/' + source.repo + '/tree/' + source.revision}
              target="_blank"
              rel="noreferrer"
            >
              {source.repo} @ {source.revision.slice(0, 8)} ↗
            </a>
          ) : source.revision === 'Sample' ? (
            'Sample project · Branchline'
          ) : (
            source.revision
          )}
        </div>
        <button
          disabled={!included.length || !!busy || !k.name.trim()}
          className="solid"
          onClick={() => review.current?.showModal()}
        >
          Download ZIP ({included.length}) ↓
        </button>
      </section>
      <div className="kitgrid">
        <aside>
          <h2>Include in ZIP</h2>
          {ids.map((id) => (
            <div className="pick" key={id} data-active={active === id}>
              <input
                type="checkbox"
                aria-label={'Include ' + titles[id]}
                disabled={!available(k, id)}
                checked={included.includes(id)}
                onChange={(e) =>
                  select(e.target.checked ? [...selected, id] : selected.filter((x) => x !== id))
                }
              />
              <button
                onClick={() => {
                  write(undefined);
                  focus(id);
                }}
                aria-pressed={active === id}
              >
                {titles[id]}
                {!available(k, id) && <small> + Add</small>}
              </button>
            </div>
          ))}
        </aside>
        <section className="kitmain">
          <div className="kitrow">
            <h2>{titles[active]}</h2>
            <button className="plain" disabled={!preview || !!busy} onClick={() => save(true)}>
              Download {format} ↓
            </button>
          </div>
          <div className="proof">
            {!preview ? (
              <p>{problem || 'Add content below to preview this asset, then select it for the ZIP.'}</p>
            ) : active === 'report' ? (
              <pre>
                {preview.split(/(https:\/\/github\.com\/[^\s]+#L\d+)/g).map((part, i) =>
                  i % 2 ? (
                    <a key={i} href={part} target="_blank" rel="noreferrer">
                      {part}
                    </a>
                  ) : (
                    part
                  ),
                )}
              </pre>
            ) : active === 'walkthrough' ? (
              <iframe sandbox="allow-scripts" title="Walkthrough" srcDoc={preview} />
            ) : (
              <img
                alt={titles[active]}
                src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(preview.toWellFormed())}
              />
            )}
          </div>
          {active !== 'report' && (
            <div className="kitrow">
              <label>
                Asset theme
                <select
                  value={k.overrides[active] || ''}
                  onChange={(e) =>
                    update({ overrides: { ...k.overrides, [active]: e.target.value || undefined } })
                  }
                >
                  <option value="">Use project theme</option>
                  {options}
                </select>
              </label>
              {active === 'walkthrough' && (
                <button
                  disabled={!valid}
                  onClick={() => {
                    try {
                      sessionStorage.setItem(
                        'wire-quickstart-scene',
                        JSON.stringify({ ...getScene(k, 'demo', 'walkthrough'), title: k.name }),
                      );
                      const tab = window.open('/quickstart?scene', '_blank');
                      if (!tab) warn('Allow popups to open the builder in a new tab.');
                      else tab.opener = null;
                      sessionStorage.removeItem('wire-quickstart-scene');
                    } catch {
                      warn('Could not open builder. Import walkthrough.json from the ZIP instead.');
                    }
                  }}
                >
                  Customize in Quickstart ↗
                </button>
              )}
              {clip && active !== 'walkthrough' && (
                <button disabled={!valid} onClick={edit}>
                  Edit in Studio ↗
                </button>
              )}
            </div>
          )}
          {(active === 'features' || active === 'diagram') && (
            <label>
              {active === 'features'
                ? 'Features (up to 3 lines)'
                : 'Architecture steps (2–5 lines, in order)'}
              <textarea
                rows={5}
                value={k[active]}
                onChange={(e) => update({ [active]: e.target.value })}
              />
            </label>
          )}
          {scene &&
            clip &&
            (active === 'walkthrough' ? (
              <button
                className="plain"
                onClick={() => {
                  write(undefined);
                  focus('demo');
                }}
              >
                Edit shared terminal steps →
              </button>
            ) : (
              <>
                {choices.length > 0 && (
                  <label>
                    Replace with a README example
                    <select value="" onChange={(e) => script(choices[Number(e.target.value)])}>
                      <option disabled value="">
                        Choose an example
                      </option>
                      {choices.map((c, i) => (
                        <option value={i} key={i}>
                          {i + 1}. {c.slice(0, 65)}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <label>
                  {clip === 'snippet' ? 'Code' : 'Commands and output'}
                  <textarea
                    rows={5}
                    value={
                      raw ?? scene.lines.map((l) => (l.type === 'cmd' ? '$ ' : '') + l.text).join('\n')
                    }
                    onChange={(e) => script(e.target.value)}
                  />
                </label>
                <p>
                  {clip !== 'snippet' && 'Prefix commands with $ when mixing commands and output. '}
                  Editing text replaces step formatting. Use Studio for timing and video export.
                </p>
              </>
            ))}
          {valid && !selected.includes(active) && (
            <button className="plain" onClick={() => select([...selected, active])}>
              + Include {titles[active]} in ZIP
            </button>
          )}
        </section>
        <section className="kitbrand">
          <h2>Project settings</h2>
          <label>
            Project name
            <input
              id="kit-name"
              placeholder="Enter a name to export"
              value={k.name}
              maxLength={48}
              onChange={(e) => update({ name: e.target.value })}
            />
          </label>
          <label>
            Description
            <textarea
              rows={3}
              maxLength={155}
              value={k.description}
              onChange={(e) => update({ description: e.target.value })}
            />
          </label>
          <label>
            Technology label
            <input
              value={k.technologies}
              maxLength={56}
              onChange={(e) => update({ technologies: e.target.value })}
            />
          </label>
          <div className="kitrow">
            <label>
              Theme
              <select
                value={k.theme}
                onChange={(e) => update({ theme: e.target.value as Kit['theme'], accent: '' })}
              >
                {options}
              </select>
            </label>
            <label>
              Accent
              <input
                type="color"
                value={k.accent || themes[k.theme][2]}
                onChange={(e) => update({ accent: e.target.value })}
              />
            </label>
          </div>
          <label>
            Typeface
            <select value={k.font} onChange={(e) => update({ font: e.target.value as Kit['font'] })}>
              {Object.keys(fonts).map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={k.compact}
              onChange={(e) => update({ compact: e.target.checked })}
            />{' '}
            Compact graphic titles
          </label>
        </section>
      </div>
      <dialog ref={review}>
        <h2>Review {k.name}</h2>
        <p>{k.description}</p>
        <ul>
          {included.map((id) => (
            <li key={id}>{titles[id]}</li>
          ))}
        </ul>
        <p>
          Check the text and commands for accuracy and secrets. The ZIP includes editable sources and
          marks these assets as approved for export.
        </p>
        <div className="kitrow">
          <button onClick={() => review.current?.close()}>Cancel</button>
          <button className="solid" onClick={() => save(false)}>
            Approve and download
          </button>
        </div>
      </dialog>
    </div>
  );
}
