import { plan, execute } from './runner.mjs';
import { parseArgs } from 'node:util';
import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { parseProject, formats, journeyScene } from '@svgwire/core/authoring';
import { compareBlock, markdown } from '@svgwire/core/blocks';
import { verify, digest } from './verify.mjs';
import { bundle, fingerprints } from './output.mjs';

const help = `SVGWire · local Quickstart tools

  pnpm svgwire init
  pnpm svgwire preview [project]
  pnpm svgwire export [project] [--formats svg,static,png,markdown,html,json]
  pnpm svgwire check [project] [--readme README.md] [--against manifest.json]
  pnpm svgwire plan PROJECT --readme FILE --profile FILE
  pnpm svgwire verify PROJECT --readme FILE --profile FILE --approve HASH [--candidate]
  pnpm svgwire verify [project] --approve exampledb [--release baseline|changed|removed]
                      [--readme README.md] [--candidate] [--formats svg,html]

Defaults to svgwire.yaml. Preview produces an offline HTML file.
Export and check never execute commands. Verify requires an approved profile or the bundled ExampleDB fixture.
Add --json for CI output. Exit codes: 0 passed, 1 changed or failed, 2 blocked or invalid.`;

function read(path, limit = 524288) {
  const stat = statSync(path);
  if (!stat.isFile() || stat.size > limit)
    throw Error('Expected a regular file no larger than ' + limit + ' bytes: ' + path);
  return readFileSync(path, 'utf8');
}
const commands = {
  init: [],
  preview: [],
  export: ['formats', 'readme'],
  check: ['readme', 'against'],
  plan: ['profile', 'readme'],
  verify: ['profile', 'approve', 'release', 'readme', 'candidate', 'formats'],
};
async function main(args) {
  const [command, ...rest] = args;
  if (!command || ['-h', '--help', 'help'].includes(command) || rest.includes('--help')) {
    console.log(help);
    return;
  }
  if (!Object.hasOwn(commands, command)) throw Error('Unknown command. Run pnpm svgwire --help.');
  const options = { json: { type: 'boolean' } };
  for (const k of commands[command]) options[k] = { type: k === 'candidate' ? 'boolean' : 'string' };
  const { values, positionals } = parseArgs({ args: rest, allowPositionals: true, options });
  if (positionals.length > (command === 'init' ? 0 : 1))
    throw Error('Unexpected argument. Run pnpm svgwire --help.');
  if (command === 'init') {
    try {
      writeFileSync('svgwire.yaml', readFileSync(new URL('./example.yaml', import.meta.url)), {
        flag: 'wx',
      });
    } catch (e) {
      if (e.code === 'EEXIST') throw Error('svgwire.yaml already exists. Nothing was overwritten.');
      throw e;
    }
    return { status: 'created', file: 'svgwire.yaml', next: 'pnpm svgwire preview' };
  }
  const path = positionals[0] ?? 'svgwire.yaml';
  const text = read(path);
  const { journey, scene } = parseProject(text);
  const source = digest(text);
  const info = { source, project: journey?.id ?? scene.title };
  const requested = values.formats?.split(',') ??
    journey?.destinations ?? ['svg', 'static', 'html', 'json'];
  if (requested.some((f) => !formats.includes(f)) || new Set(requested).size !== requested.length)
    throw Error(
      'Unsupported or duplicate format. Choose ' +
        formats.join(', ') +
        '. For video, open scene JSON in Studio.',
    );
  if (command === 'verify' && !values.candidate && values.formats)
    throw Error('--formats needs --candidate when verifying.');
  if (values.readme !== undefined && !journey)
    throw Error('README checks require a Journey with a block ID.');
  const block =
    values.readme !== undefined
      ? compareBlock(read(values.readme, 2097152), journey.id, markdown(scene))
      : undefined;
  if (block) info.readme = { file: values.readme, line: block.line, matches: block.matches };
  if (command === 'check') {
    let changed = block?.matches === false;
    if (values.against !== undefined) {
      const prev = JSON.parse(read(values.against));
      if (
        prev.version !== 1 ||
        !Array.isArray(prev.steps) ||
        !Array.isArray(prev.files) ||
        typeof prev.source !== 'string'
      )
        throw Error('Choose an SVGWire manifest.');
      const before = new Map(prev.steps.map((s) => [s.id, s.source]));
      const after = new Map(fingerprints(journey).map((s) => [s.id, s.source]));
      info.staleSteps = [...new Set([...before.keys(), ...after.keys()])].filter(
        (id) => before.get(id) !== after.get(id),
      );
      info.sourceChanged = source !== prev.source;
      changed ||= info.sourceChanged || info.staleSteps.length > 0;
    }
    return { ...info, status: changed ? 'changed' : 'valid', execution: 'none' };
  }
  let run,
    output = scene;
  if (command === 'verify' || command === 'plan') {
    if (!journey) throw Error('Verification requires a version 1 Journey. Studio scenes are scripted.');
    if (block && !block.matches)
      return {
        ...info,
        status: 'blocked',
        reason: 'README commands differ. Review the marked block before running.',
        execution: 'none',
      };
    if (values.profile !== undefined || command === 'plan') {
      if (!values.profile || !block || values.release !== undefined)
        throw Error(
          'Provide --profile and --readme. Fixture --release is unavailable for project checks.',
        );
      const review = plan(read(values.profile, 65536), journey, source, block.candidate);
      if (command === 'plan') return { ...info, status: 'review', execution: 'none', review };
      run = execute(review, values.approve);
      if (
        digest(read(path)) !== source ||
        digest(read(values.profile, 65536)) !== review.profile ||
        digest(read(values.readme, 2097152)) !== review.readme
      )
        throw Error('Inputs changed during verification. Review the plan again.');
      info.evidence = {
        version: 1,
        runner: review.runner,
        artifact: review.artifact,
        profile: review.profile,
        approval: review.approval,
        readme: review.readme,
        owner: review.owner,
        environment: review.environment,
      };
    } else run = verify(journey, values.approve, values.release);
    info.release = run.release;
    info.steps = run.results.map(({ id, status, exit, output, reason, elapsedMs, container }, i) => ({
      id,
      status,
      exit,
      reason,
      elapsedMs,
      container,
      ...(status === 'changed' ? { previous: journey.steps[i].output ?? null, observed: output } : {}),
    }));
    if (!values.candidate || ['failed', 'blocked'].includes(run.status))
      return { ...info, status: run.status };
    output = journeyScene({
      ...journey,
      steps: journey.steps.map((s, i) => ({ ...s, output: run.results[i].output })),
    });
  }
  const mode = command === 'verify' ? 'candidate' : command;
  const result = await bundle({
    scene: output,
    source,
    journey,
    mode,
    formats: command === 'preview' ? ['html'] : requested,
    run,
    readme: block?.candidate,
  });
  return {
    ...info,
    status: run?.status ?? (result.unchanged ? 'unchanged' : 'created'),
    ...result,
    ...(!run ? { execution: 'none' } : {}),
    ...(command === 'preview'
      ? { open: pathToFileURL(join(result.target, 'quickstart.html')).href }
      : {}),
  };
}

const args = process.argv.slice(2);
const machine = args.includes('--json');
try {
  const report = await main(args);
  if (report) {
    if (machine) console.log(JSON.stringify(report));
    else {
      console.log(
        'SVGWire · ' +
          report.status +
          (report.project ? ' · ' + report.project : '') +
          (report.release
            ? ' · ' + (report.evidence?.runner ?? 'ExampleDB fixture') + ' / ' + report.release
            : ''),
      );
      if (report.execution === 'none') console.log('Static only. No commands ran.');
      if (report.readme)
        console.log(
          report.readme.file +
            ':' +
            report.readme.line +
            ' · ' +
            (report.readme.matches ? 'commands match' : 'commands differ'),
        );
      if (report.review) {
        const { approval, ...details } = report.review;
        console.log(JSON.stringify(details, null, 2));
        console.log('After reviewing this plan, pass --approve ' + approval + ' to verify.');
      }
      if (report.reason) console.log(report.reason);
      if (report.sourceChanged) console.log('The project differs from the manifest.');
      if (report.staleSteps?.length) console.log('Stale steps: ' + report.staleSteps.join(', '));
      for (const s of report.steps ?? []) {
        console.log('  ' + s.id + ' · ' + s.status + (s.exit != null ? ' · exit ' + s.exit : ''));
        if (s.reason) console.log('    ' + s.reason + (s.container ? ' · ' + s.container : ''));
        if (s.status === 'changed')
          console.log('    - ' + (s.previous ?? '(no sample)') + '\n    + ' + s.observed);
      }
      if (report.file) console.log(report.file + ' · Next: ' + report.next);
      if (report.target) console.log((report.unchanged ? 'Reused ' : 'Created ') + report.target);
      for (const f of report.files ?? []) console.log('  ' + f.name + ' · ' + f.bytes + ' bytes');
      if (report.open) console.log('Open ' + report.open);
    }
    process.exitCode =
      report.status === 'blocked' ? 2 : ['changed', 'failed'].includes(report.status) ? 1 : 0;
  }
} catch (e) {
  const message = e instanceof Error ? e.message : 'Unable to process project.';
  if (machine) console.log(JSON.stringify({ status: 'blocked', reason: message }));
  else console.error('SVGWire · ' + message);
  process.exitCode = 2;
}
