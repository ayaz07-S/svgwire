import { analyze, readRepo, repositoryName, referenceStatus } from '@svgwire/github/readme';
import { strip, terminal, type Scene } from '@svgwire/renderer/scene';

export type Source = {
  repo: string;
  revision: string;
  path: string;
  name: string;
  description: string;
  language: string;
  files: string[];
  text: string;
  status: string[];
};
export const example: Source = {
  repo: '',
  revision: 'Sample',
  path: 'README.md',
  name: 'Branchline',
  description: 'Explore your Git history from the terminal.',
  language: 'TypeScript',
  files: ['pnpm-lock.yaml'],
  status: [],
  text: '# Branchline\n## Install\n```sh\npnpm add -g branchline\n```\n## Quickstart\n```console\n$ branchline log --limit 2\n711ac8d   Add a new theme\n2ca40a1   Update README\n```\n## Features\n- Filter commits by author\n- Compare two branches\n- Preview file changes',
};
export function pasted(text: string): Source {
  if (!text.trim() || new TextEncoder().encode(text).length > 524288)
    throw Error('Paste a README up to 512 KiB.');
  return {
    repo: '',
    revision: 'Pasted text',
    path: 'README.md',
    name: '',
    description: '',
    language: '',
    files: [],
    text,
    status: [],
  };
}
async function api(path: string) {
  const response = await fetch('https://api.github.com/repos/' + path, {
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok)
    throw Error(
      'GitHub returned ' +
        response.status +
        '. Check the public repository and revision, or paste README text.',
    );
  return response.json();
}
export async function github(input: string, ref: string): Promise<Source> {
  const repo = repositoryName(input);
  const meta = await api(repo);
  const commits = await api(
    repo + '/commits?per_page=1&sha=' + encodeURIComponent(ref.trim() || meta.default_branch),
  );
  const revision = commits[0]?.sha;
  if (typeof revision !== 'string' || !/^[a-f0-9]{40}$/.test(revision))
    throw Error('No matching commit found.');
  const [doc, tree] = await Promise.all([
    readRepo(repo, revision),
    api(repo + '/git/trees/' + revision + '?recursive=1').catch(() => null),
  ]);
  const files: string[] = tree?.tree?.map((item: { path: string }) => item.path) || [];
  const links = analyze(doc.text).links;
  return {
    repo,
    revision,
    path: doc.path,
    text: doc.text,
    name: meta.name,
    description: meta.description || '',
    language: meta.language || '',
    files: files.filter((x) => !x.includes('/')),
    status:
      tree && (!tree.truncated || files.includes(doc.path))
        ? referenceStatus(tree, doc.path, doc.sha, links)
        : [],
  };
}
export const installPattern =
  /^(?:\$\s*)?(?:(?:npm|pnpm|yarn|bun)\s+(?:i|install|add|ci)\b|(?:pip3?|pipx|uv|cargo|go|brew|gem|composer)\s+(?:pip\s+)?(?:install|get|require|add)\b|dotnet tool install\b)/i;
const clean = (t: string) =>
  strip(t)
    .replace(/!?(?:\[([^\]]*)\]\([^)]*\))/g, '$1')
    .replace(/<[^>]*>|[*`]/g, '')
    .trim();
export function inspect(source: Source) {
  const { text, files } = source;
  const report = analyze(text);
  const examples = report.examples.slice(0, 80);
  const code: string[] = [];
  const features: string[] = [];
  let feature = false,
    fence = '',
    snippet = '',
    description = '',
    title = '';
  for (const raw of text.split(/\r?\n/)) {
    const match = raw.match(/^\s*(`{3,}|~{3,})\s*([\w+-]*)/);
    if (fence) {
      if (match && match[1].startsWith(fence) && !match[2]) {
        if (snippet.trim()) code.push(snippet.slice(1).trimEnd());
        snippet = '';
        fence = '';
      } else if (snippet) snippet += raw + '\n';
      continue;
    }
    if (match) {
      fence = match[1];
      if (
        /^(js|javascript|ts|typescript|tsx|jsx|python|py|rust|go|java|ruby|php|json|sql|css|html|c|cpp)$/i.test(
          match[2],
        )
      )
        snippet = '\n';
      continue;
    }
    if (!title && raw.startsWith('# ')) title = clean(raw.slice(2));
    if (raw.startsWith('#')) feature = /^#+\s+.*\b(features|highlights|capabilities)\b/i.test(raw);
    if (feature && /^[-*+]\s+/.test(raw)) features.push(clean(raw.slice(2)));
    if (!description && /^[\p{L}\p{N}]/u.test(raw) && raw.length > 12) description = clean(raw);
  }
  const tags = new Set<string>();
  if (source.language) tags.add(source.language);
  for (const [name, file, pattern] of [
    ['pnpm', 'pnpm-lock.yaml', /\bpnpm\b/],
    ['npm', 'package-lock.json', /\bnpm\b/],
    ['Yarn', 'yarn.lock', /\byarn\b/],
    ['Bun', 'bun.lock', /\bbun\b/],
    ['Cargo', 'Cargo.lock', /\bcargo\b/],
    ['pip', 'requirements.txt', /\bpip3?\b/],
    ['Astro', 'astro.config.', /\bastro\b/i],
    ['Next.js', 'next.config.', /\bNext\.js\b/i],
    ['React', 'vite.config.react', /\bReact\b/],
    ['Vue', 'vue.config.', /\bVue\b/],
    ['Svelte', 'svelte.config.', /\bSvelte\b/],
    ['TypeScript', 'tsconfig.json', /\bTypeScript\b/],
    ['Python', 'pyproject.toml', /\bPython\b/],
    ['Go', 'go.mod', /\bgo (build|run|get)\b/],
  ] as const) {
    if (files.some((f) => f.startsWith(file)) || pattern.test(text)) tags.add(name);
  }
  const installs = examples.flatMap((ex) =>
    ex.code
      .split('\n')
      .filter((l) => installPattern.test(l.trim()))
      .map((line) => ({ ...ex, code: line.trim() })),
  );
  const usage =
    examples.find((e) =>
      e.code.split('\n').some((line) => line.trim() && !installPattern.test(line.trim())),
    ) || examples[0];
  return {
    title: (title || source.name).slice(0, 48),
    description: (source.description || description).slice(0, 155),
    features: features
      .filter(Boolean)
      .slice(0, 3)
      .map((s) => s.slice(0, 64))
      .join('\n'),
    technologies: [...tags].slice(0, 5).join(' · '),
    examples,
    installs,
    usage,
    code: code.slice(0, 30),
    links: report.links,
    unclosed: report.unclosed,
  };
}
export function toScene(title: string, code: string, kind: 'demo' | 'install' | 'snippet'): Scene {
  const lines: Scene['lines'] =
    kind === 'snippet'
      ? code.split(/\r?\n/).map((text) => ({ type: 'out', text }))
      : /^\s*\$ /m.test(code)
        ? terminal(code)
        : code
            .trim()
            .split(/\r?\n/)
            .map((text) => ({ type: 'cmd', text }));
  return { version: 2, title, theme: 'midnight', speed: 28, lines };
}
