// Builds the static site into dist/: converts the GEDCOM file to JSON, copies
// site/, and stamps the service worker with a content hash and precache list.
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { convertGedcom } from './gedcom.mjs';

const repo = path.resolve(import.meta.dirname, '..');
const { values: args } = parseArgs({
  options: {
    input: { type: 'string', default: path.join(repo, 'Hilligsoe.ged') },
    out: { type: 'string', default: path.join(repo, 'dist') },
    root: { type: 'string' },
  },
});

const out = path.resolve(args.out);
const model = convertGedcom(await readFile(args.input, 'utf8'), { root: args.root });

await rm(out, { recursive: true, force: true });
await cp(path.join(repo, 'site'), out, { recursive: true });
await mkdir(path.join(out, 'data'), { recursive: true });
await writeFile(path.join(out, 'data', 'tree.json'), JSON.stringify(model));

const files = (await readdir(out, { recursive: true, withFileTypes: true }))
  .filter((d) => d.isFile() && !['sw.js', '.DS_Store'].includes(d.name))
  .map((d) => path.relative(out, path.join(d.parentPath, d.name)).split(path.sep).join('/'))
  .sort();

const hash = createHash('sha256');
for (const file of files) hash.update(file).update(await readFile(path.join(out, file)));
const version = hash.digest('hex').slice(0, 12);

const swPath = path.join(out, 'sw.js');
const sw = (await readFile(swPath, 'utf8'))
  .replace('__VERSION__', version)
  .replace('__PRECACHE__', JSON.stringify(['./', ...files], null, 2));
await writeFile(swPath, sw);

const people = Object.keys(model.people).length;
const families = Object.keys(model.families).length;
const places = Object.keys(model.places).length;
console.log(`Built ${path.relative(repo, out) || out}: ${people} people, ${families} families, ${places} places, root ${model.meta.root}, version ${version}`);
