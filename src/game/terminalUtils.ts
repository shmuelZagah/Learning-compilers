import type {Room, TeachingBlock} from '../content/types';
import type {GlossaryEntry, SaveState} from '../state/saveStore';

export const TEACHING_BLOCK_KIND_LABELS_HE: Record<TeachingBlock['kind'], string> = {
  intuition: 'אינטואיציה',
  formal_definition: 'הגדרה פורמלית',
  worked_example: 'דוגמה פתורה',
  algorithm_stepper: 'מעקב אלגוריתם',
  trap_alert: 'התראת מלכודת',
  visual_3d_cue: 'רמז חזותי',
};

export function getTeachingBlockKindLabelHe(kind: TeachingBlock['kind']): string {
  return TEACHING_BLOCK_KIND_LABELS_HE[kind] ?? 'הוראה';
}

export function buildSlidePdfUrl(file: string, page = 1): string {
  const safePage = Number.isFinite(page) && page >= 1 ? Math.floor(page) : 1;
  return `/sources/slides/${file}#page=${safePage}`;
}

export function extractTermContextHe(term: string, contentHe: string): string {
  const clean = contentHe.replace(/\s+/g, ' ').trim();
  if (!clean) return '';

  // Split by sentence boundaries while keeping Hebrew readability
  const sentences = clean
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const needle = term.toLowerCase();
  const match = sentences.find((sentence) => sentence.toLowerCase().includes(needle));
  const chosen = match ?? sentences[0] ?? clean;

  if (chosen.length <= 220) return chosen;
  return `${chosen.slice(0, 217).trim()}…`;
}

export function buildGlossaryEntriesForBlock(
  block: TeachingBlock,
  roomId: string | null,
): Omit<GlossaryEntry, 'metAt'>[] {
  const terms = block.content.en_terms ?? [];
  const seen = new Set<string>();
  const out: Omit<GlossaryEntry, 'metAt'>[] = [];

  for (const rawTerm of terms) {
    const term = rawTerm.trim();
    if (!term) continue;
    const key = term.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      term,
      blockId: block.id,
      blockTitleHe: block.title_he,
      contextHe: extractTermContextHe(term, block.content.he),
      roomId,
    });
  }
  return out;
}

export function getRoomLearnSummary(
  room: Room,
  save: SaveState,
): {
  done: number;
  total: number;
  complete: boolean;
  skipped: boolean;
  showUnseenMarker: boolean;
} {
  const total = room.stations.learn.length;
  const done = room.stations.learn.filter((id) =>
    save.completedTeachingBlocks.includes(id),
  ).length;
  const complete = total === 0 || done >= total;
  const skipped = save.skippedLearnRooms.includes(room.room_id);
  return {
    done,
    total,
    complete,
    skipped,
    // Per spec: even if the player skips learning, unseen terminals keep a visible marker
    showUnseenMarker: !complete,
  };
}
