import fs from 'node:fs';
import path from 'node:path';
import Ajv2020 from 'ajv/dist/2020';
import {describe, expect, it} from 'vitest';
import type {ContentManifest, LessonPack, LevelsFile} from '../src/content/types';

const ROOT = process.cwd();
const PUBLIC_DIR = path.join(ROOT, 'public');
const SCHEMAS_DIR = path.join(ROOT, 'schemas');

function readJson<T>(filePath: string): T {
  return JSON.parse(fs.readFileSync(filePath, 'utf-8')) as T;
}

function createValidator() {
  const ajv = new Ajv2020({allErrors: true, strict: false});
  const syllabusSchema = readJson<Record<string, unknown>>(
    path.join(SCHEMAS_DIR, 'syllabus.schema.json'),
  );
  const coverageSchema = readJson<Record<string, unknown>>(
    path.join(SCHEMAS_DIR, 'coverage_matrix.schema.json'),
  );
  const lessonPackSchema = readJson<Record<string, unknown>>(
    path.join(SCHEMAS_DIR, 'lesson_pack.schema.json'),
  );

  // Register syllabus schema under both its canonical $id and relative filename so
  // offline $ref: "syllabus.schema.json#/$defs/bidiText" resolves cleanly.
  ajv.addSchema(syllabusSchema);
  ajv.addSchema({...syllabusSchema, $id: 'syllabus.schema.json'});
  ajv.addSchema(coverageSchema);
  ajv.addSchema(lessonPackSchema);

  return {
    validateSyllabus: ajv.getSchema('https://compiler-quest.local/schemas/syllabus.schema.json')!,
    validateCoverage: ajv.getSchema(
      'https://compiler-quest.local/schemas/coverage_matrix.schema.json',
    )!,
    validatePack: ajv.getSchema('https://compiler-quest.local/schemas/lesson_pack.schema.json')!,
  };
}

describe('JSON Schema (Draft 2020-12) validation', () => {
  const validators = createValidator();
  const manifest = readJson<ContentManifest>(path.join(PUBLIC_DIR, 'content_manifest.json'));

  it('validates curriculum/syllabus.json with 0 errors', () => {
    const syllabus = readJson<unknown>(path.join(PUBLIC_DIR, 'curriculum/syllabus.json'));
    const ok = validators.validateSyllabus(syllabus);
    expect(validators.validateSyllabus.errors ?? []).toEqual([]);
    expect(ok).toBe(true);
  });

  it('validates curriculum/coverage_matrix.json with 0 errors', () => {
    const matrix = readJson<unknown>(path.join(PUBLIC_DIR, 'curriculum/coverage_matrix.json'));
    const ok = validators.validateCoverage(matrix);
    expect(validators.validateCoverage.errors ?? []).toEqual([]);
    expect(ok).toBe(true);
  });

  it('validates all 11 primary packs (topics 00..10) with 0 errors', () => {
    const ordered = [...manifest.primary_packs].sort((a, b) => a.order - b.order);
    expect(ordered).toHaveLength(11);
    expect(ordered.map((p) => p.order)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);

    for (const entry of ordered) {
      const pack = readJson<LessonPack>(path.join(PUBLIC_DIR, entry.file));
      const ok = validators.validatePack(pack);
      expect(
        validators.validatePack.errors ?? [],
        `Schema errors in ${entry.file}`,
      ).toEqual([]);
      expect(ok).toBe(true);
      expect(pack.topic_id).toBe(entry.topic_id);
    }
  });

  it('validates legacy_superseded_packs schema offline without including them in totals', () => {
    for (const entry of manifest.legacy_superseded_packs) {
      const pack = readJson<LessonPack>(path.join(PUBLIC_DIR, entry.file));
      const ok = validators.validatePack(pack);
      expect(validators.validatePack.errors ?? []).toEqual([]);
      expect(ok).toBe(true);
    }
  });

  it('matches content_manifest.json totals exactly (99 TB, 164 CH, 65 game levels)', () => {
    let totalTb = 0;
    let totalCh = 0;

    for (const entry of manifest.primary_packs) {
      const pack = readJson<LessonPack>(path.join(PUBLIC_DIR, entry.file));
      const tbCount = pack.subtopic_modules.reduce((acc, m) => acc + m.teaching_module.length, 0);
      const chCount =
        pack.subtopic_modules.reduce((acc, m) => acc + m.challenges.length, 0) +
        pack.topic_exam_simulation.length;

      expect(tbCount, `teaching_blocks mismatch in ${entry.topic_id}`).toBe(entry.teaching_blocks);
      expect(chCount, `challenges mismatch in ${entry.topic_id}`).toBe(entry.challenges);
      totalTb += tbCount;
      totalCh += chCount;
    }

    const levelsFile = readJson<LevelsFile>(path.join(PUBLIC_DIR, 'game/levels.json'));

    expect(totalTb).toBe(manifest.totals.teaching_blocks);
    expect(totalCh).toBe(manifest.totals.challenges);
    expect(levelsFile.levels.length).toBe(manifest.totals.game_levels);
    expect(manifest.totals).toEqual({
      teaching_blocks: 99,
      challenges: 164,
      game_levels: 65,
    });
  });
});
