import type { ConversionOptions } from '@svgwire/converters/templates/index';
import { toPascalCase, formatBytes } from '@svgwire/converters/utils';

interface OptionsPanelProps {
  options: ConversionOptions;
  onChange: (key: keyof ConversionOptions, value: unknown) => void;
  framework: string;
  originalSize?: number;
  parsedSize?: number;
}

function Toggle({
  checked,
  onChange,
  label,
  id,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  id: string;
}) {
  return (
    <label
      htmlFor={id}
      className="flex items-center gap-2 cursor-pointer select-none group"
    >
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`
          relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent
          transition-colors duration-200 ease-in-out focus:outline-none
          focus-visible:ring-2 focus-visible:ring-hairline-strong focus-visible:ring-offset-1
          ${checked
            ? 'bg-ink'
            : 'bg-hairline-strong'}
        `}
      >
        <span
          aria-hidden="true"
          className={`
            pointer-events-none inline-block h-4 w-4 transform rounded-full shadow-sm ring-0
            transition duration-200 ease-in-out bg-on-primary
            ${checked ? 'translate-x-4' : 'translate-x-0'}
          `}
        />
      </button>
      <span className="text-xs font-medium text-body group-hover:text-ink transition-colors duration-150 select-none">
        {label}
      </span>
    </label>
  );
}

export function OptionsPanel({ options, onChange, framework, originalSize, parsedSize }: OptionsPanelProps) {
  return (
    <div className="rounded-lg bg-canvas shadow-level-1 border border-hairline px-4 py-3 transition-colors duration-200">
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6 flex-wrap">
        {/* Component Name */}
        <div className="flex items-center gap-2">
          <label htmlFor="component-name" className="text-caption-mono text-mute whitespace-nowrap">
            Name
          </label>
          <input
            id="component-name"
            type="text"
            value={options.componentName}
            onChange={e => onChange('componentName', toPascalCase(e.target.value) || 'SvgIcon')}
            className="h-7 rounded-sm border border-hairline bg-canvas px-2 text-body-sm text-ink outline-none focus:border-ink transition-colors duration-150 w-28"
            spellCheck={false}
          />
        </div>

        <div className="h-5 w-px bg-hairline hidden sm:block" />

        {/* Precision Slider */}
        <div className="flex items-center gap-3">
          <label htmlFor="precision-slider" className="text-caption-mono text-mute whitespace-nowrap">
            Precision: {options.precision}
          </label>
          <input
            id="precision-slider"
            type="range"
            min="1"
            max="6"
            step="1"
            value={options.precision ?? 3}
            onChange={e => onChange('precision', parseInt(e.target.value, 10))}
            className="w-24 accent-ink cursor-pointer"
          />
          {originalSize !== undefined && parsedSize !== undefined && originalSize > 0 && (
            <span className="text-caption-mono text-mute whitespace-nowrap">
              {formatBytes(originalSize)} &rarr; {formatBytes(parsedSize)} ({(
                ((parsedSize - originalSize) / originalSize) * 100
              ).toFixed(1)}%)
            </span>
          )}
        </div>

        <div className="h-5 w-px bg-hairline hidden sm:block" />

        {/* Toggles */}
        <Toggle
          id="toggle-typescript"
          checked={options.typescript}
          onChange={v => onChange('typescript', v)}
          label="TypeScript"
        />

        <Toggle
          id="toggle-remove-dims"
          checked={options.removeDimensions}
          onChange={v => onChange('removeDimensions', v)}
          label="Remove dimensions"
        />

        <Toggle
          id="toggle-current-color"
          checked={options.useCurrentColor}
          onChange={v => onChange('useCurrentColor', v)}
          label="currentColor"
        />

        {(framework === 'react' || framework === 'tailwind-react') && (
          <Toggle
            id="toggle-classname"
            checked={options.addClassName}
            onChange={v => onChange('addClassName', v)}
            label="className prop"
          />
        )}

        {framework === 'react-native' && (
          <Toggle
            id="toggle-nativewind"
            checked={options.nativewind}
            onChange={v => onChange('nativewind', v)}
            label="NativeWind"
          />
        )}
      </div>
    </div>
  );
}
