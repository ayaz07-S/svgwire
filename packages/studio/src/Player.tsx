import { memo, useLayoutEffect, useEffect, useRef, useState, useMemo } from 'react';
import { Play, Pause, RotateCcw, Maximize, Minimize, Repeat2 } from 'lucide-react';
import { type Scene, layout, render } from '@svgwire/renderer/scene';
import { design } from '@svgwire/core/design';
const clock = (ms: number) =>
  Math.floor(ms / 60000) +
  ':' +
  String(Math.floor(ms / 1000) % 60).padStart(2, '0') +
  '.' +
  (Math.floor(ms / 100) % 10);

const Frame = memo(function Frame({ svg }: { svg: string }) {
  return <div className="film" dangerouslySetInnerHTML={{ __html: svg }} />;
});
export function Player({ scene, loop }: { scene: Scene; loop: () => void }) {
  const model = useMemo(() => {
    try {
      return { svg: render(scene), ...layout(scene) };
    } catch (e) {
      return { error: (e as Error).message, duration: 0, w: 0, h: 0, svg: '', timings: [] };
    }
  }, [scene]);
  const ref = useRef<HTMLDivElement>(null),
    pane = useRef<HTMLDivElement>(null);
  const [wide, expand] = useState(false),
    [playing, play] = useState(false),
    [time, seek] = useState(0);
  const [visible, show] = useState(true);
  const duration = model.duration || 0;
  const first = useRef(true),
    position = useRef(0);
  const repeat = design(scene.design).loop;
  function jump(ms: number) {
    const svg = ref.current?.querySelector('svg');
    svg?.pauseAnimations();
    svg?.setCurrentTime(Math.max(0, ms - 0.25) / 1000);
    position.current = ms;
    seek(ms);
  }
  useLayoutEffect(() => {
    const run =
      first.current &&
      design(scene.design).autoplay &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (duration) first.current = false;
    jump(run ? 0 : duration);
    play(run);
  }, [model]);
  useEffect(() => {
    const observer = new IntersectionObserver(([e]) => show(e.isIntersecting));
    if (pane.current) observer.observe(pane.current);
    function exit(e: KeyboardEvent) {
      if (e.key === 'Escape') expand(false);
    }
    addEventListener('keydown', exit);
    return () => {
      observer.disconnect();
      removeEventListener('keydown', exit);
    };
  }, []);
  useLayoutEffect(() => {
    if (!playing || !visible || !duration) return;
    let last = performance.now(),
      request = 0;
    function step(now: number) {
      let t = position.current + Math.max(0, now - last);
      last = now;
      if (t >= duration) {
        if (!repeat) {
          jump(duration);
          play(false);
          return;
        }
        t %= duration;
      }
      jump(t);
      request = requestAnimationFrame(step);
    }
    request = requestAnimationFrame(step);
    return () => cancelAnimationFrame(request);
  }, [playing, visible]);
  function toggle() {
    if (time >= duration) jump(0);
    play(!playing);
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' && e.target === document.body && !document.querySelector('dialog[open]')) {
        e.preventDefault();
        if (!e.repeat) toggle();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });
  return (
    <div ref={pane} className={'player' + (wide ? ' expanded' : '')}>
      <div className="row player-head">
        <h2>Preview</h2>
        <span>{!!model.w && model.w + ' × ' + model.h}</span>
        <button aria-label={wide ? 'Exit full screen' : 'Full screen'} onClick={() => expand(!wide)}>
          {wide ? <Minimize /> : <Maximize />}
        </button>
      </div>
      {model.error ? (
        <p role="alert">{model.error}</p>
      ) : (
        <>
          <div className="stage" ref={ref}>
            <Frame svg={model.svg} />
          </div>
          <div className="transport row">
            <button aria-label={playing ? 'Pause' : 'Play'} onClick={toggle}>
              {playing ? <Pause /> : <Play />}
            </button>
            <button
              aria-label="Replay"
              onClick={() => {
                jump(0);
                play(true);
              }}
            >
              <RotateCcw />
            </button>
            <time>{clock(time)}</time>
            <input
              aria-label="Playback position"
              type="range"
              min={0}
              max={duration}
              step="1"
              value={time}
              onChange={(e) => {
                play(false);
                jump(+e.target.value);
              }}
            />
            <time>{clock(duration)}</time>
            <button title="Loop" aria-label="Loop" aria-pressed={repeat} onClick={loop}>
              <Repeat2 />
            </button>
          </div>
          <div className="segments">
            {model.timings?.map((t, i) => (
              <button
                key={i}
                style={{ flexGrow: t.end - t.start }}
                aria-label={'Jump to step ' + (i + 1)}
                title={scene.lines[i].text}
                data-current={time >= t.start && time < t.end}
                onClick={() => {
                  play(false);
                  jump(t.start);
                }}
              >
                {scene.lines[i].type === 'cmd'
                  ? 'Command'
                  : scene.lines[i].type === 'ok'
                    ? 'Success'
                    : scene.lines[i].type === 'out'
                      ? 'Output'
                      : scene.lines[i].type}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
