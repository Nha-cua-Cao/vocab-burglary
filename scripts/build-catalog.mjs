#!/usr/bin/env node
/**
 * build-catalog.mjs — regenerates public/data/catalog.json from every
 * public/data/courses/<courseId>/course.json. Run locally or in CI before `vite build`.
 *
 * Usage: node scripts/build-catalog.mjs [dataDir=public/data]
 * Contributors never edit catalog.json by hand; they only add/modify a course folder.
 */
import { readdir, readFile, writeFile, stat } from 'node:fs/promises';
import { join } from 'node:path';

const dataDir = process.argv[2] ?? 'public/data';
const coursesDir = join(dataDir, 'courses');

const entries = [];
for (const dir of (await readdir(coursesDir)).sort()) {
  const coursePath = join(coursesDir, dir, 'course.json');
  try { await stat(coursePath); } catch { continue; }
  const c = JSON.parse(await readFile(coursePath, 'utf8'));
  if (c.id !== dir) throw new Error(`Folder "${dir}" must match course id "${c.id}"`);
  if (c.status === 'draft') continue;                      // drafts are not listed
  entries.push({
    id: c.id,
    version: c.version,
    status: c.status,
    title: c.title,
    subtitle: c.subtitle ?? null,
    description: c.description,
    targetLanguage: c.targetLanguage,
    learnerLanguage: c.learnerLanguage,
    level: c.level,
    tags: c.tags ?? [],
    unitCount: c.units.length,
    readyUnitCount: c.units.filter(u => u.status === 'ready').length,
    coverImage: c.coverImage ? `courses/${c.id}/${c.coverImage}` : null,
    path: `courses/${c.id}/course.json`,
    updatedAt: c.updatedAt,
  });
}

const catalog = { schemaVersion: 1, generatedAt: new Date().toISOString(), courses: entries };
await writeFile(join(dataDir, 'catalog.json'), JSON.stringify(catalog, null, 2) + '\n');
console.log(`catalog.json: ${entries.length} course(s)`);
