import {
  mkdirSync,
  writeFileSync,
  readFileSync,
  renameSync,
  mkdtempSync,
  lstatSync,
  readdirSync,
  unlinkSync,
  rmdirSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { render, layout } from '@svgwire/renderer/scene';
import { player } from '@svgwire/quickstart/player';
import { fromScene } from '@svgwire/quickstart/model';
import { markdown } from '@svgwire/core/blocks';
import { digest } from './verify.mjs';

const json = (value) => JSON.stringify(value, null, 2) + '\n';
const filenames = {
  svg: 'demo.svg',
  static: 'still.svg',
  json: 'scene.json',
  html: 'quickstart.html',
  markdown: 'quickstart.md',
  png: 'still.png',
};

async function produce(scene, format) {
  switch (format) {
    case 'svg':
      return render(scene);
    case 'static':
      return render(scene, false);
    case 'markdown':
      return markdown(scene) + '\n';
    case 'html':
      return player(fromScene(scene));
    case 'json':
      return json(scene);
    case 'png': {
      const { w, h } = layout(scene);
      if (w * h > 12000000 || w > 8192 || h > 8192)
        throw Error('PNG too large. Shorten the scene or select SVG with --formats svg.');
      const { default: sharp } = await import('sharp');
      return sharp(Buffer.from(render(scene, false)), { limitInputPixels: 12000000 })
        .png()
        .toBuffer();
    }
    default:
      throw Error('Unknown export format.');
  }
}

const stat = (p) => lstatSync(p, { throwIfNoEntry: false });

// Stage complete bundles alongside their final directory. Never follow output
// links or overwrite a previous bundle, even if a user edited generated files.
function save(files, folder) {
  const root = resolve('svgwire-out');
  if (!stat(root)) mkdirSync(root);
  if (!stat(root)?.isDirectory()) throw Error('svgwire-out must be a real directory.');
  const target = join(root, folder);
  if (stat(target)) {
    if (
      !stat(target).isDirectory() ||
      readdirSync(target).length !== files.size ||
      [...files].some(([name, bytes]) => {
        const path = join(target, name);
        const s = stat(path);
        return !s?.isFile() || s.size !== bytes.length || !readFileSync(path).equals(bytes);
      })
    )
      throw Error('The destination was modified. Move it aside before exporting again.');
    return { target, unchanged: true };
  }
  const temp = mkdtempSync(join(root, '.pending-'));
  const written = [];
  try {
    for (const [name, bytes] of files) {
      const path = join(temp, name);
      writeFileSync(path, bytes, { flag: 'wx' });
      written.push(path);
    }
    renameSync(temp, target);
    return { target, unchanged: false };
  } catch (e) {
    for (const path of written) unlinkSync(path);
    rmdirSync(temp);
    throw e;
  }
}

export function fingerprints(journey) {
  return (
    journey?.steps.map((s) => ({
      id: s.id,
      source: digest(JSON.stringify([journey.environment, s])),
    })) ?? []
  );
}

export async function bundle({ scene, journey, source, mode, formats, run, readme }) {
  const files = new Map();
  for (const format of formats) files.set(filenames[format], Buffer.from(await produce(scene, format)));
  if (readme !== undefined) files.set('README.candidate.md', Buffer.from(readme));
  const steps = fingerprints(journey);
  const manifest = {
    version: 1,
    mode,
    source,
    journey: journey?.id,
    owner: journey?.owner,
    environment: journey?.environment,
    approval: 'review required',
    steps,
    evidence: run
      ? {
          kind: run.kind ?? 'local fixture',
          profile: run.profile,
          approval: run.approval,
          readme: run.readme,
          release: run.release,
          fixture: run.runner,
          node: run.kind === 'docker' ? undefined : process.version,
          status: run.status,
          results: run.results.map(({ id, status, exit }) => ({ id, status, exit })),
        }
      : { kind: 'scripted' },
    files: [...files].map(([name, bytes]) => ({
      name,
      bytes: bytes.length,
      sha256: digest(bytes),
      source,
      steps: steps.map((s) => s.id),
      approval: 'review required',
    })),
  };
  const data = Buffer.from(json(manifest));
  files.set('manifest.json', data);
  return { ...save(files, mode + '-' + digest(data).slice(0, 16)), files: manifest.files };
}
