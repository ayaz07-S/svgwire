/**
 * Converter — Root React Island
 * The single interactive island hydrated with client:load.
 * Manages all converter state and orchestrates sub-components.
 */

import { useState, useCallback, useMemo, useEffect, useLayoutEffect } from 'react';
import { convert, DEFAULT_OPTIONS, getDefaultsForFramework, type ConversionOptions } from '@svgwire/converters/templates/index';
import { FRAMEWORKS, getFrameworkById } from '@svgwire/converters/frameworks';
import { InputPane } from './InputPane';
import { OutputPane } from './OutputPane';
import { PreviewSandbox } from './PreviewSandbox';
import { OptionsPanel } from './OptionsPanel';
import { ActionBar } from './ActionBar';
import { ModeSelector, type ConverterMode } from './ModeSelector';
import { BatchPane } from './BatchPane';

import { getSessionFramework, setSessionFramework } from '@svgwire/converters/frameworkSession';

interface ConverterProps {
  defaultFramework: string;
  activeMode: ConverterMode;
}

const SAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#171717" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <circle cx="12" cy="12" r="10"/>
  <path d="m16 12-4-4-4 4"/>
  <path d="M12 16V8"/>
</svg>`;

export function Converter({ defaultFramework, activeMode }: ConverterProps) {
  const [rawSvg, setRawSvg] = useState(SAMPLE_SVG);

  // Initial framework always matches SSR (defaultFramework).
  // For Batch/Sprite, the persisted choice from sessionStorage is
  // applied in a useLayoutEffect (before paint) so there is no flash.
  const initialFramework = defaultFramework;

  const [options, setOptions] = useState<ConversionOptions>(() => ({
    ...DEFAULT_OPTIONS,
    framework: initialFramework,
    ...getDefaultsForFramework(initialFramework),
  }));

  // After hydration, read the persisted framework from sessionStorage
  // for batch/sprite modes BEFORE the browser paints (useLayoutEffect).
  // Single mode framework is derived from the page route SSR default.
  useLayoutEffect(() => {
    if (activeMode === 'single') return;
    const stored = getSessionFramework();
    if (stored && stored !== options.framework) {
      setOptions(prev => ({
        ...prev,
        framework: stored,
        ...getDefaultsForFramework(stored),
      }));
    }
  }, [activeMode]);

  // Persist framework selection changes to sessionStorage across all modes
  useEffect(() => {
    setSessionFramework(options.framework);
  }, [options.framework]);

  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const result = useMemo(() => {
    if (!ready) return null; // SSR: DOMParser unavailable
    if (!rawSvg.trim()) return null;
    return convert(rawSvg, options);
  }, [ready, rawSvg, options]);

  const handleOptionChange = useCallback((key: keyof ConversionOptions, value: unknown) => {
    setOptions(prev => ({ ...prev, [key]: value }));
  }, []);

  const handleFrameworkChange = useCallback((frameworkId: string) => {
    setOptions(prev => ({
      ...prev,
      framework: frameworkId,
      ...getDefaultsForFramework(frameworkId),
    }));
  }, []);

  const currentFw = getFrameworkById(options.framework);

  let subtitleText = '';
  if (activeMode === 'single') {
    subtitleText = `Convert raw SVG code into production-ready ${currentFw.name}components instantly — processed entirely in your browser with zero backend calls.`;
  } else if (activeMode === 'batch') {
    subtitleText = "Convert entire folders of SVGs to React, Vue & Svelte in parallel with zero backend calls.";
  } else if (activeMode === 'sprite') {
    subtitleText = "Compile SVG symbols into a unified sprite sheet with type-safe TypeScript unions.";
  }

  return (
    <div className="mx-auto max-w-[1400px] px-4 sm:px-6 py-4 sm:py-6">
      {/* Header */}
      <div className="mb-4 sm:mb-5 text-center sm:text-left">
        <h1 className="text-display-lg text-ink mb-2">
          SVGWire — Wire SVG assets into production-ready code.
        </h1>
        <p className="text-body-md text-body max-w-2xl">
          {subtitleText}
        </p>
      </div>

      {/* Framework Tabs (Primary Navigation) */}
      <nav className="flex flex-wrap gap-2 mb-5 border-b border-hairline pb-4" aria-label="Framework selector">
        {FRAMEWORKS.map(fw => {
          const isActive = options.framework === fw.id;
          const href = `/${fw.slug}`;

          // In batch/sprite modes, use buttons that update local state
          // In single mode, use navigation links that persist framework to sessionStorage
          // before navigating, so batch/sprite can pick up the selection immediately.
          if (activeMode !== 'single') {
            return (
              <button
                key={fw.id}
                onClick={() => handleFrameworkChange(fw.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`rounded-sm px-5 py-2 text-body-sm-strong transition-all duration-200 flex items-center gap-2 ${isActive
                  ? 'bg-link text-on-primary'
                  : 'bg-canvas text-body border border-hairline shadow-level-1 hover:bg-canvas-soft-2 hover:text-ink hover:border-hairline-strong'
                  }`}
                id={`tab-${fw.id}`}
              >
                {fw.name}
              </button>
            );
          }

          return (
            <a
              key={fw.id}
              href={href}
              aria-current={isActive ? 'page' : undefined}
              // Write the target framework to sessionStorage before navigating so that
              // batch/sprite pages immediately pick up the correct framework selection.
              onClick={() => setSessionFramework(fw.id)}
              className={`rounded-sm px-5 py-2 text-body-sm-strong transition-all duration-200 flex items-center gap-2 ${isActive
                ? 'bg-link text-on-primary'
                : 'bg-canvas text-body border border-hairline shadow-level-1 hover:bg-canvas-soft-2 hover:text-ink hover:border-hairline-strong'
                }`}
              id={`tab-${fw.id}`}
            >
              {fw.name}
            </a>
          );
        })}
      </nav>

      {/* Mode Selector */}
      <div className="flex items-center justify-between mb-3 border-b border-hairline pb-3">
        <ModeSelector activeMode={activeMode} frameworkSlug={currentFw.slug} />
      </div>

      {/* Options Panel */}
      <OptionsPanel
        options={options}
        onChange={handleOptionChange}
        framework={options.framework}
        originalSize={result?.parsed.originalSize}
        parsedSize={result?.parsed ? new Blob([result.parsed.outerHTML]).size : undefined}
      />

      {activeMode === 'single' ? (
        <>
          {/* Main Split Pane */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-3">
            {/* Left: Input */}
            <InputPane
              value={rawSvg}
              onChange={setRawSvg}
              originalSize={result?.parsed.originalSize ?? 0}
            />

            {/* Right: Preview + Output */}
            <div className="flex flex-col gap-4">
              {/* Preview Sandbox */}
              <PreviewSandbox svgContent={rawSvg} isValid={result?.parsed.isValid ?? false} />

              {/* Output */}
              <OutputPane
                code={result?.code ?? ''}
                language={result?.language ?? 'typescript'}
                outputSize={result?.outputSize ?? 0}
                extension={result?.extension ?? '.tsx'}
                componentName={options.componentName}
                parsedSvgString={result?.parsed?.outerHTML}
              />
            </div>
          </div>

          {/* Action Bar */}
          <ActionBar
            code={result?.code ?? ''}
            filename={`${options.componentName}${result?.extension ?? '.tsx'}`}
          />
        </>
      ) : (
        <BatchPane options={options} frameworkSlug={currentFw.slug} mode={activeMode} />
      )}
    </div>
  );
}
