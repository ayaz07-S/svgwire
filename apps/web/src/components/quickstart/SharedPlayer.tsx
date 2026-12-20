import { useState, useEffect } from 'react';
import { decode } from '@svgwire/quickstart/model';
import { player } from '@svgwire/quickstart/player';
export function SharedPlayer() {
  const [content, set] = useState<string>();
  useEffect(() => {
    function load() {
      try {
        set(player(decode(location.hash.slice(1))));
      } catch {
        set('');
      }
    }
    load();
    window.addEventListener('hashchange', load);
    return () => window.removeEventListener('hashchange', load);
  }, []);
  if (content === undefined) return null;
  if (!content)
    return (
      <p>
        This tutorial link is incomplete or invalid. Ask the author for a new link or{' '}
        <a href="/quickstart">open the builder</a>.
      </p>
    );
  return (
    <iframe sandbox="allow-scripts" allow="clipboard-write" title="Shared simulation" srcDoc={content} />
  );
}
