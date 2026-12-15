import { readFileSync } from 'node:fs';
import { routes } from './routes.js';

it('keeps the HTTP test matrix in sync with the documented methods and paths', () => {
  const markdown = readFileSync(
    new URL('../../plan/api-stubs.md', import.meta.url),
    'utf8',
  );
  const documented = new Set(
    Array.from(
      markdown.matchAll(
        /`((?:GET|POST|PUT|PATCH|DELETE) \/[^?` ]+)(?:\?[^`]*)?`/g,
      ),
      (match) => match[1],
    ),
  );
  expect([...routes].sort()).toEqual([...documented].sort());
});
