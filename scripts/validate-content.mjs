#!/usr/bin/env node
/**
 * validate-content.mjs — semantic validation of master data (no dependencies).
 * JSON-Schema (structural) validation is done separately by validate-schemas.mjs.
 * This script checks the rules a schema cannot express: cross-references, counts,
 * markup usage, MCQ sanity, session-order presets.
 *
 * Usage: node scripts/validate-content.mjs [dataDir=public/data]
 * Exit code 1 when at least one ERROR is found (warnings do not fail CI).
 */
import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { countMarkup, hasBrokenMarkup, parseMarkup } from './lib/markup.js';
import { validateSessionOrder, parseSessionKey } from './lib/session-order.js';

const dataDir = process.argv[2] ?? 'public/data';
const errors = [];
const warnings = [];
const err = (where, msg) => errors.push(`ERROR  ${where}: ${msg}`);
const warn = (where, msg) => warnings.push(`WARN   ${where}: ${msg}`);
const readJson = async p => JSON.parse(await readFile(p, 'utf8'));
const exists = async p => { try { await stat(p); return true; } catch { return false; } };

function checkMarkup(where, text, expected) {
  if (hasBrokenMarkup(text)) err(where, `broken markup in "${text}"`);
  const c = countMarkup(text);
  for (const [k, v] of Object.entries(expected)) {
    if (typeof v === 'number' && c[k] !== v) err(where, `expected ${v} [[${k}|…]] span(s), found ${c[k]}`);
  }
  return c;
}

function checkMcq(where, questions) {
  const ids = new Set();
  for (const q of questions) {
    if (ids.has(q.id)) err(where, `duplicate question id ${q.id}`);
    ids.add(q.id);
    if (!Array.isArray(q.distractors) || q.distractors.length !== 3) err(`${where}/${q.id}`, 'needs exactly 3 distractors');
    const all = [q.answer, ...(q.distractors ?? [])].map(s => s.trim().toLowerCase());
    if (new Set(all).size !== all.length) err(`${where}/${q.id}`, 'answer and distractors must all be different');
    if (!q.explanation) warn(`${where}/${q.id}`, 'missing explanation');
  }
  if (questions.length < 1) err(where, 'at least 1 question required');
}

function checkAnnotations(where, texts, annotations, grammarIds) {
  const declared = new Map(annotations.map(a => [a.id, a]));
  const used = new Set();
  for (const t of texts) for (const tok of parseMarkup(t)) if (tok.type === 'a') {
    used.add(tok.id);
    if (!declared.has(tok.id)) err(where, `annotation "${tok.id}" used in text but not declared`);
  }
  for (const a of annotations) {
    if (!used.has(a.id)) warn(where, `annotation "${a.id}" declared but never underlined`);
    if (a.grammarId && !grammarIds.has(a.grammarId)) err(where, `annotation ${a.id} → unknown grammarId ${a.grammarId}`);
  }
}

function checkRubric(where, rubric, grammarIds) {
  if (!rubric?.length) { err(where, 'rubric must not be empty'); return; }
  const ids = new Set();
  for (const r of rubric) {
    if (ids.has(r.id)) err(where, `duplicate rubric id ${r.id}`);
    ids.add(r.id);
    if (r.grammarId && !grammarIds.has(r.grammarId)) err(where, `rubric ${r.id} → unknown grammarId ${r.grammarId}`);
  }
}

async function validateUnit(courseDir, unitRef) {
  const where = `${unitRef.id}`;
  const unitDir = join(courseDir, unitRef.path.replace(/\/unit\.json$/, ''));
  const unit = await readJson(join(courseDir, unitRef.path));
  if (unit.id !== unitRef.id) err(where, `unit.json id "${unit.id}" ≠ course reference "${unitRef.id}"`);
  for (const f of Object.values(unit.files)) if (!(await exists(join(unitDir, f)))) err(where, `missing file ${f}`);

  const grammar = await readJson(join(unitDir, unit.files.grammar));
  const vocab = await readJson(join(unitDir, unit.files.vocabulary));
  const exercises = await readJson(join(unitDir, unit.files.exercises));
  const ls = await readJson(join(unitDir, unit.files.listeningSpeaking));
  const rw = await readJson(join(unitDir, unit.files.readingWriting));

  const grammarIds = new Set(grammar.items.map(g => g.id));
  if (grammar.items.length < 3 || grammar.items.length > 5) err(`${where}/grammar`, `3–5 grammar points required, found ${grammar.items.length}`);

  // Vocabulary
  if (vocab.items.length < 15 || vocab.items.length > 20) err(`${where}/vocabulary`, `15–20 words required, found ${vocab.items.length}`);
  const exampleIds = new Map();
  const vocabIds = new Set();
  const grammarUse = new Map([...grammarIds].map(id => [id, 0]));
  for (const v of vocab.items) {
    if (vocabIds.has(v.id)) err(`${where}/vocabulary`, `duplicate id ${v.id}`);
    vocabIds.add(v.id);
    const n = v.examples.length;
    if (n < 4 || n > 5) err(`${where}/${v.id}`, `4–5 examples required, found ${n}`);
    const flash = v.examples.filter(e => e.role === 'flashcard').length;
    if (flash !== 1) err(`${where}/${v.id}`, `exactly 1 flashcard example required, found ${flash}`);
    for (const e of v.examples) {
      exampleIds.set(e.id, e);
      checkMarkup(`${where}/${e.id}`, e.text, { w: 1, g: 1, b: 0, a: 0 });
      if (!grammarIds.has(e.grammarId)) err(`${where}/${e.id}`, `unknown grammarId ${e.grammarId}`);
      else grammarUse.set(e.grammarId, grammarUse.get(e.grammarId) + 1);
    }
  }
  for (const [g, c] of grammarUse) if (c === 0) warn(`${where}/grammar`, `${g} is never used by any example`);

  // Exercises
  const perType = exercises.itemsPerType ?? 5;
  const byType = {};
  for (const x of exercises.items) {
    const ex = exampleIds.get(x.exampleId);
    if (!ex) { err(`${where}/exercises/${x.id}`, `unknown exampleId ${x.exampleId}`); continue; }
    if (ex.role !== 'exercise') err(`${where}/exercises/${x.id}`, 'exercises must use non-flashcard examples');
    if (!vocabIds.has(x.vocabId)) err(`${where}/exercises/${x.id}`, `unknown vocabId ${x.vocabId}`);
    if (!grammarIds.has(x.grammarId)) err(`${where}/exercises/${x.id}`, `unknown grammarId ${x.grammarId}`);
    if (x.type.startsWith('fill-') && !x.prompt.includes('_____')) err(`${where}/exercises/${x.id}`, 'fill prompt must contain "_____"');
    (byType[x.type] ??= new Set()).add(x.exampleId);
  }
  for (const t of ['translate-to-learner', 'fill-vocab', 'fill-grammar', 'translate-to-target']) {
    const c = byType[t]?.size ?? 0;
    if (c < perType) err(`${where}/exercises`, `type ${t} needs ≥ ${perType} distinct examples, found ${c}`);
    else if (c < perType * 3) warn(`${where}/exercises`, `type ${t}: only ${c} examples → repeats will appear before the 3rd attempt`);
  }

  // Listening & Speaking
  const speakerIds = new Set(ls.speakers.map(s => s.id));
  if (ls.mode === 'monologue' && speakerIds.size !== 1) err(`${where}/ls`, 'monologue needs exactly 1 speaker');
  if (ls.mode === 'dialogue' && speakerIds.size !== 2) err(`${where}/ls`, 'dialogue needs exactly 2 speakers');
  let blanks = 0;
  for (const line of ls.script) {
    if (!speakerIds.has(line.speaker)) err(`${where}/ls/${line.id}`, `unknown speaker ${line.speaker}`);
    blanks += checkMarkup(`${where}/ls/${line.id}`, line.text, { w: 0, g: 0 }).b;
  }
  if (blanks !== 5) err(`${where}/ls`, `dictation needs exactly 5 [[b|…]] blanks, found ${blanks}`);
  checkAnnotations(`${where}/ls`, ls.script.map(l => l.text), ls.annotations, grammarIds);
  checkMcq(`${where}/ls/comprehension`, ls.comprehension.questions);
  const sp = ls.speaking;
  if (ls.mode === 'dialogue') {
    if (!sp.partnerTurns?.length) err(`${where}/ls/speaking`, 'dialogue speaking needs partnerTurns');
    if (!speakerIds.has(sp.partnerSpeakerId)) err(`${where}/ls/speaking`, `unknown partnerSpeakerId ${sp.partnerSpeakerId}`);
  } else if (!sp.modelAnswer) err(`${where}/ls/speaking`, 'monologue speaking needs modelAnswer');
  checkRubric(`${where}/ls/speaking`, sp.rubric, grammarIds);

  // Reading & Writing
  for (const p of rw.passage.paragraphs) checkMarkup(`${where}/rw/passage`, p, { w: 0, g: 0, b: 0 });
  checkAnnotations(`${where}/rw`, rw.passage.paragraphs, rw.annotations, grammarIds);
  checkMcq(`${where}/rw/comprehension`, rw.comprehension.questions);
  const wc = rw.writing.wordCount;
  if (wc && wc.min >= wc.max) err(`${where}/rw/writing`, 'wordCount.min must be < max');
  if (!rw.writing.modelAnswer) err(`${where}/rw/writing`, 'modelAnswer required');
  checkRubric(`${where}/rw/writing`, rw.writing.rubric, grammarIds);
}

async function validateCourse(courseDir, catalogEntry) {
  const course = await readJson(join(courseDir, 'course.json'));
  const where = course.id;
  const nums = course.units.map(u => u.number);
  nums.forEach((n, i) => { if (n !== i + 1) err(where, `unit numbers must be 1..N in order (got ${n} at position ${i + 1})`); });
  const ids = course.units.map(u => u.id);
  if (new Set(ids).size !== ids.length) err(where, 'duplicate unit ids');
  const s = course.schedule;
  if (s.lessonsPerUnit !== 4) err(where, 'schedule.lessonsPerUnit must be 4');
  if (s.availableAfter.length !== 3 || s.dueWithin.length !== 3) err(where, 'schedule arrays must have 3 entries');
  s.availableAfter.forEach((a, i) => { if (a >= s.dueWithin[i]) err(where, `availableAfter[${i}] must be < dueWithin[${i}]`); });

  const presets = course.sessionOrderPresets ?? [];
  if (presets.length < 5) warn(where, `only ${presets.length} sessionOrderPresets (≥ 5 recommended as fallback)`);
  presets.forEach((p, i) => {
    let order;
    try { order = p.map(parseSessionKey); } catch (e) { err(where, `preset ${i}: ${e.message}`); return; }
    if (!validateSessionOrder(order, course.units.length, { availableAfter: s.availableAfter, dueWithin: s.dueWithin })) err(where, `preset ${i} violates the scheduling rules`);
  });

  for (const u of course.units) {
    if (u.status === 'ready') {
      if (!u.path) { err(where, `${u.id} is ready but has no path`); continue; }
      await validateUnit(courseDir, u);
    } else if (course.status === 'published') err(where, `published course contains non-ready unit ${u.id}`);
  }
  if (catalogEntry && catalogEntry.version !== course.version) warn(where, 'catalog.json is stale — run build-catalog');
}

const coursesDir = join(dataDir, 'courses');
const catalog = (await exists(join(dataDir, 'catalog.json'))) ? await readJson(join(dataDir, 'catalog.json')) : { courses: [] };
for (const dir of (await readdir(coursesDir)).sort()) {
  if (!(await exists(join(coursesDir, dir, 'course.json')))) continue;
  await validateCourse(join(coursesDir, dir), catalog.courses.find(c => c.id === dir));
}

// Mascot scripts
for (const f of (await exists(join(dataDir, 'mascot'))) ? await readdir(join(dataDir, 'mascot')) : []) {
  if (!f.endsWith('.json')) continue;
  const m = await readJson(join(dataDir, 'mascot', f));
  const chars = new Set(Object.keys(m.characters));
  const steps = [...Object.values(m.tutorials).flatMap(t => t.steps), ...Object.values(m.messages).flatMap(x => x.variants)];
  for (const st of steps) if (!chars.has(st.character)) err(`mascot/${f}`, `unknown character "${st.character}"`);
}

for (const w of warnings) console.log(w);
for (const e of errors) console.log(e);
console.log(`\n${errors.length} error(s), ${warnings.length} warning(s)`);
process.exit(errors.length ? 1 : 0);
