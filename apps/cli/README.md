# SVGWire CLI

Turn a local Journey or Studio project into a reproducible Quickstart bundle. Review the documented commands and explicitly approve a pinned project check before execution.

## Try it in this checkout

Use Node 24 and pnpm 10.28.2 from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm svgwire init
pnpm svgwire preview
pnpm svgwire export
pnpm svgwire check --readme README.md
```

`init` creates [svgwire.yaml](src/example.yaml) in the working directory and refuses to overwrite a file. To skip scaffolding, pass `apps/cli/src/example.yaml` after any other command. To use the CLI from another project directory, run `node --experimental-strip-types /path/to/svgwire/apps/cli/src/main.mjs preview` with the dependencies installed in the SVGWire checkout.

Open the preview file URL in a browser. Try the sample commands and replay the tutorial offline. The standalone HTML includes a readable transcript without JavaScript. Previewing, checking and exporting don't run the commands.

## Author a Journey

```yaml
version: 1
id: first-record
owner: developer-experience
environment: exampledb
success_step: read
destinations: [svg, markdown, html, json]
steps:
  - id: read
    command: exampledb get sample-001
    expect: { exit_code: 0, output_contains: sample-001 }
    output: sample-001   Ada   active
```

Each step needs a unique ID, a single command, an expected exit code and a literal output fragment. The last step is the success step. Optional `output` is the sample text to show, separate from the assertion. Set `style: ok` to highlight a result. Use optional `title`, `theme` and `speed` to control the scene. IDs and environment names are labels, never file paths or execution permissions.

Open the file with **Studio → Import**. Studio imports the linear scene for editing and exports version 2 JSON. Keep the YAML as the source for ownership, assertions and destinations. Editing the scene doesn't update your Journey or carry verification evidence.

For visual-only demos, use Studio JSON or scripted YAML.

```yaml
version: 2
title: Check a project
theme: midnight
speed: 28
steps:
  - type: mytool check example.json
    emphasis: true
  - pause: 350
  - progress: 100
  - success: Project valid
```

Actions are `type`, `output`, `note`, `pause` (milliseconds), `progress` (0–100) and `success`. A success line is scripted. Use one action per step. Linear projects support up to 200 scene lines and 32 KiB of text. Branching Quickstart JSON requires the Quickstart Builder.

## Export and review

```sh
pnpm svgwire export --formats svg,static,png,html,markdown,json
pnpm svgwire export --readme README.md
pnpm svgwire check --against svgwire-out/<bundle>/manifest.json
```

Replace the last example's bundle placeholder with the printed folder name. `--formats` overrides the destination list. Animated SVG, finished-frame SVG and PNG, scripted HTML, fenced shell Markdown and editable Studio JSON are available. For video, import the JSON into Studio.

The CLI writes complete bundles under `svgwire-out/`. Each manifest records a SHA-256 fingerprint of the input text, step fingerprints, file hashes, byte sizes and whether evidence came from a local fixture. The input fingerprint identifies file content, not a Git release. Identical bundles are reused. Save generated assets you want to publish outside the ignored output directory. Treat previews and README candidates as private until reviewed.

`check --against` flags source changes and lists steps whose definitions changed. `check --readme` compares the documented block with the generated Markdown, including whitespace. Place these markers on their own lines around the fenced commands.

````markdown
<!-- svgwire:quickstart id="first-record" -->
```bash
exampledb get sample-001
```
<!-- /svgwire:quickstart -->
````

Use the full two-command block in the repository README for the default scaffold. `export --readme` writes a separate `README.candidate.md` with only the marked region replaced. Review the diff yourself. The CLI never updates the original README or pushes changes.

## Rehearse a release

```sh
pnpm svgwire verify --approve exampledb --readme README.md
pnpm svgwire verify --approve exampledb --release changed --candidate
pnpm svgwire verify --approve exampledb --release removed
```

The first command checks the sample README before starting the fixture. A mismatch blocks execution. The second demonstrates output drift and writes a review bundle from observed output. The third demonstrates a removed command. Failed assertions block dependent steps and produce no new bundle.

Approval only selects the bundled fixture and two hard-coded argument lists. It doesn't authorize shell scripts, package installation or external binaries. Each step is a separate noninteractive fixture process with a 5-second timeout and a 32 KiB output cap. This rehearsal doesn't establish compatibility with a real release.

## Project verification

Run these commands in the SVGWire checkout after installing workspace dependencies. This pilot supports independent, noninteractive CLI checks with one line of public output per step. The CLI requires a marked README, a Journey, a separate reviewed JSON profile, and an explicit approval fingerprint. It never executes the displayed shell text.

### Check the installed Node runtime

```sh
pnpm svgwire plan apps/cli/runtime.yaml --profile apps/cli/runtime.json --readme README.md
```

The example expects Node 24 and uses v24.11.0 as its public baseline. If your patch version differs, inspect `node --version` independently. Add that exact safe line to `publicOutputs` and rerun the plan to review a changed baseline. The built-in runner uses the same Node executable that launched the CLI, with only `--version`. No Docker installation is needed for this check.

Read the owner, environment, executable fingerprint, arguments, assertions and approved public text. Once you have reviewed them, replace APPROVED_HASH with the printed fingerprint.

```sh
pnpm --silent svgwire verify apps/cli/runtime.yaml --profile apps/cli/runtime.json --readme README.md --approve APPROVED_HASH --candidate --json > report.json
```

Open `report.json` on the Autopilot page to view per-step status, timing and fingerprints. Use UTF-8 redirection (PowerShell 7 or a POSIX shell). Keep reports private. They can contain local paths and public example text. Treat imported reports as untrusted, unsigned records. An approval fingerprint binds exact inputs and the runner artifact. It is not a digital signature or proof of authorship.

### Check a real CLI in a customer-owned Docker environment

1. Build or load a **trusted** Linux image containing the CLI and any public test data. Use a local disposable runner without secrets. Use only images you have reviewed, with no declared volumes or credentials. The verifier neither builds nor pulls images.
2. Obtain the local image ID with `docker image inspect --format "{{.Id}}" mytool:1.0`. Record the release provenance separately. Testing the pinned image alone cannot prove a public registry installation.
3. Create a profile outside untrusted change sets. Replace the placeholder with the full image ID. The Journey environment, step IDs and argument strings must match the profile in order. For this example the marked README must contain `mytool check sample.json` in a bash block, and the Journey needs a matching command and a zero exit assertion.

```json
{
  "version": 1,
  "runner": "docker",
  "environment": "linux-sample",
  "image": "sha256:REPLACE_WITH_64_LOWERCASE_HEX_DIGITS",
  "steps": [
    {"id":"check","argv":["mytool","check","sample.json"],"publicOutputs":["Project valid"]}
  ]
}
```

4. Run `pnpm svgwire plan journey.yaml --profile profile.json --readme README.md`. Review the actual command and outputs, then use `pnpm svgwire verify journey.yaml --profile profile.json --readme README.md --approve APPROVED_HASH --json`. Use `--candidate` to generate review files. Never automatically feed the plan hash back into verification on pull requests. Keep the verifier itself on trusted code.
5. Any change to the README, profile, Journey or executable/image ID requires another review. Do not approve output containing credentials. An unknown output line is withheld. Unexpected exits or missing required text fail the run. A new allowlisted result that satisfies the assertion is a change. A failed or blocked run skips later steps and produces no new review bundle.

Up to ten commands run in **separate fresh containers**. Steps cannot depend on files created by earlier steps. The verifier requests a read-only filesystem, no network, no host mounts, no capabilities, a non-root user, one CPU, 256 MiB of memory, 64 processes and a 16 MiB temporary filesystem. Each Docker CLI operation has a 10-second timeout and a 32 KiB capture limit per stream. Cleanup is attempted on failure. Check the runner for leftover containers after an interrupted process or daemon failure. No general host execution fallback exists.

## CI

Use `pnpm --silent svgwire check apps/cli/src/example.yaml --readme README.md --json` for machine-readable output. The workspace workflow runs the static comparison. An exit code of 0 means success, 1 means drift or a failed assertion, and 2 means invalid input or a blocked check. A changed but passing candidate still exits 1 so a maintainer can review the difference.
