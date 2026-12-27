import {CheckCircle2, Lock, X} from 'lucide-react';
import {Ltr} from '../components/Ltr';
import type {Room} from '../content/types';
import type {SaveState} from '../state/saveStore';
import type {StationSpec} from './layout';
import {
  getDoorRiddleStatus,
  getLearnStatus,
  getTaskStatus,
  isRoomUnlocked,
} from './locks';

const KIND_LABELS_HE: Record<StationSpec['kind'], string> = {
  learn: 'מסוף הרצאה',
  task: 'עמדת משימה',
  door_riddle: 'לוח חידת דלת',
  workshop: 'סדנת תרגול',
  guardian: 'שומר קומה',
  elevator: 'מעלית הבניין',
  exam_wing: 'אגף בחינות',
  mastery_wall: 'מפת שליטה',
  review_room: 'חדר חזרה',
  past_exams: 'קיר מבחני עבר',
};

export function StationStubModal({
  station,
  room,
  save,
  onClose,
}: {
  station: StationSpec;
  room: Room | null;
  save: SaveState;
  onClose: () => void;
}) {
  const locked = room ? !isRoomUnlocked(room, save) : false;

  const statusText = (() => {
    if (station.kind === 'learn') return getLearnStatus(station.itemIds, save).labelHe;
    if (station.kind === 'task') return getTaskStatus(station.itemIds[0] ?? '', save).labelHe;
    if (station.kind === 'door_riddle') {
      return getDoorRiddleStatus(station.itemIds, station.minRequired ?? 1, save).labelHe;
    }
    return 'תחנת אינטראקציה (Stub)';
  })();

  const isComplete = (() => {
    if (station.kind === 'learn') return getLearnStatus(station.itemIds, save).complete;
    if (station.kind === 'task') return getTaskStatus(station.itemIds[0] ?? '', save).complete;
    if (station.kind === 'door_riddle') {
      return getDoorRiddleStatus(station.itemIds, station.minRequired ?? 1, save).complete;
    }
    return false;
  })();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="station-stub-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"
    >
      <div className="w-full max-w-lg rounded-2xl border border-line-strong bg-surface shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-accent">
              {KIND_LABELS_HE[station.kind]}
            </span>
            <h2 id="station-stub-title" className="text-xl font-bold text-ink">
              {station.titleHe}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="סגירת חלון"
            className="cursor-pointer rounded-lg border border-line p-1.5 text-ink-muted hover:bg-surface-subtle hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 px-6 py-5 text-sm">
          <div className="rounded-xl border border-line bg-surface-subtle p-4 space-y-2">
            <div className="text-xs font-medium text-ink-soft">מזהה תחנה (Station ID)</div>
            <Ltr block className="break-all text-xs font-semibold text-ink">
              {station.id}
            </Ltr>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line px-4 py-3">
            <span className="text-xs font-medium text-ink-soft">סטטוס השלמה</span>
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                isComplete ? 'text-ok' : 'text-ink-muted'
              }`}
            >
              {isComplete ? (
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              ) : null}
              <span>{statusText}</span>
            </span>
          </div>

          {locked && room && (
            <div className="flex items-start gap-2 rounded-xl border border-warn/30 bg-warn-soft px-4 py-3 text-xs text-warn">
              <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                חדר זה נעול עד להשלמת:{' '}
                {room.enter_requires.map((req, idx) => (
                  <span key={req}>
                    {idx > 0 && ', '}
                    <Ltr>{req}</Ltr>
                  </span>
                ))}
              </div>
            </div>
          )}

          {station.itemIds.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-medium text-ink-soft">
                פריטים מקושרים ({station.itemIds.length})
              </div>
              <div className="max-h-36 overflow-y-auto rounded-xl border border-line bg-surface-subtle/60 p-3 space-y-1">
                {station.itemIds.map((id) => (
                  <Ltr key={id} block className="text-xs text-ink-muted">
                    {id}
                  </Ltr>
                ))}
              </div>
            </div>
          )}

          <p className="rounded-xl border border-dashed border-line-strong bg-canvas px-4 py-3 text-xs leading-relaxed text-ink-muted">
            שלב זה הוא שכבת שלד (<Ltr>Interaction Stub</Ltr>) בלבד: החידות, הבודקים האוטומטיים
            ומסכי הבחינה יתווספו בפרומפטים הבאים.
          </p>
        </div>

        <div className="flex justify-end border-t border-line px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl bg-accent px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
          >
            סגור (<Ltr>Esc</Ltr>)
          </button>
        </div>
      </div>
    </div>
  );
}
