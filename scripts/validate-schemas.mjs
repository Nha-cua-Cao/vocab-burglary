#!/usr/bin/env node
/**
 * validate-schemas.mjs — structural validation of public/data against schemas/*.json (Ajv 2020-12).
 *
 * Usage: node scripts/validate-schemas.mjs [dataDir=public/data] [schemasDir=schemas]
 * Prints every error as `file → instancePath: message` and exits 1 on any error.
 */
import { readdir, readFile, stat } from 'node:fs/promises';
import { join, relative } from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

const dataDir = process.argv[2] ?? 'public/data';
const schemasDir = process.argv[3] ?? 'schemas';

const readJson = async p => JSON.parse(await readFile(p, 'utf8'));
const exists = async p => { try { await stat(p); return true; } catch { return false; } };
const listDir = async p => ((await exists(p)) ? (await readdir(p)).sort() : []);
const rel = p => relative(process.cwd(), p).split('\\').join('/');

// Ajv is CJS: depending on the loader the constructor is the default export or nested in it.
const AjvCtor = Ajv2020.default ?? Ajv2020;
const addFormatsFn = addFormats.default ?? addFormats;
const ajv = new AjvCtor({ allErrors: true, strict: false });
addFormatsFn(ajv);

// Load all schemas so that $refs resolve by $id.
const schemaIds = {};
for (const f of await listDir(schemasDir)) {
  if (!f.endsWith('.schema.json')) continue;
  const schema = await readJson(join(schemasDir, f));
  ajv.addSchema(schema);
  schemaIds[f.replace('.schema.json', '')] = schema.$id;
}

const errors = [];
let checked = 0;

async function check(file, schemaName) {
  const id = schemaIds[schemaName];
  if (!id) { errors.push(`${rel(file)} → (schema): schema "${schemaName}" not found in ${schemasDir}`); return; }
  const validate = ajv.getSchema(id);
  let data;
  try { data = await readJson(file); } catch (e) { errors.push(`${rel(file)} → (file): ${e.message}`); return; }
  checked++;
  if (!validate(data)) {
    for (const e of validate.errors ?? []) errors.push(`${rel(file)} → ${e.instancePath || '/'}: ${e.message}`);
  }
}

if (await exists(join(dataDir, 'app-config.json'))) await check(join(dataDir, 'app-config.json'), 'app-config');
if (await exists(join(dataDir, 'catalog.json'))) await check(join(dataDir, 'catalog.json'), 'catalog');
for (const f of await listDir(join(dataDir, 'locales'))) if (f.endsWith('.json')) await check(join(dataDir, 'locales', f), 'locale');
for (const f of await listDir(join(dataDir, 'mascot'))) if (f.endsWith('.json')) await check(join(dataDir, 'mascot', f), 'mascot');

const unitFiles = {
  'unit.json': 'unit',
  'vocabulary.json': 'vocabulary',
  'grammar.json': 'grammar',
  'exercises.json': 'exercises',
  'listening-speaking.json': 'listening-speaking',
  'reading-writing.json': 'reading-writing',
};
const coursesDir = join(dataDir, 'courses');
for (const c of await listDir(coursesDir)) {
  const courseDir = join(coursesDir, c);
  if (!(await exists(join(courseDir, 'course.json')))) continue;
  await check(join(courseDir, 'course.json'), 'course');
  const unitsDir = join(courseDir, 'units');
  for (const u of await listDir(unitsDir)) {
    for (const [file, schema] of Object.entries(unitFiles)) {
      const p = join(unitsDir, u, file);
      if (await exists(p)) await check(p, schema);
      else errors.push(`${rel(p)} → /: file is missing`);
    }
  }
}

for (const e of errors) console.log(e);
console.log(`\n${checked} file(s) checked, ${errors.length} schema error(s)`);
process.exit(errors.length ? 1 : 0);
