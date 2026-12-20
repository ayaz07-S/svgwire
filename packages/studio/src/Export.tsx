import { useState, useRef, useEffect } from 'react';
import { download, markdown, render, type Scene } from '@svgwire/renderer/scene';
import { media, videoType } from '@svgwire/renderer/media';
import { Copy, Download } from 'lucide-react';
export function Export({ scene }: { scene: Scene }) {
  const [format, select] = useState('svg'),
    [quality, setQuality] = useState(2),
    [size, scale] = useState(1);
  const [message, setMessage] = useState(''),
    [progress, setProgress] = useState<number | null>(null);
  const task = useRef<AbortController | null>(null);
  useEffect(() => () => task.current?.abort(), []);
  let svg = '';
  try {
    svg = render(scene, format !== 'static');
  } catch (e) {
    return <p role="alert">{(e as Error).message}</p>;
  }
  const code = markdown(scene);
  const html =
    '<img src="./demo.svg" alt="' +
    code.slice(2, code.indexOf('](')).replaceAll('&', '&amp;').replaceAll('"', '&quot;') +
    '">';
  const names: Record<string, string> = {
    svg: 'Animated SVG',
    static: 'Static SVG',
    png: 'PNG image',
    gif: 'Animated GIF',
    webm: 'WebM video',
    mp4: 'MP4 video',
    html: 'Standalone HTML',
    json: 'Project JSON',
  };
  const raster = ['gif', 'png', 'webm', 'mp4'].includes(format);
  const filename = format === 'json' ? 'scene.json' : 'demo.' + (format === 'static' ? 'svg' : format);
  const data =
    format === 'json'
      ? JSON.stringify(scene, null, 2)
      : format === 'html'
        ? '<!doctype html>' +
          '<meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Terminal demo</title><style>body{margin:0}svg{display:block;max-width:100%;height:auto}</style>' +
          svg
        : svg;
  async function save() {
    task.current = new AbortController();
    const signal = task.current.signal;
    setMessage('');
    try {
      setProgress(0);
      const blob = raster
        ? await media(scene, format, size, quality, signal, setProgress)
        : new Blob([data], {
            type:
              format === 'html' ? 'text/html' : format === 'json' ? 'application/json' : 'image/svg+xml',
          });
      if (signal.aborted) return;
      download(filename, blob);
      setMessage('Download started · ' + Math.ceil(blob.size / 1024) + ' KB');
    } catch (e) {
      setMessage(signal.aborted ? 'Export cancelled' : (e as Error).message);
    } finally {
      setProgress(null);
    }
  }
  async function copy(s: string) {
    try {
      await navigator.clipboard.writeText(s);
      setMessage('Copied');
    } catch {
      setMessage(s);
    }
  }
  return (
    <div className="exports">
      <label>
        Format
        <select
          value={format}
          disabled={progress !== null}
          onChange={(e) => {
            select(e.target.value);
            setMessage('');
          }}
        >
          {Object.entries(names).map(([id, name]) => {
            const unavailable = ['webm', 'mp4'].includes(id) && !videoType(id);
            return (
              <option key={id} value={id} disabled={unavailable}>
                {name}
                {unavailable ? ' (unsupported here)' : ''}
              </option>
            );
          })}
        </select>
      </label>
      {raster ? (
        <div className="fields">
          <label>
            Resolution
            <select disabled={progress !== null} value={size} onChange={(e) => scale(+e.target.value)}>
              {[0.5, 1, 2].map((n) => (
                <option key={n} value={n}>
                  {n}×
                </option>
              ))}
            </select>
          </label>
          {format !== 'png' && (
            <label>
              Quality
              <select
                disabled={progress !== null}
                value={quality}
                onChange={(e) => setQuality(+e.target.value)}
              >
                <option value={1}>Small</option>
                <option value={2}>Balanced</option>
                <option value={3}>High</option>
              </select>
            </label>
          )}
        </div>
      ) : (
        <p>
          {filename} · {Math.ceil(new Blob([data]).size / 1024)} KB
        </p>
      )}
      {raster && format !== 'png' && (
        <p>Keep this tab visible during recording. Transparent backgrounds become dark.</p>
      )}
      {progress === null ? (
        <button className="main" onClick={save}>
          <Download />
          Download {names[format]}
        </button>
      ) : (
        <button className="outline" onClick={() => task.current?.abort()}>
          Cancel export · {progress}%
        </button>
      )}
      {['svg', 'static'].includes(format) && (
        <>
          <p>Save demo.svg next to your README, then paste the snippet.</p>
          <button onClick={() => copy(code)}>
            <Copy />
            Copy Markdown
          </button>
          <button onClick={() => copy(html)}>
            <Copy />
            Copy HTML
          </button>
        </>
      )}
      <button
        type="button"
        className="outline"
        onClick={() => {
          try {
            sessionStorage.setItem('wire-quickstart-scene', JSON.stringify(scene));
            location.assign('/quickstart?scene');
          } catch {
            setMessage('Allow tab storage or import Project JSON in Quickstart Builder.');
          }
        }}
      >
        Build interactive Quickstart →
      </button>
      <p role="status">{message}</p>
    </div>
  );
}
