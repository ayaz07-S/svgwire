import { useState } from 'react';
import { themes, design, choices, type Design } from '@svgwire/core/design';
import type { Scene } from '@svgwire/renderer/scene';
export function Looks({ scene, edit }: { scene: Scene; edit: (v: Partial<Scene>) => void }) {
  const d = design(scene.design);
  const update = (v: Partial<Design>) => edit({ design: { ...d, ...v } });
  const [error, setError] = useState('');
  async function upload(file?: File) {
    if (!file) return;
    try {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 4_000_000)
        throw Error();
      const image = await createImageBitmap(file),
        canvas = document.createElement('canvas');
      canvas.width = canvas.height = 64;
      const scale = 64 / Math.max(image.width, image.height);
      canvas
        .getContext('2d')!
        .drawImage(
          image,
          (64 - image.width * scale) / 2,
          (64 - image.height * scale) / 2,
          image.width * scale,
          image.height * scale,
        );
      image.close();
      update({ logo: canvas.toDataURL() });
      setError('');
    } catch {
      setError('Use a PNG, JPEG or WebP under 4 MB.');
    }
  }
  return (
    <div className="looks">
      <h3>Theme</h3>
      <div className="swatches">
        {Object.entries(themes).map(([name, [bg, fg, accent]]) => (
          <button
            key={name}
            aria-pressed={scene.theme === name}
            onClick={() => edit({ theme: name as Scene['theme'], design: { ...d, color: '' } })}
          >
            <span style={{ background: bg, color: fg }}>
              <b style={{ color: accent }}>$</b> Aa
            </span>
            {name}
          </button>
        ))}
      </div>
      <div className="fields">
        {Object.entries(choices).map(([k, values]) => (
          <label key={k}>
            {
              {
                frame: 'Window',
                backdrop: 'Background',
                font: 'Font',
                ratio: 'Aspect ratio',
                cursor: 'Cursor',
              }[k]
            }
            <select
              value={String(d[k as keyof Design])}
              onChange={(e) => update({ [k]: e.target.value })}
            >
              {values.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        ))}
        <label>
          Background color
          <input
            type="color"
            disabled={d.backdrop === 'Transparent'}
            value={d.color || themes[scene.theme][3]}
            onChange={(e) => update({ color: e.target.value })}
          />
        </label>
        {(['fontSize', 'padding', 'radius'] as const).map((key, i) => (
          <label key={key}>
            {['Font size', 'Padding', 'Corner radius'][i]} · {d[key]} px
            <input
              type="range"
              min={i === 0 ? 14 : 0}
              max={i === 1 ? 96 : 32}
              value={d[key]}
              onChange={(e) => update({ [key]: +e.target.value })}
            />
          </label>
        ))}
        <label>
          Prompt
          <input value={d.prompt} maxLength={12} onChange={(e) => update({ prompt: e.target.value })} />
        </label>
        <label>
          Brand name
          <input
            placeholder="Optional"
            maxLength={24}
            value={d.brand}
            onChange={(e) => update({ brand: e.target.value })}
          />
        </label>
        <label>
          Logo
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => upload(e.target.files?.[0])}
          />
        </label>
      </div>
      {d.logo && <button onClick={() => update({ logo: '' })}>Remove logo</button>}
      {error && <p role="alert">{error}</p>}
      <label className="row">
        <input
          type="checkbox"
          checked={d.syntax}
          onChange={(e) => update({ syntax: e.target.checked })}
        />
        Highlight command flags
      </label>
      <button
        onClick={() =>
          edit({ theme: 'midnight', design: { delay: d.delay, loop: d.loop, autoplay: d.autoplay } })
        }
      >
        Reset appearance
      </button>
    </div>
  );
}
