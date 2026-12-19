import { useMemo, useState, useEffect } from 'react';

type PreviewBg = 'light' | 'dark' | 'checker';

const STORAGE_KEY = 'svgwire-preview-bg';

interface PreviewSandboxProps {
  svgContent: string;
  isValid: boolean;
}

// ─── Icon components ────────────────────────────────────────────────────────

/** White square with a hairline border — represents "Light" canvas */
function LightIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
      <rect x="0.5" y="0.5" width="11" height="11" rx="2" fill="white" stroke="currentColor" strokeOpacity="0.4" />
    </svg>
  );
}

/** Near-black filled square — represents "Dark" canvas */
function DarkIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
      <rect x="0.5" y="0.5" width="11" height="11" rx="2" fill="#000000" stroke="currentColor" strokeOpacity="0.4" />
    </svg>
  );
}

/** 2×2 alternating grid — represents "Checkerboard / transparency" */
function CheckerIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
      <rect x="0" y="0" width="12" height="12" rx="2" fill="white" />
      <rect x="0" y="0" width="6" height="6" fill="#e4e4e7" />
      <rect x="6" y="6" width="6" height="6" fill="#e4e4e7" />
      <rect x="0.5" y="0.5" width="11" height="11" rx="2" fill="none" stroke="currentColor" strokeOpacity="0.4" />
    </svg>
  );
}

// ─── Background class map ────────────────────────────────────────────────────

const BG_CLASSES: Record<PreviewBg, string> = {
  light:   'bg-[#ffffff]',
  dark:    'bg-[#000000]',
  checker: 'bg-preview-checker',
};

const BG_BORDER: Record<PreviewBg, string> = {
  light:   'border-hairline',
  dark:    'border-hairline-strong dark:border-[#262626]',
  checker: 'border-hairline',
};

// ─── Segmented control option ─────────────────────────────────────────────────

interface BgOptionProps {
  id: PreviewBg;
  label: string;
  icon: React.ReactNode;
  active: boolean;
  onClick: () => void;
}

function BgOption({ id, label, icon, active, onClick }: BgOptionProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Preview on ${label} background`}
      aria-pressed={active}
      title={label}
      id={`preview-bg-${id}`}
      className={[
        'relative flex items-center justify-center w-6 h-6 rounded transition-all duration-150',
        'focus:outline-none focus-visible:ring-1 focus-visible:ring-hairline-strong focus-visible:ring-offset-1',
        active
          ? 'bg-canvas-soft-2 dark:bg-canvas-soft-2 shadow-level-2 ring-1 ring-hairline text-ink scale-[1.05] z-10'
          : 'text-mute hover:text-body hover:bg-canvas-soft-2/60 dark:hover:bg-canvas-soft-2/50',
      ].join(' ')}
    >
      {icon}
      {/* Active indicator dot */}
      {active && (
        <span
          className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-ink"
          aria-hidden="true"
        />
      )}
    </button>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function PreviewSandbox({ svgContent, isValid }: PreviewSandboxProps) {
  const [previewBg, setPreviewBg] = useState<PreviewBg>('checker');
  const [ready,setReady] = useState(false);
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if(stored==='light'||stored==='dark'||stored==='checker')setPreviewBg(stored);
    } catch { /* Storage unavailable. */ }
    setReady(true);
  }, []);
  // Persist selection
  useEffect(() => {
    try {
      if(ready)localStorage.setItem(STORAGE_KEY, previewBg);
    } catch {
      // ignore quota / private-browsing errors
    }
  }, [ready,previewBg]);

  const sanitizedSvg = useMemo(() => {
    if (!isValid || !svgContent.trim()) return null;
    const trimmed = svgContent.trim();
    if (!trimmed.startsWith('<svg') && !trimmed.startsWith('<?xml')) return null;

    // Determine the explicit preview foreground color. We inject this directly
    // onto the root <svg> element so that `currentColor` always resolves to the
    // preview-intended value, independent of the app's light/dark theme and any
    // CSS cascade from ancestor elements.
    const previewColor = previewBg === 'dark' ? '#ffffff' : '#171717';

    let result = trimmed;

    if (previewBg === 'dark') {
      // On dark background: make dark-colored elements white so they are visible.
      // 1. Replace hardcoded dark colors in fill/stroke SVG attributes
      result = result.replace(
        /((?:fill|stroke)\s*=\s*")(#171717|#18181b|#0f0f0f|#0a0a0a|#000000|#000|black)(")/gi,
        `$1${previewColor}$3`
      );
      // 2. Replace dark colors in CSS property values inside style="..." attributes.
      //    Matches fill/stroke CSS properties preceded by a quote, semicolon, or whitespace.
      result = result.replace(
        /(?<=["';\s])((?:fill|stroke)\s*:\s*)(#171717|#18181b|#0f0f0f|#0a0a0a|#000000|#000|black)/gi,
        `$1${previewColor}`
      );
    } else {
      // On light/checker background: make white-colored elements dark so they are visible.
      // 1. Replace hardcoded white colors in fill/stroke SVG attributes
      result = result.replace(
        /((?:fill|stroke)\s*=\s*")(#ffffff|#fff|white)(")/gi,
        `$1${previewColor}$3`
      );
      // 2. Replace white colors in CSS property values inside style="..." attributes
      result = result.replace(
        /(?<=["';\s])((?:fill|stroke)\s*:\s*)(#ffffff|#fff|white)/gi,
        `$1${previewColor}`
      );
    }

    // Inject the preview foreground color directly onto the root <svg> element.
    // This ensures `currentColor` resolves to the correct value regardless of
    // what the page's CSS cascade provides. We use a CSS `color` property via the
    // style attribute on the SVG itself (highest-priority short of `!important`).
    // Preserve any existing style attribute by prepending to it.
    if (result.includes('<svg')) {
      result = result.replace(
        /<svg(\s[^>]*)?>/i,
        (match, attrs = '') => {
          // If there's already a style attribute on the svg, prepend our color
          if (/\bstyle\s*=/i.test(attrs)) {
            return match.replace(
              /(\bstyle\s*=\s*")/i,
              `$1color:${previewColor};`
            );
          }
          // Otherwise add a new style attribute
          return `<svg${attrs} style="color:${previewColor}">`;
        }
      );
    }

    return result;
  }, [svgContent, isValid, previewBg]);

  const OPTIONS: { id: PreviewBg; label: string; icon: React.ReactNode }[] = [
    { id: 'light',   label: 'Light',        icon: <LightIcon /> },
    { id: 'dark',    label: 'Dark',         icon: <DarkIcon /> },
    { id: 'checker', label: 'Transparent',  icon: <CheckerIcon /> },
  ];

  return (
    <div
      className="rounded-xl border border-hairline bg-canvas dark:bg-canvas-soft overflow-hidden transition-colors duration-200"
      id="preview-sandbox"
    >
      {/* ── Header ── */}
      <div className="flex items-center justify-between border-b border-hairline px-3 py-2 dark:bg-canvas-soft-2">

        {/* Left: status + label */}
        <div className="flex items-center gap-2">
          <div className={`h-1.5 w-1.5 rounded-full flex-shrink-0 ${isValid ? 'bg-success' : 'bg-error'}`} />
          <span className="text-caption text-mute select-none">Preview</span>
        </div>

        {/* Right: background selector — compact segmented icon control */}
        <div
          className="flex items-center gap-0.5 rounded-md border border-hairline bg-canvas-soft dark:bg-canvas px-1 py-0.5"
          role="group"
          aria-label="Preview background"
        >
          {OPTIONS.map((opt) => (
            <BgOption
              key={opt.id}
              id={opt.id}
              label={opt.label}
              icon={opt.icon}
              active={previewBg === opt.id}
              onClick={() => setPreviewBg(opt.id)}
            />
          ))}
        </div>

      </div>

      {/* ── Canvas ── */}
      <div className="p-3">
        <div
          className={[
            'rounded-lg border p-6 flex items-center justify-center min-h-[140px]',
            'transition-colors duration-200',
            BG_CLASSES[previewBg],
            BG_BORDER[previewBg],
          ].join(' ')}
        >
          {sanitizedSvg ? (
            <div
              className="max-w-[120px] max-h-[120px] [&_svg]:w-full [&_svg]:h-full"
              dangerouslySetInnerHTML={{ __html: sanitizedSvg }}
            />
          ) : (
            <div className="flex flex-col items-center gap-2">
              <svg
                width="28"
                height="28"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#9ca3af"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <circle cx="9" cy="9" r="2" />
                <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
              </svg>
              <span className="text-caption" style={{ color: '#9ca3af' }}>Paste SVG to preview</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
