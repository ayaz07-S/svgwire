import JSZip from 'jszip';
import { asset, getScene, guide, titles, type Asset, type Kit } from './assets.ts';
import { download } from '@svgwire/renderer/scene';

async function png(svg: string) {
  const image = new Image();
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    image.src = url;
    await image.decode();
    if (
      image.naturalHeight > 8192 ||
      image.naturalWidth > 8192 ||
      image.naturalHeight * image.naturalWidth > 12000000
    )
      throw Error('Shorten the code example before exporting an image.');
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    canvas.getContext('2d')!.drawImage(image, 0, 0);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(Error('Could not create PNG.')))),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}
export async function file(k: Kit, id: Asset) {
  const content = asset(k, id);
  const ext =
    id === 'social' || id === 'snippet'
      ? 'png'
      : id === 'report'
        ? 'txt'
        : id === 'walkthrough'
          ? 'html'
          : 'svg';
  const type = ext === 'svg' ? 'image/svg+xml' : ext === 'txt' ? 'text/plain' : 'text/html';
  return {
    name: id + '.' + ext,
    blob: ext === 'png' ? await png(content) : new Blob([content], { type }),
    content,
  };
}
export async function bundle(k: Kit, selection: Asset[]) {
  const zip = new JSZip();
  const entries: { name: string; asset: string; revision: string; approval: string }[] = [];
  const instructions = [
    '# Launch assets',
    '',
    'Source: ' +
      (k.source.repo
        ? 'https://github.com/' + k.source.repo + '/tree/' + k.source.revision
        : k.source.revision),
    'Created with SVGWire. Check redistribution rights for the source material.',
    'Examples are scripted. Review edits before publishing. Keep source files and the manifest for your records.',
    '',
  ];
  function add(name: string, asset: string, data: string | Uint8Array) {
    zip.file(name, data);
    entries.push({ name, asset, revision: k.source.revision, approval: 'Approved for export' });
  }
  const short = {
    name: k.name,
    description: k.description,
    technologies: k.technologies,
    theme: k.theme,
    accent: k.accent,
    font: k.font,
    compact: k.compact,
  };
  for (const id of selection) {
    const { blob, content, name } = await file(k, id);
    add(name, id, new Uint8Array(await blob.arrayBuffer()));
    if (name.endsWith('.png')) add('source/' + id + '.svg', id, content);
    if (id === 'demo' || id === 'install' || id === 'snippet' || id === 'walkthrough')
      add(
        'source/' + id + '.json',
        id,
        JSON.stringify(id === 'walkthrough' ? guide(k) : getScene(k, id), null, 2),
      );
    instructions.push(
      '## ' + titles[id],
      id === 'report'
        ? 'Open report.txt to review detected references.'
        : id === 'social'
          ? 'Upload social.png as the GitHub social preview.'
          : id === 'walkthrough'
            ? '<iframe src="./walkthrough.html" title="Scripted walkthrough" width="100%" height="560" sandbox="allow-scripts"></iframe>'
            : '![' + titles[id] + '](./' + name + ')',
      '',
    );
  }
  add('source/branding.json', 'branding', JSON.stringify({ ...short, overrides: k.overrides }, null, 2));
  add('USAGE.md', 'instructions', instructions.join('\n'));
  zip.file(
    'manifest.json',
    JSON.stringify(
      {
        source: k.source.repo || k.source.revision,
        revision: k.source.revision,
        approval: 'Approved for export',
        files: entries,
      },
      null,
      2,
    ),
  );
  const data = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  download((k.name.replace(/[^\w-]+/g, '-') || 'project') + '-launch-kit.zip', data);
}
