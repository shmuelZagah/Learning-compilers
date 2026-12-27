import fs from 'node:fs';
import path from 'node:path';
import {beforeAll, describe, expect, it} from 'vitest';
import {loadContent, type JsonFetcher} from '../src/content/loader';
import type {LoadedContent} from '../src/content/types';

const PUBLIC_DIR = path.join(process.cwd(), 'public');

const diskFetcher: JsonFetcher = async <T>(relativePath: string): Promise<T> => {
  const fullPath = path.join(PUBLIC_DIR, relativePath);
  return JSON.parse(fs.readFileSync(fullPath, 'utf-8')) as T;
};

describe('Content loader & referential integrity', () => {
  let content: LoadedContent;

  beforeAll(async () => {
    content = await loadContent({fetcher: diskFetcher});
  });

  it('loads 11 primary packs in order and excludes legacy archive by default', async () => {
    expect(content.counts.primaryPacks).toBe(11);
    expect(content.counts.archivePacks).toBe(0);
    expect(content.packs.map((p) => p.topic_id)).toEqual([
      '00-intro',
      '01-lexical',
      '02-recursive-descent',
      '03-ll-parsing',
      '04-lr-parsing',
      '05-semantic-sdt',
      '06-ir-codegen',
      '07-runtime-env',
      '08-basic-blocks',
      '09-global-opt',
      '10-memory-oop',
    ]);
    expect(content.getPack('02-parsing-topdown')).toBeUndefined();

    const withArchive = await loadContent({fetcher: diskFetcher, includeArchive: true});
    expect(withArchive.counts.archivePacks).toBe(1);
    expect(withArchive.archivePacks[0]?.entry.topic_id).toBe('02-parsing-topdown');
    expect(withArchive.counts.teachingBlocks).toBe(99);
    expect(withArchive.counts.challenges).toBe(164);
  });

  it('matches exact primary counts and supports typed lookups by id', () => {
    expect(content.counts.teachingBlocks).toBe(99);
    expect(content.counts.challenges).toBe(164);
    expect(content.counts.gameLevels).toBe(65);

    expect(content.getTeachingBlock('tb.00-intro.pipeline-and-errors-intro')?.kind).toBe(
      'intuition',
    );
    expect(content.getChallenge('ch.03-ll-parsing.follow-exam')?.subtopic_id).toBe(
      '03-ll-parsing.nullable-first-follow',
    );
    expect(content.getLevel('00-intro.pipeline-and-errors.L1')?.renderer).toBe('router');
    expect(content.getRoom('04-lr-parsing.lr0-closure-goto')?.title_he).toBe('lr0 closure goto');
    expect(content.getFloor(4)?.topic_id).toBe('04-lr-parsing');
    expect(content.getFloorByTopic('10-memory-oop')?.floor).toBe(10);
    expect(content.getConcept('c.00-intro.compiler-pipeline')?.topic_id).toBe('00-intro');
    const firstTrap = content.coverageMatrix.traps[0];
    expect(firstTrap).toBeDefined();
    expect(content.getTrap(firstTrap!.id)?.topic_id).toBe(firstTrap!.topic_id);
  });

  it('has zero dangling references in game/building.json', () => {
    const errors: string[] = [];
    const wingIds = new Set(content.building.exam_floor.wings.map((w) => w.id));

    for (const floor of content.building.floors) {
      if (!content.getPack(floor.topic_id)) {
        errors.push(`Floor ${floor.floor}: unknown topic_id ${floor.topic_id}`);
      }
      for (const room of floor.rooms) {
        for (const req of room.enter_requires) {
          if (!content.getRoom(req)) {
            errors.push(`Room ${room.room_id}: unknown enter_requires ${req}`);
          }
        }
        for (const tbId of room.stations.learn) {
          if (!content.getTeachingBlock(tbId)) {
            errors.push(`Room ${room.room_id}: missing teaching block ${tbId}`);
          }
        }
        for (const lvlId of room.stations.tasks) {
          if (!content.getLevel(lvlId)) {
            errors.push(`Room ${room.room_id}: missing level ${lvlId}`);
          }
        }
        for (const chId of [...room.stations.door_riddle, ...room.stations.workshop]) {
          if (!content.getChallenge(chId)) {
            errors.push(`Room ${room.room_id}: missing challenge ${chId}`);
          }
        }
      }
      for (const chId of floor.guardian.challenge_ids) {
        if (!content.getChallenge(chId)) {
          errors.push(`Floor ${floor.floor} guardian: missing challenge ${chId}`);
        }
      }
    }

    for (const wing of content.building.exam_floor.wings) {
      for (const chId of wing.pool ?? []) {
        if (!content.getChallenge(chId)) {
          errors.push(`Wing ${wing.id}: missing pool challenge ${chId}`);
        }
      }
      for (const lvlId of wing.level_ids ?? []) {
        if (!content.getLevel(lvlId)) {
          errors.push(`Wing ${wing.id}: missing level ${lvlId}`);
        }
      }
      for (const partId of wing.parts ?? []) {
        if (!wingIds.has(partId)) {
          errors.push(`Wing ${wing.id}: missing part wing ${partId}`);
        }
      }
    }

    expect(errors).toEqual([]);
  });

  it('maps every game level in game/levels.json to exactly one room (exam floor may reuse)', () => {
    const levelToRooms = new Map<string, string[]>();

    for (const floor of content.building.floors) {
      for (const room of floor.rooms) {
        for (const lvlId of room.stations.tasks) {
          const list = levelToRooms.get(lvlId) ?? [];
          list.push(room.room_id);
          levelToRooms.set(lvlId, list);
        }
      }
    }

    for (const level of content.levelsFile.levels) {
      const assignedRooms = levelToRooms.get(level.id) ?? [];
      expect(assignedRooms, `Level ${level.id} must belong to exactly 1 room`).toHaveLength(1);
      expect(assignedRooms[0], `Level ${level.id} room field mismatch`).toBe(level.room);
      expect(content.getRoom(level.room)).toBeDefined();
    }
  });

  it('has zero duplicate IDs and valid coverage matrix cross-references', () => {
    const tbIds = new Set<string>();
    const chIds = new Set<string>();

    for (const pack of content.packs) {
      for (const mod of pack.subtopic_modules) {
        for (const tb of mod.teaching_module) {
          expect(tbIds.has(tb.id), `duplicate tb ${tb.id}`).toBe(false);
          tbIds.add(tb.id);
        }
        for (const ch of mod.challenges) {
          expect(chIds.has(ch.id), `duplicate ch ${ch.id}`).toBe(false);
          chIds.add(ch.id);
        }
      }
      for (const ch of pack.topic_exam_simulation) {
        expect(chIds.has(ch.id), `duplicate sim ch ${ch.id}`).toBe(false);
        chIds.add(ch.id);
      }
    }

    const errors: string[] = [];
    for (const c of content.coverageMatrix.concepts) {
      for (const tbId of c.linked_teaching_blocks) {
        if (!tbIds.has(tbId)) errors.push(`Concept ${c.id}: dangling tb ${tbId}`);
      }
      for (const chId of c.linked_challenges) {
        if (!chIds.has(chId)) errors.push(`Concept ${c.id}: dangling ch ${chId}`);
      }
    }
    for (const t of content.coverageMatrix.traps) {
      for (const chId of t.linked_challenges) {
        if (!chIds.has(chId)) errors.push(`Trap ${t.id}: dangling ch ${chId}`);
      }
    }
    for (const gap of content.coverageMatrix.missing_slide_items) {
      for (const tbId of gap.resolved_by_teaching_blocks) {
        if (!tbIds.has(tbId)) errors.push(`Gap ${gap.id}: dangling tb ${tbId}`);
      }
    }
    expect(errors).toEqual([]);
  });
});
