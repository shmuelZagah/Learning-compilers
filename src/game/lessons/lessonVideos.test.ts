import fs from 'node:fs';
import path from 'node:path';
import {describe, expect, it} from 'vitest';
import type {LessonPack, LevelsFile, TeachingBlock} from '../../content/types';
import {
  buildLessonVideoForRoom,
  getAllBespokeVideos,
  hasBespokeLessonVideo,
} from './floor00Videos';

const ROOT = process.cwd();

function collectVideoText(video: ReturnType<typeof getAllBespokeVideos>[number]): string {
  const parts: string[] = [video.titleHe, video.subtitleHe];
  for (const s of video.scenes) {
    parts.push(s.titleHe, s.narrationHe, s.takeawayHe);
    if (s.exampleLtr) parts.push(s.exampleLtr);
    for (const b of s.beats) parts.push(b.labelHe);
  }
  return parts.join('\n').toLowerCase();
}

describe('Floor 00 animated explainer videos (zero-spoiler audit)', () => {
  it('provides bespoke multi-scene videos for both Floor 00 rooms', () => {
    expect(hasBespokeLessonVideo('00-intro.pipeline-and-errors')).toBe(true);
    expect(hasBespokeLessonVideo('00-intro.compiler-vs-interpreter')).toBe(true);

    const videos = getAllBespokeVideos();
    expect(videos.length).toBeGreaterThanOrEqual(2);
    for (const v of videos) {
      expect(v.scenes.length).toBeGreaterThanOrEqual(5);
      for (const s of v.scenes) {
        expect(s.durationSec).toBeGreaterThanOrEqual(10);
        expect(s.narrationHe.length).toBeGreaterThan(80);
        expect(s.takeawayHe.length).toBeGreaterThan(25);
        expect(s.beats.length).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('contains ZERO code examples, lexemes, or items from Floor 00 challenges or levels', () => {
    const pack = JSON.parse(
      fs.readFileSync(
        path.join(ROOT, 'public/curriculum/packs/lesson_pack_00-intro.json'),
        'utf8',
      ),
    ) as LessonPack;
    const levels = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'public/game/levels.json'), 'utf8'),
    ) as LevelsFile;

    // Distinct example snippets / trap tokens that appear in Floor 00 tasks, riddles, or workshop challenges
    const forbiddenSubstrings = [
      'oranges',
      '3oranges',
      '3 oranges',
      '3.141',
      '3.141562',
      '3.141.562',
      'b*b',
      '4*a*c',
      'a[read()]',
      'read()',
      '100 /',
      'mov eax',
      'undeclared y',
      'mult : type float',
      'r1 = b * b',
      'num(4)',
    ];

    for (const video of getAllBespokeVideos()) {
      const text = collectVideoText(video);
      for (const bad of forbiddenSubstrings) {
        expect(
          text.includes(bad.toLowerCase()),
          `Spoiler "${bad}" leaked into video "${video.roomId}"`,
        ).toBe(false);
      }

      // Also assert no literal level item label (router card) is copied verbatim into the video
      const roomLevels = levels.levels.filter((l) => l.room === video.roomId);
      for (const lvl of roomLevels) {
        if (lvl.renderer === 'router') {
          for (const item of lvl.items) {
            if (item.label.length >= 6 && /[=/*0-9]/.test(item.label)) {
              expect(
                text.includes(item.label.toLowerCase()),
                `Level item "${item.label}" leaked into video "${video.roomId}"`,
              ).toBe(false);
            }
          }
        }
      }

      // Verify every Floor 00 challenge's ltr_block is absent from the video
      const mod = pack.subtopic_modules.find((m) => m.subtopic_id === video.roomId);
      for (const ch of mod?.challenges ?? []) {
        const ltr = ch.prompt.ltr_block?.trim();
        if (ltr) {
          expect(
            text.includes(ltr.toLowerCase()),
            `Challenge code "${ltr}" leaked into video "${video.roomId}"`,
          ).toBe(false);
        }
      }
    }
  });

  it('builds a valid animated storyboard video for rooms on Floors 01-10', () => {
    const sampleBlocks: TeachingBlock[] = [
      {
        id: 'tb.01-lexical.sample',
        order: 1,
        kind: 'intuition',
        title_he: 'דוגמת מבוא',
        title_en: 'Sample Intro',
        content: {
          he: 'הסבר קצר לבדיקה של בניית סצנה מתוך בלוק הוראה קיים.',
          en_terms: ['Token'],
          ltr_block: 'a -> b',
        },
        linked_concepts: [],
        slide_refs: [],
      },
    ];
    const video = buildLessonVideoForRoom(
      {
        room_id: '01-lexical.tokens-and-regex',
        title_he: 'Tokens & Regex',
        enter_requires: [],
        stations: {
          learn: ['tb.01-lexical.sample'],
          tasks: [],
          door_riddle: [],
          workshop: [],
        },
        door_rule: {all_tasks_cleared: true, riddle_min_correct: 1},
      },
      sampleBlocks,
    );
    expect(video.isBespoke).toBe(false);
    expect(video.scenes).toHaveLength(1);
    expect(video.scenes[0].visualId).toBe('storyboard');
    expect(video.scenes[0].durationSec).toBeGreaterThanOrEqual(12);
  });

  it('has pre-generated cached Hebrew MP3 narration for every bespoke scene', () => {
    const manifestPath = path.join(ROOT, 'public/audio/lessons/manifest.json');
    expect(fs.existsSync(manifestPath)).toBe(true);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as Record<
      string,
      {url: string; durationSec: number; bytes: number}
    >;

    for (const video of getAllBespokeVideos()) {
      for (const scene of video.scenes) {
        const entry = manifest[scene.id];
        expect(entry, `Missing audio manifest entry for ${scene.id}`).toBeDefined();
        expect(entry.durationSec).toBeGreaterThan(5);
        expect(entry.bytes).toBeGreaterThan(10_000);
        const diskPath = path.join(ROOT, 'public', entry.url.replace(/^\//, ''));
        expect(fs.existsSync(diskPath), `Missing audio file ${diskPath}`).toBe(true);
      }
    }
  });
});
