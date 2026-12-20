# SVGWire

Build animated terminal demos from a public README, explore simulated developer onboarding and convert SVG assets into framework components.

## Interactive tools

- **/quickstart** creates branching terminal simulations from transcripts or Studio scenes. Save editable JSON or portable HTML. Player links include the tutorial in the URL fragment.
- **/studio** edits local projects with a scrubber, themes and annotations. Export SVG, PNG, GIF, HTML, JSON or browser-supported WebM and MP4. Copy Markdown or an HTML image tag for SVG files. Drafts are saved in local storage. Do not paste secrets into the editor.
- **/check** finds shell examples and optionally checks relative paths against a public GitHub file list.
- **/playground** runs a scripted tutorial. The browser never executes imported shell commands.
- **/autopilot** replays local checks. Hosted monitoring and automated pull requests are future work.
- **/svg-to-react** opens the original converter.

### ExampleDB fixture

![Read a sample record](./fixtures/demo.svg)

These commands describe a fictional CLI implemented in the local test fixture. Run `pnpm rehearse` to exercise it without installing ExampleDB.

<!-- svgwire:quickstart id="first-record" -->
```bash
exampledb init --sample
exampledb get sample-001
```
<!-- /svgwire:quickstart -->

Live Demo → [https://svgwire.com](https://svgwire.com)

## What SVGWire Does

SVG exports can require cleanup, framework-specific attribute conversion, styling adjustments, and repetitive manual work before they are ready for frontend projects. SVGWire provides a browser-based workflow for converting and preparing these assets.

## Features

### Framework Conversion
- React
- Vue 3
- Svelte 5
- React Native
- Tailwind React

### Asset Workflows
- Single SVG conversion
- Batch folder conversion (recursive processing supported)
- SVG sprite generation

### Output & Utilities
- TypeScript support
- currentColor support
- Remove width/height dimensions
- Live SVG preview
- Code output with copy/download
- ZIP output
- `sprite.svg` generation
- `icon-names.ts` generation
- Framework-specific sprite wrapper generation
- Tailwind Data URI output
- Tailwind CSS Mask output
- Light/Dark mode
- Responsive UI
- SEO framework pages

## Privacy & Architecture

SVG conversion is performed client-side in your browser, so SVG source content does not need to be uploaded to an SVGWire server. No account is required for the core converter.

## Tech Stack

SVGWire is built with:
- Astro
- React Islands
- TypeScript
- Tailwind CSS v4
- Cloudflare Workers / Static Assets

## How It Works

1. Paste or upload an SVG.
2. Select the target framework/output.
3. Configure options.
4. Preview the result.
5. Copy or download the generated code.

**Batch Mode**: Drag and drop an entire folder of SVGs. The application recursively processes all files and generates a single `.zip` file with converted components.
**Sprite Mode**: Process multiple SVGs into a single `sprite.svg`, complete with a TypeScript union file (`icon-names.ts`) and a framework-specific `<Icon>` wrapper.

## Check your Node runtime

<!-- svgwire:quickstart id="runtime" -->
```bash
node --version
```
<!-- /svgwire:quickstart -->

See [approved project checks](apps/cli/README.md#project-verification) for a walkthrough of the review and verification process.

## Local Development

Run commands from the repository root with Node 24 and pnpm 10.28.2. With Corepack installed, run `corepack enable` once.

Commands for developing locally:

| Command           | Action                                        |
| ----------------- | --------------------------------------------- |
| `pnpm install`     | Installs dependencies                         |
| `pnpm dev`     | Starts the development server                 |
| `pnpm build`   | Builds the production static site             |
| `pnpm preview` | Previews the production build locally         |
| `pnpm test`    | After building, runs the local Node.js test suite             |
| `pnpm run deploy`  | Builds and deploys to Cloudflare Workers      |

## Quickstart CLI

Use Node 24 and run `pnpm install --frozen-lockfile` in this checkout. The CLI is a local workspace tool. No npm publication, cloud account or API token is required.

```sh
pnpm svgwire init
pnpm svgwire preview
pnpm svgwire export
pnpm svgwire check --readme README.md
pnpm svgwire verify --approve exampledb --readme README.md
```

Open the preview file URL in your browser. See [CLI guide](apps/cli/README.md) for authoring, CI exit codes, exports and reviewing a changed release.

## Project Structure

```text
apps/cli/              Local Journey CLI and approved ExampleDB rehearsal
apps/web/              Astro site, routes, public assets and styles
packages/quickstart/   Interactive tutorial model and standalone player
packages/core/         Project schema, validation, themes and examples
packages/renderer/     Terminal layout, SVG and media exports
packages/studio/       React editor, player and import controls
packages/github/       README parsing and repository access
packages/launch-kit/   Asset generation and ZIP export
packages/converters/   SVG parsing, optimization and framework templates
packages/ui/           Shared brand and theme controls
fixtures/              Local example CLI
scripts/               Browser checks and example rehearsal
tests/                 Unit and built-site tests
```

The private workspace packages export TypeScript source. Astro bundles them with the website. Use the declared @svgwire package exports for imports across packages. Run `pnpm check` for type checks across the app and packages.

## Testing

Run `pnpm install --frozen-lockfile`, `pnpm build`, `pnpm test` and `pnpm rehearse`. The browser suite (`node scripts/browser-check.mjs`) uses an installed Edge browser or the channel selected by BROWSER_CHANNEL. It serves the built files via request interception and mocks GitHub. Rebuild after changing the sample. Refresh the approved local example with `pnpm rehearse --refresh` and review the resulting diff.

Tests run via the native Node.js test runner (`node:test`). The test suite covers the parsing engine behavior, ID scrambling, coordinate truncation, and framework conversion outputs.

## Deployment

Use the repository root for Cloudflare builds. Run `pnpm build` and serve `apps/web/dist`. The root Wrangler config points to this directory. Run `pnpm run deploy` only when ready to publish. Static assets are served from the Cloudflare edge, while the converter logic remains entirely in the browser. 
Production domain: https://svgwire.com

## Roadmap

The following features are **planned** or represent future directions for the project:

- SVGWire CLI
- Project configuration
- Watch mode
- SVG validation/checking
- GitHub Action / CI integration
- Figma integration
- VS Code integration

## Contributing

1. Fork and clone the repository.
2. Run `pnpm install` to install dependencies.
3. Start the dev server with `pnpm dev`.
4. Make your changes and ensure `pnpm build && pnpm test` passes.
5. Submit a pull request.

*(Note: No license information is currently specified in the repository.)*

## Related Links

- [Home](https://svgwire.com/)
- [SVG to React](https://svgwire.com/svg-to-react)
- [SVG to Vue 3](https://svgwire.com/svg-to-vue)
- [SVG to Svelte 5](https://svgwire.com/svg-to-svelte)
- [SVG to React Native](https://svgwire.com/svg-to-react-native)
- [SVG to Tailwind React](https://svgwire.com/svg-to-tailwind-react)
- [Batch Mode](https://svgwire.com/batch)
- [Sprite Mode](https://svgwire.com/sprite)

## Launch Kit

Open /launch-kit to review assets from a public GitHub repository, a chosen revision or pasted Markdown. Choose examples, adjust project branding, edit a demo in Studio and approve selected files for ZIP export. The archive includes editable sources, a revision manifest and embedding instructions. Commands are never executed.
