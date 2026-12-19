import { useState, useEffect, useRef, useMemo } from 'react';
import { Plus } from 'lucide-react';
import { download, sample, render, validate, type Scene, type Step } from '@svgwire/renderer/scene';
export function Studio() {
  const [scene, setScene] = useState(sample);
  const [notice, setNotice] = useState('');
  const [motion, setMotion] = useState(false),
    [paused, setPaused] = useState(false),
    [key, setKey] = useState(0);
  const [inView, setInView] = useState(true);
  const viewer = useRef<HTMLDivElement>(null);
  const preview = useMemo(() => {
    try {
      return { __html: render(scene, motion) };
    } catch (e) {
      return { __html: '', error: (e as Error).message };
    }
  }, [scene, motion]);
  useEffect(() => setMotion(!matchMedia('(prefers-reduced-motion: reduce)').matches), []);
  useEffect(() => {
    const element = viewer.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting));
    observer.observe(element);
    return () => observer.disconnect();
  }, [key]);
  useEffect(() => {
    const svg = viewer.current?.querySelector('svg');
    if (!svg || !motion) return;
    if (paused || !inView) svg.pauseAnimations?.();
    else svg.unpauseAnimations?.();
  }, [preview, key, paused, motion, inView]);
  function update(patch: Partial<Scene>) {
    setScene({ ...scene, ...patch });
    setNotice('');
    setPaused(false);
  }
  function change(i: number, step: Step) {
    const lines = scene.lines.slice();
    lines.splice(i, 1, step);
    update({ lines });
  }
  function openEditor(next: Scene) {
    try {
      validate(next);

      sessionStorage.setItem('wire-draft', JSON.stringify(next));
      location.assign('/studio?draft');
    } catch (e) {
      setNotice((e as Error).message);
    }
  }
  return (
    <>
      <div className="studio duo">
        <div className="timeline">
          {scene.lines.map((l, i) => (
            <div className="step" key={i}>
              <select
                aria-label={'Type ' + (i + 1)}
                value={l.type}
                onChange={(e) => {
                  const type = e.target.value as Step['type'];
                  change(i, {
                    type,
                    text: type === 'pause' ? '500' : type === 'progress' ? '100' : l.text,
                  });
                }}
              >
                <option value="cmd">Command</option>
                <option value="out">Output</option>
                <option value="ok">Success</option>
                <option value="pause">Pause ms</option>
                <option value="progress">Progress %</option>
              </select>
              <input
                aria-label={'Step ' + (i + 1)}
                value={l.text}
                onChange={(e) => change(i, { ...l, text: e.target.value })}
              />
            </div>
          ))}
          <button
            className="plain"
            onClick={() => update({ lines: [...scene.lines, { type: 'out', text: '' }] })}
          >
            <Plus /> Add step
          </button>
        </div>
        <div>
          <div className="viewer" ref={viewer} key={key} dangerouslySetInnerHTML={preview} />
          {preview.error && <p role="alert">{preview.error}</p>}
          <div className="actions">
            <button className="plain" onClick={() => setMotion(!motion)}>
              {motion ? 'Static view' : 'Animate'}
            </button>
            {motion && (
              <>
                <button className="plain" onClick={() => setPaused(!paused)}>
                  {paused ? 'Resume' : 'Pause'}
                </button>
                <button
                  className="plain"
                  onClick={() => {
                    setKey(key + 1);
                    setPaused(false);
                  }}
                >
                  Replay
                </button>
              </>
            )}
          </div>
          {!preview.error && (
            <div className="actions">
              <button className="primary" onClick={() => download('demo.svg', render(scene, true))}>
                Animated SVG ↓
              </button>

              <button className="secondary" onClick={() => openEditor(scene)}>
                Edit in Studio ↗
              </button>
            </div>
          )}
          <p role="status">{notice}</p>
        </div>
      </div>
    </>
  );
}
