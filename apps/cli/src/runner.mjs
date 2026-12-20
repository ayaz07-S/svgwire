import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { digest } from './verify.mjs';

const token = /^[a-zA-Z0-9._:/@+=,-]+$/;
const imageId = /^sha256:[a-f0-9]{64}$/;
const limits = { seconds: 10, bytes: 32768, memory: '256m', cpus: 1, pids: 64 };

function fields(obj, names) {
  if (
    !obj ||
    typeof obj !== 'object' ||
    Array.isArray(obj) ||
    Object.keys(obj).length !== names.length ||
    !names.every((k) => Object.hasOwn(obj, k))
  )
    throw Error('Invalid profile. Expected fields ' + names.join(', ') + '.');
}

// No execution at review time, including image pulls and Docker inspection.
export function plan(profileText, journey, source, readme) {
  if (!journey || !readme) throw Error('Supply a Journey, --profile and --readme for a project check.');
  let profile;
  try {
    profile = JSON.parse(profileText);
  } catch {
    throw Error('Invalid runner profile JSON.');
  }
  const docker = profile?.runner === 'docker';
  fields(profile, ['version', 'runner', 'environment', 'steps', ...(docker ? ['image'] : [])]);
  if (
    profile.version !== 1 ||
    (!docker && profile.runner !== 'node-version') ||
    profile.environment !== journey.environment
  )
    throw Error('Check the runner version and Journey environment.');
  if (docker && !imageId.test(typeof profile.image === 'string' ? profile.image : ''))
    throw Error('Pin a local Docker image by its full sha256 image ID.');
  if (
    !Array.isArray(profile.steps) ||
    profile.steps.length !== journey.steps.length ||
    profile.steps.length > 10
  )
    throw Error('The profile must cover every Journey step in order (up to 10).');
  const steps = profile.steps.map((p, i) => {
    fields(p, ['id', 'argv', 'publicOutputs']);
    const s = journey.steps[i];
    if (
      !Array.isArray(p.argv) ||
      !p.argv.length ||
      p.argv.length > 64 ||
      !p.argv.every((x) => typeof x === 'string' && x.length <= 512 && token.test(x)) ||
      p.argv[0].startsWith('-') ||
      p.id !== s.id ||
      p.argv.join(' ') !== s.command ||
      s.expect.exit_code !== 0
    )
      throw Error('Step ' + s.id + ' does not match approved arguments or exit policy. Nothing ran.');
    if (!docker && s.command !== 'node --version')
      throw Error('The built-in runtime check only supports node --version.');
    if (
      !Array.isArray(p.publicOutputs) ||
      !p.publicOutputs.length ||
      p.publicOutputs.length > 10 ||
      !p.publicOutputs.every(
        (x) =>
          typeof x === 'string' &&
          x.trim() === x &&
          x.length > 0 &&
          x.length <= 2048 &&
          !/[\x00-\x1f\x7f-\x9f]/.test(x),
      ) ||
      (s.output !== undefined && !p.publicOutputs.includes(s.output))
    )
      throw Error('Review the public output allowlist for ' + s.id + '.');
    return { ...p, expect: s.expect, baseline: s.output };
  });
  const artifact = docker ? profile.image : digest(readFileSync(process.execPath));
  const details = {
    version: 1,
    runner: profile.runner,
    artifact,
    environment: profile.environment,
    journey: journey.id,
    owner: journey.owner,
    source,
    readme: digest(readme),
    profile: digest(profileText),
    limits,
    steps,
  };
  return { ...details, approval: digest(JSON.stringify(details)) };
}

function invoke(program, args) {
  return spawnSync(program, args, {
    shell: false,
    windowsHide: true,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout: limits.seconds * 1000,
    maxBuffer: limits.bytes,
    killSignal: 'SIGKILL',
    ...(program === process.execPath ? { env: {} } : {}),
  });
}
function fault(run) {
  if (run.error?.code === 'ETIMEDOUT') return 'time limit exceeded';
  if (run.error?.code === 'ENOBUFS') return 'output limit exceeded';
  if (run.error || run.signal || run.status === null) return 'runner unavailable';
}
export function containerArgs(image, argv) {
  return [
    'create',
    '--pull=never',
    '--network=none',
    '--read-only',
    '--cap-drop=ALL',
    '--security-opt=no-new-privileges',
    '--user=65534:65534',
    '--pids-limit=' + limits.pids,
    '--memory=' + limits.memory,
    '--cpus=' + limits.cpus,
    '--tmpfs=/tmp:rw,noexec,nosuid,nodev,size=16m',
    '--log-driver=none',
    '--entrypoint',
    argv[0],
    image,
    ...argv.slice(1),
  ];
}

// Each command gets a fresh, disposable container. No repository, credentials
// or Docker socket are mounted. Only remove a container ID returned by create.
function isolated(image, argv, call) {
  const docker = (...args) => call('docker', args);
  const imageInfo = docker('image', 'inspect', '--format', '{{json .Config.Volumes}}', image);
  if (fault(imageInfo) || imageInfo.status !== 0)
    return { reason: 'Docker unavailable or pinned image missing' };
  if (!['null', '{}'].includes(imageInfo.stdout.trim()))
    return { reason: 'images with declared volumes are unsupported' };
  const created = docker(...containerArgs(image, argv));
  const id = created.stdout?.trim();
  if (fault(created) || created.status !== 0 || !id || !/^[0-9a-f]{64}$/.test(id))
    return { reason: 'container creation blocked' };
  let result;
  try {
    const start = docker('start', '--attach', id);
    const reason = fault(start);
    if (reason) result = { reason };
    else {
      const inspect = docker('inspect', '--format', '{{json .State}}', id);
      const state = inspect.status === 0 ? JSON.parse(inspect.stdout) : null;
      if (
        !state ||
        state.Status !== 'exited' ||
        state.Error ||
        state.OOMKilled ||
        !Number.isInteger(state.ExitCode) ||
        (start.status !== 0 && state.ExitCode === 0)
      )
        result = { reason: 'container did not exit cleanly' };
      else result = { exit: state.ExitCode, stdout: start.stdout };
    }
  } catch {
    result = { reason: 'container inspection failed' };
  } finally {
    const cleanup = docker('rm', '--force', '--volumes', id);
    if (fault(cleanup) || cleanup.status !== 0)
      result = { reason: 'container cleanup failed', container: id };
  }
  return result;
}

export function execute(review, approval, call = invoke) {
  if (approval !== review.approval)
    throw Error('Missing or stale approval. Review the plan again before verifying.');
  const results = [];
  let status = 'passed';
  for (const s of review.steps) {
    if (status === 'failed' || status === 'blocked') {
      results.push({ id: s.id, status: 'skipped' });
      continue;
    }
    const start = performance.now();
    let result;
    if (review.runner === 'docker') result = isolated(review.artifact, s.argv, call);
    else {
      const run = call(process.execPath, ['--version']);
      result = { reason: fault(run), exit: run.status, stdout: run.stdout };
    }
    const row = { id: s.id, exit: result.exit, elapsedMs: Math.round(performance.now() - start) };
    const output = result.stdout?.replace(/\r?\n$/, '');
    if (result.reason) {
      row.status = 'blocked';
      row.reason = result.reason;
      if (result.container) row.container = result.container;
    } else if (result.exit !== 0) {
      row.status = 'failed';
      row.reason = 'unexpected exit code';
    } else if (!output?.includes(s.expect.output_contains)) {
      row.status = 'failed';
      row.reason = 'required text missing';
    } else if (!s.publicOutputs.includes(output)) {
      row.status = 'blocked';
      row.reason = 'unreviewed output withheld';
    } else {
      row.status = s.baseline === undefined || s.baseline === output ? 'passed' : 'changed';
      row.output = output;
    }
    if (row.status !== 'passed') status = row.status;
    results.push(row);
  }
  return {
    kind: review.runner,
    release: review.artifact,
    approval,
    profile: review.profile,
    readme: review.readme,
    status,
    results,
  };
}
