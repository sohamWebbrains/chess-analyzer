import { readFileSync } from 'node:fs';

const HEADERS_FILE = new URL('../public/_headers', import.meta.url);

export function parseHeaders(text) {
  const rules = [];
  for (const line of text.split('\n').filter((content) => content.trim())) {
    if (line.startsWith('/')) {
      rules.push({ pattern: line.trim(), headers: [] });
      continue;
    }
    const colon = line.indexOf(':');
    rules.at(-1).headers.push([line.slice(0, colon).trim(), line.slice(colon + 1).trim()]);
  }
  return rules;
}

const covers = (pattern, path) => (pattern.endsWith('*') ? path.startsWith(pattern.slice(0, -1)) : path === pattern);

export const headersFor = (rules, path) => rules.filter(({ pattern }) => covers(pattern, path)).flatMap(({ headers }) => headers);

export const readSiteHeaders = () => parseHeaders(readFileSync(HEADERS_FILE, 'utf8'));

export const previewSiteHeaders = () => ({
  name: 'preview-site-headers',
  configurePreviewServer({ middlewares }) {
    const rules = readSiteHeaders();
    middlewares.use((request, response, next) => {
      const { pathname } = new URL(request.url, 'http://localhost');
      headersFor(rules, pathname).forEach(([name, value]) => response.setHeader(name, value));
      next();
    });
  },
});
