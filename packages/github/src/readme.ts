export function analyze(text: string) {
  const examples: { name: string; code: string; line: number }[] = [];
  const links: { path: string; line: number }[] = [];
  let commandsTable = false;
  let heading = 'Quickstart',
    fence = '',
    start = 0,
    shell = false;
  const lines = text.split(/\r?\n/);
  lines.forEach((line, i) => {
    const match = line.match(/^\s*(`{3,}|~{3,})\s*([\w-]*)/);
    if (fence) {
      if (match && match[1][0] === fence[0] && match[1].length >= fence.length && !match[2]) {
        const code = lines.slice(start, i).join('\n').trim();
        if (shell && code) examples.push({ name: heading, code, line: start + 1 });
        fence = '';
      }
    } else if (match) {
      fence = match[1];
      start = i + 1;
      shell = /^(sh|bash|shell|console|zsh|terminal|shellscript)$/i.test(match[2]);
    } else {
      if (!line.trimStart().startsWith('|')) commandsTable = false;
      if (/^\s*\|\s*commands?\s*\|/i.test(line)) commandsTable = true;
      const row = commandsTable && line.match(/^\s*\|\s*\x60([^\x60]+)\x60\s*\|\s*([^|]*)/);
      if (row) examples.push({ name: row[2].trim() || heading, code: row[1], line: i + 1 });
      if (/^#+ /.test(line)) heading = line.replace(/^#+ +/, '');
      for (const hit of line.matchAll(/\]\(([^\s)#]+)[^)]*\)/g)) {
        if (!/^(?:[a-z]+:|\/\/)/i.test(hit[1])) links.push({ path: hit[1], line: i + 1 });
      }
    }
  });
  return { examples, links, unclosed: !!fence };
}
export function repositoryName(input: string) {
  const m = input.trim().match(/^(?:https:\/\/github\.com\/)?([\w-]+)\/([\w.-]+?)\/?$/i);
  if (!m || /^(?:\.*)(?:\.git)?$/.test(m[2]))
    throw Error('Use a public GitHub URL or owner/repository.');
  return m[1] + '/' + m[2].replace(/\.git$/, '');
}

export async function readRepo(input: string, revision = '') {
  const repo = repositoryName(input);
  const res = await fetch(
    'https://api.github.com/repos/' +
      repo +
      '/readme' +
      (revision ? '?ref=' + encodeURIComponent(revision) : ''),
    {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(12000),
    },
  );
  if (!res.ok) throw Error('GitHub returned ' + res.status + '. Paste README text instead.');
  const file = await res.json();
  if (!file.content || file.size > 524288)
    throw Error('README unavailable or larger than 512 KiB. Paste a section instead.');
  return {
    repo,
    path: String(file.path || 'README.md'),
    sha: String(file.sha),
    text: new TextDecoder().decode(Uint8Array.from(atob(file.content), (c) => c.charCodeAt(0))),
  };
}

export async function checkReferences(
  repo: string,
  path: string,
  sha: string,
  links: { path: string }[],
) {
  const res = await fetch('https://api.github.com/repos/' + repo + '/git/trees/HEAD?recursive=1', {
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) throw Error('Repository file list unavailable. References remain unchecked.');
  const tree: { truncated: boolean; tree: { path: string; sha: string }[] } = await res.json();
  return referenceStatus(tree, path, sha, links);
}
export function referenceStatus(
  tree: { truncated: boolean; tree: { path: string; sha: string }[] },
  path: string,
  sha: string,
  links: { path: string }[],
) {
  const entries = new Map(tree.tree.map((item) => [item.path, item.sha]));
  if (entries.get(path) !== sha)
    throw Error('README revision changed or unavailable. Import the latest revision.');
  return links.map((link) => {
    try {
      const url = new URL(link.path, 'https://local.invalid/' + path);
      if (url.origin !== 'https://local.invalid') return 'Unknown';
      const target = decodeURIComponent(url.pathname).replace(/^\//, '').replace(/\/$/, '');
      return !target || entries.has(target) ? 'Found' : tree.truncated ? 'Unknown' : 'Missing';
    } catch {
      return 'Unknown';
    }
  });
}
