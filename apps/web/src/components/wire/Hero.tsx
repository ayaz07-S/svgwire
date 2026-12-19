import { useEffect, useState, useRef } from 'react';
import { Pause, Play, RotateCcw, ArrowUpRight, ArrowRight } from 'lucide-react';
import { sample } from '@svgwire/renderer/scene';
const frames = [
  ['README', 'exampledb / README.md', '2 shell commands found', 'Read the Quickstart'],
  ['Studio', sample.lines[0].text, sample.lines[1].text, 'Animate the command'],
  ['Verify', sample.lines[2].text, sample.lines[3].text, 'Check the output'],
  ['Playground', 'demo.svg  +  walkthrough', 'Ready to explore', 'Try the walkthrough'],
];
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
function Circuit({ stage }: { stage: number }) {
  return (
    <svg className="circuit" aria-hidden="true" viewBox="0 0 600 410" fill="none" stroke="currentColor">
      <defs>
        <pattern id="dots" width="16" height="16" patternUnits="userSpaceOnUse">
          <circle cx="8" cy="8" r=".9" fill="currentColor" stroke="none" opacity=".32" />
        </pattern>
        <pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse">
          <path d="M0 5L5 0" opacity=".38" />
        </pattern>
      </defs>
      <rect width="600" height="410" fill="url(#dots)" stroke="none" />
      {[false, true].map((side) => (
        <g key={String(side)} transform={side ? 'translate(600 0) scale(-1 1)' : ''}>
          {range(8).map((i) => {
            const d = `M${5 + (i % 3) * 14} ${148 + i * 15}h${60 - (i % 3) * 14}l${76 + i * 4} ${38 + i * 2}h70`;
            return (
              <g key={i}>
                <path d={d} opacity=".28" />
                <path className="flow" style={{ animationDelay: -i * 0.47 + 's' }} d={d} />
                <circle cx={5 + (i % 3) * 14} cy={148 + i * 15} r="2" />
              </g>
            );
          })}
          {range(5).map((i) => (
            <path
              key={i}
              opacity=".34"
              d={`M${54 + i * 17} 400v-40l140-70M${82 + i * 17} 10v40l120 60`}
            />
          ))}
          <path d="M18 28h16m-8-8v16M18 380h16m-8-8v16" opacity=".65" />
        </g>
      ))}
      {range(3).map((i) => (
        <g key={i} transform={`translate(300 ${292 - i * 89})`}>
          <g className={'plate ' + (i === 2 - stage || stage === 3 ? 'active' : '')}>
            <path fill="var(--plate)" d="M-170 0 0 85 170 0v15L0 100-170 15Z" />
            {range(41).map((n) => (
              <path
                key={n}
                d={`M${n * 8 - 160} ${87 - Math.abs(n * 4 - 80)}v10`}
                opacity={n % 4 === 0 ? 1 : 0.4}
              />
            ))}
            <path fill="var(--plate)" strokeWidth="1.6" d="M-170 0 0-85 170 0 0 85Z" />
            <path d="M-156 0 0-78 156 0 0 78Z" fill="url(#hatch)" />
            <g transform="matrix(1 .5 -1 .5 0 -68)">
              <rect width="136" height="136" fill="var(--plate)" />
              {range(4).map((j) => (
                <g key={j} transform={`rotate(${j * 90} 68 68)`}>
                  {range(11).map((k) => (
                    <path key={k} d={`M${23 + k * 9} 6v12l${10 - 2 * k} 10`} opacity=".65" />
                  ))}
                  <circle cx="10" cy="10" r="3" />
                </g>
              ))}
              <rect x="28" y="28" width="80" height="80" fill="var(--plate)" strokeWidth="2" />
              <rect x="33" y="33" width="70" height="70" fill="currentColor" opacity=".12" />
              <path d="M43 50 56 87 68 58 81 87 94 50" strokeWidth="6" strokeLinejoin="round" />
              <circle cx="94" cy="50" r="5" fill="var(--plate)" strokeWidth="3" />
            </g>
            {i !== 2 &&
              [-144, -108, -72, 72, 108, 144].map((n) => (
                <path key={n} className="via" d={`M${n} ${85 - Math.abs(n) / 2}v-74`} />
              ))}
          </g>
        </g>
      ))}
    </svg>
  );
}
export function Hero() {
  const [stage, setStage] = useState(0),
    [play, setPlay] = useState(false),
    [visible, setVisible] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const m = matchMedia('(prefers-reduced-motion: reduce)');
    const change = () => setPlay(!m.matches);
    change();
    m.addEventListener('change', change);
    const observer = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    observer.observe(ref.current!);
    return () => {
      observer.disconnect();
      m.removeEventListener('change', change);
    };
  }, []);
  useEffect(() => {
    if (!play || !visible) return;
    const timer = setTimeout(() => setStage((stage + 1) % 4), 3500);
    return () => clearTimeout(timer);
  }, [play, visible, stage]);
  return (
    <section className="hero wrap">
      <div className="pitch">
        <h1>
          Make every developer’s first experience <em>work.</em>
        </h1>
        <p>
          Turn a README into an interactive terminal demo. Explore a Quickstart and see how release
          checks catch broken commands.
        </p>
        <div className="actions">
          <a className="primary" href="/playground">
            Try an example <ArrowRight />
          </a>
          <a className="secondary" href="/studio">
            Open Studio <ArrowUpRight />
          </a>
        </div>
        <form
          className="repo"
          action="/studio"
          onSubmit={(e) => {
            const input = new FormData(e.currentTarget).get('repo');
            try {
              sessionStorage.setItem('import-repo', String(input));
              e.preventDefault();
              location.assign('/studio?import');
            } catch {
              /* let the form prefill the input */
            }
          }}
        >
          <input
            aria-label="Public GitHub repository"
            name="repo"
            required
            placeholder="github.com/owner/repository"
            maxLength={170}
          />
          <button>
            Import README <ArrowRight />
          </button>
        </form>
      </div>
      <div ref={ref} className={'machine ' + (visible && play ? 'running' : '')}>
        <div className="sequence">
          {frames.map(([name], i) => (
            <button
              key={name}
              aria-pressed={stage === i}
              onClick={() => {
                setPlay(false);
                setStage(i);
              }}
            >
              {name}
            </button>
          ))}
        </div>
        <Circuit stage={stage} />
        <div className="readout">
          <div>
            <small>0{stage + 1} / {frames[stage][3]}</small>
            <code key={stage}>{frames[stage][1]}</code>
            <span>{frames[stage][2]}</span>
          </div>
          <button
            aria-label={play ? 'Pause animation' : 'Play animation'}
            onClick={() => setPlay(!play)}
          >
            {play ? <Pause /> : <Play />}
          </button>
          <button
            aria-label="Replay animation"
            onClick={() => {
              setStage(0);
              setPlay(true);
            }}
          >
            <RotateCcw />
          </button>
        </div>
      </div>
    </section>
  );
}
