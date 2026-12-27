import fs from 'node:fs';
import path from 'node:path';
import {renderToStaticMarkup} from 'react-dom/server';
import {describe, expect, it} from 'vitest';
import type {Building, ContentManifest, LessonPack, TeachingBlock} from '../content/types';
import {
  createDefaultSave,
  exportSaveJson,
  importSaveJson,
  recordMetGlossaryTerms,
  setRoomLearnSkipped,
} from '../state/saveStore';
import {TeachingBlockBody} from './TeachingBlockBody';
import {
  buildGlossaryEntriesForBlock,
  buildSlidePdfUrl,
  extractTermContextHe,
  getRoomLearnSummary,
} from './terminalUtils';

const publicRoot = path.resolve(process.cwd(), 'public');
const manifest = JSON.parse(
  fs.readFileSync(path.join(publicRoot, 'content_manifest.json'), 'utf-8'),
) as ContentManifest;
const building = JSON.parse(
  fs.readFileSync(path.join(publicRoot, 'game/building.json'), 'utf-8'),
) as Building;

const allTeachingBlocks: TeachingBlock[] = [];
for (const entry of manifest.primary_packs) {
  const pack = JSON.parse(
    fs.readFileSync(path.join(publicRoot, entry.file), 'utf-8'),
  ) as LessonPack;
  for (const mod of pack.subtopic_modules) {
    for (const tb of mod.teaching_module) {
      allTeachingBlocks.push(tb);
    }
  }
}

describe('lecture terminals: all teaching blocks & BiDi dir attributes', () => {
  it('loads all 99 primary teaching blocks from manifest', () => {
    expect(allTeachingBlocks).toHaveLength(manifest.totals.teaching_blocks);
  });

  it('renders every teaching block and every worked step with zero errors and correct dir attributes', () => {
    const noop = () => {};
    let renderedSteps = 0;

    for (const block of allTeachingBlocks) {
      const html = renderToStaticMarkup(
        <TeachingBlockBody
          block={block}
          stepIndex={0}
          onStepChange={noop}
          onOpenSlideRef={noop}
        />,
      );

      // Root article MUST be RTL with block id
      expect(html).toContain('dir="rtl"');
      expect(html).toContain(`data-teaching-block-id="${block.id}"`);

      // title_en MUST appear inside dir="ltr"
      expect(html).toContain('dir="ltr"');

      // Formal English definition box MUST render inside an LTR block
      if (block.en_definition_box) {
        expect(html).toMatch(/<pre[^>]*dir="ltr"[^>]*class="[^"]*ltr-isolate/);
      }

      // Optional ltr_block MUST render inside an LTR <pre>
      if (block.content.ltr_block) {
        expect(html).toMatch(/<pre[^>]*dir="ltr"/);
      }

      // Slide reference badges MUST point to existing local PDF files in public/sources/slides/
      expect(block.slide_refs.length).toBeGreaterThan(0);
      for (const ref of block.slide_refs) {
        const pdfPath = path.join(publicRoot, 'sources/slides', ref.file);
        expect(fs.existsSync(pdfPath), `Missing PDF: ${pdfPath}`).toBe(true);
        expect(buildSlidePdfUrl(ref.file, ref.pdf_pages[0] ?? 1)).toBe(
          `/sources/slides/${ref.file}#page=${ref.pdf_pages[0] ?? 1}`,
        );
      }

      // Render every step of every worked example
      if (block.worked_steps && block.worked_steps.length > 0) {
        for (let stepIdx = 0; stepIdx < block.worked_steps.length; stepIdx++) {
          const stepHtml = renderToStaticMarkup(
            <TeachingBlockBody
              block={block}
              stepIndex={stepIdx}
              onStepChange={noop}
              onOpenSlideRef={noop}
            />,
          );
          expect(stepHtml).toContain(`שלב ${stepIdx + 1} מתוך ${block.worked_steps.length}`);
          expect(stepHtml).toMatch(/<pre[^>]*dir="ltr"/);
          renderedSteps += 1;
        }
      }

      // Every en_terms chip must be extractable for the Recall Glossary
      const glossaryItems = buildGlossaryEntriesForBlock(block, null);
      if (block.content.en_terms.length > 0) {
        expect(glossaryItems.length).toBeGreaterThan(0);
        for (const item of glossaryItems) {
          expect(item.contextHe.length).toBeGreaterThan(0);
        }
      }
    }

    expect(renderedSteps).toBeGreaterThan(60);
  });

  it('extracts relevant Hebrew context for term tooltips', () => {
    const sample =
      'הקלט נכנס לסורק. ה־Token נוצר מתוך מחרוזת Lexeme בהתאם לחוקים. לאחר מכן המנתח בונה עץ.';
    const ctx = extractTermContextHe('Token', sample);
    expect(ctx).toContain('Token');
    expect(ctx).toContain('Lexeme');
  });

  it('persists skippedLearnRooms and glossaryEntries in saveStore while keeping unseen marker visible', () => {
    const room0 = building.floors[0].rooms[0];
    let save = createDefaultSave();

    // Skipping learning sets skipped flag, but showUnseenMarker stays true!
    save = setRoomLearnSkipped(save, room0.room_id, true);
    const summarySkipped = getRoomLearnSummary(room0, save);
    expect(summarySkipped.skipped).toBe(true);
    expect(summarySkipped.complete).toBe(false);
    expect(summarySkipped.showUnseenMarker).toBe(true);

    // Record glossary terms and round-trip through JSON export/import
    const sampleBlock = allTeachingBlocks.find((b) => b.content.en_terms.length > 0)!;
    const entries = buildGlossaryEntriesForBlock(sampleBlock, room0.room_id);
    save = recordMetGlossaryTerms(save, entries);
    expect(save.glossaryEntries.length).toBe(entries.length);

    // Duplicate recording does not duplicate terms
    const saveAfterDup = recordMetGlossaryTerms(save, entries);
    expect(saveAfterDup.glossaryEntries.length).toBe(entries.length);

    const exported = exportSaveJson(save);
    const imported = importSaveJson(exported);
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.state.skippedLearnRooms).toEqual([room0.room_id]);
      expect(imported.state.glossaryEntries.length).toBe(entries.length);
    }
  });
});
