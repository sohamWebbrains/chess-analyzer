import { readdir, readFile, writeFile } from 'node:fs/promises';

const appDir = new URL('../', import.meta.url);
const ADDED_BY_THE_BUILD = ['workbox-core', 'workbox-precaching', 'workbox-routing', 'workbox-strategies', 'workbox-window'];
const ONLY_FOR_EDITORS = ['@types/node', 'undici-types'];
const LICENCE_FILE = /^(licen[cs]e|copyrightnotice)/i;
const LINE = '-'.repeat(100);

const { packages } = JSON.parse(await readFile(new URL('package-lock.json', appDir), 'utf8'));
const nameOf = (path) => path.split('node_modules/').at(-1);
const isShipped = ([path, { dev }]) => path && (ADDED_BY_THE_BUILD.includes(nameOf(path)) || (!dev && !ONLY_FOR_EDITORS.includes(nameOf(path))));

async function readLicence(path) {
  const folder = new URL(`${path}/`, appDir);
  const names = (await readdir(folder)).filter((name) => LICENCE_FILE.test(name)).sort();
  const texts = await Promise.all(names.map((name) => readFile(new URL(name, folder), 'utf8')));
  return texts.map((text) => text.replaceAll('\r', '').trim()).join('\n\n');
}

const namesByText = new Map();
for (const [path, { version, license }] of Object.entries(packages).filter(isShipped)) {
  const text = await readLicence(path) || `Licence: ${license}\nhttps://www.npmjs.com/package/${nameOf(path)}`;
  namesByText.set(text, [...(namesByText.get(text) ?? []), `${nameOf(path)} ${version}`]);
}

const credits = await readFile(new URL('../CREDITS.txt', appDir), 'utf8');
const sections = [...namesByText].map(([text, names]) => `${LINE}\n${names.join('\n')}\n\n${text}\n`);
await writeFile(new URL('public/licences.txt', appDir), `${credits}\n${sections.join('\n')}`);
console.log(`Wrote the licences of ${[...namesByText.values()].flat().length} packages`);
